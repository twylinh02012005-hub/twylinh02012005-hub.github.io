import { mulberry32 } from '../utils/math';
import { tierCapacity } from './autoStow';
import { BAY_CENTERS, holdColumn, holdSlotFits, ROWS, rowsForBay, type CargoContainer, type CargoZone, type PortId } from './stowage';
import { TANKS, totalCapacity } from './tanks';

export const SCENARIOS = [
  {id:'ballast', title:'Tàu chạy dằn, chưa có hàng', goal:'Bắt đầu với tàu rỗng. Theo dõi mớn mũi, mớn lái và GM khi thêm lô hàng đầu tiên.'},
  {id:'good', title:'Xếp cân bằng theo cảng dỡ', goal:'Hai mạn có tải bằng nhau. Hàng nặng ở hầm, hàng dỡ trước nằm trên. Dùng phương án này làm mốc so sánh.'},
  {id:'topheavy', title:'Sai: Hàng nặng trên boong', goal:'Tình huống cố ý sai để so sánh KG và GM với phương án cân bằng khi chuyển trọng lượng lên cao.'},
  {id:'list', title:'Sai: Xếp lệch mạn phải', goal:'Tình huống cố ý sai. Các chồng trên boong tập trung bên phải để kiểm tra góc nghiêng.'},
  {id:'fsm', title:'Két dằn đầy một nửa', goal:'Giữ nguyên hàng của phương án cân bằng. So sánh hiệu chỉnh mặt thoáng và GM khi các két dằn đều ở mức 50%.'},
  {id:'head', title:'Sai: Dồn hàng về mũi', goal:'Tình huống cố ý sai để so sánh mớn mũi và lái trước và sau khi chuyển hàng về lái.'},
  {id:'hog', title:'Sai: Dồn hàng hai đầu tàu', goal:'Tình huống cố ý sai để kiểm tra phân bố tải và mômen uốn trong tab Sức bền dọc.'},
  {id:'vis', title:'Sai: Chồng hàng che tầm nhìn', goal:'Tình huống cần khắc phục. Xếp cao hàng trên boong làm che tầm nhìn buồng lái.'},
] as const;

export type ScenarioId = typeof SCENARIOS[number]['id'];

function tankPreset(id: ScenarioId) {
  const fills: Record<string,number> = {};
  let volume = 0;
  for (const tank of TANKS) {
    const key = tank.id;
    if (tank.group === 'Nước dằn') {
      let fill = 0;
      if (id === 'fsm' || key.startsWith('wing-')) fill = .5;
      else if (key.startsWith('db')) fill = id === 'topheavy' || id === 'hog' ? 0 : 1;
      else if (key === 'forepeak') fill = id === 'ballast' || id === 'hog' ? 1 : 0;
      else if (key === 'aftpeak') fill = id === 'ballast' ? .6 : id === 'good' ? .7 : id === 'hog' ? 1 : 0;
      fills[key] = fill;
      volume += fill * tank.capacity;
    } else if (key.startsWith('fo-')) fills[key] = .75;
    else if (key.startsWith('fw-')) fills[key] = .7;
  }
  return {tankFills:fills, ballastFill:volume / totalCapacity('Nước dằn')};
}

type CargoCase = Exclude<ScenarioId,'ballast'|'fsm'>;
const weights: Record<CargoCase,Record<CargoZone,[number,number]>> = {
  good: {hold:[14,24], deck:[8,15]},
  topheavy: {hold:[3,6], deck:[12,18]},
  list: {hold:[12,20], deck:[8,14]},
  head: {hold:[16,26], deck:[8,14]},
  hog: {hold:[24,30], deck:[14,20]},
  vis: {hold:[14,24], deck:[3,6]},
};

function makeStacks(id: CargoCase) {
  const random = mulberry32(11);
  const cargo: CargoContainer[] = [];
  for (const zone of ['hold','deck'] as const) {
    const [low,high] = weights[id][zone];
    for (const bay of BAY_CENTERS.keys()) {
      if (id === 'head' && bay < 4) continue;
      if (id === 'hog' && bay > 1 && bay < 6) continue;
      const [first,last] = rowsForBay(bay,zone);
      const cap = zone === 'hold' ? 4 : id === 'list' ? 2 : id === 'good' || id === 'head' ? 3 : 5;
      const levels = Math.min(cap,tierCapacity(bay,zone));
      for (let left=first; left<ROWS/2; left++) {
        const right = ROWS-1-left;
        if (right>last) continue;
        const rows = id === 'list' && zone === 'deck' ? [right] : [left,right];
        // Cả chồng dùng cùng cỡ để hai nửa có mặt đỡ ngang nhau.
        let feet: 20 | 40 = random() < .55 ? 40 : 20;
        // Hầm sát mũi: hai nửa bay có đáy chồng khác nhau, chỉ xếp được 20 ft.
        if (zone === 'hold' && !holdColumn(bay,left) && holdColumn(bay,left,'stern')) feet = 20;
        const halves = feet === 20 ? ['bow','stern'] as const : [undefined];
        for (let tier=0; tier<levels; tier++) {
          const port: PortId = zone === 'hold' ? (tier<2 ? 'hongkong' : 'haiphong') : (tier ? 'danang' : 'haiphong');
          for (const half of halves) {
            if (zone === 'hold' && !holdSlotFits(bay,left,tier,half)) continue;
            const fraction = (levels-tier-1+random())/levels;
            // Bay sát lầu không xếp boong. Tăng tải về lái để bù mômen trên thân SV Feeder.
            const trimFactor = id === 'good' ? 1 + .14*(3.5-bay) : 1;
            const tonnes = (low + (high-low)*fraction) * (feet===40 ? 1.25 : 1) * trimFactor;
            const weight = Math.round(Math.min(30.4,tonnes)*10)/10;
            const shade = Math.floor(random()*4);
            for (const row of rows) cargo.push({
              id:cargo.length+1, bay,row,zone,tier,feet,half,port,weight,shade,origin:'Cát Lái',
            });
          }
        }
      }
    }
  }
  return cargo;
}

export function buildScenario(id: ScenarioId) {
  const containers = id === 'ballast' ? [] : makeStacks(id === 'fsm' ? 'good' : id);
  return {containers, ...tankPreset(id), density:1.025};
}
