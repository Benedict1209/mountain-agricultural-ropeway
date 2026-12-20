import { describe, expect, it } from 'vitest';
import { params } from '../src/config/parameters';
import { travelLength } from '../src/config/derived';
import { SimulationController } from '../src/simulation/SimulationController';

const DT = 1 / 60;

const runFor = (sim: SimulationController, seconds: number): void => {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) sim.update(DT);
};

describe('dual-cart synchronized counter-motion', () => {
  it('starts with cart A at the lower stop and cart B at the upper stop', () => {
    const sim = new SimulationController();
    expect(sim.state.s).toBe(0);
    expect(sim.state.sB).toBeCloseTo(travelLength, 9);
    expect(sim.state.v).toBe(0);
    expect(sim.state.brakeEngaged).toBe(true);
    expect(sim.state.trolleyWheelAngleB).toBeCloseTo(
      -travelLength / params.trolley.wheelRadius,
      9,
    );
    expect(sim.state.overspeedLatched).toBe(false);
    expect(sim.state.faultInjection).toBe(false);
  });

  it('keeps sB = travelLength - s on every step while cart A climbs', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    for (let i = 0; i < 240; i++) {
      sim.update(DT);
      expect(sim.state.sB).toBeCloseTo(travelLength - sim.state.s, 9);
    }
    expect(sim.state.s).toBeGreaterThan(0.5);
    expect(sim.state.sB).toBeLessThan(travelLength - 0.5);
    expect(sim.state.v).toBeGreaterThan(0);
  });

  it('moves cart B uphill when cart A travels downhill, and swaps terminals exactly', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 120);
    expect(sim.state.s).toBeCloseTo(travelLength, 6);
    expect(sim.state.sB).toBeCloseTo(0, 6);
    expect(sim.state.phase).toBe('UPPER_ARRIVAL');

    sim.dispatch({ kind: 'downhill' });
    let lastSB = sim.state.sB;
    for (let i = 0; i < 240; i++) {
      sim.update(DT);
      expect(sim.state.sB).toBeGreaterThanOrEqual(lastSB - 1e-9);
      expect(sim.state.sB).toBeCloseTo(travelLength - sim.state.s, 9);
      lastSB = sim.state.sB;
    }
    sim.dispatch({ kind: 'speed', scale: 4 });
    runFor(sim, 120);
    expect(sim.state.s).toBeCloseTo(0, 6);
    expect(sim.state.sB).toBeCloseTo(travelLength, 6);
    expect(sim.state.phase).toBe('LOWER_ARRIVAL');
  });

  it('drives both cart wheel angles from their own lane travel', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 5);
    expect(sim.state.trolleyWheelAngle).toBeCloseTo(
      -sim.state.s / params.trolley.wheelRadius,
      9,
    );
    expect(sim.state.trolleyWheelAngleB).toBeCloseTo(
      -sim.state.sB / params.trolley.wheelRadius,
      9,
    );
    // Opposite line directions: the two wheel angles move in opposite senses.
    expect(sim.state.trolleyWheelAngle).toBeLessThan(0);
    expect(sim.state.trolleyWheelAngleB).toBeGreaterThan(
      -travelLength / params.trolley.wheelRadius,
    );
  });

  it('simulates hanger swing on both carts within the clamp', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 6);
    const clampRad = (params.carrier.swingClampDeg * Math.PI) / 180;
    expect(Math.abs(sim.state.swingAngle)).toBeLessThanOrEqual(clampRad + 1e-9);
    expect(Math.abs(sim.state.swingAngleB)).toBeLessThanOrEqual(clampRad + 1e-9);
    // Symmetric counter-motion excites the two hangers in opposite directions
    // while the same drive acceleration acts on both carts.
    expect(Math.abs(sim.state.swingAngle)).toBeGreaterThan(1e-5);
    expect(Math.abs(sim.state.swingAngleB)).toBeGreaterThan(1e-5);
  });
});

describe('simulated overspeed protection', () => {
  it('never trips during normal operation at any speed preset, including 4x demo', () => {
    for (const scale of params.sim.speedScales) {
      const sim = new SimulationController();
      sim.dispatch({ kind: 'speed', scale });
      sim.dispatch({ kind: 'auto', enabled: true });
      let maxMonitored = 0;
      for (let i = 0; i < Math.round(90 / DT); i++) {
        sim.update(DT);
        const monitored = Math.abs(sim.state.v) / sim.state.speedScale;
        maxMonitored = Math.max(maxMonitored, monitored);
        expect(sim.state.overspeedLatched).toBe(false);
        expect(sim.state.phase).not.toBe('FAULT');
      }
      expect(sim.state.overspeedTripCount).toBe(0);
      expect(maxMonitored).toBeLessThanOrEqual(params.sim.nominalSpeed + 1e-6);
    }
  });

  it('monitors the unscaled nominal line speed, not the time-scaled speed', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 8);
    expect(Math.abs(sim.state.v)).toBeGreaterThan(params.sim.nominalSpeed);
    // Documented values: 0.30 m/s monitored nominal at a 4x state speed of
    // 1.20 m/s, and a 1.25x threshold of 0.375 m/s.
    expect(Math.abs(sim.state.v)).toBeCloseTo(1.2, 1);
    expect(sim.monitoredSpeed).toBeCloseTo(0.3, 1);
    expect(sim.overspeedThreshold).toBeCloseTo(0.375, 9);
    expect(sim.monitoredSpeed).toBeLessThan(sim.overspeedThreshold);
    expect(sim.state.overspeedLatched).toBe(false);
  });

  it('trips on injected runaway, brakes to rest, latches and blocks drive commands', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 3);
    expect(sim.state.v).toBeGreaterThan(0.1);

    sim.dispatch({ kind: 'injectFault', fault: 'overspeed' });
    expect(sim.state.faultInjection).toBe(true);
    let tripped = false;
    for (let i = 0; i < Math.round(20 / DT); i++) {
      sim.update(DT);
      if (sim.state.overspeedLatched) {
        tripped = true;
        break;
      }
    }
    expect(tripped).toBe(true);
    expect(sim.state.phase).toBe('FAULT');
    expect(sim.state.brakeEngaged).toBe(true);
    expect(sim.state.overspeedTripCount).toBe(1);
    expect(sim.state.faultInjection).toBe(false);
    expect(sim.state.message).toContain('OVERSPEED');

    // Brakes to rest under the overspeed fault latch.
    runFor(sim, 5);
    expect(sim.state.v).toBe(0);
    expect(sim.state.phase).toBe('FAULT');
    expect(sim.state.overspeedLatched).toBe(true);
    const sAtRest = sim.state.s;

    // Drive commands are ignored while the overspeed latch is set.
    sim.dispatch({ kind: 'uphill' });
    sim.dispatch({ kind: 'start' });
    sim.dispatch({ kind: 'auto', enabled: true });
    sim.dispatch({ kind: 'injectFault', fault: 'overspeed' });
    runFor(sim, 2);
    expect(sim.state.v).toBe(0);
    expect(sim.state.s).toBeCloseTo(sAtRest, 9);
    expect(sim.state.overspeedLatched).toBe(true);
    expect(sim.state.overspeedTripCount).toBe(1);

    // Safety reset clears the latch without moving the carts.
    sim.dispatch({ kind: 'reset' });
    expect(sim.state.overspeedLatched).toBe(false);
    expect(sim.state.phase).toBe('STOPPED');
    expect(sim.state.message).toContain('Safety reset');
    expect(sim.state.s).toBeCloseTo(sAtRest, 9);
    expect(sim.state.sB).toBeCloseTo(travelLength - sAtRest, 9);

    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 2);
    expect(sim.state.v).toBeGreaterThan(0);
    expect(sim.state.overspeedLatched).toBe(false);
  });

  it('still trips on injected runaway when the 4x time preset is selected', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 1);
    sim.dispatch({ kind: 'injectFault', fault: 'overspeed' });
    let maxMonitored = 0;
    for (let i = 0; i < Math.round(15 / DT); i++) {
      sim.update(DT);
      maxMonitored = Math.max(maxMonitored, sim.monitoredSpeed);
      if (sim.state.overspeedLatched) break;
    }
    expect(sim.state.overspeedLatched).toBe(true);
    expect(sim.state.phase).toBe('FAULT');
    expect(maxMonitored).toBeGreaterThan(sim.overspeedThreshold);
  });

  it('refuses safety reset while overspeed braking is still in progress', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 3);
    sim.dispatch({ kind: 'injectFault', fault: 'overspeed' });
    let sawLatchWithSpeed = false;
    for (let i = 0; i < Math.round(15 / DT); i++) {
      sim.update(DT);
      if (sim.state.overspeedLatched && Math.abs(sim.state.v) > 0.05) {
        sawLatchWithSpeed = true;
        break;
      }
    }
    expect(sawLatchWithSpeed).toBe(true);
    sim.dispatch({ kind: 'reset' });
    expect(sim.state.message).toContain('refused');
    expect(sim.state.overspeedLatched).toBe(true);
  });

  it('clears fault injection on a service stop before any trip', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 2);
    sim.dispatch({ kind: 'injectFault', fault: 'overspeed' });
    sim.dispatch({ kind: 'stop' });
    expect(sim.state.faultInjection).toBe(false);
    runFor(sim, 8);
    expect(sim.state.v).toBe(0);
    expect(sim.state.overspeedLatched).toBe(false);
  });

  it('reset demo clears both overspeed and e-stop state and re-parks the carts', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 2);
    sim.dispatch({ kind: 'injectFault', fault: 'overspeed' });
    runFor(sim, 10);
    expect(sim.state.overspeedLatched).toBe(true);
    sim.dispatch({ kind: 'resetDemo' });
    expect(sim.state.overspeedLatched).toBe(false);
    expect(sim.state.estopLatched).toBe(false);
    expect(sim.state.overspeedTripCount).toBe(0);
    expect(sim.state.faultInjection).toBe(false);
    expect(sim.state.s).toBe(0);
    expect(sim.state.sB).toBeCloseTo(travelLength, 9);
    expect(sim.state.phase).toBe('IDLE');
  });
});
