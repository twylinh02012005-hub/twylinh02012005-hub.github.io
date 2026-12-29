import { useAppDispatch } from '../../../../app/hooks';
import { dischargeContainer } from '../../../../features/stowage/stowageSlice';
import { positionCodeSpaced, rowCode, sideName, tierCode } from '../../../../services/autoStow';
import { feederDeckY } from '../../../../services/deckHeight';
import { containerPosition } from '../../../../services/loadingStability';
import { BAY_CENTERS, PORTS, type CargoContainer } from '../../../../services/stowage';
import { MathText } from '../../../math/MathText';
import { Num } from '../../../math/Num';
import { Button } from '../../../ui';

/** Container đang chọn: mã vị trí, trọng tâm, mômen và nút dỡ, di chuyển. */
export function SelectedCargo({ item, accessible, moving, onMove }: {
  item: CargoContainer;
  /** Không bị container nào đè lên. */
  accessible: boolean;
  moving: boolean;
  onMove: () => void;
}) {
  const dispatch = useAppDispatch();
  const position = containerPosition(item, feederDeckY);
  return (
    <section className="rounded-lg border border-cyan-500/40 bg-cyan-500/[0.04] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Container đang chọn</p>
          <p className="tabular-nums text-lg font-semibold tracking-wider text-slate-800 dark:text-slate-100">
            {positionCodeSpaced(item)}
          </p>
        </div>
        <div className="flex gap-1.5">
          <Button
            variant="outline"
            size="sm"
            disabled={!accessible}
            title={accessible ? undefined : 'Phải dỡ các container phía trên trước'}
            onClick={() => dispatch(dischargeContainer(item.id))}
          >
            Dỡ container
          </Button>
          <Button
            variant="outline"
            size="sm"
            active={moving}
            disabled={!accessible}
            onClick={() => onMove()}
          >
            Di chuyển tới…
          </Button>
        </div>
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] sm:grid-cols-3">
        <div><dt className="text-slate-500 dark:text-slate-400">Bay (BB)</dt><dd className="tabular-nums">{positionCodeSpaced(item).slice(0,2)} — bay 40′ thứ {BAY_CENTERS.length - item.bay} từ mũi</dd></div>
        <div><dt className="text-slate-500 dark:text-slate-400">Row (RR)</dt><dd className="tabular-nums">{rowCode(item.row)} — {sideName(item.row)}</dd></div>
        <div><dt className="text-slate-500 dark:text-slate-400">Tier (TT)</dt><dd className="tabular-nums">{tierCode(item.zone, item.tier)} — {item.zone === 'deck' ? 'trên boong' : 'trong hầm'}, tầng {item.tier + 1}</dd></div>
        <div><dt className="text-slate-500 dark:text-slate-400">Cảng dỡ</dt><dd>{PORTS.find((p) => p.id === item.port)?.name}</dd></div>
        <div><dt className="text-slate-500 dark:text-slate-400"><MathText>Khối lượng $w$</MathText></dt><dd className="tabular-nums"><Num value={item.weight} digits={1} unit="t" /></dd></div>
        <div><dt className="text-slate-500 dark:text-slate-400"><MathText>VCG $z$ (từ ky)</MathText></dt><dd className="tabular-nums"><Num value={position.vcg} unit="m" /></dd></div>
        <div><dt className="text-slate-500 dark:text-slate-400"><MathText>LCG $x$ (từ AP)</MathText></dt><dd className="tabular-nums"><Num value={position.lcgFromAP} unit="m" /></dd></div>
        <div><dt className="text-slate-500 dark:text-slate-400"><MathText>TCG $y$ (+ phải)</MathText></dt><dd className="tabular-nums"><Num value={position.tcg} unit="m" /></dd></div>
      </dl>
      <p className="mt-2 text-[10.5px] text-slate-500 dark:text-slate-400">
        Mômen của container: <MathText>{'$w\\,z =$'}</MathText> <Num value={item.weight * position.vcg} digits={0} unit="t·m" /> (đứng), <MathText>{'$w\\,x =$'}</MathText>{' '}
        <Num value={item.weight * position.lcgFromAP} digits={0} unit="t·m" /> (dọc), <MathText>{'$w\\,y =$'}</MathText>{' '}
        <Num value={item.weight * position.tcg} digits={1} unit="t·m" /> (ngang).
      </p>
    </section>
  );
}
