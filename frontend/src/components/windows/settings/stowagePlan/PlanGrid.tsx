import { memo, useMemo } from 'react';
import { bayCode } from '../../../../services/autoStow';
import { planStackLabel, planStacks, type PlanStack } from '../../../../services/planGrid';
import { BAY_CENTERS, displayRowNumber, PORTS, ROWS, type CargoContainer } from '../../../../services/stowage';

const CELL_W = 70;
const CELL_H = 28;
const GRID_X = 40;
const VIEW_W = GRID_X + CELL_W * BAY_CENTERS.length + 4;
const VIEW_H = CELL_H * ROWS + 24;
const COLOR = new Map(PORTS.map((port) => [port.id, port.color]));

const cellX = (bay: number) => GRID_X + (BAY_CENTERS.length - 1 - bay) * CELL_W;

/** Một ô bay × hàng: màu theo cảng dỡ của container trên cùng, càng cao càng đậm. */
const PlanCell = memo(function PlanCell({ stack, source, onPick }: { stack: PlanStack; source: boolean; onPick: (bay: number, row: number) => void }) {
  const x = cellX(stack.bay);
  const y = stack.row * CELL_H;
  const tiers = stack.deckTiers + stack.holdTiers;
  return (
    <g>
      <rect x={x + 1} y={y + 1} width={CELL_W - 2} height={CELL_H - 2} rx="3"
        fill={(stack.port && COLOR.get(stack.port)) || 'currentColor'} fillOpacity={stack.port ? Math.min(1, 0.7 + tiers * 0.04) : 0.08}
        stroke={source ? '#22d3ee' : 'currentColor'} strokeOpacity={source ? 1 : 0.18} strokeWidth={source ? 3 : 1}
        className="cursor-pointer text-slate-400" onClick={() => onPick(stack.bay, stack.row)} />
      {tiers > 0 && (
        <text x={x + CELL_W / 2} y={y + CELL_H / 2 + 4} textAnchor="middle" fontSize="10" fontWeight="600" fill="#102439" className="pointer-events-none">
          {planStackLabel(stack)}
        </text>
      )}
    </g>
  );
}, (a, b) => a.source === b.source && a.onPick === b.onPick
  && (Object.keys(a.stack) as (keyof PlanStack)[]).every((key) => a.stack[key] === b.stack[key]));

/** Mặt bằng xếp hàng: cột là bay từ mũi về lái, dòng là hàng ngang. */
export function PlanGrid({ containers, source, onPick }: {
  containers: CargoContainer[];
  /** Ô nguồn đang chọn để chuyển hàng. */
  source: { bay: number; row: number } | null;
  onPick: (bay: number, row: number) => void;
}) {
  const stacks = useMemo(() => planStacks(containers), [containers]);
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="block w-full min-w-[560px]" role="img" aria-label="Sơ đồ xếp dỡ theo cảng">
        {stacks.map((stack) => (
          <PlanCell key={`${stack.bay}:${stack.row}`} stack={stack} source={source?.bay === stack.bay && source.row === stack.row} onPick={onPick} />
        ))}
        <g fill="currentColor" className="text-slate-500 dark:text-slate-300">
          {BAY_CENTERS.map((_, bay) => (
            <text key={bay} x={cellX(bay) + CELL_W / 2} y={CELL_H * ROWS + 16} textAnchor="middle" fontSize="11">Bay {bayCode(bay)}</text>
          ))}
          {Array.from({ length: ROWS }, (_, row) => (
            <text key={row} x={GRID_X - 8} y={row * CELL_H + CELL_H / 2 + 4} textAnchor="end" fontSize="10.5">{displayRowNumber(row)}</text>
          ))}
        </g>
      </svg>
    </div>
  );
}
