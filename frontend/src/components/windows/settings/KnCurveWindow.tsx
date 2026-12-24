import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useMemo } from 'react';
import { cargoGzCurve } from '../../../services/loadingStability';
import { formatFixed } from '../../../utils/math';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';
import { SvgMath } from '../../math/SvgMath';

const W = 520;
const H = 250;
const PAD = { left: 46, right: 12, top: 14, bottom: 30 };

export function KnCurveWindow() {
  const dossier = useCalmDossier();

  // GZ đã trừ hiệu chỉnh mặt thoáng và độ lệch ngang, cùng đường cong với thẻ Ổn định.
  const { ops, cargoKn } = dossier;
  const chart = useMemo(() => {
    const curve = ops && cargoKn.length ? cargoGzCurve(cargoKn, ops) : null;
    const points = curve ? cargoKn.map((p) => ({ angle: p.angle, kn: p.kn, gz: curve.gz(p.angle) })) : [];
    const maxValue = Math.max(
      2,
      ...points.flatMap((p) => [p.kn, p.gz]),
    );
    const yMax = Math.ceil(maxValue * 1.15);
    const x = (angle: number) =>
      PAD.left + (angle / 80) * (W - PAD.left - PAD.right);
    const y = (value: number) =>
      PAD.top + (1 - (value + 1) / (yMax + 1)) * (H - PAD.top - PAD.bottom);
    const toPath = (pick: (p: (typeof points)[number]) => number) =>
      points.map((p) => `${x(p.angle).toFixed(1)},${y(pick(p)).toFixed(1)}`).join(' ');
    const gridValues: number[] = [];
    for (let v = -1; v <= yMax; v += 2) gridValues.push(v);
    return { points, yMax, x, y, toPath, gridValues };
  }, [ops, cargoKn]);

  if (!ops || chart.points.length === 0) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        <MathText>Đang tính đường cong KN…</MathText>
      </p>
    );
  }

  const { points } = chart;
  const peak = points.reduce((best, p) => (p.gz > best.gz ? p : best), points[0]);
  const maxGz = {
    angle: dossier.criteria.find((c) => c.id === 'phimax')?.value ?? peak.angle,
    gz: dossier.gzCriteria.find((c) => c.id === 'gzmax')?.value ?? peak.gz,
  };

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        <MathText>Trạng thái tải hiện tại: Δ =</MathText> <Num value={ops.displacement} digits={0} unit="t" fixed /><MathText>, mớn tại LCF</MathText> <Num value={ops.draftMid} unit="m" fixed /><MathText>,
        KG hiệu chỉnh</MathText> <Num value={ops.kgCorr} unit="m" fixed /><MathText>{'. KN tính bằng cách quay mặt cắt thân tàu ở cùng thể tích ngập; $GZ = KN - (KG + FSC)\\sin\\varphi - |TCG|\\cos\\varphi$.'}</MathText>
      </p>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Đường cong KN và GZ">
        {chart.gridValues.map((value) => (
          <g key={value}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={chart.y(value)}
              y2={chart.y(value)}
              stroke="currentColor"
              className="text-slate-300 dark:text-slate-700"
              strokeWidth={value === 0 ? 1.4 : 0.6}
              strokeDasharray={value === 0 ? undefined : '3 4'}
            />
            <SvgMath x={PAD.left - 6} y={chart.y(value) + 3} anchor="end" className="text-slate-400">{formatFixed(value, 0)}</SvgMath>
          </g>
        ))}
        {[0, 20, 40, 60, 80].map((angle) => (
          <SvgMath key={angle} x={chart.x(angle)} y={H - 8} anchor="middle" className="text-slate-400">{`${angle}°`}</SvgMath>
        ))}
        <polyline
          points={chart.toPath((p) => p.kn)}
          fill="none"
          stroke="#22d3ee"
          strokeWidth="2.2"
        />
        <polyline
          points={chart.toPath((p) => p.gz)}
          fill="none"
          stroke="#34d399"
          strokeWidth="2.2"
        />
        <circle
          cx={chart.x(maxGz.angle)}
          cy={chart.y(maxGz.gz)}
          r="4"
          fill="#34d399"
          stroke="#0b1220"
          strokeWidth="1.2"
        />
        <SvgMath x={chart.x(maxGz.angle) + 6} y={chart.y(maxGz.gz) - 6} className="text-slate-500 dark:text-slate-300">
          {`GZmax ${formatFixed(maxGz.gz, 2)} m ở ${formatFixed(maxGz.angle, 1)}°`}
        </SvgMath>
        <g>
          <line x1={W - 150} x2={W - 132} y1={18} y2={18} stroke="#22d3ee" strokeWidth="2.4" />
          <SvgMath x={W - 126} y={22} fontSize={11} className="text-slate-600 dark:text-slate-300">KN</SvgMath>
          <line x1={W - 150} x2={W - 132} y1={34} y2={34} stroke="#34d399" strokeWidth="2.4" />
          <SvgMath x={W - 126} y={38} fontSize={11} className="text-slate-600 dark:text-slate-300">GZ</SvgMath>
        </g>
      </svg>

      <div className="max-h-[300px] overflow-auto rounded-lg group-data-[maximized]/window:max-h-none border border-slate-200 dark:border-white/10">
        <table className="w-full border-collapse text-[11px] tabular-nums">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600 dark:text-slate-300"><MathText>φ (°)</MathText></th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300"><MathText>KN (m)</MathText></th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300"><MathText>GZ (m)</MathText></th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.angle} className="text-slate-600 odd:bg-slate-50 dark:text-slate-300 dark:odd:bg-white/[0.02]">
                <td className="px-2 py-1"><Num value={point.angle} digits={0} fixed /></td>
                <td className="px-2 py-1 text-right"><Num value={point.kn} digits={3} fixed /></td>
                <td
                  className={`px-2 py-1 text-right font-medium ${
                    point.gz >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  <Num value={point.gz} digits={3} fixed />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
