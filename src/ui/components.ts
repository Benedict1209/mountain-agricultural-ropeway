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
    name: 'Bull wheel (drive sheave)',
    category: 'Drive',
    purpose:
      'Transfers drive torque into the haul rope. The loop solver gives this wheel a 165.5° wrap, so it develops friction over most of its circumference.',
    note:
      'Pitch radius 0.30 m and width 0.075 m are illustrative scene values. The wrap is computed, not copied from the source plan, whose 218° estimate conflicts with its own coordinates.',
    preset: 'bull',
    classification: 'ILL',
  },
  {
    id: 'drive',
    name: 'Motor, brake, coupling & gearbox',
    category: 'Drive',
    purpose:
      'Electric motor drives through a coupling and gearbox to a vertical output shaft keyed to the bull wheel. A spring-applied brake disc holds the line when stopped.',
    note:
      'Motor power, torque, gearbox rating and brake holding torque are all deliberately null. This is a kinematic illustration, not a drive selection.',
    preset: 'motor',
    classification: 'ENG / PVAL',
  },
  {
    id: 'guides',
    name: 'Guide / deflection sheaves',
    category: 'Rope guidance',
    purpose:
      'Two grooved sheaves deflect the unloaded return leg so it clears the deck and stays in its own lane. They spin at rope speed and develop measurable wrap.',
    note:
      'A straight carrier lane tangent to equal wheels cannot wrap an intermediate sheave, so both guides sit on the return leg. This is a documented correction to the source layout.',
    preset: 'guides',
    classification: 'ILL',
  },
  {
    id: 'haul',
    name: 'Moving haul rope',
    category: 'Rope',
    purpose:
      'Continuous closed loop driven by the bull wheel. The carrier grips the lower (carry) leg; the upper (return) leg runs back through the guide sheaves.',
    note:
      'Diameter 12 mm is a provisional illustrative value. Rope construction, tension and certification require engineering selection.',
    preset: 'overview',
    classification: 'ILL / ENG',
  },
  {
    id: 'track',
    name: 'Fixed track rope',
    category: 'Rope',
    purpose:
      'Stationary high-strength rope that carries the trolley rollers and therefore the entire vertical load of the carrier. Anchored at both terminals.',
    note:
      'Diameter 24 mm and the illustrative sag are scene values only. Track-rope tension and anchor loads are undefined.',
    preset: 'overview',
    classification: 'ILL / ENG',
  },
  {
    id: 'trolley',
    name: 'Trolley & haul-rope grip',
    category: 'Carrier',
    purpose:
      'Two grooved rollers ride the fixed track rope while an adjustable grip clamps the moving haul rope below it. The frame keeps both ropes in their lanes.',
    note:
      'The prototype shows a two-roller carriage with a kinematic grip. Roller bearings, grip force and wear life are not designed here.',
    preset: 'trolley',
    classification: 'ILL',
  },
  {
    id: 'cargo',
    name: 'Hanger & produce basket',
    category: 'Payload',
    purpose:
      'Gravity-hung basket carrying crates and sacks of agricultural produce. A damped pivot lets it swing naturally during acceleration and braking.',
    note:
      'Payload mass, basket capacity and structural ratings are deliberately undefined. Goods only — never passengers.',
    preset: 'trolley',
    classification: 'UNC / ENG',
  },
  {
    id: 'upper',
    name: 'Upper terminal & return wheel',
    category: 'Terminal',
    purpose:
      'Return sheave redirects the haul rope at the top of the line. The unloading deck sits on a cut bench with a short shelter frame.',
    note:
      'Bench elevation 2.80 m and deck top 3.00 m are illustrative. The bench cut, retaining condition and foundations need geotechnical design.',
    preset: 'upper',
    classification: 'ILL / ENG',
  },
  {
    id: 'anchor',
    name: 'Track-rope anchors',
    category: 'Structure',
    purpose:
      'Saddles beyond each wheel station terminate the fixed track rope and transfer its tension into the station structure.',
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

export const PRESET_ORDER: CameraPresetId[] = [
  'overview',
  'mountain',
  'lower',
  'upper',
  'motor',
  'bull',
  'guides',
  'trolley',
  'follow',
  'top',
  'isometric',
  'front',
  'side',
  'return',
  'cargo',
  'terminations',
];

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
      'The coupling links motor to gearbox, which reduces speed and multiplies torque onto the vertical output shaft — brake disc included in the train.',
    preset: 'motor',
    highlight: ['coupling', 'gearbox', 'brake', 'drive-shaft'],
  },
  {
    title: '3 · Bull wheel rotation',
    caption:
      'The output shaft turns the bull wheel; its 165.5° of rope wrap is what lets friction drag the haul rope around the loop.',
    preset: 'bull',
    highlight: ['bull-wheel'],
  },
  {
    title: '4 · Haul-rope movement',
    caption:
      'The closed haul-rope loop travels continuously — carry leg under load, return leg running back through the two guide sheaves.',
    preset: 'guides',
    highlight: ['haul-rope', 'guide-sheave-a', 'guide-sheave-b'],
  },
  {
    title: '5 · Trolley movement',
    caption:
      'The trolley rollers ride the fixed track rope while the grip clamps the moving haul rope, so the carrier is dragged along the span.',
    preset: 'trolley',
    highlight: ['trolley-frame', 'trolley-wheels', 'haul-grip', 'track-rope'],
  },
  {
    title: '6 · Cargo transportation',
    caption:
      'The hanger swings freely below, keeping the produce basket upright while the payload travels up the incline — goods only, never passengers.',
    preset: 'cargo',
    highlight: ['hanger', 'cargo-basket'],
  },
  {
    title: '7 · Terminal arrival',
    caption:
      'The upper limit switch ends the slow approach at the stopping point; the over-travel stop is the independent back-up beyond it.',
    preset: 'terminations',
    highlight: ['limit-switches', 'anchors', 'return-wheel'],
  },
  {
    title: '8 · Reverse transportation',
    caption:
      'The same drive reverses: the bull wheel turns the other way, the haul rope carries the emptied carrier back down to the loading deck.',
    preset: 'lower',
    highlight: ['bull-wheel', 'haul-rope', 'trolley-frame'],
  },
];
