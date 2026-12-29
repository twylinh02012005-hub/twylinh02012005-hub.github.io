import { memo, useMemo } from 'react';
import { bayCode } from '../../services/autoStow';
import { profileCells, PROFILE_SCALE_X as SCALE_X, PROFILE_SCALE_Y as SCALE_Y, profileX as X, profileY as Y, workingBays, type ProfileCell } from '../../services/shipProfile';
import { BAY_CENTERS, LPP, TIER_PITCH } from '../../services/stowage';
import { FEEDER_DESIGN_DRAFT } from '../../services/shipConstants';
import type { StowageState } from '../../features/stowage/stowageSlice';

const VIEW_W = 250;
const VIEW_H = 114;
const path = (points: [number, number][]) => points.map(([z, h]) => `${X(z).toFixed(1)} ${Y(h).toFixed(1)}`).join('L');
const HULL = `M${path([[-74, 14], [-74, 8], [-60, 1]])}Q${path([[-58, 0]])} ${path([[-54, 0]])}L${path([[63, 0]])}Q${path([[70, 0]])} ${path([[71, 5]])}L${path([[76, 17], [63, 17], [62, 14]])}Z`;
const HOUSE = `M${path([[-68, 14], [-68, 31], [-65, 31], [-65, 28], [-52, 28], [-52, 14]])}`;

const CELL_W = 6.1 * SCALE_X - 0.8;
const CELL_H = TIER_PITCH * SCALE_Y - 0.8;

/** Một ô hàng. Mỗi lần cẩu hạ hàng chỉ vài ô đổi, các ô khác giữ nguyên. */
const CellBox = memo(function CellBox({ x, y, loaded, room, color }: Omit<ProfileCell, 'key' | 'waiting'>) {
  return <rect x={x} y={y} width={CELL_W} height={CELL_H} rx="0.8"
    fill={loaded ? color : '#fbbf24'} fillOpacity={loaded ? 0.35 + 0.65 * Math.min(1, loaded / room) : 0.12}
    stroke={loaded ? '#0f172a' : '#d97706'} strokeOpacity={loaded ? 0.35 : 0.7} strokeWidth="0.5"
    strokeDasharray={loaded ? undefined : '1.5 1'} />;
});

interface Props {
  state: Pick<StowageState, 'containers' | 'lift' | 'colorBy'>;
  draftStern: number;
  draftBow: number;
  className?: string;
}

/** Tàu nhìn từ mạn phải (lái bên trái): hàng hiện dần theo từng container cẩu, kèm đường nước hiện tại. */
export function ShipProfile({ state, draftStern, draftBow, className }: Props) {
  const { containers, lift, colorBy } = state;
  const waiting = lift?.kind === 'load' ? lift.queue : [];
  const leaving = new Set(lift?.kind === 'discharge' ? lift.queue.map((c) => c.id) : []);
  const cells = useMemo(() => profileCells(containers, lift?.kind === 'load' ? lift.queue : [], colorBy), [containers, lift, colorBy]);
  const working = workingBays(state);
  const water = (x: number) => {
    const z = (x - 6) / SCALE_X - 74;
    return Y((draftStern + draftBow) / 2 + (z / LPP) * (draftBow - draftStern));
  };
  return (
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className={className} role="img"
      aria-label={`Tàu nhìn ngang, ${containers.length} container trên tàu${waiting.length ? `, ${waiting.length} container chờ xếp` : leaving.size ? `, ${leaving.size} container chờ dỡ` : ''}`}>
      <path d={HULL} fill="#64748b33" stroke="currentColor" />
      <path d={HOUSE} fill="#64748b33" stroke="currentColor" />
      {cells.map((cell) => (
        <CellBox key={cell.key} x={cell.x} y={cell.y} loaded={cell.loaded} room={cell.room} color={cell.color} />
      ))}
      {working.map((bay) => (
        <g key={bay} className="fill-orange-600 dark:fill-orange-400">
          <text x={X(BAY_CENTERS[bay])} y="8" textAnchor="middle" fontSize="8" fontWeight="700">{bayCode(bay)}</text>
          <path d={`M${X(BAY_CENTERS[bay]) - 4} 11h8l-4 6z`} />
        </g>
      ))}
      <path d={`M0 ${Y(FEEDER_DESIGN_DRAFT)}H${VIEW_W}`} stroke="#f87171" strokeDasharray="5 3" />
      {/* Mặt nước là một khối cố định được dời và nghiêng bằng CSS để trượt mượt tới mớn mới. */}
      <path d={`M0 0H${VIEW_W}V${2 * VIEW_H}H0Z`} stroke="#06b6d4" fill="#06b6d424" className="fx-glide"
        style={{ transform: `translateY(${water(0)}px) skewY(${Math.atan((water(VIEW_W) - water(0)) / VIEW_W)}rad)` }} />
    </svg>
  );
}
