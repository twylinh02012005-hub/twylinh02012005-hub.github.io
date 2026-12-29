import { bayCode } from '../../../services/autoStow';
import { useMemo } from 'react';
import { useAppDispatch } from '../../../app/hooks';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import {
  planClick,
  setHatchOpen,
  setFocusedBay,
  setNewWeight,
  setPlanMode,
  setSelectedPort,
  type PlanMode,
} from '../../../features/stowage/stowageSlice';
import { useUi } from '../../../hooks/useUi';
import {
  BAY_CENTERS,
  PORTS,
  ROUTE,
  ROWS,

  displayRowNumber,
  randomCargoWeight,
  stackHeight,
  topContainer,
  type PortId,
} from '../../../services/stowage';
import { BayDiagram } from '../BayDiagram';
import { Num } from '../../math/Num';
import { formatNumber } from '../../../utils/math';
import { MathText } from '../../math/MathText';
import { Button, Field, SegmentedControl, Slider, Switch } from '../../ui';

const CELL_W = 70;
const CELL_H = 28;
const GRID_X = 72;
const GRID_Y = 26;
const DISPLAY_BAYS = BAY_CENTERS.map((_, bay) => bay).reverse();

interface CellInfo {
  deckTiers: number;
  holdTiers: number;
  weight: number;
  port: PortId | null;
}

export function StowagePlanWindow() {
  const dispatch = useAppDispatch();
  const stowage = useCalmStowage();
  const { containers } = stowage;
  const [selectedBay, setSelectedBay] = useUi('stowagePlanBay');

  const cellInfo = useMemo(() => {
    const map = new Map<string, CellInfo>();
    for (let bay = 0; bay < BAY_CENTERS.length; bay += 1) {
      for (let row = 0; row < ROWS; row += 1) {
        const deckTiers = stackHeight(containers, bay, row, 'deck');
        const holdTiers = stackHeight(containers, bay, row, 'hold');
        const top = topContainer(containers, bay, row, 'deck') ?? topContainer(containers, bay, row, 'hold');
        let weight = 0;
        for (const item of containers) {
          if (item.bay === bay && item.row === row) weight += item.weight;
        }
        map.set(`${bay}:${row}`, { deckTiers, holdTiers, weight, port: top?.port ?? null });
      }
    }
    return map;
  }, [containers]);

  const portTotals = useMemo(
    () =>
      PORTS.map((port) => {
        const items = containers.filter((item) => item.port === port.id);
        return {
          ...port,
          count: items.length,
          teu: items.reduce((n,c) => n + (c.feet === 20 ? 1 : 2), 0),
          tonnes: items.reduce((sum, item) => sum + item.weight, 0),
        };
      }),
    [containers],
  );

  const modeHint =
    stowage.mode === 'add'
      ? stowage.hatchOpen
        ? 'Bấm vào ô để xếp container xuống hầm. Bay đã có hàng trên boong thì nắp đóng và hàng xếp tiếp lên boong.'
        : `Bấm vào ô trống hoặc chồng hàng để xếp container ${stowage.feet} ft lên boong.`
      : stowage.mode === 'remove'
        ? 'Bấm vào ô để dỡ container trên cùng của chồng đó.'
        : stowage.moveSource
          ? 'Đã chọn ô nguồn — bấm vào ô đích để chuyển container trên cùng sang.'
          : 'Bấm vào ô có hàng để chọn nguồn, sau đó bấm ô đích.';



  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-white/10">
        <div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">Nắp hầm hàng (phím tắt H)</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {stowage.hatchOpen
              ? 'Mở nắp ở các bay chưa có hàng trên boong. Bay có hàng trên boong luôn đóng nắp.'
              : 'Đóng nắp tất cả các bay. Nắp tự mở khi cẩu làm hàng trong hầm của bay đó.'}
          </p>
        </div>
        <Switch
          checked={stowage.hatchOpen}
          onChange={(checked) => dispatch(setHatchOpen(checked))}
          label="Mở nắp hầm"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Thao tác">
          <SegmentedControl<PlanMode>
            value={stowage.mode}
            options={[
              { value: 'add', label: 'Thêm hàng' },
              { value: 'remove', label: 'Dỡ hàng' },
              { value: 'move', label: 'Di chuyển' },
            ]}
            onChange={(mode) => dispatch(setPlanMode(mode))}
          />
        </Field>
        <Field label="Cảng dỡ của container mới">
          <div className="flex flex-wrap gap-1.5">
            {PORTS.filter((port) => port.id !== 'other').map((port) => (
              <Button
                key={port.id}
                variant="outline"
                size="sm"
                active={stowage.selectedPort === port.id}
                onClick={() => dispatch(setSelectedPort(port.id))}
              >
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: port.color }}
                />
                {port.name}
              </Button>
            ))}
          </div>
        </Field>
      </div>

      {stowage.mode === 'add' && (
        <Slider
          label="Khối lượng container mới"
          min={4}
          max={30}
          step={0.5}
          value={stowage.newWeight}
          onChange={(newWeight) => dispatch(setNewWeight(newWeight))}
          format={(value) => stowage.randomWeight ? 'Ngẫu nhiên 4–28 t' : `${formatNumber(value, 1)} t`}
          disabled={stowage.randomWeight}
          hint="Bấm ô trên sơ đồ để xếp."
        />
      )}

      <p className="text-[11px] text-slate-500 dark:text-slate-400">{modeHint}</p>

      <svg
        viewBox={`0 0 ${GRID_X + CELL_W * BAY_CENTERS.length + 16} ${GRID_Y + CELL_H * ROWS + 34}`}
        className="w-full"
        role="img"
        aria-label="Sơ đồ xếp dỡ theo cảng"
      >
        {DISPLAY_BAYS.map((bay, col) =>
          Array.from({ length: ROWS }, (_, row) => {
            const info: CellInfo = cellInfo.get(`${bay}:${row}`) ?? {
              deckTiers: 0,
              holdTiers: 0,
              weight: 0,
              port: null,
            };
            const portInfo = PORTS.find((item) => item.id === info.port);
            const isSource =
              stowage.moveSource?.bay === bay && stowage.moveSource?.row === row;
            const totalTiers = info.deckTiers + info.holdTiers;
            const x = GRID_X + col * CELL_W;
            const y = GRID_Y + row * CELL_H;
            return (
              <g key={`${bay}:${row}`}>
                <rect
                  x={x + 1}
                  y={y + 1}
                  width={CELL_W - 2}
                  height={CELL_H - 2}
                  rx="3"
                  fill={portInfo ? portInfo.color : 'currentColor'}
                  fillOpacity={info.port ? Math.min(1, 0.7 + totalTiers * 0.04) : 0.08}
                  stroke={isSource ? '#22d3ee' : 'currentColor'}
                  strokeOpacity={isSource ? 1 : 0.18}
                  strokeWidth={isSource ? 3 : 1}
                  className="cursor-pointer text-slate-400"
                  onClick={() => {
                    setSelectedBay(bay);
                    dispatch(setFocusedBay(bay));
                    if (stowage.mode === 'add' && stowage.randomWeight) dispatch(setNewWeight(randomCargoWeight()));
                    dispatch(planClick({ bay, row }));
                  }}
                />
                {totalTiers > 0 && (
                  <text
                    x={x + CELL_W / 2}
                    y={y + CELL_H / 2 + 4}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="600"
                    fill="#102439"
                    className="pointer-events-none"
                  >
                    {info.holdTiers > 0 && info.deckTiers > 0
                      ? `H${info.holdTiers}+D${info.deckTiers} · ${formatNumber(info.weight, 0)}t`
                      : `${totalTiers}T · ${formatNumber(info.weight, 0)}t`}
                  </text>
                )}
                {row === 0 && (
                  <text
                    x={x + CELL_W / 2}
                    y={GRID_Y + CELL_H * ROWS + 16}
                    textAnchor="middle"
                    fontSize="11"
                    fill="currentColor"
                    className="text-slate-500 dark:text-slate-300"
                  >
                    Bay {bayCode(bay)}
                  </text>
                )}
                {col === 0 && (
                  <text
                    x={GRID_X - 8}
                    y={y + CELL_H / 2 + 4}
                    textAnchor="end"
                    fontSize="10.5"
                    fill="currentColor"
                    className="text-slate-500 dark:text-slate-300"
                  >
                    {displayRowNumber(row)}
                  </text>
                )}
              </g>
            );
          }),
        )}
      </svg>

      <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
            Chiếu đứng theo bay:
          </span>
          {DISPLAY_BAYS.map((bay) => (
            <Button
              key={bay}
              variant="outline"
              size="sm"
              active={selectedBay === bay}
              onClick={() => { setSelectedBay(bay); dispatch(setFocusedBay(bay)); }}
            >
              Bay {bayCode(bay)}
            </Button>
          ))}
        </div>
        {/* Mốc cqw: hai mặt cắt chia đôi bề rộng khung nên luôn nằm cạnh nhau. */}
        <div style={{containerType: 'inline-size'}}><BayDiagram bay={selectedBay} /></div>
      </section>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        {portTotals.map((port) => (
          <span
            key={port.id}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-2 py-1 dark:border-white/10"
          >
            <span className="size-2.5 rounded-full" style={{ backgroundColor: port.color }} />
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {port.dischargeOrder < 99 ? `${port.dischargeOrder}. ` : ''}
              {port.name}
            </span>
            <span className="tabular-nums text-slate-500 dark:text-slate-400">
              {port.teu} TEU · <Num value={port.tonnes} digits={0} unit="t" />
            </span>
          </span>
        ))}
        <span className="ml-auto text-slate-500 dark:text-slate-400">
          <MathText>{`Thứ tự dỡ: ${ROUTE}.`}</MathText> Ô ghi số tầng (H+D nếu có cả hầm và boong) ×
          tổng tấn của chồng.
        </span>
      </div>
    </div>
  );
}
