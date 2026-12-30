import { FileSpreadsheet, Printer, Sheet } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { useCalmDossier, useCalmStowage } from '../../../hooks/useCalmStowage';
import { selectShip } from '../../../features/ship/shipSlice';
import { useUi } from '../../../hooks/useUi';
import { useGzCurve } from '../../../hooks/useGzCurve';
import { useSafetyAssessment } from '../../../hooks/useSafetyAssessment';
import { LESSONS } from '../../../services/lessons';
import templateUrl from '../../../services/excel/khuon-bang-tinh.xlsx?url';
import { buildReport, cargoCsv, REPORT_SECTIONS } from '../../../services/report';
import { SCENARIOS } from '../../../services/scenarios';
import { downloadFile } from '../../../utils/download';
import { FORMULAS } from '../../math/formulas';
import { Button, SegmentedControl } from '../../ui';

const inputClass =
  'h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800 dark:border-white/15 dark:bg-slate-900 dark:text-slate-100';

/** Xem trước và xuất báo cáo của trạng thái tải đang có trên tàu. */
export function ReportWindow() {
  const dossier = useCalmDossier();
  const { ops, criteria, weather, strength, blind } = dossier;
  const { containers, lift, density, scenarioId, lessonId } = useCalmStowage();
  const shipName = useAppSelector(selectShip).meta?.name ?? 'SV Feeder 1200';
  const safety = useSafetyAssessment();
  const [tab, setTab] = useUi('reportTab');
  const [voyage, setVoyage] = useUi('reportVoyage');
  const [author, setAuthor] = useUi('reportAuthor');
  const [sections, setSections] = useUi('reportSections');
  const frame = useRef<HTMLIFrameElement>(null);
  const waiting = lift?.queue.length ?? 0;
  const base = SCENARIOS.find((s) => s.id === scenarioId)?.title ?? LESSONS.find((l) => l.id === lessonId)?.title;
  const scenario = base ? `dựa trên "${base}"` : 'tự xếp';
  const [excel, setExcel] = useState<'idle' | 'busy' | 'failed'>('idle');

  const curve = useGzCurve();

  const html = useMemo(() => {
    if (!ops || !safety) return null;
    return buildReport({
      shipName, voyage, author, sections, containers, waiting, density, ops, criteria, weather, strength, blind, safety, scenario,
      date: new Date(),
      gz: curve?.gz ?? null,
    });
  }, [shipName, voyage, author, sections, containers, waiting, density, ops, criteria, weather, strength, blind, safety, scenario, curve]);

  if (!html) return <p className="text-xs text-slate-600 dark:text-slate-400">Đang tính trạng thái tải…</p>;

  const print = () => {
    frame.current?.contentWindow?.focus();
    frame.current?.contentWindow?.print();
  };
  const downloadCsv = () => downloadFile(cargoCsv(containers), 'danh-sach-container.csv', 'text/csv;charset=utf-8');
  const { hull, containers: solved } = dossier;
  const ready = hull && solved && weather && dossier.cargoKn.length > 0;
  const downloadExcel = async () => {
    if (!ready || !ops) return;
    setExcel('busy');
    try {
      // Phần dựng bảng tính và khuôn chỉ tải về khi cần.
      const [{ excelFile }, template] = await Promise.all([import('../../../services/excel/workbook'), fetch(templateUrl)]);
      if (!template.ok) throw new Error(`Không tải được khuôn bảng tính (${template.status})`);
      const date = new Date();
      const file = excelFile(new Uint8Array(await template.arrayBuffer()), {
        ...dossier, ops, weather, hull, shipName, scenario, voyage, author, waiting, date,
        // Hàng của chính hồ sơ đã tính, để mọi trang thuộc cùng một trạng thái.
        containers: solved, formulas: FORMULAS,
      });
      const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
      downloadFile(file, `bang-tinh-on-dinh-${day}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      setExcel('idle');
    } catch (error) {
      console.error(error);
      setExcel('failed');
    }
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
            <Button variant="outline" size="sm" onClick={downloadCsv} disabled={!containers.length}><FileSpreadsheet className="size-4" /> Tải danh sách container (CSV)</Button>
          </div>
          <div className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-white/10">
            <p className="font-semibold">Bảng tính Excel đầy đủ</p>
            <p className="text-[12px] leading-relaxed text-slate-600 dark:text-slate-300">
              Mỗi trang một việc: đường hình, bố trí chung, dung tích két, đồ thị GZ, đồ thị KN, sức bền dọc và các bảng tính ổn định.
              Ô kết quả là công thức Excel, sửa đầu vào thì tính lại. Chỗ nội suy ghi sẵn giá trị dưới, giá trị trên, hệ số và kết quả.
            </p>
            <Button variant="primary" size="sm" onClick={downloadExcel} disabled={!ready || excel === 'busy'}>
              <Sheet className="size-4" /> {excel === 'busy' ? 'Đang lập bảng tính…' : 'Tải bảng tính Excel'}
            </Button>
            {excel === 'failed' && <p role="alert" className="text-[12px] text-rose-700 dark:text-rose-300">Không lập được bảng tính. Tải lại trang rồi thử lại.</p>}
          </div>
          <p className="text-[12px] text-slate-600 dark:text-slate-300">Để lưu PDF, chọn máy in “Lưu dưới dạng PDF” trong hộp thoại in.</p>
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
