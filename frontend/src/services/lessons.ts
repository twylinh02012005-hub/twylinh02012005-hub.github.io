import {
  autoStow,
  containerCapacity,
  generateCargo,
  levelCapacity,
  type AutoStowOptions,
  type Booking,
  type StowStrategy,
} from './autoStow';
import { buildScenario, scenarioTitle, scenarioWarning, type ScenarioId } from './scenarios';
import type { CargoContainer } from './stowage';
import { stowBase } from './loadingStability';
import { ballastFills, ballastFraction, type TankLoading } from './tanks';

/**
 * Bài học (kịch bản) xếp dỡ thiết lập sẵn. Mỗi bài dựng một trạng thái tải
 * (danh sách container, mức nước dằn, tỷ trọng nước) và nêu rõ mục tiêu,
 * thông số cần quan sát và câu hỏi gợi mở.
 */

export interface LessonSetup {
  containers: CargoContainer[];
  ballastFill: number;
  /** Mức đầy từng két; bỏ trống thì phân bổ ballastFill theo thứ tự bơm mặc định. */
  tankFills?: Record<string, number>;
  density: number;
  /** Danh sách hàng của bài; bỏ trống thì dùng STANDARD_BOOKINGS với số lượng thực xếp. */
  bookings?: Booking[];
}

export interface Lesson {
  id: string;
  title: string;
  goal: string;
  /** Bài cố ý xếp sai: lỗi và cách sửa, dùng cho cảnh báo. */
  wrong?: string;
  watch: string[];
  tasks: string[];
  /** Công thức trọng tâm của bài (KaTeX). */
  formula: string;
  build: () => LessonSetup;
}

/** Cảng càng xa hàng càng nặng, nên hàng nặng nằm dưới mà vẫn đúng thứ tự dỡ. */
const byPort = (danang: number, haiphong: number, hongkong: number): Booking[] => [
  { port: 'danang', count: danang, minWeight: 8, maxWeight: 14 },
  { port: 'haiphong', count: haiphong, minWeight: 14, maxWeight: 18 },
  { port: 'hongkong', count: hongkong, minWeight: 18, maxWeight: 24 },
];

/** Số hàng mỗi cảng lấp kín trọn tầng: Hồng Kông 02–04, Hải Phòng 06–08, Đà Nẵng tầng hầm 10 và tầng boong 82. */
export const STANDARD_BOOKINGS: Booking[] = byPort(
  levelCapacity('hold', [4]) + levelCapacity('deck', [0]), levelCapacity('hold', [2, 3]), levelCapacity('hold', [0, 1]));

/** Kết quả xếp tự động không đổi và mất vài trăm mili giây, nên mỗi bài chỉ tính một lần. */
const once = <T,>(make: () => T): (() => T) => {
  let value: T | undefined;
  return () => (value ??= make());
};
/** Kín hầm và một tầng boong của các bay đã chọn. */
const fullBays = (inBay: (bay: number) => boolean) => levelCapacity('hold', [0, 1, 2, 3, 4], inBay) + levelCapacity('deck', [0], inBay);
/** Bài 10: mỗi cảng đầy hầm và một tầng boong của một khu bay (Đà Nẵng Bay 22–30, Hải Phòng Bay 14–18, Hồng Kông Bay 02–10), nên hàng Hồng Kông ở mũi nhẹ hơn, để tàu không chúi mũi sau khi dỡ Đà Nẵng ở phía lái. */
const VOYAGE_BOOKINGS: Booking[] = [
  { port: 'danang', count: fullBays((bay) => bay <= 2), minWeight: 8, maxWeight: 18 },
  { port: 'haiphong', count: fullBays((bay) => bay === 3 || bay === 4), minWeight: 10, maxWeight: 24 },
  { port: 'hongkong', count: fullBays((bay) => bay >= 5), minWeight: 5, maxWeight: 18 },
];

/** Xếp tự động với phần nền (tàu không + dằn + tiêu hao) ứng với mức dằn của bài. */
function stow(
  bookings: Booking[],
  strategy: StowStrategy,
  seed: number,
  ballastFill: TankLoading,
  extra: Partial<AutoStowOptions> = {},
): CargoContainer[] {
  return autoStow(generateCargo(bookings, seed), {
    strategy,
    ...stowBase(ballastFill),
    ...extra,
  }).containers;
}

/** Bài 11: tàu chở nhiều nhất mà boong chưa che tầm nhìn. Xếp lớp theo tuyến: Hồng Kông tầng 02–04, Hải Phòng tầng 06–10 và tầng boong 82, Đà Nẵng từ tầng boong 84 trở lên. */
const PRACTICAL_PORTS = [levelCapacity('hold', [2, 3, 4]) + levelCapacity('deck', [0]), levelCapacity('hold', [0, 1])] as const;
const PRACTICAL_BOOKINGS = byPort(containerCapacity(true) - PRACTICAL_PORTS[0] - PRACTICAL_PORTS[1], ...PRACTICAL_PORTS);
const total = (bookings: Booking[]) => bookings.reduce((sum, b) => sum + b.count, 0);
const ballast = (tanks: Record<string, number>) => {
  const tankFills = { ...ballastFills(0), ...tanks };
  return { tankFills, ballastFill: ballastFraction(tankFills) };
};
/** Ba két đáy giữa và lái đầy: tàu ít chúi khi đủ hàng, và vẫn đạt tầm nhìn sau khi dỡ hết hàng. */
const LEVEL_BALLAST = ballast({ db2: 1, db3: 1, db4: 1 });
/** Bài 10: khu bay mỗi cảng tách nhau nên dồn nước dằn về giữa và lái để tàu đạt sau cả ba cảng. */
const VOYAGE_BALLAST = ballast({ db3: 1, db4: 1, 'sb-p3': 1, 'sb-s3': 1, 'sb-p4': 1, 'sb-s4': 1 });

/** Bài xếp sai lấy tên, cảnh báo và sơ đồ hàng từ kịch bản "Sai:" cùng loại, để hai danh sách luôn khớp nhau. */
const fromScenario = (id: ScenarioId, number: number) => ({
  title: `Bài ${number} — ${scenarioTitle(id)}`,
  wrong: scenarioWarning(id),
  build: () => buildScenario(id),
});

/** Lô hàng dùng chung của bài 2 và bài 9. */
const standardCargo = once(() => stow(STANDARD_BOOKINGS, 'port-tier', 21, LEVEL_BALLAST.tankFills, { withinLimits: true }));

export const LESSONS: Lesson[] = [
  {
    id: 'ballast',
    title: 'Bài 1 — Tàu chạy dằn (không hàng)',
    goal: 'Hiểu trạng thái nhẹ tải: Δ nhỏ, mớn nhỏ, KM lớn → GM lớn, tàu "cứng", chu kỳ lắc ngắn.',
    watch: ['Δ, T_M, T_A, T_F', 'GM₀ và chu kỳ lắc T_φ', 'Diện tích hứng gió A lớn khi mạn khô cao'],
    tasks: [
      'Tăng nước dằn 90% → 100% (bơm đầy két đỉnh mạn và két mũi, khoảng 830 m³): độ chúi đổi bao nhiêu? Kiểm tra δt = w·(x − LCF)/(100·MCTC).',
      'So sánh T_φ = 2CB/√GM với bài 2.',
    ],
    formula: 'T_\\varphi = \\dfrac{2\\,C\\,B}{\\sqrt{GM_0}}',
    build: () => ({ containers: [], ballastFill: 0.9, density: 1.025 }),
  },
  {
    id: 'standard',
    title: 'Bài 2 — Xếp chuẩn theo cảng và khối lượng',
    goal: `Xếp ${total(STANDARD_BOOKINGS)} container cho 3 cảng, kín năm tầng hầm và một tầng boong: cân bằng mạn và chúi, dỡ lần lượt từng cảng không phải đảo chuyển.`,
    watch: ['KG, GM₀ ≥ 0,15 m', 'Độ chúi gần 0, nghiêng ≈ 0°', 'Các tiêu chí IMO 2.2 và thời tiết QCVN 21'],
    tasks: [
      'Mở Mặt cắt bay trong Hồ sơ: kiểm tra mã BBRRTT của một container Hải Phòng trong hầm.',
      'Dỡ một container ở tầng trên cùng của chồng rồi xem bảng "Ảnh hưởng thao tác".',
    ],
    formula: 'KG = \\dfrac{\\sum w_i\\,z_i}{\\Delta}',
    build: () => ({
      containers: standardCargo(),
      ...LEVEL_BALLAST,
      density: 1.025,
    }),
  },
  {
    id: 'heavy-top',
    ...fromScenario('topheavy', 3),
    goal: 'Hàng nặng trên boong, hàng nhẹ trong hầm: KG cao hơn KM nên GM₀ âm. Tàu trượt mọi tiêu chí ổn định.',
    watch: ['KG, KM và GM₀ so với bài 2', 'Đường cong GZ nằm dưới trục 0', 'Các tiêu chí IMO 2.2 và thời tiết QCVN 21'],
    tasks: [
      'Bấm "Dỡ tại Đà Nẵng" trong mục Cập cảng (các tầng boong từ tầng 84 trở lên). KG giảm bao nhiêu, GM₀ đã dương và các tiêu chí đã đạt chưa?',
      'Nạp lại bài, tính bằng tay GG₁ khi đổi chỗ một container boong nặng w₁ với một container hầm nhẹ w₂: dùng w = w₁ − w₂.',
    ],
    formula: 'GG_1 = \\dfrac{w\\,(z_2 - z_1)}{\\Delta}',
  },
  {
    id: 'list',
    ...fromScenario('list', 4),
    goal: 'Khối lượng xếp đúng tầng nhưng boong mạn phải cao hơn mạn trái một tầng: TCG ≠ 0 nên tàu nghiêng φ = arctan(TCG/GM₀). GM₀ vẫn đủ và các tiêu chí ổn định vẫn đạt, nhưng góc nghiêng vượt 3°.',
    watch: ['TCG, GM₀ và góc nghiêng φ', 'GZ bị giảm một lượng TCG·cosφ', 'Mục góc nghiêng trong thẻ Kiểm tra an toàn, giới hạn 3°'],
    tasks: [
      'Tính bằng tay φ = arctan(TCG/GM₀) rồi so với góc nghiêng chương trình báo.',
      'Dùng chế độ "Di chuyển" chuyển một container boong từ mạn phải sang mạn trái và kiểm tra tanδφ = w·d/(Δ·GM₀).',
      'Nạp lại bài, bấm "Dỡ tại Đà Nẵng" trong mục Cập cảng. TCG và góc nghiêng còn bao nhiêu? Vì sao?',
    ],
    formula: '\\tan\\varphi = \\dfrac{TCG}{GM_0} = \\dfrac{\\sum w_i\\,y_i}{\\Delta\\,GM_0}\\quad (GM_0 > 0)',
  },
  {
    id: 'trim',
    ...fromScenario('head', 5),
    goal: 'Bay 30 để trống, két mũi và các két đáy phía mũi đầy: LCG nằm trước LCB tạo mômen chúi Δ·(LCG − LCB), T_F > T_A. GM₀ vẫn đủ nhưng mớn mũi vượt mớn thiết kế và chân vịt chưa ngập hết.',
    watch: ['LCG, LCB, LCF, MCTC', 'Độ chúi t, mớn mũi so với mớn thiết kế 8,60 m', 'Mớn lái so với đỉnh cánh chân vịt 5,75 m'],
    tasks: [
      'Di chuyển một container từ Bay 02 về Bay 30 và kiểm tra δt = w·d/(100·MCTC).',
      'Nạp lại bài, rút hết két mũi trong tab Két và nước dằn: mớn mũi và độ chúi giảm bao nhiêu, mục nào còn cảnh báo?',
      'Rút tiếp két đáy hầm 1 và bơm đầy két đáy hầm 4: tàu còn chúi mũi bao nhiêu? Vì sao vẫn phải chuyển hàng về Bay 30?',
    ],
    formula: 't = \\dfrac{\\Delta\\,(LCB - LCG)}{100\\,MCTC}',
  },
  {
    id: 'hog',
    ...fromScenario('hog', 6),
    goal: 'Hàng và nước dằn dồn về hai đầu tàu, Bay 14 và Bay 18 để trống: hai đầu nặng hơn lực nổi, giữa tàu nhẹ hơn, nên thân tàu bị uốn vồng. Tàu vẫn đạt mọi mục ổn định, chỉ mômen uốn vượt giới hạn.',
    watch: ['Đường mômen uốn và đường giới hạn trong tab Sức bền dọc', 'Mômen lớn nhất bằng bao nhiêu % giới hạn', 'GM₀ và các tiêu chí ổn định vẫn đạt'],
    tasks: [
      'Rút hết két mũi và két lái trong tab Két và nước dằn: mômen vồng giảm bao nhiêu? Vì sao?',
      'Nạp lại bài, bấm "Dỡ tại Đà Nẵng" trong mục Cập cảng: mômen vồng có giảm như khi rút hai két không?',
    ],
    formula: 'Q(x) = \\int_0^x (w - b)\\,dx,\\quad M(x) = \\int_0^x Q\\,dx',
  },
  {
    id: 'vis',
    ...fromScenario('vis', 7),
    goal: 'Hàng boong nhẹ nhưng cao tới năm tầng, cao ngang hoặc hơn tầm mắt ở buồng lái, nên không thấy mặt biển trước mũi. Tàu vẫn đạt mọi mục ổn định.',
    watch: ['Vùng khuất trước mũi trong thẻ Kiểm tra an toàn, giới hạn 300 m', 'Số tầng boong từng bay', 'GM₀ và các tiêu chí ổn định vẫn đạt'],
    tasks: [
      'Bấm "Dỡ tại Đà Nẵng" trong mục Cập cảng (các tầng boong từ tầng 84 trở lên). Vùng khuất còn bao nhiêu mét?',
      'Tính bằng tay tầm khuất X từ mắt người quan sát, với h_e là độ cao mắt, h_c là độ cao mép trên container so với mặt nước, d là khoảng cách ngang giữa hai điểm.',
    ],
    formula: 'X = \\dfrac{d\\,h_e}{h_e - h_c}\\quad (h_e > h_c)',
  },
  {
    id: 'free-surface',
    ...fromScenario('fsm', 8),
    goal: 'Két đáy, két đỉnh mạn, két mũi và két lái đều đầy một nửa. Nước chảy theo góc nghiêng nên GM giảm một lượng FSC = Σρ·i/Δ, GM₀ còn dưới 0,15 m. Cùng lô hàng đó, bơm đầy két đáy thì tàu đạt.',
    watch: ['Bảng két: két nào "lưng chừng"', 'ΣFSM, FSC, GM chưa hiệu chỉnh và GM₀', 'i = l·b³/(12·n²), vách dọc chia két thành n ngăn'],
    tasks: [
      'Trong tab Két và nước dằn, bơm đầy bốn két đáy, bơm cạn két đỉnh mạn, két mũi và két lái. FSC và GM₀ thay đổi ra sao, các tiêu chí đã đạt chưa?',
      'Vì sao két đáy có sống đáy giữa (n = 2) có FSM chỉ bằng 1/4 két liền?',
    ],
    formula: 'FSC = \\dfrac{\\sum \\rho_l\\, i_x}{\\Delta},\\quad i_x = \\dfrac{l\\,b^3}{12\\,n^2}',
  },
  {
    id: 'fresh-water',
    title: 'Bài 9 — Vào vùng nước ngọt',
    goal: 'Cùng Δ nhưng ρ giảm → ∇ = Δ/ρ tăng, tàu chìm sâu thêm FWA = Δ/(4·TPC) (mm).',
    watch: ['Mớn trung bình trước/sau khi đổi ρ', 'TPC và FWA', 'GM thay đổi nhẹ vì KB, BM đổi'],
    tasks: ['Đổi vùng nước 1,025 → 1,000 trong cửa sổ "Ổn định khi xếp dỡ" và tính FWA bằng tay.'],
    formula: 'FWA = \\dfrac{\\Delta}{4\\,TPC}\\ (\\text{mm})',
    build: () => ({
      containers: standardCargo(),
      ...LEVEL_BALLAST,
      density: 1,
    }),
  },
  {
    id: 'voyage',
    title: 'Bài 10 — Chuyến đi 3 cảng, dỡ tuần tự',
    goal: 'Mỗi cảng một khu bay, có hàng ở cả hầm và boong. Dỡ lần lượt Đà Nẵng → Hải Phòng → Hồng Kông và theo dõi ổn định sau từng cảng.',
    watch: ['Δ, mớn giảm sau mỗi cảng', 'Chúi thay đổi vì hàng mỗi cảng nằm ở khu bay khác nhau', 'GM₀ tăng hay giảm?'],
    tasks: [
      'Bấm nút "Dỡ tại…" lần lượt cho từng cảng trong mục Cập cảng.',
      'Mỗi lần dỡ, đối chiếu kết quả gần đúng (công thức) và chính xác trong "Ảnh hưởng thao tác".',
      'Dỡ xong cả ba cảng, phần mềm tự bơm nước dằn cho chuyến chạy không hàng. Mức dằn tăng bao nhiêu, mớn lái, độ chúi và vùng khuất trước mũi đổi ra sao?',
    ],
    formula: 'KG_1 = \\dfrac{\\Delta\\,KG - w\\,z_w}{\\Delta - w}',
    build: once(() => ({
      containers: stow(VOYAGE_BOOKINGS, 'port-bay', 66, VOYAGE_BALLAST.tankFills, { withinLimits: true }),
      bookings: VOYAGE_BOOKINGS,
      ...VOYAGE_BALLAST,
      density: 1.025,
    })),
  },
  {
    id: 'practical-plan',
    title: 'Bài 11 — Phương án xếp dỡ hợp lý',
    goal: `Xếp ${total(PRACTICAL_BOOKINGS)} container, kín hầm và kín boong tới giới hạn tầm nhìn. Cảng tới trước xếp ở trên: Hồng Kông dưới đáy hầm, Hải Phòng ở giữa, Đà Nẵng trên cùng. Tàu đạt mọi tiêu chí ổn định, kể cả sau khi dỡ từng cảng.`,
    watch: ['Số container trên boong và trong hầm', 'GM, độ nghiêng và độ chúi trước và sau khi dỡ hàng'],
    tasks: [
      'Ghi lại GM và số container trên boong của phương án ban đầu.',
      'Bơm cạn ba két đáy trong tab Két và nước dằn. GM và mớn thay đổi ra sao, phương án còn đạt không?',
      'Nạp lại bài, dỡ lần lượt theo thứ tự ba cảng và ghi lại độ nghiêng, độ chúi và GM sau mỗi lần dỡ.',
    ],
    formula: 'GM_0 = KM_T - (KG + FSC)',
    build: once(() => ({
      containers: stow(PRACTICAL_BOOKINGS, 'port-deck', 21, LEVEL_BALLAST.tankFills, { withinLimits: true }),
      bookings: PRACTICAL_BOOKINGS,
      ...LEVEL_BALLAST,
      density: 1.025,
    })),
  },
];
