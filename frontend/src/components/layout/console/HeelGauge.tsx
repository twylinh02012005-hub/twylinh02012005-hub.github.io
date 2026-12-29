import type { OpsResult } from '../../../types/ship';
import { isUnstable, UNSTABLE_LABEL } from '../../../services/loadingStability';
import { formatFixed } from '../../../utils/math';
import { SvgMath } from '../../math/SvgMath';

/** Góc vẽ phóng 5 lần cho dễ thấy, không quá 90°. */
const needleAngle = (heelDeg: number) => Math.max(-90, Math.min(90, heelDeg * 5));

/** Đồng hồ nghiêng và chúi. */
export function HeelGauge({ ops: { gm, heelDeg, trimByStern } }: { ops: OpsResult }) {
  const unstable = isUnstable(gm);
  return (
    <svg viewBox="0 0 250 90" className="w-full shrink-0" fill="currentColor">
      <path d="M20 70 A55 55 0 0 1 130 70" fill="none" stroke="#64748b" strokeWidth="5" strokeDasharray="2 5" />
      {!unstable && <path d="M75 70V15" stroke="#06b6d4" strokeWidth="3" className="fx-glide" style={{ transform: `rotate(${needleAngle(heelDeg)}deg)`, transformOrigin: '75px 70px' }} />}
      <circle cx="75" cy="70" r="5" />
      <text x="8" y="86">Trái</text><text x="110" y="86">Phải</text>
      <text x="151" y="25">Nghiêng</text>{unstable
        ? <text x="151" y="42" fontWeight="700" className="fill-rose-600 dark:fill-rose-400">{UNSTABLE_LABEL}</text>
        : <SvgMath x={151} y={42} fontSize={12} bold>{`${Math.abs(heelDeg) < 0.05 ? 0 : formatFixed(heelDeg)}°`}</SvgMath>}
      <text x="151" y="65">Chúi {trimByStern >= 0 ? 'lái' : 'mũi'}</text><SvgMath x={151} y={82} fontSize={12} bold>{`${formatFixed(Math.abs(trimByStern))} m`}</SvgMath>
    </svg>
  );
}
