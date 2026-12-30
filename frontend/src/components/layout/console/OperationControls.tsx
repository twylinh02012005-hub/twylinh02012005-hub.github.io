import { ArrowUpDown, Plus, Route, Undo2 } from 'lucide-react';
import { useMemo } from 'react';
import { useAppDispatch } from '../../../app/hooks';
import * as plan from '../../../features/stowage/stowageSlice';
import { openWindow, openWindowBeside } from '../../../features/windows/windowsSlice';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { useQuickLoad } from '../../../hooks/useQuickLoad';
import { overstowed } from '../../../services/autoStow';
import { MAX_GROSS, payloadOf, RANDOM_WEIGHT, snapWeight, TARE, WEIGHT_PRESETS } from '../../../services/containerWeight';
import { DISCHARGE_PORTS, LOAD_PORTS, loadedElsewhere } from '../../../services/route';
import { PORTS } from '../../../services/stowage';
import { formatNumber } from '../../../utils/math';
import { MathText } from '../../math/MathText';
import { CraneNote } from '../../cargo/CraneNote';
import { NextLoadNote } from '../../cargo/NextLoadNote';
import { VoyageStrip } from '../../cargo/VoyageStrip';
import { PortBadge } from '../../ui/PortDot';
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
  const ports = PORTS.map((p) => ({ ...p, name: p.id === 'other' ? 'cảng khác' : p.name, count: containers.filter((c) => c.port === p.id).length }));
  const next = ports.find((p) => p.count);
  return <>
    <button onClick={() => dispatch(openWindowBeside('stowagePlan'))}>Chọn ô để dỡ</button>
    <CraneNote />
    {next && !lift && <button className="primary" onClick={() => dispatch(plan.dischargePort(next.id))}>Dỡ cảng kế tiếp: {next.name}</button>}
    {/* Cẩu đang chạy thì số container còn đổi; vẫn cho bấm để báo phải chờ cẩu. */}
    {ports.filter((p) => p.id !== 'other' || p.count).map((p) => (
      <button key={p.id} disabled={!p.count && !lift} className="flex items-center gap-1.5 !px-2 disabled:opacity-45" onClick={() => dispatch(plan.dischargePort(p.id))}>
        {p.id !== 'other' && <PortBadge port={p} />}<span className="flex-1">Dỡ tại {p.name} ({formatNumber(p.count)})</span>
      </button>
    ))}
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
  const { feet, placement, selectedPort, colorBy } = useCalmStowage();
  const loadOne = useQuickLoad();
  return <>
    <label>Kích thước container</label>
    <Choices value={feet} options={[[20, '20 feet'], [40, '40 feet']]} onChange={(next) => dispatch(plan.setCargoOptions({ feet: next }))} />
    {feet === 20 && <small>1 TEU · chọn nửa mũi hoặc nửa lái trên sơ đồ bay</small>}
    <label>Xếp hàng</label>
    <Choices value={placement} options={[['auto', 'Tự động'], ['hold', 'Hầm'], ['deck', 'Boong']]}
      onChange={(next) => dispatch(plan.setCargoOptions({ placement: next }))} />
    <WeightOptions />
    <BerthOptions />
    <label>Cảng dỡ</label>
    <button className="inline-flex items-center justify-center gap-1.5" aria-pressed={selectedPort === 'auto'} onClick={() => dispatch(plan.setSelectedPort('auto'))}><Route aria-hidden className="size-3.5" />Tự động theo tuyến</button>
    <div role="group" aria-label="Tự chọn cảng dỡ, theo thứ tự ghé" className="strip">
      {DISCHARGE_PORTS.map((p) => (
        <button key={p.id} className="flex !flex-auto flex-col items-center gap-1 whitespace-nowrap !px-0.5 text-[12px]" aria-pressed={selectedPort === p.id} onClick={() => dispatch(plan.setSelectedPort(p.id))}><PortBadge port={p} />{p.name}</button>
      ))}
    </div>
    <NextLoadNote />
    <RestowNote />
    <label>Màu container theo</label>
    <Choices value={colorBy} options={[['port', 'Cảng dỡ'], ['weight', 'Khối lượng']]} onChange={(next) => dispatch(plan.setColorBy(next))} />
    {colorBy === 'weight' && <small><MathText>{'Xanh nhạt → đỏ đậm theo w (t).'}</MathText></small>}
    <button className="primary inline-flex items-center justify-center gap-1.5" onClick={loadOne}><Plus aria-hidden className="size-3.5" />Xếp một container</button>
    <button onClick={() => dispatch(openWindowBeside('stowagePlan'))}>Chọn vị trí trên sơ đồ</button>
  </>;
}

/** Khối lượng cả vỏ: mức chọn nhanh theo cỡ, thanh kéo và phần hàng bên trong. */
function WeightOptions() {
  const dispatch = useAppDispatch();
  const { feet, randomWeight, newWeight } = useCalmStowage();
  const { min, max } = RANDOM_WEIGHT;
  const cargo = randomWeight ? `${formatNumber(payloadOf(min, feet))}–${formatNumber(payloadOf(max, feet))}` : formatNumber(payloadOf(newWeight, feet));
  return <>
    <label>Khối lượng cả vỏ <b>{randomWeight ? `${min}–${max}` : formatNumber(newWeight)} t</b></label>
    <div role="group" aria-label="Mức khối lượng" className="strip">
      {WEIGHT_PRESETS[feet].map(([weight, name]) => (
        <button key={name} className="disabled:opacity-45" disabled={randomWeight} title={`${formatNumber(weight)} t`} aria-pressed={!randomWeight && newWeight === weight} onClick={() => dispatch(plan.setNewWeight(weight))}>{name}</button>
      ))}
    </div>
    <input type="range" aria-label="Khối lượng cả vỏ" aria-valuetext={`${formatNumber(newWeight)} t`} min={TARE[feet]} max={MAX_GROSS} step="any" disabled={randomWeight} value={newWeight}
      onChange={(e) => dispatch(plan.setNewWeight(snapWeight(+e.target.value, feet)))} />
    <small>Vỏ {formatNumber(TARE[feet])} t + hàng {cargo} t</small>
    <span><input type="checkbox" checked={randomWeight} id="randomWeight" onChange={(e) => dispatch(plan.setCargoOptions({ randomWeight: e.target.checked }))} /> <label htmlFor="randomWeight">Ngẫu nhiên mỗi lần xếp <span className="whitespace-nowrap">({min}–{max} t)</span></label></span>
  </>;
}

/** Cảng tàu đang cập, cũng là cảng xếp của container mới, và cả hành trình. */
function BerthOptions() {
  const dispatch = useAppDispatch();
  const { containers, origin } = useCalmStowage();
  const { before, after } = useMemo(() => loadedElsewhere(containers, origin), [containers, origin]);
  return <>
    <label>Cảng xếp (tàu đang cập)<select value={origin} onChange={(e) => dispatch(plan.setCargoOptions({ origin: e.target.value }))}>
      {LOAD_PORTS.map((name) => <option key={name}>{name}</option>)}</select></label>
    <VoyageStrip berth={origin} />
    {before > 0 && <small>{formatNumber(before)} container trên tàu đã xếp từ cảng trước.</small>}
    {after > 0 && <small className="text-amber-700 dark:text-amber-400">{formatNumber(after)} container trên tàu xếp ở cảng ghé sau {origin}. Kiểm tra lại cảng đang cập.</small>}
  </>;
}
