import katex from 'katex';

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
