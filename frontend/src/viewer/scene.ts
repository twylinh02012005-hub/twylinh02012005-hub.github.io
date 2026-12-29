import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { AppStore } from '../app/store';
import { CraneCrew } from '../services/craneCrew';
import { buildPortScene } from '../services/port';
import { BERTH_BED_Y } from '../services/shipConstants';
import { buildBayFocus } from './bayFocus';
import { attachWheelZoom, clearYard, INITIAL_CAMERA, INITIAL_TARGET } from './camera';
import { attachCargoPicker } from './cargoPicker';
import { clearPoints } from './overlays';
import type { SceneBundle, ViewerOptions } from './types';

function createRenderer(container: HTMLElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.domElement.className = 'block h-full w-full';
  container.appendChild(renderer.domElement);
  return renderer;
}

function addLights(scene: THREE.Scene) {
  const hemisphere = new THREE.HemisphereLight(0xeaf2ff, 0x2c3a46, 1.2);
  const sun = new THREE.DirectionalLight(0xffffff, 2.1);
  sun.position.set(45, 70, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -115;
  sun.shadow.camera.right = 115;
  sun.shadow.camera.top = 115;
  sun.shadow.camera.bottom = -115;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 200;
  sun.shadow.bias = -0.0004;
  // Mạn tàu gần song song với tia nắng: không lùi theo pháp tuyến thì bóng in thành vân sọc lên chính vỏ.
  sun.shadow.normalBias = 0.2;

  // Đèn hắt từ mạn trái (phía camera mặc định) và từ dưới đáy để quan sát chân vịt.
  const fillLight = new THREE.DirectionalLight(0xbfd9ff, 0.85);
  fillLight.position.set(-60, 28, -25);
  const underLight = new THREE.DirectionalLight(0x8fd0dd, 0.65);
  underLight.position.set(-35, -30, 40);
  scene.add(hemisphere, sun, fillLight, underLight);
  return { hemisphere, underLight };
}

function createControls(camera: THREE.PerspectiveCamera, canvas: HTMLCanvasElement): OrbitControls {
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(INITIAL_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.24;
  controls.rotateSpeed = 0.45;
  controls.panSpeed = 0.62;
  controls.zoomSpeed = 0.55;
  controls.maxTargetRadius = 95;
  controls.cursor.set(0, 8, 0);
  controls.autoRotateSpeed = 0.8;
  controls.minDistance = 8;
  controls.maxDistance = 650;
  return controls;
}

/**
 * Dựng cảnh cảng trong `container` và nối với store. `options` đọc giá trị mới nhất ở mỗi khung hình;
 * `onResize` gọi trước khi vẽ lại theo kích thước mới. `dispose` gỡ hết những gì hàm này gắn vào trang.
 */
export function createShipScene(
  container: HTMLElement,
  store: AppStore,
  options: () => ViewerOptions,
  onResize: () => void,
): { bundle: SceneBundle; dispose: () => void } {
  const renderer = createRenderer(container);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b1220');
  const fog = scene.fog = new THREE.Fog('#0b1220', 210, 640);
  const { hemisphere, underLight } = addLights(scene);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 900);
  camera.position.copy(INITIAL_CAMERA);
  const controls = createControls(camera, renderer.domElement);

  const shipHolder = new THREE.Group();
  const pointsHolder = new THREE.Group();
  const overlayHolder = new THREE.Group();
  const focus = buildBayFocus();
  const port = buildPortScene();
  scene.add(shipHolder, pointsHolder, overlayHolder, focus.focusHolder, port.group, port.water);

  const air = new THREE.Color();
  const sea = new THREE.Color('#064459');
  const portShown = () => !!store.getState().stowage.lift || (options().showPort && !bundle.inspection);
  let shadowDrawn = false;
  const render = () => {
    const { theme, draft, showPort } = options();
    if (portShown()) clearYard(bundle);
    camera.position.y = Math.max(camera.position.y, BERTH_BED_Y + 0.45);
    const depth = THREE.MathUtils.smoothstep(draft - camera.position.y, -0.4, 2);
    air.set(theme === 'dark' ? '#0b1220' : '#eef3f7').lerp(sea, depth);
    scene.background = air;
    fog.color.copy(air);
    fog.near = 210 - 145 * depth;
    fog.far = 640 - 230 * depth;
    // Quá tầm sương mọi vật đều trùng màu nền, nên không cần vẽ.
    if (camera.far !== fog.far) {
      camera.far = fog.far;
      camera.updateProjectionMatrix();
    }
    underLight.intensity = 0.65 + depth * 1.7;
    hemisphere.intensity = 1.2 + depth * 0.65;
    port.setNight(theme === 'dark');
    const portVisible = portShown();
    if (port.group.visible !== portVisible) {
      port.group.visible = portVisible;
      bundle.shadowDirty = true;
    }
    port.water.visible = showPort || depth > 0;
    // Bóng đổ tốn gần bằng vẽ cả cảnh. Cảnh chạy liên tục thì cách một khung hình mới vẽ lại bóng, mắt không nhận ra.
    shadowDrawn = bundle.shadowDirty && !shadowDrawn;
    if (shadowDrawn) {
      renderer.shadowMap.needsUpdate = true;
      bundle.shadowDirty = false;
    }
    // Bóng còn cũ thì vẽ thêm một khung hình nữa.
    bundle.dirty = bundle.shadowDirty;
    renderer.render(scene, camera);
  };

  const bundle: SceneBundle = {
    renderer, scene, camera, controls, shipHolder, pointsHolder, overlayHolder, ...focus, port, render,
    overlay: null,
    waterline: null,
    crew: new CraneCrew(port),
    zoom: 0,
    dirty: true,
    shadowDirty: true,
    onScreen: true,
    inspection: false,
    portShown,
  };
  const invalidate = () => { bundle.dirty = true; };
  const detachWheel = attachWheelZoom(renderer.domElement, container, bundle);
  controls.addEventListener('change', invalidate);

  // Hàng, nắp hầm và lượt cẩu đi thẳng từ store vào cảnh, React không vẽ lại nên phải tự báo cần vẽ.
  let drawn = store.getState().stowage;
  const unsubscribe = store.subscribe(() => {
    const next = store.getState().stowage;
    if (next.containers === drawn.containers && next.lift === drawn.lift
      && next.hatchOpen === drawn.hatchOpen && next.colorBy === drawn.colorBy) return;
    drawn = next;
    bundle.dirty = true;
    bundle.shadowDirty = true;
  });

  const resize = () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    onResize();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // Đổi kích thước làm canvas trống ngay, phải vẽ lại trong cùng khung hình để không nháy.
    render();
  };
  const detachPicker = attachCargoPicker(renderer.domElement, camera, store, options, invalidate);
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  const visibility = new IntersectionObserver((entries) => {
    bundle.onScreen = entries[entries.length - 1].isIntersecting;
  });
  visibility.observe(container);

  // Gắn tàu trước lần vẽ đầu để không phụ thuộc thứ tự effect sau này.
  const { ship } = options();
  if (ship) shipHolder.add(ship);
  resize();

  const dispose = () => {
    detachPicker();
    unsubscribe();
    observer.disconnect();
    visibility.disconnect();
    controls.removeEventListener('change', invalidate);
    detachWheel();
    controls.dispose();
    clearPoints(bundle);
    port.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
  return { bundle, dispose };
}
