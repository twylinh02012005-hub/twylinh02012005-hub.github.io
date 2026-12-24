import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useUi } from '../../../features/ui/uiSlice';
import { useId, useMemo } from 'react';
import { fairBow, sheerLine } from './fairBow';
import { TankTableWindow } from './TankTableWindow';
import {
  BAY_CENTERS,
  BAY_TIER_CAPS,
  buildDisplayHull,
  FEEDER_BEAM,
  FEEDER_DEPTH,
  FEEDER_DESIGN_DRAFT,
  FEEDER_LOA,
  FEEDER_LPP,
  HULL_PAINT,
} from '../../../services/containerShip';
import { bayCode } from '../../../services/autoStow';
import { HULL_SECTION_POINTS, HULL_STATIONS } from '../../../services/hull';
import { CONT_40, ROW_PITCH, rowCenterX, rowsForBay, TIER_PITCH } from '../../../services/stowage';
import { formatFixed } from '../../../utils/math';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';
import { SvgMath } from '../../math/SvgMath';

const STATIONS = HULL_STATIONS;
const LOOP = HULL_SECTION_POINTS * 2 - 1;
const KEEL_INDEX = HULL_SECTION_POINTS - 1;
const DECK_INDEX = LOOP - 1;

/** Màu container minh họa sức chứa, không phải hàng đang có trên tàu. */
const BOX_COLORS = ['#2f6da3', '#c97e2c', '#3e7d4f', '#b5443a', '#7a8794'];

// Bản vẽ đúng tỷ lệ: cùng số px mỗi mét cho chiều dài, chiều cao và chiều rộng.
const S = 5.6;
const VIEW_W = 1010;
const X = (z: number) => 84 + (z + 75) * S;
const BASE_Y = 268;
const H = (height: number) => BASE_Y - height * S;
const PLAN_Y = 104;
const W = (y: number) => PLAN_Y + y * S;   // mạn trái ở trên, mạn phải ở dưới
const HATCH_TOP = 1.65;
const INK = '#10293a';

interface HullProfile {
  deck: Array<{ z: number; y: number; half: number }>;
  keel: Array<{ z: number; y: number }>;
  deckYAt: (z: number) => number;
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
  // Mớn giữa tàu, cùng số với thẻ Mớn nước; chưa có trạng thái tải thì vẽ ở mớn thiết kế.
  const draft = ops ? (ops.draftStern + ops.draftBow) / 2 : FEEDER_DESIGN_DRAFT;

  const profile = useMemo<HullProfile>(() => {
    const hull = buildDisplayHull();
    const position = hull.geometry.getAttribute('position');
    const deck: HullProfile['deck'] = [];
    const keel: HullProfile['keel'] = [];
    for (let i = 0; i < STATIONS; i += 1) {
      const deckVertex = i * LOOP + DECK_INDEX;
      const keelVertex = i * LOOP + KEEL_INDEX;
      deck.push({
        z: position.getZ(deckVertex),
        y: position.getY(deckVertex),
        half: Math.abs(position.getX(deckVertex)),
      });
      keel.push({
        z: position.getZ(keelVertex),
        y: position.getY(keelVertex),
      });
    }
    const deckYAt = hull.deckYAt;
    hull.geometry.dispose();
    return { deck, keel, deckYAt };
  }, []);

  const outline = useMemo(() => {
    const path = (points: Array<[number, number]>) => points.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ');
    const { deck, keel } = profile;
    return {
      side: path([...sheerLine(deck).map((p): [number, number] => [X(p.z), H(p.y)]), ...fairBow(keel, deck[deck.length - 1]).reverse().map((p): [number, number] => [X(p.z), H(p.y)])]),
      deckLine: path(deck.map((p) => [X(p.z), H(p.y)])),
      plan: path([...deck.map((p): [number, number] => [X(p.z), W(-p.half)]), ...[...deck].reverse().map((p): [number, number] => [X(p.z), W(p.half)])]),
    };
  }, [profile]);

  const clip = useId().replace(/:/g, '');
  const sternDeck = profile.deckYAt(-60);
  const label = 'fill-slate-600 dark:fill-slate-300';
  const ink = 'text-slate-600 dark:text-slate-300';
  const summerY = H(FEEDER_DESIGN_DRAFT);
  const draftY = H(draft);
  // Hai mớn gần nhau thì đẩy nhãn mớn hiện tại ra để chữ không chồng.
  const draftLabelY = draftY >= summerY ? Math.max(draftY, summerY + 13) : Math.min(draftY, summerY - 13);

  /** Khối hình chữ nhật ở hình chiếu đứng, cao độ tính từ boong lái. */
  const house = (z0: number, z1: number, h0: number, h1: number, fill: string) =>
    <rect x={X(z0)} y={H(sternDeck + h1)} width={(z1 - z0) * S} height={(h1 - h0) * S} fill={fill} stroke={INK} strokeWidth=".9" />;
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

      <div className="overflow-x-auto">
        <div className="mx-auto min-w-[640px] max-w-[1080px] space-y-4">
          <section>
            <h3 className={heading}>Nhìn bên, mũi phía phải</h3>
            <svg viewBox={'0 0 ' + VIEW_W + ' 284'} className="block w-full" role="img" aria-label="Bản bố trí chung nhìn bên">
              <defs>
                <clipPath id={clip + '-side'}><polygon points={outline.side} /></clipPath>
                {arrow}
              </defs>
              {/* Mặt nước ở mớn hiện tại, vẽ sau thân tàu */}
              <rect x="0" y={draftY} width="958" height={284 - draftY} fill="#38a3c7" fillOpacity=".16" />

              {/* Thượng tầng và ống khói */}
              {house(-67, -63, 0, 14.6, '#33475e')}
              {house(-67.1, -62.9, 13, 14.1, '#e8e6df')}
              <line x1={X(-57)} x2={X(-57)} y1={H(sternDeck + 17.5)} y2={H(sternDeck + 12.3)} stroke="#64748b" strokeWidth="1.6" />
              <line x1={X(-58.4)} x2={X(-55.6)} y1={H(sternDeck + 16)} y2={H(sternDeck + 16)} stroke="#64748b" strokeWidth="1.4" />
              {house(-56, -48, 0, 2.8, '#dfe5ea')}
              {house(-65.5, -54.5, 0, 9, '#f8fafc')}
              {house(-61.5, -54.5, 9, 12.3, '#f8fafc')}
              {house(-59.5, -54.3, 10.4, 11.9, '#16222e')}
              {[2.4, 5.1, 7.8].map((h) => Array.from({ length: 6 }, (_, i) =>
                <rect key={h + '-' + i} x={X(-64.5 + i * 1.65)} y={H(sternDeck + h + 0.4)} width="5" height="4.5" fill="#475569" />))}

              {/* Nắp hầm và các chồng container theo sức chứa boong */}
              {BAY_CENTERS.map((z, bay) => {
                const hatch = profile.deckYAt(z) + HATCH_TOP;
                const top = hatch + BAY_TIER_CAPS[bay] * TIER_PITCH;
                return <g key={z}>
                  <rect x={X(z - 6.5)} y={H(hatch)} width={13 * S} height={HATCH_TOP * S} fill="#4c5a55" />
                  <rect x={X(z - 6.5)} y={H(hatch)} width={13 * S} height="3" fill="#335e78" />
                  {Array.from({ length: BAY_TIER_CAPS[bay] }, (_, tier) =>
                    <rect key={tier} x={X(z - CONT_40.l / 2)} y={H(hatch + tier * TIER_PITCH + CONT_40.h)} width={CONT_40.l * S} height={CONT_40.h * S}
                      rx="1" fill={BOX_COLORS[(bay * 3 + tier * 2) % BOX_COLORS.length]} stroke="#fff" strokeOpacity=".75" strokeWidth=".9" />)}
                  <text x={X(z)} y={H(top) - 6} textAnchor="middle" fontSize="12" fontWeight="600" className={label}>{bayCode(bay)}</text>
                </g>;
              })}

              {/* Thân tàu sơn ba dải như mô hình 3D */}
              <g clipPath={'url(#' + clip + '-side)'}>
                <rect x="0" y="0" width={VIEW_W} height="284" fill={HULL_PAINT.topside} />
                <rect x="0" y={H(FEEDER_DESIGN_DRAFT + 0.35)} width={VIEW_W} height="284" fill={HULL_PAINT.boottop} />
                <rect x="0" y={H(FEEDER_DESIGN_DRAFT - 0.3)} width={VIEW_W} height="284" fill={HULL_PAINT.bottom} />
                {/* Vách ngăn giữa các hầm và đáy hầm */}
                {[-45.7, -18.9, 7.9, 34.7, 61.5].map((z) => <line key={z} x1={X(z)} x2={X(z)} y1={H(2)} y2={H(15)} stroke="#fff" strokeOpacity=".5" strokeDasharray="5 4" />)}
                <line x1={X(-45.7)} x2={X(61.5)} y1={H(2)} y2={H(2)} stroke="#fff" strokeOpacity=".5" strokeDasharray="5 4" />
                {[4, 3, 2, 1].map((hold, i) => <text key={hold} x={X(-32.3 + i * 26.8)} y={H(11.2)} textAnchor="middle" fontSize="12" fontWeight="600" fill="#fff" fillOpacity=".9">Hầm {hold}</text>)}
                <rect x="0" y={draftY} width={VIEW_W} height="284" fill="#38a3c7" fillOpacity=".2" />
              </g>
              <polygon points={outline.side} fill="none" className="stroke-[#10293a] dark:stroke-slate-300" strokeWidth="1.6" strokeLinejoin="round" />

              {/* Mớn nước */}
              <line x1="6" x2="958" y1={summerY} y2={summerY} stroke="#f59e0b" strokeWidth="1.4" strokeDasharray="7 5" />
              <line x1="6" x2="958" y1={draftY} y2={draftY} stroke="#0891b2" strokeWidth="1.6" />
              <SvgMath x={6} y={summerY - 4} fontSize={11} bold className="text-amber-700 dark:text-amber-400">{`Thiết kế ${formatFixed(FEEDER_DESIGN_DRAFT, 2)} m`}</SvgMath>
              <SvgMath x={6} y={draftLabelY + (draftY >= summerY ? 12 : -4)} fontSize={11} bold className="text-cyan-700 dark:text-cyan-300">{`Giữa tàu ${formatFixed(draft, 2)} m`}</SvgMath>

              {widthLine(-75, 75, 12, 'LOA ' + formatFixed(FEEDER_LOA, 0) + ' m')}
              {widthLine(-70, 70, 34, 'Lpp ' + formatFixed(FEEDER_LPP, 0) + ' m')}
              {heightLine(H(FEEDER_DEPTH), H(0), '$D$ ' + formatFixed(FEEDER_DEPTH, 0) + ' m')}
            </svg>
          </section>

          <section>
            <h3 className={heading}>Nhìn bằng, từ trên xuống</h3>
            <svg viewBox={'0 0 ' + VIEW_W + ' 186'} className="block w-full" role="img" aria-label="Bản bố trí chung nhìn bằng">
              <defs>{arrow}</defs>
              <polygon points={outline.plan} className="fill-slate-200 stroke-[#10293a] dark:fill-slate-700 dark:stroke-slate-300" strokeWidth="1.8" strokeLinejoin="round" />
              {BAY_CENTERS.map((z, bay) => {
                const [first, last] = rowsForBay(bay, 'deck');
                return <g key={z}>
                  {Array.from({ length: last - first + 1 }, (_, i) => first + i).map((row) =>
                    <rect key={row} x={X(z - CONT_40.l / 2)} y={W(rowCenterX(row) - ROW_PITCH / 2) + 0.4} width={CONT_40.l * S} height={ROW_PITCH * S - 0.8}
                      rx="1" fill={BOX_COLORS[(bay * 3 + row * 2) % BOX_COLORS.length]} fillOpacity=".88" stroke="#fff" strokeOpacity=".7" strokeWidth=".8" />)}
                  <text x={X(z)} y="24" textAnchor="middle" fontSize="12" fontWeight="600" className={label}>{bayCode(bay)}</text>
                </g>;
              })}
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
        Hình vẽ đúng tỷ lệ theo mô hình 3D. Mũi thẳng đứng, không quả lê; phần tính thủy tĩnh vẫn dùng dáng vỏ gốc. Container thể hiện sức chứa tối đa trên boong, không phải hàng đang có trên tàu. Số phía trên là số bay 40 ft.
      </p>
    </div>
  );
}
