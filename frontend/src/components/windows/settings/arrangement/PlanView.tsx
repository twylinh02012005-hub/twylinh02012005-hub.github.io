import { useId } from 'react';
import type { CargoBox } from '../../../../services/arrangementCargo';
import { BAY_CENTERS, FEEDER_BEAM } from '../../../../services/containerShip';
import { rowsForBay } from '../../../../services/stowage';
import { formatFixed } from '../../../../utils/math';
import { DECK_HOUSES, INK } from '../../../../services/shipDrawing';
import { HULL_LINE } from '../drawing/hullLine';
import { DeckGear } from '../drawing/ShipParts';
import { EMPTY, outline, PLAN_Y, ROW_H, rowY, S, SCALE, span, VIEW_W, W, X } from './layout';
import { BayLabel, CargoRect, DimensionArrow, HeightLine } from './marks';

/** Khối thượng tầng nhìn từ trên, đối xứng qua tim tàu. */
function DeckHouse({ z: [z0, z1], half, fill }: { z: [number, number]; half: number; fill: string }) {
  return <rect x={X(z0)} y={W(-half)} width={(z1 - z0) * S} height={2 * half * S} fill={fill} stroke={INK} strokeWidth=".9" />;
}

/** Hình nhìn bằng từ trên xuống. `aboard`: câu đếm hàng, đọc kèm tên hình. `working`: các bay cẩu đang làm. */
export function PlanView({ cargo, working, aboard }: { cargo: CargoBox[]; working: number[]; aboard: string }) {
  const hull = outline();
  const arrow = `${useId().replace(/:/g, '')}-arrow`;
  return (
    <svg viewBox={'0 0 ' + VIEW_W + ' 186'} className="block w-full" role="img" aria-label={`Bản bố trí chung nhìn bằng, trên tàu có ${aboard}`}>
      <defs><DimensionArrow id={arrow} /></defs>
      <path d={hull.plan} className="fill-[#dfe7f0] dark:fill-slate-700" />
      <path d={hull.bulwark} fill="none" className="stroke-[#0b2239] dark:stroke-slate-300" strokeWidth="1" strokeOpacity=".7" />
      <DeckGear scale={SCALE} />
      {BAY_CENTERS.map((z, bay) => {
        const [first, last] = rowsForBay(bay, 'deck');
        // Nắp hầm nằm trọn trong đường mạn.
        const top = Math.max(rowY(first) - 1.5, W(-FEEDER_BEAM / 2));
        const bottom = Math.min(rowY(last) + ROW_H + 1.5, W(FEEDER_BEAM / 2));
        return <g key={z}>
          {/* Nắp hầm dưới các chồng hàng */}
          <rect x={X(z - 6.5)} y={top} width={13 * S} height={bottom - top} className="fill-[#bccad8] stroke-[#0b2239] dark:fill-slate-600 dark:stroke-slate-300" strokeWidth=".9" />
          {Array.from({ length: last - first + 1 }, (_, i) => first + i).map((row) =>
            <rect key={row} {...span({ bay })} y={rowY(row)} height={ROW_H} {...EMPTY} />)}
          <BayLabel z={z} bay={bay} y={24} working={working.includes(bay)} />
        </g>;
      })}
      {cargo.map((box) => <CargoRect key={box.key} box={box} y={rowY(box.line)} height={ROW_H} opacity={box.zone === 'deck' ? 1 : 0.5} />)}
      {DECK_HOUSES.map((house) => <DeckHouse key={house.fill} {...house} />)}
      {/* Vẽ lại đường mạn sau cùng: nắp hầm và lầu lái rộng bằng tàu nên che mất nét vỏ */}
      <path d={hull.plan} {...HULL_LINE} />
      <line x1={X(-78)} x2={X(75)} y1={PLAN_Y} y2={PLAN_Y} className="stroke-slate-500 dark:stroke-slate-400" strokeOpacity=".7" strokeDasharray="10 4 2 4" />
      <text x="82" y={PLAN_Y + 4} textAnchor="end" fontSize="12" fontWeight="600" className="fill-slate-600 dark:fill-slate-300">LÁI</text>
      <text x={X(76)} y={PLAN_Y + 4} fontSize="12" fontWeight="600" className="fill-slate-600 dark:fill-slate-300">MŨI</text>
      <text x="6" y={W(-11)} fontSize="11" className="fill-red-600 dark:fill-red-400">Mạn trái</text>
      <text x="6" y={W(12)} fontSize="11" className="fill-emerald-700 dark:fill-emerald-400">Mạn phải</text>
      <HeightLine y={[W(-FEEDER_BEAM / 2), W(FEEDER_BEAM / 2)]} arrow={arrow}>{`$B$ ${formatFixed(FEEDER_BEAM, 0)} m`}</HeightLine>
    </svg>
  );
}
