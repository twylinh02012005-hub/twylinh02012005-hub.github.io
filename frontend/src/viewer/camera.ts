import * as THREE from 'three';
import { BERTH_BED_Y } from '../services/shipConstants';
import type { SceneBundle, ShipView } from './types';

export const INITIAL_CAMERA = new THREE.Vector3(-96, 52, 106);
export const INITIAL_TARGET = new THREE.Vector3(10, 8, 0);

/** Đưa camera tới một góc nhìn có sẵn. `sinkY`: độ nâng của tàu, để góc dưới nước nhìn đúng khoảng đáy tàu–đáy bến. */
export function applyView(bundle: SceneBundle, view: ShipView, sinkY: number): void {
  const { camera, controls } = bundle;
  bundle.zoom = 0;
  bundle.inspection = view !== 'perspective';
  controls.autoRotate = false;
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = true;
  controls.target.set(0, 10, 0);
  const scale = 1 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const side = Math.max(32, 84 / camera.aspect) * scale + 14;
  const end = Math.max(28, 22 / camera.aspect) * scale + 76;
  switch (view) {
    case 'top':
      camera.position.set(0, 25 + Math.max(84, 17 / camera.aspect) * scale, -0.001);
      break;
    case 'left':
    case 'right':
      camera.position.set(view === 'left' ? -side : side, 10, 0);
      break;
    case 'bow':
    case 'stern':
      camera.position.set(0, 10, view === 'bow' ? end : -end);
      break;
    case 'underwater':
      controls.target.set(0, (BERTH_BED_Y + sinkY) / 2, 0);
      camera.position.set(-32, BERTH_BED_Y + 1.25, -12);
      break;
    default:
      controls.target.copy(INITIAL_TARGET);
      camera.position.copy(INITIAL_CAMERA);
  }
  controls.update();
  bundle.dirty = true;
}

/** Gom cuộn chuột vào `bundle.zoom`. Lọc trước OrbitControls để tránh áp dụng zoom hai lần. */
export function attachWheelZoom(canvas: HTMLCanvasElement, container: HTMLElement, bundle: Pick<SceneBundle, 'zoom'>): () => void {
  const wheel = (event: WheelEvent) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? container.clientHeight : 1;
    const step = THREE.MathUtils.clamp(event.deltaY * unit * 0.0008, -0.1, 0.1);
    bundle.zoom = THREE.MathUtils.clamp(bundle.zoom + step, -0.22, 0.22);
  };
  canvas.addEventListener('wheel', wheel, { capture: true, passive: false });
  return () => canvas.removeEventListener('wheel', wheel, true);
}

/** Áp dụng dần phần zoom còn lại. */
export function stepZoom(bundle: SceneBundle, delta: number): void {
  if (!bundle.zoom) return;
  const { camera, controls } = bundle;
  const step = bundle.zoom * (1 - Math.exp(-22 * delta));
  bundle.zoom -= step;
  if (Math.abs(bundle.zoom) < 0.0005) bundle.zoom = 0;
  camera.position.sub(controls.target).multiplyScalar(Math.exp(step)).add(controls.target);
  bundle.dirty = true;
}
