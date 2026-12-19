import clsx from 'clsx';
import katex from 'katex';
import { useMemo } from 'react';

export interface KatexProps {
  tex: string;
  block?: boolean;
  className?: string;
}

/** Render KaTeX một lần cho mỗi cặp (tex, block) bằng useMemo. */
export function Katex({ tex, block = false, className }: KatexProps) {
  const html = useMemo(
    () =>
      katex.renderToString(tex, {
        displayMode: block,
        throwOnError: false,
        strict: false,
        trust: false,
      }),
    [tex, block],
  );

  return (
    <span
      className={clsx(block ? 'block overflow-x-auto py-1' : 'inline', className)}
      // Nội dung do KaTeX sinh ra từ chuỗi nội bộ, không phải input người dùng.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
