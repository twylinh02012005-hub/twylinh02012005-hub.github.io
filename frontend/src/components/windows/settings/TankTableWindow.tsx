import { useMemo, useState } from 'react';
import { TANKS, soundingTable, totalCapacity, type TankGroup } from '../../../services/tanks';
import { formatCompact, formatNumber } from '../../../utils/math';
import { Select } from '../../ui';

const GROUPS: TankGroup[] = ['Nước dằn', 'Nhiên liệu', 'Nước ngọt', 'Khác'];

export function TankTableWindow() {
  const [tankId, setTankId] = useState(TANKS[1].id);
  const tank = TANKS.find((item) => item.id === tankId) ?? TANKS[0];
  const rows = useMemo(() => soundingTable(tank), [tank]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        {GROUPS.map((group) => (
          <div
            key={group}
            className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5"
          >
            <p className="text-slate-500 dark:text-slate-400">{group}</p>
            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
              {formatCompact(totalCapacity(group))} m³
            </p>
          </div>
        ))}
      </div>

      <div className="max-h-[240px] overflow-auto rounded-lg border border-slate-200 dark:border-white/10">
        <table className="w-full border-collapse text-[11px] tabular-nums">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600 dark:text-slate-300">Két</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600 dark:text-slate-300">Vị trí</th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300">Dung tích (m³)</th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300">Thước đầy (m)</th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300">ρ</th>
            </tr>
          </thead>
          <tbody>
            {TANKS.map((item) => (
              <tr
                key={item.id}
                className={
                  item.id === tank.id
                    ? 'bg-cyan-500/15 font-medium text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-600 odd:bg-slate-50 dark:text-slate-300 dark:odd:bg-white/[0.02]'
                }
              >
                <td className="px-2 py-1">{item.name}</td>
                <td className="px-2 py-1">{item.position}</td>
                <td className="px-2 py-1 text-right">{formatNumber(item.capacity, 0)}</td>
                <td className="px-2 py-1 text-right">{formatNumber(item.soundingFull, 1)}</td>
                <td className="px-2 py-1 text-right">{formatNumber(item.specificGravity, 3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Thước đo mực — chọn két
        </label>
        <Select
          value={tank.id}
          options={TANKS.map((item) => ({ value: item.id, label: `${item.name} · ${formatNumber(item.capacity, 0)} m³` }))}
          onChange={setTankId}
        />
        <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          {tank.group} · {tank.position} · dung tích {formatNumber(tank.capacity, 0)} m³ · thước đầy{' '}
          {formatNumber(tank.soundingFull, 1)} m · ρ {formatNumber(tank.specificGravity, 3)} t/m³
        </p>
      </div>

      <div className="max-h-[220px] overflow-auto rounded-lg border border-slate-200 dark:border-white/10">
        <table className="w-full border-collapse text-[11px] tabular-nums">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300">Mực đo (%)</th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300">Thước đo (m)</th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300">Thể tích (m³)</th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300">Đầy (%)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.percent} className="text-slate-600 odd:bg-slate-50 dark:text-slate-300 dark:odd:bg-white/[0.02]">
                <td className="px-2 py-1 text-right">{row.percent}</td>
                <td className="px-2 py-1 text-right">{formatNumber(row.sounding, 2)}</td>
                <td className="px-2 py-1 text-right">{formatNumber(row.volume, 1)}</td>
                <td className="px-2 py-1 text-right">{formatNumber(row.fillPercent, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Tổng dung tích nước dằn {formatCompact(totalCapacity('Nước dằn'))} m³, nhiên liệu{' '}
        {formatCompact(totalCapacity('Nhiên liệu'))} m³. Thể tích theo thước đo suy từ hình học
        két (két hộp tuyến tính, két mũi/mạn thuôn theo hệ số mũ từng két).
      </p>
    </div>
  );
}
