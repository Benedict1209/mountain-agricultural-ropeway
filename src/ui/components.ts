import type { CameraPresetId, ComponentInfo } from '../types';

/**
 * Component descriptions used by the inspection panel.
 * Every entry deliberately avoids inventing a hardware rating.
 */
export const COMPONENTS: ComponentInfo[] = [
  {
    id: 'lower',
    name: 'Lower terminal & loading deck',
    category: 'Terminal',
    purpose:
      'Collection point for produce. The deck stages crates and sacks at loading height while the drive and bull wheel sit under the carrier stop.',
    note:
      'Deck top is 0.90 m (3.0 ft) above site ground, inside the stated 3–4 ft lower-terminal range. The deck, access and building form are illustrative.',
    preset: 'lower',
    classification: 'ILL / UPA',
  },
  {
    id: 'bull',
    name: 'Drive bull wheel (spoked, grooved)',
    category: 'Drive',
    purpose:
      'Lower powered terminal wheel. Transfers drive torque into the haul rope through a recessed circumferential groove between two raised retaining flanges. The 3D loop solver gives this wheel a 180.0° wrap over its pitch radius, feeding the two parallel lanes.',
    note:
      'Pitch radius 0.55 m, width 0.12 m, flange height 0.06 m and 8 spokes are illustrative scene values. The revolved rim profile seats a 12 mm haul rope on the groove bottom at pitch radius; the flanges guide the rope but are not by themselves a derailment-prevention device. Spoke count and proportions are presentation assumptions, not manufacturing dimensions.',
    preset: 'bull',
    classification: 'ILL',
  },
  {
    id: 'drive',
    name: 'Motor, brake, coupling & gearbox',
    category: 'Drive',
    purpose:
      'Electric motor drives through a coupling, simulated brake disc and gearbox to an inclined output shaft and flange keyed to the bull-wheel shaft. A spring-applied brake simulation holds the line when stopped.',
    note:
      'Motor power, torque, gearbox rating and brake holding torque are deliberately null. This is a kinematic illustration, not a drive selection.',
    preset: 'motor',
    classification: 'ENG / PVAL',
  },
  {
    id: 'guides',
    name: 'Guide wheels (4 downhill two-wheel routing + 4 uphill support rollers)',
    category: 'Rope guidance',
    purpose:
      'Eight individual grooved/flanged guide wheels, all on vertical-plane axles (ROPE_V). Four sit near the lower bull wheel as a two-wheel guide per lane (entry over, exit under: D-A1/A2 and D-B1/B2) with zero-wrap tangent contacts and a straight exit-to-bull segment; four sit near the upper station as straight-aligned zero-wrap support rollers (two per lane). Each spins independently at rope speed.',
    note:
      'Guide pitch radius 0.14 m, width 0.07 m, 5 spokes. Wraps, contact points and tangency are solved from the closed 3D haul-loop geometry. The vertical-dip routing follows the stakeholder sketch conceptually and requires engineering validation before manufacture.',
    preset: 'guides',
    classification: 'ILL',
  },
  {
    id: 'haul',
    name: 'Moving haul rope',
    category: 'Rope',
    purpose:
      'Continuous closed loop driven by the bull wheel along exact solved tangent lines and wrap arcs. Cart A grips the carry leg at lane A and Cart B grips the return leg at lane B, so both carts move in opposite directions.',
    note:
      'Diameter 12 mm and the ≈33.14 m solved 3D loop length are illustrative. Rope construction, tension and certification require engineering selection.',
    preset: 'overview',
    classification: 'ILL / ENG',
  },
  {
    id: 'track',
    name: 'Fixed track rope',
    category: 'Rope',
    purpose:
      'Two stationary, exactly parallel track ropes carry the carts’ enlarged grooved/flanged wheels: lane A at v = −0.55 m for Cart A and lane B at v = +0.55 m for Cart B. Both are anchored at both terminals and share the same free-span sag. They do not wrap around the drive or return wheels.',
    note:
      'Diameter 24 mm, the 0.55 m lane offset and the illustrative sag are scene values only. Track-rope tension and anchor loads are undefined.',
    preset: 'overview',
    classification: 'ILL / ENG',
  },
  {
    id: 'trolley',
    name: 'Four-wheel tandem carrier & haul-rope attachment',
    category: 'Carrier',
    purpose:
      'Each of the two identical carriers runs on four vertically oriented grooved trolley wheels: two tandem bogies of two wheels each, linked by a rigid main connecting frame. An articulated suspension linkage and central hanger carry the red steel goods basket, while two conceptual clamp stations hang from the bogies onto that lane’s moving haul-rope leg.',
    note:
      'Illustrative dimensions: groove rolling radius 0.12 m, 0.22 m wheelbase per bogie, bogie pivots at ±0.215 m, main frame and suspension sized to clear the track rope, haul rope and terminal guide wheels at both stops. Grip force, bearing life and structural strength are not designed here.',
    preset: 'trolley',
    classification: 'ILL',
  },
  {
    id: 'cargo',
    name: 'Central hanger & reinforced red steel basket',
    category: 'Payload',
    purpose:
      'Open-top red-painted steel goods basket with framed solid panels, mounting cross-beam and skids, hung from the suspension linkage apex pin. A damped pivot lets the basket swing naturally while staying gravity-aligned; crates and sacks appear when payload is enabled.',
    note:
      'Exterior basket 0.46 × 0.54 × 0.32 m. Payload mass, basket capacity and structural ratings are deliberately undefined; 200 kg per carrier is a provisional design target only. Goods only — never passengers.',
    preset: 'cargo',
    classification: 'UNC / ENG',
  },
  {
    id: 'upper',
    name: 'Upper terminal & passive return wheel',
    category: 'Terminal',
    purpose:
      'Enlarged spoked, grooved/flanged return sheave redirects the haul rope through a computed 180° wrap at the top of the line. It has no motor and rotates only as the rope passes over it. The unloading deck sits on a cut bench with a short shelter frame.',
    note:
      'Pitch radius 0.55 m, bench elevation 2.80 m and deck top 3.10 m are illustrative. The bench cut, retaining condition and foundations need geotechnical design. Tensioning carriage shown is schematic only.',
    preset: 'upper',
    classification: 'ILL / ENG',
  },
  {
    id: 'anchor',
    name: 'Track-rope anchors',
    category: 'Structure',
    purpose:
      'Four saddles beyond the wheel stations (one per lane at each terminal) terminate the two parallel fixed track ropes and transfer their tensions into the station structure.',
    note:
      'Anchor detail, rope end termination and foundation loads are not designed. A real installation needs certified terminations and a tensioning system.',
    preset: 'lower',
    classification: 'ENG / PVAL',
  },
  {
    id: 'mountain',
    name: 'Agricultural mountain & terraces',
    category: 'Site',
    purpose:
      'Artificial hillside with an irregular footprint, rocky outcrops, stepped cultivation terraces, a maintenance path and a cut bench for the upper terminal.',
    note:
      'Height ≈3.35 m (11.0 ft) is inside the stated 10–15 ft range. The ≈6.7 × 5.9 m base is larger than the unconfirmed 10–15 ft (3.0–4.6 m) width reference; that discrepancy is unresolved and disclosed.',
    preset: 'mountain',
    classification: 'UNC / ILL',
  },
  {
    id: 'path',
    name: 'Maintenance path',
    category: 'Site',
    purpose:
      'Winding footpath up the cultivated flank for porters and maintenance access to the upper bench.',
    note:
      'Alignment, grade and surface are illustrative. Real access needs a survey and an erosion/drainage design.',
    preset: 'mountain',
    classification: 'ILL',
  },
  {
    id: 'crops',
    name: 'Terrace crops',
    category: 'Agriculture',
    purpose:
      'Low leafy crop clumps on the terrace flats, giving scale and the agricultural context the ropeway exists to serve.',
    note:
      'Crop type is unspecified by the brief; the clumps are representative geometry, not an agronomic plan.',
    preset: 'mountain',
    classification: 'ILL',
  },
];

export const COMPONENT_BY_ID = new Map(COMPONENTS.map((c) => [c.id, c]));

/**
 * Single source of truth for camera preset order. The view panel, the digit
 * key shortcuts and the documentation all derive from this list, so they can
 * never disagree again.
 */
export const PANEL_PRESET_ORDER: CameraPresetId[] = [
  'overview',
  'mountain',
  'lower',
  'upper',
  'motor',
  'bull',
  'guides',
  'trolley',
  'follow',
  'cartA',
  'cartB',
  'top',
  'isometric',
  'front',
  'side',
  'return',
  'cargo',
  'terminations',
  'bullSection',
  'bullHub',
  'uphillGuides',
  'downhillGuides',
  'supportAssembly',
  'downhillRouting',
  'uphillRouting',
  'gearbox',
  'tensioning',
  'midpoint',
  'ropeSeparation',
  'exploded',
  'counterbalance',
  'bogie',
  'haulGrip',
  'suspension',
  'bothCarriers',
];

/** All presets, in panel order. */
export const PRESET_ORDER: CameraPresetId[] = PANEL_PRESET_ORDER;

/** Presets reachable with the digit keys 1-9 and 0, in that order. */
export const DIGIT_PRESET_ORDER: CameraPresetId[] = PANEL_PRESET_ORDER.slice(0, 10);

/**
 * Working-principle tour: eight guided steps matching the master plan.
 * Each step pins the camera, highlights the parts involved and shows one
 * sentence of explanation.
 */
export interface PrincipleStep {
  title: string;
  caption: string;
  preset: CameraPresetId;
  highlight: string[];
}

export const PRINCIPLE_STEPS: PrincipleStep[] = [
  {
    title: '1 · Motor operation',
    caption:
      'The electric motor converts electrical energy into rotary motion at its shaft; the VFD ramps it up smoothly instead of across-the-line starting.',
    preset: 'motor',
    highlight: ['motor', 'vfd'],
  },
  {
    title: '2 · Gearbox transmission',
    caption:
      'The coupling links motor to gearbox, which reduces speed and multiplies torque onto the inclined output shaft and flange keyed to the bull-wheel shaft — brake disc included in the train.',
    preset: 'gearbox',
    highlight: ['coupling', 'gearbox', 'brake', 'drive-shaft'],
  },
  {
    title: '3 · Bull wheel rotation',
    caption:
      'The output shaft turns the spoked bull wheel; its 180.0° solved rope wrap over the pitch radius lets friction drag the haul rope around the mixed-sense loop.',
    preset: 'bull',
    highlight: ['bull-wheel'],
  },
  {
    title: '4 · Haul-rope movement',
    caption:
      'The closed haul-rope loop travels continuously through four downhill two-wheel guides (two per lane) and four uphill support rollers — Cart A grips the carry leg at lane A while Cart B grips the return leg at lane B, so the carts move in opposite directions.',
    preset: 'guides',
    highlight: ['haul-rope', 'guide-D-A1', 'guide-D-A2', 'guide-D-B1', 'guide-D-B2'],
  },
  {
    title: '5 · Counterbalanced cart movement',
    caption:
      'Each carrier’s four grooved wheels run on two tandem bogies over its own fixed track rope; the rigid main frame shares load between the bogies while two clamp stations grip that lane’s moving haul-rope leg so the identical carriers move in opposite directions.',
    preset: 'trolley',
    highlight: [
      'trolley-frame',
      'trolley-wheels',
      'tandem-bogie',
      'bogie-pivot',
      'haul-grip',
      'track-rope',
      'retention',
    ],
  },
  {
    title: '6 · Cargo transportation',
    caption:
      'An articulated suspension linkage and central hanger keep the red steel produce baskets gravity-aligned as one carrier climbs while the other descends — goods only, never passengers.',
    preset: 'cargo',
    highlight: ['suspension-linkage', 'hanger', 'cargo-basket'],
  },
  {
    title: '7 · Terminal arrival',
    caption:
      'Each lane’s upper limit switch ends the slow approach at the stopping point; the mechanical over-travel stop is the independent back-up beyond it.',
    preset: 'terminations',
    highlight: ['limit-switches', 'anchors', 'return-wheel'],
  },
  {
    title: '8 · Reverse transportation',
    caption:
      'The same drive reverses: the bull wheel turns the other way, the haul rope carries Cart A back down while Cart B climbs, and simulated overspeed protection remains armed. The upper return wheel stays passive.',
    preset: 'lower',
    highlight: ['bull-wheel', 'haul-rope', 'trolley-frame'],
  },
];
