import { params } from '../config/parameters';
import { carrierVerticalTravel, sinTheta, travelLength } from '../config/derived';
import type { Direction, Lane, PayloadScenarioId } from '../types';

/**
 * Idealized payload / gravity-assistance model.
 *
 * SCOPE: demonstration only. Payload values are goods payloads (kg), the
 * 200 kg figure is a provisional target and NOT a verified safe working load.
 * All forces and energies are idealized point-mass calculations that ignore
 * rope mass, friction, sheave inertia, wind and drivetrain losses. They are
 * NOT measured electricity savings and must never be used to size a motor,
 * brake or rope.
 */

export type PayloadScenarioKey = Exclude<PayloadScenarioId, 'custom'>;

export interface PayloadScenarioDef {
  id: PayloadScenarioKey;
  label: string;
  descendingKg: number;
  ascendingKg: number;
  description: string;
}

export const PAYLOAD_SCENARIOS: readonly PayloadScenarioDef[] = [
  {
    id: 'nominal',
    label: 'Nominal 200 / 150',
    descendingKg: 200,
    ascendingKg: 150,
    description: 'Default demonstration: heavier load descends, lighter load ascends.',
  },
  {
    id: 'reduced',
    label: 'Reduced 180 / 100',
    descendingKg: 180,
    ascendingKg: 100,
    description: 'Reduced descending load with a light ascending load.',
  },
  {
    id: 'equal',
    label: 'Equal 200 / 200',
    descendingKg: 200,
    ascendingKg: 200,
    description: 'Equal payloads: gravity terms cancel; motor must overcome losses.',
  },
  {
    id: 'heavierAscending',
    label: 'Heavier ascending 150 / 200',
    descendingKg: 150,
    ascendingKg: 200,
    description: 'Heavier load climbs: motor assistance is required.',
  },
  {
    id: 'empty',
    label: 'Empty 0 / 0',
    descendingKg: 0,
    ascendingKg: 0,
    description: 'Both carriers empty; only carrier dead mass and losses would act.',
  },
];

export const PAYLOAD_DISCLAIMER =
  'Idealized demonstration only: frictionless point-mass estimate, excluding carrier dead mass, rope mass, friction, wind and drivetrain losses. Not a measured electricity saving and not a design calculation.';

/** Clamp a payload command to the provisional 0..maxKg target range. */
export function clampPayload(kg: number): number {
  const max = params.payload.maxKg;
  if (!Number.isFinite(kg)) return 0;
  return Math.max(0, Math.min(max, kg));
}

export interface MotionRoles {
  ascending: Lane;
  descending: Lane;
}

/**
 * Which cart is currently (or, at rest, next) ascending and descending.
 * While moving, the travel direction decides. At rest, the cart parked at the
 * lower terminal is the ascending cart and the upper cart the descending one.
 */
export function motionRoles(direction: Direction, s: number): MotionRoles {
  if (direction === 'up') return { ascending: 'A', descending: 'B' };
  if (direction === 'down') return { ascending: 'B', descending: 'A' };
  return s < travelLength / 2
    ? { ascending: 'A', descending: 'B' }
    : { ascending: 'B', descending: 'A' };
}

export function scenarioPayloads(
  id: PayloadScenarioKey,
  roles: MotionRoles,
): { payloadA: number; payloadB: number } {
  const def = PAYLOAD_SCENARIOS.find((s) => s.id === id) ?? PAYLOAD_SCENARIOS[0];
  const desc = clampPayload(def.descendingKg);
  const asc = clampPayload(def.ascendingKg);
  return {
    payloadA: roles.ascending === 'A' ? asc : desc,
    payloadB: roles.descending === 'B' ? desc : asc,
  };
}

export interface CounterbalanceState {
  payloadA: number;
  payloadB: number;
  maxKg: number;
  roles: MotionRoles;
  ascendingKg: number;
  descendingKg: number;
  /** descending payload minus ascending payload (kg). Positive favours descent. */
  massDifferenceKg: number;
  /** Incline angle used by the idealized estimate (radians). */
  inclineRad: number;
  inclineDeg: number;
  /** Idealized net line force along the incline (N); positive assists descent. */
  netGravityForceN: number;
  /** Vertical drop between carrier stops (m). */
  verticalTravelM: number;
  /** Idealized net gravitational energy per full one-way run (J); positive released. */
  netGravityEnergyJ: number;
  gravityAssisted: boolean;
  motorAssisted: boolean;
  balanced: boolean;
  /**
   * Simulated braking is required whenever the descending side is heavier,
   * because gravity would otherwise accelerate the line past the governed
   * speed. Braking remains independent of payload and is always required to
   * hold at rest and to stop at the terminals.
   */
  brakingRequired: boolean;
  /** Human-readable summary of the idealized condition. */
  conditionLabel: string;
}

export function counterbalance(
  payloadA: number,
  payloadB: number,
  direction: Direction,
  s: number,
): CounterbalanceState {
  const a = clampPayload(payloadA);
  const b = clampPayload(payloadB);
  const roles = motionRoles(direction, s);
  const ascendingKg = roles.ascending === 'A' ? a : b;
  const descendingKg = roles.descending === 'A' ? a : b;
  const diff = descendingKg - ascendingKg;
  const g = params.payload.gravity;
  const netGravityForceN = diff * g * sinTheta;
  const netGravityEnergyJ = diff * g * carrierVerticalTravel;
  const eps = 0.5;
  const gravityAssisted = diff > eps;
  const motorAssisted = diff < -eps;
  const balanced = !gravityAssisted && !motorAssisted;
  const conditionLabel = gravityAssisted
    ? 'Gravity-assisted descent — simulated braking must regulate speed'
    : motorAssisted
      ? 'Heavier ascending — motor assistance required'
      : 'Balanced — gravity terms cancel; motor must overcome losses';
  return {
    payloadA: a,
    payloadB: b,
    maxKg: params.payload.maxKg,
    roles,
    ascendingKg,
    descendingKg,
    massDifferenceKg: diff,
    inclineRad: Math.asin(sinTheta),
    inclineDeg: (Math.asin(sinTheta) * 180) / Math.PI,
    netGravityForceN,
    verticalTravelM: carrierVerticalTravel,
    netGravityEnergyJ,
    gravityAssisted,
    motorAssisted,
    balanced,
    brakingRequired: gravityAssisted,
    conditionLabel,
  };
}
