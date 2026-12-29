import { useAppDispatch } from '../../../app/hooks';
import { completeCrane, pauseCrane, setCraneSpeed } from '../../../features/stowage/stowageSlice';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { usePlayerShown } from '../../../hooks/useLiftPlayer';
import { GROUPED_RATE } from '../../../services/cranePace';
import { Choices } from './Choices';

/** Thẻ Tốc độ cần cẩu: nhịp chạy. Tiến độ cả loạt nằm ở thanh dưới khung 3D; ở đây chỉ còn nút cho lượt một container. */
export function CraneControls() {
  const dispatch = useAppDispatch();
  const { speed, lift } = useCalmStowage();
  const playerShown = usePlayerShown();
  return <>
    <Choices value={speed} options={[[1, '1×'], [4, '4×'], [16, '16×'], [64, '64×'], [0, 'Tức thời']]} onChange={(rate) => dispatch(setCraneSpeed(rate))} />
    {speed === GROUPED_RATE && <small>Ở {GROUPED_RATE}×, hàng lên xuống theo nhóm, cẩu không gắp từng container.</small>}
    {lift && !playerShown && <>
      <button onClick={() => dispatch(completeCrane())}>Hoàn thành lượt cẩu</button>
      <button onClick={() => dispatch(pauseCrane())}>{lift.paused ? 'Tiếp tục' : 'Tạm dừng'}</button>
    </>}
  </>;
}
