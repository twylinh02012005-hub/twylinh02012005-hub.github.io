import { useAppDispatch, useAppSelector } from '../app/hooks';
import { removePlan, savePlan, selectSavedPlans, type SavedPlan } from '../features/plans/plansSlice';
import { cargoAfterLoading, loadPlan, setNotice } from '../features/stowage/stowageSlice';
import { useCalmStowage } from './useCalmStowage';
import { usePlannedAssessment, useSafetyAssessment } from './useSafetyAssessment';
import { useUi } from './useUi';

/** Lưu, mở và xóa phương án trong chương trình. */
export function useSavedPlans() {
  const dispatch = useAppDispatch();
  const state = useCalmStowage();
  const safety = useSafetyAssessment();
  const planned = usePlannedAssessment();
  const plans = useAppSelector(selectSavedPlans);
  const broken = useAppSelector((root) => root.plans.broken);
  const [open, setOpen] = useUi('savedPlansOpen');

  function save() {
    // Đang xếp dở thì lưu cả phần hàng chờ cẩu, nên xét kết quả khi xếp xong.
    const failed = (state.lift ? planned : safety)?.checks.find((c) => c.level === 'fail');
    const name = (failed ? 'Sai: ' : '') + new Date().toLocaleString('vi-VN');
    const { ballastFill, tankFills, density } = state;
    // Báo trước, vì nếu trình duyệt không cho ghi thì store sẽ thay bằng thông báo lỗi.
    dispatch(setNotice({ text: `Đã lưu phương án "${name}" trong chương trình.`, warning: failed?.message }));
    dispatch(savePlan({ name, containers: cargoAfterLoading(state), ballastFill, tankFills, density }));
  }

  function load({ name, containers, ballastFill, tankFills, density }: SavedPlan) {
    dispatch(loadPlan({ containers, ballastFill, tankFills, density }));
    setOpen(false);
    dispatch(setNotice({ text: `Đã mở phương án "${name}".`, warning: name.startsWith('Sai:') ? 'phương án này không đạt kiểm tra an toàn.' : undefined }));
  }

  return { plans, broken, open, toggle: () => setOpen(!open), save, load, remove: (index: number) => dispatch(removePlan(index)) };
}
