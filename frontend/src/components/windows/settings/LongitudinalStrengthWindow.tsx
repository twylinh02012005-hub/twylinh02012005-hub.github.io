import { useMemo } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { selectDossier } from '../../../features/dossier/dossierSlice';
import { LPP } from '../../../services/stowage';
import { formatNumber } from '../../../utils/math';

/** Phân bố trọng lượng/lực nổi dọc và lực cắt, mô men uốn ước lượng từ bảng trọng lượng. */
export function LongitudinalStrengthWindow() {
  const ops = useAppSelector(selectDossier).ops;
  const data = useMemo(() => {
    if (!ops || !ops.items.length) return null;
    const n = 72;
    const dx = LPP / (n - 1);
    const sigma = 4.5;
    const weight = Array.from({ length: n }, (_, i) => {
      const x = i * dx;
      return ops.items.reduce((sum, item) => {
        const d = (x - item.lcgFromAP) / sigma;
        return sum + item.weight * Math.exp(-0.5 * d * d) / (sigma * Math.sqrt(2 * Math.PI));
      }, 0);
    });
    const buoyancy = ops.displacement / LPP;
    const net = weight.map((w) => w - buoyancy);
    const shear = [0];
    for (let i = 1; i < n; i += 1) shear.push(shear[i - 1] + net[i] * dx);
    const moment = [0];
    for (let i = 1; i < n; i += 1) moment.push(moment[i - 1] + shear[i] * dx);
    return { weight, buoyancy, net, shear, moment, dx };
  }, [ops]);

  if (!data) return <p className="text-xs text-slate-500">Chưa có bảng trọng lượng để tính sức bền dọc.</p>;

  const W = 520;
  const H = 180;
  const padX = 34;
  const plot = (values: number[]): string => {
    const max = Math.max(1e-6, ...values.map(Math.abs)) * 1.1;
    return values.map((v, i) => {
      const x = padX + i / (values.length - 1) * (W - padX - 10);
      const y = H / 2 - v / max * (H / 2 - 18);
      return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
  };
  const maxShear = Math.max(...data.shear.map(Math.abs));
  const maxMoment = Math.max(...data.moment.map(Math.abs));

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Phân bố trọng lượng (đỏ) và lực nổi (xanh), lực cắt và mô men uốn dọc theo L = {LPP} m.
        Kết quả là ước lượng từ bảng trọng lượng, không thay thế tính toán kết cấu.
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <line x1={padX} x2={W - 10} y1={H - 12} y2={H - 12} stroke="currentColor" strokeOpacity={0.3} />
        <path d={plot(data.weight)} fill="none" stroke="#e11d48" strokeWidth={1.6} />
        <line x1={padX} x2={W - 10} y1={H / 2 - data.buoyancy / (Math.max(...data.weight) * 1.1) * (H / 2 - 18)}
          y2={H / 2 - data.buoyancy / (Math.max(...data.weight) * 1.1) * (H / 2 - 18)} stroke="#0891b2" strokeWidth={1.4} strokeDasharray="5 3" />
        <path d={plot(data.shear)} fill="none" stroke="#d97706" strokeWidth={1.4} />
        <path d={plot(data.moment)} fill="none" stroke="#7c3aed" strokeWidth={1.4} />
        <text x={padX} y={11} fontSize={9} fill="#e11d48">trọng lượng</text>
        <text x={padX + 76} y={11} fontSize={9} fill="#0891b2">lực nổi</text>
        <text x={padX + 140} y={11} fontSize={9} fill="#d97706">lực cắt</text>
        <text x={padX + 200} y={11} fontSize={9} fill="#7c3aed">mô men</text>
      </svg>
      <div className="flex flex-wrap gap-4 text-[11px] text-slate-500 dark:text-slate-400">
        <span>Lực cắt lớn nhất: <b className="font-mono">{formatNumber(maxShear, 0)} t</b></span>
        <span>Mô men uốn lớn nhất: <b className="font-mono">{formatNumber(maxMoment, 0)} t·m</b></span>
      </div>
    </div>
  );
}
