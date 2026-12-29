/** Số chữ số thập phân khi ghi trị số của một tiêu chí: đủ để không làm tròn trị chưa đạt thành bằng yêu cầu. */
export const criterionDigits = (unit: string): number => (unit === '°' ? 1 : 3);
