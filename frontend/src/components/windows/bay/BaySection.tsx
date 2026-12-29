import { useId } from 'react';
import type { BayView } from '../../../hooks/useBayDiagram';
import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { rowCode, slotBay, tierCapacity } from '../../../services/autoStow';
import { CELL_H, CELL_W, cellInside, cellLeft, cellTop, sectionShape, sectionX, VIEW_W } from '../../../services/bayGeometry';
import { drawnTanHeel } from '../../../services/loadingDossier';
import { LPP, occupies, ROWS, STACK_LIMITS, tierLabel, type BayHalf, type CargoContainer } from '../../../services/stowage';
import { formatNumber } from '../../../utils/math';
import { BayCell, type BayLabels } from './BayCell';

const COLUMNS = Array.from({ length: ROWS }, (_, i) => i);
const ZONES = ['deck', 'hold'] as const;
/** Chiều cao dành cho sơ đồ trong bảng (cqh: chiều cao khung chứa, trừ hàng nút, tiêu đề và ghi chú bên dưới). */
const SVG_H = 'max(190px, 100cqh - 68px - var(--dock-pad, 0px) - var(--notes-h))';
const LABEL_X = 29;                      // mép phải cột nhãn (Boong, Hầm, số tầng)
const FONT = 10.5;

interface BaySectionProps {
  bay: number;
  half: BayHalf;
  view: BayView;
  labels: BayLabels;
  compact?: boolean;
  large?: boolean;
}

/** Mặt cắt ngang giữa một nửa bay: vỏ tàu, nắp hầm, đường nước, từng ô hàng và tổng tải mỗi chồng. */
export function BaySection({ bay, half, view, labels, compact, large }: BaySectionProps) {
  const { ops } = useCalmDossier();
  const clipId = useId().replace(/:/g, '');
  const { planned, pending, loading, blocked, active, landed, hatchShut, colorBy, emptyIn, deckTiers, scale, onPress, onHover } = view;
  const { py, deckBottom, sumY, viewH } = scale;
  const code = slotBay({ bay, feet: 20, half });
  const { z, outline, shape, hatch, hatchCover } = sectionShape(bay, half, scale);
  const water = (side: number) => py((ops?.draftMid ?? 0) + (z + LPP / 2 - (ops?.lcfFromAP ?? 0)) * (ops?.tanTrim ?? 0) + side * 12.5 * drawnTanHeel(ops?.tanHeel ?? 0));

  const cells = new Map<string, CargoContainer>();
  const sums = { deck: COLUMNS.map(() => 0), hold: COLUMNS.map(() => 0) };
  for (const c of planned) {
    if (!occupies(c, half)) continue;
    cells.set([c.zone, c.row, c.tier].join(), c);
    if (!loading || !pending.has(c.id)) sums[c.zone][c.row] += c.weight / (c.feet === 20 ? 1 : 2);
  }

  return (
    <div className="max-w-full shrink-0"
      // Sơ đồ thu theo chiều cao bảng thì khung thu theo cùng tỷ lệ, để khoảng cách giữa hai mặt cắt không giãn ra.
      style={{ width: compact ? VIEW_W : `clamp(224px, calc(${SVG_H} * ${(VIEW_W / viewH).toFixed(3)}), ${large ? 'max(322px, (100cqw - 20px - var(--notes-w)) / 2)' : `min(${VIEW_W}px, (100cqw - 17px) / 2)`})` }}>
      <p className="mb-1 whitespace-nowrap text-[13px] text-slate-600 dark:text-slate-300">Bay {code} ({half === 'bow' ? 'nửa phía mũi' : 'nửa phía lái'}), nhìn từ lái về mũi</p>
      <svg viewBox={`0 0 ${VIEW_W} ${viewH.toFixed(0)}`} preserveAspectRatio="xMinYMin meet"
        // Thu theo chiều cao bảng để boong, hầm và tổng tải luôn hiện trọn, không phải cuộn.
        style={compact ? undefined : { maxHeight: SVG_H }}
        className="block w-full text-slate-600 dark:text-slate-300" aria-label={'Bay ' + code}>
        <defs><clipPath id={clipId}><polygon points={outline} /><rect x={hatch.x} y={0} width={hatch.width} height={hatch.height} /></clipPath></defs>
        <polygon points={shape} className="fill-slate-100 dark:fill-slate-800/60" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        {/* Nắp hầm: nét liền khi đóng, nét đứt khi mở */}
        <line {...hatchCover} y1={deckBottom + 2} y2={deckBottom + 2} stroke="currentColor" strokeWidth="2" strokeDasharray={hatchShut ? undefined : '5 4'}>
          <title>{hatchShut ? 'Nắp hầm đóng' : 'Nắp hầm mở'}</title></line>
        {ops && <line x1={sectionX(-12.7)} x2={sectionX(12.7)} y1={water(-1.016)} y2={water(1.016)} className="stroke-[#1f6f8b] dark:stroke-[#5db1ce]" strokeWidth="1.6" />}
        {COLUMNS.map((row) => <text key={row} x={cellLeft(row) + CELL_W / 2} y={12} fontSize={FONT} textAnchor="middle" fill="currentColor">{rowCode(row)}</text>)}
        {ZONES.map((zone) => {
          const empties = emptyIn(zone);
          return <g key={zone}>
            {Array.from({ length: zone === 'deck' ? deckTiers : tierCapacity(bay, zone) }, (_, tier) => {
              const top = cellTop(scale, zone, tier);
              const itemAt = (row: number) => cells.get([zone, row, tier].join());
              // Tầng không có hàng và không có ô trống nào để vẽ thì bỏ cả nhãn tầng.
              if (!COLUMNS.some((row) => itemAt(row) || (empties && (zone === 'deck' || cellInside(bay, half, zone, row, tier))))) return null;
              return <g key={tier}>
                <text x={LABEL_X} y={top + CELL_H / 2 + 4} textAnchor="end" fontSize={FONT} fill="currentColor">{tierLabel(zone, tier)}</text>
                {COLUMNS.map((row) => {
                  const item = itemAt(row);
                  const inside = cellInside(bay, half, zone, row, tier);
                  // Ô trống nằm ngoài vỏ tàu: không vẽ. Container cũ còn ở đó: vẽ phần nằm trong vỏ (như mô hình 3D).
                  if (!item && (!inside || !empties)) return null;
                  const waiting = item && pending.has(item.id);
                  return <BayCell key={row} half={half} row={row} zone={zone} tier={tier} code={code} top={top}
                    clip={inside ? undefined : `url(#${clipId})`} item={item}
                    waiting={waiting ? (loading ? 'load' : 'discharge') : undefined}
                    mark={!!item && blocked.has(item.id)} active={!!item && active === item.id} landed={!!item && !waiting && landed.has(item.id)}
                    labels={labels} colorBy={colorBy} onPress={onPress} onHover={onHover} />;
                })}
              </g>;
            })}
            <text x={LABEL_X + 3} y={sumY[zone]} fontSize="10" textAnchor="end" fill="currentColor">{zone === 'deck' ? 'Boong' : 'Hầm'}</text>
            {sums[zone].map((v, row) => <text key={row} x={cellLeft(row) + CELL_W / 2} y={sumY[zone]} textAnchor="middle"
              fontSize="10" fill={v > STACK_LIMITS[zone] ? '#ef4444' : 'currentColor'} fontWeight={v > STACK_LIMITS[zone] ? 700 : 400}>
              <title>{formatNumber(v, 1)} t</title>{v ? formatNumber(v, 0) : '–'}</text>)}
          </g>;
        })}
      </svg>
    </div>
  );
}
