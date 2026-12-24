import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { selectSettings, updateSettings } from '../../../features/settings/settingsSlice';
import { Slider } from '../../ui';
import { Katex } from '../../math/Katex';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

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
        <Katex tex="\nabla = \int_{0}^{T} A(z)\,dz" block />
        <Katex tex="KB = \frac{\int z\,A(z)\,dz}{\nabla}, \quad BM_T = \frac{I_T}{\nabla}" block />
        <Katex tex="GM = KB + BM_T - KG" block />
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Mỗi lát cắt là bao lồi của các điểm chiếu xuống mặt phẳng ngang. Diện tích, trọng tâm và mô
        men quán tính cấp 2 được tính bằng công thức đa giác, sau đó tích phân theo mớn nước.
      </p>
    </div>
  );
}
