import { configureStore } from '@reduxjs/toolkit';
import settingsReducer from '../features/settings/settingsSlice';
import shipReducer from '../features/ship/shipSlice';
import hydroReducer from '../features/hydro/hydroSlice';
import windowsReducer from '../features/windows/windowsSlice';
import dossierReducer from '../features/dossier/dossierSlice';
import stowageReducer from '../features/stowage/stowageSlice';

export const store = configureStore({
  reducer: {
    settings: settingsReducer,
    ship: shipReducer,
    hydro: hydroReducer,
    windows: windowsReducer,
    dossier: dossierReducer,
    stowage: stowageReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
