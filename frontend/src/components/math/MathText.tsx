import { Fragment, memo, type ReactNode } from 'react';
import { Katex } from './Katex';
import { splitMath } from './tex';

/**
 * Câu chữ có lẫn đại lượng: ký hiệu (GM₀, T_A, φ₀…) và phần nằm trong `$…$` dựng bằng KaTeX,
 * còn lại, kể cả con số và đơn vị, giữ chữ thường. Nội dung không phải chuỗi thì giữ nguyên. Nhờ vậy nhãn từ services dùng chung được cho cả báo cáo xuất ra.
 */
export const MathText = memo(function MathText({ children }: { children: ReactNode }) {
  if (typeof children !== 'string') return children;
  const parts = splitMath(children);
  if (parts.every((part) => 'text' in part)) return children;
  // Bọc trong một thẻ: khi cha là flex, các mảnh không bị tách thành từng phần tử rời.
  return (
    <span>
      {parts.map((part, i) => (
        'text' in part ? <Fragment key={i}>{part.text}</Fragment> : <Katex key={i} tex={part.tex} label={part.label} />
      ))}
    </span>
  );
});
