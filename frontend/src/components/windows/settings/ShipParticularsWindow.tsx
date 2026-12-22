import { formatNumber } from '../../../utils/math';
import { SHIP_PARTICULARS, type ShipParticularItem } from '../../../services/shipParticulars';
import { Katex } from '../../math/Katex';

function renderValue(item: ShipParticularItem): string {
  if (typeof item.value === 'string') return item.value;
  return formatNumber(item.value, item.unit === 'năm' ? 0 : 2);
}

export function ShipParticularsWindow() {
  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-slate-900/5 p-3 dark:bg-white/[0.03]">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1">
          Thông số chi tiết tàu
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Honshu Silvia · Woodchips Carrier · Năm xưởng 1989 · Nhà xưởng Imabari Shipbuilding Co., Ltd
        </p>
      </div>

      <div className="max-h-[420px] overflow-auto rounded-lg group-data-[maximized]/window:max-h-none border border-slate-200 dark:border-white/10">
        <table className="w-full border-collapse text-[11px] tabular-nums">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600 dark:text-slate-300">Thông số</th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300">Giá trị</th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300">Đơn vị</th>
            </tr>
          </thead>
          <tbody>
            {SHIP_PARTICULARS.map((item, index) => (
              <tr
                key={index}
                className={`text-slate-600 odd:bg-slate-50 dark:text-slate-300 dark:odd:bg-white/[0.02] ${
                  item.formula ? 'font-medium text-cyan-700 dark:text-cyan-300' : ''
                }`}
              >
                <td className="px-2 py-1">{item.label}</td>
                <td className="px-2 py-1 text-right">{renderValue(item)}</td>
                <td className="px-2 py-1 text-right text-slate-400 dark:text-slate-500">
                  {item.unit ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <Katex tex="LBM = LBP - (Fd + Ad) = 170.00 - (1.45 + 6.30) = 162.25\ \mathrm{m}" className="text-xs" />
        </div>
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <Katex tex="\text{Hầm hàng số 4 dùng két nước dằn khi chạy trống.}" className="text-xs" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <p className="text-slate-500 dark:text-slate-400">Cảng đặt</p>
          <p className="font-medium text-slate-800 dark:text-slate-100">NHA TRANG</p>
        </div>
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <p className="text-slate-500 dark:text-slate-400">Ngày đến</p>
          <p className="font-medium text-slate-800 dark:text-slate-100">…/02/2023</p>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Dữ liệu từ sheet "Hồ sơ tàu" trong file BẢNG THUỶ TĨNH.xlsx. LBM (dài giữa lành hiệu quả)
        được tính từ LBP trừ đi Fd (mũi) và Ad (lái).
      </p>
    </div>
  );
}
