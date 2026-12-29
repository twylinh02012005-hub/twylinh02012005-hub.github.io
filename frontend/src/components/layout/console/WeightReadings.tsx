import { useAppDispatch } from '../../../app/hooks';
import { setBallastFill } from '../../../features/stowage/stowageSlice';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { LIGHTSHIP } from '../../../services/loadingStability';
import { PORTS } from '../../../services/stowage';
import type { OpsResult } from '../../../types/ship';
import { formatFixed as fmt } from '../../../utils/math';
import { Details } from '../../ui/icons';
import { Reading } from './Reading';

/** Thẻ Trọng lượng: các nhóm khối lượng và thanh nước dằn. */
export function WeightReadings({ ops }: { ops: OpsResult }) {
  const dispatch = useAppDispatch();
  const { containers, ballastFill } = useCalmStowage();
  const short = containers.filter((c) => c.feet === 20).length;
  return <>
    <Reading name="Lượng chiếm nước Δ">{`${fmt(ops.displacement, 0)} t`}</Reading>
    <Reading name="Trọng tải (DWT)">{`${fmt(ops.displacement - LIGHTSHIP.weight, 0)} t`}</Reading>
    <Reading name="Container">{`${short} × 20′, ${containers.length - short} × 40′`}</Reading>
    <Reading name="Số TEU">{ops.cargoTeu}</Reading>
    <Reading name="Khối lượng hàng">{`${fmt(ops.cargoWeight, 0)} t`}</Reading>
    <Reading name="Chất lỏng trong két">{`${fmt(ops.ballastWeight + ops.consumablesWeight, 0)} t`}</Reading>
    <Reading name="Nước dằn">{`${fmt(ballastFill * 100, 0)}%`}</Reading>
    <input aria-label="Nước dằn" type="range" min="0" max="100" value={Math.round(ballastFill * 100)} onChange={(e) => dispatch(setBallastFill(+e.target.value / 100))} />
    <Details summary={`Container theo cảng · ${ops.cargoTeu} TEU`}>
      {PORTS.map((p) => <div key={p.id}><i style={{ background: p.color }} />{p.name}<b>{containers.filter((c) => c.port === p.id).length}</b></div>)}
    </Details>
  </>;
}
