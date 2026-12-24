import { useCalmDossier, useCalmStowage } from '../../../hooks/useCalmStowage';
import { STS_CRANE } from '../../../services/shipConstants';
import { Crane } from '../../ui/Crane';
import { ContainerYard } from '../../ui/ContainerYard';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

export function ContainerYardWindow() {
  const dossier = useCalmDossier();
  const stowage = useCalmStowage();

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
      <span className="text-slate-500 dark:text-slate-300"><MathText>{label}</MathText></span>
      <span>
        <span className="tabular-nums text-slate-500 dark:text-slate-400">
          <Num value={value} /> / <Num value={required} unit={unit} />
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
          <i className="layout-grid size-3.5 mr-1" /> Bãi chứa và cẩu bờ
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Sơ đồ xếp dỡ container và cẩu bờ phục vụ tàu SV Feeder 1200
        </p>
      </div>

      {/* Crane */}
      <Crane />

      {/* Thông tin crane */}
      <dl className="grid grid-cols-3 gap-2 text-[11px]">
        {([
          ['Đỉnh tháp trên mặt cầu', STS_CRANE.apexY],
          ['Tầm với từ ray ngoài', STS_CRANE.rails[0] - (STS_CRANE.boomX - STS_CRANE.boomLength / 2)],
          ['Khẩu độ ray', STS_CRANE.rails[1] - STS_CRANE.rails[0]],
        ] as const).map(([label, value]) => (
          <div key={label}>
            <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className="font-semibold tabular-nums"><Num value={value} digits={1} unit="m" /></dd>
          </div>
        ))}
      </dl>

      {/* Bãi chứa container */}
      <ContainerYard />

      {/* Thống kê */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <p className="text-[10px] text-slate-400 dark:text-slate-500">Container trên tàu</p>
          <p className="tabular-nums font-bold text-slate-800 dark:text-slate-100">
            {stowage.containers.length}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-slate-400 dark:text-slate-500">TEU</p>
          <p className="tabular-nums font-bold text-slate-800 dark:text-slate-100">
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
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
            <div className="flex justify-between">
              <span><MathText>GM</MathText></span>
              <span><Num value={ops?.gm ?? 0} unit="m" /></span>
            </div>
            <div className="flex justify-between">
              <span>Lượng chiếm nước</span>
              <span><Num value={ops.displacement} digits={0} unit="t" /></span>
            </div>
            <div className="flex justify-between">
              <span>Mớn giữa</span>
              <span><Num value={(ops.draftStern + ops.draftBow) / 2} unit="m" /></span>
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
              <span><Num value={qcvnWeather.windPressure} digits={0} unit="N/m²" /></span>
            </div>
            <div className="flex justify-between">
              <span><MathText>φ₀ (nghiêng do gió)</MathText></span>
              <span><Num value={qcvnWeather.phi0} digits={1} unit="°" /></span>
            </div>
            <div className="flex justify-between">
              <span>Góc nghiêng tối đa</span>
              <span><Num value={qcvnWeather.maxHeelAngle} digits={1} unit="°" /></span>
            </div>
          </div>
        </div>
      )}

      {/* IMO GZ criteria */}
      {gzCriteria.length > 0 && (
        <div className="mt-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            <MathText>Tiêu chí IMO GZ</MathText>
          </h3>
          {gzCriteria.map((c) => renderCriterion(c.label, c.value, c.required, c.unit, c.pass))}
        </div>
      )}

      {/* Footer info */}
      <div className="mt-2 pt-2 border-t border-slate-600/30 dark:border-white/10 text-[10px]">
        <div className="flex items-center justify-between">
          <span className="text-slate-500 dark:text-slate-300">
            Hình cẩu và số đo lấy từ cẩu bờ trong mô hình 3D của SV Feeder 1200.
          </span>
        </div>
      </div>
    </div>
  );
}
