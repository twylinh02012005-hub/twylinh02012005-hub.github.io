import { useMemo } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { useUi } from '../../../features/ui/uiSlice';
import { TANKS, tankConditions, soundingTable, totalCapacity, type TankGroup } from '../../../services/tanks';
import { formatNumber } from '../../../utils/math';
import { Select } from '../../ui';
import { TankDiagram, tankCode } from './TankDiagram';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

const GROUPS: TankGroup[] = ['Nước dằn', 'Nhiên liệu', 'Nước ngọt', 'Khác'];

export function TankTableWindow() {
  const loading = useAppSelector(state => state.stowage.tankFills ?? state.stowage.ballastFill);
  const fills = useMemo(() => new Map(tankConditions(loading).map(t=>[t.id,t.fill])), [loading]);
  const [tankId, setTankId] = useUi('tankId');
  const tank = TANKS.find((item) => item.id === tankId) ?? TANKS[0];
  const fill = fills.get(tank.id);
  const rows = useMemo(() => soundingTable(tank), [tank]);

  return (
    <div className="space-y-3">
      <TankDiagram fills={fills} selected={tankId} onSelect={setTankId} />
      <p aria-live="polite" className="rounded border border-cyan-500/40 p-2 text-xs">
        <b>{tankCode(tank.id)}</b> · {tank.name} · {tank.position} · <Num value={tank.capacity} digits={0} unit="m³" /> · Thước đầy <Num value={tank.soundingFull} digits={1} unit="m" />
        {fill !== undefined && <> · Đang chứa <Num value={fill * 100} digits={0} unit="%" />, <Num value={fill * tank.capacity} digits={0} unit="m³" /></>}
      </p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
        <li>Bấm vào két để tra dung tích.</li>
        <li><b>DB</b> két đáy</li><li><b>SB</b> két mạn</li><li><b>WING</b> két đỉnh mạn</li><li><b>P</b> trái, <b>S</b> phải</li>
        <li><b>FO</b> dầu nặng, <b>DO</b> dầu nhẹ, <b>LO</b> dầu nhờn, <b>FW</b> nước ngọt, <b>TN</b> két trực nhật</li>
        <li>Két phòng máy vẽ theo vị trí quy ước.</li>
      </ul>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
        {GROUPS.map((group) => (
          <div
            key={group}
            className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5"
          >
            <p className="text-slate-500 dark:text-slate-400">{group}</p>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
              <Num value={totalCapacity(group)} digits={0} unit="m³" />
            </p>
          </div>
        ))}
      </div>

      <div className="max-h-[240px] overflow-auto rounded-lg group-data-[maximized]/window:max-h-none border border-slate-200 dark:border-white/10">
        <table className="w-full border-collapse text-[11px] tabular-nums">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600 dark:text-slate-300">Két</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600 dark:text-slate-300">Vị trí</th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300"><MathText>Dung tích (m³)</MathText></th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300"><MathText>Thước đầy (m)</MathText></th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300"><MathText>ρ</MathText></th>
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
                <td className="px-2 py-1"><b>{tankCode(item.id)}</b> · {item.name}</td>
                <td className="px-2 py-1">{item.position}</td>
                <td className="px-2 py-1 text-right"><Num value={item.capacity} digits={0} fixed /></td>
                <td className="px-2 py-1 text-right"><Num value={item.soundingFull} digits={1} fixed /></td>
                <td className="px-2 py-1 text-right"><Num value={item.specificGravity} digits={3} fixed /></td>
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
          {tank.group} · {tank.position} · dung tích <Num value={tank.capacity} digits={0} unit="m³" /> · thước đầy{' '}
          <Num value={tank.soundingFull} digits={1} unit="m" /> <MathText>· ρ</MathText> <Num value={tank.specificGravity} digits={3} unit="t/m³" />
        </p>
      </div>

      <div className="max-h-[220px] overflow-auto rounded-lg group-data-[maximized]/window:max-h-none border border-slate-200 dark:border-white/10">
        <table className="w-full border-collapse text-[11px] tabular-nums">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300"><MathText>Mực đo (%)</MathText></th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300"><MathText>Thước đo (m)</MathText></th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300"><MathText>Thể tích (m³)</MathText></th>
              <th className="px-2 py-1.5 text-right font-semibold text-slate-600 dark:text-slate-300"><MathText>Đầy (%)</MathText></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.percent} className="text-slate-600 odd:bg-slate-50 dark:text-slate-300 dark:odd:bg-white/[0.02]">
                <td className="px-2 py-1 text-right">{row.percent}</td>
                <td className="px-2 py-1 text-right"><Num value={row.sounding} fixed /></td>
                <td className="px-2 py-1 text-right"><Num value={row.volume} digits={1} fixed /></td>
                <td className="px-2 py-1 text-right"><Num value={row.fillPercent} digits={1} fixed /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Tổng dung tích nước dằn <Num value={totalCapacity('Nước dằn')} digits={0} unit="m³" />, nhiên liệu{' '}
        <Num value={totalCapacity('Nhiên liệu')} digits={0} unit="m³" />. Thể tích theo thước đo suy từ hình học
        két (két hộp tuyến tính, két mũi/mạn thuôn theo hệ số mũ từng két).
      </p>
    </div>
  );
}
