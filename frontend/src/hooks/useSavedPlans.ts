import { useAppDispatch, useAppSelector, useAppStore } from '../app/hooks';
import { selectPlannedSafety, selectSafety } from '../features/dossier/assessment';
import { removePlan, savePlan, selectSavedPlans, type SavedPlan } from '../features/plans/plansSlice';
import { cargoAfterLoading, loadPlan, setNotice } from '../features/stowage/stowageSlice';
import { calmView } from './useCalmStowage';
import { useUi } from './useUi';

/** Lưu, mở và xóa phương án trong chương trình. */
export function useSavedPlans() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const plans = useAppSelector(selectSavedPlans);
  const broken = useAppSelector((root) => root.plans.broken);
  const [open, setOpen] = useUi('savedPlansOpen');

  function save() {
    // Chỉ đọc lúc bấm: theo dõi cả danh sách hàng thì mỗi nhịp cẩu lại phải vẽ lại phần này.
    const { stowage: state, dossier } = calmView(store).read();
    // Đang xếp dở thì lưu cả phần hàng chờ cẩu, nên xét kết quả khi xếp xong.
    const failed = (state.lift ? selectPlannedSafety : selectSafety)(dossier, state.berthDepth)?.checks.find((c) => c.level === 'fail');
    const name = (failed ? 'Sai: ' : '') + new Date().toLocaleString('vi-VN');
    const { ballastFill, tankFills, density, origin } = state;
    // Báo trước, vì nếu trình duyệt không cho ghi thì store sẽ thay bằng thông báo lỗi.
    dispatch(setNotice({ text: `Đã lưu phương án "${name}" trong chương trình.`, warning: failed?.message }));
    dispatch(savePlan({ name, containers: cargoAfterLoading(state), ballastFill, tankFills, density, origin }));
  }

  function load({ name, containers, ballastFill, tankFills, density, origin }: SavedPlan) {
    dispatch(loadPlan({ containers, ballastFill, tankFills, density, origin }));
    setOpen(false);
    dispatch(setNotice({ text: `Đã mở phương án "${name}".`, warning: name.startsWith('Sai:') ? 'phương án này không đạt kiểm tra an toàn.' : undefined }));
  }

  return { plans, broken, open, toggle: () => setOpen(!open), save, load, remove: (index: number) => dispatch(removePlan(index)) };
}
