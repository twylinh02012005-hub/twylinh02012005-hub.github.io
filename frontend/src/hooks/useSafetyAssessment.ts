import { selectPlannedSafety, selectSafety } from '../features/dossier/assessment';
import type { SafetyAssessment } from '../services/safetyAssessment';
import { useCalm, type Shown } from './useCalmStowage';

const planned = ({ dossier, stowage }: Shown) => selectPlannedSafety(dossier, stowage.berthDepth);
const current = ({ dossier, stowage }: Shown) => selectSafety(dossier, stowage.berthDepth);

/** Đánh giá phương án cẩu đang xếp như khi đã xếp xong; null khi không xếp cả loạt. */
export const usePlannedAssessment = (): SafetyAssessment | null => useCalm(planned);
/** Đánh giá an toàn của trạng thái tải đang có trên tàu. */
export const useSafetyAssessment = (): SafetyAssessment | null => useCalm(current);
