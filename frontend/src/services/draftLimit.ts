import { autoStow, type AutoStowOptions, type AutoStowResult, type CargoItem } from './autoStow';
import { FEEDER_DESIGN_DRAFT, FEEDER_LPP } from './shipConstants';
import { cargoZ } from './stowage';

/**
 * Thủy tĩnh của vỏ tàu mẫu: mớn (m), thể tích chìm (m³), LCB và LCF từ AP (m), KM dọc (m). Bản tính đầy đủ cần lưới vỏ
 * nên không chạy được trong store; `draftLimit.test.ts` giữ bảng này khớp với bản tính đó.
 */
const HULL: readonly (readonly [draft: number, volume: number, lcb: number, lcf: number, kml: number])[] = [
  [2, 4315, 64.41, 65.58, 758],
  [3, 7122, 65.02, 66.39, 525],
  [4, 10107, 65.51, 67.31, 415],
  [5, 13232, 65.98, 67.42, 339],
  [6, 16414, 66.24, 67.17, 283],
  [7, 19645, 66.37, 66.89, 246],
  [8, 22930, 66.39, 66.05, 225],
  [9, 26264, 66.35, 66.16, 203],
  [10, 29633, 66.34, 66.4, 186],
  [11, 33038, 66.36, 66.68, 173],
  [12, 36480, 66.41, 67.02, 162],
];
/** KG gần đúng (m): nhỏ so với KM dọc nên sai vài mét cũng không đổi độ chúi đáng kể. */
const ROUGH_KG = 8.5;
/** Chừa lại khi so với giới hạn (m), vì bảng trên chỉ gần đúng. */
const MARGIN = 0.03;
/** Khoảng nước dưới ki chừa lại khi bến cạn (m). */
const UNDER_KEEL = 0.3;

/** Mớn giữa và mớn lớn nhất ở hai đầu tàu (m) khi tàu nặng `weight` (t) với mômen dọc `momentL` (t·m) từ AP. */
export function roughDraft(weight: number, momentL: number, density: number): { mid: number; deepest: number } {
  const volume = weight / density;
  const i = Math.min(HULL.length - 2, Math.max(0, HULL.findIndex((row) => row[1] > volume) - 1));
  const upper = volume >= HULL[HULL.length - 1][1] ? HULL.length - 2 : i;
  const [a, b] = [HULL[upper], HULL[upper + 1]];
  const at = (volume - a[1]) / (b[1] - a[1]);
  const [mid, , lcb, lcf, kml] = a.map((value, k) => value + (b[k] - value) * at);
  const trim = ((lcb - momentL / weight) * FEEDER_LPP) / (kml - ROUGH_KG);
  return { mid, deepest: mid + Math.max((trim * lcf) / FEEDER_LPP, (-trim * (FEEDER_LPP - lcf)) / FEEDER_LPP) };
}

/** Mớn lớn nhất được phép khi xếp tự động (m): mớn thiết kế, hoặc ít hơn khi bến cạn. */
export const draftLimit = (berthDepth: number): number => Math.min(FEEDER_DESIGN_DRAFT, berthDepth - UNDER_KEEL);

export interface LimitedStow extends AutoStowResult {
  /** Số container để lại vì tàu đã tới mớn cho phép. */
  tooHeavy: number;
}

/**
 * Xếp tự động mà không để mớn mũi hay mớn lái vượt `limit`. Vượt thì bỏ bớt container nặng nhất rồi xếp lại, nhờ vậy số
 * container chở được là nhiều nhất.
 */
export function stowWithinDraft(items: CargoItem[], options: AutoStowOptions & { baseWeight: number; baseMomentL: number }, density: number, limit: number): LimitedStow {
  const byWeight = [...items].sort((a, b) => b.weight - a.weight);
  const allowed = limit - MARGIN;
  let dropped = 0;
  const attempt = (rough: boolean) => {
    const left = new Set(byWeight.slice(0, dropped));
    const result = autoStow(items.filter((item) => !left.has(item)), { ...options, rough });
    let weight = options.baseWeight;
    let momentL = options.baseMomentL;
    for (const c of result.containers) {
      weight += c.weight;
      momentL += c.weight * (cargoZ(c) + FEEDER_LPP / 2);
    }
    return { result, weight, ...roughDraft(weight, momentL, density) };
  };
  /** Bỏ thêm chừng này tấn, nặng nhất trước. */
  const drop = (tonnes: number) => {
    for (let rest = tonnes; rest > 0 && dropped < byWeight.length; dropped += 1) rest -= byWeight[dropped].weight;
  };
  // Mớn giữa vượt thì chắc chắn phải bỏ đủ phần đó, chưa cần sắp lại khối lượng.
  for (let trial = attempt(true); trial.mid > allowed && dropped < byWeight.length; trial = attempt(true)) {
    drop((trial.mid - allowed) * (trial.weight / trial.mid));
  }
  // Chỉ còn vượt vì chúi thì bỏ ít một: có chỗ trống là tàu tự cân lại.
  for (;;) {
    const { result, weight, mid, deepest } = attempt(false);
    if (deepest <= allowed || !result.containers.length) return { ...result, tooHeavy: dropped };
    drop(((deepest - allowed) / 4) * (weight / mid));
  }
}
