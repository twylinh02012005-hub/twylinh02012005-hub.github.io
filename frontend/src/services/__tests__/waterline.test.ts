import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { poseShip } from '../../viewer/attitude';
import type { SceneBundle } from '../../viewer/types';
import { buildDisplayHull } from '../containerShip';
import { floatingPose } from '../loadingDossier';
import { SCENARIOS, buildScenario } from '../scenarios';
import { WATER_LEVEL_Y } from '../shipConstants';
import { evaluate } from './helpers';

const hull = buildDisplayHull().geometry.toNonIndexed();
const holder = () => new THREE.Object3D();

/** Thể tích phần vỏ 3D nằm dưới mặt nước sau khi đặt tàu đúng tư thế: cắt từng tam giác tại mặt nước rồi cộng cột nước. */
function submerged(ship: THREE.Object3D): number {
  ship.updateMatrixWorld(true);
  const position = hull.getAttribute('position');
  const points = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(ship.matrixWorld));
  let volume = 0;
  for (let i = 0; i < points.length; i += 3) {
    const wet: THREE.Vector3[] = [];
    for (let k = 0; k < 3; k += 1) {
      const [a, b] = [points[i + k], points[i + (k + 1) % 3]];
      const [da, db] = [a.y - WATER_LEVEL_Y, b.y - WATER_LEVEL_Y];
      if (da <= 0) wet.push(a);
      if ((da <= 0) !== (db <= 0)) wet.push(a.clone().lerp(b, da / (da - db)));
    }
    for (let k = 1; k + 1 < wet.length; k += 1) {
      const [a, b, c] = [wet[0], wet[k], wet[k + 1]];
      volume += (((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2) * ((a.y + b.y + c.y) / 3 - WATER_LEVEL_Y);
    }
  }
  return Math.abs(volume);
}

/** Đặt tàu như cảnh 3D đặt. */
function floating(ops: ReturnType<typeof evaluate>['ops']) {
  const ship = holder();
  poseShip({ shipHolder: ship, pointsHolder: holder(), focusHolder: holder() } as unknown as SceneBundle, floatingPose(ops, WATER_LEVEL_Y));
  return ship;
}

describe('đường nước của mô hình 3D khớp với số liệu tính', () => {
  // Mỗi kịch bản xét lúc trống, đang làm hàng dở và khi đủ hàng.
  const cases = SCENARIOS.flatMap(({ id }) => [0, 0.35, 0.7, 1].map((share) => [id, share] as const));
  it.each(cases)('%s, có %f số hàng trên tàu', (id, share) => {
    const setup = buildScenario(id);
    const { ops } = evaluate({ ...setup, containers: setup.containers.slice(0, Math.round(setup.containers.length * share)) });
    if (!ops.afloat || ops.gm <= 0) return;
    const ship = floating(ops);
    // Vỏ hiển thị có mũi thẳng nên chênh vỏ tính toán một ít, nhiều nhất khi tàu nhẹ và chúi.
    // Phần chìm phải đẩy đúng lượng nước bằng trọng lượng tàu.
    expect(submerged(ship) / ops.volume).toBeGreaterThan(0.975);
    expect(submerged(ship) / ops.volume).toBeLessThan(1.025);
    // Độ sâu của ki tại hai đường vuông góc là mớn lái và mớn mũi.
    ship.rotation.z = 0;
    ship.updateMatrixWorld(true);
    const draftAt = (z: number) => WATER_LEVEL_Y - ship.localToWorld(new THREE.Vector3(0, 0, z)).y;
    expect(draftAt(-70)).toBeCloseTo(ops.draftStern, 1);
    expect(draftAt(70)).toBeCloseTo(ops.draftBow, 1);
  });
  it('xếp thêm thì chìm xuống, dỡ bớt thì nổi lên', () => {
    const setup = buildScenario('good');
    const depth = [1, 0.5, 0.1].map((share) => floating(evaluate({ ...setup, containers: setup.containers.slice(0, setup.containers.length * share) }).ops).position.y);
    expect(depth[0]).toBeLessThan(depth[1]);
    expect(depth[1]).toBeLessThan(depth[2]);
  });
});
