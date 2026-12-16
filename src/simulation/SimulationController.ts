import { params } from '../config/parameters';
import {
  clampTravel,
  lowerStopU,
  travelLength,
  upperStopU,
} from '../config/derived';
import type { Command, Direction, Phase, SimState } from '../types';
import { clamp, smootherstep } from './math';

const S = params.sim;

const EPS = 1e-4;

/**
 * Single source of truth for the ropeway simulation.
 *
 * Everything in the 3D scene is a pure function of this state:
 *  - carrier travel s along the track rope
 *  - haul-rope travel (shared by both rope legs)
 *  - wheel angles derived from rope travel
 *  - brake and e-stop status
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
      v: 0,
      ropeTravel: 0,
      direction: 'none',
      speedScale: 1,
      autoDemo: false,
      autoStage: 'none',
      dwellRemaining: 0,
      swingAngle: 0,
      swingRate: 0,
      brakeEngaged: true,
      estopLatched: false,
      message: 'Ready. Carrier parked at the lower terminal.',
      elapsed: 0,
      arrivalFlash: 0,
      motorAngle: 0,
      bullAngle: 0,
      returnAngle: 0,
      guideAngle: 0,
      trolleyWheelAngle: 0,
      tripCount: 0,
    };
  }

  reset(): void {
    const keepScale = this.state.speedScale;
    this.state = this.freshState();
    this.state.speedScale = keepScale;
    this.commanded = 0;
    this.estopLatched = false;
    this.lastV = 0;
  }

  /** Explicit "Reset Demo": return the complete digital state to initial conditions. */
  resetDemo(): void {
    this.state = this.freshState();
    this.commanded = 0;
    this.estopLatched = false;
    this.lastV = 0;
  }

  dispatch(cmd: Command): void {
    if (this.estopLatched && cmd.kind !== 'reset' && cmd.kind !== 'resetDemo') {
      if (cmd.kind === 'speed') {
        // Speed selection is harmless while latched.
        this.state.speedScale = cmd.scale;
      }
      return;
    }
    const st = this.state;

    switch (cmd.kind) {
      case 'start':
        if (st.phase === 'IDLE' || st.phase === 'STOPPED') {
          st.brakeEngaged = false;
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
          st.message = 'Carrier is already at the upper terminal.';
          break;
        }
        this.commanded = 1;
        st.brakeEngaged = false;
        st.autoDemo = false;
        st.autoStage = 'none';
        st.message = 'Uphill run commanded.';
        break;

      case 'downhill':
        if (st.s <= 1e-6) {
          st.message = 'Carrier is already at the lower terminal.';
          break;
        }
        this.commanded = -1;
        st.brakeEngaged = false;
        st.autoDemo = false;
        st.autoStage = 'none';
        st.message = 'Downhill run commanded.';
        break;

      case 'stop':
        this.commanded = 0;
        st.autoDemo = false;
        st.autoStage = 'none';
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
          st.message = 'Carrier is already at the lower terminal (home).';
          break;
        }
        st.autoDemo = false;
        st.autoStage = 'none';
        this.commanded = -1;
        st.brakeEngaged = false;
        st.message = 'Return to home: controlled travel to the lower terminal.';
        break;

      case 'estop':
        this.commanded = 0;
        this.estopLatched = true;
        st.estopLatched = true;
        st.autoDemo = false;
        st.autoStage = 'none';
        st.brakeEngaged = true;
        st.phase = 'ESTOP';
        st.message = 'EMERGENCY STOP latched. Motion locked out until Reset.';
        break;

      case 'reset':
        if (Math.abs(st.v) > 0.02) {
          st.message = 'Safety reset refused: the machine is still moving.';
          break;
        }
        {
          const wasLatched = this.estopLatched || st.estopLatched;
          this.estopLatched = false;
          this.commanded = 0;
          st.estopLatched = false;
          st.v = 0;
          st.direction = 'none';
          st.phase = 'STOPPED';
          st.brakeEngaged = true;
          st.autoDemo = false;
          st.autoStage = 'none';
          st.message = wasLatched
            ? 'Safety reset acknowledged. E-stop latch cleared; no movement commanded.'
            : 'Safety reset acknowledged. No movement commanded.';
        }
        break;

      case 'resetDemo':
        this.resetDemo();
        return;

      case 'speed':
        st.speedScale = clamp(cmd.scale, 0.5, 4);
        st.message = `Speed preset ${st.speedScale.toFixed(1)}x (time scaling only).`;
        break;

      case 'auto':
        st.autoDemo = cmd.enabled;
        if (cmd.enabled) {
          st.autoStage = 'toUpper';
          this.commanded = 1;
          st.brakeEngaged = false;
          st.message = 'Automatic demonstration running.';
        } else {
          st.autoStage = 'none';
          this.commanded = 0;
        }
        break;
    }
  }

  /** Advance the simulation by a bounded time step. */
  update(rawDt: number): void {
    const dt = clamp(rawDt, 0, S.maxFrameDelta);
    const st = this.state;
    if (dt <= 0) return;
    st.elapsed += dt;
    if (st.arrivalFlash > 0) st.arrivalFlash = Math.max(0, st.arrivalFlash - dt * 1.6);

    if (this.estopLatched) {
      this.stepEstop(dt);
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
    this.stepSwing(dt);
    this.syncAngles();
  }

  private stepEstop(dt: number): void {
    const st = this.state;
    const decel = S.emergencyDecel;
    const speed = Math.abs(st.v);
    if (speed > 1e-6) {
      const next = Math.max(0, speed - decel * dt);
      const sign = Math.sign(st.v);
      const ds = sign * ((speed + next) / 2) * dt;
      st.s = clampTravel(st.s + ds);
      st.ropeTravel += ((speed + next) / 2) * dt;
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
    // Emergency stop also decays any residual swing.
    st.swingAngle *= Math.max(0, 1 - dt * 4);
    st.swingRate *= Math.max(0, 1 - dt * 4);
  }

  private stepMotion(dt: number): void {
    const st = this.state;
    const vNominal = S.nominalSpeed * st.speedScale;
    const driveDir: -1 | 0 | 1 = this.commanded;
    const sign: -1 | 0 | 1 =
      st.v > EPS ? 1 : st.v < -EPS ? -1 : 0;

    // Target speed: zero whenever the drive is off, the direction is being
    // changed, or the braking envelope for the remaining distance is binding.
    let targetSpeed = 0;
    let remaining = Infinity;
    if (driveDir !== 0 && (sign === 0 || sign === driveDir)) {
      remaining = driveDir > 0 ? travelLength - st.s : st.s;
      const envelope = Math.sqrt(2 * S.decel * Math.max(0, remaining));
      targetSpeed = Math.min(vNominal, envelope);
    }
    const reversing = driveDir !== 0 && sign !== 0 && sign !== driveDir;

    let speed = Math.abs(st.v);
    const prevSpeed = speed;
    if (targetSpeed > speed) {
      speed = Math.min(targetSpeed, speed + S.accel * dt);
    } else if (targetSpeed < speed) {
      speed = Math.max(targetSpeed, speed - S.decel * dt);
    }
    if (speed < 1e-4 && (driveDir === 0 || reversing)) speed = 0;

    // Integrate with a trapezoidal step.
    let travelSign: -1 | 0 | 1 = 0;
    if (speed > 1e-6) {
      travelSign = sign !== 0 ? sign : driveDir;
      // Guarantee a frame at rest before any direction change completes.
      if (prevSpeed > 0 && speed === 0) travelSign = 0;
      if (travelSign !== 0) {
        const avg = (prevSpeed + speed) / 2;
        st.s = clampTravel(st.s + travelSign * avg * dt);
        st.ropeTravel += avg * dt;
        st.v = travelSign * speed;
        st.direction = travelSign > 0 ? 'up' : 'down';
      }
    }
    if (travelSign === 0) {
      st.v = 0;
      st.direction = 'none';
    }

    // Terminal handling: exact stop, no over-travel.
    if (st.s >= travelLength - 1e-6 && travelSign > 0) {
      st.s = travelLength;
      st.v = 0;
      this.arrive('upper');
      return;
    }
    if (st.s <= 1e-6 && travelSign < 0) {
      st.s = 0;
      st.v = 0;
      this.arrive('lower');
      return;
    }

    // Phase reporting.
    if (travelSign === 0) {
      const holdArrival =
        st.phase === 'UPPER_ARRIVAL' || st.phase === 'LOWER_ARRIVAL';
      if (!holdArrival && st.phase !== 'IDLE' && st.phase !== 'ESTOP') {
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
    st.arrivalFlash = 1;
    st.brakeEngaged = true;
    st.tripCount += 1;
    if (terminal === 'upper') {
      st.phase = 'UPPER_ARRIVAL';
      st.message = 'Carrier arrived at the upper terminal. Auto stop applied.';
    } else {
      st.phase = 'LOWER_ARRIVAL';
      st.message = 'Carrier arrived at the lower terminal. Auto stop applied.';
    }
    this.commanded = 0;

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

  /** Pendulum model for the hanger so the basket never looks rigid. */
  private stepSwing(dt: number): void {
    const st = this.state;
    const L = params.carrier.effectivePendulumLength;
    const g = 9.81;
    const maxSwing = (params.carrier.swingClampDeg * Math.PI) / 180;

    // Tangential acceleration along the incline (signed), smoothed so a
    // single long frame cannot kick the hanger.
    const accel = clamp((st.v - this.lastV) / dt, -1.5, 1.5);
    this.lastV = st.v;
    const drive = (-accel / L) * params.sim.swingGain;

    const omega2 = g / L;
    const alpha =
      -omega2 * Math.sin(st.swingAngle) -
      2 * params.carrier.swingDamping * st.swingRate +
      drive;
    st.swingRate += alpha * dt;
    st.swingAngle += st.swingRate * dt;
    if (st.swingAngle > maxSwing) {
      st.swingAngle = maxSwing;
      st.swingRate = Math.min(0, st.swingRate);
    } else if (st.swingAngle < -maxSwing) {
      st.swingAngle = -maxSwing;
      st.swingRate = Math.max(0, st.swingRate);
    }
  }

  private lastV = 0;

  private syncAngles(): void {
    const st = this.state;
    const bullR = params.drive.bullPitchRadius;
    const guideR = params.drive.guidePitchRadius;
    const truckR = params.trolley.wheelRadius;

    st.bullAngle = st.ropeTravel / bullR;
    st.returnAngle = st.ropeTravel / params.returnWheel.pitchRadius;
    st.guideAngle = st.ropeTravel / guideR;
    st.motorAngle = st.bullAngle * params.drive.gearboxRatio;
    st.trolleyWheelAngle = -st.s / truckR;
  }

  // ---- Read-only derived helpers used by the UI and the scene -----------

  get progress(): number {
    return st(this).s / travelLength;
  }

  get directionLabel(): string {
    return this.state.direction === 'up'
      ? 'Uphill'
      : this.state.direction === 'down'
        ? 'Downhill'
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

  get stopLimits(): { lower: number; upper: number } {
    return { lower: lowerStopU, upper: upperStopU };
  }

  /** Total carrier travel along the track rope, in metres. */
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
