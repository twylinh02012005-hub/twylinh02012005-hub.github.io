import type { ReactNode } from 'react';
import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { CriteriaList } from '../../math/CriteriaList';
import { Katex } from '../../math/Katex';
import { MathText } from '../../math/MathText';
import { LoadInputs } from './loading/LoadInputs';
import { StabilityCards } from './loading/StabilityCards';
import { WeatherSummary } from './loading/WeatherSummary';

function CriteriaBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
      <h3 className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200"><MathText>{title}</MathText></h3>
      {children}
    </section>
  );
}

export function LoadingStabilityWindow() {
  const { ops, criteria, gzCriteria, weather } = useCalmDossier();
  if (!ops) {
    return (
      <p className="text-xs text-slate-600 dark:text-slate-300">
        Chưa tính được trạng thái xếp dỡ. Hãy chắc chắn mớn nước nằm trong thân tàu.
      </p>
    );
  }

  return (
    <div className="space-y-3 @container">
      <LoadInputs ballastWeight={ops.ballastWeight} />
      <StabilityCards ops={ops} />
      <CriteriaBox title="Ổn định nguyên vẹn — tiêu chuẩn IMO (IS Code)">
        <CriteriaList items={criteria} className="space-y-1.5 text-[12px]" />
      </CriteriaBox>
      {weather && <WeatherSummary weather={weather} />}
      {gzCriteria.length > 0 && (
        <CriteriaBox title="Tiêu chí đánh giá GZ bổ sung (IMO IS Code)">
          <CriteriaList items={gzCriteria} className="space-y-1.5 text-[12px]" />
        </CriteriaBox>
      )}
      <div className="grid grid-cols-2 gap-2">
        {['t = \\dfrac{\\Delta(LCB-LCG)}{100\\,MCTC}', '\\tan\\varphi = \\dfrac{\\sum w_i y_i}{\\Delta \\cdot GM_0}'].map((tex) => (
          <div key={tex} className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5"><Katex tex={tex} className="text-xs" /></div>
        ))}
      </div>
      <p className="text-[12px] leading-relaxed text-slate-600 dark:text-slate-300">
        Thêm, dỡ hoặc di chuyển container trên sơ đồ xếp dỡ thì các số ở đây tính lại ngay; thân tàu trên cảnh 3D cũng chìm, chúi và nghiêng theo kết quả.
      </p>
    </div>
  );
}
