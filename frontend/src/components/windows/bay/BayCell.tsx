import { memo } from 'react';
import type { BaySlot } from '../../../features/stowage/bayClick';
import { positionCode, rowCode } from '../../../services/autoStow';
import { CELL_H, CELL_W, cellLeft } from '../../../services/bayGeometry';
import { planColor, PORTS, tierLabel, type CargoContainer } from '../../../services/stowage';
import { formatNumber } from '../../../utils/math';

export type BayLabels = 'weight' | 'port' | 'code';
const SHORT_PORT = { danang: 'ĐN', haiphong: 'HP', hongkong: 'HK', other: 'KH' };

/** Góc đỏ: container nằm dưới hàng dỡ ở cảng sau. */
export const BlockedMark = () => <path d={`M${CELL_W - 9} 0H${CELL_W}V9Z`} fill="#ec2845" stroke="white" strokeWidth=".6" />;
/** Vạch tối bên trái: container 40 ft. */
export const Bar40 = () => <rect width="4.5" height={CELL_H} fill="#08182d" opacity=".75" />;

type Slot = Omit<BaySlot, 'bay'>;
interface BayCellProps extends Slot {
  /** Số hiệu bay của nửa đang vẽ. */
  code: string;
  top: number;
  /** Vùng cắt theo vỏ tàu, chỉ khi hàng nằm ngoài biên dạng. */
  clip?: string;
  item?: CargoContainer;
  waiting?: 'load' | 'discharge';
  mark: boolean;
  active: boolean;
  /** Vừa được hạ xuống ô này. */
  landed: boolean;
  labels: BayLabels;
  colorBy: 'port' | 'weight';
  onPress: (slot: Slot, item?: CargoContainer) => void;
  onHover: (id?: number) => void;
}

/** Một ô container. Cẩu hạ một container thì chỉ ô đó vẽ lại, không dựng lại cả sơ đồ. */
export const BayCell = memo(function BayCell({ half, row, zone, tier, code, top, clip, item, waiting, mark, active, landed, labels, colorBy, onPress, onHover }: BayCellProps) {
  const full = item && item.feet !== 20;
  const label = !item ? '' : waiting ? '…' : labels === 'port' ? SHORT_PORT[item.port] :
    labels === 'code' ? rowCode(row) + tierLabel(zone, tier) : formatNumber(item.weight, item.weight < 10 ? 1 : 0);
  const title = item
    ? `${positionCode(item)}: ${item.feet ?? 40}′, ${formatNumber(item.weight, 1)} t, dỡ tại ${PORTS.find((p) => p.id === item.port)?.name}`
      + (waiting ? (waiting === 'load' ? ', chờ xếp' : ', chờ dỡ') : '') + (mark ? ', bị đè' : '')
    : `${code} ${rowCode(row)} ${tierLabel(zone, tier)} · trống`;
  const press = () => onPress({ half, row, zone, tier }, item);
  // clipPath đặt ở nhóm ngoài (không dịch chuyển) để hình vỏ tàu dùng đúng toạ độ sơ đồ.
  return (
    <g clipPath={clip}>
      <g transform={`translate(${cellLeft(row)} ${top})`} className="cursor-pointer hover:brightness-125"
        onMouseEnter={() => onHover(item?.id)} onMouseLeave={() => onHover(undefined)}
        role="button" tabIndex={0} aria-label={title} onClick={press}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); } }}>
        <title>{title}</title>
        <g className={landed ? 'fx-cell-land' : undefined}>
        <rect width={CELL_W} height={CELL_H} rx="2" fill={waiting ? '#fbbf24' : item ? planColor(item, colorBy) : 'transparent'}
          fillOpacity={waiting ? .45 : 1} stroke={active ? '#06b6d4' : 'currentColor'} strokeOpacity={active ? 1 : .7}
          strokeWidth={active ? 2 : .8} strokeDasharray={waiting ? '3 2' : undefined} />
        {full && <Bar40 />}
        {mark && <BlockedMark />}
        {item && <text x={full ? 15 : CELL_W / 2} y={CELL_H / 2 + 4} textAnchor="middle" fontSize={labels === 'code' ? 9 : 11}
          fontWeight="600" fill="#102439" paintOrder="stroke" strokeWidth="1.5"
          stroke={colorBy === 'weight' ? '#ffffffa6' : 'none'}>{label}</text>}
        </g>
      </g>
    </g>
  );
});
