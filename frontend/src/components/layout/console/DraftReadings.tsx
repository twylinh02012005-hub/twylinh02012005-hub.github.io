import { useAppDispatch } from '../../../app/hooks';
import { setEmptyBallast } from '../../../features/stowage/stowageSlice';
import { useCalmDossier, useCalmStowage } from '../../../hooks/useCalmStowage';
import { useReadings } from '../../../hooks/useReadings';
import { FEEDER_DEPTH, FEEDER_DESIGN_DRAFT } from '../../../services/shipConstants';
import type { OpsResult } from '../../../types/ship';
import { formatFixed as fmt } from '../../../utils/math';
import { MathText } from '../../math/MathText';
import { Num } from '../../math/Num';
import { Flash } from '../../ui/Flash';
import { DashSample } from '../../ui/icons';
import { Steady } from '../../ui/Steady';
import { ShipProfile } from '../../ui/ShipProfile';
import { HeelGauge } from './HeelGauge';
import { Reading } from './Reading';
import { StatusCard } from './StatusCard';

/** Thẻ Mớn nước: kết luận, tư thế tàu và các mớn. */
export function DraftReadings({ ops }: { ops: OpsResult }) {
  const dispatch = useAppDispatch();
  const state = useCalmStowage();
  const { clearance } = useCalmDossier();
  const { status, stale } = useReadings();
  const { lift } = state;
  const empty = !state.containers.length && !lift;
  const { draftStern, draftBow, trimByStern } = ops;
  const mid = (draftStern + draftBow) / 2;
  const aground = clearance !== null && clearance <= 0;
  const trim = Math.abs(trimByStern) < 0.005 ? 'Cân bằng' : `${trimByStern > 0 ? 'Chúi lái' : 'Chúi mũi'} ${fmt(Math.abs(trimByStern))} m`;
  const drafts: [string, number][] = [['Mớn lái', draftStern], ['Mớn giữa', mid], ['Mớn mũi', draftBow]];
  return <>
    <Steady><StatusCard status={status} /></Steady>
    {lift?.bulk && <small className="tabular-nums">Số liệu khi đã {lift.kind === 'load' ? 'xếp' : 'dỡ'} {lift.done.length}/{lift.total} container</small>}
    {empty && status.checks.length > 0 && <button className="primary" onClick={() => dispatch(setEmptyBallast('sea'))}>Bơm nước dằn để ra biển</button>}
    {stale && <small role="status">Đang tính lại theo hàng mới…</small>}
    <HeelGauge ops={ops} />
    <ShipProfile state={state} draftStern={draftStern} draftBow={draftBow} className="w-full shrink-0" />
    {lift?.kind === 'load' && <small>Ô nét đứt là hàng chờ cẩu. Mũi tên cam chỉ bay đang làm.</small>}
    <small><MathText>Mớn hiện tại (m)</MathText>{'　'}<span className="text-red-700 dark:text-red-400"><DashSample /> Thiết kế <Num value={FEEDER_DESIGN_DRAFT} unit="m" fixed /></span></small>
    <small className="text-[11.5px] tabular-nums text-slate-600 dark:text-slate-300">
      Lái <Num value={draftStern} unit="m" fixed /> · Giữa <Num value={mid} unit="m" fixed /> · Mũi <Num value={draftBow} unit="m" fixed />
    </small>
    <div className="draft-cards">{drafts.map(([name, value]) => <div key={name}>{name}<strong><Flash value={fmt(value)}><Num value={value} fixed /></Flash></strong></div>)}</div>
    <Reading name="Độ chúi"><Flash value={trim}><MathText>{trim}</MathText></Flash></Reading>
    <Reading name="Mớn tại LCF">{`${fmt(ops.draftMid)} m`}</Reading>
    <Reading name="Mớn thiết kế (ρ 1,025)">{`${fmt(FEEDER_DESIGN_DRAFT)} m`}</Reading>
    <Reading name="Mạn khô nhỏ nhất (ước tính)">{`${fmt(FEEDER_DEPTH - Math.max(draftStern, draftBow))} m`}</Reading>
    <Reading name="Khoảng nước dưới ki">{clearance === null ? '—' : <span className={aground ? 'text-red-700 dark:text-red-400' : ''}><Num value={clearance} unit="m" fixed /></span>}</Reading>
    <small>{aground ? 'Tàu chạm đáy. ' : ''}Tính từ điểm thấp nhất của vỏ tàu đến đáy bến sâu <Num value={state.berthDepth} digits={1} unit="m" fixed />.</small>
  </>;
}
