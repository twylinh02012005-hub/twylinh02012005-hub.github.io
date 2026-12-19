import { useAppSelector } from '../../../app/hooks';
import { selectShip } from '../../../features/ship/shipSlice';
import { formatCompact, formatNumber } from '../../../utils/math';
import { Katex } from '../../math/Katex';

export function ModelWindow() {
  const ship = useAppSelector(selectShip);
  const meta = ship.meta;

  return (
    <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
      {!meta && <p className="text-slate-500 dark:text-slate-400">Đang nạp mô hình…</p>}

      {meta && (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            <dt className="text-slate-500 dark:text-slate-400">Tên</dt>
            <dd className="font-medium text-slate-800 dark:text-slate-100">{meta.name}</dd>

            <dt className="text-slate-500 dark:text-slate-400">Đa giác</dt>
            <dd className="font-mono">{formatCompact(meta.triangles)} tam giác</dd>

            <dt className="text-slate-500 dark:text-slate-400">Đỉnh</dt>
            <dd className="font-mono">{formatCompact(meta.vertices)}</dd>

            <dt className="text-slate-500 dark:text-slate-400">Dài × rộng × cao</dt>
            <dd className="font-mono">
              {formatNumber(meta.bounds.max.x - meta.bounds.min.x, 1)} ×{' '}
              {formatNumber(meta.bounds.max.z - meta.bounds.min.z, 1)} ×{' '}
              {formatNumber(meta.bounds.max.y - meta.bounds.min.y, 1)} m
            </dd>

            <dt className="text-slate-500 dark:text-slate-400">Nguồn mẫu</dt>
            <dd>
              <a
                className="text-cyan-600 underline-offset-2 hover:underline dark:text-cyan-400"
                href="https://lasanmarine.com/cong-cu/mo-phong-xep-do-tau-container/"
                target="_blank"
                rel="noreferrer"
              >
                Lasan Marine · SV Feeder 1200
              </a>
            </dd>
          </dl>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-white/10 dark:bg-white/[0.03]">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Đường dẫn tài sản
            </p>
            <code className="break-all font-mono text-[11px] text-slate-600 dark:text-slate-300">
              {meta.url}
            </code>
          </div>

          <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-2.5">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-cyan-600 dark:text-cyan-400">
              Vỏ tàu & đám mây điểm
            </p>
            <p className="text-[11px] leading-relaxed">
              Tàu container SV Feeder 1200 dựng bằng thủ tục: vỏ trơn lofting (mặt cắt ngang nội
              suy mượt theo từng trạm), hầm hàng có nắp, container 40 ft xếp 8 bay × 10 hàng ×
              nhiều tầng với màu theo cảng dỡ. Đám mây điểm phân tích được lấy đều trên vỏ mới.
            </p>
          </div>

          <Katex tex="p = (1-\sqrt{u})\,A + \sqrt{u}(1-v)\,B + \sqrt{u}\,v\,C" block />
        </>
      )}
    </div>
  );
}
