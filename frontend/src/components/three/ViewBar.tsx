import { Box, Video, Waves, X } from 'lucide-react';
import { useUi } from '../../hooks/useUi';
import type { ShipView } from '../../viewer/types';
import { floatButton } from '../ui/floatStyles';

const VIEWS: readonly [ShipView, string][] = [
  ['perspective', 'Phối cảnh'], ['top', 'Trên'], ['left', 'Trái'], ['right', 'Phải'],
  ['bow', 'Mũi'], ['stern', 'Lái'], ['underwater', 'Dưới nước'],
];

/** Thanh góc nhìn ở góc trên phải khung 3D; thu gọn thì chỉ còn một nút. */
export function ViewBar({ onView }: { onView: (view: ShipView) => void }) {
  const [open, setOpen] = useUi('viewsOpen');
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} aria-label="Hiện thanh góc nhìn" title="Góc nhìn" className={floatButton}><Video className="size-5" /></button>;
  }
  return (
    <div role="group" aria-label="Góc nhìn tàu" className="pointer-events-auto flex flex-wrap rounded-xl border border-slate-300/60 bg-white p-1 text-slate-700 shadow-sm dark:border-white/10 dark:bg-slate-900 dark:text-slate-200">
      {VIEWS.map(([id, label]) => (
        <button key={id} type="button" title={id === 'perspective' ? 'Phối cảnh · Đặt lại góc nhìn' : label} onClick={() => onView(id)}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-cyan-500/15 focus-visible:ring-2 focus-visible:ring-cyan-500 active:bg-cyan-500/25">
          {id === 'perspective' && <Box className="size-4" />}
          {id === 'underwater' && <Waves className="size-4 text-cyan-500" />}
          {label}
        </button>
      ))}
      <button type="button" onClick={() => setOpen(false)} aria-label="Ẩn thanh góc nhìn" title="Ẩn thanh góc nhìn"
        className="ml-1 grid place-items-center rounded-lg border-l border-slate-300/60 px-2 py-2 text-slate-500 hover:bg-cyan-500/15 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-cyan-500 dark:border-white/10 dark:hover:text-white">
        <X className="size-4" />
      </button>
    </div>
  );
}
