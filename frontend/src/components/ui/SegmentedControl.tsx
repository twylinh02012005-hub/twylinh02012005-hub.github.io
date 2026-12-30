import clsx from 'clsx';
import { useRevealActive } from '../../hooks/useRevealActive';
import { focusRing } from '../../theme/tokens';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
}: SegmentedControlProps<T>) {
  // Khung hẹp: mỗi nút giữ đủ chữ trên một dòng, cả hàng cuộn ngang.
  const boxRef = useRevealActive<HTMLDivElement>(value);
  return (
    <div ref={boxRef} className="grid auto-cols-[minmax(max-content,1fr)] grid-flow-col gap-1 overflow-x-auto rounded-lg [scrollbar-width:thin] bg-slate-900/5 p-1 dark:bg-white/5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          data-active={option.value === value || undefined}
          onClick={() => onChange(option.value)}
          className={clsx(
            'whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium fx-press',
            focusRing,
            option.value === value
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
