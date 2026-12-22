import { useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { selectDossier } from '../../../features/dossier/dossierSlice';
import { selectSettings } from '../../../features/settings/settingsSlice';
import {
  HYDROSTATIC_TABLE,
  interpolateHydrostatic,
  type HydrostaticRow,
} from '../../../services/hydrostaticTable';
import { formatNumber } from '../../../utils/math';
import { Katex } from '../../math/Katex';
import { Slider } from '../../ui';

const HEADERS: Array<keyof HydrostaticRow> = [
  'draft',
  'draftMid',
  'waterplaneArea',
  'lcf',
  'volume',
  'displacement',
  'lcb',
  'kb',
  'mtc',
  'tpc',
  'bmt',
  'bml',
  'gmt',
  'gml',
  'kmt',
  'kml',
];

const HEADER_LABELS: Record<keyof HydrostaticRow, string> = {
  draft: 'T (m)',
  draftMid: 'dM (m)',
  waterplaneArea: 'Aw (m²)',
  lcf: 'LCF (m)',
  volume: '∇ (m³)',
  displacement: 'Δ (t)',
  lcb: 'LCB (m)',
  kb: 'KB (m)',
  mtc: 'MTC (t·m)',
  tpc: 'TPC (t/cm)',
  bmt: 'BMt (m)',
  bml: 'BML (m)',
  gmt: 'GMt (m)',
  gml: 'GML (m)',
  kmt: 'KMt (m)',
  kml: 'KMl (m)',
};

export function HydroTableInterpWindow() {
  const dossier = useAppSelector(selectDossier);
  const settings = useAppSelector(selectSettings);
  const [draftMid, setDraftMid] = useState(settings.draft);

  const interp = draftMid != null ? interpolateHydrostatic(draftMid) : null;

  const nearestDraft =
    dossier.rows.length > 0
      ? dossier.rows.reduce((best, row) =>
          Math.abs(row.draft - settings.draft) < Math.abs(best.draft - settings.draft) ? row : best,
        ).draft
      : null;

  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-slate-900/5 p-3 dark:bg-white/[0.03]">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1">
          Bảng giá trị thủy tĩnh
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Suy từ mặt cắt ngang của đám mây điểm vỏ; ρ = 1,025 t/m³. Dòng nổi bật là mớn nước hiện tại.
        </p>
      </div>

      <div className="max-h-[300px] overflow-auto rounded-lg group-data-[maximized]/window:max-h-none border border-slate-200 dark:border-white/10">
        <table className="w-full border-collapse text-[11px] tabular-nums">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              {HEADERS.map((header) => (
                <th
                  key={header}
                  className="px-2 py-1.5 text-right font-semibold text-slate-600 first:text-left dark:text-slate-300"
                >
                  {HEADER_LABELS[header]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HYDROSTATIC_TABLE.map((row) => {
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
                  {HEADERS.map((header) => (
                    <td
                      key={header}
                      className={`px-2 py-1 text-right ${header === 'draft' || header === 'draftMid' ? 'first:text-left' : ''}`}
                    >
                      {formatNumber(row[header], 2)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
        <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
          Nội suy giá trị thủy tĩnh
        </h3>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
          Nhập mớn nước giữa tàu (dMd) để nội suy D, LCF, TPC, MTC và MTC max/min (±50 cm).
        </p>

        <Slider
          label="Mớn giữa tàu dMd (m)"
          min={0}
          max={7}
          step={0.1}
          value={draftMid}
          onChange={(value) => setDraftMid(value)}
          format={(value) => `${value.toFixed(1)} m`}
        />

        {interp && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] tabular-nums">
            <div className="rounded-lg bg-slate-900/5 px-2 py-2 dark:bg-white/[0.03]">
              <p className="text-slate-400 text-[10px]">D (lượng chiếm nước)</p>
              <p className="font-mono text-slate-800 dark:text-slate-100">{formatNumber(interp.displacement, 1)} t</p>
            </div>
            <div className="rounded-lg bg-slate-900/5 px-2 py-2 dark:bg-white/[0.03]">
              <p className="text-slate-400 text-[10px]">LCF</p>
              <p className="font-mono text-slate-800 dark:text-slate-100">{formatNumber(interp.lcf, 3)} m</p>
            </div>
            <div className="rounded-lg bg-slate-900/5 px-2 py-2 dark:bg-white/[0.03]">
              <p className="text-slate-400 text-[10px]">TPC</p>
              <p className="font-mono text-slate-800 dark:text-slate-100">{formatNumber(interp.tpc, 4)} t/cm</p>
            </div>
            <div className="rounded-lg bg-slate-900/5 px-2 py-2 dark:bg-white/[0.03]">
              <p className="text-slate-400 text-[10px]">MTC</p>
              <p className="font-mono text-slate-800 dark:text-slate-100">{formatNumber(interp.mtc, 3)} tấn·m</p>
            </div>
            <div className="rounded-lg bg-slate-900/5 px-2 py-2 dark:bg-white/[0.03]">
              <p className="text-slate-400 text-[10px]">MTC max (dMd+0.5)</p>
              <p className="font-mono text-slate-800 dark:text-slate-100">{formatNumber(interp.mtcMax, 3)} tấn·m</p>
            </div>
            <div className="rounded-lg bg-slate-900/5 px-2 py-2 dark:bg-white/[0.03]">
              <p className="text-slate-400 text-[10px]">MTC min (dMd-0.5)</p>
              <p className="font-mono text-slate-800 dark:text-slate-100">{formatNumber(interp.mtcMin, 3)} tấn·m</p>
            </div>
          </div>
        )}

        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
            <Katex tex="MTC_{max} = MTC(dMd + 0.5),\quad MTC_{min} = MTC(dMd - 0.5)" className="text-xs" />
          </div>
          <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
            <Katex tex="D = \rho \cdot \nabla,\quad TPC = \dfrac{\rho \cdot A_w}{100}" className="text-xs" />
          </div>
        </div>
      </section>
    </div>
  );
}
