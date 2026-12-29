import { createSelector } from '@reduxjs/toolkit';
import { assessLoading } from '../../services/safetyAssessment';
import type { DossierState } from './dossierSlice';

const berth = (_: DossierState, berthDepth: number) => berthDepth;

/**
 * Đánh giá an toàn của trạng thái tải đang có trên tàu. Nhiều bảng cùng cần kết luận này nên chỉ tính một lần cho mỗi
 * kết quả. Lấy hàng từ chính hồ sơ: hàng mới ghép với kết quả cũ sẽ báo sai trong lúc chờ tính.
 */
export const selectSafety = createSelector(
  [
    (d: DossierState) => d.containers, (d: DossierState) => d.ops, (d: DossierState) => d.criteria, (d: DossierState) => d.weather,
    (d: DossierState) => d.strength, (d: DossierState) => d.blind, (d: DossierState) => d.clearance, berth,
  ],
  (containers, ops, criteria, weather, strength, blind, clearance, berthDepth) =>
    (ops && containers ? assessLoading({ containers, ops, criteria, weather, strength, blind, clearance, berthDepth }) : null),
);

/** Đánh giá phương án cẩu đang xếp như khi đã xếp xong; null khi không xếp cả loạt. */
export const selectPlannedSafety = createSelector(
  [(d: DossierState) => d.planned, berth],
  (planned, berthDepth) => (planned ? assessLoading({ ...planned, clearance: null, berthDepth }) : null),
);
