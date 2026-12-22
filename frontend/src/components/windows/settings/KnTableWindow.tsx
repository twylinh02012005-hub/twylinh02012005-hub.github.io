import { useMemo } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { selectDossier } from '../../../features/dossier/dossierSlice';
import { formatNumber } from '../../../utils/math';
import { Katex } from '../../math/Katex';
import { KN_TABLE, KN_TABLE_HEADERS, type KnTableRow } from '../../../services/knTable';

const COLUMNS: Array<keyof KnTableRow> = [
  'displacement',
  'draft',
  'trim',
  'lcg',
  'tcg',
  'vcg',
  'kn0',
  'kn10',
  'kn20',
  'kn30',
  'kn40',
  'kn50',
  'kn60',
  'kn70',
  'kn80',
  'kn90',
];

const COLUMN_LABELS: Record<keyof KnTableRow, string> = {
  displacement: KN_TABLE_HEADERS.displacement,
  draft: KN_TABLE_HEADERS.draft,
  trim: KN_TABLE_HEADERS.trim,
  lcg: KN_TABLE_HEADERS.lcg,
  tcg: KN_TABLE_HEADERS.tcg,
  vcg: KN_TABLE_HEADERS.vcg,
  kn0: KN_TABLE_HEADERS.kn0,
  kn10: KN_TABLE_HEADERS.kn10,
  kn20: KN_TABLE_HEADERS.kn20,
  kn30: KN_TABLE_HEADERS.kn30,
  kn40: KN_TABLE_HEADERS.kn40,
  kn50: KN_TABLE_HEADERS.kn50,
  kn60: KN_TABLE_HEADERS.kn60,
  kn70: KN_TABLE_HEADERS.kn70,
  kn80: KN_TABLE_HEADERS.kn80,
  kn90: KN_TABLE_HEADERS.kn90,
};

const DECIMALS: Record<keyof KnTableRow, number> = {
  displacement: 0,
  draft: 3,
  trim: 2,
  lcg: 3,
  tcg: 2,
  vcg: 2,
  kn0: 3,
  kn10: 3,
  kn20: 3,
  kn30: 3,
  kn40: 3,
  kn50: 3,
  kn60: 3,
  kn70: 3,
  kn80: 3,
  kn90: 3,
};

export function KnTableWindow() {
  const dossier = useAppSelector(selectDossier);

  const nearestRow = useMemo(() => {
    if (KN_TABLE.length === 0) return null;
    const currentDisp = dossier.ops?.displacement ?? 0;
    return KN_TABLE.reduce((best, row) =>
      Math.abs(row.displacement - currentDisp) < Math.abs(best.displacement - currentDisp)
        ? row
        : best,
    );
  }, [dossier.ops?.displacement]);

  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-slate-900/5 p-3 dark:bg-white/[0.03]">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1">
          Bảng KN / GZ
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Các giá trị KN tại góc nghiêng 0° → 90° Starboard cho từng khối lượng chiếm nước.
          Dòng nổi bật là hàng gần nhất với trạng thái xếp dỡ hiện tại.
        </p>
      </div>

      <div className="max-h-[340px] overflow-auto rounded-lg group-data-[maximized]/window:max-h-none border border-slate-200 dark:border-white/10">
        <table className="w-full border-collapse text-[10px] tabular-nums">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              {COLUMNS.map((col) => (
                <th
                  key={col}
                  className="px-1 py-1.5 text-right font-semibold text-slate-600 first:text-left dark:text-slate-300 whitespace-nowrap"
                >
                  {COLUMN_LABELS[col]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {KN_TABLE.map((row) => {
              const active = nearestRow?.displacement === row.displacement;
              return (
                <tr
                  key={row.displacement}
                  className={
                    active
                      ? 'bg-cyan-500/15 font-semibold text-cyan-700 dark:text-cyan-300'
                      : 'text-slate-600 odd:bg-slate-50 dark:text-slate-300 dark:odd:bg-white/[0.02]'
                  }
                >
                  {COLUMNS.map((col) => (
                    <td
                      key={col}
                      className={`px-1 py-1 text-right ${col === 'displacement' || col === 'draft' || col === 'trim' ? 'first:text-left' : ''}`}
                    >
                      {formatNumber(row[col], DECIMALS[col])}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <Katex tex="GZ = KN - KG \cdot \sin\varphi" className="text-xs" />
        </div>
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <Katex tex="KN(\varphi) = \frac{B_0V}{v} \sin\varphi + y_B \cos\varphi" className="text-xs" />
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Dữ liệu từ sheet "Bảng KN" trong file BẢNG THUỶ TĨNH.xlsx. KN được tính bằng cách quay
        mặt cắt thân tàu và tìm tâm nổi tại thể tích ngập tương ứng. Dùng để xây dựng đường cong
        GZ và đánh giá ổn định theo IMO.
      </p>
    </div>
  );
}
