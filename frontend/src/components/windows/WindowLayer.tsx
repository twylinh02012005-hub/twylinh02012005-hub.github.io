import { useAppSelector } from '../../app/hooks';
import { selectFloatingWindows, type WindowInstance } from '../../features/windows/windowsSlice';
import { usePresenceList } from '../../hooks/usePresence';
import { FloatingWindow } from './FloatingWindow';

const idOf = ({ id }: WindowInstance) => id;

export function WindowLayer() {
  const windows = usePresenceList(useAppSelector(selectFloatingWindows), idOf);
  const entities = useAppSelector((state) => state.windows.entities);
  return (
    <>
      {/* Cửa sổ rời đi vì được ghim vào panel thì hiện ngay bên panel, không chạy hiệu ứng đóng. */}
      {windows.filter(({ item, leaving }) => !leaving || !entities[item.id].open).map(({ item, leaving }) => (
        <FloatingWindow key={item.id} instance={item} leaving={leaving} />
      ))}
    </>
  );
}
