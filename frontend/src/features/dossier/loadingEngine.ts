import type { BufferGeometry } from 'three';
import type { AppStore } from '../../app/store';
import { hullClearance } from '../../services/clearance';
import { buildHullModel, dossierOf, EMPTY_DOSSIER, floatingPose, plannedOf, type HullModel } from '../../services/loadingDossier';
import { computeLoadingStability } from '../../services/loadingStability';
import { StabilityClient } from '../../services/stabilityClient';
import type { OpsResult, PointCloudData } from '../../types/ship';
import { cargoAfterLoading } from '../stowage/stowageSlice';
import { setDossier } from './dossierSlice';

/** Nhịp tính lại trong lúc cẩu xếp hoặc dỡ cả loạt (ms). */
const BULK_MS = 1000;

export interface EngineModel {
  cloud: Pick<PointCloudData, 'positions'>;
  hullGeometry: BufferGeometry;
  deckYAt: (z: number) => number;
}

/** Mọi thứ trong store có ảnh hưởng tới kết quả tính. */
function inputsOf({ stowage, settings, windows }: ReturnType<AppStore['getState']>) {
  const { lift } = stowage;
  return {
    slices: settings.slices,
    containers: stowage.containers,
    tanks: stowage.tankFills ?? stowage.ballastFill,
    density: stowage.density,
    lastOp: stowage.lastOp,
    berthDepth: stowage.berthDepth,
    knOpen: windows.entities.knTable.open,
    // Cẩu xếp thêm từng container không đổi phương án cuối, nên chỉ tính lại khi có thao tác mới.
    batch: lift?.kind === 'load' && lift.total > 1 ? `${stowage.opCounter}/${lift.total}` : null,
    bulk: !!lift?.bulk && !lift.paused,
  };
}
type Inputs = ReturnType<typeof inputsOf>;

/**
 * Bộ tính trạng thái tải, chạy ngoài React. Dữ liệu chỉ đi hai bước:
 *   1. đầu vào trong store đổi → tính → ghi `dossier` bằng một action;
 *   2. bảng và cảnh 3D đọc thẳng store.
 * Đường KN nặng nhất nên tính ở Worker. Kết quả chỉ được ghi khi KN đã về, để GM, GZ và sức bền luôn
 * thuộc cùng một trạng thái.
 */
export function startLoadingEngine(
  store: Pick<AppStore, 'getState' | 'dispatch' | 'subscribe'>,
  { cloud, hullGeometry, deckYAt }: EngineModel,
): () => void {
  let hull: HullModel | null = null;
  let client: StabilityClient | null = null;
  let done: Inputs | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let due = Infinity;
  let lastRun = -Infinity;
  /** Số thứ tự phương án đang xếp, để bỏ kết quả của phương án cũ về muộn. */
  let planId = 0;

  const clearanceOf = (ops: OpsResult, berthDepth: number) => {
    const { sinkY, trimRad, heelRad } = floatingPose(ops, 0);
    return hullClearance(hullGeometry, sinkY, trimRad, heelRad, -berthDepth);
  };

  function solve(hullModel: HullModel, { containers, tanks, density, lastOp }: Inputs): void {
    const ops = computeLoadingStability(hullModel.table, containers, deckYAt, tanks, density);
    if (!ops) {
      store.dispatch(setDossier({ ...EMPTY_DOSSIER, clearance: null }));
      return;
    }
    client?.curve(ops.volume, ops.kgCorr, (cargoKn) => store.dispatch(setDossier({
      ...dossierOf(hullModel, { containers, tanks, density, lastOp, ops, cargoKn }, deckYAt),
      clearance: clearanceOf(ops, store.getState().stowage.berthDepth),
    })));
  }

  function plan(hullModel: HullModel, { batch, tanks, density }: Inputs): void {
    planId += 1;
    const id = planId;
    const containers = cargoAfterLoading(store.getState().stowage);
    const ops = batch ? computeLoadingStability(hullModel.table, containers, deckYAt, tanks, density) : null;
    if (!ops) {
      if (store.getState().dossier.planned) store.dispatch(setDossier({ planned: null }));
      return;
    }
    client?.curve(ops.volume, ops.kgCorr, (cargoKn) => {
      if (id !== planId) return;
      store.dispatch(setDossier({ planned: plannedOf(hullModel, { containers, tanks, density, ops, cargoKn }, deckYAt) }));
    }, 'planned');
  }

  function fillKnTable({ knOpen, density }: Inputs): void {
    if (store.getState().dossier.knRows.length) store.dispatch(setDossier({ knRows: [] }));
    if (!knOpen) return;
    client?.knTable(density, (knRows) => {
      // Cửa sổ vừa đóng hoặc tỷ trọng vừa đổi thì bảng này không còn đúng.
      if (done?.knOpen && done.density === density) store.dispatch(setDossier({ knRows }));
    });
  }

  function run(): void {
    clearTimeout(timer);
    timer = undefined;
    due = Infinity;
    lastRun = performance.now();
    const next = inputsOf(store.getState());
    const last = done;
    done = next;
    const reshaped = !hull || next.slices !== last?.slices;
    const changed = (...keys: (keyof Inputs)[]) => reshaped || keys.some((key) => next[key] !== last?.[key]);

    if (!hull || reshaped) {
      client?.dispose();
      client = null;
      hull = buildHullModel(cloud.positions, next.slices);
      if (!hull) return;
      client = new StabilityClient({ table: hull.table, stations: hull.stations });
    }
    if (changed('containers', 'tanks', 'density', 'lastOp')) solve(hull, next);
    else if (changed('berthDepth')) {
      const { ops } = store.getState().dossier;
      if (ops) store.dispatch(setDossier({ clearance: clearanceOf(ops, next.berthDepth) }));
    }
    if (changed('batch') || (next.batch && changed('tanks', 'density'))) plan(hull, next);
    if (changed('knOpen', 'density')) fillKnTable(next);
  }

  function schedule(): void {
    const next = inputsOf(store.getState());
    const keys = (Object.keys(next) as (keyof Inputs)[]).filter((key) => next[key] !== done?.[key]);
    if (!keys.length) return;
    // Cẩu đang làm cả loạt thì gom theo nhịp; thao tác của người dùng thì tính ngay sau khi xử lý xong sự kiện.
    const now = performance.now();
    const wait = next.bulk && keys.every((key) => key === 'containers') ? Math.max(0, lastRun + BULK_MS - now) : 0;
    if (now + wait >= due) return;
    clearTimeout(timer);
    due = now + wait;
    timer = setTimeout(run, wait);
  }

  run();
  const unsubscribe = store.subscribe(schedule);
  return () => {
    unsubscribe();
    clearTimeout(timer);
    client?.dispose();
  };
}
