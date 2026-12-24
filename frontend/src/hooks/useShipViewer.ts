import { attachCargoPicker } from './cargoPicker';
import { store } from '../app/store';
import { landCargoAt } from '../features/stowage/stowageSlice';
import { selectScreenCovered } from '../features/windows/windowsSlice';
import { cranePace, cycleItems } from '../services/cranePace';
import { floatingPose } from '../services/loadingDossier';
import { ResolutionGovernor } from '../services/resolutionGovernor';
import { BAY_CENTERS, cargoZ, containerColor, rowCenterX, containerCenterHeight, type CargoContainer } from '../services/stowage';
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildPortScene, PICKED, type CraneCargo, type PortScene } from '../services/port';
import { BERTH_BED_Y } from '../services/shipConstants';
import { convexHull } from '../services/hydrostatics';
import { useAnimationFrame } from './useAnimationFrame';
import type { PointCloudData } from '../types/ship';

export interface ViewerOptions {
  deckYAt: (z:number)=>number;
  /** Không vẽ trên tàu những container cẩu đang nhấc đi. */
  setLifted: (ids: ReadonlySet<number>) => void;
  ship: THREE.Object3D | null;
  cloud: PointCloudData | null;
  pointSize: number;
  colorMode: 'height' | 'uniform';
  showPoints: boolean;
  showPort: boolean;
  portAnimation: boolean;
  showWaterline: boolean;
  draft: number;
  waterlineDraft: number;
  autoRotate: boolean;
  theme: 'dark' | 'light';
}

interface SceneBundle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  shipHolder: THREE.Group;
  focusHolder: THREE.Group;
  bayFocus: THREE.LineSegments;
  bayFocusFill: THREE.Mesh;
  pointsHolder: THREE.Group;
  overlayHolder: THREE.Group;
  overlay: THREE.Points | null;
  waterline: THREE.LineLoop | null;
  port: PortScene;
  zoom: number;
  /** Cần vẽ lại khung hình (camera, vật thể hoặc cài đặt vừa đổi). */
  dirty: boolean;
  /** Vật đổ bóng vừa đổi. Xoay camera không làm bóng đổi nên không đặt cờ này. */
  shadowDirty: boolean;
  /** Khung 3D đang nằm trong vùng nhìn thấy của trang. */
  onScreen: boolean;
  inspection: boolean;
  render: () => void;
}

/** Tư thế tàu: độ nâng của mô hình (m), góc chúi và góc nghiêng (rad). */
interface Attitude { sinkY: number; trimRad: number; heelRad: number }
const ATTITUDE_KEYS = ['sinkY', 'trimRad', 'heelRad'] as const;
/** Tốc độ tàu trượt tới tư thế mới (1/s): khoảng 0,7 s là gần tới đích. */
const ATTITUDE_RATE = 4;
/** Lệch dưới mức này thì coi như đã tới (m và rad), mắt không thấy được. */
const ATTITUDE_EPS = 1e-4;
/** Cẩu và xe tăng giảm tốc dần khi bắt đầu, tạm dừng hoặc đổi tốc độ (1/s). */
const PACE_RATE = 5;

/** Tư thế tàu theo kết quả tính mới nhất; null khi chưa có kết quả. */
function attitude(waterY: number): Attitude | null {
  const { ops } = store.getState().dossier;
  return ops && floatingPose(ops, waterY);
}

/** Lượt cẩu đang chạy: `item` treo trên cẩu, `before` là hàng lên hoặc rời tàu trước nó trong cùng lượt. */
interface CraneCycle { item: CargoContainer | null; before: CargoContainer[]; landed: number; progress: number }
const idleCycle = (): CraneCycle => ({ item: null, before: [], landed: 0, progress: 0 });

function poseShip({ shipHolder, pointsHolder, focusHolder }: Pick<SceneBundle, 'shipHolder' | 'pointsHolder' | 'focusHolder'>, pose: Attitude): void {
  for (const holder of [shipHolder, pointsHolder, focusHolder]) {
    holder.position.y = pose.sinkY;
    holder.rotation.x = pose.trimRad;
    holder.rotation.z = pose.heelRad;
  }
}

export type ShipView = 'perspective' | 'top' | 'left' | 'right' | 'bow' | 'stern' | 'underwater';

const INITIAL_CAMERA = new THREE.Vector3(-96, 52, 106);
const INITIAL_TARGET = new THREE.Vector3(10, 8, 0);

/** Đường bao mặt phẳng ngang tại mớn nước, suy từ bao lồi của các điểm vỏ. */
function buildWaterlineLoop(cloud: PointCloudData, draft: number): THREE.LineLoop | null {
  const positions = cloud.positions;
  const planar: Array<[number, number]> = [];
  for (let i = 0; i < positions.length; i += 3) {
    if (Math.abs(positions[i + 1] - draft) < 0.45) {
      planar.push([positions[i], positions[i + 2]]);
    }
  }
  if (planar.length < 4) return null;
  const hull = convexHull(planar);
  const points = hull.map(([x, z]) => new THREE.Vector3(x, draft + 0.05, z));
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  return new THREE.LineLoop(
    geometry,
    new THREE.LineBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.75 }),
  );
}

/**
 * Vòng đời Three.js cho cảnh cảng: giữ tàu và cảng ở mét thật,
 * đổ bóng, sương và chỉ vẽ khi có thay đổi và khung 3D đang nhìn thấy được.
 */
export function useShipViewer(
  containerRef: RefObject<HTMLDivElement | null>,
  options: ViewerOptions,
): { setView: (view: ShipView) => void } {
  const bundleRef = useRef<SceneBundle | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const timeRef = useRef(0);
  const focusedBayRef = useRef<number | null>(null);
  /** Tư thế đang vẽ; null khi chưa có kết quả tính nào. */
  const poseRef = useRef<Attitude | null>(null);
  const governorRef = useRef(new ResolutionGovernor());

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.className = 'block h-full w-full';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1220');
    scene.fog = new THREE.Fog('#0b1220', 210, 640);

    const hemisphere = new THREE.HemisphereLight(0xeaf2ff, 0x2c3a46, 1.2);
    scene.add(hemisphere);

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
    scene.add(sun);

    // Đèn hắt từ mạn trái (phía camera mặc định) và từ dưới đáy để quan sát chân vịt.
    const fillLight = new THREE.DirectionalLight(0xbfd9ff, 0.85);
    fillLight.position.set(-60, 28, -25);
    scene.add(fillLight);

    const underLight = new THREE.DirectionalLight(0x8fd0dd, 0.65);
    underLight.position.set(-35, -30, 40);
    scene.add(underLight);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 900);
    camera.position.copy(INITIAL_CAMERA);

    const controls = new OrbitControls(camera, renderer.domElement);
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

    const shipHolder = new THREE.Group();
    scene.add(shipHolder);

    const pointsHolder = new THREE.Group();
    scene.add(pointsHolder);

    const overlayHolder = new THREE.Group();
    scene.add(overlayHolder);
    const focusHolder = new THREE.Group();
    scene.add(focusHolder);
    const focusSource = new THREE.BoxGeometry(26, 10, 12.2);
    const bayFocus = new THREE.LineSegments(
      new THREE.EdgesGeometry(focusSource),
      new THREE.LineBasicMaterial({ color: '#facc15', transparent: true, opacity: .95, depthTest: false }),
    );
    focusSource.dispose();
    bayFocus.visible = false;
    bayFocus.renderOrder = 30;
    const bayFocusFill = new THREE.Mesh(
      new THREE.BoxGeometry(25.8, 9.8, 12.4),
      new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: .10, depthTest: false, depthWrite: false }),
    );
    bayFocusFill.renderOrder = 29;
    bayFocusFill.visible = false;
    focusHolder.add(bayFocus);
    focusHolder.add(bayFocusFill);

    const port = buildPortScene();
    scene.add(port.group, port.water);

    const air = new THREE.Color();
    const sea = new THREE.Color('#064459');
    const fog = scene.fog;
    const render = () => {
      const { theme, draft, showPort } = optionsRef.current;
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
      hemisphere.intensity = 1.2 + depth * 0.85;
      port.setNight(theme === 'dark');
      const portVisible = !!store.getState().stowage.lift || (showPort && !bundle.inspection);
      if (port.group.visible !== portVisible) {
        port.group.visible = portVisible;
        bundle.shadowDirty = true;
      }
      port.water.visible = showPort || depth > 0;
      if (bundle.shadowDirty) renderer.shadowMap.needsUpdate = true;
      bundle.shadowDirty = false;
      bundle.dirty = false;
      renderer.render(scene, camera);
    };
    // Lọc cuộn trước OrbitControls để tránh áp dụng zoom hai lần.
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? container.clientHeight : 1;
      const step = THREE.MathUtils.clamp(event.deltaY * unit * 0.0008, -0.1, 0.1);
      bundle.zoom = THREE.MathUtils.clamp(bundle.zoom + step, -0.22, 0.22);
    };
    renderer.domElement.addEventListener('wheel', wheel, { capture: true, passive: false });
    const invalidate = () => { bundle.dirty = true; };
    controls.addEventListener('change', invalidate);

    const bundle: SceneBundle = {
      renderer,
      scene,
      camera,
      controls,
      shipHolder,
      focusHolder,
      bayFocus,
      bayFocusFill,
      pointsHolder,
      overlayHolder,
      overlay: null,
      waterline: null,
      port,
      zoom: 0,
      dirty: true,
      shadowDirty: true,
      onScreen: true,
      inspection: false,
      render,
    };
    bundleRef.current = bundle;

    // Gắn tàu ngay khi tạo scene để không phụ thuộc thứ tự effect sau này.
    const initialShip = optionsRef.current.ship;
    if (initialShip) shipHolder.add(initialShip);
    poseShip(bundle, poseRef.current ?? { sinkY: 0, trimRad: 0, heelRad: 0 });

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
      governorRef.current.reset();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // Đổi kích thước làm canvas trống ngay, phải vẽ lại trong cùng khung hình để không nháy.
      render();
    };
    const detachPicker = attachCargoPicker(renderer.domElement, camera, () => optionsRef.current,
      () => { bundle.dirty = true; });
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    const visibility = new IntersectionObserver((entries) => {
      bundle.onScreen = entries[entries.length - 1].isIntersecting;
    });
    visibility.observe(container);
    resize();

    return () => {
      detachPicker();
      unsubscribe();
      observer.disconnect();
      visibility.disconnect();
      controls.removeEventListener('change', invalidate);
      renderer.domElement.removeEventListener('wheel', wheel, true);
      controls.dispose();
      if (bundle.overlay) {
        bundle.overlay.geometry.dispose();
        (bundle.overlay.material as THREE.Material).dispose();
      }
      port.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      bundleRef.current = null;
    };
  }, [containerRef]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.shipHolder.clear();
    if (options.ship) bundle.shipHolder.add(options.ship);
  }, [options.ship]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    if (bundle.overlay) {
      bundle.pointsHolder.remove(bundle.overlay);
      bundle.overlay.geometry.dispose();
      (bundle.overlay.material as THREE.Material).dispose();
      bundle.overlay = null;
    }
    if (options.cloud && options.showPoints) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(options.cloud.positions, 3),
      );
      if (options.cloud.colors) {
        geometry.setAttribute('color', new THREE.BufferAttribute(options.cloud.colors, 3));
      }
      geometry.computeBoundingSphere();
      const material = new THREE.PointsMaterial({
        size: options.pointSize,
        sizeAttenuation: true,
        vertexColors:
          options.colorMode === 'height' && Boolean(options.cloud.colors),
        color: new THREE.Color('#8bd3ff'),
        transparent: true,
        opacity: 0.95,
      });
      const points = new THREE.Points(geometry, material);
      bundle.pointsHolder.add(points);
      bundle.overlay = points;
    }
  }, [options.cloud, options.showPoints, options.pointSize, options.colorMode]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    if (bundle.waterline) {
      bundle.overlayHolder.remove(bundle.waterline);
      bundle.waterline.geometry.dispose();
      (bundle.waterline.material as THREE.Material).dispose();
      bundle.waterline = null;
    }
    // Phải duyệt cả đám mây điểm, nên chỉ dựng khi người dùng bật đường nước.
    if (options.cloud && options.showWaterline) {
      const line = buildWaterlineLoop(options.cloud, options.waterlineDraft);
      if (line) {
        bundle.overlayHolder.add(line);
        bundle.waterline = line;
      }
    }
  }, [options.waterlineDraft, options.cloud, options.showWaterline]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.port.update(timeRef.current, options.draft);
  }, [options.showPort, options.draft]);

  // Mọi thay đổi từ React gom lại, vẽ một lần ở khung hình kế tiếp.
  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.dirty = true;
    bundle.shadowDirty = true;
  });

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.controls.autoRotate = options.autoRotate;
  }, [options.autoRotate]);

  const cycles = useRef<CraneCycle[]>([idleCycle(), idleCycle()]);
  /** Nhịp đang chạy của cẩu và của xe trên cầu tàu. */
  const paceRef = useRef({ crane: 1, traffic: 1 });
  useAnimationFrame((delta) => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    const { controls, camera, port } = bundle;
    // Khung 3D bị che kín hoặc ra ngoài màn hình: không vẽ, nhưng cẩu vẫn phải làm hàng tiếp.
    const visible = bundle.onScreen && !selectScreenCovered(store.getState());
    const animate = visible && options.showPort && options.portAnimation;
    if (animate) {
      timeRef.current += delta;
      port.update(timeRef.current, options.draft);
    }
    // Tàu trượt dần tới mớn, độ chúi và độ nghiêng vừa tính, thay vì nhảy nấc theo nhịp tính.
    const target = attitude(options.draft);
    if (target) {
      const pose = poseRef.current;
      const settled = !!pose && ATTITUDE_KEYS.every((key) => pose[key] === target[key]);
      if (!settled) {
        const next: Attitude = { ...target };
        if (pose && visible && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          for (const key of ATTITUDE_KEYS) {
            const value = THREE.MathUtils.damp(pose[key], target[key], ATTITUDE_RATE, delta);
            if (Math.abs(value - target[key]) > ATTITUDE_EPS) next[key] = value;
          }
        }
        poseRef.current = next;
        poseShip(bundle, next);
        bundle.dirty = true;
        bundle.shadowDirty = true;
      }
    }
    const {lift, speed: rate, colorBy} = store.getState().stowage;
    const { pace: wanted, perCycle } = cranePace(lift ? rate : 1, !!lift?.bulk);
    const pace = paceRef.current;
    pace.crane = THREE.MathUtils.damp(pace.crane, wanted, PACE_RATE, delta);
    pace.traffic = THREE.MathUtils.damp(pace.traffic, lift?.paused ? 0 : wanted, PACE_RATE, delta);
    const focusedBay = store.getState().stowage.focusedBay;
    if (focusedBay !== focusedBayRef.current) {
      focusedBayRef.current = focusedBay;
      if (focusedBay === null || BAY_CENTERS[focusedBay] === undefined) {
        bundle.bayFocus.visible = false;
        bundle.bayFocusFill.visible = false;
      } else {
        const z = BAY_CENTERS[focusedBay];
        bundle.bayFocus.position.set(0, options.deckYAt(z) - 2.5, z);
        bundle.bayFocusFill.position.copy(bundle.bayFocus.position);
        bundle.bayFocus.visible = true;
        bundle.bayFocusFill.visible = true;
        controls.target.set(0, 9, z);
        camera.position.set(-96, 42, z + 72);
        controls.update();
      }
      bundle.dirty = true;
    }
    const ship = options.ship;
    if (animate || lift) port.advanceTraffic(delta * pace.traffic);
    const motions = cycles.current;
    const queue = ship && lift ? lift.queue : [];
    for (const [i,motion] of motions.entries()) {
      if (motion.item && !queue.includes(motion.item)) {
        port.drive(i, 0, null, 0);
        Object.assign(motion, idleCycle());
      }
    }
    // The cranes share rails. Keep their bay order and finish the hold before closing it.
    if (queue.length && !lift?.paused) {
      const [left, right] = motions;
      const zone = queue[0].zone;
      const start = (motion: CraneCycle, first: CargoContainer | undefined) => {
        if (!first) return;
        const items = cycleItems(queue, first, perCycle);
        Object.assign(motion, idleCycle(), { item: items.pop(), before: items });
      };
      if (!left.item && !right.item) {
        const first = queue[0];
        const second = queue.find(c => c.zone === zone && c.bay !== first.bay);
        if (second) {
          start(left, first.bay < second.bay ? first : second);
          start(right, first.bay < second.bay ? second : first);
        } else {
          start(motions[first.bay < BAY_CENTERS.length/2 ? 0 : 1], first);
        }
      } else if (!left.item && right.item) {
        start(left, queue.find(c => c.zone === zone && c.bay < right.item!.bay));
      } else if (!right.item && left.item) {
        start(right, queue.find(c => c.zone === zone && c.bay > left.item!.bay));
      }
    }
    for (const [i,motion] of motions.entries()) {
      const item = motion.item;
      if (!item || !ship) {
        // Cẩu rảnh tự chạy về vị trí chờ, kể cả khi tắt hoạt cảnh cảng.
        if (port.drive(i, lift?.paused ? 0 : delta, null, 0)) {
          bundle.dirty = true;
          bundle.shadowDirty = true;
        }
        continue;
      }
      if (!lift?.paused) motion.progress = Math.min(1, motion.progress + delta * pace.crane / 8);
      const place = new THREE.Vector3(rowCenterX(item.row), containerCenterHeight(item, options.deckYAt), cargoZ(item));
      ship.localToWorld(place);
      const look = (c: CargoContainer): CraneCargo => ({ color: containerColor(c, colorBy), short: c.feet === 20, id: c.id });
      // Container kế tiếp trong cùng bay, để xe của lượt sau vào chờ với đúng container đó.
      const following = cycleItems(queue, item, perCycle + 1).slice(1).pop();
      motion.progress = port.drive(i, lift?.paused ? 0 : delta * pace.crane, place, motion.progress, look(item), lift?.kind ?? 'load',
        following && look(following));
      bundle.dirty = true;
      bundle.shadowDirty = true;
      // Các container trước trong lượt lên tàu rải đều cả lượt; khi dỡ thì phải rời tàu trước lúc cẩu nhấc container cuối.
      const share = Math.min(1, motion.progress / (lift?.kind === 'discharge' ? PICKED : 1));
      const landed = Math.min(motion.before.length, Math.floor(share * (motion.before.length + 1)));
      while (!lift?.paused && motion.landed < landed) {
        store.dispatch(landCargoAt(motion.before[motion.landed].id));
        motion.landed += 1;
      }
      if (motion.progress >= 1 && !lift?.paused) {
        store.dispatch(landCargoAt(item.id));
        Object.assign(motion, idleCycle());
      }
    }
    options.setLifted(new Set(lift?.kind === 'discharge'
      ? motions.flatMap(({ item, progress }) => (item && progress >= PICKED ? [item.id] : [])) : []));
    if (bundle.zoom) {
      const step = bundle.zoom * (1 - Math.exp(-22 * delta));
      bundle.zoom -= step;
      if (Math.abs(bundle.zoom) < 0.0005) bundle.zoom = 0;
      camera.position.sub(controls.target).multiplyScalar(Math.exp(step)).add(controls.target);
      bundle.dirty = true;
    }
    if (controls.update(delta) || animate) bundle.dirty = true;
    if (!visible || !bundle.dirty) return;
    if (animate && port.group.visible) bundle.shadowDirty = true;
    // Chỉ đo khi hình đang chạy liên tục. Đổi độ phân giải làm canvas trống nên phải nằm ngay trước lúc vẽ.
    const governor = governorRef.current;
    if (animate && governor.sample(delta * 1000)) {
      bundle.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * governor.scale);
    }
    bundle.render();
    // Dựng khu cảng sau khi đã vẽ: tàu hiện trước, cảnh nền hiện dần.
    if (port.loadVisible(camera)) {
      governor.rest();
      bundle.dirty = true;
      bundle.shadowDirty = true;
    }
  });

  const setView = useCallback((view: ShipView) => {
    const bundle = bundleRef.current;
    if (!bundle) return;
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
        controls.target.set(0, (BERTH_BED_Y + (poseRef.current?.sinkY ?? 0)) / 2, 0);
        camera.position.set(-32, BERTH_BED_Y + 1.25, -12);
        break;
      default:
        controls.target.copy(INITIAL_TARGET);
        camera.position.copy(INITIAL_CAMERA);
    }
    controls.update();
    bundle.dirty = true;
  }, []);

  return { setView };
}
