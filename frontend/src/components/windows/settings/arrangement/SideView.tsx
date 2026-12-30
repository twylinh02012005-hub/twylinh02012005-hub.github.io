import { useId } from 'react';
import type { CargoBox } from '../../../../services/arrangementCargo';
import { BAY_CENTERS, BAY_TIER_CAPS, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LOA, FEEDER_LPP, HULL_PAINT } from '../../../../services/containerShip';
import { CONT_40, HOLD_TANK_TOP_Y, TIER_PITCH } from '../../../../services/stowage';
import { formatFixed } from '../../../../utils/math';
import { SvgMath } from '../../../math/SvgMath';
import { BULKHEADS, INK } from '../../../../services/shipDrawing';
import { HULL_LINE } from '../drawing/hullLine';
import { AftRail, HullTrim, StationScale, SternGear, Superstructure } from '../drawing/ShipParts';
import { EMPTY, H, HATCH_TOP, outline, S, SCALE, span, VIEW_W, WATER_W, X } from './layout';
import { BayLabel, CargoRect, DimensionArrow, HeightLine, WidthLine } from './marks';

/** Giữa phần chừa cho nhãn mớn nước ở mép trái (px). */
const LABEL_X = 50;

/** Một tầng hàng của một bay; tầng càng đầy màu càng đậm. */
function SideBox({ box }: { box: CargoBox }) {
  const base = box.zone === 'deck' ? outline().deckAt(BAY_CENTERS[box.bay]) + HATCH_TOP : HOLD_TANK_TOP_Y;
  return <CargoRect box={box} y={H(base + box.line * TIER_PITCH + CONT_40.h)} height={CONT_40.h * S} opacity={0.4 + 0.6 * box.fill} />;
}

/** Hình nhìn bên từ mạn phải, đường nước nghiêng theo độ chúi. `aboard`: câu đếm hàng, đọc kèm tên hình. `working`: các bay cẩu đang làm. */
export function SideView({ cargo, drafts: [stern, bow], working, aboard }: { cargo: CargoBox[]; drafts: [stern: number, bow: number]; working: number[]; aboard: string }) {
  const hull = outline();
  const clip = useId().replace(/:/g, '');
  const arrow = `${clip}-arrow`;
  const shade = `${clip}-shade`;
  const summerY = H(FEEDER_DESIGN_DRAFT);
  /** Mặt nước (px) tại vị trí `x` trên bản vẽ, qua mớn lái ở AP và mớn mũi ở FP. */
  const waterY = (x: number) => H((stern + bow) / 2 + ((x - X(0)) / S / FEEDER_LPP) * (bow - stern));
  const surface = (to: number) => `M0 ${waterY(0).toFixed(1)}L${to} ${waterY(to).toFixed(1)}`;
  // Hai dòng mớn hiện tại nằm dưới mặt nước, hoặc phía trên khi tàu chìm quá mớn thiết kế, để chữ không chồng.
  const labelY = waterY(LABEL_X);
  const draftLabelY = labelY >= summerY ? Math.max(labelY + 13, summerY + 25) : Math.min(labelY - 18, summerY - 32);

  return (
    <svg viewBox={'0 0 ' + VIEW_W + ' 306'} className="block w-full" role="img" aria-label={`Bản bố trí chung nhìn bên, trên tàu có ${aboard}`}>
      <defs>
        <clipPath id={clip}><path d={hull.profile} /></clipPath>
        <DimensionArrow id={arrow} />
        <linearGradient id={shade} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#04121f" stopOpacity=".3" />
        </linearGradient>
      </defs>
      {/* Mặt nước ở mớn hiện tại, vẽ sau thân tàu */}
      <path d={`${surface(WATER_W)}V278H0Z`} fill="#38a3c7" fillOpacity=".16" />

      <SternGear scale={SCALE} />
      <Superstructure scale={SCALE} />
      <AftRail scale={SCALE} />

      {/* Nắp hầm và các ô container trên boong */}
      {BAY_CENTERS.map((z, bay) => {
        const hatch = hull.deckAt(z) + HATCH_TOP;
        const top = hatch + BAY_TIER_CAPS[bay] * TIER_PITCH;
        return <g key={z}>
          <rect x={X(z - 6.5)} y={H(hatch)} width={13 * S} height={HATCH_TOP * S} fill="#4c5a55" />
          <rect x={X(z - 6.5)} y={H(hatch)} width={13 * S} height="3" fill="#335e78" />
          {Array.from({ length: BAY_TIER_CAPS[bay] }, (_, tier) =>
            <rect key={tier} {...span({ bay })} y={H(hatch + tier * TIER_PITCH + CONT_40.h)} height={CONT_40.h * S} {...EMPTY} />)}
          <BayLabel z={z} bay={bay} y={H(top) - 6} working={working.includes(bay)} />
        </g>;
      })}
      {cargo.filter((box) => box.zone === 'deck').map((box) => <SideBox key={box.key} box={box} />)}

      {/* Thân tàu sơn ba dải như mô hình 3D */}
      <g clipPath={'url(#' + clip + ')'}>
        <rect x="0" y="0" width={VIEW_W} height="284" fill={HULL_PAINT.topside} />
        <rect x="0" y={H(FEEDER_DESIGN_DRAFT + 0.35)} width={VIEW_W} height="284" fill={HULL_PAINT.boottop} />
        <rect x="0" y={H(FEEDER_DESIGN_DRAFT - 0.3)} width={VIEW_W} height="284" fill={HULL_PAINT.bottom} />
        {/* Đổ bóng nhẹ cho thấy vỏ cong */}
        <rect x="0" y={H(18.5)} width={VIEW_W} height={18.5 * S} fill={`url(#${shade})`} />
        {/* Vách ngăn giữa các hầm và đáy hầm */}
        {BULKHEADS.map((z) => <line key={z} x1={X(z)} x2={X(z)} y1={H(2)} y2={H(15)} stroke="#fff" strokeOpacity=".5" strokeDasharray="5 4" />)}
        <line x1={X(-45.7)} x2={X(61.5)} y1={H(2)} y2={H(2)} stroke="#fff" strokeOpacity=".5" strokeDasharray="5 4" />
        <path d={`${surface(VIEW_W)}V284H0Z`} fill="#38a3c7" fillOpacity=".2" />
        {/* Hàng trong hầm, nhìn xuyên qua vỏ */}
        {cargo.filter((box) => box.zone === 'hold').map((box) => <SideBox key={box.key} box={box} />)}
        {[4, 3, 2, 1].map((hold, i) => <g key={hold}>
          <rect x={X(-32.3 + i * 26.8) - 25} y={H(11.2) - 13} width="50" height="18" rx="4" fill={INK} />
          <text x={X(-32.3 + i * 26.8)} y={H(11.2)} textAnchor="middle" fontSize="12" fontWeight="600" fill="#fff">Hầm {hold}</text>
        </g>)}
      </g>
      <HullTrim scale={SCALE} strake={hull.strake} line="#fff" />
      <path d={hull.profile} {...HULL_LINE} />
      <StationScale scale={SCALE} y={282} />

      {/* Mớn nước */}
      <line x1="6" x2={WATER_W} y1={summerY} y2={summerY} stroke="#f59e0b" strokeWidth="1.4" strokeDasharray="7 5" />
      <path d={surface(WATER_W)} fill="none" stroke="#0891b2" strokeWidth="1.6" />
      <SvgMath x={0} y={summerY - 4} fontSize={11.5} bold className="text-amber-700 dark:text-amber-400">{`Thiết kế ${formatFixed(FEEDER_DESIGN_DRAFT, 2)} m`}</SvgMath>
      {[`Mớn lái ${formatFixed(stern, 2)} m`, `Mớn mũi ${formatFixed(bow, 2)} m`].map((text, i) =>
        <SvgMath key={text} x={0} y={draftLabelY + i * 14} fontSize={11.5} bold className="text-cyan-700 dark:text-cyan-300">{text}</SvgMath>)}

      <WidthLine z={[-75, 75]} y={12} arrow={arrow}>{`LOA ${formatFixed(FEEDER_LOA, 0)} m`}</WidthLine>
      <WidthLine z={[-70, 70]} y={34} arrow={arrow}>{`Lpp ${formatFixed(FEEDER_LPP, 0)} m`}</WidthLine>
      <HeightLine y={[H(FEEDER_DEPTH), H(0)]} arrow={arrow}>{`$D$ ${formatFixed(FEEDER_DEPTH, 0)} m`}</HeightLine>
    </svg>
  );
}
