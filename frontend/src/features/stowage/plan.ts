import type { PayloadAction } from '@reduxjs/toolkit';
import type { CargoContainer } from '../../services/stowage';
import { cleanBooking, generateCargo, type Booking } from '../../services/autoStow';
import { draftLimit, stowWithinDraft } from '../../services/draftLimit';
import { LESSONS, STANDARD_BOOKINGS } from '../../services/lessons';
import { HOME_PORT, knownBerth } from '../../services/route';
import { buildScenario, SCENARIOS, type ScenarioId } from '../../services/scenarios';
import { stowBase } from '../../services/loadingStability';
import { BERTH_RANGE, DENSITY_RANGE } from '../../services/shipConstants';
import { stageCargo } from './crane';
import { record } from './history';
import { ZONE_TEXT } from './labels';
import { leaveReplay } from './player';
import { cargoInPlacement } from './rules';
import type { SessionWork } from './session';
import { defaultBallast, finiteIn, initialState, say, type StowageState } from './state';
import { completeFills, ballastFraction } from '../../services/tanks';
import { formatNumber } from '../../utils/math';

/** Lọc hàng theo vùng đang chọn. Trả về null và báo lý do khi phương án không có hàng ở vùng đó. */
function pickCargo(state: StowageState, cargo: CargoContainer[], title: string): CargoContainer[] | null {
  const picked = cargoInPlacement(cargo, state.placement);
  if (picked.length || !cargo.length) return picked;
  say(state, `${title} không có hàng ${state.placement === 'hold' ? 'trong hầm' : 'trên boong'}. Chọn Tự động để nạp cả phương án.`);
  return null;
}

/** Két và nước của phương án mở lại. Mức từng két quyết định; mức dằn chung chỉ giữ khi khớp với các két. */
function openWater(state: StowageState, water: { ballastFill?: number; tankFills?: Record<string, number>; density?: number }): void {
  const tankFills = water.tankFills && completeFills(water.tankFills);
  const given = finiteIn(water.ballastFill ?? NaN, 0, 1, state.ballastFill);
  const real = tankFills ? ballastFraction(tankFills) : given;
  state.tankFills = tankFills;
  state.ballastFill = Math.abs(real - given) < 1e-6 ? given : real;
  state.density = finiteIn(water.density ?? NaN, DENSITY_RANGE.min, DENSITY_RANGE.max, state.density);
}

const loadLabel = (title: string, cargo: CargoContainer[]) => `Nạp "${title}"${cargo.length ? `: ${cargo.length} container` : ''}`;

/** Nạp, thay hoặc đặt lại cả phương án: xếp tự động, kịch bản, bài học, phương án đã lưu. */
export const planReducers = {
  setBookings(state: StowageState, action: PayloadAction<Booking[]>) {
    state.bookings = action.payload.map(cleanBooking);
  },
  setCargoSeed(state: StowageState, action: PayloadAction<number>) {
    if (Number.isFinite(action.payload)) state.cargoSeed = action.payload;
  },
  /** Xếp toàn bộ danh sách hàng tự động (thay thế hàng hiện có). */
  runAutoStow(state: StowageState) {
    leaveReplay(state);
    if (state.bookings.some((b) => b.minWeight > b.maxWeight)) {
      say(state, 'Khối lượng nhỏ nhất đang lớn hơn khối lượng lớn nhất. Sửa danh sách hàng trước khi xếp.');
      return;
    }
    const items = generateCargo(state.bookings, state.cargoSeed);
    const limit = draftLimit(state.berthDepth);
    const result = stowWithinDraft(items, {
      strategy: 'port-tier',
      withinLimits: true,
      zone: state.placement === 'auto' ? undefined : state.placement,
      ...stowBase(state.tankFills ?? state.ballastFill),
    }, state.density, limit);
    const left = result.unplaced + result.tooHeavy;
    record(
      state,
      'auto',
      `Xếp tự động ${result.containers.length} container${left ? ` (${left} để lại)` : ''}${ZONE_TEXT[state.placement]}`,
    );
    stageCargo(state, result.containers.map((c) => ({ ...c, origin: state.origin })));
    if (left) {
      const draft = `nặng nhất để mớn không vượt ${formatNumber(limit, 2)} m`;
      const room = 'để không quá tải chồng và không che tầm nhìn buồng lái';
      const why = !result.tooHeavy ? ` ${room}` : !result.unplaced ? ` ${draft}` : `: ${result.tooHeavy} container ${draft}, ${result.unplaced} container ${room}`;
      say(state, `Đã xếp ${result.containers.length} container, để lại ${left} container${why}.`,
        result.tooHeavy && state.ballastFill > 0.05 ? 'Muốn chở thêm thì xả bớt nước dằn rồi xếp lại.' : undefined);
    }
    state.selectedId = null;
    state.moveSource = null;
    state.lessonId = null;
  },
  applyScenario(state: StowageState, action: PayloadAction<{id: ScenarioId; animate: boolean}>) {
    const scenario = SCENARIOS.find(s => s.id === action.payload.id);
    if (!scenario) return;
    leaveReplay(state);
    const setup = buildScenario(scenario.id);
    const cargo = pickCargo(state, setup.containers, scenario.title);
    if (!cargo) return;
    record(state, 'lesson', loadLabel(scenario.title, cargo));
    state.tankFills = setup.tankFills;
    state.ballastFill = setup.ballastFill;
    state.density = setup.density;
    state.scenarioId = scenario.id;
    state.origin = HOME_PORT;
    state.lessonId = null;
    state.selectedId = null;
    state.moveSource = null;
    state.hatchOpen = true;
    const aboard = cargo.filter((c) => c.origin !== HOME_PORT);
    stageCargo(state, cargo.filter((c) => c.origin === HOME_PORT), false, action.payload.animate, aboard);
    // Khung Kịch bản và bảng bên phải đã ghi tên phương án và cảnh báo.
    state.notice = null;
  },
  applyLesson(state: StowageState, action: PayloadAction<string | {id:string; animate:boolean}>) {
    const {id,animate} = typeof action.payload === 'string' ? {id:action.payload,animate:true} : action.payload;
    const lesson = LESSONS.find(item => item.id === id);
    if (!lesson) return;
    leaveReplay(state);
    const setup = lesson.build();
    const cargo = pickCargo(state, setup.containers, lesson.title);
    if (!cargo) return;
    record(state, 'lesson', loadLabel(lesson.title, cargo));
    state.hatchOpen = true;
    stageCargo(state, cargo, false, animate);
    state.notice = null;
    state.ballastFill = setup.ballastFill;
    state.density = setup.density;
    state.tankFills = setup.tankFills;
    state.scenarioId = undefined;
    state.lessonId = lesson.id;
    state.origin = HOME_PORT;
    state.bookings = setup.bookings ?? STANDARD_BOOKINGS.map(b => ({ ...b, count: setup.containers.filter(c => c.port === b.port).length }));
    state.cargoSeed = ({ voyage: 66 } as Record<string, number>)[lesson.id] ?? 21;
    state.selectedId = id === 'bay-plan' ? (cargo[0]?.id ?? null) : null;
    state.moveSource = null;
  },
  resetStow(state: StowageState) {
    leaveReplay(state);
    record(state, 'reset', 'Về trạng thái ban đầu: tàu chạy dằn, chưa có hàng');
    state.containers = [];
    state.tankFills = { ...defaultBallast.tankFills };
    state.scenarioId = undefined;
    state.ballastFill = initialState.ballastFill;
    state.density = initialState.density;
    state.origin = initialState.origin;
    state.selectedId = null;
    state.moveSource = null;
    state.lessonId = null;
    state.hatchOpen = true;
  },
  loadPlan(state: StowageState, action: PayloadAction<{ containers: CargoContainer[]; ballastFill?: number; tankFills?: Record<string, number>; density?: number; origin?: string }>) {
    leaveReplay(state);
    record(state, 'reset', 'Mở phương án đã lưu');
    state.containers = action.payload.containers;
    openWater(state, action.payload);
    state.origin = knownBerth(action.payload.origin);
    state.scenarioId = undefined;
    state.lift = null;
    state.selectedId = null;
    state.moveSource = null;
    state.lessonId = null;
    say(state, `Đã mở phương án (${action.payload.containers.length} container).`);
  },
  /** Mở lại phần đang làm dở sau khi tải lại trang. */
  restoreSession(state: StowageState, action: PayloadAction<SessionWork>) {
    const { containers, ballastFill, tankFills, density, berthDepth, emptyLevel, scenarioId, lessonId, bookings, cargoSeed, origin } = action.payload;
    state.containers = containers;
    openWater(state, { ballastFill, tankFills, density });
    state.origin = knownBerth(origin);
    state.scenarioId = SCENARIOS.find((s) => s.id === scenarioId)?.id;
    state.lessonId = LESSONS.find((l) => l.id === lessonId)?.id ?? null;
    if (berthDepth !== undefined) state.berthDepth = finiteIn(berthDepth, BERTH_RANGE.min, BERTH_RANGE.max, state.berthDepth);
    if (emptyLevel) state.emptyBallast = emptyLevel;
    if (bookings) state.bookings = bookings.map(cleanBooking);
    if (cargoSeed !== undefined && Number.isFinite(cargoSeed)) state.cargoSeed = cargoSeed;
    if (containers.length) say(state, `Đã mở lại phương án đang làm (${containers.length} container).`);
  },
};
