import clsx from 'clsx';
import { Droplets, FolderOpen, Move, PackageMinus, PackagePlus, RotateCcw, Ship, Sparkles, Undo2, Waves, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ImpactLogEntry, StateSnapshot } from '../../features/dossier/dossierSlice';
import { describeChange, heelText, midDraft, shownChange, trimText } from '../../services/changeSummary';
import { isUnstable, UNSTABLE_LABEL } from '../../services/loadingStability';
import type { LogKind } from '../../services/operations';
import { MathText } from '../math/MathText';
import { Num } from '../math/Num';
import { ArrowInText } from '../ui/icons';

const BLUE = 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200';
const AMBER = 'bg-amber-500/20 text-amber-800 dark:text-amber-200';
const GREY = 'bg-slate-500/15 text-slate-700 dark:text-slate-200';
const KINDS: Record<LogKind, [LucideIcon, name: string, color: string]> = {
  load: [PackagePlus, 'Xếp', BLUE],
  auto: [Sparkles, 'Xếp cả loạt', BLUE],
  discharge: [PackageMinus, 'Dỡ', AMBER],
  port: [Ship, 'Dỡ theo cảng', AMBER],
  shift: [Move, 'Di chuyển', BLUE],
  ballast: [Droplets, 'Nước dằn', BLUE],
  density: [Waves, 'Vùng nước', BLUE],
  lesson: [FolderOpen, 'Nạp hàng', GREY],
  reset: [RotateCcw, 'Mở lại', GREY],
  undo: [Undo2, 'Hoàn tác', GREY],
};

interface Metric { label: string; unit: string; digits: number; of: (s: StateSnapshot) => number }
const METRICS: Metric[] = [
  { label: 'Lượng chiếm nước', unit: 't', digits: 1, of: (s) => s.displacement },
  { label: 'Mớn giữa tàu', unit: 'm', digits: 2, of: midDraft },
  { label: 'GM', unit: 'm', digits: 2, of: (s) => s.gm },
];
/** Tư thế tàu nói bằng lời: chúi về đầu nào, nghiêng về mạn nào. */
const POSTURES: { label: string; of: (s: StateSnapshot) => string }[] = [
  { label: 'Độ chúi', of: (s) => trimText(s.trimByStern) },
  { label: 'Góc nghiêng', of: heelText },
];

/** Một thông số: trị sau thao tác to rõ, bên dưới là trị trước thao tác. */
function Card({ label, bad, value, children }: { label: string; bad?: boolean; value: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-md bg-slate-500/[0.07] px-2 py-1">
      <dt className="truncate text-[12px] text-slate-600 dark:text-slate-300"><MathText>{label}</MathText></dt>
      <dd className={clsx('text-[13px] font-semibold tabular-nums', bad ? 'text-rose-700 dark:text-rose-400' : 'text-slate-800 dark:text-slate-100')}>{value}</dd>
      <dd className="text-[12px] tabular-nums text-slate-600 dark:text-slate-300">{children}</dd>
    </div>
  );
}

function Change({ metric: { label, unit, digits, of }, before, after }: { metric: Metric; before: StateSnapshot; after: StateSnapshot }) {
  const [from, to] = [of(before), of(after)];
  const delta = shownChange(from, to, digits);
  return (
    <Card label={label} bad={label === 'GM' && isUnstable(to)} value={<Num value={to} digits={digits} unit={unit} fixed />}>
      {delta ? <>
        từ <Num value={from} digits={digits} fixed />
        <b className={clsx('ml-1', delta > 0 ? 'text-sky-700 dark:text-sky-400' : 'text-orange-700 dark:text-orange-400')}>(<Num value={delta} digits={digits} signed fixed />)</b>
      </> : 'không đổi'}
    </Card>
  );
}

/** Nhật ký thao tác, mới nhất ở trên: đã làm gì, tàu thay đổi ra sao, rồi các số trước và sau. */
export function OperationLog({ entries }: { entries: ImpactLogEntry[] }) {
  return (
    <ul className="@container space-y-2">
      {entries.map(({ opId, kind, label, before, after }, i) => {
        const [Icon, name, color] = KINDS[kind];
        return (
          <li key={opId} className={clsx('rounded-lg border p-2.5', i ? 'border-slate-200 dark:border-white/10' : 'border-cyan-600/50 dark:border-cyan-400/40')}>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[12px] font-semibold tabular-nums text-slate-600 dark:text-slate-400">#{opId}</span>
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold ${color}`}><Icon aria-hidden className="size-3.5" />{name}</span>
              <p className="min-w-0 text-[13px] font-semibold text-slate-800 dark:text-slate-100"><MathText>{label}</MathText></p>
              {!i && <span className="ml-auto text-[12px] font-medium text-cyan-700 dark:text-cyan-300">Mới nhất</span>}
            </div>
            <p className="mt-1 text-[13px] text-slate-700 dark:text-slate-200"><ArrowInText /> <MathText>{describeChange(before, after)}</MathText></p>
            <dl className="mt-1.5 grid grid-cols-2 gap-1.5 @xl:grid-cols-5">
              {METRICS.map((metric) => <Change key={metric.label} metric={metric} before={before} after={after} />)}
              {POSTURES.map(({ label: name, of }) => {
                const [from, to] = [of(before), of(after)];
                return <Card key={name} label={name} bad={to === UNSTABLE_LABEL} value={to}>{from === to ? 'không đổi' : `trước: ${from[0].toLowerCase()}${from.slice(1)}`}</Card>;
              })}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
