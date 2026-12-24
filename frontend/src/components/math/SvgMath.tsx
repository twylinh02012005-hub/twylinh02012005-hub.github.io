import { MathText } from './MathText';
import { splitMath } from './tex';

export interface SvgMathProps {
  x: number;
  /** Đường chân chữ, như thuộc tính y của <text>. */
  y: number;
  children: string;
  anchor?: 'start' | 'middle' | 'end';
  fontSize?: number;
  className?: string;
  color?: string;
  bold?: boolean;
  /** Lớp CSS cho riêng phần chữ, vd nền che đường kẻ phía sau. */
  labelClass?: string;
}

const JUSTIFY = { start: 'flex-start', middle: 'center', end: 'flex-end' } as const;
/** Bề ngang khung chứa; chữ dài hơn vẫn hiện vì khung không cắt. */
const WIDTH = 160;

/** Nhãn trong SVG; có công thức hoặc ký hiệu thì dựng bằng KaTeX, còn lại là <text> thường. Màu lấy theo `currentColor` nếu không đặt `color`. */
export function SvgMath({ x, y, children, anchor = 'start', fontSize = 10, className, color, bold, labelClass }: SvgMathProps) {
  if (splitMath(children).every((part) => 'text' in part)) {
    return (
      <text x={x} y={y} textAnchor={anchor} fontSize={fontSize} fontWeight={bold ? 600 : undefined} fill={color ?? 'currentColor'}
        className={className} style={{ pointerEvents: 'none' }}>{children}</text>
    );
  }
  const left = anchor === 'start' ? x : anchor === 'middle' ? x - WIDTH / 2 : x - WIDTH;
  return (
    <foreignObject x={left} y={y - fontSize * 1.1} width={WIDTH} height={fontSize * 1.5} className={className}
      style={{ overflow: 'visible', pointerEvents: 'none' }}>
      <div style={{ display: 'flex', justifyContent: JUSTIFY[anchor], whiteSpace: 'pre', fontSize, lineHeight: 1.4, color, fontWeight: bold ? 600 : undefined }}>
        <span className={labelClass}><MathText>{children}</MathText></span>
      </div>
    </foreignObject>
  );
}
