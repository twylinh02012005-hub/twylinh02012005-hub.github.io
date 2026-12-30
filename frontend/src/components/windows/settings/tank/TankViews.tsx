import { useId } from 'react';
import { cargoZ, CONT_40, containerCenterHeight, planColor, type CargoContainer, type CargoZone } from '../../../../services/stowage';
import type { TankSpec } from '../../../../services/tanks';
import { BULKHEADS } from '../../../../services/shipDrawing';
import { HULL_LINE } from '../drawing/hullLine';
import { AftRail, Block, HullTrim, StationScale, SternGear, Superstructure } from '../drawing/ShipParts';
import { ap, HULL_CLASS, outline, PLAN_CENTER, PLAN_H, PROFILE_H, px, py, SCALE, SX, SY, VIEW_W } from './layout';
import { TankShape } from './TankShape';

/** Bốn miệng hầm, mỗi miệng dài 26,4 m; thành miệng cao 1,1 m, mặt nắp cao 1,65 m trên boong như mô hình 3D. */
const HATCHES = [-32.3, -5.5, 21.3, 48.1];
const COAMING = { half: 13.2, top: 1.1, cover: 1.65 };

interface ViewProps {
  /** Két vẽ sau nằm trên. */
  tanks: TankSpec[];
  fills: Map<string, number>;
  selected: string;
  onSelect: (id: string) => void;
}

/** Container ngoài cùng phía mạn phải của một vùng; hàng trong hầm vẽ mờ. */
function Boxes({ cargo, zone, colorBy }: { cargo: CargoContainer[]; zone: CargoZone; colorBy: 'port' | 'weight' }) {
  return cargo.filter((c) => c.zone === zone).map((c) => {
    const length = c.feet === 20 ? 6.06 : 12.19;
    return <rect key={c.id} x={px(cargoZ(c) - length / 2)} y={py(containerCenterHeight(c, outline().deckAt) + CONT_40.h / 2)} width={length * SX} height={CONT_40.h * SY}
      fill={planColor(c, colorBy)} fillOpacity={zone === 'hold' ? 0.42 : 1} stroke="#fff" strokeWidth=".8" />;
  });
}

/** Hình chiếu đứng: két, hầm, nắp hầm và container. */
export function TankProfile({ tanks, fills, selected, onSelect, cargo, colorBy }: ViewProps & { cargo: CargoContainer[]; colorBy: 'port' | 'weight' }) {
  const hull = outline();
  const clip = useId().replace(/:/g, '');
  return (
    <svg viewBox={`0 0 ${VIEW_W} ${PROFILE_H}`} className="block w-full" aria-label="Hình chiếu đứng các két">
      <defs><clipPath id={clip}><path d={hull.profile} /></clipPath></defs>
      <SternGear scale={SCALE} />
      <Superstructure scale={SCALE} />
      <AftRail scale={SCALE} />
      <path d={hull.profile} className={HULL_CLASS} strokeWidth="2.4" strokeLinejoin="round" />
      {/* Vẽ trước két để con trạch không gạch ngang tên két */}
      <g className="text-[#0b2239] dark:text-slate-300"><HullTrim scale={SCALE} strake={hull.strake} line="currentColor" withAnchor={false} /></g>
      {/* Thành miệng hầm và nắp hầm: tầng hàng trên cùng trong hầm nằm lọt trong thành này */}
      {HATCHES.map((z) => <Block key={z} scale={SCALE} z={[z - COAMING.half, z + COAMING.half]} y={[hull.deckAt(z), hull.deckAt(z) + COAMING.top]} fill="#cbd6e1" line={false} />)}
      <Boxes cargo={cargo} zone="hold" colorBy={colorBy} />
      {HATCHES.map((z) => <Block key={z} scale={SCALE} z={[z - COAMING.half, z + COAMING.half]} y={[hull.deckAt(z) + COAMING.top, hull.deckAt(z) + COAMING.cover]} fill="#335e78" line={false} />)}
      <Boxes cargo={cargo} zone="deck" colorBy={colorBy} />
      {BULKHEADS.map((z) => <line key={z} x1={px(z)} x2={px(z)} y1={py(0)} y2={py(hull.deckAt(z))} className="stroke-[#0b2239] dark:stroke-slate-300" strokeWidth="1.3" />)}
      <text textAnchor="middle" fontSize="8" fontWeight="600" className="fill-slate-600 dark:fill-slate-200">
        <tspan x={ap(21.4)} y={py(11.4)}>BUỒNG</tspan><tspan x={ap(21.4)} y={py(10.2)}>MÁY</tspan>
      </text>
      {tanks.map((tank) => <TankShape key={tank.id} tank={tank} view="profile" clip={clip} fill={fills.get(tank.id)} active={tank.id === selected} onSelect={onSelect} />)}
      <path d={hull.profile} {...HULL_LINE} />
      <StationScale scale={SCALE} y={244} />
    </svg>
  );
}

/** Mặt bằng các két. */
export function TankPlan({ tanks, fills, selected, onSelect }: ViewProps) {
  const hull = outline();
  const clip = useId().replace(/:/g, '');
  return (
    <svg viewBox={`0 0 ${VIEW_W} ${PLAN_H}`} className="block w-full" aria-label="Mặt bằng các két">
      <defs><clipPath id={clip}><path d={hull.plan} /></clipPath></defs>
      <path d={hull.plan} className={HULL_CLASS} strokeWidth="2.4" strokeLinejoin="round" />
      {tanks.map((tank) => <TankShape key={tank.id} tank={tank} view="plan" clip={clip} fill={fills.get(tank.id)} active={tank.id === selected} onSelect={onSelect} />)}
      <line x1={px(-75)} x2={px(75)} y1={PLAN_CENTER} y2={PLAN_CENTER} stroke="#475569" strokeOpacity=".55" strokeDasharray="7 4" pointerEvents="none" />
      <path d={hull.plan} {...HULL_LINE} />
    </svg>
  );
}
