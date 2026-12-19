import { useAppSelector } from '../../app/hooks';
import { selectFloatingWindows } from '../../features/windows/windowsSlice';
import { FloatingWindow } from './FloatingWindow';

export function WindowLayer() {
  const windows = useAppSelector(selectFloatingWindows);
  return (
    <>
      {windows.map((instance) => (
        <FloatingWindow key={instance.id} instance={instance} />
      ))}
    </>
  );
}
