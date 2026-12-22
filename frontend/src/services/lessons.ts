import {
  autoStow,
  generateCargo,
  type AutoStowOptions,
  type Booking,
  type StowStrategy,
} from './autoStow';
import type { CargoContainer } from './stowage';
import { stowBase } from './loadingStability';

/**
 * Bài học (kịch bản) xếp dỡ thiết lập sẵn. Mỗi bài dựng một trạng thái tải
 * (danh sách container, mức nước dằn, tỷ trọng nước) và nêu rõ mục tiêu,
 * thông số cần quan sát và câu hỏi gợi mở.
 */

export interface LessonSetup {
  containers: CargoContainer[];
  ballastFill: number;
  density: number;
}

export interface Lesson {
  id: string;
  title: string;
  goal: string;
  watch: string[];
  tasks: string[];
  /** Công thức trọng tâm của bài (KaTeX). */
  formula: string;
  build: () => LessonSetup;
}

export const STANDARD_BOOKINGS: Booking[] = [
  { port: 'danang', count: 150, minWeight: 8, maxWeight: 24 },
  { port: 'haiphong', count: 160, minWeight: 8, maxWeight: 26 },
  { port: 'hongkong', count: 170, minWeight: 6, maxWeight: 26 },
];

/** Xếp tự động với phần nền (tàu không + dằn + tiêu hao) ứng với mức dằn của bài. */
function stow(
  bookings: Booking[],
  strategy: StowStrategy,
  seed: number,
  ballastFill: number,
  extra: Partial<AutoStowOptions> = {},
): CargoContainer[] {
  return autoStow(generateCargo(bookings, seed), {
    strategy,
    ...stowBase(ballastFill),
    ...extra,
  }).containers;
}

export const LESSONS: Lesson[] = [
  {
    id: 'ballast',
    title: 'Bài 1 — Tàu chạy dằn (không hàng)',
    goal: 'Hiểu trạng thái nhẹ tải: Δ nhỏ, mớn nhỏ, KM lớn → GM lớn, tàu "cứng", chu kỳ lắc ngắn.',
    watch: ['Δ, T_M, T_A, T_F', 'GM₀ và chu kỳ lắc T_φ', 'Diện tích hứng gió A lớn khi mạn khô cao'],
    tasks: [
      'Tăng nước dằn 90% → 100% (bơm két mũi 620 m³): độ chúi đổi bao nhiêu? Kiểm tra δt = w·(x − LCF)/(100·MCTC).',
      'So sánh T_φ = 2CB/√GM với bài 3.',
    ],
    formula: 'T_\\varphi = \\dfrac{2\\,C\\,B}{\\sqrt{GM_0}}',
    build: () => ({ containers: [], ballastFill: 0.9, density: 1.025 }),
  },
  {
    id: 'standard',
    title: 'Bài 2 — Đầy hàng, xếp chuẩn theo cảng & khối lượng',
    goal: 'Xếp 480 FEU cho 3 cảng: cảng dỡ sau nằm dưới, nặng dưới nhẹ trên, cân bằng mạn và chúi.',
    watch: ['KG, GM₀ ≥ 0,15 m', 'Độ chúi gần 0, nghiêng ≈ 0°', 'Các tiêu chí IMO 2.2 và thời tiết 2.3'],
    tasks: [
      'Mở Bay Plan: kiểm tra mã BBRRTT của một container Hải Phòng trong hầm.',
      'Dỡ một container nặng ở tầng 82 rồi xem bảng "Ảnh hưởng thao tác".',
    ],
    formula: 'KG = \\dfrac{\\sum w_i\\,z_i}{\\Delta}',
    build: () => ({
      containers: stow(STANDARD_BOOKINGS, 'port-tier', 21, 0.35),
      ballastFill: 0.35,
      density: 1.025,
    }),
  },
  {
    id: 'heavy-top',
    title: 'Bài 3 — Sai: Hàng nặng xếp trên cao',
    goal: 'Cùng lô hàng như bài 2 nhưng xếp nhẹ dưới, nặng trên: KG tăng, GM₀ giảm, GZ và diện tích giảm.',
    watch: ['KG tăng bao nhiêu so với bài 2?', 'GM₀, GZ max, diện tích 0–30°', 'Chu kỳ lắc dài ra'],
    tasks: ['Tính ΔKG = Σw·Δz/Δ bằng tay cho 10 container đổi chỗ, so với kết quả máy.'],
    formula: 'GG_1 = \\dfrac{w\\,(z_2 - z_1)}{\\Delta}',
    build: () => ({
      containers: stow(STANDARD_BOOKINGS, 'heavy-top', 21, 0.2),
      ballastFill: 0.2,
      density: 1.025,
    }),
  },
  {
    id: 'list',
    title: 'Bài 4 — Sai: Hàng lệch mạn, tàu nghiêng',
    goal: 'Hàng dồn về mạn phải: TCG ≠ 0 sinh góc nghiêng tĩnh φ = arctan(TCG/GM₀).',
    watch: ['TCG và góc nghiêng φ', 'GZ bị giảm một lượng TCG·cosφ', 'Tiêu chí thời tiết φ₀'],
    tasks: [
      'Dùng chế độ "Di chuyển" chuyển container từ hàng lẻ (mạn phải) sang hàng chẵn (mạn trái) đến khi φ < 0,5°.',
      'Kiểm tra: tanφ₁ = w·d/(Δ·GM) cho mỗi lần di chuyển.',
    ],
    formula: '\\tan\\varphi = \\dfrac{TCG}{GM_0} = \\dfrac{\\sum w_i\\,y_i}{\\Delta\\,GM_0}',
    build: () => ({
      containers: stow(STANDARD_BOOKINGS.map((b) => ({ ...b, count: Math.round(b.count * 0.22) })), 'port-tier', 33, 0.45, { sideBias: 'starboard' }),
      ballastFill: 0.45,
      density: 1.025,
    }),
  },
  {
    id: 'trim',
    title: 'Bài 5 — Sai: Hàng dồn về mũi, tàu chúi mũi',
    goal: 'LCG nằm trước LCB tạo mômen chúi Δ·(LCG − LCB), tàu chúi mũi: T_F > T_A.',
    watch: ['LCG, LCB, LCF, MCTC', 'Độ chúi t và mớn mũi/lái', 'Nước dằn két mũi ảnh hưởng ra sao'],
    tasks: [
      'Di chuyển hàng từ Bay 02–06 về Bay 18–22; mỗi lần quan sát δt = w·d/(100·MCTC).',
      'Giảm nước dằn: két mũi bơm sau cùng nên rút trước — chúi mũi giảm.',
    ],
    formula: 't = \\dfrac{\\Delta\\,(LCB - LCG)}{100\\,MCTC}',
    build: () => ({
      containers: stow(STANDARD_BOOKINGS.map((b) => ({ ...b, count: Math.round(b.count * 0.5) })), 'weight', 44, 1, { longBias: 'fwd' }),
      ballastFill: 1,
      density: 1.025,
    }),
  },
  {
    id: 'free-surface',
    title: 'Bài 6 — Két dằn lưng chừng, hiệu chỉnh mặt thoáng',
    goal: 'Két đáy đang bơm dở có mặt thoáng rộng → GM giảm một lượng FSC = Σρ·i/Δ.',
    watch: ['Bảng két: két nào "lưng chừng"', 'ΣFSM, FSC, GM rắn và GM₀', 'i = l·b³/(12·n²) — vách dọc chia n ngăn'],
    tasks: [
      'Đổi nước dằn 10% → 16% (két đáy hầm 4 vừa đầy): FSC và GM₀ thay đổi ra sao?',
      'Vì sao két đáy có sống đáy giữa (n = 2) có FSM chỉ bằng 1/4 két liền?',
    ],
    formula: 'FSC = \\dfrac{\\sum \\rho_l\\, i_x}{\\Delta},\\quad i_x = \\dfrac{l\\,b^3}{12\\,n^2}',
    build: () => ({
      containers: stow(STANDARD_BOOKINGS.map((b) => ({ ...b, count: Math.round(b.count * 0.6) })), 'port-tier', 55, 0.1),
      ballastFill: 0.1,
      density: 1.025,
    }),
  },
  {
    id: 'fresh-water',
    title: 'Bài 7 — Vào vùng nước ngọt',
    goal: 'Cùng Δ nhưng ρ giảm → ∇ = Δ/ρ tăng, tàu chìm sâu thêm FWA = Δ/(4·TPC) (mm).',
    watch: ['Mớn trung bình trước/sau khi đổi ρ', 'TPC và FWA', 'GM thay đổi nhẹ vì KB, BM đổi'],
    tasks: ['Đổi vùng nước 1,025 → 1,000 trong cửa sổ "Ổn định khi xếp dỡ" và tính FWA bằng tay.'],
    formula: 'FWA = \\dfrac{\\Delta}{4\\,TPC}\\ (\\text{mm})',
    build: () => ({
      containers: stow(STANDARD_BOOKINGS, 'port-tier', 21, 0.35),
      ballastFill: 0.35,
      density: 1,
    }),
  },
  {
    id: 'voyage',
    title: 'Bài 8 — Chuyến đi 3 cảng, dỡ tuần tự',
    goal: 'Mỗi cảng một khu bay. Dỡ lần lượt Đà Nẵng → Hải Phòng → Hồng Kông và theo dõi ổn định sau từng cảng.',
    watch: ['Δ, mớn giảm sau mỗi cảng', 'Chúi thay đổi vì hàng mỗi cảng nằm ở khu bay khác nhau', 'GM₀ tăng hay giảm?'],
    tasks: [
      'Bấm "Dỡ hàng tại cảng" lần lượt cho từng cảng trong mục Cập cảng.',
      'Mỗi lần dỡ, đối chiếu kết quả gần đúng (công thức) và chính xác trong "Ảnh hưởng thao tác".',
    ],
    formula: 'KG_1 = \\dfrac{\\Delta\\,KG - w\\,z_w}{\\Delta - w}',
    build: () => ({
      containers: stow(STANDARD_BOOKINGS, 'port-bay', 66, 0.3),
      ballastFill: 0.3,
      density: 1.025,
    }),
  },
  {
    id: 'practical-plan',
    title: 'Bài 11 — Phương án xếp dỡ hợp lý',
    goal: 'Xếp 300 container để dỡ lần lượt tại Đà Nẵng, Hải Phòng và Hồng Kông. Hạn chế đảo chuyển và theo dõi độ nghiêng sau mỗi cảng.',
    watch: ['Số container bị đè và số trường hợp nặng trên nhẹ', 'GM, độ nghiêng và độ chúi trước và sau khi dỡ hàng'],
    tasks: [
      'Mở Xếp tự động, ghi lại số container bị đè và GM của phương án ban đầu.',
      'Giữ nguyên danh sách hàng và seed, thử xếp theo khối lượng. So sánh số container phải đảo chuyển ở Đà Nẵng.',
      'Nạp lại bài, dỡ lần lượt theo thứ tự ba cảng và ghi lại độ nghiêng, độ chúi và GM sau mỗi lần dỡ.',
    ],
    formula: 'GM_0 = KM_T - (KG + FSC)',
    build: () => ({
      // Phân khu theo cảng dỡ: các bay liền nhau cùng cảng, giảm khoảng trống
      // và tránh phải đảo chuyển container khi dỡ theo thứ tự cảng.
      containers: stow(STANDARD_BOOKINGS.map(b => ({ ...b, count: b.count - 60 })), 'port-tier', 21, 0.35),
      ballastFill: 0.35,
      density: 1.025,
    }),
  },
];
