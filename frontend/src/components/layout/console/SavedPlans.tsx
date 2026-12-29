import { X } from 'lucide-react';
import { useSavedPlans } from '../../../hooks/useSavedPlans';

/** Lưu phương án đang có và danh sách phương án đã lưu. */
export function SavedPlans() {
  const { plans, broken, open, toggle, save, load, remove } = useSavedPlans();
  return <>
    <div className="strip">
      <button onClick={save} title="Lưu phương án trong chương trình">Lưu phương án</button>
      <button onClick={toggle} title="Mở phương án đã lưu trong chương trình">Mở phương án ({plans.length})</button>
    </div>
    {open && (
      <div className="mt-1 rounded border border-slate-500/20 p-1">
        {broken > 0 && <small>Bỏ qua {broken} phương án đã lưu vì dữ liệu bị hỏng.</small>}
        {plans.length === 0 && <small>Chưa có phương án nào được lưu.</small>}
        {plans.map((item, index) => (
          <div key={`${item.name}-${index}`} className="flex items-center justify-between gap-1 py-0.5">
            <span className="truncate text-[12px]">{item.name}</span>
            <span className="flex gap-1">
              <button onClick={() => load(item)}>Mở</button>
              <button onClick={() => remove(index)} title="Xóa phương án này" aria-label={`Xóa phương án ${item.name}`} className="grid place-items-center"><X aria-hidden className="size-3.5" /></button>
            </span>
          </div>
        ))}
      </div>
    )}
  </>;
}
