import { CheckCircle2, CircleAlert, CircleDashed } from 'lucide-react';
import type { LoadingStatus, StatusTone } from '../../../services/loadingStatus';
import { MathText } from '../../math/MathText';

const TONES: Record<StatusTone, [Icon: typeof CircleAlert, colors: string]> = {
  pass: [CheckCircle2, 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'],
  warn: [CircleAlert, 'bg-amber-500/10 text-amber-700 dark:text-amber-400'],
  fail: [CircleAlert, 'bg-rose-500/10 text-rose-700 dark:text-rose-400'],
  busy: [CircleDashed, 'bg-cyan-500/10 text-cyan-800 dark:text-cyan-300'],
  unknown: [CircleDashed, 'bg-slate-500/10 text-slate-600 dark:text-slate-300'],
};

/** Thẻ tóm tắt trạng thái tải. `listed`: các mục đã liệt kê ngay bên dưới thẻ nên không nhắc lại. */
export function StatusCard({ status: { tone, title, checks, note, berthed, running }, listed = false }: { status: LoadingStatus; listed?: boolean }) {
  const [Icon, colors] = TONES[tone];
  const line = 'text-[12px] opacity-90';
  return (
    <div role="status" className={`flex items-start gap-2 rounded-md px-3 py-2.5 ${colors}`}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div>
        <p className="text-xs font-semibold">{title}</p>
        {berthed && <p className={line}>{note}</p>}
        {running && !listed && <p className={line}>{checks.length ? `Lúc này có ${checks.length} mục chưa đạt, xem Kiểm tra an toàn.` : 'Lúc này chưa có mục nào bị vi phạm.'}</p>}
        {checks.length > 0 && !(running && !listed) && (listed ? <p className={line}>Xem danh sách bên dưới.</p>
          : checks.map((c) => <p key={c.id} className={berthed ? `mt-1 ${line}` : line}><MathText>{c.message}</MathText></p>))}
        {note && !berthed && <p className={tone === 'fail' ? `mt-1 ${line}` : line}>{note}</p>}
      </div>
    </div>
  );
}
