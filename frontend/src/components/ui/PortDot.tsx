/** Chấm màu của cảng dỡ. */
export function PortDot({ color }: { color?: string }) {
  return <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}
