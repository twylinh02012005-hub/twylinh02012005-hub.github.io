import clsx from 'clsx';
import { useAppDispatch } from '../../../../app/hooks';
import { clearImpactLog, type ImpactLogEntry } from '../../../../features/dossier/dossierSlice';
import { isUnstable, UNSTABLE_LABEL } from '../../../../services/loadingStability';
import { SectionTitle } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { Button } from '../../../ui';
import { stripe, tableBox, td, tdText, th, thead, thText } from '../../../ui/tableStyles';

/** Nhật ký: mỗi thao tác một dòng, ghi phần thay đổi so với ngay trước thao tác. */
export function ImpactLog({ entries }: { entries: ImpactLogEntry[] }) {
  const dispatch = useAppDispatch();
  return (
    <section>
      <SectionTitle
        aside={
          entries.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => dispatch(clearImpactLog())}>
              Xoá nhật ký
            </Button>
          )
        }
      >
        Nhật ký thao tác (thay đổi so với trước thao tác)
      </SectionTitle>
      {entries.length === 0 ? (
        <p className="text-[11px] text-slate-500">Trống.</p>
      ) : (
        <div className={`max-h-[240px] ${tableBox}`}>
          <table className="w-full min-w-[560px] border-collapse text-[11px]">
            <thead className={thead}>
              <tr>
                <th className={thText}>#</th>
                <th className={thText}>Thao tác</th>
                <th className={th}><MathText>δΔ (t)</MathText></th>
                <th className={th}><MathText>δT_M</MathText></th>
                <th className={th}><MathText>δt (chúi)</MathText></th>
                <th className={th}><MathText>δKG</MathText></th>
                <th className={th}><MathText>δGM₀</MathText></th>
                <th className={th}><MathText>φ sau</MathText></th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {entries.map((e) => (
                <tr key={e.opId} className={stripe}>
                  <td className="px-1.5 py-0.5 tabular-nums">{e.opId}</td>
                  <td className={tdText}><MathText>{e.label}</MathText></td>
                  <td className={td}><Num value={e.after.displacement - e.before.displacement} digits={1} signed fixed /></td>
                  <td className={td}><Num value={e.after.draftMid - e.before.draftMid} digits={3} signed fixed /></td>
                  <td className={td}><Num value={e.after.trimByStern - e.before.trimByStern} digits={3} signed fixed /></td>
                  <td className={td}><Num value={e.after.kg - e.before.kg} digits={3} signed fixed /></td>
                  <td className={clsx(td, e.after.gm - e.before.gm < -0.005 && 'text-rose-600 dark:text-rose-400')}>
                    <Num value={e.after.gm - e.before.gm} digits={3} signed fixed />
                  </td>
                  <td className={td}>{isUnstable(e.after.gm) ? UNSTABLE_LABEL : <Num value={e.after.heelDeg} unit="°" fixed />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
