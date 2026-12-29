import { useAppDispatch } from '../../../app/hooks';
import { emptyShipBallast, setEmptyBallast, type EmptyBallast } from '../../../features/stowage/stowageSlice';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { ballastTonnes } from '../../../services/tanks';
import { Num } from '../../math/Num';
import { Choices } from './Choices';

const MODES: [EmptyBallast, string][] = [['berth', 'Nằm cầu'], ['sea', 'Ra biển']];

/** Mức nước dằn khi tàu hết hàng. Tàu đang không có hàng thì bấm là bơm luôn, và nút sáng theo mức nước thật trong két. */
export function EmptyBallastChoice() {
  const dispatch = useAppDispatch();
  const { emptyBallast, tankFills, ballastFill, containers, lift } = useCalmStowage();
  const empty = !containers.length && !lift;
  const levels = MODES.map(([mode]) => ({ mode, setup: emptyShipBallast(mode, tankFills) }));
  const pumped = levels.find(({ setup }) => Math.abs(setup.ballastFill - ballastFill) < 0.005)?.mode ?? null;
  const [berth, sea] = levels.map(({ setup }) => ballastTonnes(setup.tankFills));
  return <>
    <label>Nước dằn khi tàu hết hàng</label>
    <Choices value={empty ? pumped : emptyBallast} options={MODES} onChange={(mode) => dispatch(setEmptyBallast(mode))} />
    <small>Nằm cầu <Num value={berth} digits={0} unit="t" />: vừa đủ để tàu cân bằng. Ra biển <Num value={sea} digits={0} unit="t" />: chân vịt phải ngập hết.</small>
  </>;
}
