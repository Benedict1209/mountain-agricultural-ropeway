/** Entry point bundled by scripts/gen-docs.mjs so the docs are generated from source. */
export { ENGINEERING_COMPONENTS, COMPONENT_CATEGORIES, MODEL_STATUS_LABEL, componentCountByBomCategory } from '../src/engineering/registry';
export {
  BOM_CATEGORIES,
  bomTotals,
  formatLakh,
  budgetAllowanceText,
  budgetStatusText,
  PHASE_3A_UNCOSTED,
  PHASE_3B_DELTA,
  PHASE_3B_UNPRICED,
  PHASE_3B_BUDGET_NOTE,
  LANE_TERMINOLOGY,
} from '../src/engineering/bom';
export { PRINCIPLE_STEPS } from '../src/ui/components';
