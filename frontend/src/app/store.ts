import { combineReducers, configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit';
import settingsReducer from '../features/settings/settingsSlice';
import shipReducer from '../features/ship/shipSlice';
import hydroReducer from '../features/hydro/hydroSlice';
import windowsReducer from '../features/windows/windowsSlice';
import dossierReducer from '../features/dossier/dossierSlice';
import stowageReducer, { restoreSession, setNotice } from '../features/stowage/stowageSlice';
import { readSession, writeSession } from '../features/stowage/session';
import uiReducer from '../features/ui/uiSlice';
import plansReducer, { removePlan, savePlan, writePlans } from '../features/plans/plansSlice';

const rootReducer = combineReducers({
  settings: settingsReducer,
  ship: shipReducer,
  hydro: hydroReducer,
  windows: windowsReducer,
  dossier: dossierReducer,
  stowage: stowageReducer,
  ui: uiReducer,
  plans: plansReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

/** Reducer phải thuần, nên việc ghi localStorage nằm ở đây. */
const persistence = createListenerMiddleware<RootState>();
persistence.startListening({
  matcher: isAnyOf(savePlan, removePlan),
  effect: (_action, api) => {
    try {
      writePlans(api.getState().plans.saved);
    } catch {
      api.dispatch(setNotice('Trình duyệt không cho lưu. Phương án sẽ mất khi đóng trang.'));
    }
  },
});

// Bản dev của Redux Toolkit duyệt toàn bộ state sau mỗi action. Các nhánh này chứa hàng nghìn container
// (20 bước hoàn tác) và kết quả tính, duyệt lại mỗi lần cẩu hạ một container sẽ làm hình 3D giật.
const heavyPaths = ['stowage.containers', 'stowage.lift', 'stowage.lastRun', 'stowage.history', 'stowage.lastOp', 'stowage.logOp', 'dossier', 'plans'];

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefault) => getDefault({
    immutableCheck: { ignoredPaths: heavyPaths },
    serializableCheck: { ignoredPaths: heavyPaths, ignoredActions: ['dossier/setDossier'] },
  }).prepend(persistence.middleware),
});

const session = readSession();
if (session) store.dispatch(restoreSession(session));
if (typeof window !== 'undefined') {
  const keep = () => writeSession(store.getState().stowage);
  window.addEventListener('pagehide', keep);
  // Điện thoại có thể đóng trang đang ẩn mà không báo trước.
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
}

export type AppDispatch = typeof store.dispatch;
export type AppStore = typeof store;
