import { useMemo } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { selectDossier } from '../../../features/dossier/dossierSlice';
import { selectSettings } from '../../../features/settings/settingsSlice';
import { formatNumber } from '../../../utils/math';

const W = 520;
const H = 250;
const PAD = { left: 46, right: 12, top: 14, bottom: 30 };

export function KnCurveWindow() {
  const dossier = useAppSelector(selectDossier);
  const settings = useAppSelector(selectSettings);

  const chart = useMemo(() => {
    const points = dossier.kn;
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
  }, [dossier.kn]);

  if (dossier.kn.length === 0) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Chưa có dữ liệu KN. Hãy chắc chắn mớn nước nằm trong thân tàu.
      </p>
    );
  }

  const { points } = chart;
  const maxGz = points.reduce((best, p) => (p.gz > best.gz ? p : best), points[0]);

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Tại mớn nước T = {formatNumber(dossier.draft, 1)} m, KG = {formatNumber(settings.kg, 1)} m.
        KN tính bằng cách quay mặt cắt thân tàu và tìm tâm nổi tại thể tích ngập tương ứng; GZ = KN
        − KG·sinφ.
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
            <text x={PAD.left - 6} y={chart.y(value) + 3} textAnchor="end" fontSize="10" fill="currentColor" className="text-slate-400">
              {value}
            </text>
          </g>
        ))}
        {[0, 20, 40, 60, 80].map((angle) => (
          <text
            key={angle}
            x={chart.x(angle)}
            y={H - 8}
            textAnchor="middle"
            fontSize="10"
            fill="currentColor"
            className="text-slate-400"
          >
            {angle}°
          </text>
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
        <text x={chart.x(maxGz.angle) + 6} y={chart.y(maxGz.gz) - 6} fontSize="10" fill="currentColor" className="text-slate-500 dark:text-slate-300">
          GZ max {formatNumber(maxGz.gz, 2)} m ở {formatNumber(maxGz.angle, 0)}°
        </text>
        <g fontSize="11">
          <line x1={W - 150} x2={W - 132} y1={18} y2={18} stroke="#22d3ee" strokeWidth="2.4" />
          <text x={W - 126} y={22} fill="currentColor" className="text-slate-600 dark:text-slate-300">KN</text>
          <line x1={W - 150} x2={W - 132} y1={34} y2={34} stroke="#34d399" strokeWidth="2.4" />
          <text x={W - 126} y={38} fill="currentColor" className="text-slate-600 dark:text-slate-300">GZ</text>
        </g>
      </svg>

      <div className="max-h-[300px] overflow-auto rounded-lg group-data-[maximized]/window:max-h-none border border-slate-200 dark:border-white/10">
        <table className="w-full border-collapse text-[11px] tabular-nums">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600 dark:text-slate-300">φ (°)</th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300">KN (m)</th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300">GZ (m)</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.angle} className="text-slate-600 odd:bg-slate-50 dark:text-slate-300 dark:odd:bg-white/[0.02]">
                <td className="px-2 py-1">{formatNumber(point.angle, 0)}</td>
                <td className="px-2 py-1 text-right">{formatNumber(point.kn, 3)}</td>
                <td
                  className={`px-2 py-1 text-right font-medium ${
                    point.gz >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatNumber(point.gz, 3)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
