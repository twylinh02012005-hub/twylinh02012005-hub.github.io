import { useId, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectDossier } from '../../features/dossier/dossierSlice';
import {
  dischargeContainer, isContainerAccessible, loadAt, moveContainer, placementTier, selectContainer,
  selectStowage, setFocusedBay, setNotice, type PlanMode,
} from '../../features/stowage/stowageSlice';
import { bayCode, slotBay, overstowed, positionCodeSpaced, rowCode, tierCapacity } from '../../services/autoStow';
import { buildFeederHull } from '../../services/containerShip';
import {
  cargoZ, CONT_40, containerColor, HOLD_TANK_TOP_Y, occupies, PORTS, ROWS, ROW_PITCH, rowCenterX,
  holdSlotFits, rowsForTier, tierLabel, TIER_PITCH, type BayHalf, type CargoContainer, type CargoZone,
} from '../../services/stowage';
import { formatNumber } from '../../utils/math';
import { validateBayPlan } from '../../services/bayValidation';

const columns = Array.from({length: ROWS}, (_,i) => i);
const zones = ['deck','hold'] as const;
const limits = {deck: 80, hold: 120}; // Ngưỡng minh họa theo mô phỏng Lasan, tấn mỗi nửa bay.
// Mặt cắt vẽ đúng tỷ lệ theo vỏ tàu 3D: cùng một hệ số px/m cho cả chiều ngang và chiều đứng.
const SCALE = 27 / ROW_PITCH;            // px trên mỗi mét
const CENTER_X = 170;                    // đường tâm tàu
const TOP_H = 31.5;                      // cao độ (m) ứng với mép trên vùng vẽ
const DECK_GAP = 22;                     // khoảng hở vẽ thêm giữa vùng boong và miệng hầm (px)
const PLOT_TOP = 22 + DECK_GAP;          // chừa chỗ cho số hiệu hàng và khoảng hở boong
const CELL_W = 25;
const CELL_H = CONT_40.h * SCALE;
const FONT = 12;                         // một cỡ chữ cho mọi nhãn trong sơ đồ
const px = (meters: number) => CENTER_X + meters * SCALE;
const py = (height: number) => PLOT_TOP + (TOP_H - height) * SCALE;
/** Vùng boong (nắp hầm và hàng trên boong) nhấc lên DECK_GAP để tách khỏi miệng hầm. */
const pyDeck = (height: number) => py(height) - DECK_GAP;
const x = (row: number) => px(rowCenterX(row)) - CELL_W / 2;
const KEEL_Y = py(0);
const SUM_Y = { deck: KEEL_Y + 18, hold: KEEL_Y + 33 };
const VIEW_H = KEEL_Y + 40;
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
  const clipBase = useId().replace(/:/g, '');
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
    const deckH = section.deckYAt(z);
    const hatchTop = deckH + 1.65;
    // Đáy container theo đúng công thức đặt container trong mô hình 3D.
    const bottomH = (zone: CargoZone, tier: number) =>
      zone === 'hold' ? HOLD_TANK_TOP_Y + tier * TIER_PITCH : hatchTop + tier * TIER_PITCH;
    const deckHalf = section.sectionAt(z, deckH).halfBreadth;
    // Vỏ tàu từ ky lên mép boong, nối thêm thành miệng hầm tới mặt nắp hầm để tầng hầm 10
    // (nằm trong thành miệng hầm) vẫn ở bên trong hình vẽ.
    const outlinePts = [
      [px(-deckHalf), py(hatchTop)] as const,
      ...[-1,1].flatMap(side => Array.from({length:41}, (_,i) => {
        const h = deckH*(side < 0 ? 40-i : i)/40;
        return [px(side * section.sectionAt(z,h).halfBreadth), py(h)] as const;
      })),
      [px(deckHalf), py(hatchTop)] as const,
    ];
    const outline = outlinePts.map(p => p.join(',')).join(' ');
    const clipId = `${clipBase}-${half}`;
    const water = (side:number) => py((ops?.draftMid ?? 0) + z*(ops?.tanTrim ?? 0) + side*12.5*(ops?.tanHeel ?? 0));
    const cells = new Map<string,CargoContainer>();
    const sums = {deck:columns.map(()=>0),hold:columns.map(()=>0)};
    for (const c of planned) {
      if (!occupies(c,half)) continue;
      cells.set([c.zone,c.row,c.tier].join(),c);
      if (!pending.has(c.id)) sums[c.zone][c.row] += c.weight / (c.feet === 20 ? 1 : 2);
    }
    return <div key={half} className="min-w-[265px] max-w-[312px] flex-1">
      <div className="flex items-baseline justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
        <b className="text-[13px] text-slate-900 dark:text-slate-100">Bay {code} · 20 ft</b>
        <span>{half === 'bow' ? 'Nửa trước' : 'Nửa sau'} · Bay {bayCode(bay)} (40 ft)</span>
      </div>
      <svg viewBox={`0 0 314 ${VIEW_H.toFixed(0)}`} className="w-full text-slate-600 dark:text-slate-300" aria-label={'Bay '+code}>
        <defs><clipPath id={clipId}><polygon points={outline}/></clipPath></defs>
        <polygon points={outline} fill="currentColor" fillOpacity=".06" stroke="currentColor" strokeOpacity=".6"/>
        <path d={`M${px(-deckHalf)} ${pyDeck(hatchTop)}H${px(deckHalf)}`} stroke="currentColor" strokeWidth="2"/>
        <text x="2" y="12" fontSize={FONT} fill="currentColor">Tầng</text>
        {columns.map(row=><text key={row} x={x(row)+CELL_W/2} y="12" fontSize={FONT} textAnchor="middle" fill="currentColor">{rowCode(row)}</text>)}
        {zones.map(zone=>{
          const cap = zone === 'deck' ? tierCapacity(bay,zone) : tierCapacity(bay,zone);
          return <g key={zone}>
            {Array.from({length:cap},(_,tier)=>{
              const top = (zone === 'deck' ? pyDeck : py)(bottomH(zone, tier) + CONT_40.h);
              const [tierLo, tierHi] = rowsForTier(bay, zone, tier);
              return <g key={tier}>
                <text x="28" y={top+CELL_H/2+4} textAnchor="end" fontSize={FONT} fill="currentColor">{tierLabel(zone,tier)}</text>
                {columns.map(row=>{
                  const item = cells.get([zone,row,tier].join());
                  // Giữ biên dạng thân tàu: tầng trên hẹp hơn tầng đáy.
                  // Ô ngoài biên không được vẽ kể cả khi dữ liệu cũ còn ghi vị trí đó.
                  // Hầm: ô theo bảng lọt vỏ tàu của nửa bay này (đáy hẹp ở hai đầu tàu).
                  const inside = zone === 'deck' ? row >= tierLo && row <= tierHi : holdSlotFits(bay, row, tier, half);
                  // Ô trống nằm ngoài vỏ tàu: không vẽ. Container cũ còn ở đó: vẽ phần nằm trong vỏ (như mô hình 3D).
                  if (!inside && !item) return null;
                  const waiting = item && pending.has(item.id);
                  const full = item && item.feet !== 20;
                  const mark = item && blocked.has(item.id);
                  const label = !item ? '' : waiting ? '…' : labels==='port' ? shortPort[item.port] :
                    labels==='code' ? rowCode(row)+tierLabel(zone,tier) : formatNumber(item.weight,item.weight<10?1:0);
                  const title = item ? positionCodeSpaced(item)+' · '+(item.feet ?? 40)+' ft · '+formatNumber(item.weight,1)+' t · '+PORTS.find(p=>p.id===item.port)?.name+
                    (waiting?' · chờ cẩu':'')+(mark?' · bị đè':'') : code+' '+rowCode(row)+' '+tierLabel(zone,tier)+' · trống';
                  const press = () => click(half,row,zone,tier,item);
                  const active = item && (hovered ?? state.selectedId) === item.id;
                  // clipPath đặt ở nhóm ngoài (không dịch chuyển) để hình vỏ tàu dùng đúng toạ độ sơ đồ.
                  return <g key={row} clipPath={inside ? undefined : `url(#${clipId})`}><g transform={'translate('+x(row)+' '+top+')'} className="cursor-pointer hover:brightness-125"
                    onMouseEnter={()=>setHovered(item?.id)} onMouseLeave={()=>setHovered(undefined)}
                    role="button" tabIndex={0} aria-label={title} onClick={press}
                    onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault(); press();}}}>
                    <title>{title}</title>
                    <rect width={CELL_W} height={CELL_H} rx="2" fill={waiting?'#fbbf24':item?containerColor(item,state.colorBy):'currentColor'}
                      fillOpacity={waiting ? .45 : item ? 1 : .055} stroke={active?'#06b6d4':'currentColor'} strokeOpacity={active?1:.55}
                      strokeWidth={active?2:.8} strokeDasharray={!item||waiting?'3 2':undefined}/>
                    {full && <rect width="4" height={CELL_H} fill="#08182d" opacity=".65"/>}
                    {mark && <path d="M17 0H25V8Z" fill="#ec2845" stroke="white" strokeWidth=".5"/>}
                    {item && <text x={full?14:CELL_W/2} y={CELL_H/2+4} textAnchor="middle" fontSize={labels==='code'?9:FONT}
                      fontWeight="700" stroke="#fff" strokeOpacity=".65" strokeWidth="1.5" paintOrder="stroke" fill="#102439">{label}</text>}
                  </g></g>;
                })}
              </g>;
            })}
            <text x="2" y={SUM_Y[zone]} fontSize={FONT} textAnchor="start" fill="currentColor">{zone==='deck'?'Boong':'Hầm'}</text>
            {sums[zone].map((v,row)=><text key={row} x={x(row)+CELL_W/2} y={SUM_Y[zone]} textAnchor="middle"
              fontSize={FONT} fill={v>limits[zone]?'#ef4444':'currentColor'} fontWeight={v>limits[zone]?700:400}>
              <title>{formatNumber(v,1)} t</title>{v?formatNumber(v,0):'–'}</text>)}
          </g>;
        })}
        {ops && <line x1="32" x2="309" y1={water(-1)} y2={water(1)} stroke="#06b6d4" strokeWidth="1.5" strokeDasharray="6 3" pointerEvents="none"/>}
      </svg>
    </div>;
  }
  return <div className="flex flex-wrap items-start gap-x-2 gap-y-2">
    {panel('bow')}{panel('stern')}
    {!compact && <div className="min-w-[180px] flex-1 space-y-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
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
