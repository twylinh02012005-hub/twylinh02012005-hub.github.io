import { useState, type InputHTMLAttributes } from 'react';
import { clamp } from '../../utils/math';

interface NumberInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min' | 'max' | 'step' | 'type'> {
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Số chữ số thập phân giữ lại. */
  digits?: number;
  onCommit: (value: number) => void;
}

const show = (value: number) => String(value).replace('.', ',');

/**
 * Ô nhập số viết dấu phẩy thập phân. Chỉ nhận giá trị khi gõ xong (Enter hoặc rời ô), vì ép giới hạn
 * theo từng phím sẽ không gõ được 12 hay 15. Số ngoài giới hạn được đưa về giới hạn gần nhất.
 */
export function NumberInput({ value, min, max, step = 1, digits = 1, onCommit, ...rest }: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const read = () => {
    const typed = draft?.trim() ? Number(draft.replace(',', '.')) : Number.NaN;
    return Number.isFinite(typed) ? typed : value;
  };
  const commit = (next: number) => {
    setDraft(null);
    const fixed = Number(clamp(next, min, max).toFixed(digits));
    if (fixed !== value) onCommit(fixed);
  };
  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      value={draft ?? show(value)}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => commit(read())}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          commit(read() + (event.key === 'ArrowUp' ? step : -step));
        }
      }}
    />
  );
}
