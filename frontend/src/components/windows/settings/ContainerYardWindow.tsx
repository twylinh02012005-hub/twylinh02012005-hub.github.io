import { useAppSelector } from '../../../app/hooks';
import { selectDossier } from '../../../features/dossier/dossierSlice';
import { selectStowage } from '../../../features/stowage/stowageSlice';
import { formatCompact, formatNumber } from '../../../utils/math';
import { Crane } from '../../ui/Crane';
import { ContainerYard } from '../../ui/ContainerYard';

export function ContainerYardWindow() {
  const dossier = useAppSelector(selectDossier);
  const stowage = useAppSelector(selectStowage);

  const ops = dossier.ops;
  const qcvnWeather = dossier.qcvnWeather;
  const gzCriteria = dossier.gzCriteria;

  // Helper render criterion
  const renderCriterion = (
    label: string,
    value: number,
    required: number,
    unit: string,
    pass: boolean,
  ) => (
    <div key={label} className="flex items-center justify-between gap-2 text-[10px]">
      <span className="text-slate-500 dark:text-slate-300">{label}</span>
      <span>
        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {formatNumber(value, 2)} / {formatNumber(required, 2)} {unit}
        </span>
        <span
          className={`rounded px-1 py-0.5 text-[9px] font-semibold ${
            pass ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/10 text-rose-500 dark:text-rose-400'}
          `}
        >
          {pass ? 'Đạt' : 'Không đạt'}
        </span>
      </span>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="rounded-lg bg-slate-900/5 p-3 dark:bg-white/[0.03]">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          <i className="layout-grid size-3.5 mr-1" /> Bãi chứa & Crane
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Sơ đồ xếp dỡ container và crane cảng SV Feeder 1200
        </p>
      </div>

      {/* Crane */}
      <Crane height={50} boomLength={30} baseX={20} baseY={28} color="#e74c3c" />

      {/* Thông tin crane */}
      <div className="grid grid-cols-2 gap-2 text-[10px]">
        <div>
          <p className="text-slate-400">Chiều cao</p>
          <p className="font-mono font-bold">50 m</p>
        </div>
        <div>
          <p className="text-slate-400">Mái crane</p>
          <p className="font-mono font-bold">30 m</p>
        </div>
      </div>

      {/* Bãi chứa container */}
      <ContainerYard />

      {/* Thống kê */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <p className="text-[10px] text-slate-400 dark:text-slate-500">Container toàn bộ</p>
          <p className="font-mono font-bold text-slate-200 dark:text-slate-100">
            {stowage.containers.length}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-slate-400 dark:text-slate-500">TEU</p>
          <p className="font-mono font-bold text-slate-200 dark:text-slate-100">
            {stowage.containers.reduce((n,c) => n + (c.feet === 20 ? 1 : 2), 0)}
          </p>
        </div>
      </div>

      {/* Tiêu chí ổn định */}
      {ops && (
        <div className="mt-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            Tiêu chí ổn định
          </h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
            <div className="flex justify-between">
              <span>GM</span>
              <span>{formatNumber(ops?.gm ?? 0, 2)} m</span>
            </div>
            <div className="flex justify-between">
              <span>Δ (tấn)</span>
              <span>{formatCompact(ops?.displacement ?? 0)} t</span>
            </div>
            <div className="flex justify-between">
              <span>Mớn nước</span>
              <span>{formatNumber(ops?.draftMid ?? 0, 1)} m</span>
            </div>
          </div>
        </div>
      )}

      {/* QCVN 21 và IMO GZ */}
      {qcvnWeather && (
        <div className="mt-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            Tiêu chí QCVN 21:2016
          </h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[10px]">
            <div className="flex justify-between">
              <span>Áp suất gió</span>
              <span>{formatNumber(qcvnWeather.windPressure, 0)} N/m²</span>
            </div>
            <div className="flex justify-between">
              <span>φ₀ (lắc)</span>
              <span>{formatNumber(qcvnWeather.phi0, 1)}°</span>
            </div>
            <div className="flex justify-between">
              <span>Góc nghiêng tối đa</span>
              <span>{formatNumber(qcvnWeather.maxHeelAngle, 1)}°</span>
            </div>
          </div>
        </div>
      )}

      {/* IMO GZ criteria */}
      {gzCriteria.length > 0 && (
        <div className="mt-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            Tiêu chí IMO GZ
          </h3>
          {gzCriteria.map((c) => renderCriterion(c.label, c.value, c.required, c.unit, c.pass))}
        </div>
      )}

      {/* Footer info */}
      <div className="mt-2 pt-2 border-t border-slate-600/30 dark:border-white/10 text-[10px]">
        <div className="flex items-center justify-between">
          <span className="text-slate-500 dark:text-slate-300">
            Dữ liệu từ SV Feeder 1200 · Màu theo cảng: Đà Nẵng · Hải Phòng · Hồng Kông
          </span>
          <span className="text-slate-500 dark:text-slate-300">
            Xếp dỡ theo quy luật hàng hẹp đầu tàu
          </span>
        </div>
      </div>
    </div>
  );
}
