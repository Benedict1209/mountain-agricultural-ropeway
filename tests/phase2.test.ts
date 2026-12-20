import { describe, expect, it } from 'vitest';
import { params } from '../src/config/parameters';
import { travelLength } from '../src/config/derived';
import { SimulationController } from '../src/simulation/SimulationController';
import { mountainMetrics } from '../src/simulation/terrain';
import {
  BOM_BY_ID,
  BOM_CATEGORIES,
  bomTotals,
  budgetAllowanceText,
  budgetStatusText,
} from '../src/engineering/bom';
import {
  COMPONENT_CATEGORIES,
  ENGINEERING_BY_ID,
  ENGINEERING_COMPONENTS,
  MODEL_STATUS_LABEL,
  searchEngineeringComponents,
} from '../src/engineering/registry';
import { PANEL_PRESET_ORDER, PRINCIPLE_STEPS } from '../src/ui/components';

const DT = 1 / 60;

const runFor = (sim: SimulationController, seconds: number): void => {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) sim.update(DT);
};

describe('engineering registry (Phase 2)', () => {
  it('exports a complete registry with every seed fully populated', () => {
    expect(ENGINEERING_COMPONENTS.length).toBeGreaterThanOrEqual(34);
    for (const c of ENGINEERING_COMPONENTS) {
      expect(c.id, 'id').toBeTruthy();
      expect(c.name, `${c.id} name`).toBeTruthy();
      expect(c.category, `${c.id} category`).toBeTruthy();
      expect(c.function, `${c.id} function`).toBeTruthy();
      expect(c.principle, `${c.id} principle`).toBeTruthy();
      expect(c.material, `${c.id} material`).toBeTruthy();
      expect(c.advantages.length, `${c.id} advantages`).toBeGreaterThan(0);
      expect(c.disadvantages.length, `${c.id} disadvantages`).toBeGreaterThan(0);
      expect(c.validation.length, `${c.id} validation`).toBeGreaterThan(0);
      expect(MODEL_STATUS_LABEL[c.modelStatus], `${c.id} status label`).toBeTruthy();
    }
  });

  it('keeps unique ids and every BOM link resolvable', () => {
    const ids = ENGINEERING_COMPONENTS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of ENGINEERING_COMPONENTS) {
      expect(BOM_BY_ID.has(c.bomCategory), `${c.id} -> ${c.bomCategory}`).toBe(true);
      // Independent expectations: the rope allowance is the documented
      // ₹1.03-1.17 L band (target ₹1.10 L) and every status is the
      // preliminary-allowance disclaimer, not a supplier quotation.
      if (c.bomCategory === 'rope') {
        expect(c.budgetAllowance).toContain('1.03');
        expect(c.budgetAllowance).toContain('1.10');
        expect(c.budgetStatus).toContain('not a supplier quotation');
      }
      expect(budgetAllowanceText(c.bomCategory)).toContain('preliminary');
      expect(budgetStatusText(c.bomCategory)).toContain('not a supplier quotation');
    }
  });

  it('covers every discipline category used by the directory', () => {
    expect(COMPONENT_CATEGORIES.length).toBeGreaterThanOrEqual(5);
    expect(COMPONENT_CATEGORIES).toContain('Electrical & safety');
    expect(COMPONENT_CATEGORIES).toContain('Rope system');
  });

  it('includes the mandatory Phase 2 safety and electrical components', () => {
    for (const id of [
      'limit-switches',
      'emergency-stop',
      'earthing',
      'machine-guards',
      'vfd',
      'motor',
      'control-panel',
      'track-rope',
      'haul-rope',
      'cargo-basket',
    ]) {
      expect(ENGINEERING_BY_ID.has(id), id).toBe(true);
    }
    expect(ENGINEERING_BY_ID.has('vfd-note')).toBe(false);
  });

  it('searches across the whole entry, not only the name', () => {
    expect(searchEngineeringComponents('emergency').some((c) => c.id === 'emergency-stop')).toBe(true);
    expect(searchEngineeringComponents('copper').length).toBeGreaterThan(0);
    expect(searchEngineeringComponents('', { category: 'Rope system' }).every((c) => c.category === 'Rope system')).toBe(true);
    expect(searchEngineeringComponents('zzz-no-such-part')).toHaveLength(0);
  });

  it('every modelled component points at at least one scene selector', () => {
    for (const c of ENGINEERING_COMPONENTS) {
      if (c.modelStatus === 'not-separately-modelled') continue;
      expect(c.sceneSelectors.length, `${c.id} selectors`).toBeGreaterThan(0);
    }
  });
});

describe('preliminary BOM (INR 9–10 lakh framework)', () => {
  it('has ten ordered categories each with low ≤ target ≤ high', () => {
    expect(BOM_CATEGORIES).toHaveLength(10);
    for (const cat of BOM_CATEGORIES) {
      expect(cat.lowLakh).toBeLessThanOrEqual(cat.targetLakh);
      expect(cat.targetLakh).toBeLessThanOrEqual(cat.highLakh);
      expect(cat.budgetStatus).toBeTruthy();
      expect(cat.includes.length).toBeGreaterThan(0);
      expect(cat.excludes.length).toBeGreaterThan(0);
    }
  });

  it('totals sit inside the 9–10 lakh framework with a 9.5 lakh target', () => {
    const totals = bomTotals();
    expect(totals.lowLakh).toBeGreaterThanOrEqual(9);
    expect(totals.targetLakh).toBeCloseTo(9.5, 5);
    expect(totals.highLakh).toBeLessThanOrEqual(10);
    expect(totals.lowLakh).toBeLessThan(totals.targetLakh);
    expect(totals.targetLakh).toBeLessThan(totals.highLakh);
  });

  it('budget helper text is derived from the category, never hard-coded', () => {
    const electrical = BOM_BY_ID.get('electrical')!;
    expect(budgetAllowanceText('electrical')).toContain('₹0.80 L');
    expect(budgetAllowanceText('electrical')).toContain(electrical.name);
    expect(budgetStatusText('contingency')).toContain('Preliminary budget allowance');
    expect(budgetStatusText('contingency')).toContain(BOM_BY_ID.get('contingency')!.budgetStatus);
  });
});

describe('mountain dimension consistency', () => {
  it('metrics derive from the geometry used to build the scene', () => {
    const m = mountainMetrics();
    expect(m.nominalDesignHeightM).toBe(params.mountain.height);
    expect(m.sampledMaxHeightM).toBeGreaterThanOrEqual(m.nominalDesignHeightM - 1e-9);
    expect(m.footprintXM).toBeCloseTo(params.mountain.baseRadiusX * 2, 6);
    expect(m.footprintYM).toBeCloseTo(params.mountain.baseRadiusY * 2, 6);
    // Cached call returns the identical numbers (single source of truth).
    expect(mountainMetrics()).toEqual(m);
  });

  it('keeps the nominal height inside the stated 10–15 ft range', () => {
    const m = mountainMetrics();
    const feet = m.nominalDesignHeightM / 0.3048;
    expect(feet).toBeGreaterThanOrEqual(10);
    expect(feet).toBeLessThanOrEqual(15);
  });

  it('still discloses the unresolved width discrepancy rather than hiding it', () => {
    const m = mountainMetrics();
    // The brief's unconfirmed 10–15 ft width reference is smaller than the
    // illustrative footprint — the tests pin that the discrepancy exists.
    expect(m.footprintXM).toBeGreaterThan(15 * 0.3048);
  });
});

describe('Safety reset vs Return to home vs Reset demo', () => {
  it('E-stop latches and blocks drive commands until safety reset', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'start' });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 2);
    expect(Math.abs(sim.state.v)).toBeGreaterThan(0.05);

    sim.dispatch({ kind: 'estop' });
    expect(sim.state.estopLatched).toBe(true);
    expect(sim.state.brakeEngaged).toBe(true);
    // Emergency braking brings the carrier to rest before the latch snapshot.
    runFor(sim, 0.6);
    const latchedS = sim.state.s;

    // Ignored while latched: no motion may resume.
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 2);
    expect(sim.state.estopLatched).toBe(true);
    expect(Math.abs(sim.state.v)).toBeLessThan(1e-6);
    expect(sim.state.s).toBeCloseTo(latchedS, 6);

    // Safety reset clears the latch but does not move the carrier.
    sim.dispatch({ kind: 'reset' });
    expect(sim.state.estopLatched).toBe(false);
    expect(sim.state.phase).toBe('STOPPED');
    expect(sim.state.s).toBeCloseTo(latchedS, 6);
    expect(sim.state.message).toContain('Safety reset');
  });

  it('refuses a safety reset while the machine is still moving', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'start' });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 2);
    sim.dispatch({ kind: 'reset' });
    expect(sim.state.message).toContain('refused');
    expect(Math.abs(sim.state.v)).toBeGreaterThan(0.05);
  });

  it('Return to home performs a controlled travel to the lower terminal', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'start' });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 6);
    expect(sim.state.s).toBeGreaterThan(0.5);

    sim.dispatch({ kind: 'returnHome' });
    expect(sim.state.message).toContain('Return to home');
    runFor(sim, (sim.state.s / 0.2) + 8);
    expect(sim.state.s).toBeLessThan(1e-6);
    expect(Math.abs(sim.state.v)).toBeLessThan(1e-6);
    expect(sim.state.brakeEngaged).toBe(true);
  });

  it('Return to home at the lower terminal is a no-op message', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'returnHome' });
    expect(sim.state.message).toContain('already at the lower terminal');
    expect(sim.state.s).toBe(0);
  });

  it('Reset demo restores the complete initial state', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'start' });
    sim.dispatch({ kind: 'uphill' });
    runFor(sim, 6);
    // No terminal arrival yet, so the arrival counter is still zero.
    expect(sim.state.tripCount).toBe(0);
    expect(sim.state.s).toBeGreaterThan(0.5);
    expect(sim.state.speedScale).toBe(4);

    // Reset demo is refused while the machine is still moving.
    sim.dispatch({ kind: 'resetDemo' });
    expect(sim.state.speedScale).toBe(4);
    expect(sim.state.s).toBeGreaterThan(0.5);
    expect(sim.state.message).toContain('refused');

    sim.dispatch({ kind: 'stop' });
    runFor(sim, 20);
    expect(Math.abs(sim.state.v)).toBeLessThan(1e-9);

    sim.dispatch({ kind: 'resetDemo' });
    expect(sim.state.s).toBe(0);
    expect(sim.state.v).toBe(0);
    expect(sim.state.phase).toBe('IDLE');
    expect(sim.state.speedScale).toBe(1);
    expect(sim.state.tripCount).toBe(0);
    expect(sim.state.brakeEngaged).toBe(true);
    expect(sim.state.estopLatched).toBe(false);
    expect(sim.state.message).toContain('Ready');
  });

  it('safety reset keeps the chosen speed preset while reset demo clears it', () => {
    const sim = new SimulationController();
    sim.dispatch({ kind: 'speed', scale: 2 });
    sim.dispatch({ kind: 'estop' });
    sim.dispatch({ kind: 'reset' });
    expect(sim.state.speedScale).toBe(2);
    sim.dispatch({ kind: 'speed', scale: 4 });
    sim.dispatch({ kind: 'resetDemo' });
    expect(sim.state.speedScale).toBe(1);
  });
});

describe('working principle tour', () => {
  it('has the eight guided steps from the master plan', () => {
    expect(PRINCIPLE_STEPS).toHaveLength(8);
    expect(PRINCIPLE_STEPS[0].title).toContain('Motor');
    expect(PRINCIPLE_STEPS[7].title).toContain('Reverse');
    for (const step of PRINCIPLE_STEPS) {
      expect(step.caption.length).toBeGreaterThan(30);
      expect(step.highlight.length).toBeGreaterThan(0);
    }
  });

  it('every highlighted id exists in the engineering registry', () => {
    for (const step of PRINCIPLE_STEPS) {
      for (const id of step.highlight) {
        expect(ENGINEERING_BY_ID.has(id), `${step.title} -> ${id}`).toBe(true);
      }
    }
  });

  it('every step preset is a real camera preset', () => {
    // Independent expectation: the eight tour steps pin these camera presets.
    expect(PRINCIPLE_STEPS.map((s) => s.preset)).toEqual([
      'motor',
      'gearbox',
      'bull',
      'guides',
      'trolley',
      'cargo',
      'terminations',
      'lower',
    ]);
    for (const step of PRINCIPLE_STEPS) {
      expect(PANEL_PRESET_ORDER).toContain(step.preset);
    }
  });
});

describe('travel envelope sanity', () => {
  it('upper stop stays inside the plane distance', () => {
    expect(travelLength).toBeGreaterThan(10);
    expect(travelLength).toBeLessThan(14);
  });
});
