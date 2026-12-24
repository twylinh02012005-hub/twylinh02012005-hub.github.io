import clsx from 'clsx';
import { formatFixed, formatNumber } from '../../utils/math';
import { signed as signedText } from './tex';

export interface NumProps {
  value: number;
  digits?: number;
  unit?: string;
  /** Luôn đủ số chữ số thập phân, để các số trong cột thẳng hàng. */
  fixed?: boolean;
  /** Ghi cả dấu + cho số dương. */
  signed?: boolean;
  className?: string;
}

/** Một con số kèm đơn vị, viết chữ thường; KaTeX chỉ dành cho công thức và ký hiệu. */
export function Num({ value, digits = 2, unit, fixed = false, signed = false, className }: NumProps) {
  if (!Number.isFinite(value)) return <span className={className}>—</span>;
  const text = signed ? signedText(value, digits, fixed) : (fixed ? formatFixed : formatNumber)(value, digits);
  const suffix = !unit ? '' : unit === '°' || unit === '%' ? unit : ` ${unit}`;
  return <span className={clsx('whitespace-nowrap tabular-nums', className)}>{text}{suffix}</span>;
}
