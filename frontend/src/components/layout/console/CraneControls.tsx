import { useAppDispatch } from '../../../app/hooks';
import { completeCrane, pauseCrane, setCraneSpeed, type CraneSpeed } from '../../../features/stowage/stowageSlice';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { usePlayerShown } from '../../../hooks/useLiftPlayer';
import { CRANE_SPEEDS } from '../../../services/cranePace';
import { Choices } from './Choices';

const SPEEDS: [CraneSpeed, string][] = [...CRANE_SPEEDS.map((rate): [CraneSpeed, string] => [rate, `${rate}×`]), [0, 'Tức thời']];

/** Thẻ Tốc độ cần cẩu: nhịp chạy. Tiến độ cả loạt nằm ở thanh dưới khung 3D; ở đây chỉ còn nút cho lượt một container. */
export function CraneControls() {
  const dispatch = useAppDispatch();
  const { speed, lift } = useCalmStowage();
  const playerShown = usePlayerShown();
  return <>
    <Choices value={speed} options={SPEEDS} onChange={(rate) => dispatch(setCraneSpeed(rate))} />
    <small>{speed ? 'Ở mọi tốc độ, cẩu đều gắp và thả từng container.' : 'Tức thời: hàng lên xuống ngay, cẩu không chạy.'}</small>
    {lift && !playerShown && <>
      <button onClick={() => dispatch(completeCrane())}>Hoàn thành lượt cẩu</button>
      <button onClick={() => dispatch(pauseCrane())}>{lift.paused ? 'Tiếp tục' : 'Tạm dừng'}</button>
    </>}
  </>;
}
