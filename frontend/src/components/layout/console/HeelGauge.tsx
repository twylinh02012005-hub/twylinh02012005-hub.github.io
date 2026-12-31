import type { OpsResult } from '../../../types/ship';
import { isUnstable, UNSTABLE_LABEL } from '../../../services/loadingStability';
import { HEEL_FAIL, HEEL_WARN } from '../../../services/safetyAssessment';
import { formatFixed } from '../../../utils/math';
import { SvgMath } from '../../math/SvgMath';

/** Mặt đồng hồ: tâm, bán kính (đơn vị viewBox) và góc nghiêng lớn nhất ghi trên vạch (độ). */
const DIAL = { x: 82, y: 82, r: 53, max: 15 };
/** Vành ngoài của mặt đồng hồ; số nằm giữa vành này và vành màu nên kim không che số nào. */
const RIM = 75;
const NUMBERS = 64.5;
/** Góc nghiêng được phóng để vạch lớn nhất nằm ngang. */
const SPREAD = 90 / DIAL.max;
const TICKS = Array.from({ length: 2 * DIAL.max + 1 }, (_, i) => i - DIAL.max);

/** Điểm trên mặt đồng hồ ở góc nghiêng `heel`, cách tâm `radius`. */
function dialPoint(heel: number, radius: number): [number, number] {
  const angle = (heel * SPREAD * Math.PI) / 180;
  return [DIAL.x + radius * Math.sin(angle), DIAL.y - radius * Math.cos(angle)];
}
const at = (heel: number, radius: number) => dialPoint(heel, radius).map((v) => v.toFixed(2)).join(' ');
const band = (from: number, to: number) => `M${at(from, DIAL.r)}A${DIAL.r} ${DIAL.r} 0 0 1 ${at(to, DIAL.r)}`;

/** Vành màu theo ngưỡng của mục kiểm tra góc nghiêng. */
const BANDS: [from: number, to: number, className: string][] = [
  [-DIAL.max, -HEEL_FAIL, 'stroke-rose-500'],
  [-HEEL_FAIL, -HEEL_WARN, 'stroke-amber-400'],
  [-HEEL_WARN, HEEL_WARN, 'stroke-emerald-500'],
  [HEEL_WARN, HEEL_FAIL, 'stroke-amber-400'],
  [HEEL_FAIL, DIAL.max, 'stroke-rose-500'],
];

/** Vạch chia từng độ, số ghi cách 5°. Mặt đồng hồ không đổi nên chỉ dựng một lần. */
const FACE = (
  <g>
    <path d={`M${at(-DIAL.max, RIM)}A${RIM} ${RIM} 0 0 1 ${at(DIAL.max, RIM)}Z`} strokeWidth="1" className="fill-slate-50 stroke-slate-300 dark:fill-slate-950/60 dark:stroke-slate-600" />
    {BANDS.map(([from, to, className]) => <path key={from} d={band(from, to)} fill="none" strokeWidth="4" className={className} />)}
    {TICKS.map((heel) => {
      const major = heel % 5 === 0;
      return <path key={heel} d={`M${at(heel, DIAL.r - 3)}L${at(heel, DIAL.r - (major ? 11 : 7))}`} stroke="currentColor" strokeWidth={major ? 1.8 : 0.9} strokeOpacity={major ? 1 : 0.6} />;
    })}
    {TICKS.filter((heel) => heel % 5 === 0).map((heel) => {
      const [x, y] = dialPoint(heel, NUMBERS);
      return <text key={heel} x={x} y={Math.min(y + 3.8, DIAL.y - 3)} textAnchor="middle" fontSize="11" fontWeight="600">{Math.abs(heel)}</text>;
    })}
  </g>
);

/** Đồng hồ đo góc nghiêng (kim chỉ về mạn thấp) và số đo độ chúi. */
export function HeelGauge({ ops: { gm, heelDeg, trimByStern } }: { ops: OpsResult }) {
  const unstable = isUnstable(gm);
  const heel = Math.abs(heelDeg) < 0.05 ? 0 : heelDeg;
  // Mất ổn định thì không có góc cân bằng: kim đổ hết cỡ về mạn nặng hơn.
  const shown = unstable ? (heel < 0 ? -DIAL.max : DIAL.max) : Math.max(-DIAL.max, Math.min(DIAL.max, heel));
  const side = unstable || heel === 0 ? '' : heel > 0 ? ' phải' : ' trái';
  return (
    <svg viewBox="0 0 250 104" className="w-full shrink-0" fill="currentColor" role="img"
      aria-label={unstable ? `Đồng hồ nghiêng: ${UNSTABLE_LABEL}` : `Đồng hồ nghiêng: ${formatFixed(Math.abs(heel), 1)}°${side}`}>
      {FACE}
      <g className={`fx-glide ${unstable ? 'fill-rose-600 dark:fill-rose-400' : 'fill-cyan-700 dark:fill-cyan-300'}`}
        style={{ transform: `rotate(${shown * SPREAD}deg)`, transformOrigin: `${DIAL.x}px ${DIAL.y}px` }}>
        <path d={`M${DIAL.x} ${DIAL.y - DIAL.r + 5}L${DIAL.x + 3.2} ${DIAL.y}L${DIAL.x} ${DIAL.y + 9}L${DIAL.x - 3.2} ${DIAL.y}Z`} />
      </g>
      <circle cx={DIAL.x} cy={DIAL.y} r="5.5" className="fill-slate-800 dark:fill-slate-100" />
      <circle cx={DIAL.x} cy={DIAL.y} r="2" className="fill-white dark:fill-slate-900" />
      <text x={DIAL.x - NUMBERS} y="98" textAnchor="middle" fontSize="11">Trái</text>
      <text x={DIAL.x + NUMBERS} y="98" textAnchor="middle" fontSize="11">Phải</text>
      <text x="166" y="24" fontSize="12">Nghiêng{side}</text>{unstable
        ? <text x="166" y="42" fontSize="12.5" fontWeight="700" className="fill-rose-600 dark:fill-rose-400">{UNSTABLE_LABEL}</text>
        : <SvgMath x={166} y={42} fontSize={14} bold>{`${formatFixed(Math.abs(heel), 1)}°`}</SvgMath>}
      <text x="166" y="66" fontSize="12">Chúi {trimByStern >= 0 ? 'lái' : 'mũi'}</text><SvgMath x={166} y={84} fontSize={14} bold>{`${formatFixed(Math.abs(trimByStern))} m`}</SvgMath>
    </svg>
  );
}
