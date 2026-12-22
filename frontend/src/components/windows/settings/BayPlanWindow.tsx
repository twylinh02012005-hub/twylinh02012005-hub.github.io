import { BayDiagram } from '../BayDiagram';
import clsx from 'clsx';
import { useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  dischargeContainer,
  isContainerAccessible,
  selectStowage,
  setCargoOptions,
  setFocusedBay,
  setNewWeight,
  setSelectedPort,
} from '../../../features/stowage/stowageSlice';
import {
  bayCode,
  overstowed,
  positionCodeSpaced,
  rowCode,
  sideName,
  tierCode,
} from '../../../services/autoStow';
import { containerPosition } from '../../../services/loadingStability';
import { buildFeederHull } from '../../../services/containerShip';
import {
  BAY_CENTERS,
  PORTS,

} from '../../../services/stowage';
import { formatNumber } from '../../../utils/math';
import { Button, Field, SegmentedControl, Slider } from '../../ui';

type LabelMode = 'weight' | 'port' | 'code';
type ClickMode = 'select' | 'load' | 'move';


/** Bay từ mũi (02) đến lái (30). */
const BAYS_BOW_TO_STERN = BAY_CENTERS.map((_, bay) => bay).reverse();

// Chỉ cần cao độ boong để tính VCG: dựng vỏ một lần (rẻ, không có lưới container).
let deckYAtCache: ((z: number) => number) | null = null;
function deckYAt(z: number): number {
  if (!deckYAtCache) deckYAtCache = buildFeederHull().deckYAt;
  return deckYAtCache(z);
}

export function BayPlanWindow() {
  const dispatch = useAppDispatch();
  const stowage = useAppSelector(selectStowage);
  const { containers, selectedId } = stowage;
  const [labelMode, setLabelMode] = useState<LabelMode>('weight');
  const [clickMode, setClickMode] = useState<ClickMode>('select');
  const [focusBay, setFocusBay] = useState<number | 'all'>('all');

  const overstowIds = useMemo(() => new Set(overstowed(containers).map((c) => c.id)), [containers]);
  const selected = containers.find((c) => c.id === selectedId) ?? null;
  const selectedPos = selected ? containerPosition(selected, deckYAt) : null;
  const selectedAccessible = selected ? isContainerAccessible(stowage, selected) : false;

  const bays = focusBay === 'all' ? BAYS_BOW_TO_STERN : [focusBay];

  const hint =
    clickMode === 'load'
      ? 'Bấm vào ô trống ngay trên đỉnh chồng để xếp container mới (theo cảng và khối lượng chọn bên dưới).'
      : clickMode === 'move'
        ? selected
          ? `Đang di chuyển ${positionCodeSpaced(selected)} — bấm ô trống trên đỉnh chồng cùng vùng (${selected.zone === 'deck' ? 'boong' : 'hầm'}).`
          : 'Chọn một container trước khi di chuyển.'
        : 'Bấm vào container để xem vị trí Bay–Row–Tier, trọng tâm và thao tác dỡ/di chuyển.';

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nội dung trong ô">
          <SegmentedControl<LabelMode>
            value={labelMode}
            options={[
              { value: 'weight', label: 'Khối lượng (t)' },
              { value: 'port', label: 'Cảng dỡ' },
              { value: 'code', label: 'Row·Tier' },
            ]}
            onChange={setLabelMode}
          />
        </Field>
        <Field label="Khi bấm vào ô">
          <SegmentedControl<ClickMode>
            value={clickMode}
            options={[
              { value: 'select', label: 'Xem/chọn' },
              { value: 'load', label: 'Xếp hàng' },
              { value: 'move', label: 'Di chuyển' },
            ]}
            onChange={setClickMode}
          />
        </Field>
      </div>

      {clickMode === 'load' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex gap-2 sm:col-span-2">
            {([20,40] as const).map(feet => <Button key={feet} size="sm" variant="outline"
              active={stowage.feet === feet} onClick={()=>dispatch(setCargoOptions({feet}))}>{feet} ft</Button>)}
          </div>
          <Field label="Cảng dỡ của container mới">
            <div className="flex flex-wrap gap-1.5">
              {PORTS.filter((p) => p.id !== 'other').map((port) => (
                <Button
                  key={port.id}
                  variant="outline"
                  size="sm"
                  active={stowage.selectedPort === port.id}
                  onClick={() => dispatch(setSelectedPort(port.id))}
                >
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: port.color }} />
                  {port.name}
                </Button>
              ))}
            </div>
          </Field>
          <Slider
            label="Khối lượng container mới"
            min={4}
            max={30}
            step={0.5}
            value={stowage.newWeight}
            onChange={(value) => dispatch(setNewWeight(value))}
            format={(value) => `${formatNumber(value, 1)} t`}
          />
        </div>
      )}

      <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button variant="outline" size="sm" active={focusBay === 'all'} onClick={() => setFocusBay('all')}>
          Tất cả bay
        </Button>
        {BAYS_BOW_TO_STERN.map((bay) => (
          <Button key={bay} variant="outline" size="sm" active={focusBay === bay} onClick={() => { setFocusBay(bay); dispatch(setFocusedBay(bay)); }}>
            {bayCode(bay)}
          </Button>
        ))}
      </div>

      <div
        className={clsx(
          'grid gap-2',
          focusBay === 'all' ? 'grid-cols-[repeat(auto-fill,minmax(290px,1fr))]' : 'grid-cols-1',
        )}
      >
        {bays.map((bay) => {
          const inBay = containers.filter((c) => c.bay === bay);
          const tonnes = inBay.reduce((s, c) => s + c.weight, 0);
          return (
            <section key={bay} className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
              <header className="mb-1 flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  BAY {bayCode(bay)}
                  <span className="ml-1 font-normal text-slate-400">
                    ({bay === BAY_CENTERS.length - 1 ? 'mũi' : bay === 0 ? 'lái, sát lầu' : `cách AP ${formatNumber(BAY_CENTERS[bay] + 70, 1)} m`})
                  </span>
                </span>
                <span className="font-mono text-[10.5px] tabular-nums text-slate-500 dark:text-slate-400">
                  {inBay.length} cont · {formatNumber(tonnes, 0)} t
                </span>
              </header>
              <BayDiagram bay={bay} mode={clickMode === 'load' ? 'add' : clickMode} labels={labelMode} compact />
            </section>
          );
        })}
      </div>

      {selected && selectedPos && (
        <section className="rounded-lg border border-cyan-500/40 bg-cyan-500/[0.04] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Container đang chọn</p>
              <p className="font-mono text-lg font-semibold tracking-wider text-slate-800 dark:text-slate-100">
                {positionCodeSpaced(selected)}
              </p>
            </div>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={!selectedAccessible}
                title={selectedAccessible ? undefined : 'Phải dỡ các container phía trên trước'}
                onClick={() => dispatch(dischargeContainer(selected.id))}
              >
                Dỡ container
              </Button>
              <Button
                variant="outline"
                size="sm"
                active={clickMode === 'move'}
                disabled={!selectedAccessible}
                onClick={() => setClickMode('move')}
              >
                Di chuyển tới…
              </Button>
            </div>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] sm:grid-cols-3">
            <div><dt className="text-slate-500 dark:text-slate-400">Bay (BB)</dt><dd className="font-mono">{positionCodeSpaced(selected).slice(0,2)} — bay 40′ thứ {8 - selected.bay} từ mũi</dd></div>
            <div><dt className="text-slate-500 dark:text-slate-400">Row (RR)</dt><dd className="font-mono">{rowCode(selected.row)} — {sideName(selected.row)}</dd></div>
            <div><dt className="text-slate-500 dark:text-slate-400">Tier (TT)</dt><dd className="font-mono">{tierCode(selected.zone, selected.tier)} — {selected.zone === 'deck' ? 'trên boong' : 'trong hầm'}, tầng {selected.tier + 1}</dd></div>
            <div><dt className="text-slate-500 dark:text-slate-400">Cảng dỡ</dt><dd>{PORTS.find((p) => p.id === selected.port)?.name}</dd></div>
            <div><dt className="text-slate-500 dark:text-slate-400">Khối lượng w</dt><dd className="font-mono">{formatNumber(selected.weight, 1)} t</dd></div>
            <div><dt className="text-slate-500 dark:text-slate-400">Bị đè (overstow)</dt><dd>{overstowIds.has(selected.id) ? 'Có — cảng dỡ sau nằm trên' : 'Không'}</dd></div>
            <div><dt className="text-slate-500 dark:text-slate-400">VCG z (từ ky)</dt><dd className="font-mono">{formatNumber(selectedPos.vcg, 2)} m</dd></div>
            <div><dt className="text-slate-500 dark:text-slate-400">LCG x (từ AP)</dt><dd className="font-mono">{formatNumber(selectedPos.lcgFromAP, 2)} m</dd></div>
            <div><dt className="text-slate-500 dark:text-slate-400">TCG y (+ phải)</dt><dd className="font-mono">{formatNumber(selectedPos.tcg, 2)} m</dd></div>
          </dl>
          <p className="mt-2 text-[10.5px] text-slate-500 dark:text-slate-400">
            Mômen của container: w·z = {formatNumber(selected.weight * selectedPos.vcg, 0)} t·m (đứng), w·x ={' '}
            {formatNumber(selected.weight * selectedPos.lcgFromAP, 0)} t·m (dọc), w·y ={' '}
            {formatNumber(selected.weight * selectedPos.tcg, 1)} t·m (ngang).
          </p>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
        {PORTS.map((port) => (
          <span key={port.id} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ backgroundColor: port.color }} />
            {port.name}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <svg width="10" height="10" aria-hidden><path d="M3 0h7v7z" fill="#e11d48" /></svg>
          Bị đè: {overstowIds.size}
        </span>
        <span className="ml-auto">
          Mã vị trí BBRRTT (ISO 9711): BB bay · RR hàng · TT tầng. Nhìn từ lái về mũi.
        </span>
      </div>
    </div>
  );
}
