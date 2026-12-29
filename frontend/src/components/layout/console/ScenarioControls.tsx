import { CircleAlert } from 'lucide-react';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { useScenarioPicker } from '../../../hooks/useScenarioPicker';
import { SCENARIOS, scenarioWarning } from '../../../services/scenarios';
import { GROUPED_RATE } from '../../../services/cranePace';
import { MathText } from '../../math/MathText';
import { Num } from '../../math/Num';
import { WarnIcon } from '../../ui/icons';

const PLACEMENT_NOTE = { auto: '', hold: ' · Chỉ xếp hầm', deck: ' · Chỉ xếp boong' } as const;
const DRIFT_NOTE = { '': '', hold: ' (chỉ hầm)', deck: ' (chỉ boong)', edited: ' (đã điều chỉnh)' } as const;

const option = ({ id, title }: { id: string; title: string }) => <option key={id} value={id}>{title}</option>;

/** Thẻ Kịch bản: chọn, xem tóm tắt rồi nạp một phương án có sẵn. */
export function ScenarioControls() {
  const { placement, speed } = useCalmStowage();
  const { scenario, lessons, select, preview, wrong, animate, setAnimate, craneTime, active, apply } = useScenarioPicker();
  return <>
    <select aria-label="Kịch bản" value={scenario.id} onChange={(e) => select(e.target.value)}>
      <optgroup label="Phương án xếp dỡ">{SCENARIOS.filter((item) => !scenarioWarning(item.id)).map(option)}{lessons.map(option)}</optgroup>
      <optgroup label="Phương án sai, có cảnh báo">{SCENARIOS.filter((item) => scenarioWarning(item.id)).map(option)}</optgroup>
    </select>
    <div className="rounded-md border border-cyan-600/25 bg-cyan-500/5 px-2.5 py-2 leading-relaxed">
      <p><MathText>{scenario.goal}</MathText></p>
      <p className="mt-1 text-[11px] font-medium tabular-nums text-cyan-700 dark:text-cyan-300">
        {preview.short + preview.long ? `${preview.short} × 20′ · ${preview.long} × 40′` : 'Không hàng'}{PLACEMENT_NOTE[placement]} · Dằn <Num value={preview.ballast} digits={0} unit="%" />
      </p>
      {preview.issues > 0 && <p className="mt-1 text-[11px] font-semibold text-red-600 dark:text-red-300"><WarnIcon /> Kịch bản có {preview.issues} lỗi Bay–Row–Tier.</p>}
    </div>
    {wrong && <p role="alert" className="flex items-start gap-1.5 rounded-md border border-rose-600/30 bg-rose-500/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-rose-700 dark:text-rose-300">
      <CircleAlert className="mt-0.5 size-3.5 shrink-0" /><span><span className="font-semibold">Phương án sai.</span> <MathText>{wrong}</MathText></span></p>}
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" checked={animate} onChange={(e) => setAnimate(e.target.checked)} />
      Xem cẩu xếp khi nạp kịch bản
    </label>
    {animate && !!speed && <small>{speed === GROUPED_RATE ? 'Hàng lên tàu theo nhóm' : 'Cẩu xếp từng container'}, khoảng {craneTime} ở tốc độ {speed}×. Dừng hoặc tua trên thanh dưới khung 3D.</small>}
    {animate && !speed && <small>Chọn tốc độ 1×, 4×, 16× hoặc 64× để xem cẩu chạy.</small>}
    <button className="primary" onClick={apply}>Nạp kịch bản</button>
    {active && <small>Kịch bản gốc · <MathText>{active.title}</MathText>{DRIFT_NOTE[active.drift]}</small>}
    {active && <small>Chi tiết mức đầy từng két nằm trong tab Két và nước dằn.</small>}
  </>;
}
