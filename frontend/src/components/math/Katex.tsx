import clsx from 'clsx';
import 'katex/dist/katex.min.css';
import { memo } from 'react';
import { renderTex } from './renderTex';

export interface KatexProps {
  tex: string;
  block?: boolean;
  className?: string;
  /** Chữ đọc thay cho ký hiệu hoặc con số ngắn. Không có thì công thức kèm MathML cho trình đọc màn hình. */
  label?: string;
}

export const Katex = memo(function Katex({ tex, block = false, className, label }: KatexProps) {
  return (
    <span
      role={label === undefined ? undefined : 'math'}
      aria-label={label}
      className={clsx(block ? 'block overflow-x-auto py-1' : 'inline', label !== undefined && 'math-inline', className)}
      // Nội dung do KaTeX sinh ra từ chuỗi nội bộ, không phải input người dùng.
      dangerouslySetInnerHTML={{ __html: renderTex(tex, block, label !== undefined) }}
    />
  );
});
