import { useAppDispatch } from '../../../../app/hooks';
import { dischargePort } from '../../../../features/stowage/stowageSlice';
import type { PortCargo } from '../../../../services/cargoByPort';
import { SectionTitle } from '../../../math/FormulaStep';
import { MathText } from '../../../math/MathText';
import { Button } from '../../../ui';
import { PortDot } from '../../../ui/PortDot';

/** Cập cảng: dỡ hết hàng của cảng đó. */
export function PortCalls({ ports }: { ports: PortCargo[] }) {
  const dispatch = useAppDispatch();
  return (
    <section>
      <SectionTitle>3. Cập cảng — dỡ toàn bộ hàng của cảng</SectionTitle>
      <div className="flex flex-wrap gap-1.5">
        {ports.filter((p) => p.id !== 'other').map((port) => (
          <Button
            key={port.id}
            variant="outline"
            size="sm"
            disabled={port.count === 0}
            onClick={() => dispatch(dischargePort(port.id))}
          >
            <PortDot color={port.color} />
            {port.dischargeOrder}. Dỡ tại {port.name} ({port.count})
          </Button>
        ))}
      </div>
      <p className="mt-1 text-[10.5px] text-slate-500 dark:text-slate-400">
        <MathText>Dỡ theo đúng thứ tự cảng để không phải đảo hàng. Sau mỗi lần dỡ, xem bảng “Ảnh hưởng thao tác” để thấy Δ, mớn,
        chúi, KG và GM thay đổi.</MathText>
      </p>
    </section>
  );
}
