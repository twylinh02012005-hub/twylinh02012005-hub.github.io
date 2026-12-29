import type { ReactNode } from 'react';
import { useCalmStowage } from '../../hooks/useCalmStowage';
import { useFlashOnChange } from '../../hooks/useFlashOnChange';

/** Nháy nền khi trị số đang hiện vừa đổi. `value`: số đã làm tròn như trên màn hình, để thay đổi không nhìn thấy thì không nháy. */
export function Flash({ value, children }: { value: string | number; children: ReactNode }) {
  // Cẩu làm cả loạt thì số đổi mỗi giây, nháy liên tục chỉ gây rối.
  const { lift } = useCalmStowage();
  return <span className={useFlashOnChange(value, !!lift?.bulk)}>{children}</span>;
}
