import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useUi } from '../../../hooks/useUi';
import { currentHydrostaticRow, interpolateHydrostatic } from '../../../services/hydrostaticTable';
import { formatFixed } from '../../../utils/math';
import { Katex } from '../../math/Katex';
import { Button, Slider } from '../../ui';
import { HydroRowsTable } from './HydroRowsTable';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

export function HydroTableInterpWindow() {
  const { rows, ops } = useCalmDossier();
  const [chosen, setChosen] = useUi('interpDraft');
  const table = ops && interpolateHydrostatic(rows, chosen ?? ops.draftMid);
  if (!ops || !table) return <p className="text-xs text-slate-500 dark:text-slate-400">Chưa có dữ liệu thủy tĩnh.</p>;

  // Chưa chọn mớn khác thì dùng thẳng kết quả của trạng thái tải, trùng với bảng thông số bên phải.
  const row = chosen === null ? { ...table, ...currentHydrostaticRow(ops) } : table;
  const results: [string, string][] = [
    ['Lượng chiếm nước Δ', `${formatFixed(row.displacement, 0)} t`],
    ['Thể tích chiếm nước ∇', `${formatFixed(row.volume, 0)} m³`],
    ['LCF từ giữa tàu', `${formatFixed(row.lcf, 2)} m`],
    ['KM ngang', `${formatFixed(row.kmt, 2)} m`],
    ['TPC', `${formatFixed(row.tpc, 2)} t/cm`],
    ['MTC', `${formatFixed(row.mtc, 1)} t·m/cm`],
    ['MTC ở mớn +50 cm', `${formatFixed(row.mtcMax, 1)} t·m/cm`],
    ['MTC ở mớn −50 cm', `${formatFixed(row.mtcMin, 1)} t·m/cm`],
  ];

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        <MathText>Bảng thủy tĩnh của tàu đang mô phỏng, ρ</MathText> <Num value={ops.density} digits={3} unit="t/m³" fixed />. Dòng tô xanh là mớn đang tra; mặc định là mớn hiện tại của tàu.
      </p>
      <HydroRowsTable rows={rows} current={row} maxHeight="max-h-[260px]" follow={chosen} />

      <section className="space-y-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
        <Slider
          label="Mớn nước cần tra"
          min={rows[0].draft}
          max={rows[rows.length - 1].draft}
          step={0.01}
          value={row.draft}
          onChange={setChosen}
          format={(value) => `${formatFixed(value, 2)} m`}
        />
        <Button size="sm" variant="outline" disabled={chosen === null} onClick={() => setChosen(null)}>
          <MathText>{`Về mớn hiện tại (${formatFixed(ops.draftMid, 2)} m)`}</MathText>
        </Button>
        <dl className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
          {results.map(([label, value]) => (
            <div key={label} className="rounded-lg bg-slate-900/5 px-2.5 py-1.5 dark:bg-white/[0.03]">
              <dt className="text-slate-500 dark:text-slate-400"><MathText>{label}</MathText></dt>
              <dd className="text-xs font-semibold text-slate-800 dark:text-slate-100"><MathText>{value}</MathText></dd>
            </div>
          ))}
        </dl>
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <Katex tex="\Delta = \rho \cdot \nabla,\quad TPC = \dfrac{\rho \cdot A_w}{100}" className="text-xs" />
        </div>
      </section>
    </div>
  );
}
