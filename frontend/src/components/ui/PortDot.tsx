import type { PortInfo } from '../../services/stowage';

/** Chấm màu của cảng dỡ. */
export function PortDot({ color }: { color?: string }) {
  return <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

/** Số thứ tự dỡ trên nền màu của cảng, nên không phải nhận cảng chỉ bằng màu. */
export function PortBadge({ port }: { port: Pick<PortInfo, 'color' | 'dischargeOrder'> }) {
  return (
    <span aria-hidden className="grid size-[18px] shrink-0 place-items-center rounded-full text-[11px] font-bold leading-none text-slate-950" style={{ backgroundColor: port.color }}>
      {port.dischargeOrder}
    </span>
  );
}
