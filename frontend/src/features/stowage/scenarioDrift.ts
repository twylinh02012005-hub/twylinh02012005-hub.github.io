import type { LessonSetup } from '../../services/lessons';
import type { CargoContainer } from '../../services/stowage';
import { cargoInPlacement } from './rules';
import type { StowageState } from './state';

/** Hàng không kể thứ tự và số hiệu. */
const keyOf = (items: CargoContainer[]) =>
  items.map((c) => [c.bay, c.row, c.zone, c.tier, c.feet, c.half, c.port, c.weight].join()).sort().join(';');

/** So với kịch bản gốc để biết hàng, két hoặc tỷ trọng đã được chỉnh, hoặc chỉ nạp một vùng. */
export function scenarioDrift(setup: LessonSetup, state: Pick<StowageState, 'containers' | 'tankFills' | 'ballastFill' | 'density'>): '' | 'hold' | 'deck' | 'edited' {
  const tanksChanged = setup.tankFills
    ? Object.entries(setup.tankFills).some(([id, fill]) => Math.abs((state.tankFills?.[id] ?? -1) - fill) > 1e-6)
    : !!state.tankFills || Math.abs(state.ballastFill - setup.ballastFill) > 1e-6;
  if (state.density !== setup.density || tanksChanged) return 'edited';
  const onboard = keyOf(state.containers);
  if (onboard === keyOf(setup.containers)) return '';
  return (['hold', 'deck'] as const).find((zone) => onboard === keyOf(cargoInPlacement(setup.containers, zone))) ?? 'edited';
}
