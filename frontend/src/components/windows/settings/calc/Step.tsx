import type { ReactNode } from 'react';
import { Katex } from '../../../math/Katex';
import { MathText } from '../../../math/MathText';
import { Steady } from '../../../ui/Steady';

/** Một bước đánh số: tên, các dòng công thức thay số và phần giải thích. */
export function Step({ index, title, tex, children }: { index: number; title: string; tex: string[]; children?: ReactNode }) {
  return (
    <li className="formula-block grid grid-cols-[1.75rem_minmax(0,1fr)] py-2">
      <span className="tabular-nums text-sm font-semibold text-cyan-700 dark:text-cyan-300">{index}</span>
      <Steady className="min-w-0 space-y-1">
        <p className="font-medium text-slate-800 dark:text-slate-100"><MathText>{title}</MathText></p>
        {tex.map((line, i) => <div key={i} className="overflow-x-auto overflow-y-hidden py-0.5"><Katex tex={line} className="text-[13px]" /></div>)}
        {children}
      </Steady>
    </li>
  );
}
