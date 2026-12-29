import { memo, useCallback, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAppDispatch } from '../../app/hooks';
import { useCalmDossier, useCalmStowage } from '../../hooks/useCalmStowage';
import {
  cargoAfterLoading, dischargeContainer, isContainerAccessible, loadAt, moveContainer, placementTier, selectContainer,
  setCompactPlan, setFocusedBay, setNewWeight, setNotice, type PlanMode,
  hatchClosed,
} from '../../features/stowage/stowageSlice';
import { bayCode, slotBay, overstowed, positionCode, positionCodeSpaced, rowCode, tierCapacity } from '../../services/autoStow';
import { buildFeederHull } from '../../services/containerShip';
import type { SmoothHull } from '../../services/hull';
import {
  cargoZ, planColor, HOLD_TANK_TOP_Y, LPP, occupies, PORTS, ROWS, ROW_PITCH, rowCenterX, STACK_LIMITS as limits,
  holdSlotFits, randomCargoWeight, rowsForTier, tierLabel, TIER_PITCH, type BayHalf, type CargoContainer, type CargoZone,
} from '../../services/stowage';
import { formatNumber } from '../../utils/math';
import { validateBayPlan } from '../../services/bayValidation';
import { drawnTanHeel } from '../../services/loadingDossier';
import { Num } from '../math/Num';
import { MathText } from '../math/MathText';

const columns = Array.from({length: ROWS}, (_,i) => i);
const zones = ['deck','hold'] as const;
// Trình bày theo mẫu Lasan: ô dẹt 26 × 19, mỗi hàng 28 px, mỗi tầng 21 px. Vỏ tàu vẽ theo cùng hệ số.
const PITCH_X = 28;
const PITCH_Y = 21;
const CELL_W = PITCH_X - 2;
const CELL_H = PITCH_Y - 2;
const SCALE_X = PITCH_X / ROW_PITCH;     // px trên mỗi mét ngang
const SCALE_Y = PITCH_Y / TIER_PITCH;    // px trên mỗi mét đứng
const VIEW_W = 322;
const CENTER_X = 174;                    // đường tâm tàu
/** Chiều cao dành cho sơ đồ trong bảng (cqh: chiều cao khung chứa, trừ hàng nút, tiêu đề và ghi chú bên dưới). */
const SVG_H = 'max(190px, 100cqh - 68px - var(--dock-pad, 0px) - var(--notes-h))';
const LABEL_X = 29;                      // mép phải cột nhãn (Boong, Hầm, số tầng)
const HEAD_H = 19;                       // dòng số hiệu hàng
const DECK_GAP = 12;                     // khoảng tách hàng boong khỏi miệng hầm để dễ nhìn
const FONT = 10.5;
const HATCH_TOP = 1.65;                  // mặt nắp hầm tính từ boong (m), như mô hình 3D
const px = (meters: number) => CENTER_X + meters * SCALE_X;
const x = (row: number) => px(rowCenterX(row)) - CELL_W / 2;
const shortPort = { danang: 'ĐN', haiphong: 'HP', hongkong: 'HK', other: 'KH' };
let hull: ReturnType<typeof buildFeederHull> | undefined;

/** Trục đứng cùng tỷ lệ cho mọi bay, bắt đầu ngay trên tầng boong cao nhất được vẽ. */
function verticalScale(bay: number, deckTiers: number) {
  const { deckYAt } = (hull ??= buildFeederHull());
  const hatchTop = Math.max(...(['bow','stern'] as const).map(half => deckYAt(cargoZ({bay, half, feet:20})))) + HATCH_TOP;
  const deckBottom = HEAD_H + deckTiers * PITCH_Y;
  const py = (height: number) => deckBottom + DECK_GAP + (hatchTop - height) * SCALE_Y;
  const keel = py(0);
  return { py, deckBottom, sumY: { deck: keel + 14, hold: keel + 27 }, viewH: keel + 32 };
}

/** Một dòng chú giải: hình mẫu giống trên sơ đồ và câu giải thích ngắn. */
function Key({label, children}: {label: string; children: ReactNode}) {
  return <li className="flex items-center gap-1.5">
    <svg width="19" height="14" viewBox="0 0 27 20" className="shrink-0" aria-hidden="true">{children}</svg>{label}
  </li>;
}

/** Ô container mẫu trong chú giải, vẽ như trên sơ đồ. */
const Sample = ({children}: {children?: ReactNode}) => <>
  <rect x=".5" y=".5" width="25" height="18" rx="2" fill={PORTS[0].color} stroke="currentColor" strokeOpacity=".55"/>{children}
</>;
/** Góc đỏ: container nằm dưới hàng dỡ ở cảng sau. */
const Blocked = () => <path d={`M${CELL_W-9} 0H${CELL_W}V9Z`} fill="#ec2845" stroke="white" strokeWidth=".6"/>;
const Bar40 = () => <rect width="4.5" height={CELL_H} fill="#08182d" opacity=".75"/>;

// Nửa bề rộng vỏ theo độ cao tại một mặt cắt; vỏ tàu không đổi nên chỉ tính một lần. Chia dày ở đáy để hông tàu cong trơn.
const sides = new Map<number, (readonly [height: number, half: number])[]>();
function hullSide(section: SmoothHull, z: number) {
  let side = sides.get(z);
  if (!side) {
    const deckH = section.deckYAt(z);
    const keel = section.sectionAt(z,0).keel;
    side = Array.from({length:49}, (_,i) => {
      const h = keel + .01 + (deckH-keel-.01)*(i/48)**2;
      return [h, section.sectionAt(z,h).halfBreadth] as const;
    });
    sides.set(z, side);
  }
  return side;
}

/** Chỗ của một ô trên sơ đồ. */
interface Slot { half: BayHalf; row: number; zone: CargoZone; tier: number }
interface CellProps extends Slot {
  /** Số hiệu bay của nửa đang vẽ. */
  code: string;
  top: number;
  /** Vùng cắt theo vỏ tàu, chỉ khi hàng nằm ngoài biên dạng. */
  clip?: string;
  item?: CargoContainer;
  waiting?: 'load' | 'discharge';
  mark: boolean;
  active: boolean;
  labels: NonNullable<Props['labels']>;
  colorBy: 'port' | 'weight';
  onPress: (slot: Slot, item?: CargoContainer) => void;
  onHover: (id?: number) => void;
}

/** Một ô container. Cẩu hạ một container thì chỉ ô đó vẽ lại, không dựng lại cả sơ đồ. */
const Cell = memo(function Cell({ half, row, zone, tier, code, top, clip, item, waiting, mark, active, labels, colorBy, onPress, onHover }: CellProps) {
  const full = item && item.feet !== 20;
  const label = !item ? '' : waiting ? '…' : labels==='port' ? shortPort[item.port] :
    labels==='code' ? rowCode(row)+tierLabel(zone,tier) : formatNumber(item.weight,item.weight<10?1:0);
  const title = item ? positionCode(item)+': '+(item.feet ?? 40)+'′, '+formatNumber(item.weight,1)+' t, dỡ tại '+PORTS.find(p=>p.id===item.port)?.name+
    (waiting?(waiting==='load'?', chờ xếp':', chờ dỡ'):'')+(mark?', bị đè':'') : code+' '+rowCode(row)+' '+tierLabel(zone,tier)+' · trống';
  const press = () => onPress({half,row,zone,tier},item);
  // clipPath đặt ở nhóm ngoài (không dịch chuyển) để hình vỏ tàu dùng đúng toạ độ sơ đồ.
  return <g clipPath={clip}><g transform={'translate('+x(row)+' '+top+')'} className="cursor-pointer hover:brightness-125"
    onMouseEnter={()=>onHover(item?.id)} onMouseLeave={()=>onHover(undefined)}
    role="button" tabIndex={0} aria-label={title} onClick={press}
    onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault(); press();}}}>
    <title>{title}</title>
    <rect width={CELL_W} height={CELL_H} rx="2" fill={waiting?'#fbbf24':item?planColor(item,colorBy):'transparent'}
      fillOpacity={waiting ? .45 : 1} stroke={active?'#06b6d4':'currentColor'} strokeOpacity={active?1:.7}
      strokeWidth={active?2:.8} strokeDasharray={waiting?'3 2':undefined}/>
    {full && <Bar40/>}
    {mark && <Blocked/>}
    {item && <text x={full?15:CELL_W/2} y={CELL_H/2+4} textAnchor="middle" fontSize={labels==='code'?9:11}
      fontWeight="600" fill="#102439" paintOrder="stroke" strokeWidth="1.5"
      stroke={colorBy==='weight' ? '#ffffffa6' : 'none'}>{label}</text>}
  </g></g>;
});

interface Props {
  bay: number;
  mode?: PlanMode | 'select';
  labels?: 'weight' | 'port' | 'code';
  compact?: boolean;
  /** Bảng đang phủ cả cửa sổ: cho sơ đồ lớn theo khung. */
  large?: boolean;
}

export function BayDiagram({bay, mode, labels = 'weight', compact, large}: Props) {
  const state = useCalmStowage();
  const ops = useCalmDossier().ops;
  const dispatch = useAppDispatch();
  const [hovered,setHovered] = useState<number>();
  /** Bay trống mà người dùng vừa tự xếp vào: vẫn hiện ô để xếp tiếp. */
  const [filling,setFilling] = useState<number>();
  const clipBase = useId().replace(/:/g, '');
  const action = mode ?? state.mode;
  const selected = state.containers.find(c => c.id === state.selectedId);
  const onboard = state.containers.filter(c => c.bay === bay);
  const planned = useMemo(() => cargoAfterLoading({ containers: state.containers, lift: state.lift }).filter(c => c.bay === bay),
    [state.containers, state.lift, bay]);
  const blocked = useMemo(() => new Set(overstowed(planned).map(c => c.id)), [planned]);
  const hatchShut = hatchClosed(state, bay);
  const pending = new Set(state.lift?.queue.map(c => c.id));
  // Hàng chờ xếp chưa có trên tàu; hàng chờ dỡ thì vẫn còn tính tải.
  const loading = state.lift?.kind === 'load';
  // Ô trống luôn hiện, kể cả lúc cẩu xếp dỡ, trừ khi người dùng bỏ chọn «Hiện ô trống»;
  // khi đó vẫn hiện lại ở nơi cần chọn ô (chỗ chuyển đến).
  // Bay chưa có hàng thì luôn hiện ô để thấy các chỗ còn xếp được.
  const emptyBay = !planned.length;
  const showEmpty = emptyBay || filling === bay || !state.compactPlan;
  const emptyIn = (zone: CargoZone) => {
    if (compact) return true;
    if (action === 'move' && selected) return selected.zone === zone;
    return showEmpty && (action !== 'add' || state.placement === 'auto' || state.placement === zone);
  };
  const deckTiers = emptyIn('deck') ? tierCapacity(bay,'deck')
    : Math.max(0, ...planned.filter(c => c.zone === 'deck').map(c => c.tier + 1));
  const { py, deckBottom, sumY, viewH } = useMemo(() => verticalScale(bay, deckTiers), [bay, deckTiers]);
  const planIssues = useMemo(() => validateBayPlan(planned), [planned]);
  const notify = (text: string) => dispatch(setNotice(text));

  function click({half, row, zone, tier}: Slot, item?: CargoContainer) {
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
      if (emptyBay) setFilling(bay);
      return dispatch(moveContainer({id:selected.id,bay,row,half,tier}));
    }
    if (state.placement !== 'auto' && state.placement !== zone)
      return notify(`Đang chọn xếp vào ${state.placement === 'hold' ? 'hầm' : 'boong'}. Bấm ô trong ${state.placement === 'hold' ? 'hầm' : 'vùng boong'}, hoặc chọn Tự động.`);
    if (zone === 'hold' && planned.some(c => c.zone === 'deck')) return notify('Dỡ hàng trên nắp hầm của bay này trước.');
    if (placementTier(planned,bay,row,zone,state.feet,half) !== tier)
      return notify(state.feet === 40 ? 'Cần hai nửa bay trống cùng tầng và có đủ hàng đỡ bên dưới.' : 'Chọn tầng trống thấp nhất. Không đặt 20 ft lên 40 ft.');
    if (emptyBay) setFilling(bay);
    if (state.randomWeight) dispatch(setNewWeight(randomCargoWeight()));
    dispatch(loadAt({bay,row,zone,tier,half}));
  }

  // Hàm giữ nguyên giữa các lần vẽ để ô không đổi khỏi vẽ lại; khi bấm vẫn dùng trạng thái mới nhất.
  const clickRef = useRef(click);
  clickRef.current = click;
  const onPress = useCallback((slot: Slot, item?: CargoContainer) => { clickRef.current(slot, item); }, []);

  function panel(half: BayHalf) {
    const code = slotBay({bay, feet:20, half});
    const z = cargoZ({bay, half, feet:20});
    const section = (hull ??= buildFeederHull());
    const deckH = section.deckYAt(z);
    // Mép trên của ô: hàng boong xếp từ nắp hầm lên, hàng hầm theo đáy hầm của mô hình 3D.
    const cellTop = (zone: CargoZone, tier: number) => zone === 'deck'
      ? deckBottom - (tier + 1) * PITCH_Y + 1
      : py(HOLD_TANK_TOP_Y + tier * TIER_PITCH) - CELL_H;
    // Vỏ tàu từ ki thật của mặt cắt lên mép boong, như mô hình 3D.
    const side = hullSide(section, z);
    const points = [...side.map(([h,b]) => [h,-b] as const).reverse(), ...side];
    const outline = points.map(([h,b]) => px(b)+','+py(h)).join(' ');
    const opening = section.openings.find(o => z >= o.z0 && z <= o.z1);
    const hatchHalf = opening?.halfAt(z) ?? 0;
    // Hình vẽ: vỏ tàu thật, hai mạn kéo tiếp theo độ loe tới trên tầng hầm cao nhất để viền không cắt ngang ô.
    const rimY = Math.min(py(deckH), cellTop('hold', tierCapacity(bay,'hold')-1) - 4);
    const [lowH, lowB] = side[side.length-4];
    const deckHalf = side[side.length-1][1];
    const flare = (deckHalf - lowB) * SCALE_X / ((deckH - lowH) * SCALE_Y);
    const rim = deckHalf * SCALE_X + flare * (py(deckH) - rimY);
    const shape = [`${CENTER_X-rim},${rimY}`, outline, `${CENTER_X+rim},${rimY}`].join(' ');
    const [deckLo, deckHi] = rowsForTier(bay,'deck',0);
    const clipId = `${clipBase}-${half}`;
    const water = (side:number) => py((ops?.draftMid ?? 0) + (z+LPP/2-(ops?.lcfFromAP ?? 0))*(ops?.tanTrim ?? 0) + side*12.5*drawnTanHeel(ops?.tanHeel ?? 0));
    const cells = new Map<string,CargoContainer>();
    const sums = {deck:columns.map(()=>0),hold:columns.map(()=>0)};
    for (const c of planned) {
      if (!occupies(c,half)) continue;
      cells.set([c.zone,c.row,c.tier].join(),c);
      if (!loading || !pending.has(c.id)) sums[c.zone][c.row] += c.weight / (c.feet === 20 ? 1 : 2);
    }
    return <div key={half} className="max-w-full shrink-0"
      // Sơ đồ thu theo chiều cao bảng thì khung thu theo cùng tỷ lệ, để khoảng cách giữa hai mặt cắt không giãn ra.
      style={{width: compact ? VIEW_W : `clamp(224px, calc(${SVG_H} * ${(VIEW_W / viewH).toFixed(3)}), ${large ? 'max(322px, (100cqw - 20px - var(--notes-w)) / 2)' : `min(${VIEW_W}px, (100cqw - 17px) / 2)`})`}}>
      <p className="mb-1 whitespace-nowrap text-[13px] text-slate-600 dark:text-slate-300">Bay {code} ({half === 'bow' ? 'nửa phía mũi' : 'nửa phía lái'}), nhìn từ lái về mũi</p>
      <svg viewBox={`0 0 ${VIEW_W} ${viewH.toFixed(0)}`} preserveAspectRatio="xMinYMin meet"
        // Thu theo chiều cao bảng để boong, hầm và tổng tải luôn hiện trọn, không phải cuộn.
        style={compact ? undefined : {maxHeight: SVG_H}}
        className="block w-full text-slate-500 dark:text-slate-400" aria-label={'Bay '+code}>
        <defs><clipPath id={clipId}><polygon points={outline}/><rect x={px(-hatchHalf)} y={0} width={2*hatchHalf*SCALE_X} height={py(deckH)}/></clipPath></defs>
        <polygon points={shape} className="fill-slate-100 dark:fill-slate-800/60" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
        {/* Nắp hầm: nét liền khi đóng, nét đứt khi mở */}
        <line x1={x(deckLo)-3} x2={x(deckHi)+CELL_W+3} y1={deckBottom+2} y2={deckBottom+2} stroke="currentColor" strokeWidth="2" strokeDasharray={hatchShut?undefined:'5 4'}>
          <title>{hatchShut?'Nắp hầm đóng':'Nắp hầm mở'}</title></line>
        {ops && <line x1={px(-12.7)} x2={px(12.7)} y1={water(-1.016)} y2={water(1.016)} className="stroke-[#1f6f8b] dark:stroke-[#5db1ce]" strokeWidth="1.6"/>}
        {columns.map(row=><text key={row} x={x(row)+CELL_W/2} y={12} fontSize={FONT} textAnchor="middle" fill="currentColor">{rowCode(row)}</text>)}
        {zones.map(zone=>{
          const cap = zone === 'deck' ? deckTiers : tierCapacity(bay,zone);
          const empties = emptyIn(zone);
          return <g key={zone}>
            {Array.from({length:cap},(_,tier)=>{
              const top = cellTop(zone, tier);
              const [tierLo, tierHi] = rowsForTier(bay, zone, tier);
              const drawn = (row: number) => cells.has([zone,row,tier].join()) || (empties && (zone === 'deck' || holdSlotFits(bay,row,tier,half)));
              if (!columns.some(drawn)) return null;
              return <g key={tier}>
                <text x={LABEL_X} y={top+CELL_H/2+4} textAnchor="end" fontSize={FONT} fill="currentColor">{tierLabel(zone,tier)}</text>
                {columns.map(row=>{
                  const item = cells.get([zone,row,tier].join());
                  // Giữ biên dạng thân tàu: tầng trên hẹp hơn tầng đáy.
                  // Ô ngoài biên không được vẽ kể cả khi dữ liệu cũ còn ghi vị trí đó.
                  // Hầm: ô theo bảng lọt vỏ tàu của nửa bay này (đáy hẹp ở hai đầu tàu).
                  const inside = zone === 'deck' ? row >= tierLo && row <= tierHi : holdSlotFits(bay, row, tier, half);
                  // Ô trống nằm ngoài vỏ tàu: không vẽ. Container cũ còn ở đó: vẽ phần nằm trong vỏ (như mô hình 3D).
                  if (!item && (!inside || !empties)) return null;
                  const waiting = item && pending.has(item.id);
                  return <Cell key={row} half={half} row={row} zone={zone} tier={tier} code={code} top={top}
                    clip={inside ? undefined : `url(#${clipId})`} item={item}
                    waiting={waiting ? (loading ? 'load' : 'discharge') : undefined}
                    mark={!!item && blocked.has(item.id)} active={!!item && (hovered ?? state.selectedId) === item.id}
                    labels={labels} colorBy={state.colorBy} onPress={onPress} onHover={setHovered}/>;
                })}
              </g>;
            })}
            <text x={LABEL_X} y={sumY[zone]} fontSize="10" textAnchor="end" fill="currentColor">{zone==='deck'?'Boong':'Hầm'}</text>
            {sums[zone].map((v,row)=><text key={row} x={x(row)+CELL_W/2} y={sumY[zone]} textAnchor="middle"
              fontSize="10" fill={v>limits[zone]?'#ef4444':'currentColor'} fontWeight={v>limits[zone]?700:400}>
              <title>{formatNumber(v,1)} t</title>{v?formatNumber(v,0):'–'}</text>)}
          </g>;
        })}
      </svg>
    </div>;
  }
  // Ghi chú nằm dưới sơ đồ, chú giải xếp một hàng ngang. Bảng thấp mà rộng thì để bên phải cho sơ đồ khỏi bị thu nhỏ.
  return <div className="flex flex-wrap items-start gap-x-4 gap-y-3 [--notes-h:84px] [--notes-w:0px] [@container_(max-height:340px)_and_(min-width:900px)]:[--notes-h:0px] [@container_(max-height:340px)_and_(min-width:900px)]:[--notes-w:300px]">
    {panel('bow')}{panel('stern')}
    {!compact && <aside aria-label="Ghi chú sơ đồ bay" className="basis-full space-y-1.5 text-[11.5px] leading-normal text-slate-600 dark:text-slate-300 [@container_(max-height:340px)_and_(min-width:900px)]:max-w-[280px] [@container_(max-height:340px)_and_(min-width:900px)]:flex-1 [@container_(max-height:340px)_and_(min-width:900px)]:basis-[200px]">
      {planIssues.length > 0 && <p className="font-semibold text-red-600 dark:text-red-300">⚠ {planIssues.length} vị trí sai quy tắc xếp. <MathText>{planIssues[0].message}</MathText></p>}
      <p><b>Bay {bayCode(bay)}:</b> {onboard.length} container, <Num value={onboard.reduce((sum,c)=>sum+c.weight,0)} digits={1} unit="t" /></p>
      {selected?.bay === bay && <p className="text-cyan-700 dark:text-cyan-300">Đang chọn {positionCodeSpaced(selected)}, {selected.feet ?? 40} ft, <Num value={selected.weight} digits={1} unit="t" /></p>}
      <ul className="flex flex-wrap items-center gap-x-6 gap-y-1 whitespace-nowrap [@container_(max-height:340px)_and_(min-width:900px)]:flex-col [@container_(max-height:340px)_and_(min-width:900px)]:items-start">
        <li><label className="flex w-fit cursor-pointer items-center gap-1.5">
          <input type="checkbox" checked={showEmpty} disabled={emptyBay} onChange={e => { setFilling(undefined); dispatch(setCompactPlan(!e.target.checked)); }}/>Hiện ô trống
        </label></li>
        <Key label="40 ft: chiếm cả hai nửa bay."><Sample><Bar40/></Sample></Key>
        <Key label={pending.size > 0 && !loading ? 'Chờ dỡ, còn tính tải.' : 'Chờ cẩu, chưa cộng tải.'}>
          <rect x=".5" y=".5" width="25" height="18" rx="2" fill="#fbbf24" fillOpacity=".45" stroke="currentColor" strokeDasharray="3 2"/></Key>
        <Key label="Hàng bị đè bởi lô dỡ sau."><Sample><Blocked/></Sample></Key>
        <Key label="Đường nước hiện tại."><path d="M0 10H27" stroke="#1f6f8b" strokeWidth="2.5"/></Key>
      </ul>
      <p><MathText>Mỗi ô ghi khối lượng (t). Hai dòng cuối là tổng tải từng chồng; container 40 ft chia đôi cho hai nửa bay.</MathText> <b className="text-red-600 dark:text-red-400">Số đỏ</b> là vượt {limits.deck} t (boong) hoặc {limits.hold} t (hầm).</p>
    </aside>}
  </div>;
}
