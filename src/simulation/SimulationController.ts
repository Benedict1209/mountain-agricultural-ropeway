import { params } from '../config/parameters';
import {
  clampTravel,
  guideWheels,
  lowerStopU,
  travelLength,
  upperStopU,
} from '../config/derived';
import type { Command, Direction, Phase, SimState } from '../types';
import { clamp, smootherstep } from './math';
import {
  clampPayload,
  counterbalance,
  motionRoles,
  scenarioPayloads,
  type CounterbalanceState,
} from './payload';

const S = params.sim;

const EPS = 1e-4;

/**
 * Single source of truth for the dual-cart ropeway simulation.
 *
 * Everything in the 3D scene is a pure function of this state:
 *  - cart A travel s along lane A (uphill-positive)
 *  - cart B travel sB = travelLength - s along lane B (synchronized
 *    counter-motion on the second parallel track rope)
 *  - haul-rope travel (signed with cart A motion) shared by both straight legs
 *  - wheel angles derived from rope travel and per-cart lane travel
 *  - brake, e-stop, simulated overspeed protection and fault-injection status
 *
 * The controller is deliberately free of any rendering or DOM dependency so
 * that it can be unit tested headlessly.
 */
export class SimulationController {
  state: SimState;

  /** Commanded travel direction: +1 uphill, -1 downhill, 0 no drive. */
  private commanded: -1 | 0 | 1 = 0;
  private estopLatched = false;

  constructor() {
    this.state = this.freshState();
  }

  private freshState(): SimState {
    return {
      phase: 'IDLE',
      s: 0,
      sB: travelLength,
      v: 0,
      ropeTravel: 0,
      direction: 'none',
      speedScale: 1,
      autoDemo: false,
      autoStage: 'none',
      dwellRemaining: 0,
      swingAngle: 0,
      swingRate: 0,
      swingAngleB: 0,
      swingRateB: 0,
      brakeEngaged: true,
      estopLatched: false,
      overspeedLatched: false,
      faultInjection: false,
      overspeedTripCount: 0,
      message: 'Ready. Cart A parked at the lower terminal; Cart B at the upper terminal.',
      elapsed: 0,
      arrivalFlash: 0,
      motorAngle: 0,
      bullAngle: 0,
      returnAngle: 0,
      guideAngle: 0,
      guideAngles: Object.fromEntries(guideWheels.map((g) => [g.id, 0])),
      payloadA: params.payload.defaultAscendingKg,
      payloadB: params.payload.defaultDescendingKg,
      payloadScenario: 'nominal',
      trolleyWheelAngle: 0,
      trolleyWheelAngleB: -travelLength / params.trolley.wheelRadius,
      tripCount: 0,
    };
  }

  /**
   * Safety reset. Clears the latches and re-arms the drive, but never rewinds
   * the machine: refused while the monitored line speed is above the rest
   * threshold. The guard lives here (not only in `dispatch`) so the method
   * cannot be used to bypass it.
   */
  private reset(): void {
    const st = this.state;
    const monitored = Math.abs(st.v) / (st.speedScale > 0 ? st.speedScale : 1);
    if (monitored > S.restSpeed) {
      st.message = 'Safety reset refused: the machine is still moving.';
      return;
    }
    const wasLatched = this.estopLatched || st.estopLatched || st.overspeedLatched;
    this.estopLatched = false;
    this.commanded = 0;
    st.estopLatched = false;
    st.overspeedLatched = false;
    st.faultInjection = false;
    st.v = 0;
    st.direction = 'none';
    st.phase = 'STOPPED';
    st.brakeEngaged = true;
    st.autoDemo = false;
    st.autoStage = 'none';
    st.dwellRemaining = 0;
    st.message = wasLatched
      ? 'Safety reset acknowledged. E-stop / overspeed latch cleared; no movement commanded.'
      : 'Safety reset acknowledged. No movement commanded.';
    this.lastV = 0;
  }

  /**
   * Explicit "Reset Demo": return the complete digital state to initial
   * conditions. Refused while the machine is still moving or braking.
   */
  private resetDemo(): void {
    const st = this.state;
    const monitored = Math.abs(st.v) / (st.speedScale > 0 ? st.speedScale : 1);
    if (monitored > S.restSpeed) {
      st.message = 'Demo reset refused: the machine is still moving.';
      return;
    }
    this.state = this.freshState();
    this.commanded = 0;
    this.estopLatched = false;
    this.lastV = 0;
  }

  /**
   * Apply a speed preset. Every path is validated: non-finite values are
   * ignored and finite values are clamped to the supported presets, so the
   * state can never be poisoned (scale 0 / NaN / Infinity). The state speed is
   * re-based so the monitored physical speed stays continuous.
   */
  private setSpeedScale(scale: number): void {
    const st = this.state;
    const prev = st.speedScale > 0 ? st.speedScale : 1;
    const next = Number.isFinite(scale) ? clamp(scale, 0.5, 4) : prev;
    st.speedScale = next;
    if (Number.isFinite(st.v)) {
      st.v = (st.v / prev) * next;
      this.lastV = (this.lastV / prev) * next;
    }
    st.message = `Speed preset ${next.toFixed(1)}x (time scaling only).`;
  }

  dispatch(cmd: Command): void {
    const st = this.state;
    const latched = this.estopLatched || st.overspeedLatched;
    // While latched, only the conservative commands are accepted: the
    // emergency stop is always honoured (it can only reduce energy), and the
    // resets are the documented recovery path.
    if (
      latched &&
      cmd.kind !== 'reset' &&
      cmd.kind !== 'resetDemo' &&
      cmd.kind !== 'estop' &&
      cmd.kind !== 'payload' &&
      cmd.kind !== 'payloadScenario'
    ) {
      if (cmd.kind === 'speed') this.setSpeedScale(cmd.scale);
      return;
    }

    switch (cmd.kind) {
      case 'payload':
        this.applyPayload(cmd.cart, cmd.kg);
        break;

      case 'payloadScenario':
        this.applyPayloadScenario(cmd.id);
        break;

      case 'reverse': {
        let dir: 1 | -1;
        if (this.commanded !== 0) dir = this.commanded > 0 ? -1 : 1;
        else if (Math.abs(st.v) > EPS) dir = st.v > 0 ? -1 : 1;
        else dir = st.s >= travelLength / 2 ? -1 : 1;
        // Never command into a terminal the carts already occupy.
        if (dir < 0 && st.s <= 1e-6) dir = 1;
        if (dir > 0 && st.s >= travelLength - 1e-6) dir = -1;
        st.faultInjection = false;
        st.autoDemo = false;
        st.autoStage = 'none';
        st.dwellRemaining = 0;
        st.brakeEngaged = false;
        this.commanded = dir;
        st.message =
          dir > 0
            ? 'Direction reversed: controlled stop then uphill (Cart A climbs, Cart B descends).'
            : 'Direction reversed: controlled stop then downhill (Cart A descends, Cart B climbs).';
        break;
      }

      case 'start':
        if (st.phase === 'IDLE' || st.phase === 'STOPPED') {
          st.dwellRemaining = 0;
          st.brakeEngaged = false;
          st.faultInjection = false;
          const dir: 1 | -1 = st.s < travelLength / 2 ? 1 : -1;
          this.commanded = dir;
          st.phase = dir > 0 ? 'READY_LOWER' : 'READY_UPPER';
          st.message =
            dir > 0
              ? 'Drive enabled. Starting uphill; use Uphill / Downhill to change direction.'
              : 'Drive enabled. Starting downhill; use Uphill / Downhill to change direction.';
        }
        break;

      case 'uphill':
        if (st.s >= travelLength - 1e-6) {
          st.message = 'Cart A is already at the upper terminal.';
          break;
        }
        this.commanded = 1;
        st.brakeEngaged = false;
        st.faultInjection = false;
        st.autoDemo = false;
        st.autoStage = 'none';
        st.dwellRemaining = 0;
        st.message = 'Uphill run commanded: Cart A climbs, Cart B descends.';
        break;

      case 'downhill':
        if (st.s <= 1e-6) {
          st.message = 'Cart A is already at the lower terminal.';
          break;
        }
        this.commanded = -1;
        st.brakeEngaged = false;
        st.faultInjection = false;
        st.autoDemo = false;
        st.autoStage = 'none';
        st.dwellRemaining = 0;
        st.message = 'Downhill run commanded: Cart A descends, Cart B climbs.';
        break;

      case 'stop':
        this.commanded = 0;
        st.faultInjection = false;
        st.autoDemo = false;
        st.autoStage = 'none';
        st.dwellRemaining = 0;
        if (Math.abs(st.v) > 1e-6) {
          st.phase = st.v > 0 ? 'DECEL_UP' : 'DECEL_DOWN';
          st.message = 'Service stop: braking to rest.';
        } else {
          st.phase = 'STOPPED';
          st.brakeEngaged = true;
          st.message = 'Stopped.';
        }
        break;

      case 'returnHome':
        if (st.s <= 1e-6) {
          st.message = 'Cart A is already at the lower terminal (home).';
          break;
        }
        st.faultInjection = false;
        st.autoDemo = false;
        st.autoStage = 'none';
        st.dwellRemaining = 0;
        this.commanded = -1;
        st.brakeEngaged = false;
        st.message = 'Return to home: controlled travel to the lower terminal.';
        break;

      case 'estop':
        this.commanded = 0;
        this.estopLatched = true;
        st.estopLatched = true;
        st.faultInjection = false;
        st.autoDemo = false;
        st.autoStage = 'none';
        st.dwellRemaining = 0;
        st.brakeEngaged = true;
        st.phase = 'ESTOP';
        st.message = 'EMERGENCY STOP latched. Motion locked out until Reset.';
        break;

      case 'reset':
        this.reset();
        return;

      case 'resetDemo':
        this.resetDemo();
        return;

      case 'speed':
        this.setSpeedScale(cmd.scale);
        break;

      case 'auto':
        st.faultInjection = false;
        st.autoDemo = cmd.enabled;
        st.dwellRemaining = 0;
        if (cmd.enabled) {
          // Start away from the occupied terminal, otherwise the demo would
          // deadlock against the end stop while reporting "running".
          const toUpper = st.s < travelLength / 2;
          st.autoStage = toUpper ? 'toUpper' : 'toLower';
          this.commanded = toUpper ? 1 : -1;
          st.brakeEngaged = false;
          st.message = toUpper
            ? 'Auto demo: climbs to the upper terminal.'
            : 'Auto demo: descents to the lower terminal.';
        } else {
          st.autoStage = 'none';
          this.commanded = 0;
        }
        break;

      case 'injectFault':
        if (cmd.fault === 'overspeed') {
          st.autoDemo = false;
          st.autoStage = 'none';
          st.dwellRemaining = 0;
          st.faultInjection = true;
          st.brakeEngaged = false;
          // Runaway direction follows the current motion, or heads away from
          // whichever terminal the carts are parked at.
          const dir: 1 | -1 =
            st.v < -EPS || st.s >= travelLength - 1e-6 ? -1 : 1;
          this.commanded = dir;
          st.message =
            'Fault injection: simulated overspeed drive runaway. Protection should trip above the unscaled nominal speed.';
        }
        break;
    }
  }

  private applyPayload(cart: 'A' | 'B', kg: number): void {
    const st = this.state;
    const next = clampPayload(kg);
    if (cart === 'A') st.payloadA = next;
    else st.payloadB = next;
    st.payloadScenario = 'custom';
    st.message = `Payload set: Cart A ${st.payloadA.toFixed(0)} kg, Cart B ${st.payloadB.toFixed(0)} kg (idealized demonstration values).`;
  }

  private applyPayloadScenario(id: 'nominal' | 'reduced' | 'equal' | 'heavierAscending' | 'empty'): void {
    const st = this.state;
    const roles = motionRoles(st.direction, st.s);
    const { payloadA, payloadB } = scenarioPayloads(id, roles);
    st.payloadA = payloadA;
    st.payloadB = payloadB;
    st.payloadScenario = id;
    st.message = `Payload scenario applied: ${st.payloadA.toFixed(0)} kg on Cart A, ${st.payloadB.toFixed(0)} kg on Cart B.`;
  }

  /**
   * Advance the simulation by a bounded time step.
   */
  update(rawDt: number): void {
    // A non-finite delta (NaN) would poison every derived quantity; ignore it.
    if (!Number.isFinite(rawDt)) return;
    const dt = clamp(rawDt, 0, S.maxFrameDelta);
    const st = this.state;
    if (dt <= 0) return;
    st.elapsed += dt;
    if (st.arrivalFlash > 0) st.arrivalFlash = Math.max(0, st.arrivalFlash - dt * 1.6);

    if (this.estopLatched) {
      this.stepEstop(dt * st.speedScale);
      this.syncAngles();
      return;
    }

    if (st.overspeedLatched) {
      this.stepOverspeedBrake(dt * st.speedScale);
      this.syncAngles();
      return;
    }

    if (st.dwellRemaining > 0) {
      st.dwellRemaining = Math.max(0, st.dwellRemaining - dt);
      st.brakeEngaged = true;
      st.v = 0;
      if (st.dwellRemaining === 0) this.autoNext();
      this.syncAngles();
      return;
    }

    this.stepMotion(dt);
    this.checkOverspeed();
    if (st.overspeedLatched) {
      this.decaySwings(dt, 4);
    } else {
      this.stepSwing(dt);
    }
    this.syncAngles();
  }

  /** Move cart A to a clamped travel position and keep cart B counter-synced. */
  private moveCartA(nextS: number): void {
    const st = this.state;
    const prevS = st.s;
    st.s = clampTravel(nextS);
    st.ropeTravel += st.s - prevS;
    st.sB = travelLength - st.s;
  }

  private stepEstop(dt: number): void {
    const st = this.state;
    const decel = S.emergencyDecel;
    const speed = Math.abs(st.v);
    if (speed > 1e-6) {
      const next = Math.max(0, speed - decel * dt);
      const sign = Math.sign(st.v);
      const ds = sign * ((speed + next) / 2) * dt;
      this.moveCartA(st.s + ds);
      st.v = sign * next;
      st.direction = sign > 0 ? 'up' : 'down';
      st.phase = 'ESTOP';
      st.brakeEngaged = true;
      st.message = 'EMERGENCY STOP: braking to rest.';
      if (next === 0) {
        st.v = 0;
        st.direction = 'none';
        st.message = 'EMERGENCY STOP latched. Reset required.';
      }
    } else {
      st.v = 0;
      st.direction = 'none';
      st.phase = 'ESTOP';
      st.message = 'EMERGENCY STOP latched. Reset required.';
    }
    // Emergency stop also decays any residual swing on both carts.
    this.decaySwings(dt, 4);
    this.lastV = st.v;
  }

  private stepOverspeedBrake(dt: number): void {
    const st = this.state;
    const decel = S.emergencyDecel;
    const speed = Math.abs(st.v);
    st.phase = 'FAULT';
    st.brakeEngaged = true;
    if (speed > 1e-6) {
      const next = Math.max(0, speed - decel * dt);
      const sign = Math.sign(st.v);
      const ds = sign * ((speed + next) / 2) * dt;
      this.moveCartA(st.s + ds);
      st.v = sign * next;
      st.direction = sign > 0 ? 'up' : 'down';
      if (next === 0) {
        st.v = 0;
        st.direction = 'none';
        st.message = 'OVERSPEED PROTECTION latched. Safety reset required.';
      } else {
        st.message =
          'OVERSPEED PROTECTION: emergency braking to rest. Safety reset required.';
      }
    } else {
      st.v = 0;
      st.direction = 'none';
      st.message = 'OVERSPEED PROTECTION latched. Safety reset required.';
    }
    this.decaySwings(dt, 4);
    this.lastV = st.v;
  }

  private checkOverspeed(): void {
    const st = this.state;
    if (st.overspeedLatched || this.estopLatched) return;
    // The speed presets are time scaling only: the monitored physical line
    // speed is the simulated speed divided by the time scale.
    const monitored = Math.abs(st.v) / st.speedScale;
    const threshold = S.nominalSpeed * S.overspeedFactor;
    if (monitored <= threshold + 1e-9) return;
    st.overspeedLatched = true;
    st.overspeedTripCount += 1;
    st.faultInjection = false;
    this.commanded = 0;
    st.autoDemo = false;
    st.autoStage = 'none';
    st.brakeEngaged = true;
    st.phase = 'FAULT';
    st.message = `OVERSPEED PROTECTION TRIPPED at ${monitored.toFixed(2)} m/s (threshold ${threshold.toFixed(2)} m/s). Braking to rest; Safety reset required.`;
  }

  private stepMotion(dt: number): void {
    const st = this.state;
    // Time scaling is a true time-base change: the physical (monitored) speed
    // evolves in physical time, `dtPhys = dt * speedScale`. Wall-clock travel
    // time therefore scales exactly as 1 / speedScale, and the monitored speed
    // is invariant under a preset change.
    const scale = st.speedScale;
    const dtPhys = dt * scale;
    const u = st.v / scale;
    const driveDir: -1 | 0 | 1 = this.commanded;
    const sign: -1 | 0 | 1 = u > EPS ? 1 : u < -EPS ? -1 : 0;

    // Target physical speed: zero whenever the drive is off, the direction is
    // being changed, or the braking envelope for the remaining distance is
    // binding. The injected overspeed fault bypasses the normal regulation.
    let targetSpeed = 0;
    let remaining = Infinity;
    if (st.faultInjection && driveDir !== 0) {
      targetSpeed = S.nominalSpeed * S.faultSpeedFactor;
    } else if (driveDir !== 0 && (sign === 0 || sign === driveDir)) {
      remaining = driveDir > 0 ? travelLength - st.s : st.s;
      const envelope = Math.sqrt(2 * S.decel * Math.max(0, remaining));
      targetSpeed = Math.min(S.nominalSpeed, envelope);
    }
    const reversing = driveDir !== 0 && sign !== 0 && sign !== driveDir;

    let speed = Math.abs(u);
    const prevSpeed = speed;
    if (targetSpeed > speed) {
      speed = Math.min(targetSpeed, speed + S.accel * dtPhys);
    } else if (targetSpeed < speed) {
      speed = Math.max(targetSpeed, speed - S.decel * dtPhys);
    }
    if (speed < 1e-4 && (driveDir === 0 || reversing)) speed = 0;

    // Integrate with a trapezoidal step in physical time.
    let travelSign: -1 | 0 | 1 = 0;
    if (speed > 1e-6) {
      travelSign = sign !== 0 ? sign : driveDir;
      // Guarantee a frame at rest before any direction change completes.
      if (prevSpeed > 0 && speed === 0) travelSign = 0;
      if (travelSign !== 0) {
        const avg = (prevSpeed + speed) / 2;
        this.moveCartA(st.s + travelSign * avg * dtPhys);
        st.v = travelSign * speed * scale;
        st.direction = travelSign > 0 ? 'up' : 'down';
      }
    }
    if (travelSign === 0) {
      st.v = 0;
      st.direction = 'none';
    }

    // Terminal handling: exact stop, no over-travel. The opposite cart reaches
    // the opposite terminal at the same instant via the sB mirror.
    if (st.s >= travelLength - 1e-6 && travelSign > 0) {
      this.moveCartA(travelLength);
      st.v = 0;
      this.arrive('upper');
      return;
    }
    if (st.s <= 1e-6 && travelSign < 0) {
      this.moveCartA(0);
      st.v = 0;
      this.arrive('lower');
      return;
    }

    // Phase reporting.
    if (travelSign === 0) {
      const holdArrival =
        st.phase === 'UPPER_ARRIVAL' || st.phase === 'LOWER_ARRIVAL';
      if (!holdArrival && st.phase !== 'IDLE' && st.phase !== 'ESTOP' && st.phase !== 'FAULT') {
        st.phase = 'STOPPED';
        st.brakeEngaged = true;
        if (driveDir === 0) st.message = 'Stopped. Brake applied.';
      }
      return;
    }

    const accelerating = speed < targetSpeed - 1e-6;
    const decelerating = speed > targetSpeed + 1e-6;
    st.brakeEngaged = false;
    if (travelSign > 0) {
      st.phase = decelerating ? 'DECEL_UP' : accelerating ? 'ACCEL_UP' : 'MOVING_UP';
    } else {
      st.phase = decelerating ? 'DECEL_DOWN' : accelerating ? 'ACCEL_DOWN' : 'MOVING_DOWN';
    }
  }

  private arrive(terminal: 'upper' | 'lower'): void {
    const st = this.state;
    const wasFault = st.faultInjection;
    st.arrivalFlash = 1;
    st.brakeEngaged = true;
    st.tripCount += 1;
    st.faultInjection = false;
    st.dwellRemaining = 0;
    st.autoStage = 'none';
    this.commanded = 0;

    // An injected runaway that reaches an end stop is still a real overspeed
    // event: latch the protection and record the trip rather than parking
    // quietly with the fault still armed.
    if (wasFault) {
      st.overspeedLatched = true;
      st.overspeedTripCount += 1;
      st.autoDemo = false;
      st.v = 0;
      st.direction = 'none';
      st.phase = 'FAULT';
      st.message = `OVERSPEED PROTECTION TRIPPED: the simulated drive fault was still armed when the ${terminal} travel limit was reached. Safety reset required.`;
      return;
    }

    if (terminal === 'upper') {
      st.phase = 'UPPER_ARRIVAL';
      st.message =
        'Cart A arrived at the upper terminal; Cart B at the lower terminal. Auto stop applied.';
    } else {
      st.phase = 'LOWER_ARRIVAL';
      st.message =
        'Cart A arrived at the lower terminal; Cart B at the upper terminal. Auto stop applied.';
    }

    if (st.autoDemo) {
      st.autoStage = terminal === 'upper' ? 'dwellUpper' : 'dwellLower';
      st.dwellRemaining = S.dwellSeconds;
      st.message =
        terminal === 'upper'
          ? 'Upper terminal: unloading dwell.'
          : 'Lower terminal: loading dwell.';
    } else {
      st.dwellRemaining = 0;
      st.autoStage = 'none';
    }
  }

  private autoNext(): void {
    const st = this.state;
    if (!st.autoDemo) {
      st.autoStage = 'none';
      return;
    }
    if (st.autoStage === 'dwellUpper') {
      st.autoStage = 'toLower';
      this.commanded = -1;
      st.brakeEngaged = false;
      st.message = 'Auto demo: descents to the lower terminal.';
    } else if (st.autoStage === 'dwellLower') {
      st.autoStage = 'toUpper';
      this.commanded = 1;
      st.brakeEngaged = false;
      st.message = 'Auto demo: climbs to the upper terminal.';
    }
  }

  private decaySwings(dt: number, rate: number): void {
    const st = this.state;
    const f = Math.max(0, 1 - dt * rate);
    st.swingAngle *= f;
    st.swingRate *= f;
    st.swingAngleB *= f;
    st.swingRateB *= f;
  }

  /** Pendulum model for both hangers so neither basket ever looks rigid. */
  private stepSwing(dt: number): void {
    const st = this.state;
    const L = params.carrier.effectivePendulumLength;
    const g = 9.81;
    const maxSwing = (params.carrier.swingClampDeg * Math.PI) / 180;

    // Tangential acceleration along the incline (signed), smoothed so a
    // single long frame cannot kick the hanger. Cart B accelerates oppositely.
    const accel = clamp((st.v - this.lastV) / dt, -1.5, 1.5);
    this.lastV = st.v;
    const driveA = (-accel / L) * params.sim.swingGain;
    const driveB = -driveA;
    const omega2 = g / L;

    const integrate = (
      angle: number,
      rate: number,
      drive: number,
    ): [number, number] => {
      const alpha =
        -omega2 * Math.sin(angle) -
        2 * params.carrier.swingDamping * rate +
        drive;
      let nextRate = rate + alpha * dt;
      let nextAngle = angle + nextRate * dt;
      if (nextAngle > maxSwing) {
        nextAngle = maxSwing;
        nextRate = Math.min(0, nextRate);
      } else if (nextAngle < -maxSwing) {
        nextAngle = -maxSwing;
        nextRate = Math.max(0, nextRate);
      }
      return [nextAngle, nextRate];
    };

    [st.swingAngle, st.swingRate] = integrate(
      st.swingAngle,
      st.swingRate,
      driveA,
    );
    [st.swingAngleB, st.swingRateB] = integrate(
      st.swingAngleB,
      st.swingRateB,
      driveB,
    );
  }

  private lastV = 0;

  private syncAngles(): void {
    const st = this.state;
    const bullR = params.drive.bullPitchRadius;
    const guideR = params.drive.guidePitchRadius;
    const truckR = params.trolley.wheelRadius;

    st.bullAngle = st.ropeTravel / bullR;
    st.returnAngle = st.ropeTravel / params.returnWheel.pitchRadius;
    // Legacy magnitude: haul-rope travel divided by guide pitch radius.
    st.guideAngle = st.ropeTravel / guideR;
    // Each guide wheel turns according to its own rope-contact side/sense.
    for (const g of guideWheels) {
      st.guideAngles[g.id] = (g.sense * st.ropeTravel) / g.radius;
    }
    st.motorAngle = st.bullAngle * params.drive.gearboxRatio;
    st.trolleyWheelAngle = -st.s / truckR;
    st.trolleyWheelAngleB = -st.sB / truckR;
  }

  // ---- Read-only derived helpers used by the UI and the scene -----------

  get progress(): number {
    return st(this).s / travelLength;
  }

  get progressB(): number {
    return st(this).sB / travelLength;
  }

  get monitoredSpeed(): number {
    return Math.abs(this.state.v) / this.state.speedScale;
  }

  get overspeedThreshold(): number {
    return params.sim.nominalSpeed * params.sim.overspeedFactor;
  }

  get directionLabel(): string {
    return this.state.direction === 'up'
      ? 'Uphill'
      : this.state.direction === 'down'
        ? 'Downhill'
        : 'Stationary';
  }

  get directionLabelB(): string {
    return this.state.direction === 'up'
      ? 'Downhill'
      : this.state.direction === 'down'
        ? 'Uphill'
        : 'Stationary';
  }

  get speedFpm(): number {
    return this.state.v * 196.85;
  }

  get bullRpm(): number {
    return (this.state.v / params.drive.bullPitchRadius) * (60 / (Math.PI * 2));
  }

  get motorRpm(): number {
    return this.bullRpm * params.drive.gearboxRatio;
  }

  get terminalStatus(): string {
    const s = this.state.s;
    if (s <= 1e-3) return 'At lower terminal';
    if (s >= travelLength - 1e-3) return 'At upper terminal';
    return 'On line';
  }

  get terminalStatusB(): string {
    const sB = this.state.sB;
    if (sB <= 1e-3) return 'At lower terminal';
    if (sB >= travelLength - 1e-3) return 'At upper terminal';
    return 'On line';
  }

  get stopLimits(): { lower: number; upper: number } {
    return { lower: lowerStopU, upper: upperStopU };
  }

  /** Idealized payload / gravity-assistance summary for the dashboard. */
  get counterbalance(): CounterbalanceState {
    const s = this.state;
    return counterbalance(s.payloadA, s.payloadB, s.direction, s.s);
  }

  /** Total carrier travel along either track rope, in metres. */
  get travelLength(): number {
    return travelLength;
  }
}

const st = (c: SimulationController): SimState => c.state;

/** Map a 0..1 auto-demo stage to a UI label. */
export function autoStageLabel(state: SimState): string {
  switch (state.autoStage) {
    case 'toUpper':
      return 'Climbing';
    case 'dwellUpper':
      return 'Dwell at upper';
    case 'toLower':
      return 'Descending';
    case 'dwellLower':
      return 'Dwell at lower';
    default:
      return state.autoDemo ? 'Armed' : 'Off';
  }
}

export const phaseLabel = (phase: Phase, direction: Direction): string => {
  switch (phase) {
    case 'ACCEL_UP':
      return 'Accelerating uphill';
    case 'MOVING_UP':
      return 'Running uphill';
    case 'DECEL_UP':
      return 'Braking uphill';
    case 'ACCEL_DOWN':
      return 'Accelerating downhill';
    case 'MOVING_DOWN':
      return 'Running downhill';
    case 'DECEL_DOWN':
      return 'Braking downhill';
    case 'UPPER_ARRIVAL':
      return 'Upper terminal arrival';
    case 'LOWER_ARRIVAL':
      return 'Lower terminal arrival';
    case 'READY_LOWER':
      return 'Ready at lower';
    case 'READY_UPPER':
      return 'Ready at upper';
    case 'ESTOP':
      return 'Emergency stop';
    case 'FAULT':
      return 'Overspeed fault';
    case 'STOPPED':
      return 'Stopped';
    case 'IDLE':
      return 'Idle';
    default:
      return direction === 'none' ? 'Standby' : `Running ${direction}`;
  }
};

/** Unused helper kept for the easing of camera moves elsewhere. */
export const ease = smootherstep;
