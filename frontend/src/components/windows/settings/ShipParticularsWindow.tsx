import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useMemo } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { selectShip } from '../../../features/ship/shipSlice';
import { isUnstable, LIGHTSHIP, UNSTABLE_LABEL } from '../../../services/loadingStability';
import { shipParticulars, type ShipParticularGroup } from '../../../services/shipParticulars';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

export function ShipParticularsWindow() {
  const { rows, ops } = useCalmDossier();
  const name = useAppSelector(selectShip).meta?.name ?? 'SV Feeder 1200';
  const groups = useMemo(() => shipParticulars(rows), [rows]);
  const current: ShipParticularGroup | null = ops && {
    title: 'Trạng thái tải hiện tại',
    items: [
      { label: 'Mớn lái', value: ops.draftStern, unit: 'm', digits: 2 },
      { label: 'Mớn giữa', value: (ops.draftStern + ops.draftBow) / 2, unit: 'm', digits: 2 },
      { label: 'Mớn mũi', value: ops.draftBow, unit: 'm', digits: 2 },
      { label: 'Lượng chiếm nước', value: ops.displacement, unit: 't' },
      { label: 'Trọng tải đang dùng', value: ops.displacement - LIGHTSHIP.weight, unit: 't' },
      { label: 'Container trên tàu', value: ops.cargoTeu, unit: 'TEU' },
      { label: 'GM đã hiệu chỉnh', value: ops.gm, unit: 'm', digits: 2 },
      { label: 'Góc nghiêng', value: isUnstable(ops.gm) ? UNSTABLE_LABEL : ops.heelDeg, unit: isUnstable(ops.gm) ? undefined : '°', digits: 1 },
    ],
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        <b className="text-slate-800 dark:text-slate-100">{name}</b> · tàu container mẫu. Đây là các số mà phần mềm đang dùng để dựng hình và tính toán.
      </p>
      {[...groups, ...(current ? [current] : [])].map((group) => (
        <section key={group.title} className="overflow-hidden rounded-lg border border-slate-200 dark:border-white/10">
          <h3 className="bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">{group.title}</h3>
          <dl className="text-xs text-slate-600 dark:text-slate-300">
            {group.items.map((item) => (
              <div key={item.label} className="flex items-baseline justify-between gap-3 px-2.5 py-1 odd:bg-slate-50 dark:odd:bg-white/[0.02]">
                <dt><MathText>{item.label.replace(/ ([BD])$/, ' $$$1$$')}</MathText></dt>
                <dd className="whitespace-nowrap font-medium tabular-nums text-slate-800 dark:text-slate-100">
                  {typeof item.value !== 'number'
                    ? <MathText>{item.value + (item.unit ? ' ' + item.unit : '')}</MathText>
                    // Đơn vị viết bằng tiếng Việt (bay, hàng, tầng) và TEU là số đếm, giữ chữ thường.
                    : /^(?:TEU|bay|hàng|tầng)$/.test(item.unit ?? '')
                      ? <><Num value={item.value} digits={item.digits ?? 0} fixed /> {item.unit}</>
                      : <Num value={item.value} digits={item.digits ?? 0} unit={item.unit} fixed />}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
