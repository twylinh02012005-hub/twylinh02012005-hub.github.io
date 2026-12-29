import type { ReactNode } from 'react';
import type { BayView } from '../../../hooks/useBayDiagram';
import { bayCode, positionCodeSpaced } from '../../../services/autoStow';
import { PORTS, STACK_LIMITS } from '../../../services/stowage';
import { MathText } from '../../math/MathText';
import { Num } from '../../math/Num';
import { WarnIcon } from '../../ui/icons';
import { Bar40, BlockedMark } from './BayCell';

/** Một dòng chú giải: hình mẫu giống trên sơ đồ và câu giải thích ngắn. */
function Key({ label, children }: { label: string; children: ReactNode }) {
  return <li className="flex items-center gap-1.5">
    <svg width="19" height="14" viewBox="0 0 27 20" className="shrink-0" aria-hidden="true">{children}</svg>{label}
  </li>;
}

/** Ô container mẫu trong chú giải, vẽ như trên sơ đồ. */
const Sample = ({ children }: { children?: ReactNode }) => <>
  <rect x=".5" y=".5" width="25" height="18" rx="2" fill={PORTS[0].color} stroke="currentColor" strokeOpacity=".55" />{children}
</>;

/** Ghi chú và chú giải bên dưới sơ đồ bay; bảng thấp mà rộng thì nằm bên phải. */
export function BayNotes({ bay, view }: { bay: number; view: BayView }) {
  const { issues, onboard, selected, showEmpty, emptyBay, toggleEmpty, pending, loading } = view;
  return (
    <aside aria-label="Ghi chú sơ đồ bay" className="basis-full space-y-1.5 text-[12.5px] leading-normal text-slate-600 dark:text-slate-300 [@container_(max-height:340px)_and_(min-width:900px)]:max-w-[280px] [@container_(max-height:340px)_and_(min-width:900px)]:flex-1 [@container_(max-height:340px)_and_(min-width:900px)]:basis-[200px]">
      {issues.length > 0 && <p className="font-semibold text-red-600 dark:text-red-300"><WarnIcon /> {issues.length} vị trí sai quy tắc xếp. <MathText>{issues[0].message}</MathText></p>}
      <p><b>Bay {bayCode(bay)}:</b> {onboard.length} container, <Num value={onboard.reduce((sum, c) => sum + c.weight, 0)} digits={1} unit="t" /></p>
      {selected && <p className="text-cyan-700 dark:text-cyan-300">Đang chọn {positionCodeSpaced(selected)}, {selected.feet ?? 40} ft, <Num value={selected.weight} digits={1} unit="t" /></p>}
      <ul className="flex flex-wrap items-center gap-x-6 gap-y-1 whitespace-nowrap [@container_(max-height:340px)_and_(min-width:900px)]:flex-col [@container_(max-height:340px)_and_(min-width:900px)]:items-start">
        <li><label className="flex w-fit cursor-pointer items-center gap-1.5">
          <input type="checkbox" checked={showEmpty} disabled={emptyBay} onChange={(e) => toggleEmpty(e.target.checked)} />Hiện ô trống
        </label></li>
        <Key label="40 ft: chiếm cả hai nửa bay."><Sample><Bar40 /></Sample></Key>
        <Key label={pending.size > 0 && !loading ? 'Chờ dỡ, còn tính tải.' : 'Chờ cẩu, chưa cộng tải.'}>
          <rect x=".5" y=".5" width="25" height="18" rx="2" fill="#fbbf24" fillOpacity=".45" stroke="currentColor" strokeDasharray="3 2" /></Key>
        <Key label="Hàng bị đè bởi lô dỡ sau."><Sample><BlockedMark /></Sample></Key>
        <Key label="Đường nước hiện tại."><path d="M0 10H27" stroke="#1f6f8b" strokeWidth="2.5" /></Key>
      </ul>
      <p><MathText>Mỗi ô ghi khối lượng (t). Hai dòng cuối là tổng tải từng chồng; container 40 ft chia đôi cho hai nửa bay.</MathText> <b className="text-red-600 dark:text-red-400">Số đỏ</b> là vượt {STACK_LIMITS.deck} t (boong) hoặc {STACK_LIMITS.hold} t (hầm).</p>
    </aside>
  );
}
