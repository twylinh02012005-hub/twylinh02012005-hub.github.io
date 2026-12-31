import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { positionCode } from '../services/autoStow';
import { floatingPose } from '../services/loadingDossier';
import { ROWS, rowCenterX, sceneX } from '../services/stowage';
import { LEVEL, poseShip } from './attitude';
import { applyView } from './camera';
import type { SceneBundle, ShipView } from './types';

/** Điểm trên màn hình (−1…1, dương về bên phải và lên trên) khi nhìn ở góc có sẵn. */
function onScreen(view: ShipView, point: THREE.Vector3): THREE.Vector3 {
  const camera = new THREE.PerspectiveCamera(42, 1.6, 0.5, 900);
  const controls = { target: new THREE.Vector3(), update: () => camera.lookAt(controls.target) };
  applyView({ camera, controls } as unknown as SceneBundle, view, 0);
  camera.updateMatrixWorld();
  return point.clone().project(camera);
}

const rows = Array.from({ length: ROWS }, (_, row) => row);
const bow = new THREE.Vector3(0, 10, 60);

describe('mạn trái và mạn phải trong cảnh 3D', () => {
  it('nhìn từ trên, mũi hướng lên: hàng số lẻ (mạn phải) nằm bên phải, hàng số chẵn bên trái', () => {
    expect(onScreen('top', bow).y).toBeGreaterThan(0);
    for (const row of rows) {
      const odd = Number(positionCode({ bay: 3, row, tier: 0, zone: 'deck', feet: 40 }).slice(2, 4)) % 2 === 1;
      expect(onScreen('top', new THREE.Vector3(sceneX(row), 10, 0)).x > 0, `hàng ${row}`).toBe(odd);
    }
  });
  it('nhìn từ lái về mũi: mạn phải nằm bên phải, như sơ đồ bay', () => {
    for (const row of rows) expect(onScreen('stern', new THREE.Vector3(sceneX(row), 10, 0)).x > 0).toBe(rowCenterX(row) > 0);
  });
  it('nút Trái nhìn từ mạn trái (mũi bên trái), nút Phải nhìn từ mạn phải (mũi bên phải)', () => {
    expect(onScreen('left', bow).x).toBeLessThan(0);
    expect(onScreen('right', bow).x).toBeGreaterThan(0);
  });
  it.each([[0.1, 'phải'], [-0.1, 'trái']] as const)('tanφ = %f: tàu ngả về mạn %s', (tanHeel, _side) => {
    const holder = () => new THREE.Group();
    const ship = holder();
    const pose = { ...LEVEL, ...floatingPose({ draftStern: 8, draftBow: 8, tanTrim: 0, tanHeel }, 0) };
    poseShip({ shipHolder: ship, pointsHolder: holder(), focusHolder: holder() } as unknown as SceneBundle, pose);
    ship.updateMatrixWorld(true);
    const height = (row: number) => ship.localToWorld(new THREE.Vector3(sceneX(row), 0, 0)).y;
    // Hàng cuối là mạn phải ngoài cùng, hàng 0 là mạn trái ngoài cùng.
    expect(height(ROWS - 1) < height(0)).toBe(tanHeel > 0);
  });
});
