import { describe, expect, it } from 'vitest';
import { params } from '../src/config/parameters';
import { guideWheels, travelLength } from '../src/config/derived';
import { SimulationController } from '../src/simulation/SimulationController';

const DT = 1 / 60;

const runFor = (sim: SimulationController, seconds: number): void => {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) sim.update(DT);
};

describe('SimulationController', () => {
  it('starts parked and braked at the lower terminal', () => {
    const sim = new SimulationController();
    expect(sim.state.s).toBe(0);
    expect(sim.state.v).toBe(0);
    expect(sim.state.brakeEngaged).toBe(true);
    expect(sim.state.direction).toBe('none');
  });

  it('accelerates smoothly and reaches the nominal speed', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'start' });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 3);
    expect(sim.state.v).toBeGreaterThan(0.05);
    expect(sim.state.v).toBeLessThanOrEqual(params.sim.nominalSpeed + 1e-9);
    expect(sim.state.s).toBeGreaterThan(0);
    expect(sim.state.brakeEngaged).toBe(false);
  });

  it('lowers the speed during acceleration (bounded acceleration)', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    sim.update(DT);
    const v1 = sim.state.v;
    sim.update(DT);
    const dv = sim.state.v - v1;
    expect(dv).toBeGreaterThan(0);
    expect(dv).toBeLessThanOrEqual(params.sim.accel * DT + 1e-9);
  });

  it('stops exactly at the upper terminal without over-travel', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'start' });
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 120);
    expect(sim.state.s).toBeCloseTo(travelLength, 6);
    expect(sim.state.v).toBe(0);
    expect(sim.state.brakeEngaged).toBe(true);
    expect(sim.state.phase).toBe('UPPER_ARRIVAL');
  });

  it('runs back down and stops exactly at the lower terminal', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 120);
    sim.dispatch({ kind: 'downhill' });
    runFor(sim, 120);
    expect(sim.state.s).toBeCloseTo(0, 6);
    expect(sim.state.v).toBe(0);
    expect(sim.state.phase).toBe('LOWER_ARRIVAL');
  });

  it('never reverses without passing through zero velocity', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 4);
    expect(sim.state.v).toBeGreaterThan(0);
    expect(sim.state.s).toBeGreaterThan(1);
    sim.dispatch({ kind: 'downhill' });
    let sawZero = false;
    let sawNegative = false;
    for (let i = 0; i < 400; i++) {
      const before = sim.state.v;
      sim.update(DT);
      if (before > 0 && sim.state.v < 0) {
        expect(sawZero).toBe(true);
      }
      if (Math.abs(sim.state.v) < 1e-9) sawZero = true;
      if (sim.state.v < 0) sawNegative = true;
    }
    expect(sawZero).toBe(true);
    expect(sawNegative).toBe(true);
  });

  it('stops on a service stop command', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 4);
    const sAtStop = sim.state.s;
    sim.dispatch({ kind: 'stop' });
    runFor(sim, 10);
    expect(sim.state.v).toBe(0);
    expect(sim.state.brakeEngaged).toBe(true);
    expect(sim.state.s).toBeGreaterThan(sAtStop);
    expect(sim.state.s).toBeLessThan(travelLength);
  });

  it('latches the emergency stop and ignores drive commands until reset', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 3);
    sim.dispatch({ kind: 'estop' });
    expect(sim.state.estopLatched).toBe(true);
    expect(sim.state.brakeEngaged).toBe(true);
    runFor(sim, 5);
    expect(sim.state.v).toBe(0);
    expect(sim.state.phase).toBe('ESTOP');

    sim.dispatch({ kind: 'uphill' });
    sim.dispatch({ kind: 'auto', enabled: true });
    runFor(sim, 2);
    expect(sim.state.v).toBe(0);
    expect(sim.state.estopLatched).toBe(true);

    sim.dispatch({ kind: 'reset' });
    expect(sim.state.estopLatched).toBe(false);
    expect(sim.state.phase).toBe('STOPPED');
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 2);
    expect(sim.state.v).toBeGreaterThan(0);
  });

  it('scales travel time with the speed preset', () => {
    const slow = new SimulationController();
    slow.dispatch({ kind: 'speed', scale: 1 });
    slow.dispatch({ kind: 'uphill' });
    runFor(slow, 5);

    const fast = new SimulationController();
    fast.dispatch({ kind: 'speed', scale: 2 });
    fast.dispatch({ kind: 'uphill' });
    runFor(fast, 5);

    expect(fast.state.s).toBeGreaterThan(slow.state.s * 1.6);
  });

  it('advances the haul rope with the carrier and keeps the track rope fixed', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 4);
    expect(sim.state.ropeTravel).toBeGreaterThan(0);
    expect(sim.state.bullAngle).toBeCloseTo(
      sim.state.ropeTravel / params.drive.bullPitchRadius,
      9,
    );
    expect(sim.state.returnAngle).toBeCloseTo(
      sim.state.ropeTravel / params.returnWheel.pitchRadius,
      9,
    );
    expect(sim.state.guideAngle).toBeCloseTo(
      sim.state.ropeTravel / params.drive.guidePitchRadius,
      9,
    );
    // Phase 3B: each guide wheel rotates at rope travel / its pitch radius,
    // signed by its rope-contact side (mixed senses on the downhill route).
    for (const g of guideWheels) {
      expect(sim.state.guideAngles[g.id]).toBeCloseTo(
        (g.sense * sim.state.ropeTravel) / g.radius,
        9,
      );
      expect(Math.abs(sim.state.guideAngles[g.id])).toBeCloseTo(
        Math.abs(sim.state.ropeTravel) / params.drive.guidePitchRadius,
        9,
      );
    }
    expect(sim.state.motorAngle).toBeCloseTo(
      sim.state.bullAngle * params.drive.gearboxRatio,
      6,
    );
    expect(sim.state.trolleyWheelAngle).toBeCloseTo(
      -sim.state.s / params.trolley.wheelRadius,
      9,
    );
  });

  it('runs the automatic demonstration through a full return trip', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'auto', enabled: true });
    let reachedUpper = false;
    let reachedLowerAfter = false;
    for (let i = 0; i < Math.round(90 / DT); i++) {
      sim.update(DT);
      if (sim.state.s >= travelLength - 1e-3) reachedUpper = true;
      if (reachedUpper && sim.state.s <= 1e-3) {
        reachedLowerAfter = true;
        break;
      }
    }
    expect(reachedUpper).toBe(true);
    expect(reachedLowerAfter).toBe(true);
    expect(sim.state.autoDemo).toBe(true);
  });

  it('bounds the frame delta so a long stall cannot teleport the carrier', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'uphill' });
    for (let i = 0; i < 10; i++) sim.update(0.5);
    const maxDistance = params.sim.nominalSpeed * 4 * params.sim.maxFrameDelta * 10;
    expect(sim.state.s).toBeLessThanOrEqual(maxDistance + 1e-6);
  });
});
