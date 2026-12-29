import { memo } from 'react';
import { tankCode, tankPlace } from '../../../../services/tankLayout';
import type { TankSpec } from '../../../../services/tanks';
import { formatNumber } from '../../../../utils/math';
import { INK } from '../../../../services/shipDrawing';
import { ap, by, py, SB, SX, SY, TANK_COLOR } from './layout';

export interface TankShapeProps {
  tank: TankSpec;
  view: 'profile' | 'plan';
  /** Id của đường cắt theo thân tàu. */
  clip: string;
  fill: number | undefined;
  active: boolean;
  onSelect: (id: string) => void;
}

/** Một két ở hình chiếu đứng (mức nước dâng theo độ đầy) hoặc mặt bằng (càng đầy càng đậm). */
export const TankShape = memo(function TankShape({ tank, view, clip, fill, active, onSelect }: TankShapeProps) {
  const { x, y, h } = tankPlace(tank);
  const across = view === 'profile' ? h : y;
  if (!across) return null;
  const left = ap(x.from);
  const width = (x.to - x.from) * SX;
  const top = view === 'profile' ? py(across.to) : by(across.from);
  const height = (across.to - across.from) * (view === 'profile' ? SY : SB);
  const percent = fill === undefined ? '' : `${formatNumber(fill * 100, 0)}%`;
  const code = tankCode(tank.id);
  const ballast = tank.group === 'Nước dằn';
  const size = ballast ? 11.5 : 9;
  const twoLines = width < 60 && percent !== '' && height > 24;
  const title = `${tank.name}: ${percent ? `đầy ${percent}, ` : ''}dung tích ${formatNumber(tank.capacity, 0)} m³`;
  const middle = top + height / 2 + size * 0.36;
  return (
    <g role="button" tabIndex={0} aria-label={title} aria-pressed={active} className="cursor-pointer hover:brightness-95"
      onClick={() => onSelect(tank.id)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(tank.id); } }}>
      <title>{title}</title>
      <g clipPath={`url(#${clip})`}>
        <rect x={left} y={top} width={width} height={height} fill="#f4fafd" fillOpacity={view === 'profile' && ballast ? 0.72 : 1} />
        {view === 'profile'
          ? <rect x={left} y={top + height * (1 - (fill ?? 0))} width={width} height={height * (fill ?? 0)} fill={TANK_COLOR[tank.group]} fillOpacity=".78" />
          : <rect x={left} y={top} width={width} height={height} fill={TANK_COLOR[tank.group]} fillOpacity={fill === undefined ? 0.35 : 0.06 + 0.76 * fill} />}
        <rect x={left} y={top} width={width} height={height} fill="none" stroke={active ? '#e11d48' : INK} strokeWidth={active ? 2.6 : 0.9} />
      </g>
      <text x={left + width / 2} textAnchor="middle" fontSize={size} fontWeight="600" fill="#0f2536" stroke="#fff" strokeOpacity=".85" strokeWidth="2.4" paintOrder="stroke" strokeLinejoin="round">
        {twoLines
          ? <><tspan x={left + width / 2} y={middle - size * 0.55}>{code}</tspan><tspan x={left + width / 2} y={middle + size * 0.6}>{percent}</tspan></>
          : <tspan y={middle}>{code}{width >= 60 && percent ? ` ${percent}` : ''}</tspan>}
      </text>
    </g>
  );
});
