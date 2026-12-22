import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectStowage, setCargoOptions, setFocusedBay, setPlanMode } from '../../features/stowage/stowageSlice';
import { BAY_CENTERS } from '../../services/stowage';
import { bayCode } from '../../services/autoStow';
import { BayDiagram } from './BayDiagram';
import { LongitudinalStrengthWindow } from './settings/LongitudinalStrengthWindow';
import { OperationLogWindow } from './settings/OperationLogWindow';
import { StabilityCalcWindow } from './settings/StabilityCalcWindow';
import { TankTableWindow } from './settings/TankTableWindow';

const TABS = [
  { id: 'bay', label: 'Sơ đồ bay' },
  { id: 'gz', label: 'Đường cong GZ' },
  { id: 'weather', label: 'Tiêu chuẩn thời tiết' },
  { id: 'strength', label: 'Sức bền dọc' },
  { id: 'tank', label: 'Két và nước dằn' },
  { id: 'calc', label: 'Cách tính' },
  { id: 'log', label: 'Nhật ký' },
  { id: 'lesson', label: 'Dữ liệu' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function BottomDock() {
  const dispatch = useAppDispatch();
  const [tab, setTab] = useState<TabId>('bay');
  const [selectedBay, setSelectedBay] = useState(BAY_CENTERS.length - 1);
  const stowage = useAppSelector(selectStowage);
  const bowToStern = BAY_CENTERS.map((_, bay) => bay).reverse();
  const [expanded,setExpanded] = useState(false);
  const focused = stowage.containers.find(c => c.id === stowage.selectedId)
    ?? stowage.lift?.queue.find(c => c.id === stowage.selectedId);
  const focusBay = focused?.bay;
  useEffect(() => {
    if (focusBay !== undefined) setSelectedBay(focusBay);
  }, [stowage.selectedId, focusBay]);

  return (
    <section style={{height: tab === "bay" ? (expanded ? "min(64vh, 510px)" : "clamp(215px, 39vh, 425px)") : (tab === 'gz' || tab === 'weather' ? "clamp(240px,32vh,360px)" : "clamp(180px,34vh,380px)")}} className="flex shrink-0 flex-col border-t border-slate-200 bg-white/95 dark:border-white/10 dark:bg-slate-950/95">
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-200 px-3 dark:border-white/10">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`shrink-0 px-3 py-2.5 text-[13px] font-medium transition-colors ${
              tab === item.id
                ? 'border-b-2 border-sky-500 text-slate-800 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {tab === 'bay' ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {([['add', 'Xếp'], ['remove', 'Dỡ'], ['move', 'Di chuyển']] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => dispatch(setPlanMode(value))}
                  className={`rounded-md border px-2 py-1 text-[11px] ${
                    stowage.mode === value
                      ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                      : 'border-slate-300 text-slate-600 dark:border-white/10 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
              {([20,40] as const).map(feet=><button key={feet} type="button" aria-pressed={stowage.feet===feet}
                className="rounded border border-slate-500/30 px-2 py-1 text-xs aria-pressed:bg-cyan-600 aria-pressed:text-white"
                onClick={()=>dispatch(setCargoOptions({feet}))}>{feet} ft</button>)}
              <span className="ml-2 border-l border-slate-500/30 pl-3 text-xs text-slate-500 dark:text-slate-300">Bay 40 feet (mũi → lái)</span>
              {bowToStern.map((bay) => (
                <button
                  key={bay}
                  type="button"
                  title={`Bay ${bayCode(bay)} (40 ft)`}
                  aria-pressed={selectedBay===bay}
                  onClick={() => { setSelectedBay(bay); dispatch(setFocusedBay(bay)); }}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[11px] ${
                    bay === selectedBay
                      ? 'border-amber-500 bg-amber-400 font-semibold text-slate-900'
                      : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {bayCode(bay)}
                </button>
              ))}
              <button className="ml-auto text-xs text-cyan-600 dark:text-cyan-300" onClick={()=>setExpanded(!expanded)}>{expanded?'Thu gọn':'Mở rộng'}</button>
            </div>
            <BayDiagram bay={selectedBay} />
          </div>
        ) : tab === 'gz' ? (
          <StabilityCalcWindow key="gz-view" initialTab="gz" />
        ) : tab === 'weather' ? (
          <StabilityCalcWindow key="weather-view" initialTab="weather" />
        ) : tab === 'strength' ? (
          <LongitudinalStrengthWindow />
        ) : tab === 'tank' ? (
          <TankTableWindow />
        ) : tab === 'calc' ? (
          <div aria-label="Cách tính trống" className="min-h-full" />
        ) : tab === 'log' ? (
          <OperationLogWindow />
        ) : (
          <StabilityCalcWindow key="data-view" initialTab="weights" />
        )}
      </div>
    </section>
  );
}
