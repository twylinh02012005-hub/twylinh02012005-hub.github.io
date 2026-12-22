import { useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectDossier } from '../../features/dossier/dossierSlice';
import {
  dischargeContainer, isContainerAccessible, loadAt, moveContainer, placementTier, selectContainer,
  selectStowage, setFocusedBay, setNotice, type PlanMode,
} from '../../features/stowage/stowageSlice';
import { bayCode, slotBay, overstowed, positionCodeSpaced, rowCode, tierCapacity } from '../../services/autoStow';
import { buildFeederHull } from '../../services/containerShip';
import {
  cargoZ, containerColor, HOLD_TANK_TOP_Y, occupies, PORTS, ROWS, ROW_PITCH,
  rowsForTier, tierLabel, TIER_PITCH, type BayHalf, type CargoContainer, type CargoZone,
} from '../../services/stowage';
import { formatNumber } from '../../utils/math';
import { validateBayPlan } from '../../services/bayValidation';

const columns = Array.from({length: ROWS}, (_,i) => i);
const zones = ['deck','hold'] as const;
const limits = {deck: 80, hold: 120}; // Ngưỡng minh họa theo mô phỏng Lasan, tấn mỗi nửa bay.
// Bố trí ô sát nhau như Bay Plan tham chiếu: khe ngang chỉ còn 0,5 đơn vị.
const x = (row: number) => 36 + row * 27;
const TIER_CELL_H = 18;
/** Chia đều các tầng trong vùng boong/hầm theo số tầng thực tế của bay. */
const rowY = (zone: CargoZone, tier: number, capacity: number) =>
  zone === 'deck'
    ? 118 - (tier + 1) * TIER_CELL_H
    : 142 + (capacity - 1 - tier) * TIER_CELL_H;
const shortPort = { danang: 'ĐN', haiphong: 'HP', hongkong: 'HK', other: 'KH' };
let hull: ReturnType<typeof buildFeederHull> | undefined;

interface Props {
  bay: number;
  mode?: PlanMode | 'select';
  labels?: 'weight' | 'port' | 'code';
  compact?: boolean;
}

export function BayDiagram({bay, mode, labels = 'weight', compact}: Props) {
  const state = useAppSelector(selectStowage);
  const ops = useAppSelector(selectDossier).ops;
  const dispatch = useAppDispatch();
  const [hovered,setHovered] = useState<number>();
  const action = mode ?? state.mode;
  const selected = state.containers.find(c => c.id === state.selectedId);
  const onboard = state.containers.filter(c => c.bay === bay);
  const planned = useMemo(() => state.containers.concat(state.lift?.queue ?? []).filter(c => c.bay === bay),
    [state.containers, state.lift, bay]);
  const blocked = new Set(overstowed(planned).map(c => c.id));
  const pending = new Set(state.lift?.queue.map(c => c.id));
  const planIssues = useMemo(() => validateBayPlan(planned), [planned]);
  const notify = (text: string) => dispatch(setNotice(text));

  function click(half: BayHalf, row: number, zone: CargoZone, tier: number, item?: CargoContainer) {
    if (item && pending.has(item.id)) return notify('Ô này đang chờ cẩu.');
    if (item) {
      dispatch(setFocusedBay(bay));
      dispatch(selectContainer(item.id));
      if (action !== 'remove') return;
      if (state.lift) return notify('Chờ cẩu hoàn tất trước khi dỡ.');
      if (!isContainerAccessible(state,item)) return notify('Dỡ hàng phía trên hoặc trên nắp hầm trước.');
      return dispatch(dischargeContainer(item.id));
    }
    if (action === 'select' || action === 'remove') return;
    if (action === 'move') {
      if (!selected) return notify('Chọn container cần di chuyển trước.');
      if (state.lift || !isContainerAccessible(state,selected)) return notify('Chưa thể nhấc container này.');
      if (selected.zone !== zone) return notify('Chọn ô đích cùng vùng boong hoặc hầm.');
      if (placementTier(planned.filter(c => c.id !== selected.id),bay,row,zone,selected.feet ?? 40,half) !== tier)
        return notify('Chọn ô ngay trên đỉnh chồng có đủ diện tích đỡ.');
      return dispatch(moveContainer({id:selected.id,bay,row,half,tier}));
    }
    if (zone === 'hold' && planned.some(c => c.zone === 'deck')) return notify('Dỡ hàng trên nắp hầm của bay này trước.');
    if (placementTier(planned,bay,row,zone,state.feet,half) !== tier)
      return notify(state.feet === 40 ? 'Cần hai nửa bay trống cùng tầng và có đủ hàng đỡ bên dưới.' : 'Chọn tầng trống thấp nhất. Không đặt 20 ft lên 40 ft.');
    dispatch(loadAt({bay,row,zone,tier,half}));
  }

  function panel(half: BayHalf) {
    const code = slotBay({bay, feet:20, half});
    const z = cargoZ({bay, half, feet:20});
    const section = (hull ??= buildFeederHull());
    const deck = section.deckYAt(z) + 1.65;
    const sy = (h: number) => {
      const holdTop = HOLD_TANK_TOP_Y + 4*TIER_PITCH;
      if (h <= holdTop) return 216 - (h - HOLD_TANK_TOP_Y)*20/TIER_PITCH;
      if (h >= deck) return 118 - (h - deck)*20/TIER_PITCH;
      return 136 - 18*(h-holdTop)/(deck-holdTop);
    };
    const outline = [-1,1].flatMap(side => Array.from({length:41}, (_,i) => {
      const h = section.deckYAt(z)*(side < 0 ? 40-i : i)/40;
      return [170 + side * section.sectionAt(z,h).halfBreadth * 27/ROW_PITCH, sy(h)].join(',');
    })).join(' ');
    const water = (side:number) => sy((ops?.draftMid ?? 0) + z*(ops?.tanTrim ?? 0) + side*12.5*(ops?.tanHeel ?? 0));
    const cells = new Map<string,CargoContainer>();
    const sums = {deck:columns.map(()=>0),hold:columns.map(()=>0)};
    for (const c of planned) {
      if (!occupies(c,half)) continue;
      cells.set([c.zone,c.row,c.tier].join(),c);
      if (!pending.has(c.id)) sums[c.zone][c.row] += c.weight / (c.feet === 20 ? 1 : 2);
    }
    return <div key={half} className="min-w-[265px] max-w-[312px] flex-1">
      <div className="flex items-baseline justify-between px-1 text-[11px] text-slate-500 dark:text-slate-400">
        <b className="text-xs text-slate-900 dark:text-slate-100">Bay {code} · 20 ft</b>
        <span>{half === 'bow' ? 'Nửa trước' : 'Nửa sau'} · Bay {bayCode(bay)} (40 ft)</span>
      </div>
      <svg viewBox="0 0 314 266" className="w-full text-slate-600 dark:text-slate-300" aria-label={'Bay '+code}>
        <polygon points={outline} fill="currentColor" fillOpacity=".06" stroke="currentColor" strokeOpacity=".6"/>
        <path d="M32 119H309" stroke="currentColor" strokeWidth="2"/>
        <text x="4" y="12" fontSize="9" fill="currentColor">Tầng</text>
        {columns.map(row=><text key={row} x={x(row)+12.5} y="12" fontSize="11" textAnchor="middle" fill="currentColor">{rowCode(row)}</text>)}
        {zones.map(zone=>{
          const cap = zone === 'deck' ? tierCapacity(bay,zone) : tierCapacity(bay,zone);
          return <g key={zone}>
            {Array.from({length:cap},(_,tier)=>{
              const top = rowY(zone, tier, cap);
              const [tierLo, tierHi] = rowsForTier(bay, zone, tier);
              return <g key={tier}>
                <text x="28" y={top+12} textAnchor="end" fontSize="10" fill="currentColor">{tierLabel(zone,tier)}</text>
                {columns.map(row=>{
                  const item = cells.get([zone,row,tier].join());
                  // Giữ biên dạng thân tàu: tầng trên hẹp hơn tầng đáy.
                  // Ô ngoài biên không được vẽ kể cả khi dữ liệu cũ còn ghi vị trí đó.
                  if (row<tierLo || row>tierHi) return null;
                  const waiting = item && pending.has(item.id);
                  const full = item && item.feet !== 20;
                  const mark = item && blocked.has(item.id);
                  const label = !item ? '' : waiting ? '…' : labels==='port' ? shortPort[item.port] :
                    labels==='code' ? rowCode(row)+tierLabel(zone,tier) : formatNumber(item.weight,item.weight<10?1:0);
                  const title = item ? positionCodeSpaced(item)+' · '+(item.feet ?? 40)+' ft · '+formatNumber(item.weight,1)+' t · '+PORTS.find(p=>p.id===item.port)?.name+
                    (waiting?' · chờ cẩu':'')+(mark?' · bị đè':'') : code+' '+rowCode(row)+' '+tierLabel(zone,tier)+' · trống';
                  const press = () => click(half,row,zone,tier,item);
                  const active = item && (hovered ?? state.selectedId) === item.id;
                  return <g key={row} transform={'translate('+x(row)+' '+top+')'} className="cursor-pointer hover:brightness-125"
                    onMouseEnter={()=>setHovered(item?.id)} onMouseLeave={()=>setHovered(undefined)}
                    role="button" tabIndex={0} aria-label={title} onClick={press}
                    onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault(); press();}}}>
                    <title>{title}</title>
                    <rect width="25" height="18" rx="2" fill={waiting?'#fbbf24':item?containerColor(item,state.colorBy):'currentColor'}
                      fillOpacity={waiting ? .45 : item ? 1 : .055} stroke={active?'#06b6d4':'currentColor'} strokeOpacity={active?1:.55}
                      strokeWidth={active?2:.8} strokeDasharray={!item||waiting?'3 2':undefined}/>
                    {full && <rect width="4" height="18" fill="#08182d" opacity=".65"/>}
                    {mark && <path d="M17 0H25V8Z" fill="#ec2845" stroke="white" strokeWidth=".5"/>}
                    {item && <text x={full?14:12.5} y="12.5" textAnchor="middle" fontSize={labels==='code'?8:10}
                      fontWeight="700" stroke="#fff" strokeOpacity=".65" strokeWidth="1.5" paintOrder="stroke" fill="#102439">{label}</text>}
                  </g>;
                })}
              </g>;
            })}
            <text x="30" y={zone==='deck'?246:261} fontSize="9" textAnchor="end" fill="currentColor">{zone==='deck'?'Boong':'Hầm'}</text>
            {sums[zone].map((v,row)=><text key={row} x={x(row)+12.5} y={zone==='deck'?246:261} textAnchor="middle"
              fontSize="10" fill={v>limits[zone]?'#ef4444':'currentColor'} fontWeight={v>limits[zone]?700:400}>
              <title>{formatNumber(v,1)} t</title>{v?formatNumber(v,0):'–'}</text>)}
          </g>;
        })}
        {ops && <line x1="32" x2="309" y1={water(-1)} y2={water(1)} stroke="#06b6d4" strokeWidth="1.5" strokeDasharray="6 3" pointerEvents="none"/>}
      </svg>
    </div>;
  }
  return <div className="flex flex-wrap items-start gap-x-2 gap-y-2">
    {panel('bow')}{panel('stern')}
    {!compact && <div className="min-w-[160px] flex-1 space-y-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
      <b>Bay {bayCode(bay)} · bay 40 ft liên kết · {onboard.length} container · {formatNumber(onboard.reduce((sum,c)=>sum+c.weight,0),1)} t</b>
      {planIssues.length > 0 && <p className="rounded border border-red-500/40 bg-red-500/10 px-1.5 py-1 font-semibold text-red-600 dark:text-red-300">⚠ Lỗi Bay Plan: {planIssues.length} vị trí cần kiểm tra. {planIssues[0].message}</p>}
      <p>Bay {bayCode(bay)} gồm hai mặt cắt {slotBay({bay, feet:20, half:'bow'})} (nửa mũi) và {slotBay({bay, feet:20, half:'stern'})} (nửa lái). Nhìn từ lái về mũi. Mô hình có 10 hàng nên đường tâm nằm giữa Row 02 và Row 01, không có Row 00.</p>
      {selected?.bay === bay && <p className="font-mono text-cyan-700 dark:text-cyan-300">{positionCodeSpaced(selected)} · {selected.feet ?? 40} ft · {formatNumber(selected.weight,1)} t</p>}
      <p>▍ Container 40 ft hiện ở cả hai mặt cắt để thể hiện chiều dài. Đây là cùng một container, không phải hai container. Mỗi ô ghi mã tải toàn phần, còn dòng “Tải boong/Tải hầm” đã chia ½ tải cho từng nửa. Container 20 ft chỉ hiện ở một mặt cắt.</p>
      <p><span className="text-red-500">◥</span> Hàng bị đè bởi lô dỡ sau.</p>
      <p><span className="text-amber-500">▧</span> Chờ cẩu, chưa cộng tải.</p>
      <p><span className="text-cyan-500">┄</span> Đường nước hiện tại.</p>
      <p>Hai dòng “Tải boong” và “Tải hầm” là tổng tải theo từng hàng, đơn vị tấn. Số đỏ vượt ngưỡng mô phỏng {limits.deck} t trên boong hoặc {limits.hold} t trong hầm.</p>
    </div>}
  </div>;
}
