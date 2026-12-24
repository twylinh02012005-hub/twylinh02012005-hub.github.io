import clsx from 'clsx';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { memo } from 'react';

export interface KatexProps {
  tex: string;
  block?: boolean;
  className?: string;
  /** Chữ đọc thay cho ký hiệu hoặc con số ngắn. Không có thì công thức kèm MathML cho trình đọc màn hình. */
  label?: string;
}

/** Số kết quả giữ lại. Khi cẩu làm hàng, cùng một con số được vẽ lại ở nhiều bảng và nhiều nhịp. */
const CACHE_SIZE = 3000;
const cache = new Map<string, string>();

export function renderTex(tex: string, block = false, short = false): string {
  const key = `${block ? 'b' : 'i'}${short ? 's' : 'f'}${tex}`;
  let html = cache.get(key);
  if (html === undefined) {
    html = katex.renderToString(tex, {
      displayMode: block,
      output: short ? 'html' : 'htmlAndMathml',
      throwOnError: false,
      strict: false,
      trust: false,
    });
    if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value!);
  } else {
    cache.delete(key);
  }
  // Đưa về cuối để mục lâu không dùng bị bỏ trước.
  cache.set(key, html);
  return html;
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
