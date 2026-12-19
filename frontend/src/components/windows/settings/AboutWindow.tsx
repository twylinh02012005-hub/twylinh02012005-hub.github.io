import { Katex } from '../../math/Katex';

export function AboutWindow() {
  return (
    <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
      <p>
        <strong className="text-slate-800 dark:text-slate-100">Tính ổn định</strong> là bàn làm việc
        đám mây điểm cho phân tích thuỷ tĩnh tàu thuỷ. Toàn bộ tính toán chạy trong trình duyệt,
        không cần backend.
      </p>

      <ul className="space-y-1.5">
        <li>
          <span className="font-medium text-slate-800 dark:text-slate-100">React + Vite</span> ·
          giao diện và luồng dữ liệu
        </li>
        <li>
          <span className="font-medium text-slate-800 dark:text-slate-100">Redux Toolkit</span> ·
          trạng thái cài đặt, mô hình, kết quả, cửa sổ
        </li>
        <li>
          <span className="font-medium text-slate-800 dark:text-slate-100">Three.js</span> · một
          canvas, render theo nhu cầu, dọn tài nguyên GPU
        </li>
        <li>
          <span className="font-medium text-slate-800 dark:text-slate-100">Tailwind CSS</span> ·
          token giao diện dùng chung
        </li>
        <li>
          <span className="font-medium text-slate-800 dark:text-slate-100">KaTeX</span> · công thức
          thuỷ tĩnh
        </li>
      </ul>

      <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 dark:border-white/10 dark:bg-white/[0.03]">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Quy ước
        </p>
        <Katex tex="\nabla = \int_0^T A_w(z)\,dz" block />
        <Katex tex="\delta = \rho\,\nabla, \quad TPC = \frac{\rho\,A_w}{100}" block />
        <Katex tex="BM_T = \frac{I_T}{\nabla}, \quad GM_T = KB + BM_T - KG" block />
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Tàu mẫu SV Feeder 1200 (theo Lasan Marine): vỏ trơn dựng bằng lofting trong Three.js,
        container xếp theo bay/hàng/tầng, màu theo cảng dỡ, tàu neo dọc cầu cảng với cẩu giàn
        STS vàng xếp dỡ container.
      </p>
    </div>
  );
}
