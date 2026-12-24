import type { PayloadAction } from '@reduxjs/toolkit';
import type { CargoContainer } from '../../services/stowage';
import { autoStow, cleanBooking, generateCargo, type Booking } from '../../services/autoStow';
import { LESSONS, STANDARD_BOOKINGS } from '../../services/lessons';
import { buildScenario, HOME_PORT, SCENARIOS, scenarioWarning, type ScenarioId } from '../../services/scenarios';
import { stowBase } from '../../services/loadingStability';
import { stageCargo } from './crane';
import { record } from './history';
import { warningText, ZONE_TEXT } from './labels';
import { cargoInPlacement } from './rules';
import type { SessionWork } from './session';
import { defaultBallast, initialState, type StowageState } from './state';

/** Lọc hàng theo vùng đang chọn. Trả về null và báo lý do khi phương án không có hàng ở vùng đó. */
function pickCargo(state: StowageState, cargo: CargoContainer[], title: string): CargoContainer[] | null {
  const picked = cargoInPlacement(cargo, state.placement);
  if (picked.length || !cargo.length) return picked;
  state.notice = `${title} không có hàng ${state.placement === 'hold' ? 'trong hầm' : 'trên boong'}. Chọn Tự động để nạp cả phương án.`;
  return null;
}

/** Nạp, thay hoặc đặt lại cả phương án: xếp tự động, kịch bản, bài học, phương án đã lưu. */
export const planReducers = {
  setBookings(state: StowageState, action: PayloadAction<Booking[]>) {
    state.bookings = action.payload.map(cleanBooking);
  },
  setCargoSeed(state: StowageState, action: PayloadAction<number>) {
    state.cargoSeed = action.payload;
  },
  /** Xếp toàn bộ danh sách hàng tự động (thay thế hàng hiện có). */
  runAutoStow(state: StowageState) {
    if (state.bookings.some((b) => b.minWeight > b.maxWeight)) {
      state.notice = 'Khối lượng nhỏ nhất đang lớn hơn khối lượng lớn nhất. Sửa danh sách hàng trước khi xếp.';
      return;
    }
    const items = generateCargo(state.bookings, state.cargoSeed);
    const result = autoStow(items, {
      strategy: 'port-tier',
      withinLimits: true,
      zone: state.placement === 'auto' ? undefined : state.placement,
      ...stowBase(state.tankFills ?? state.ballastFill),
    });
    record(
      state,
      'auto',
      `Xếp tự động ${result.containers.length} container${result.unplaced ? ` (${result.unplaced} để lại)` : ''}${ZONE_TEXT[state.placement]}`,
    );
    stageCargo(state, result.containers);
    if (result.unplaced) state.notice = `Đã xếp ${result.containers.length} container, để lại ${result.unplaced} container để không quá tải chồng và không che tầm nhìn buồng lái.`;
    state.selectedId = null;
    state.moveSource = null;
    state.lessonId = null;
  },
  applyScenario(state: StowageState, action: PayloadAction<{id: ScenarioId; animate: boolean}>) {
    const scenario = SCENARIOS.find(s => s.id === action.payload.id);
    if (!scenario) return;
    const setup = buildScenario(scenario.id);
    const cargo = pickCargo(state, setup.containers, scenario.title);
    if (!cargo) return;
    record(state, 'lesson', scenario.title);
    state.tankFills = setup.tankFills;
    state.ballastFill = setup.ballastFill;
    state.density = setup.density;
    state.scenarioId = scenario.id;
    state.lessonId = null;
    state.selectedId = null;
    state.moveSource = null;
    state.hatchOpen = true;
    const aboard = cargo.filter((c) => c.origin !== HOME_PORT);
    stageCargo(state, cargo.filter((c) => c.origin === HOME_PORT), false, action.payload.animate, aboard);
    state.notice = (state.lift ? `Đang xếp ${state.lift.total}` : `Đã nạp ${cargo.length}`) + ' container · ' + scenario.title + ZONE_TEXT[state.placement] + warningText(scenarioWarning(scenario.id));
  },
  applyLesson(state: StowageState, action: PayloadAction<string | {id:string; animate:boolean}>) {
    const {id,animate} = typeof action.payload === 'string' ? {id:action.payload,animate:true} : action.payload;
    const lesson = LESSONS.find(item => item.id === id);
    if (!lesson) return;
    const setup = lesson.build();
    const cargo = pickCargo(state, setup.containers, lesson.title);
    if (!cargo) return;
    record(state, 'lesson', lesson.title);
    state.hatchOpen = true;
    stageCargo(state, cargo, false, animate);
    state.notice = (state.lift ? 'Đang xếp ' : 'Đã nạp ') + cargo.length + ' container · ' + lesson.title + ZONE_TEXT[state.placement] + warningText(lesson.wrong);
    state.ballastFill = setup.ballastFill;
    state.density = setup.density;
    state.tankFills = setup.tankFills;
    state.scenarioId = undefined;
    state.lessonId = lesson.id;
    state.bookings = setup.bookings ?? STANDARD_BOOKINGS.map(b => ({ ...b, count: setup.containers.filter(c => c.port === b.port).length }));
    state.cargoSeed = ({ voyage: 66 } as Record<string, number>)[lesson.id] ?? 21;
    state.selectedId = id === 'bay-plan' ? (cargo[0]?.id ?? null) : null;
    state.moveSource = null;
  },
  resetStow(state: StowageState) {
    record(state, 'reset', 'Về trạng thái ban đầu: tàu chạy dằn, chưa có hàng');
    state.compactPlan = false;
    state.containers = [];
    state.tankFills = { ...defaultBallast.tankFills };
    state.scenarioId = undefined;
    state.ballastFill = initialState.ballastFill;
    state.density = initialState.density;
    state.selectedId = null;
    state.moveSource = null;
    state.lessonId = null;
    state.hatchOpen = true;
  },
  loadPlan(state: StowageState, action: PayloadAction<{ containers: CargoContainer[]; ballastFill?: number; tankFills?: Record<string, number>; density?: number }>) {
    record(state, 'reset', 'Mở phương án đã lưu');
    state.containers = action.payload.containers;
    state.compactPlan = action.payload.containers.length > 0;
    state.tankFills = action.payload.tankFills;
    state.scenarioId = undefined;
    if (typeof action.payload.ballastFill === 'number') state.ballastFill = Math.min(Math.max(action.payload.ballastFill, 0), 1);
    if (typeof action.payload.density === 'number') state.density = action.payload.density;
    state.lift = null;
    state.selectedId = null;
    state.moveSource = null;
    state.lessonId = null;
    state.notice = `Đã mở phương án (${action.payload.containers.length} container).`;
  },
  /** Mở lại phần đang làm dở sau khi tải lại trang. */
  restoreSession(state: StowageState, action: PayloadAction<SessionWork>) {
    const { containers, ballastFill, tankFills, density, berthDepth, scenarioId, lessonId, bookings, cargoSeed } = action.payload;
    state.containers = containers;
    state.compactPlan = containers.length > 0;
    state.ballastFill = Math.min(Math.max(ballastFill, 0), 1);
    state.tankFills = tankFills;
    state.density = density;
    state.scenarioId = SCENARIOS.find((s) => s.id === scenarioId)?.id;
    state.lessonId = LESSONS.find((l) => l.id === lessonId)?.id ?? null;
    if (berthDepth !== undefined) state.berthDepth = Math.min(Math.max(berthDepth, 4), 30);
    if (bookings) state.bookings = bookings.map(cleanBooking);
    if (cargoSeed !== undefined) state.cargoSeed = cargoSeed;
    if (containers.length) state.notice = `Đã mở lại phương án đang làm (${containers.length} container).`;
  },
};
