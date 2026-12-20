/**
 * Preliminary, planning-level bill-of-materials allowances for PHASE 2.
 *
 * These figures are budget envelopes inside the brief's INR 9–10 lakh project
 * allocation (INR 9.5 lakh balanced target, within the INR 15 lakh combined
 * programme). They are NOT supplier quotations, rate analysis or commitments.
 * Every line remains subject to engineering review, site verification and
 * competitive tendering.
 */

export type BomCategoryId =
  | 'civil'
  | 'structural'
  | 'rope'
  | 'mechanical'
  | 'carrier'
  | 'electrical'
  | 'safety'
  | 'installation'
  | 'engineering'
  | 'contingency';

export interface BomCategory {
  id: BomCategoryId;
  order: number;
  name: string;
  purpose: string;
  includes: string[];
  excludes: string[];
  lowLakh: number;
  targetLakh: number;
  highLakh: number;
  budgetStatus: string;
}

export const BOM_CATEGORIES: BomCategory[] = [
  {
    id: 'civil',
    order: 1,
    name: 'Civil construction',
    purpose: 'Site preparation, artificial agricultural mountain, retaining elements, drainage and foundation works.',
    includes: [
      'Artificial mountain formation (engineered fill / masonry concept) and topsoil',
      'Upper bench cut and retaining / toe protection',
      'Drainage channel, apron and erosion protection',
      'Concrete foundations and plinths for both terminals',
    ],
    excludes: ['Structural steel frames and platforms (Structural fabrication)', 'Geotechnical investigation and design fees (Engineering review)'],
    lowLakh: 2.15,
    targetLakh: 2.25,
    highLakh: 2.35,
    budgetStatus: 'Preliminary allowance — quantity survey and geotechnical input required',
  },
  {
    id: 'structural',
    order: 2,
    name: 'Structural fabrication',
    purpose: 'Fabricated steel support frames, loading platforms, anchor supports, guards and barriers.',
    includes: [
      'Lower and upper station structural steel frames and bracing',
      'Loading / unloading deck grating and platforms',
      'Anchor saddles, support posts and guide-sheave pedestals',
      'Safety barriers, machine guards and brackets',
    ],
    excludes: ['Concrete foundations (Civil construction)', 'Mechanical drive components (Mechanical transmission)'],
    lowLakh: 1.27,
    targetLakh: 1.35,
    highLakh: 1.43,
    budgetStatus: 'Preliminary allowance — fabrication drawings and steel rate analysis pending',
  },
  {
    id: 'rope',
    order: 3,
    name: 'Rope system',
    purpose: 'Track rope, haul rope, hanger rope, terminations, anchors and tensioning hardware.',
    includes: [
      'Fixed track rope and moving haul rope (test certificates required at procurement; none are included in this study)',
      'Hanger rope / sling assembly',
      'Rope sockets, ferrules, turnbuckles and tensioning hardware',
      'Anchor saddles, rope clips and corrosion protection',
    ],
    excludes: ['Sheaves and drive machinery (Mechanical transmission)', 'Independent third-party rope certification (Engineering review)'],
    lowLakh: 1.03,
    targetLakh: 1.1,
    highLakh: 1.17,
    budgetStatus: 'Preliminary allowance — rope grade, diameter and tension to be calculated',
  },
  {
    id: 'mechanical',
    order: 4,
    name: 'Mechanical transmission',
    purpose: 'Motor, VFD, coupling, brake, gearbox, shafts, bearings, bull wheels, return wheel and guide sheaves.',
    includes: [
      'Three-phase motor, VFD and associated power/control cabling within the drive package',
      'Coupling, spring-applied brake and helical-bevel gearbox',
      'Drive shaft, bearings and bearing housings',
      'Bull wheels, return wheel, guide sheaves and sheave shafts',
    ],
    excludes: ['Main electrical panel and site supply (Electrical & control systems)', 'Foundations and pedestals (Civil / Structural)'],
    lowLakh: 1.08,
    targetLakh: 1.15,
    highLakh: 1.22,
    budgetStatus: 'Preliminary allowance — drive sizing, torque and bearing life calculations pending',
  },
  {
    id: 'carrier',
    order: 5,
    name: 'Carrier assembly',
    purpose: 'Trolley, grooved rollers, haul-rope grip, retention device, hanger and agricultural basket.',
    includes: [
      'Trolley frame and two grooved track-rope rollers with bearings',
      'Adjustable haul-rope grip and retention / anti-derailment hardware',
      'Hanger, shackle and pivot assembly',
      'Galvanised cargo basket, securing straps and replaceable liner',
    ],
    excludes: ['Produce payload (not a project cost)', 'Rope grips supplied with rope (Rope system)'],
    lowLakh: 0.42,
    targetLakh: 0.45,
    highLakh: 0.48,
    budgetStatus: 'Preliminary allowance — payload-to-dead-mass ratio to be confirmed',
  },
  {
    id: 'electrical',
    order: 6,
    name: 'Electrical and control systems',
    purpose: 'Main control panel, VFD integration, operator controls, limit switches, earthing and cabling.',
    includes: [
      'Electrical control panel with isolator, MCB/RCCB protection and VFD enclosure',
      'Push-button station, indicators and interposing relays / PLC option',
      'Travel limit switches and final over-travel protection concept',
      'Earthing conductor, earth pit / electrode and bonding jumpers',
    ],
    excludes: ['Electricity supply extension, transformer or utility connection (unconfirmed scope)', 'Motor and VFD hardware (Mechanical transmission allowance)'],
    lowLakh: 0.8,
    targetLakh: 0.85,
    highLakh: 0.9,
    budgetStatus: 'Preliminary allowance — electrical supply, voltage and protection coordination unconfirmed',
  },
  {
    id: 'safety',
    order: 7,
    name: 'Safety equipment',
    purpose: 'Emergency-stop hardware, warning signs, guards, barriers and fall-protection provisions.',
    includes: [
      'Emergency-stop mushroom head(s), latching mechanism and warning beacon',
      'Machine guards, nip-point protection and interlocked access panels',
      'Handrails, toe boards, signage and barricading',
      'First-line rescue / manual-release provisions (subject to risk assessment)',
    ],
    excludes: ['Certified safety PLC / SIL-rated control (not in current scope)', 'Operator training and PPE'],
    lowLakh: 0.28,
    targetLakh: 0.3,
    highLakh: 0.32,
    budgetStatus: 'Preliminary allowance — risk assessment and safety-rating review required',
  },
  {
    id: 'installation',
    order: 8,
    name: 'Installation and testing',
    purpose: 'Erection, rope pulling and tensioning, alignment, commissioning and load proving.',
    includes: [
      'Site erection, bolting, alignment and rope stringing',
      'Drive alignment, brake adjustment and electrical commissioning',
      'No-load and proof-load testing under engineer supervision',
      'Snagging, painting / galvanising touch-up and handover demonstrations',
    ],
    excludes: ['Major civil works (Civil construction)', 'Third-party inspection fees (Engineering review)'],
    lowLakh: 0.76,
    targetLakh: 0.8,
    highLakh: 0.84,
    budgetStatus: 'Preliminary allowance — assumes road / crane access confirmed during site survey',
  },
  {
    id: 'engineering',
    order: 9,
    name: 'Engineering review',
    purpose: 'Independent design calculations, geotechnical review, safety risk assessment and certification coordination.',
    includes: [
      'Structural, foundation and slope-stability verification',
      'Rope, drive, brake and shaft calculations; bearing and fatigue checks',
      'Electrical protection and safety control review',
      'Drawing approval, third-party inspection and test-certificate coordination',
    ],
    excludes: ['Construction management or turnkey project management fees (not scoped)', 'Utility liaison charges (unconfirmed)'],
    lowLakh: 0.53,
    targetLakh: 0.55,
    highLakh: 0.57,
    budgetStatus: 'Preliminary allowance — mandatory before fabrication or hardware procurement',
  },
  {
    id: 'contingency',
    order: 10,
    name: 'Contingency',
    purpose: 'Reserve for unresolved site conditions, design changes and price variation within the approved budget.',
    includes: ['Design development reserve', 'Unforeseen site-condition allowance', 'Price-variation reserve'],
    excludes: ['Scope expansion beyond the single-span goods ropeway', 'Utility supply upgrade or land acquisition'],
    lowLakh: 0.68,
    targetLakh: 0.7,
    highLakh: 0.72,
    budgetStatus: 'Held reserve — released only through documented change control',
  },
];

export const BOM_BY_ID: ReadonlyMap<BomCategoryId, BomCategory> = new Map(
  BOM_CATEGORIES.map((c) => [c.id, c]),
);

export interface BomTotals {
  lowLakh: number;
  targetLakh: number;
  highLakh: number;
}

export function bomTotals(): BomTotals {
  const round = (n: number): number => Math.round(n * 100) / 100;
  return {
    lowLakh: round(BOM_CATEGORIES.reduce((sum, c) => sum + c.lowLakh, 0)),
    targetLakh: round(BOM_CATEGORIES.reduce((sum, c) => sum + c.targetLakh, 0)),
    highLakh: round(BOM_CATEGORIES.reduce((sum, c) => sum + c.highLakh, 0)),
  };
}

/**
 * Terminology used everywhere the two parallel ropes are described.
 * "Lane offset" is the distance from the machine centreline to one track rope;
 * "lane separation" is the distance between the two ropes, i.e. twice it.
 */
export const LANE_TERMINOLOGY =
  'lane offset 0.45 m from the centreline (lane separation 0.90 m)';

/**
 * Hardware implied by the Phase 3A dual-cart layout that is deliberately NOT
 * costed in this preliminary BOM. Listed so the budget cannot be read as the
 * price of what the prototype draws.
 */
export const PHASE_3A_UNCOSTED: string[] = [
  'Second fixed track rope, its terminations and tensioning allowance',
  'Third and fourth track-rope saddles at each terminal',
  'Second cart body, hanger, four wheels, two grips and retention keepers',
  'Duplicated upper and lower limit switches, cabling and interlocking',
  'Any station steelwork widening required by two parallel lanes',
];

/** Format lakhs as a rupee figure without pretending to be a quotation. */
export function formatLakh(value: number): string {
  return `₹${value.toFixed(2)} L`;
}

export function bomCategory(bomCategoryId: BomCategoryId): BomCategory {
  const c = BOM_BY_ID.get(bomCategoryId);
  if (!c) throw new Error(`Unknown BOM category: ${bomCategoryId}`);
  return c;
}

export function budgetAllowanceText(bomCategoryId: BomCategoryId): string {
  const c = bomCategory(bomCategoryId);
  return `${formatLakh(c.lowLakh)}–${c.highLakh.toFixed(2).replace('₹', '')} (target ${formatLakh(c.targetLakh)}) · ${c.name} allowance (preliminary)`;
}

export function budgetStatusText(bomCategoryId: BomCategoryId): string {
  return `Preliminary budget allowance — not a supplier quotation. ${bomCategory(bomCategoryId).budgetStatus}.`;
}
