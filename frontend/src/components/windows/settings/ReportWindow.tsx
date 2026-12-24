import { FileSpreadsheet, Printer } from 'lucide-react';
import { useMemo, useRef } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { useCalmDossier, useCalmStowage } from '../../../hooks/useCalmStowage';
import { selectShip } from '../../../features/ship/shipSlice';
import { useUi } from '../../../features/ui/uiSlice';
import { useSafetyAssessment } from '../../../hooks/useSafetyAssessment';
import { LESSONS } from '../../../services/lessons';
import { cargoGzCurve } from '../../../services/loadingStability';
import { buildReport, cargoCsv, REPORT_SECTIONS } from '../../../services/report';
import { SCENARIOS } from '../../../services/scenarios';
import { Button, SegmentedControl } from '../../ui';

const inputClass =
  'h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800 dark:border-white/15 dark:bg-slate-900 dark:text-slate-100';

/** Xem trước và xuất báo cáo của trạng thái tải đang có trên tàu. */
export function ReportWindow() {
  const { ops, criteria, weather, strength, blind, cargoKn } = useCalmDossier();
  const { containers, lift, density, scenarioId, lessonId } = useCalmStowage();
  const shipName = useAppSelector(selectShip).meta?.name ?? 'SV Feeder 1200';
  const safety = useSafetyAssessment();
  const [tab, setTab] = useUi('reportTab');
  const [voyage, setVoyage] = useUi('reportVoyage');
  const [author, setAuthor] = useUi('reportAuthor');
  const [sections, setSections] = useUi('reportSections');
  const frame = useRef<HTMLIFrameElement>(null);
  const waiting = lift?.queue.length ?? 0;

  const html = useMemo(() => {
    if (!ops || !safety) return null;
    const base = SCENARIOS.find((s) => s.id === scenarioId)?.title ?? LESSONS.find((l) => l.id === lessonId)?.title;
    return buildReport({
      shipName, voyage, author, sections, containers, waiting, density, ops, criteria, weather, strength, blind, safety,
      scenario: base ? `dựa trên "${base}"` : 'tự xếp',
      date: new Date(),
      gz: cargoKn.length ? cargoGzCurve(cargoKn, ops).gz : null,
    });
  }, [shipName, voyage, author, sections, containers, waiting, density, ops, criteria, weather, strength, blind, safety, scenarioId, lessonId, cargoKn]);

  if (!html) return <p className="text-xs text-slate-500">Đang tính trạng thái tải…</p>;

  const print = () => {
    frame.current?.contentWindow?.focus();
    frame.current?.contentWindow?.print();
  };
  const downloadCsv = () => {
    const url = URL.createObjectURL(new Blob([cargoCsv(containers)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'danh-sach-container.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="relative space-y-3 overflow-hidden">
      <SegmentedControl<'view' | 'export'>
        value={tab}
        options={[{ value: 'view', label: 'Xem báo cáo' }, { value: 'export', label: 'Xuất báo cáo' }]}
        onChange={setTab}
      />
      {tab === 'export' && (
        <div className="space-y-3 text-xs text-slate-700 dark:text-slate-200">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1"><span>Chuyến</span><input className={inputClass} value={voyage} onChange={(e) => setVoyage(e.target.value)} /></label>
            <label className="space-y-1"><span>Người lập</span><input className={inputClass} value={author} onChange={(e) => setAuthor(e.target.value)} /></label>
          </div>
          <fieldset>
            <legend className="mb-1.5 font-semibold">Nội dung đưa vào báo cáo</legend>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {REPORT_SECTIONS.map((s) => (
                <label key={s.id} className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={sections.includes(s.id)}
                    onChange={(e) => setSections(e.target.checked ? [...sections, s.id] : sections.filter((id) => id !== s.id))} />
                  {s.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={print}><Printer className="size-4" /> In hoặc lưu PDF</Button>
            <Button variant="outline" size="sm" onClick={downloadCsv} disabled={!containers.length}><FileSpreadsheet className="size-4" /> Tải danh sách container (Excel)</Button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Để lưu PDF, chọn máy in “Lưu dưới dạng PDF” trong hộp thoại in.</p>
        </div>
      )}
      {/* Khung luôn được dựng để in được cả khi đang ở tab Xuất; chỉ đưa ra ngoài vùng nhìn. */}
      <iframe ref={frame} title="Xem trước báo cáo" srcDoc={html} sandbox="allow-same-origin allow-modals"
        aria-hidden={tab !== 'view'} tabIndex={tab === 'view' ? 0 : -1}
        className={'h-[min(62vh,590px)] w-full rounded-md border border-slate-200 bg-white dark:border-white/10 '
          + (tab === 'view' ? '' : 'pointer-events-none absolute left-[-9999px] top-0')} />
    </div>
  );
}
