import * as THREE from 'three';
import { BERTH_BED_Y } from '../services/shipConstants';
import type { SceneBundle, ShipView } from './types';

export const INITIAL_CAMERA = new THREE.Vector3(-96, 52, 106);
export const INITIAL_TARGET = new THREE.Vector3(10, 8, 0);

/** Bãi container nằm từ mép này (m, về phía mạn trái) trở ra; camera ở đó phải cao hơn các chồng hàng mới thấy tàu. */
const YARD_X = 40;
const YARD_ANGLE = THREE.MathUtils.degToRad(28);

/** Camera nằm sau bãi hàng thì nâng lên cho tới khi nhìn qua được các chồng container; khoảng cách tới tàu giữ nguyên. */
export function clearYard({ camera, controls, inspection }: Pick<SceneBundle, 'camera' | 'controls' | 'inspection'>): void {
  if (!inspection || camera.position.x < YARD_X) return;
  const offset = camera.position.clone().sub(controls.target);
  const distance = offset.length();
  const flat = Math.hypot(offset.x, offset.z);
  if (Math.atan2(offset.y, flat) >= YARD_ANGLE - 1e-3) return;
  const scale = (distance * Math.cos(YARD_ANGLE)) / flat;
  camera.position.set(offset.x * scale, distance * Math.sin(YARD_ANGLE), offset.z * scale).add(controls.target);
  camera.lookAt(controls.target);
}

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
    // Mũi là +z nên mạn trái ở phía +x, cũng là mạn áp cầu tàu.
    case 'left':
    case 'right':
      camera.position.set(view === 'left' ? side : -side, 10, 0);
      break;
    case 'bow':
    case 'stern':
      camera.position.set(0, 10, view === 'bow' ? end : -end);
      break;
    case 'underwater':
      // Chếch từ phía lái, đủ xa để thấy chân vịt, đáy tàu và khoảng nước tới đáy bến trong cùng một khung.
      controls.target.set(0, (BERTH_BED_Y + sinkY) / 2 + 2, -18);
      camera.position.set(-52 * Math.max(1, 1.4 / camera.aspect), BERTH_BED_Y + 2.5, -104 * Math.max(1, 1.4 / camera.aspect));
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
