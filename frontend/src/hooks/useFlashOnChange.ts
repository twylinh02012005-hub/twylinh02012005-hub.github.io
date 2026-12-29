import { useState } from 'react';

/** Lớp CSS nháy nền khi `value` đổi; lần hiện đầu không nháy. `quiet`: số đang chạy liên tục nên không nháy. */
export function useFlashOnChange(value: unknown, quiet = false): string {
  const [seen, setSeen] = useState({ value, flashes: 0 });
  if (!Object.is(value, seen.value)) setSeen({ value, flashes: quiet ? 0 : seen.flashes + 1 });
  return seen.flashes === 0 ? '' : seen.flashes % 2 ? 'fx-flash-a' : 'fx-flash-b';
}
