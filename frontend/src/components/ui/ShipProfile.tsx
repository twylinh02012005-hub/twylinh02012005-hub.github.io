import { memo, useMemo } from 'react';
import { bayCode } from '../../services/autoStow';
import { BAY_CENTERS, cargoZ, planColor, HOLD_TANK_TOP_Y, LPP, occupies, rowsForTier, TIER_PITCH, type BayHalf, type CargoContainer } from '../../services/stowage';
import { FEEDER_DEPTH, FEEDER_DESIGN_DRAFT } from '../../services/shipConstants';
import type { StowageState } from '../../features/stowage/stowageSlice';

const VIEW_W = 250;
const VIEW_H = 114;
const SCALE_X = 1.58;  // px trên mỗi mét dọc tàu
const SCALE_Y = 3;     // chiều cao vẽ phóng gần gấp đôi cho dễ nhìn
const KEEL_Y = 108;
const DECK_BASE = FEEDER_DEPTH + 1.65; // đáy hàng boong: mặt nắp hầm
const HALVES: BayHalf[] = ['bow', 'stern'];
const X = (z: number) => 6 + (z + 74) * SCALE_X;
const Y = (height: number) => KEEL_Y - height * SCALE_Y;
const path = (points: [number, number][]) => points.map(([z, h]) => `${X(z).toFixed(1)} ${Y(h).toFixed(1)}`).join('L');
const HULL = `M${path([[-74, 14], [-74, 8], [-60, 1]])}Q${path([[-58, 0]])} ${path([[-54, 0]])}L${path([[63, 0]])}Q${path([[70, 0]])} ${path([[71, 5]])}L${path([[76, 17], [63, 17], [62, 14]])}Z`;
const HOUSE = `M${path([[-68, 14], [-68, 31], [-65, 31], [-65, 28], [-52, 28], [-52, 14]])}`;

interface Cell { key: number; x: number; y: number; loaded: number; waiting: number; room: number; color: string }

type Slot = Pick<Cell, 'key' | 'x' | 'y' | 'room'>;
// Vị trí và sức chứa của ô chỉ phụ thuộc hình dáng tàu, nên tính một lần.
const slots = new Map<number, Slot>();
function slotAt({ bay, zone, tier }: CargoContainer, half: BayHalf): Slot {
  const key = tier * 64 + bay * 4 + (zone === 'deck' ? 2 : 0) + (half === 'bow' ? 1 : 0);
  let slot = slots.get(key);
  if (!slot) {
    const [first, last] = rowsForTier(bay, zone, tier, half);
    const base = zone === 'deck' ? DECK_BASE : HOLD_TANK_TOP_Y;
    slot = { key, room: Math.max(1, last - first + 1), x: X(cargoZ({ bay, feet: 20, half }) - 3.05), y: Y(base + (tier + 1) * TIER_PITCH) };
    slots.set(key, slot);
  }
  return slot;
}

/** Gộp container theo ô nhìn ngang (nửa bay × tầng): bao nhiêu hàng đã xếp, bao nhiêu còn chờ cẩu. */
export function profileCells(containers: CargoContainer[], waiting: CargoContainer[], colorBy: 'port' | 'weight'): Cell[] {
  const cells = new Map<number, Cell>();
  const add = (c: CargoContainer, kind: 'loaded' | 'waiting') => {
    for (const half of HALVES) {
      if (!occupies(c, half)) continue;
      const slot = slotAt(c, half);
      let cell = cells.get(slot.key);
      if (!cell) {
        cell = { ...slot, loaded: 0, waiting: 0, color: '' };
        cells.set(slot.key, cell);
      }
      cell[kind] += 1;
      if (kind === 'loaded') cell.color = planColor(c, colorBy);
    }
  };
  containers.forEach((c) => add(c, 'loaded'));
  waiting.forEach((c) => add(c, 'waiting'));
  return [...cells.values()];
}

/** Các bay cẩu đang làm: nơi vừa đặt vài container cuối, hoặc nơi sắp dỡ. */
export function workingBays({ containers, lift }: Pick<StowageState, 'containers' | 'lift'>): number[] {
  if (!lift || !lift.queue.length) return [];
  const recent = lift.kind === 'load' && lift.index > 0 ? containers.slice(-Math.min(4, lift.index)) : lift.queue.slice(0, 2);
  return [...new Set(recent.map((c) => c.bay))].sort((a, b) => b - a);
}

const CELL_W = 6.1 * SCALE_X - 0.8;
const CELL_H = TIER_PITCH * SCALE_Y - 0.8;

/** Một ô hàng. Mỗi lần cẩu hạ hàng chỉ vài ô đổi, các ô khác giữ nguyên. */
const CellBox = memo(function CellBox({ x, y, loaded, room, color }: Omit<Cell, 'key' | 'waiting'>) {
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
      <path d={`M0 ${water(0)}L${VIEW_W} ${water(VIEW_W)}V${VIEW_H}H0Z`} stroke="#06b6d4" fill="#06b6d424" />
    </svg>
  );
}
