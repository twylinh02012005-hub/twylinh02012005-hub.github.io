import { useAppDispatch } from '../../../app/hooks';
import { completeCrane, pauseCrane, setCraneSpeed } from '../../../features/stowage/stowageSlice';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { Choices } from './Choices';

/** Thẻ Tốc độ cần cẩu: nhịp chạy và tiến độ lượt cẩu. */
export function CraneControls() {
  const dispatch = useAppDispatch();
  const { speed, lift } = useCalmStowage();
  return <>
    <Choices value={speed} options={[[1, '1×'], [4, '4×'], [16, '16×'], [0, 'Tức thời']]} onChange={(rate) => dispatch(setCraneSpeed(rate))} />
    {lift && <>
      <progress className="w-full" max={lift.total} value={lift.index} />
      <span>{lift.kind === 'discharge' ? 'Đã dỡ' : 'Đã xếp'} {lift.index} / {lift.total} container</span>
      <button onClick={() => dispatch(completeCrane())}>Hoàn thành lượt cẩu</button>
      <button onClick={() => dispatch(pauseCrane())}>{lift.paused ? 'Tiếp tục' : 'Tạm dừng'}</button>
    </>}
  </>;
}
