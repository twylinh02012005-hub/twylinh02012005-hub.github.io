import { useAppDispatch } from '../../../app/hooks';
import { setCargoOptions, setFocusedBay, setPlanMode } from '../../../features/stowage/stowageSlice';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { useUi } from '../../../hooks/useUi';
import { bayCode } from '../../../services/autoStow';
import { BAY_CENTERS } from '../../../services/stowage';
import { MathText } from '../../math/MathText';
import { BayDiagram } from '../BayDiagram';
import { WorkPlanTable } from '../WorkPlanTable';

const BOW_TO_STERN = BAY_CENTERS.map((_, bay) => bay).reverse();
const MODES = [['add', 'Xếp'], ['remove', 'Dỡ'], ['move', 'Di chuyển']] as const;

/** Tab Sơ đồ bay: chọn kiểu làm hàng, chọn bay, rồi mặt cắt bay hoặc bảng trình tự. `onResize` trống: không có nút Thu gọn. */
export function BayPanel({ large, expanded, onResize }: { large: boolean; expanded: boolean; onResize?: () => void }) {
  const dispatch = useAppDispatch();
  const { mode, feet: size } = useCalmStowage();
  const [selectedBay, setSelectedBay] = useUi('dockBay');
  const [bayView, setBayView] = useUi('bayView');
  const showBay = (bay: number) => { setSelectedBay(bay); setBayView('diagram'); dispatch(setFocusedBay(bay)); };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {MODES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => dispatch(setPlanMode(value))}
            className={`rounded-md border px-2 py-1 text-[11px] ${
              mode === value
                ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                : 'border-slate-300 text-slate-600 dark:border-white/10 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
        {([20, 40] as const).map((feet) => <button key={feet} type="button" aria-pressed={size === feet}
          className="rounded border border-slate-500/30 px-2 py-1 text-xs aria-pressed:bg-cyan-600 aria-pressed:text-white"
          onClick={() => dispatch(setCargoOptions({ feet }))}>{feet} ft</button>)}
        <span className="ml-2 border-l border-slate-500/30 pl-3 text-xs text-slate-500 dark:text-slate-300"><MathText>Bay (mũi → lái)</MathText></span>
        {BOW_TO_STERN.map((bay) => {
          const shown = bayView === 'diagram' && selectedBay === bay;
          return (
            <button
              key={bay}
              type="button"
              title={`Bay ${bayCode(bay)} (40 ft)`}
              aria-pressed={shown}
              onClick={() => showBay(bay)}
              className={`rounded-md border px-2.5 py-1 tabular-nums text-[11px] ${
                shown
                  ? 'border-amber-500 bg-amber-400 font-semibold text-slate-900'
                  : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {bayCode(bay)}
            </button>
          );
        })}
        <button type="button" aria-pressed={bayView === 'work'} onClick={() => setBayView(bayView === 'work' ? 'diagram' : 'work')}
          className="ml-2 rounded-md border border-slate-300 px-2.5 py-1 text-[11px] text-slate-600 aria-pressed:border-sky-500 aria-pressed:bg-sky-500/10 aria-pressed:text-sky-700 dark:border-white/10 dark:text-slate-300 dark:aria-pressed:text-sky-300" title="Trình tự xếp dỡ theo từng bay">Trình tự</button>
        {onResize && <button className="ml-auto text-xs text-cyan-600 dark:text-cyan-300" onClick={onResize}>{expanded ? 'Thu gọn' : 'Mở rộng'}</button>}
      </div>
      {bayView === 'work' ? <WorkPlanTable onPickBay={showBay} /> : <BayDiagram bay={selectedBay} large={large} />}
    </div>
  );
}
