import { useCalmDossier, useCalmStowage } from '../../../hooks/useCalmStowage';
import { useUi } from '../../../hooks/useUi';
import { useId, useMemo } from 'react';
import { planCargo, sideCargo, type CargoBox } from '../../../services/arrangementCargo';
import { BULKHEADS, HULL_LINE, hullPaths, INK, SternGear, Superstructure, type Scale } from './shipDrawing';
import { TankTableWindow } from './TankTableWindow';
import {
  BAY_CENTERS,
  BAY_TIER_CAPS,
  FEEDER_BEAM,
  FEEDER_DEPTH,
  FEEDER_DESIGN_DRAFT,
  FEEDER_LOA,
  FEEDER_LPP,
  HULL_PAINT,
} from '../../../services/containerShip';
import { bayCode } from '../../../services/autoStow';
import { cargoZ, CONT_40, containerColor, HOLD_TANK_TOP_Y, PORTS, ROW_PITCH, rowCenterX, rowsForBay, TIER_PITCH } from '../../../services/stowage';
import { workingBays } from '../../../services/shipProfile';
import { formatFixed } from '../../../utils/math';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';
import { SvgMath } from '../../math/SvgMath';

// Bản vẽ đúng tỷ lệ: cùng số px mỗi mét cho chiều dài, chiều cao và chiều rộng.
const S = 5.6;
const VIEW_W = 1010;
const X = (z: number) => 84 + (z + 75) * S;
const BASE_Y = 268;
const H = (height: number) => BASE_Y - height * S;
const PLAN_Y = 104;
const W = (y: number) => PLAN_Y + y * S;   // mạn trái ở trên, mạn phải ở dưới
const HATCH_TOP = 1.65;
const rowY = (row: number) => W(rowCenterX(row) - ROW_PITCH / 2) + 0.4;
const ROW_H = ROW_PITCH * S - 0.8;
const SCALE: Scale = { x: X, h: H, w: W };
let outlines: ReturnType<typeof hullPaths> | undefined;

/** Vị trí ngang và chiều dài của ô hàng: cả bay 40 ft hoặc một nửa bay 20 ft. */
const span = ({ bay, half }: Pick<CargoBox, 'bay' | 'half'>) => {
  const length = half ? CONT_40.l / 2 - 0.1 : CONT_40.l;
  return { x: X(cargoZ({ bay, half, feet: half ? 20 : 40 }) - length / 2), width: length * S };
};
/** Ô chưa có hàng: nét đứt mờ cho biết sức chứa. */
const EMPTY = { fill: 'none', className: 'stroke-slate-400', strokeOpacity: 0.6, strokeWidth: 0.8, strokeDasharray: '3 3', rx: 1 } as const;

/** Một ô hàng. Nền đặc phía dưới giữ đúng màu cảng khi ô nằm trên màu sơn thân tàu. */
function CargoRect({ box, y, height, opacity }: { box: CargoBox; y: number; height: number; opacity: number }) {
  const place = { ...span(box), y, height, rx: 1 };
  if (!box.color) return <rect {...place} fill="#fbbf24" fillOpacity=".06" stroke="#d97706" strokeWidth=".9" strokeDasharray="3 2" />;
  return <g data-cargo={box.zone}>
    <rect {...place} className="fill-white dark:fill-slate-900" />
    <rect {...place} fill={box.color} fillOpacity={opacity} stroke="#fff" strokeOpacity=".8" strokeWidth=".9" />
  </g>;
}

export function GeneralArrangementWindow() {
  const [tanks, setTanks] = useUi('arrangementTanks');
  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-lg bg-slate-500/10 p-1">
        {['Mặt bên và mặt bằng', 'Bản vẽ bố trí két'].map((label, index) => (
          <button
            key={label}
            aria-pressed={tanks === (index === 1)}
            onClick={() => setTanks(index === 1)}
            className="flex-1 rounded-md px-2 py-2 text-xs font-semibold hover:bg-cyan-500/10 aria-pressed:bg-cyan-700 aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>
      {tanks ? <TankTableWindow /> : <HullDrawing />}
    </div>
  );
}

function HullDrawing() {
  const ops = useCalmDossier().ops;
  const { containers, lift, colorBy } = useCalmStowage();
  const waiting = lift?.kind === 'load' ? lift.queue : undefined;
  const side = useMemo(() => sideCargo(containers, waiting ?? [], colorBy), [containers, waiting, colorBy]);
  const plan = useMemo(() => planCargo(containers, waiting ?? [], colorBy), [containers, waiting, colorBy]);
  const working = workingBays({ containers, lift });
  const short = containers.filter((c) => c.feet === 20).length;
  const aboard = `${short} × 20′, ${containers.length - short} × 40′`;
  // Mớn giữa tàu, cùng số với thẻ Mớn nước; chưa có trạng thái tải thì vẽ ở mớn thiết kế.
  const draft = ops ? (ops.draftStern + ops.draftBow) / 2 : FEEDER_DESIGN_DRAFT;

  const outline = (outlines ??= hullPaths(SCALE));
  const clip = useId().replace(/:/g, '');
  const label = 'fill-slate-600 dark:fill-slate-300';
  const ink = 'text-slate-600 dark:text-slate-300';
  const summerY = H(FEEDER_DESIGN_DRAFT);
  const draftY = H(draft);
  // Hai mớn gần nhau thì đẩy nhãn mớn hiện tại ra để chữ không chồng.
  const draftLabelY = draftY >= summerY ? Math.max(draftY, summerY + 13) : Math.min(draftY, summerY - 13);

  const block = (z0: number, z1: number, half: number, fill: string) =>
    <rect x={X(z0)} y={W(-half)} width={(z1 - z0) * S} height={2 * half * S} fill={fill} stroke={INK} strokeWidth=".9" />;
  /** Đường kích thước nằm ngang có mũi tên hai đầu. */
  const widthLine = (z0: number, z1: number, y: number, text: string) => <g>
    <line x1={X(z0) + 1} x2={X(z1) - 1} y1={y} y2={y} className="stroke-slate-400" strokeWidth="1" markerStart={`url(#${clip}-arrow)`} markerEnd={`url(#${clip}-arrow)`} />
    {[z0, z1].map((z) => <line key={z} x1={X(z)} x2={X(z)} y1={y - 6} y2={y + 6} className="stroke-slate-400" />)}
    <SvgMath x={X((z0 + z1) / 2)} y={y + 4} anchor="middle" fontSize={12} bold className={ink} labelClass="bg-white px-1.5 dark:bg-slate-900">{text}</SvgMath>
  </g>;
  /** Đường kích thước thẳng đứng ở mép phải bản vẽ. */
  const heightLine = (y0: number, y1: number, text: string) => <g>
    <line x1="974" x2="974" y1={y0 + 1} y2={y1 - 1} className="stroke-slate-400" markerStart={`url(#${clip}-arrow)`} markerEnd={`url(#${clip}-arrow)`} />
    {[y0, y1].map((y) => <line key={y} x1="968" x2="980" y1={y} y2={y} className="stroke-slate-400" />)}
    <g transform={`rotate(-90 992 ${(y0 + y1) / 2})`}><SvgMath x={992} y={(y0 + y1) / 2 + 4} anchor="middle" fontSize={12} bold className={ink}>{text}</SvgMath></g>
  </g>;
  const arrow = <marker id={`${clip}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
    <path d="M0 1.5L9 5L0 8.5Z" className="fill-slate-400" />
  </marker>;
  /** Số bay; bay cẩu đang làm hiện màu cam. */
  const bayLabel = (z: number, bay: number, y: number) => <text x={X(z)} y={y} textAnchor="middle" fontSize="12" fontWeight="600"
    className={working.includes(bay) ? 'fill-orange-600 dark:fill-orange-400' : label}>{bayCode(bay)}</text>;
  const sideBox = (box: CargoBox) => {
    const base = box.zone === 'deck' ? outline.deckAt(BAY_CENTERS[box.bay]) + HATCH_TOP : HOLD_TANK_TOP_Y;
    return <CargoRect key={box.key} box={box} y={H(base + box.line * TIER_PITCH + CONT_40.h)} height={CONT_40.h * S} opacity={0.4 + 0.6 * box.fill} />;
  };
  const heading = 'mb-1 text-[13px] font-semibold text-slate-700 dark:text-slate-200';

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-5 gap-2 text-center">
        {([['LOA', FEEDER_LOA, 0], ['Lpp', FEEDER_LPP, 0], ['$B$', FEEDER_BEAM, 0], ['$D$', FEEDER_DEPTH, 0], ['Mớn thiết kế', FEEDER_DESIGN_DRAFT, 2]] as const).map(([name, value, digits]) => (
          <div key={name} className="rounded-lg bg-slate-500/10 px-2 py-1.5">
            <dt className="text-[11px] text-slate-500 dark:text-slate-400"><MathText>{name}</MathText></dt>
            <dd className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100"><Num value={value} digits={digits} unit="m" fixed /></dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
        <span className="font-semibold">Trên tàu: {aboard}</span>
        {colorBy === 'port'
          ? PORTS.map(({ id, name, color }) => <span key={id} className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: color }} />{name}</span>)
          : [4, 17, 30].map((weight) => <span key={weight} className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: containerColor({ port: 'other', shade: 0, weight }, 'weight') }} />{weight} t</span>)}
        {!!waiting?.length && <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm border border-dashed border-amber-600" />Chờ xếp: {waiting.length}</span>}
        {lift?.kind === 'discharge' && <span>Chờ dỡ: {lift.queue.length}</span>}
      </div>

      <div className="overflow-x-auto">
        <div className="mx-auto min-w-[640px] max-w-[1080px] space-y-4">
          <section>
            <h3 className={heading}>Nhìn bên, mũi phía phải</h3>
            <svg viewBox={'0 0 ' + VIEW_W + ' 284'} className="block w-full" role="img" aria-label={`Bản bố trí chung nhìn bên, trên tàu có ${aboard}`}>
              <defs>
                <clipPath id={clip + '-side'}><path d={outline.profile} /></clipPath>
                {arrow}
              </defs>
              {/* Mặt nước ở mớn hiện tại, vẽ sau thân tàu */}
              <rect x="0" y={draftY} width="958" height={284 - draftY} fill="#38a3c7" fillOpacity=".16" />

              <SternGear scale={SCALE} />
              <Superstructure scale={SCALE} />

              {/* Nắp hầm và các ô container trên boong */}
              {BAY_CENTERS.map((z, bay) => {
                const hatch = outline.deckAt(z) + HATCH_TOP;
                const top = hatch + BAY_TIER_CAPS[bay] * TIER_PITCH;
                return <g key={z}>
                  <rect x={X(z - 6.5)} y={H(hatch)} width={13 * S} height={HATCH_TOP * S} fill="#4c5a55" />
                  <rect x={X(z - 6.5)} y={H(hatch)} width={13 * S} height="3" fill="#335e78" />
                  {Array.from({ length: BAY_TIER_CAPS[bay] }, (_, tier) =>
                    <rect key={tier} {...span({ bay })} y={H(hatch + tier * TIER_PITCH + CONT_40.h)} height={CONT_40.h * S} {...EMPTY} />)}
                  {bayLabel(z, bay, H(top) - 6)}
                </g>;
              })}
              {side.filter((box) => box.zone === 'deck').map(sideBox)}

              {/* Thân tàu sơn ba dải như mô hình 3D */}
              <g clipPath={'url(#' + clip + '-side)'}>
                <rect x="0" y="0" width={VIEW_W} height="284" fill={HULL_PAINT.topside} />
                <rect x="0" y={H(FEEDER_DESIGN_DRAFT + 0.35)} width={VIEW_W} height="284" fill={HULL_PAINT.boottop} />
                <rect x="0" y={H(FEEDER_DESIGN_DRAFT - 0.3)} width={VIEW_W} height="284" fill={HULL_PAINT.bottom} />
                {/* Vách ngăn giữa các hầm và đáy hầm */}
                {BULKHEADS.map((z) => <line key={z} x1={X(z)} x2={X(z)} y1={H(2)} y2={H(15)} stroke="#fff" strokeOpacity=".5" strokeDasharray="5 4" />)}
                <line x1={X(-45.7)} x2={X(61.5)} y1={H(2)} y2={H(2)} stroke="#fff" strokeOpacity=".5" strokeDasharray="5 4" />
                <rect x="0" y={draftY} width={VIEW_W} height="284" fill="#38a3c7" fillOpacity=".2" />
                {/* Hàng trong hầm, nhìn xuyên qua vỏ */}
                {side.filter((box) => box.zone === 'hold').map(sideBox)}
                {[4, 3, 2, 1].map((hold, i) => <text key={hold} x={X(-32.3 + i * 26.8)} y={H(11.2)} textAnchor="middle" fontSize="12" fontWeight="600"
                  fill="#fff" stroke={INK} strokeOpacity=".75" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke">Hầm {hold}</text>)}
              </g>
              <path d={outline.profile} {...HULL_LINE} />

              {/* Mớn nước */}
              <line x1="6" x2="958" y1={summerY} y2={summerY} stroke="#f59e0b" strokeWidth="1.4" strokeDasharray="7 5" />
              <line x1="6" x2="958" y1={draftY} y2={draftY} stroke="#0891b2" strokeWidth="1.6" />
              <SvgMath x={0} y={summerY - 4} fontSize={10} bold className="text-amber-700 dark:text-amber-400">{`Thiết kế ${formatFixed(FEEDER_DESIGN_DRAFT, 2)} m`}</SvgMath>
              <SvgMath x={0} y={draftLabelY + (draftY >= summerY ? 12 : -4)} fontSize={10} bold className="text-cyan-700 dark:text-cyan-300">{`Giữa tàu ${formatFixed(draft, 2)} m`}</SvgMath>

              {widthLine(-75, 75, 12, 'LOA ' + formatFixed(FEEDER_LOA, 0) + ' m')}
              {widthLine(-70, 70, 34, 'Lpp ' + formatFixed(FEEDER_LPP, 0) + ' m')}
              {heightLine(H(FEEDER_DEPTH), H(0), '$D$ ' + formatFixed(FEEDER_DEPTH, 0) + ' m')}
            </svg>
          </section>

          <section>
            <h3 className={heading}>Nhìn bằng, từ trên xuống</h3>
            <svg viewBox={'0 0 ' + VIEW_W + ' 186'} className="block w-full" role="img" aria-label={`Bản bố trí chung nhìn bằng, trên tàu có ${aboard}`}>
              <defs>{arrow}</defs>
              <path d={outline.plan} className="fill-[#dfe7f0] stroke-[#0b2239] dark:fill-slate-700 dark:stroke-slate-300" strokeWidth="2.2" strokeLinejoin="round" />
              {BAY_CENTERS.map((z, bay) => {
                const [first, last] = rowsForBay(bay, 'deck');
                return <g key={z}>
                  {Array.from({ length: last - first + 1 }, (_, i) => first + i).map((row) =>
                    <rect key={row} {...span({ bay })} y={rowY(row)} height={ROW_H} {...EMPTY} />)}
                  {bayLabel(z, bay, 24)}
                </g>;
              })}
              {plan.map((box) => <CargoRect key={box.key} box={box} y={rowY(box.line)} height={ROW_H} opacity={box.zone === 'deck' ? 1 : 0.5} />)}
              {block(-56, -48, 8, '#dfe5ea')}
              {block(-65.5, -54.5, 10, '#f8fafc')}
              {block(-61.5, -54.5, 12.25, '#ffffff')}
              {block(-55.6, -54.5, 12.25, '#16222e')}
              {block(-67, -63, 3, '#33475e')}
              <line x1={X(-78)} x2={X(81)} y1={PLAN_Y} y2={PLAN_Y} className="stroke-slate-500 dark:stroke-slate-400" strokeOpacity=".7" strokeDasharray="10 4 2 4" />
              <text x="60" y={PLAN_Y + 4} textAnchor="end" fontSize="12" fontWeight="600" className={label}>LÁI</text>
              <text x={X(68)} y={PLAN_Y - 6} textAnchor="middle" fontSize="12" fontWeight="600" className={label}>MŨI</text>
              <text x="6" y={W(-11)} fontSize="11" className="fill-red-600 dark:fill-red-400">Mạn trái</text>
              <text x="6" y={W(12)} fontSize="11" className="fill-emerald-700 dark:fill-emerald-400">Mạn phải</text>
              {heightLine(W(-FEEDER_BEAM / 2), W(FEEDER_BEAM / 2), '$B$ ' + formatFixed(FEEDER_BEAM, 0) + ' m')}
            </svg>
          </section>
        </div>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Hình vẽ đúng tỷ lệ theo mô hình 3D. Mũi thẳng đứng, không quả lê; phần tính thủy tĩnh vẫn dùng dáng vỏ gốc. Container là hàng đang có trên tàu, đổi theo từng lượt xếp và dỡ; ô nét đứt xám là chỗ trống trên boong. Nhìn bên: tầng càng đầy màu càng đậm. Nhìn bằng: thấy container trên cùng của mỗi chồng, màu nhạt là hàng trong hầm. Số phía trên là số bay 40 ft, màu cam là bay cẩu đang làm.
      </p>
    </div>
  );
}
