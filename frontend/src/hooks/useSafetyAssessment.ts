import { useMemo } from 'react';
import { useCalmDossier, useCalmStowage } from './useCalmStowage';
import { assessLoading, type SafetyAssessment } from '../services/safetyAssessment';

/** Đánh giá phương án cẩu đang xếp như khi đã xếp xong; null khi không xếp cả loạt. */
export function usePlannedAssessment(): SafetyAssessment | null {
  const { planned } = useCalmDossier();
  const { berthDepth } = useCalmStowage();
  return useMemo(
    () => (planned ? assessLoading({ ...planned, clearance: null, berthDepth }) : null),
    [planned, berthDepth],
  );
}

/** Đánh giá an toàn của trạng thái tải đang có trên tàu. */
export function useSafetyAssessment(): SafetyAssessment | null {
  // Lấy hàng từ chính hồ sơ: hàng mới ghép với kết quả cũ sẽ báo sai trong lúc chờ tính.
  const { containers, ops, criteria, weather, strength, blind, clearance } = useCalmDossier();
  const { berthDepth } = useCalmStowage();
  return useMemo(
    () => (ops && containers ? assessLoading({ containers, ops, criteria, weather, strength, blind, clearance, berthDepth }) : null),
    [containers, ops, criteria, weather, strength, blind, clearance, berthDepth],
  );
}
