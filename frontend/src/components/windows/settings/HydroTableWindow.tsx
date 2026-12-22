import { useAppSelector } from '../../../app/hooks';
import { selectDossier } from '../../../features/dossier/dossierSlice';
import { selectSettings } from '../../../features/settings/settingsSlice';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LPP } from '../../../services/containerShip';
import { formatNumber } from '../../../utils/math';
import { Katex } from '../../math/Katex';

const HEADERS = [
  'T (m)',
  '∇ (m³)',
  'Δ (t)',
  'Aw (m²)',
  'KB',
  'BMt',
  'KMt',
  'BMl',
  'KMl',
  'LCB',
  'LCF',
  'TPC',
  'MTC',
  'Cb',
  'Cwp',
] as const;

export function HydroTableWindow() {
  const dossier = useAppSelector(selectDossier);
  const settings = useAppSelector(selectSettings);
  const currentDraft = dossier.draft || settings.draft;

  const nearestDraft =
    dossier.rows.length > 0
      ? dossier.rows.reduce((best, row) =>
          Math.abs(row.draft - currentDraft) < Math.abs(best.draft - currentDraft) ? row : best,
        ).draft
      : null;

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Lpp {formatNumber(FEEDER_LPP, 0)} m · B {formatNumber(FEEDER_BEAM, 0)} m · D{' '}
        {formatNumber(FEEDER_DEPTH, 0)} m · mớn hè {formatNumber(FEEDER_DESIGN_DRAFT, 1)} m · ρ{' '}
        1,025 t/m³ · KG {formatNumber(settings.kg, 1)} m. Bảng suy từ mặt cắt ngang của đám mây
        điểm vỏ; LCB/LCF tính từ tâm đường nước, dương về mũi.
      </p>

      {dossier.rows.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">Chưa có dữ liệu thủy tĩnh.</p>
      ) : (
        <div className="max-h-[430px] overflow-auto rounded-lg group-data-[maximized]/window:max-h-none border border-slate-200 dark:border-white/10">
          <table className="w-full border-collapse text-[11px] tabular-nums">
            <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
              <tr>
                {HEADERS.map((header) => (
                  <th
                    key={header}
                    className="whitespace-nowrap px-2 py-1.5 text-right font-semibold text-slate-600 first:text-left dark:text-slate-300"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dossier.rows.map((row) => {
                const active = row.draft === nearestDraft;
                return (
                  <tr
                    key={row.draft}
                    className={
                      active
                        ? 'bg-cyan-500/15 font-semibold text-cyan-700 dark:text-cyan-300'
                        : 'text-slate-600 odd:bg-slate-50 dark:text-slate-300 dark:odd:bg-white/[0.02]'
                    }
                  >
                    <td className="px-2 py-1">{formatNumber(row.draft, 1)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.volume, 0)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.displacement, 0)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.waterplaneArea, 0)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.kb, 2)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.bmt, 2)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.kmt, 2)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.bml, 1)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.kml, 1)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.lcb, 2)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.lcf, 2)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.tpc, 2)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.mtc, 1)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.cb, 3)}</td>
                    <td className="px-2 py-1 text-right">{formatNumber(row.cwp, 3)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <Katex tex="KM_T = KB + BM_T,\quad BM_T = \dfrac{I_T}{\nabla}" className="text-xs" />
        </div>
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <Katex tex="MTC = \dfrac{\Delta \cdot GM_L}{100 \cdot L_{pp}}" className="text-xs" />
        </div>
      </div>
    </div>
  );
}
