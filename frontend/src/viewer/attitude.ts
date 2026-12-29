import * as THREE from 'three';
import type { SceneBundle } from './types';

/** Tư thế tàu: độ nâng của mô hình (m), góc chúi và góc nghiêng (rad). */
export interface Attitude { sinkY: number; trimRad: number; heelRad: number }

export const LEVEL: Attitude = { sinkY: 0, trimRad: 0, heelRad: 0 };
const ATTITUDE_KEYS = ['sinkY', 'trimRad', 'heelRad'] as const;
/** Tốc độ tàu trượt tới tư thế mới (1/s): khoảng 0,7 s là gần tới đích. */
const ATTITUDE_RATE = 4;
/** Lệch dưới mức này thì coi như đã tới (m và rad), mắt không thấy được. */
const ATTITUDE_EPS = 1e-4;

/** Tư thế ở khung hình kế tiếp; trả lại đúng `pose` khi đã tới đích. `jump`: tới đích ngay, không trượt. */
export function stepAttitude(pose: Attitude | null, target: Attitude, delta: number, jump = false): Attitude {
  if (pose && ATTITUDE_KEYS.every((key) => pose[key] === target[key])) return pose;
  const next: Attitude = { ...target };
  if (!pose || jump) return next;
  for (const key of ATTITUDE_KEYS) {
    const value = THREE.MathUtils.damp(pose[key], target[key], ATTITUDE_RATE, delta);
    if (Math.abs(value - target[key]) > ATTITUDE_EPS) next[key] = value;
  }
  return next;
}

export function poseShip({ shipHolder, pointsHolder, focusHolder }: Pick<SceneBundle, 'shipHolder' | 'pointsHolder' | 'focusHolder'>, pose: Attitude): void {
  for (const holder of [shipHolder, pointsHolder, focusHolder]) {
    holder.position.y = pose.sinkY;
    holder.rotation.x = pose.trimRad;
    holder.rotation.z = pose.heelRad;
  }
}
