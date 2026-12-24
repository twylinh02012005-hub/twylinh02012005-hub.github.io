import { BRIDGE, FEEDER_LOA, FEEDER_LPP } from './shipConstants';
import { cargoZ, CONT_40, TIER_PITCH, type CargoContainer } from './stowage';
import type { OpsResult } from '../types/ship';

/** SOLAS V/22: vùng khuất trước mũi không quá 2 lần chiều dài tàu hoặc 500 m, lấy giá trị nhỏ hơn. */
export const BLIND_LIMIT = Math.min(2 * FEEDER_LOA, 500);

/**
 * Chiều dài vùng mặt biển bị che trước mũi (m). Tia nhìn đi từ mắt người quan sát ở buồng lái qua mép
 * trên phía trước của hàng boong hoặc mép boong mũi. Vô cùng nếu vật cản cao bằng hoặc hơn tầm mắt.
 * Xét thiên về an toàn: mọi hàng ngang đều coi như nằm trên hướng nhìn chính mũi.
 */
export function blindDistance(
  containers: CargoContainer[],
  ops: Pick<OpsResult, 'draftMid' | 'tanTrim' | 'lcfFromAP'>,
  deckYAt: (z: number) => number,
): number {
  const lcfZ = ops.lcfFromAP - FEEDER_LPP / 2;
  const waterline = (z: number) => ops.draftMid + ops.tanTrim * (z - lcfZ);
  const bowZ = FEEDER_LOA / 2;
  const eye = deckYAt(BRIDGE.deckZ) + BRIDGE.eyeAboveDeck - waterline(BRIDGE.eyeZ);
  const shadow = (z: number, top: number) => {
    const height = top - waterline(z);
    if (z <= BRIDGE.eyeZ) return 0;
    if (height >= eye) return Number.POSITIVE_INFINITY;
    return Math.max(0, BRIDGE.eyeZ + (eye * (z - BRIDGE.eyeZ)) / (eye - height) - bowZ);
  };
  let worst = shadow(bowZ, deckYAt(bowZ));
  for (const c of containers) {
    if (c.zone !== 'deck') continue;
    const center = cargoZ(c);
    const front = center + CONT_40.l / (c.feet === 20 ? 4 : 2);
    worst = Math.max(worst, shadow(front, deckYAt(center) + 1.65 + c.tier * TIER_PITCH + CONT_40.h));
  }
  return worst;
}
