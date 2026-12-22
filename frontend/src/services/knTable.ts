/**
 * Dữ liệu bảng KN/GZ từ file "BẢNG THUỶ TĨNH.xlsx" — sheet "Bảng KN".
 * Mỗi dòng là một trường hợp tải (displacement) với các giá trị KN tại góc nghiêng
 * 0° → 90° Starboard, kèm theo mớn giữa tàu, trim, LCG, TCG, VCG giả định.
 */

export interface KnTableRow {
  /** Khối lượng chiếm nước (tấn) */
  displacement: number;
  /** Mớn giữa tàu (m) */
  draft: number;
  /** Chúi (+về lái) (m) */
  trim: number;
  /** LCG (m) */
  lcg: number;
  /** TCG (m) */
  tcg: number;
  /** VCG giả định (m) */
  vcg: number;
  /** KN tại góc nghiêng 0° (m) */
  kn0: number;
  /** KN tại góc nghiêng 10° Starboard (m) */
  kn10: number;
  /** KN tại góc nghiêng 20° Starboard (m) */
  kn20: number;
  /** KN tại góc nghiêng 30° Starboard (m) */
  kn30: number;
  /** KN tại góc nghiêng 40° Starboard (m) */
  kn40: number;
  /** KN tại góc nghiêng 50° Starboard (m) */
  kn50: number;
  /** KN tại góc nghiêng 60° Starboard (m) */
  kn60: number;
  /** KN tại góc nghiêng 70° Starboard (m) */
  kn70: number;
  /** KN tại góc nghiêng 80° Starboard (m) */
  kn80: number;
  /** KN tại góc nghiêng 90° Starboard (m) */
  kn90: number;
}

export interface KnTableHeader {
  displacement: string;
  draft: string;
  trim: string;
  lcg: string;
  tcg: string;
  vcg: string;
  kn0: string;
  kn10: string;
  kn20: string;
  kn30: string;
  kn40: string;
  kn50: string;
  kn60: string;
  kn70: string;
  kn80: string;
  kn90: string;
}

export const KN_TABLE_HEADERS: KnTableHeader = {
  displacement: 'Displacement (intact) (t)',
  draft: 'Draft Amidships (m)',
  trim: 'Trim (+ve by stern) (m)',
  lcg: 'LCG (m)',
  tcg: 'TCG (m)',
  vcg: 'Assumed VCG (m)',
  kn0: 'KN 0.0° (m)',
  kn10: 'KN 10.0° Stb. (m)',
  kn20: 'KN 20.0° Stb. (m)',
  kn30: 'KN 30.0° Stb. (m)',
  kn40: 'KN 40.0° Stb. (m)',
  kn50: 'KN 50.0° Stb. (m)',
  kn60: 'KN 60.0° Stb. (m)',
  kn70: 'KN 70.0° Stb. (m)',
  kn80: 'KN 80.0° Stb. (m)',
  kn90: 'KN 90.0° Stb. (m)',
};

export const KN_ANGLES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90];

export const KN_TABLE: KnTableRow[] = [
  { displacement: 1, draft: 0.102, trim: 0, lcg: -0.392, tcg: 0, vcg: 0, kn0: 0, kn10: 0.99, kn20: 1.206, kn30: 1.265, kn40: 1.255, kn50: 1.202, kn60: 1.129, kn70: 1.079, kn80: 1.231, kn90: 1.629 },
  { displacement: 2, draft: 0.164, trim: 0, lcg: -0.242, tcg: 0, vcg: 0, kn0: 0.001, kn10: 0.846, kn20: 1.122, kn30: 1.224, kn40: 1.25, kn50: 1.232, kn60: 1.197, kn70: 1.19, kn80: 1.34, kn90: 1.522 },
  { displacement: 3, draft: 0.218, trim: 0, lcg: -0.168, tcg: 0, vcg: 0, kn0: 0.002, kn10: 0.741, kn20: 1.054, kn30: 1.191, kn40: 1.246, kn50: 1.256, kn60: 1.248, kn70: 1.276, kn80: 1.385, kn90: 1.47 },
  { displacement: 4, draft: 0.267, trim: 0, lcg: -0.128, tcg: 0, vcg: 0, kn0: 0.002, kn10: 0.661, kn20: 0.998, kn30: 1.162, kn40: 1.242, kn50: 1.275, kn60: 1.291, kn70: 1.343, kn80: 1.409, kn90: 1.44 },
  { displacement: 5, draft: 0.314, trim: 0, lcg: -0.109, tcg: 0, vcg: 0, kn0: 0.003, kn10: 0.598, kn20: 0.952, kn30: 1.136, kn40: 1.239, kn50: 1.292, kn60: 1.329, kn70: 1.388, kn80: 1.424, kn90: 1.42 },
  { displacement: 6, draft: 0.358, trim: 0, lcg: -0.098, tcg: 0, vcg: 0, kn0: 0.003, kn10: 0.548, kn20: 0.914, kn30: 1.112, kn40: 1.235, kn50: 1.307, kn60: 1.363, kn70: 1.42, kn80: 1.435, kn90: 1.407 },
  { displacement: 7, draft: 0.401, trim: 0, lcg: -0.094, tcg: 0, vcg: 0, kn0: 0.003, kn10: 0.508, kn20: 0.881, kn30: 1.093, kn40: 1.23, kn50: 1.32, kn60: 1.393, kn70: 1.443, kn80: 1.442, kn90: 1.397 },
  { displacement: 8, draft: 0.442, trim: 0, lcg: -0.095, tcg: 0, vcg: 0, kn0: 0.004, kn10: 0.476, kn20: 0.852, kn30: 1.076, kn40: 1.226, kn50: 1.332, kn60: 1.417, kn70: 1.46, kn80: 1.448, kn90: 1.389 },
  { displacement: 9, draft: 0.482, trim: 0, lcg: -0.097, tcg: 0, vcg: 0, kn0: 0.004, kn10: 0.45, kn20: 0.826, kn30: 1.062, kn40: 1.222, kn50: 1.343, kn60: 1.436, kn70: 1.473, kn80: 1.452, kn90: 1.383 },
  { displacement: 10, draft: 0.521, trim: 0, lcg: -0.102, tcg: 0, vcg: 0, kn0: 0.004, kn10: 0.428, kn20: 0.802, kn30: 1.05, kn40: 1.219, kn50: 1.352, kn60: 1.451, kn70: 1.483, kn80: 1.455, kn90: 1.378 },
  { displacement: 11, draft: 0.559, trim: 0, lcg: -0.115, tcg: 0, vcg: 0, kn0: 0.004, kn10: 0.41, kn20: 0.78, kn30: 1.039, kn40: 1.218, kn50: 1.362, kn60: 1.463, kn70: 1.49, kn80: 1.458, kn90: 1.374 },
  { displacement: 12, draft: 0.596, trim: 0, lcg: -0.123, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.395, kn20: 0.761, kn30: 1.029, kn40: 1.217, kn50: 1.37, kn60: 1.471, kn70: 1.496, kn80: 1.46, kn90: 1.371 },
  { displacement: 13, draft: 0.632, trim: 0, lcg: -0.133, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.382, kn20: 0.743, kn30: 1.02, kn40: 1.217, kn50: 1.377, kn60: 1.478, kn70: 1.5, kn80: 1.461, kn90: 1.368 },
  { displacement: 14, draft: 0.668, trim: 0, lcg: -0.143, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.371, kn20: 0.727, kn30: 1.012, kn40: 1.217, kn50: 1.382, kn60: 1.483, kn70: 1.503, kn80: 1.461, kn90: 1.365 },
  { displacement: 15, draft: 0.702, trim: 0, lcg: -0.154, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.362, kn20: 0.712, kn30: 1.004, kn40: 1.217, kn50: 1.386, kn60: 1.485, kn70: 1.506, kn80: 1.461, kn90: 1.363 },
  { displacement: 16, draft: 0.737, trim: 0, lcg: -0.164, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.354, kn20: 0.699, kn30: 0.996, kn40: 1.218, kn50: 1.39, kn60: 1.487, kn70: 1.507, kn80: 1.46, kn90: 1.361 },
  { displacement: 17, draft: 0.77, trim: 0, lcg: -0.176, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.347, kn20: 0.688, kn30: 0.99, kn40: 1.219, kn50: 1.392, kn60: 1.487, kn70: 1.507, kn80: 1.459, kn90: 1.359 },
  { displacement: 18, draft: 0.803, trim: 0, lcg: -0.188, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.341, kn20: 0.678, kn30: 0.983, kn40: 1.22, kn50: 1.393, kn60: 1.487, kn70: 1.506, kn80: 1.458, kn90: 1.357 },
  { displacement: 19, draft: 0.836, trim: 0, lcg: -0.199, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.336, kn20: 0.669, kn30: 0.977, kn40: 1.221, kn50: 1.394, kn60: 1.486, kn70: 1.505, kn80: 1.456, kn90: 1.355 },
  { displacement: 20, draft: 0.868, trim: 0, lcg: -0.211, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.332, kn20: 0.661, kn30: 0.972, kn40: 1.222, kn50: 1.394, kn60: 1.484, kn70: 1.503, kn80: 1.454, kn90: 1.353 },
  { displacement: 21, draft: 0.899, trim: 0, lcg: -0.223, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.328, kn20: 0.654, kn30: 0.966, kn40: 1.222, kn50: 1.394, kn60: 1.482, kn70: 1.5, kn80: 1.452, kn90: 1.352 },
  { displacement: 22, draft: 0.93, trim: 0, lcg: -0.236, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.325, kn20: 0.648, kn30: 0.962, kn40: 1.222, kn50: 1.393, kn60: 1.479, kn70: 1.496, kn80: 1.45, kn90: 1.35 },
  { displacement: 23, draft: 0.961, trim: 0, lcg: -0.248, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.322, kn20: 0.642, kn30: 0.957, kn40: 1.221, kn50: 1.391, kn60: 1.476, kn70: 1.492, kn80: 1.447, kn90: 1.348 },
  { displacement: 24, draft: 0.991, trim: 0, lcg: -0.26, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.32, kn20: 0.638, kn30: 0.953, kn40: 1.22, kn50: 1.388, kn60: 1.472, kn70: 1.488, kn80: 1.445, kn90: 1.347 },
  { displacement: 25, draft: 1.021, trim: 0, lcg: -0.272, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.318, kn20: 0.634, kn30: 0.949, kn40: 1.218, kn50: 1.386, kn60: 1.469, kn70: 1.484, kn80: 1.442, kn90: 1.345 },
  { displacement: 26, draft: 1.051, trim: 0, lcg: -0.284, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.316, kn20: 0.63, kn30: 0.946, kn40: 1.216, kn50: 1.382, kn60: 1.464, kn70: 1.48, kn80: 1.438, kn90: 1.344 },
  { displacement: 27, draft: 1.08, trim: 0, lcg: -0.297, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.315, kn20: 0.627, kn30: 0.943, kn40: 1.213, kn50: 1.379, kn60: 1.46, kn70: 1.475, kn80: 1.435, kn90: 1.343 },
  { displacement: 28, draft: 1.108, trim: 0, lcg: -0.309, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.314, kn20: 0.625, kn30: 0.94, kn40: 1.209, kn50: 1.374, kn60: 1.455, kn70: 1.471, kn80: 1.431, kn90: 1.341 },
  { displacement: 29, draft: 1.137, trim: 0, lcg: -0.321, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.313, kn20: 0.623, kn30: 0.938, kn40: 1.205, kn50: 1.369, kn60: 1.45, kn70: 1.466, kn80: 1.428, kn90: 1.34 },
  { displacement: 30, draft: 1.165, trim: 0, lcg: -0.333, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.312, kn20: 0.621, kn30: 0.935, kn40: 1.201, kn50: 1.364, kn60: 1.444, kn70: 1.461, kn80: 1.424, kn90: 1.338 },
  { displacement: 31, draft: 1.192, trim: 0, lcg: -0.346, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.311, kn20: 0.619, kn30: 0.933, kn40: 1.196, kn50: 1.358, kn60: 1.439, kn70: 1.456, kn80: 1.42, kn90: 1.337 },
  { displacement: 32, draft: 1.22, trim: 0, lcg: -0.357, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.311, kn20: 0.618, kn30: 0.931, kn40: 1.191, kn50: 1.352, kn60: 1.433, kn70: 1.451, kn80: 1.417, kn90: 1.335 },
  { displacement: 33, draft: 1.247, trim: 0, lcg: -0.369, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.311, kn20: 0.617, kn30: 0.928, kn40: 1.185, kn50: 1.345, kn60: 1.427, kn70: 1.446, kn80: 1.413, kn90: 1.334 },
  { displacement: 34, draft: 1.274, trim: 0, lcg: -0.381, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.31, kn20: 0.617, kn30: 0.925, kn40: 1.179, kn50: 1.339, kn60: 1.421, kn70: 1.441, kn80: 1.409, kn90: 1.332 },
  { displacement: 35, draft: 1.3, trim: 0, lcg: -0.393, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.31, kn20: 0.616, kn30: 0.923, kn40: 1.172, kn50: 1.331, kn60: 1.414, kn70: 1.436, kn80: 1.406, kn90: 1.331 },
  { displacement: 36, draft: 1.326, trim: 0, lcg: -0.405, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.31, kn20: 0.616, kn30: 0.92, kn40: 1.166, kn50: 1.324, kn60: 1.407, kn70: 1.43, kn80: 1.402, kn90: 1.329 },
  { displacement: 37, draft: 1.352, trim: 0, lcg: -0.416, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.31, kn20: 0.616, kn30: 0.916, kn40: 1.158, kn50: 1.316, kn60: 1.401, kn70: 1.425, kn80: 1.399, kn90: 1.328 },
  { displacement: 38, draft: 1.378, trim: 0, lcg: -0.428, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.31, kn20: 0.616, kn30: 0.913, kn40: 1.151, kn50: 1.308, kn60: 1.394, kn70: 1.42, kn80: 1.395, kn90: 1.326 },
  { displacement: 39, draft: 1.404, trim: 0, lcg: -0.439, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.31, kn20: 0.616, kn30: 0.909, kn40: 1.143, kn50: 1.3, kn60: 1.386, kn70: 1.414, kn80: 1.391, kn90: 1.325 },
  { displacement: 40, draft: 1.429, trim: 0, lcg: -0.45, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.311, kn20: 0.616, kn30: 0.906, kn40: 1.135, kn50: 1.292, kn60: 1.379, kn70: 1.409, kn80: 1.388, kn90: 1.324 },
  { displacement: 41, draft: 1.454, trim: 0, lcg: -0.461, tcg: 0, vcg: 0, kn0: 0.006, kn10: 0.311, kn20: 0.617, kn30: 0.902, kn40: 1.127, kn50: 1.283, kn60: 1.372, kn70: 1.403, kn80: 1.384, kn90: 1.322 },
  { displacement: 42, draft: 1.479, trim: 0, lcg: -0.471, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.311, kn20: 0.617, kn30: 0.897, kn40: 1.119, kn50: 1.274, kn60: 1.364, kn70: 1.397, kn80: 1.381, kn90: 1.321 },
  { displacement: 43, draft: 1.504, trim: 0, lcg: -0.481, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.311, kn20: 0.617, kn30: 0.893, kn40: 1.11, kn50: 1.265, kn60: 1.356, kn70: 1.392, kn80: 1.378, kn90: 1.32 },
  { displacement: 44, draft: 1.528, trim: 0, lcg: -0.49, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.312, kn20: 0.617, kn30: 0.889, kn40: 1.102, kn50: 1.256, kn60: 1.349, kn70: 1.386, kn80: 1.374, kn90: 1.319 },
  { displacement: 45, draft: 1.553, trim: 0, lcg: -0.499, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.312, kn20: 0.617, kn30: 0.884, kn40: 1.093, kn50: 1.247, kn60: 1.341, kn70: 1.38, kn80: 1.371, kn90: 1.318 },
  { displacement: 46, draft: 1.577, trim: 0, lcg: -0.507, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.312, kn20: 0.617, kn30: 0.879, kn40: 1.085, kn50: 1.238, kn60: 1.333, kn70: 1.374, kn80: 1.367, kn90: 1.317 },
  { displacement: 47, draft: 1.602, trim: 0, lcg: -0.515, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.313, kn20: 0.616, kn30: 0.873, kn40: 1.076, kn50: 1.228, kn60: 1.325, kn70: 1.369, kn80: 1.364, kn90: 1.316 },
  { displacement: 48, draft: 1.626, trim: 0, lcg: -0.522, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.313, kn20: 0.615, kn30: 0.868, kn40: 1.068, kn50: 1.219, kn60: 1.317, kn70: 1.363, kn80: 1.361, kn90: 1.316 },
  { displacement: 49, draft: 1.65, trim: 0, lcg: -0.529, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.313, kn20: 0.614, kn30: 0.862, kn40: 1.059, kn50: 1.209, kn60: 1.309, kn70: 1.357, kn80: 1.358, kn90: 1.315 },
  { displacement: 50, draft: 1.674, trim: 0, lcg: -0.536, tcg: 0, vcg: 0, kn0: 0.005, kn10: 0.314, kn20: 0.612, kn30: 0.857, kn40: 1.05, kn50: 1.2, kn60: 1.301, kn70: 1.351, kn80: 1.354, kn90: 1.314 },
];

/**
 * Lấy giá trị KN tại một góc nghiêng cho trước bằng cách nội suy tuyến tính
 * giữa hai giá trị KN liền kề trong bảng (góc 0°, 10°, ..., 90°).
 */
export function interpolateKn(displacement: number, angleDeg: number): number | null {
  const row = KN_TABLE.find((r) => r.displacement === displacement);
  if (!row) return null;

  const knValues = [row.kn0, row.kn10, row.kn20, row.kn30, row.kn40, row.kn50, row.kn60, row.kn70, row.kn80, row.kn90];

  if (angleDeg <= 0) return knValues[0];
  if (angleDeg >= 90) return knValues[9];

  const index = Math.floor(angleDeg / 10);
  const t = (angleDeg - index * 10) / 10;
  return knValues[index] + (knValues[index + 1] - knValues[index]) * t;
}

/** Tìm hàng KN gần nhất với một khối lượng chiếm nước cho trước. */
export function findNearestKnRow(displacement: number): KnTableRow | null {
  if (KN_TABLE.length === 0) return null;
  return KN_TABLE.reduce((best, row) =>
    Math.abs(row.displacement - displacement) < Math.abs(best.displacement - displacement) ? row : best,
  );
}
