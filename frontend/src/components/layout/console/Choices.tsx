/** Hàng nút chọn một trong các mục. */
export function Choices<T extends string | number>({ value, options, onChange }: {
  /** null: không mục nào đang chọn. */
  value: T | null; options: readonly (readonly [T, string])[]; onChange: (next: T) => void;
}) {
  return (
    <div className="strip">
      {options.map(([id, label]) => <button key={id} aria-pressed={value === id} onClick={() => onChange(id)}>{label}</button>)}
    </div>
  );
}
