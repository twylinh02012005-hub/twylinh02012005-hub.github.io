import { mulberry32 } from '../utils/math';
import { tierCapacity } from './autoStow';
import { BAY_CENTERS, holdColumn, holdSlotFits, ROWS, rowsForBay, STACK_LIMITS, type CargoContainer, type CargoZone, type PortId } from './stowage';
import { TANKS, totalCapacity } from './tanks';

/** Cảng xếp hàng của mô hình. Hàng có cảng xếp khác là hàng quá cảnh, đã nằm trên tàu khi cập cầu. */
export const HOME_PORT = 'Cát Lái';

export interface ScenarioInfo {
  id: string;
  title: string;
  goal: string;
  /** Phương án cố ý xếp sai: lỗi và cách sửa, dùng cho cảnh báo. Bỏ trống: phương án đạt mọi mục. */
  wrong?: string;
}

/** Phương án xếp dỡ hoàn chỉnh (sơ đồ bay và mức két). Phương án sai có `wrong` và tên bắt đầu bằng "Sai:". */
export const SCENARIOS = [
  {id:'ballast', title:'Tàu chạy dằn, chưa có hàng', goal:'Bắt đầu với tàu rỗng. Theo dõi mớn mũi, mớn lái và GM khi thêm lô hàng đầu tiên.'},
  {id:'good', title:'Xếp cân bằng theo cảng dỡ', goal:'Hai mạn có tải bằng nhau, hàng boong thấp dần về mũi. Dùng phương án này làm mốc so sánh.'},
  {id:'deadweight', title:'Điều kiện tải giới hạn theo trọng tải', goal:'Hàng nặng, trung bình 18 t/TEU. Nhiều chồng trong hầm chạm giới hạn tải khi tàu mới dùng khoảng hai phần ba chỗ. Tàu không cần nước dằn; theo dõi GM và mômen uốn.'},
  {id:'cubic', title:'Điều kiện tải giới hạn theo dung tích', goal:'Hàng nhẹ và container rỗng, trung bình 5 t/TEU. Hàng boong chạm giới hạn tầm nhìn khi mớn còn thấp, nên két đáy và két mạn được bơm đầy để đủ mớn.'},
  {id:'partial', title:'Điều kiện tải một phần', goal:'Tàu chở ba tầng hầm và một tầng boong hàng nhẹ, còn nhiều chỗ trống. Bốn két đáy bơm đầy để giữ mớn và độ chúi.'},
  {id:'nearfull', title:'Điều kiện gần toàn tải', goal:'Hầm kín, hàng boong cao gần tới giới hạn tầm nhìn, mớn khoảng 8 m so với mớn thiết kế 8,6 m. Theo dõi GM, tầm nhìn và mômen uốn.'},
  {id:'multiport', title:'Điều kiện khai thác đa cảng', goal:'Tàu tới Cát Lái đã có hàng quá cảnh đi Hồng Kông ở đáy hầm. Cẩu xếp thêm hàng Hải Phòng và Đà Nẵng lên trên, sau đó dỡ lần lượt ba cảng mà không phải đảo chuyển.'},
  {id:'topheavy', title:'Sai: Trọng tâm quá cao, GM âm', goal:'Hàng nặng nằm trên boong, hàng nhẹ nằm trong hầm. So sánh KG và GM với phương án cân bằng.',
    wrong:'GM âm nên tàu mất ổn định, không đạt tiêu chí IMO 2.2 và thời tiết QCVN 21. Chuyển hàng nặng từ boong xuống hầm.'},
  {id:'list', title:'Sai: Lệch tải ngang, tàu nghiêng mạn phải', goal:'Hàng nặng nằm trên boong và mạn phải cao hơn mạn trái một tầng. Theo dõi GM, TCG và đường cong GZ khi chuyển hàng xuống hầm và sang mạn trái.',
    wrong:'Tàu nghiêng về mạn phải và mất ổn định, không đạt tiêu chí IMO 2.2 và thời tiết QCVN 21. Chia đều hàng boong cho hai mạn và chuyển hàng nặng xuống hầm.'},
  {id:'head', title:'Sai: Lệch tải dọc, tàu chúi mũi', goal:'Hàng dồn về phía mũi, hai bay lái để trống, hàng nặng nằm trên boong. So sánh mớn mũi, mớn lái và GM khi chuyển hàng về lái và xuống hầm.',
    wrong:'Tàu chúi mũi, mớn mũi vượt mớn thiết kế và GM âm, không đạt tiêu chí IMO 2.2 và thời tiết QCVN 21. Chuyển hàng về các bay phía lái và đưa hàng nặng xuống hầm.'},
  {id:'hog', title:'Sai: Mômen uốn vồng vượt giới hạn', goal:'Hàng dồn về hai đầu tàu, giữa tàu trống, hàng nặng nằm trên boong. Xem phân bố tải trong tab Sức bền dọc và so sánh GM với phương án cân bằng.',
    wrong:'Mômen vồng vượt giới hạn tham chiếu và GM âm, không đạt tiêu chí IMO 2.2 và thời tiết QCVN 21. Xếp hàng vào các bay giữa tàu và đưa hàng nặng xuống hầm.'},
  {id:'vis', title:'Sai: Hàng boong che tầm nhìn buồng lái', goal:'Hàng boong xếp cao tới năm tầng, hầm chỉ có hàng nhẹ. Theo dõi vùng khuất trước mũi và GM khi hạ dần số tầng.',
    wrong:'Hàng boong che hết mặt biển trước mũi và làm GM âm, không đạt tiêu chí IMO 2.2 và thời tiết QCVN 21. Hạ thấp các chồng trên boong, chuyển hàng xuống hầm.'},
  {id:'fsm', title:'Sai: Két dằn lưng chừng, mặt thoáng lớn', goal:'Két đáy, két đỉnh mạn, két mũi và két lái đều chỉ đầy một nửa, hàng nặng nằm trên boong. So sánh hiệu chỉnh mặt thoáng FSC và GM khi bơm đầy bốn két đáy.',
    wrong:'Mặt thoáng trong các két lưng chừng làm GM giảm thêm và GM âm, không đạt tiêu chí IMO 2.2 và thời tiết QCVN 21. Bơm đầy bốn két đáy, bơm cạn các két dằn còn lại.'},
] as const satisfies readonly ScenarioInfo[];

export type ScenarioId = typeof SCENARIOS[number]['id'];

function tankPreset(id: ScenarioId) {
  const fills: Record<string,number> = {};
  // Tàu không hàng: các két dùng đến đều bơm đầy (không có mặt thoáng), chọn để mớn lái ngập hết
  // chân vịt (đỉnh cánh cao PROPELLER_TOP trên ki), chúi lái dưới 1,5% Lpp và mômen vồng còn xa giới hạn.
  const ballastPreset: Record<string, number> = {
    db1: 1, db2: 1, db3: 1, db4: 1, 'sb-p2': 1, 'sb-s2': 1, 'sb-p3': 1, 'sb-s3': 1, aftpeak: 1,
  };
  let volume = 0;
  for (const tank of TANKS) {
    const key = tank.id;
    if (tank.group === 'Nước dằn') {
      let fill = 0;
      if (id === 'ballast') fill = ballastPreset[key] ?? 0;
      else if (plans[id].slack) fill = key.startsWith('sb-') ? 0 : .5;
      else if (plans[id].tanks?.includes(key)) fill = 1;
      else if (plans[id].halfWings && key.startsWith('wing-')) fill = .5;
      fills[key] = fill;
      volume += fill * tank.capacity;
    } else if (key.startsWith('fo-')) fills[key] = .75;
    else if (key.startsWith('fw-')) fills[key] = .7;
  }
  return {tankFills:fills, ballastFill:volume / totalCapacity('Nước dằn')};
}

export const scenarioTitle = (id: ScenarioId): string => SCENARIOS.find((s) => s.id === id)!.title;

/** Phần cảnh báo của kịch bản; undefined khi phương án đúng. */
export const scenarioWarning = (id: string | null | undefined): string | undefined =>
  (SCENARIOS.find((s) => s.id === id) as ScenarioInfo | undefined)?.wrong;

type CargoCase = Exclude<ScenarioId,'ballast'>;
interface CargoPlan extends Record<CargoZone,[number,number]> {
  /** Số tầng boong từ Bay 30 (lái) đến Bay 02 (mũi). Thấp dần về mũi để giữ tầm nhìn buồng lái. */
  deckTiers: number[];
  /** Số tầng hầm được dùng, tính từ đáy. Bỏ trống: xếp kín hầm. */
  holdTiers?: number;
  /** Mức tăng tải mỗi bay về phía lái (âm: về phía mũi), giữ tàu gần cân bằng dọc. */
  aftward?: number;
  /** Các két dằn bơm đầy (đầy hẳn nên không có mặt thoáng). Bỏ trống: không dằn. */
  tanks?: string[];
  /** Hai két đỉnh mạn bơm nửa két. */
  halfWings?: boolean;
  /** Tầng cao nhất trong hầm của hàng Hồng Kông và Hải Phòng; hàng phía trên dỡ tại Đà Nẵng. */
  holdPorts?: [number, number];
  /** Số tầng hầm dưới cùng là hàng quá cảnh, đã có trên tàu khi cập cảng xếp. */
  transitTiers?: number;
  /** Các mục dưới đây chỉ dùng cho phương án cố ý xếp sai. */
  emptyBays?: number[];
  /** Két đáy, đỉnh mạn, mũi và lái đều đầy một nửa. */
  slack?: boolean;
  /** Số tầng boong bên mạn trái ít hơn mạn phải. */
  portDeckLower?: number;
  /** Boong chỉ xếp 20 ft: mỗi ô hai container nên tải trên cao lớn mà không cần xếp nhiều tầng. */
  deck20?: boolean;
}
const DOUBLE_BOTTOM = ['db1','db2','db3','db4'];
const plans: Record<CargoCase,CargoPlan> = {
  // Để trống két đáy hầm 4 giảm mômen võng ở nửa lái và giữ tàu gần cân bằng dọc.
  good: {hold:[13.3,22.8], deck:[7.6,14.25], deckTiers:[3,3,3,2,2,2,2,1], aftward:.1, tanks:['db1','db2','db3'], halfWings:true},
  deadweight: {hold:[24,28], deck:[19,23], deckTiers:[2,2,2,2,1,1,1,1], aftward:.08},
  // Hàng nhẹ làm tàu nổi cao, nên dằn đầy két đáy và két mạn để đủ mớn và giữ tầm nhìn.
  cubic: {hold:[5,11], deck:[2.5,5], deckTiers:[3,3,3,2,2,2,2,2], aftward:.05,
    tanks:[...DOUBLE_BOTTOM,'sb-p1','sb-s1','sb-p2','sb-s2','sb-p3','sb-s3','sb-p4','sb-s4']},
  partial: {hold:[10,18], deck:[5,8], deckTiers:[1,1,1,1,1,1,1,1], holdTiers:3, holdPorts:[0,1], aftward:.05, tanks:DOUBLE_BOTTOM},
  nearfull: {hold:[18,25], deck:[9,15], deckTiers:[3,3,3,2,2,2,2,2], aftward:.06, tanks:['db2','db3']},
  multiport: {hold:[11,21], deck:[6,10], deckTiers:[2,2,2,2,1,1,1,1], holdPorts:[1,3], aftward:.05, tanks:DOUBLE_BOTTOM, transitTiers:2},
  // Các phương án sai: hàng nặng trên boong, hầm nhẹ và không dằn đáy nên GM âm, trượt cả IMO 2.2 lẫn thời tiết QCVN 21.
  // Mỗi phương án thêm một lỗi riêng.
  topheavy: {hold:[3,5], deck:[22,26], deckTiers:[3,3,3,2,2,2,2,1], aftward:-.04, deck20:true, tanks:['wing-p','wing-s','forepeak']},
  list: {hold:[5,8], deck:[26,28], deckTiers:[3,3,3,3,2,2,2,2], aftward:-.03, deck20:true, portDeckLower:1, tanks:['wing-p','wing-s','forepeak']},
  head: {hold:[2,4], deck:[24,27], deckTiers:[0,0,3,3,3,3,3,3], emptyBays:[0,1], deck20:true, tanks:['wing-p','wing-s','forepeak']},
  hog: {hold:[3,5], deck:[27,30], deckTiers:[3,3,2,0,0,2,3,3], aftward:.02, emptyBays:[3,4], deck20:true, tanks:['wing-p','wing-s','forepeak','aftpeak']},
  vis: {hold:[4,8], deck:[10,13], deckTiers:[3,4,5,5,5,5,4,3], deck20:true, tanks:['wing-p','wing-s']},
  // Bơm đầy két đáy và bơm cạn các két khác thì cùng lô hàng này đạt mọi mục.
  fsm: {hold:[3,5], deck:[25,28], deckTiers:[3,3,2,2,2,2,2,1], deck20:true, slack:true},
};

function makeStacks(id: CargoCase) {
  const random = mulberry32(11);
  const plan = plans[id];
  const cargo: CargoContainer[] = [];
  const [farTop, midTop] = plan.holdPorts ?? [1, Infinity];
  // Hầm đã có hàng Đà Nẵng thì cả boong phía trên phải dỡ tại Đà Nẵng.
  const deckBase: PortId = Number.isFinite(midTop) ? 'danang' : 'haiphong';
  for (const zone of ['hold','deck'] as const) {
    const [low,high] = plan[zone];
    for (const bay of BAY_CENTERS.keys()) {
      if (plan.emptyBays?.includes(bay)) continue;
      const [first,last] = rowsForBay(bay,zone);
      const levels = zone === 'hold' ? Math.min(tierCapacity(bay,zone), plan.holdTiers ?? Infinity) : plan.deckTiers[bay];
      for (let left=first; left<ROWS/2; left++) {
        const right = ROWS-1-left;
        if (right>last) continue;
        const rows = [left,right];
        const portEnd = zone === 'deck' ? levels - (plan.portDeckLower ?? 0) : levels;
        // Cả chồng dùng cùng cỡ để hai nửa có mặt đỡ ngang nhau.
        let feet: 20 | 40 = random() < .55 ? 40 : 20;
        if (zone === 'deck' && plan.deck20) feet = 20;
        // Hầm sát mũi: hai nửa bay có đáy chồng khác nhau, chỉ xếp được 20 ft.
        if (zone === 'hold' && !holdColumn(bay,left) && holdColumn(bay,left,'stern')) feet = 20;
        const halves = feet === 20 ? ['bow','stern'] as const : [undefined];
        for (const half of halves) {
          // Đáy của từng nửa bay có thể bắt đầu ở tầng khác nhau tại mũi/lái.
          const base = zone === 'hold' ? holdColumn(bay,left,half)?.[0] : 0;
          if (base === undefined) continue;
          const end = levels;
          const start = cargo.length;
          for (let tier=base; tier<end; tier++) {
            const port: PortId = zone === 'deck' ? (tier ? 'danang' : deckBase) : tier <= farTop ? 'hongkong' : tier <= midTop ? 'haiphong' : 'danang';
            if (zone === 'hold' && !holdSlotFits(bay,left,tier,half)) continue;
            const fraction = (end-tier-1+random())/Math.max(1,end);
            const trimFactor = 1 + (plan.aftward ?? 0)*(3.5-bay);
            const tonnes = (low + (high-low)*fraction) * (feet===40 ? 1.25 : 1) * trimFactor;
            const weight = Math.round(Math.min(30.4,tonnes)*10)/10;
            const shade = Math.floor(random()*4);
            for (const row of tier < portEnd ? rows : [right]) cargo.push({
              id:cargo.length+1, bay,row,zone,tier,feet,half,port,weight,shade,
              origin: zone === 'hold' && tier < (plan.transitTiers ?? 0) ? 'Singapore' : HOME_PORT,
            });
          }
          // Chồng quá tải thì giảm đều cả chồng, giữ nguyên thứ tự nặng dưới nhẹ trên.
          const stack = cargo.slice(start);
          const load = stack.reduce((sum,c) => sum+(c.row===right ? c.weight : 0), 0) / (feet===40 ? 2 : 1);
          if (load > STACK_LIMITS[zone]) {
            for (const c of stack) c.weight = Math.floor(c.weight*STACK_LIMITS[zone]/load*10)/10;
          }
        }
      }
    }
  }
  return cargo;
}

export function buildScenario(id: ScenarioId) {
  const containers = id === 'ballast' ? [] : makeStacks(id);
  return {containers, ...tankPreset(id), density:1.025};
}
