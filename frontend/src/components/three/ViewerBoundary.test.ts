import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ViewerBoundary, ViewerError } from './ViewerBoundary';

const shown = (error: unknown) => renderToStaticMarkup(createElement(ViewerError, { error }));

describe('khung 3D không vẽ được', () => {
  it.each(['Error creating WebGL context.', 'Error creating WebGL context with your selected attributes.'])(
    'tắt WebGL (%s): chỉ cách bật và cách xếp dỡ không cần cẩu, không mời tải lại trang', (message) => {
      const html = shown(new Error(message));
      expect(html).toContain('tăng tốc phần cứng');
      expect(html).toContain('Tức thời');
      expect(html).not.toContain('Tải lại trang');
    });
  it('lỗi khác: mời tải lại trang, không đổ cho WebGL', () => {
    for (const error of [new Error('hỏng'), undefined]) {
      expect(shown(error)).toContain('Tải lại trang');
      expect(shown(error)).not.toContain('WebGL');
      expect(ViewerBoundary.getDerivedStateFromError(error).failure).toEqual({ error });
    }
  });
});
