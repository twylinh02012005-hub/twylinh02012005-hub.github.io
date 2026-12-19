import { useAppSelector } from '../../app/hooks';
import { selectOpenWindows } from '../../features/windows/windowsSlice';
import { FloatingWindow } from './FloatingWindow';

export function WindowLayer() {
  const windows = useAppSelector(selectOpenWindows);
  return (
    <>
      {windows.map((instance) => (
        <FloatingWindow key={instance.id} instance={instance} />
      ))}
    </>
  );
}
