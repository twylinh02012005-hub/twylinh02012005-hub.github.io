import { ChevronDown } from 'lucide-react';
import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { selectSettings, updateSettings } from '../../../features/settings/settingsSlice';
import { Slider } from '../../ui';
import { FORMULAS } from '../../math/formulas';
import { Katex } from '../../math/Katex';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

/** Nguồn của thông số, ghi ngay sau công thức. */
function Source({ label, tone, children }: { label: string; tone: string; children: string }) {
  return (
    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
      <span className={`mr-1.5 whitespace-nowrap rounded px-1.5 py-0.5 font-semibold ${tone}`}>{label}</span>
      <MathText>{children}</MathText>
    </p>
  );
}

export function AlgorithmWindow() {
  const settings = useAppSelector(selectSettings);
  const dispatch = useAppDispatch();
  const { ops } = useCalmDossier();

  return (
    <div className="space-y-4">
      <Slider
        label="Số lát cắt thuỷ tĩnh"
        min={16}
        max={160}
        step={8}
        value={settings.slices}
        onChange={(slices) => dispatch(updateSettings({ slices }))}
        hint="Bảng tiết diện được dựng lại khi đổi giá trị này."
      />

      {ops && (
        <p className="text-xs text-slate-600 dark:text-slate-300">
          <MathText>KG hiện tại</MathText> <b><Num value={ops.kg} unit="m" /></b>, tính từ tàu không, két và hàng đang có trên tàu.
        </p>
      )}

      <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3 dark:border-white/10 dark:bg-white/[0.03]">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Công thức
        </p>
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Toàn bộ công thức chương trình dùng, theo thứ tự tính. Thông số có sẵn trong bảng hoặc hồ sơ tàu thì ghi nguồn ngay sau công thức. Bấm tên nhóm để thu gọn.
        </p>
        {FORMULAS.map((group, index) => (
          <details key={group.title} open className="group/formulas border-t border-slate-200 pt-2 dark:border-white/10">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[13px] font-semibold text-slate-800 dark:text-slate-100 [&::-webkit-details-marker]:hidden">
              <span>{index + 1}. <MathText>{group.title}</MathText></span>
              <ChevronDown className="size-4 shrink-0 -rotate-90 opacity-60 transition-transform group-open/formulas:rotate-0" />
            </summary>
            <ul className="divide-y divide-slate-200 dark:divide-white/10">
              {group.items.map((item) => (
                <li key={item.name} className="py-2.5">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-200"><MathText>{item.name}</MathText></p>
                  {item.tex.map((tex) => <Katex key={tex} tex={tex} block className="text-[13px] text-slate-800 dark:text-slate-100" />)}
                  {item.table && <Source label="Tra bảng" tone="bg-cyan-500/15 text-cyan-800 dark:text-cyan-200">{item.table}</Source>}
                  {item.ship && <Source label="Hồ sơ tàu" tone="bg-amber-500/20 text-amber-800 dark:text-amber-200">{item.ship}</Source>}
                  {item.note && <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400"><MathText>{item.note}</MathText></p>}
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
}
