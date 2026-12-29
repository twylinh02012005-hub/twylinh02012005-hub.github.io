import { useRevealActive } from '../../hooks/useRevealActive';

const TAB =
  'fx-tab flex-auto whitespace-nowrap px-1.5 pb-3 pt-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-cyan-500/10 aria-selected:text-cyan-700 dark:text-slate-300 dark:aria-selected:text-cyan-300';

/** Thanh tab chia đều bề rộng; không đủ chỗ thì cuộn ngang. */
export function TabBar<T extends string>({ label, tabs, value, onChange }: {
  label: string; tabs: [T, string][]; value: T; onChange: (id: T) => void;
}) {
  const boxRef = useRevealActive<HTMLDivElement>(value);
  return (
    <div ref={boxRef} role="tablist" aria-label={label} className="flex shrink-0 overflow-x-auto [scrollbar-width:none] border-b border-slate-200 dark:border-white/10">
      {tabs.map(([id, text]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} data-active={value === id || undefined} onClick={() => onChange(id)} className={TAB}>
          {text}
        </button>
      ))}
    </div>
  );
}
