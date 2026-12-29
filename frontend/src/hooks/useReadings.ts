import { doomedPlan, loadingStatus, notableChecks } from '../services/loadingStatus';
import { useCalmDossier, useCalmStowage } from './useCalmStowage';
import { usePlannedAssessment, useSafetyAssessment } from './useSafetyAssessment';

/** Kết luận kiểm tra cho bảng trạng thái tải. Phương án đang xếp mà chắc chắn không đạt thì lấy kết quả khi xếp xong. */
export function useReadings() {
  const dossier = useCalmDossier();
  const { lift, containers } = useCalmStowage();
  const safety = useSafetyAssessment();
  const planned = usePlannedAssessment();
  const doomed = doomedPlan(lift, planned);
  const checks = (doomed ?? safety)?.checks ?? [];
  const { criteria, weather } = doomed && dossier.planned ? dossier.planned : dossier;
  return {
    ready: !!safety,
    status: loadingStatus(safety, planned, lift),
    checks,
    notable: notableChecks(checks, !!lift),
    criteria,
    weather,
    /** Số liệu là của lúc xếp xong, không phải của hàng đang trên tàu. */
    whenDone: !!doomed,
    /** Hàng vừa đổi mà kết quả chưa tính xong: số đang hiện là của trạng thái trước. */
    stale: !lift?.bulk && containers !== dossier.containers,
  };
}
