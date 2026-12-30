import { useMemo } from 'react';
import { useCalmDossier, useCalmStowage } from '../../../../hooks/useCalmStowage';
import { planCargo, sideCargo } from '../../../../services/arrangementCargo';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LOA, FEEDER_LPP } from '../../../../services/containerShip';
import { workingBays } from '../../../../services/shipProfile';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { CargoLegend } from './CargoLegend';
import { PlanView } from './PlanView';
import { SideView } from './SideView';

const FACTS = [['LOA', FEEDER_LOA, 0], ['Lpp', FEEDER_LPP, 0], ['$B$', FEEDER_BEAM, 0], ['$D$', FEEDER_DEPTH, 0], ['Mớn thiết kế', FEEDER_DESIGN_DRAFT, 2]] as const;

function MainFacts() {
  return (
    <dl className="grid grid-cols-3 gap-2 sm:grid-cols-5 text-center">
      {FACTS.map(([name, value, digits]) => (
        <div key={name} className="rounded-lg bg-slate-500/10 px-2 py-1.5">
          <dt className="text-[12px] text-slate-600 dark:text-slate-300"><MathText>{name}</MathText></dt>
          <dd className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100"><Num value={value} digits={digits} unit="m" fixed /></dd>
        </div>
      ))}
    </dl>
  );
}

/** Hai hình chiếu của tàu cùng hàng đang có trên tàu. */
export function HullDrawing() {
  const ops = useCalmDossier().ops;
  const { containers, lift, colorBy } = useCalmStowage();
  const waiting = lift?.kind === 'load' ? lift.queue : undefined;
  const side = useMemo(() => sideCargo(containers, waiting ?? [], colorBy), [containers, waiting, colorBy]);
  const plan = useMemo(() => planCargo(containers, waiting ?? [], colorBy), [containers, waiting, colorBy]);
  const working = workingBays({ containers, lift });
  const short = containers.filter((c) => c.feet === 20).length;
  const aboard = `${short} × 20′, ${containers.length - short} × 40′`;
  // Cùng số với thẻ Mớn nước; chưa có trạng thái tải thì vẽ ở mớn thiết kế.
  const drafts: [number, number] = ops ? [ops.draftStern, ops.draftBow] : [FEEDER_DESIGN_DRAFT, FEEDER_DESIGN_DRAFT];
  const heading = 'mb-1 text-[13px] font-semibold text-slate-700 dark:text-slate-200';

  return (
    <div className="space-y-4">
      <MainFacts />
      <CargoLegend containers={containers} aboard={aboard} colorBy={colorBy} waiting={waiting?.length ?? 0} leaving={lift?.kind === 'discharge' ? lift.queue.length : 0} />
      <div className="overflow-x-auto">
        <div className="mx-auto min-w-[720px] max-w-[1500px] space-y-4">
          <section>
            <h3 className={heading}>Nhìn bên, mũi phía phải</h3>
            <SideView cargo={side} drafts={drafts} working={working} aboard={aboard} />
          </section>
          <section>
            <h3 className={heading}>Nhìn bằng, từ trên xuống</h3>
            <PlanView cargo={plan} working={working} aboard={aboard} />
          </section>
        </div>
      </div>
      <p className="text-[12px] text-slate-600 dark:text-slate-300">
        Hình vẽ đúng tỷ lệ theo mô hình 3D. Mũi thẳng đứng, không quả lê; phần tính thủy tĩnh vẫn dùng dáng vỏ gốc. Container là hàng đang có trên tàu, đổi theo từng lượt xếp và dỡ; ô nét đứt xám là chỗ trống trên boong. Nhìn bên: tầng càng đầy màu càng đậm. Nhìn bằng: thấy container trên cùng của mỗi chồng, màu nhạt là hàng trong hầm. Số phía trên là số bay 40 ft, màu cam là bay cẩu đang làm.
      </p>
    </div>
  );
}
