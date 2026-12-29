import { useRef } from 'react';
import { useElementSize } from './useElementSize';

/** Bề rộng dùng cho lần vẽ đầu, trước khi đo được khung. */
const FIRST_WIDTH = 560;

/**
 * Kích thước thật (px) của khung đồ thị, để chữ giữ đúng cỡ dù khung rộng hay hẹp.
 * `ratio`: cao chia rộng; `minHeight`: khung hẹp thì vẫn cao ít nhất chừng này.
 */
export function useChartSize(ratio: number, minHeight = 190) {
  const ref = useRef<HTMLDivElement>(null);
  const measured = Math.round(useElementSize(ref).width);
  const width = measured > 0 ? Math.max(measured, 200) : FIRST_WIDTH;
  return { ref, width, height: Math.max(Math.round(width * ratio), minHeight), font: width < 420 ? 11 : 12 };
}
