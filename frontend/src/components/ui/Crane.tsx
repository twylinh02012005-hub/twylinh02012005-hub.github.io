import { FC } from 'react';

export interface CraneProps {
  height?: number;
  boomLength?: number;
  baseX?: number;
  baseY?: number;
  color?: string;
}

/** Crane cảng (gantry crane) */
export const Crane: FC<CraneProps> = ({
  height = 50,
  boomLength = 30,
  baseX = 0,
  baseY = 0,
  color = '#e74c3c',
}: CraneProps) => {
  const tilt = 0.15;
  const px = baseX + boomLength * Math.sin(tilt);
  const py = baseY - height - boomLength * Math.cos(tilt);

  return (
    <g>
      <line
        x1={baseX}
        y1={baseY}
        x2={baseX}
        y2={-height}
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <line
        x1={baseX}
        y1={baseY - height}
        x2={px}
        y2={py}
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <polygon
        points={`${px - 5},${py - 20} ${px + 5},${py - 20} ${px},${py - 25}`}
        fill={color}
        stroke="white"
        strokeWidth={1}
      />
      <text
        x={px}
        y={py - 30}
        fontSize="8"
        fill="white"
        textAnchor="middle"
      >
        Hook
      </text>
    </g>
  );
};

Crane.displayName = 'Crane';
