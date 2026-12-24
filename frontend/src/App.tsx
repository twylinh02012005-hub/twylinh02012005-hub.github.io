import { useEffect } from 'react';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router-dom';
import { useAppSelector } from './app/hooks';
import { store } from './app/store';
import { selectTheme } from './features/settings/settingsSlice';
import { router } from './routes/router';

function ThemeSync() {
  const theme = useAppSelector(selectTheme);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b1220' : '#ffffff');
  }, [theme]);
  return null;
}

export function App() {
  return (
    <Provider store={store}>
      <ThemeSync />
      <RouterProvider router={router} />
    </Provider>
  );
}
