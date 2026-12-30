import { Field } from './Field';

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  /** `any`: nơi dùng tự làm tròn. */
  step?: number | 'any';
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
  disabled?: boolean;
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
  disabled,
}: SliderProps) {
  return (
    <Field label={label} value={format ? format(value) : value} hint={hint}>
      <input
        type="range"
        aria-label={label}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-cyan-500 dark:bg-slate-700"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </Field>
  );
}
