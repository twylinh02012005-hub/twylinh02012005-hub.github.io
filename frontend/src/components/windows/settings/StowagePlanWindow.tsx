import { useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  planClick,
  selectStowage,
  setHatchOpen,
  setNewWeight,
  setPlanMode,
  setSelectedPort,
  type PlanMode,
} from '../../../features/stowage/stowageSlice';
import {
  BAY_CENTERS,
  PORTS,
  ROWS,
  displayBayNumber,
  displayRowNumber,
  stackHeight,
  tierLabel,
  topContainer,
  type CargoContainer,
  type PortId,
} from '../../../services/stowage';
import { formatCompact, formatNumber } from '../../../utils/math';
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
  const stowage = useAppSelector(selectStowage);
  const { containers } = stowage;
  const [selectedBay, setSelectedBay] = useState(4);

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

  const bayLookup = useMemo(() => {
    const map = new Map<string, CargoContainer>();
    for (const item of containers) {
      if (item.bay === selectedBay) {
        map.set(`${item.zone}:${item.row}:${item.tier}`, item);
      }
    }
    return map;
  }, [containers, selectedBay]);

  const portTotals = useMemo(
    () =>
      PORTS.map((port) => {
        const items = containers.filter((item) => item.port === port.id);
        return {
          ...port,
          count: items.length,
          teu: items.length * 2,
          tonnes: items.reduce((sum, item) => sum + item.weight, 0),
        };
      }),
    [containers],
  );

  const modeHint =
    stowage.mode === 'add'
      ? stowage.hatchOpen
        ? 'Nắp hầm đang mở: bấm vào ô để xếp container xuống hầm (dưới boong).'
        : 'Bấm vào ô trống/chồng hàng để xếp thêm container 40 ft lên boong.'
      : stowage.mode === 'remove'
        ? 'Bấm vào ô để dỡ container trên cùng của chồng đó.'
        : stowage.moveSource
          ? 'Đã chọn ô nguồn — bấm vào ô đích để chuyển container trên cùng sang.'
          : 'Bấm vào ô có hàng để chọn nguồn, sau đó bấm ô đích.';

  const levels: Array<{ zone: 'deck' | 'hold'; tier: number }> = [
    ...[4, 3, 2, 1, 0].map((tier) => ({ zone: 'deck' as const, tier })),
    ...[3, 2, 1, 0].map((tier) => ({ zone: 'hold' as const, tier })),
  ];
  const LEVEL_H = 21;
  const LEVEL_PITCH = 23;
  const ELEV_X = 38;
  const ELEV_COL_W = 56;
  const ELEV_TOP = 10;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-white/10">
        <div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">Nắp hầm hàng (phím tắt H)</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {stowage.hatchOpen
              ? 'Mở: thấy hàng trong hầm; hàng trên boong tạm ẩn như đã dỡ lên bờ.'
              : 'Đóng: hàng trên boong xếp trên nắp hầm; hàng trong hầm ở dưới boong.'}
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
          max={28}
          step={0.5}
          value={stowage.newWeight}
          onChange={(newWeight) => dispatch(setNewWeight(newWeight))}
          format={(value) => `${formatNumber(value, 1)} t`}
          hint="Bấm ô trên sơ đồ để xếp. Bay sát lầu cầu (30) trên boong để trống làm khoảng tầm nhìn."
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
                  fillOpacity={info.port ? 0.45 + totalTiers * 0.07 : 0.08}
                  stroke={isSource ? '#22d3ee' : 'currentColor'}
                  strokeOpacity={isSource ? 1 : 0.18}
                  strokeWidth={isSource ? 3 : 1}
                  className="cursor-pointer text-slate-400"
                  onClick={() => {
                    setSelectedBay(bay);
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
                    fill="#fff"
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
                    Bay {displayBayNumber(bay)}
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
              onClick={() => setSelectedBay(bay)}
            >
              Bay {displayBayNumber(bay)}
            </Button>
          ))}
        </div>
        <svg
          viewBox={`0 0 ${ELEV_X + ELEV_COL_W * ROWS + 8} ${ELEV_TOP + LEVEL_PITCH * levels.length + 22}`}
          className="w-full"
          role="img"
          aria-label="Chiếu đứng bay đang chọn theo hàng và tầng"
        >
          <line
            x1={ELEV_X - 4}
            x2={ELEV_X + ELEV_COL_W * ROWS + 4}
            y1={ELEV_TOP + LEVEL_PITCH * 5 - 2}
            y2={ELEV_TOP + LEVEL_PITCH * 5 - 2}
            stroke="#22d3ee"
            strokeWidth="1.6"
            strokeDasharray="6 4"
          />
          <text
            x={ELEV_X + ELEV_COL_W * ROWS + 2}
            y={ELEV_TOP + LEVEL_PITCH * 5 - 6}
            textAnchor="end"
            fontSize="10"
            fill="#22d3ee"
          >
            Boong chính — nắp hầm {stowage.hatchOpen ? 'MỞ' : 'ĐÓNG'}
          </text>
          {levels.map((level, levelIndex) => {
            const y = ELEV_TOP + levelIndex * LEVEL_PITCH;
            return (
              <g key={`${level.zone}:${level.tier}`}>
                <text
                  x={ELEV_X - 6}
                  y={y + LEVEL_H / 2 + 4}
                  textAnchor="end"
                  fontSize="10.5"
                  fill="currentColor"
                  className="text-slate-500 dark:text-slate-300"
                >
                  {tierLabel(level.zone, level.tier)}
                </text>
                {Array.from({ length: ROWS }, (_, row) => {
                  const item = bayLookup.get(`${level.zone}:${row}:${level.tier}`);
                  const portInfo = PORTS.find((port) => port.id === item?.port);
                  const x = ELEV_X + row * ELEV_COL_W;
                  return (
                    <g key={row}>
                      <rect
                        x={x + 1}
                        y={y}
                        width={ELEV_COL_W - 2}
                        height={LEVEL_H}
                        rx="2"
                        fill={portInfo ? portInfo.color : 'currentColor'}
                        fillOpacity={item ? 0.92 : 0.07}
                        stroke="currentColor"
                        strokeOpacity={0.15}
                        strokeWidth="0.8"
                        className="text-slate-400"
                      />
                      {item && (
                        <text
                          x={x + ELEV_COL_W / 2}
                          y={y + LEVEL_H / 2 + 3.5}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="600"
                          fill="#fff"
                          className="pointer-events-none"
                        >
                          {formatNumber(item.weight, 0)}t
                        </text>
                      )}
                      {levelIndex === levels.length - 1 && (
                        <text
                          x={x + ELEV_COL_W / 2}
                          y={y + LEVEL_H + 14}
                          textAnchor="middle"
                          fontSize="10"
                          fill="currentColor"
                          className="text-slate-500 dark:text-slate-300"
                        >
                          {displayRowNumber(row)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          Chiếu đứng Bay {displayBayNumber(selectedBay)}: tầng trên boong 02–10, trong hầm 82–88.
          Màu theo cảng dỡ, số trong ô là khối lượng từng container (t).
        </p>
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
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {port.teu} TEU · {formatCompact(port.tonnes)} t
            </span>
          </span>
        ))}
        <span className="ml-auto text-slate-500 dark:text-slate-400">
          Thứ tự dỡ: Đà Nẵng → Hải Phòng → Hồng Kông. Ô ghi số tầng (H+D nếu có cả hầm và boong) ×
          tổng tấn của chồng.
        </span>
      </div>
    </div>
  );
}
