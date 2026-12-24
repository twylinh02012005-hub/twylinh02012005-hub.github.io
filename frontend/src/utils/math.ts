export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Deterministic PRNG so point clouds can be reproduced from a seed. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const formatterCache = new Map<number, Intl.NumberFormat>();

export function formatNumber(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—';
  let formatter = formatterCache.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat('vi-VN', {
      maximumFractionDigits: digits,
      minimumFractionDigits: 0,
    });
    formatterCache.set(digits, formatter);
  }
  // Số làm tròn về 0 thì ghi "0", không ghi "-0".
  return formatter.format(Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value);
}

const fixedCache = new Map<number, Intl.NumberFormat>();

/** Như formatNumber nhưng luôn đủ số chữ số thập phân, để các số trong bảng thẳng cột. */
export function formatFixed(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—';
  const zero = Math.abs(value) < 0.5 * 10 ** -digits;
  // toLocaleString dựng lại bộ định dạng ở mỗi lần gọi, chậm khi bảng có hàng trăm số.
  let formatter = fixedCache.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    fixedCache.set(digits, formatter);
  }
  return formatter.format(zero ? 0 : value);
}

export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) >= 1_000_000) return `${formatNumber(value / 1_000_000, 1)}M`;
  if (Math.abs(value) >= 1_000) return `${formatNumber(value / 1_000, 1)}k`;
  return formatNumber(value, 0);
}

/** Bước chia trục tròn số (1, 2, 5 × 10ⁿ), khoảng 5 vạch. */
export function niceStep(span: number): number {
  const raw = span / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
}
