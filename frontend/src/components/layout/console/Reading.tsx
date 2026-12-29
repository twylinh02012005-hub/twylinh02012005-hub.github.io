import type { ReactNode } from 'react';
import { MathText } from '../../math/MathText';

/** Một dòng tên và trị số trong bảng trạng thái tải. */
export function Reading({ name, children }: { name: string; children: ReactNode }) {
  return <div className="reading"><span><MathText>{name}</MathText></span><strong><MathText>{children}</MathText></strong></div>;
}

/** `pass` trống: chưa có dữ liệu. */
export function Verdict({ pass }: { pass?: boolean }) {
  if (pass === undefined) return <>Chưa có dữ liệu</>;
  return <span className={pass ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>{pass ? 'Đạt' : 'Chưa đạt'}</span>;
}
