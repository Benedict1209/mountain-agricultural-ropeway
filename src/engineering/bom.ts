/**
 * Preliminary, planning-level bill-of-materials allowances for PHASE 2 / 3A / 3B.
 *
 * These figures are budget envelopes inside the brief's INR 9–10 lakh project
 * allocation (INR 9.5 lakh balanced target, within the INR 15 lakh combined
 * programme). They are NOT supplier quotations, rate analysis or commitments.
 * Every line remains subject to engineering review, site verification and
 * competitive tendering.
 *
 * PHASE 3B NOTE: the INR 9.00 / 9.50 / 10.00 lakh planning allowances are
 * retained unchanged, but the Phase 3B mechanical refinement adds scope (two
 * spoked bull-wheel assemblies, ten guide wheels, ten individual fixed
 * guide-wheel support assemblies, associated bearings/shafts/hardware and
 * revised structural supports). Those additions are NOT separately priced and
 * no supplier quotations exist. The totals are therefore retained planning
 * envelopes, not a fully costed Phase 3B procurement estimate; final costing
 * is pending (see PHASE_3B_DELTA and PHASE_3B_UNPRICED below).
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
    purpose: 'Fabricated steel support frames, loading platforms, anchor supports, guide-wheel support assemblies, guards and barriers.',
    includes: [
      'Lower and upper station structural steel frames and bracing (upper deck widened for the Phase 3B guide-wheel supports)',
      'Loading / unloading deck grating and platforms',
      'Anchor saddles, support posts and ten individual fixed guide-wheel support assemblies (base plates, pedestal columns, portal yokes, gussets, anchor bolts)',
      'Safety barriers, machine guards and brackets',
    ],
    excludes: ['Concrete foundations (Civil construction)', 'Guide-wheel shafts and bearings (Mechanical transmission)', 'Mechanical drive components (Mechanical transmission)'],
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
    purpose: 'Motor, VFD, coupling, brake, gearbox, shafts, bearings, spoked bull wheels, return wheel and ten guide wheels.',
    includes: [
      'Three-phase motor, VFD and associated power/control cabling within the drive package',
      'Coupling, spring-applied brake and helical-bevel gearbox',
      'Drive shaft, bull/return wheel bearings and housings, and guide-wheel bearings, shafts and housings',
      'Two spoked grooved/flanged bull-wheel assemblies (drive + passive return) and ten spoked grooved/flanged guide wheels',
    ],
    excludes: ['Main electrical panel and site supply (Electrical & control systems)', 'Guide-wheel support steelwork and foundations (Structural / Civil)'],
    lowLakh: 1.08,
    targetLakh: 1.15,
    highLakh: 1.22,
    budgetStatus: 'Preliminary allowance — drive sizing, torque and bearing life calculations pending',
  },
  {
    id: 'carrier',
    order: 5,
    name: 'Carrier assembly',
    purpose:
      'Reference-styled carrier (identical for Carrier A and Carrier B): four-wheel tandem trolley, haul-rope attachment, articulated suspension, central hanger and red reinforced steel produce basket.',
    includes: [
      'Two heavy-duty tandem bogie frames per carrier with grooved trolley wheels, horizontal axles, bearings and axle retainers (4 wheels per carrier, 8 total)',
      'Rigid main connecting frame with cross-members, connecting plates, clevis brackets and two bogie pivots',
      'Two conceptual haul-rope clamp stations per carrier with sag-following straps (grip mechanism unverified)',
      'Articulated suspension linkage (reinforced brackets, V-arms, equaliser disc, toothed quadrant, apex pin) and central hanger bracket',
      'Open-top red-painted reinforced steel goods basket with framed panels, corner posts, stiffeners, skids and mounting cross-beam, plus securing straps',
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
  'lane offset 0.55 m from the centreline (lane separation 1.10 m)';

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

/** How a Phase 3B change sits against the retained planning allowances. */
export type Phase3BBudgetBasis =
  | 'existing-allowance'
  | 'proposed-addition-unpriced'
  | 'affected-existing';

export interface Phase3BDeltaRow {
  id: string;
  item: string;
  change: string;
  quantity: string;
  category: BomCategoryId;
  basis: Phase3BBudgetBasis;
  note: string;
}

/**
 * Transparent Phase 3B budget-delta table. The planning allowances
 * (INR 9.00 / 9.50 / 10.00 lakh) are retained unchanged, so every Phase 3B
 * addition is shown as unpriced scope inside the retained category envelope
 * rather than being silently absorbed or assigned an invented figure.
 */
export const PHASE_3B_DELTA: Phase3BDeltaRow[] = [
  {
    id: 'bull-wheel-assemblies',
    item: 'Bull-wheel assemblies (drive + passive return)',
    change:
      'Replaces the Phase 3A single-piece sheaves with two spoked, grooved, twin-flange wheels: revolved rim, two bolted flange rings, eight spokes, hub, through shaft, bearings/housings and fasteners',
    quantity: '2 assemblies (1 drive + 1 passive return)',
    category: 'mechanical',
    basis: 'existing-allowance',
    note: 'Retained inside the Mechanical transmission allowance; revised scope is NOT separately priced and no supplier quotation exists.',
  },
  {
    id: 'guide-wheels',
    item: 'Guide wheels (downhill routing + uphill support rollers)',
    change:
      'Replaces two guide sheaves with ten spoked grooved/flanged wheels: six downhill vertical-dip routing wheels (3 per lane: entry, bottom, exit, all on vertical ROPE_V axles) and four uphill straight support rollers (2 per lane)',
    quantity: '10 wheels (net +8 vs Phase 3A)',
    category: 'mechanical',
    basis: 'proposed-addition-unpriced',
    note: 'Additional wheels, flanges and grooved rims are unpriced; to be costed against the retained Mechanical transmission allowance.',
  },
  {
    id: 'guide-support-assemblies',
    item: 'Individual guide-wheel mechanical support assemblies (stakeholder terminology: transformer)',
    change:
      'New fixed supports — one per guide wheel: base plate, grout pad, anchor bolts, pedestal column, portal yoke, gussets and bearing housing brackets',
    quantity: '10 assemblies (6 lower + 4 upper)',
    category: 'structural',
    basis: 'proposed-addition-unpriced',
    note: 'Additional fabricated steelwork and fixings are unpriced; to be costed against the retained Structural fabrication allowance. Purely mechanical fixed supports, not electrical transformers.',
  },
  {
    id: 'bearings-shafts-hardware',
    item: 'Bearings, shafts and mounting hardware',
    change:
      'Two bearings and one through shaft per guide wheel (20 guide bearings, 10 guide shafts), plus bull/return bearing sets, bearing housings, caps, cover plates, anchor bolts and fasteners',
    quantity: 'Guide supports: 20 bearings, 10 shafts; bull/return: 4 bearings',
    category: 'mechanical',
    basis: 'proposed-addition-unpriced',
    note: 'Bearing and hardware quantities are not separately priced; exact bearing type and life calculation remain pending.',
  },
  {
    id: 'revised-structural-supports',
    item: 'Revised structural supports and station decks',
    change:
      'Upper deck widened to ≈3.2 m for the four uphill support mounts; lower deck mounts for six downhill vertical-dip supports and cross-section display stand; ten grouted mounting locations',
    quantity: '2 station decks + 10 support mounting locations',
    category: 'structural',
    basis: 'proposed-addition-unpriced',
    note: 'Steelwork revisions are unpriced pending fabrication drawings and rate analysis.',
  },
  {
    id: 'haul-rope-revised',
    item: 'Haul rope (revised closed-loop geometry)',
    change:
      'Closed-loop length revised from ≈32.57 m (Phase 3A) to ≈33.14 m with the eight-circle 3D vertical-dip downhill route; diameter unchanged (12 mm illustrative)',
    quantity: '1 loop',
    category: 'rope',
    basis: 'affected-existing',
    note: 'Length change is small and carried inside the retained Rope system allowance; rope grade, tension and fatigue remain unverified.',
  },
  {
    id: 'guards-revised',
    item: 'Machine guards and brackets (revised)',
    change:
      'Guard concepts adapted to the spoked bull wheels, ten guide wheels and vertical-dip routing cluster',
    quantity: '4 guard concepts (illustrative)',
    category: 'safety',
    basis: 'affected-existing',
    note: 'No separate Phase 3B cost is assigned; aperture, reach and interlock requirements remain subject to risk assessment.',
  },
  {
    id: 'carrier-trolley-redesign',
    item: 'Carrier four-wheel tandem trolley and frame (both carriers)',
    change:
      'Replaces the two-wheel trolley/placeholder retainer with the reference-styled four-wheel tandem trolley: 8 grooved wheels (4 per carrier) on 4 tandem bogies, 8 horizontal axles with bearings and retainers, 4 bogie pivots and 2 rigid main connecting frames',
    quantity: '2 identical carriers: 8 wheels, 8 axle/bearing assemblies, 4 bogie frames, 4 pivots, 2 main frames',
    category: 'mechanical',
    basis: 'proposed-addition-unpriced',
    note: 'Unpriced scope inside the retained Carrier assembly allowance; no supplier quotation exists and wheel/grip hardware is not yet selected.',
  },
  {
    id: 'carrier-suspension-basket-redesign',
    item: 'Haul-rope attachment, articulated suspension, hanger and red steel basket (both carriers)',
    change:
      'Replaces the single grip, simple hanger and timber slatted basket with 4 conceptual haul-rope clamp stations and straps, 2 articulated suspension linkages (V-arms, equaliser disc, toothed quadrant, apex pin), 2 central hanger brackets and 2 open-top red-painted reinforced steel baskets with mounting cross-beams',
    quantity: '2 identical carriers: 4 clamp stations, 2 suspension linkages, 2 hangers, 2 red steel baskets',
    category: 'mechanical',
    basis: 'proposed-addition-unpriced',
    note: 'Unpriced scope inside the retained Carrier assembly allowance; the exact haul-rope grip mechanism is conceptual and unvalidated, and the existing straps/bands are retained.',
  },
  {
    id: 'engineering-review-phase3b',
    item: 'Engineering review for Phase 3B scope',
    change:
      'Additional checks required: bull-wheel rim/groove/flange and spoke design, ten support load paths, vertical-dip routing clearance, guide-wheel bearing life and rope fatigue, four-wheel carrier bogie/pivot/suspension strength and haul-rope grip validation',
    quantity: '1 extended review scope',
    category: 'engineering',
    basis: 'existing-allowance',
    note: 'Retained inside the Engineering review allowance; mandatory before any fabrication or procurement.',
  },
];

/**
 * Phase 3B items deliberately NOT costed. The retained INR 9.00 / 9.50 /
 * 10.00 lakh totals are planning envelopes only and must not be read as a
 * fully costed Phase 3B procurement estimate.
 */
export const PHASE_3B_UNPRICED: string[] = [
  'Two complete spoked grooved/flanged bull-wheel assemblies (fabrication/casting, machining, balancing)',
  'Ten spoked grooved/flanged guide wheels (six routing, four support)',
  'Ten individual fixed guide-wheel mechanical support assemblies (fabricated steelwork, bearing housings, anchor bolts)',
  'Guide-wheel bearings, shafts, seals, fasteners and spare wear parts',
  'Revised upper/lower deck steelwork and ten grouted mounting locations',
  'Additional guarding for the spoked bull wheels and downhill routing cluster',
  'Freight, erection and alignment labour for the additional wheels and supports',
  'Eight grooved trolley wheels with sealed bearings, axles, bearing caps and axle retaining hardware (illustrative donor hardware not selected)',
  'Four tandem bogie frames, four bogie pivots and two welded main connecting frames (fabricated steelwork)',
  'Four conceptual haul-rope clamp stations with sag-following straps (grip design and rope compatibility unverified)',
  'Two articulated suspension linkages with equaliser discs, toothed quadrants and pins, two central hanger brackets',
  'Two red-painted reinforced steel goods baskets with framed panels, skids and mounting cross-beams',
];

/** Plain-language budget status shown in the BOM modal and docs. */
export const PHASE_3B_BUDGET_NOTE =
  'Phase 3B mechanical refinement: the INR 9.00 / 9.50 / 10.00 lakh planning allowances are retained unchanged. Phase 3B additions (2 bull-wheel assemblies, 10 guide wheels, 10 individual support assemblies, bearings/shafts/hardware, revised structural supports and the redesigned four-wheel tandem carriers with articulated suspension and red steel baskets) are unpriced scope inside those retained envelopes — not supplier quotations and not a fully costed procurement estimate. Final procurement costing is pending.';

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
