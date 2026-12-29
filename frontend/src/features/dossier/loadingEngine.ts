import type { BufferGeometry } from 'three';
import type { AppStore } from '../../app/store';
import { hullClearance } from '../../services/clearance';
import { TOP_SPEED } from '../../services/cranePace';
import { buildHullModel, dossierOf, EMPTY_DOSSIER, floatingPose, plannedOf, type HullModel } from '../../services/loadingDossier';
import { computeLoadingStability } from '../../services/loadingStability';
import { StabilityClient } from '../../services/stabilityClient';
import type { OpsResult, PointCloudData } from '../../types/ship';
import { afterLift, cargoAfterLoading, type LoadSnapshot, type LoggedOperation, type StowageState } from '../stowage/stowageSlice';
import { runOf, runSignature, traceRun } from './runTrack';
import { setDossier, snapshotOf, type ImpactLogEntry } from './dossierSlice';

/**
 * Khoảng cách ít nhất giữa hai lần tính (ms) khi hàng tự đổi. Chạy nhanh hoặc đang kéo thanh thì hàng đổi nhiều hơn
 * trong cùng thời gian nên phải tính dày hơn. Hai lần mỗi giây là mức mắt còn đọc kịp con số.
 */
const REFRESH_MS = { bulk: 1000, fast: 500, viewing: 150 };

function refreshEvery({ lift, speed }: StowageState): number {
  if (lift?.viewing) return REFRESH_MS.viewing;
  if (!lift?.bulk || lift.paused) return 0;
  return speed === TOP_SPEED ? REFRESH_MS.fast : REFRESH_MS.bulk;
}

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
    logOp: stowage.logOp,
    berthDepth: stowage.berthDepth,
    knOpen: windows.entities.knTable.open,
    // Cẩu xếp thêm từng container không đổi phương án cuối, nên chỉ tính lại khi có thao tác mới.
    batch: lift?.kind === 'load' && lift.total > 1 ? `${stowage.opCounter}/${lift.total}` : null,
    refresh: refreshEvery(stowage),
    // Lượt cẩu trên thanh xem lại. Xong thì thứ tự làm thật có thể khác lúc dự kiến nên xét lại một lần.
    run: lift ? `${stowage.opCounter}/${lift.total}` : stowage.lastRun,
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
  /** Lượt cẩu đang có đường GM, hoặc đang được tính. */
  let traced = '';
  let stopTrace = () => {};
  /** Số thứ tự phương án đang xếp, để bỏ kết quả của phương án cũ về muộn. */
  let planId = 0;
  /** Thao tác chưa chốt trạng thái "sau": thao tác mới nhất, và các thao tác vừa thêm từ lần tính trước. */
  let open: LoggedOperation[] = [];
  /** Kết quả của các trạng thái "trước": không đổi suốt lượt cẩu nên chỉ tính một lần. */
  let solved = new WeakMap<LoadSnapshot, OpsResult | null>();
  /** Dòng nhật ký chờ ghi cùng kết quả tính. */
  const entries = new Map<number, ImpactLogEntry>();

  function watchLog(): void {
    const { logOp } = store.getState().stowage;
    if (!logOp || logOp === open[open.length - 1]) return;
    open = [...open.filter((op) => op.id !== logOp.id), logOp];
  }

  /**
   * Trạng thái "sau" của một thao tác là trạng thái "trước" của thao tác kế tiếp; thao tác mới nhất thì tính lúc cẩu
   * làm xong. Nhờ vậy các dòng luôn nối tiếp nhau, không dòng nào ghi số liệu dở dang.
   */
  function updateLog({ table }: HullModel): void {
    if (!open.length) return;
    const ops = ({ containers, tanks, density }: LoadSnapshot) => computeLoadingStability(table, containers, deckYAt, tanks, density);
    const states = [...open.map(({ before }) => {
      let known = solved.get(before);
      if (known === undefined) solved.set(before, known = ops(before));
      return known;
    }), ops(afterLift(store.getState().stowage))];
    open.forEach(({ id, kind, label }, i) => {
      const [before, after] = [states[i], states[i + 1]];
      const cut = open[i + 1]?.cut;
      if (before && after) entries.set(id, { opId: id, kind, label: cut ? `${label} (${cut})` : label, before: snapshotOf(before), after: snapshotOf(after) });
    });
    open = open.slice(-1);
  }

  /** Lấy các dòng đang chờ ra để ghi. */
  function takeEntries(): ImpactLogEntry[] {
    const list = [...entries.values()].sort((a, b) => a.opId - b.opId);
    entries.clear();
    return list;
  }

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
    updateLog(hullModel);
    client?.curve(ops.volume, ops.kgCorr, (cargoKn) => store.dispatch(setDossier({
      logged: takeEntries(),
      hull: hullModel,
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

  function trace({ table }: HullModel, reshaped: boolean): void {
    const run = runOf(store.getState().stowage);
    const signature = run ? runSignature(run) : '';
    if (signature === traced && !reshaped) return;
    traced = signature;
    stopTrace();
    if (!run) {
      if (store.getState().dossier.track) store.dispatch(setDossier({ track: null }));
      return;
    }
    stopTrace = traceRun(run, ({ containers, tanks, density }) => computeLoadingStability(table, containers, deckYAt, tanks, density)?.gm ?? null,
      (track) => { store.dispatch(setDossier({ track })); });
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
      solved = new WeakMap();
      hull = buildHullModel(cloud.positions, next.slices);
      if (!hull) return;
      client = new StabilityClient({ table: hull.table, stations: hull.stations });
    }
    if (changed('containers', 'tanks', 'density', 'lastOp', 'logOp')) solve(hull, next);
    else if (changed('berthDepth')) {
      const { ops } = store.getState().dossier;
      if (ops) store.dispatch(setDossier({ clearance: clearanceOf(ops, next.berthDepth) }));
    }
    if (changed('batch') || (next.batch && changed('tanks', 'density'))) plan(hull, next);
    if (changed('run') || (next.run && changed('tanks', 'density'))) trace(hull, reshaped);
    if (changed('knOpen', 'density')) fillKnTable(next);
  }

  function schedule(): void {
    watchLog();
    const next = inputsOf(store.getState());
    const keys = (Object.keys(next) as (keyof Inputs)[]).filter((key) => next[key] !== done?.[key]);
    if (!keys.length) return;
    // Cẩu đang làm cả loạt thì gom theo nhịp; thao tác của người dùng thì tính ngay sau khi xử lý xong sự kiện.
    const now = performance.now();
    const wait = next.refresh && keys.every((key) => key === 'containers') ? Math.max(0, lastRun + next.refresh - now) : 0;
    if (now + wait >= due) return;
    clearTimeout(timer);
    due = now + wait;
    timer = setTimeout(run, wait);
  }

  watchLog();
  run();
  const unsubscribe = store.subscribe(schedule);
  return () => {
    unsubscribe();
    clearTimeout(timer);
    stopTrace();
    client?.dispose();
  };
}
