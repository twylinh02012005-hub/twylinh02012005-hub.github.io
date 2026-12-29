import * as THREE from 'three';
import { BAY_CENTERS } from '../services/stowage';
import type { SceneBundle } from './types';

/** Khung vàng đánh dấu bay đang xem; ẩn cho tới khi người dùng chọn bay. */
export function buildBayFocus(): Pick<SceneBundle, 'focusHolder' | 'bayFocus' | 'bayFocusFill'> {
  const focusHolder = new THREE.Group();
  const source = new THREE.BoxGeometry(26, 10, 12.2);
  const bayFocus = new THREE.LineSegments(
    new THREE.EdgesGeometry(source),
    new THREE.LineBasicMaterial({ color: '#facc15', transparent: true, opacity: .95, depthTest: false }),
  );
  source.dispose();
  bayFocus.visible = false;
  bayFocus.renderOrder = 30;
  const bayFocusFill = new THREE.Mesh(
    new THREE.BoxGeometry(25.8, 9.8, 12.4),
    new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: .10, depthTest: false, depthWrite: false }),
  );
  bayFocusFill.renderOrder = 29;
  bayFocusFill.visible = false;
  focusHolder.add(bayFocus, bayFocusFill);
  return { focusHolder, bayFocus, bayFocusFill };
}

/** Đánh dấu một bay và đưa camera tới đó; null hoặc bay không có thật thì chỉ bỏ đánh dấu. */
export function focusBay(bundle: SceneBundle, bay: number | null, deckYAt: (z: number) => number): void {
  const { bayFocus, bayFocusFill, camera, controls } = bundle;
  const z = bay === null ? undefined : BAY_CENTERS[bay];
  bayFocus.visible = bayFocusFill.visible = z !== undefined;
  if (z !== undefined) {
    bayFocus.position.set(0, deckYAt(z) - 2.5, z);
    bayFocusFill.position.copy(bayFocus.position);
    controls.target.set(0, 9, z);
    camera.position.set(-96, 42, z + 72);
    controls.update();
  }
  bundle.dirty = true;
}
