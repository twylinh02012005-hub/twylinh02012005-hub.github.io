import { ArrowUpDown, Plus, Undo2 } from 'lucide-react';
import { useMemo } from 'react';
import { useAppDispatch } from '../../../app/hooks';
import * as plan from '../../../features/stowage/stowageSlice';
import { openWindow, openWindowBeside } from '../../../features/windows/windowsSlice';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { useQuickLoad } from '../../../hooks/useQuickLoad';
import { overstowed } from '../../../services/autoStow';
import { HOME_PORT, LOAD_PORTS, PORT_PLACE, ROUTE, VOYAGE } from '../../../services/route';
import { PORTS } from '../../../services/stowage';
import { formatNumber } from '../../../utils/math';
import { MathText } from '../../math/MathText';
import { CraneNote } from '../../cargo/CraneNote';
import { Choices } from './Choices';

/** Thẻ Thao tác: chọn kiểu làm hàng, rồi các tùy chọn của kiểu đó. */
export function OperationControls() {
  const dispatch = useAppDispatch();
  const { observing, mode, history } = useCalmStowage();
  return <>
    <div className="strip"><button onClick={() => dispatch(plan.undo())} disabled={!history.length} className="inline-flex items-center justify-center gap-1.5 disabled:opacity-45" title="Hoàn tác thao tác trước"><Undo2 aria-hidden className="size-3.5" />Hoàn tác</button></div>
    <Choices value={observing ? 'view' : mode} options={[['add', 'Xếp'], ['remove', 'Dỡ'], ['view', 'Quan sát']]}
      onChange={(next) => dispatch(next === 'view' ? plan.setCargoOptions({ observing: true }) : plan.setPlanMode(next))} />
    {observing ? <button onClick={() => dispatch(openWindow('loadingStability'))}>Xem trạng thái tải</button>
      : mode === 'remove' ? <DischargeOptions /> : <LoadOptions />}
  </>;
}

function DischargeOptions() {
  const dispatch = useAppDispatch();
  const { containers, lift } = useCalmStowage();
  const next = PORTS.find((p) => containers.some((c) => c.port === p.id));
  return <>
    <button onClick={() => dispatch(openWindowBeside('stowagePlan'))}>Chọn ô để dỡ</button>
    <CraneNote />
    {next && !lift && <button className="primary" onClick={() => dispatch(plan.dischargePort(next.id))}>Dỡ cảng kế tiếp: {next.name}</button>}
    <small><MathText>{`Thứ tự dỡ: ${ROUTE}`}</MathText></small>
    {PORTS.map((p) => <button key={p.id} onClick={() => dispatch(plan.dischargePort(p.id))}>Dỡ tại {p.id === 'other' ? 'cảng khác' : p.name}</button>)}
    <RestowNote />
  </>;
}

/** Có hàng dỡ trước bị đè thì nêu số lượng và cho sắp xếp lại. */
function RestowNote() {
  const dispatch = useAppDispatch();
  const { containers, lift } = useCalmStowage();
  const buried = useMemo(() => (lift ? 0 : overstowed(containers).length), [containers, lift]);
  if (!buried) return null;
  return <>
    <small className="text-amber-700 dark:text-amber-400">{buried} container dỡ trước đang bị hàng dỡ sau đè lên.</small>
    <button className="inline-flex items-center justify-center gap-1.5" onClick={() => dispatch(plan.restowCargo())}><ArrowUpDown aria-hidden className="size-3.5" />Sắp xếp lại theo cảng dỡ</button>
  </>;
}

function LoadOptions() {
  const dispatch = useAppDispatch();
  const { feet, placement, randomWeight, newWeight, origin, selectedPort, colorBy } = useCalmStowage();
  const loadOne = useQuickLoad();
  return <>
    <label>Kích thước container</label>
    <Choices value={feet} options={[[20, '20 feet'], [40, '40 feet']]} onChange={(next) => dispatch(plan.setCargoOptions({ feet: next }))} />
    {feet === 20 && <small>1 TEU · chọn nửa mũi hoặc nửa lái trên sơ đồ bay</small>}
    <label>Xếp hàng</label>
    <Choices value={placement} options={[['auto', 'Tự động'], ['hold', 'Hầm'], ['deck', 'Boong']]}
      onChange={(next) => dispatch(plan.setCargoOptions({ placement: next }))} />
    <label>Khối lượng <b><MathText>{`${randomWeight ? '4–28' : formatNumber(newWeight, 1)} t`}</MathText></b></label>
    <input type="range" aria-label="Khối lượng" min="4" max="30" disabled={randomWeight} value={newWeight} onChange={(e) => dispatch(plan.setNewWeight(+e.target.value))} />
    <span><input type="checkbox" checked={randomWeight} id="randomWeight" onChange={(e) => dispatch(plan.setCargoOptions({ randomWeight: e.target.checked }))} /> <label htmlFor="randomWeight">Ngẫu nhiên mỗi lần xếp</label></span>
    <label>Cảng xếp<select value={origin} onChange={(e) => dispatch(plan.setCargoOptions({ origin: e.target.value }))}>
      {LOAD_PORTS.map((name) => <option key={name}>{name}</option>)}</select></label>
    <small><MathText>{`Tuyến: ${VOYAGE}`}</MathText></small>
    {origin !== HOME_PORT && <small>Hàng quá cảnh từ {origin}: bảng Trình tự không tính vào lượt xếp tại {HOME_PORT}.</small>}
    <label>Cảng dỡ</label>
    <button aria-pressed={selectedPort === 'auto'} onClick={() => dispatch(plan.setSelectedPort('auto'))}>Theo tuyến (tự chọn cảng)</button>
    <div className="grid grid-cols-2 gap-1">{PORTS.map((p) => <button key={p.id} aria-pressed={selectedPort === p.id} onClick={() => dispatch(plan.setSelectedPort(p.id))}><i style={{ background: p.color }} />{p.name}</button>)}</div>
    <small>{selectedPort === 'auto' ? 'Cảng dỡ lấy theo tầng và theo kịch bản đang có: hàng dỡ sau nằm dưới, dỡ trước nằm trên.' : PORT_PLACE[selectedPort]}</small>
    <RestowNote />
    <label>Màu container theo</label>
    <Choices value={colorBy} options={[['port', 'Cảng dỡ'], ['weight', 'Khối lượng']]} onChange={(next) => dispatch(plan.setColorBy(next))} />
    <small>{colorBy === 'weight' ? <MathText>{'Xanh nhạt → đỏ đậm theo w (t).'}</MathText> : <MathText>{`Thứ tự dỡ: ${ROUTE}`}</MathText>}</small>
    <button className="primary inline-flex items-center justify-center gap-1.5" onClick={loadOne}><Plus aria-hidden className="size-3.5" />Xếp một container</button>
    <button onClick={() => dispatch(openWindowBeside('stowagePlan'))}>Chọn vị trí trên sơ đồ</button>
  </>;
}
