import { useAppDispatch } from '../../../../app/hooks';
import { clearImpactLog, type ImpactLogEntry } from '../../../../features/dossier/dossierSlice';
import { OperationLog } from '../../../cargo/OperationLog';
import { SectionTitle } from '../../../math/FormulaStep';
import { Button } from '../../../ui';

/** Nhật ký các thao tác, cùng cách trình bày với tab Nhật ký. */
export function ImpactLog({ entries }: { entries: ImpactLogEntry[] }) {
  const dispatch = useAppDispatch();
  return (
    <section>
      <SectionTitle aside={entries.length > 0 && <Button variant="ghost" size="sm" onClick={() => dispatch(clearImpactLog())}>Xoá nhật ký</Button>}>
        Nhật ký thao tác
      </SectionTitle>
      {entries.length ? <OperationLog entries={entries} /> : <p className="text-[12px] text-slate-600 dark:text-slate-300">Trống.</p>}
    </section>
  );
}
