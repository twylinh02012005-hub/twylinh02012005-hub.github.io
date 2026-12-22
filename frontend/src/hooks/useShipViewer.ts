import { attachCargoPicker } from './cargoPicker';
import { store } from '../app/store';
import { landCargoAt } from '../features/stowage/stowageSlice';
import { BAY_CENTERS, cargoZ, containerColor, rowCenterX, containerCenterHeight, type CargoContainer } from '../services/stowage';
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BERTH_BED_Y, buildPortScene, type PortScene } from '../services/port';
import { convexHull } from '../services/hydrostatics';
import { useAnimationFrame } from './useAnimationFrame';
import type { PointCloudData } from '../types/ship';

export interface ViewerOptions {
  deckYAt: (z:number)=>number;
  ship: THREE.Object3D | null;
  cloud: PointCloudData | null;
  pointSize: number;
  colorMode: 'height' | 'uniform';
  showPoints: boolean;
  showPort: boolean;
  portAnimation: boolean;
  showWaterline: boolean;
  draft: number;
  sinkY: number;
  trimRad: number;
  heelRad: number;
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
  dirty: boolean;
  inspection: boolean;
  render: () => void;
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
 * đổ bóng, sương và chỉ chạy vòng lặp khi bật chuyển động cảng/tự xoay.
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

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.className = 'block h-full w-full';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1220');
    scene.fog = new THREE.Fog('#0b1220', 180, 520);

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
      fog.near = 180 - 115 * depth;
      fog.far = 520 - 110 * depth;
      underLight.intensity = 0.65 + depth * 1.7;
      hemisphere.intensity = 1.2 + depth * 0.85;
      port.setNight(theme === 'dark');
      port.group.visible = !!store.getState().stowage.lift || (showPort && !bundle.inspection);
      port.water.visible = showPort || depth > 0;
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
      inspection: false,
      render,
    };
    bundleRef.current = bundle;

    // Gắn tàu ngay khi tạo scene để không phụ thuộc thứ tự effect sau này.
    const initialShip = optionsRef.current.ship;
    if (initialShip) shipHolder.add(initialShip);
    shipHolder.position.y = optionsRef.current.sinkY;
    shipHolder.rotation.x = optionsRef.current.trimRad;
    shipHolder.rotation.z = optionsRef.current.heelRad;
    pointsHolder.position.y = optionsRef.current.sinkY;
    pointsHolder.rotation.x = optionsRef.current.trimRad;
    pointsHolder.rotation.z = optionsRef.current.heelRad;
    focusHolder.position.y = optionsRef.current.sinkY;
    focusHolder.rotation.x = optionsRef.current.trimRad;
    focusHolder.rotation.z = optionsRef.current.heelRad;

    const resize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      render();
    };
    const detachPicker = attachCargoPicker(renderer.domElement, camera, () => optionsRef.current,
      () => { bundle.dirty = true; });
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    return () => {
      detachPicker();
      observer.disconnect();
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
    bundle.render();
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
    if (bundle.waterline) {
      bundle.overlayHolder.remove(bundle.waterline);
      bundle.waterline.geometry.dispose();
      (bundle.waterline.material as THREE.Material).dispose();
      bundle.waterline = null;
    }

    if (options.cloud) {
      const line = buildWaterlineLoop(options.cloud, options.waterlineDraft);
      if (line) {
        line.visible = options.showWaterline;
        bundle.overlayHolder.add(line);
        bundle.waterline = line;
      }

      if (options.showPoints) {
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
    }
    bundle.render();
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
    if (options.cloud) {
      const line = buildWaterlineLoop(options.cloud, options.waterlineDraft);
      if (line) {
        line.visible = options.showWaterline;
        bundle.overlayHolder.add(line);
        bundle.waterline = line;
      }
    }
    bundle.render();
  }, [options.waterlineDraft, options.cloud]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle?.waterline) return;
    bundle.waterline.visible = options.showWaterline;
    bundle.render();
  }, [options.showWaterline]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    for (const holder of [bundle.shipHolder, bundle.pointsHolder]) {
      holder.position.y = options.sinkY;
      holder.rotation.x = options.trimRad;
      holder.rotation.z = options.heelRad;
    }
    bundle.focusHolder.position.y = options.sinkY;
    bundle.focusHolder.rotation.x = options.trimRad;
    bundle.focusHolder.rotation.z = options.heelRad;
    bundle.render();
  }, [options.sinkY, options.trimRad, options.heelRad]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.port.update(timeRef.current, options.draft);
    bundle.render();
  }, [options.showPort, options.draft]);

  // Cập nhật cả khi nắp hầm đổi trạng thái trên cùng một đối tượng tàu.
  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.dirty = true;
  });

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.controls.autoRotate = options.autoRotate;
  }, [options.autoRotate]);

  const cycles = useRef<Array<{item:CargoContainer|null; progress:number}>>([
    {item:null,progress:0}, {item:null,progress:0},
  ]);
  useAnimationFrame((delta) => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    const { controls, camera, port } = bundle;
    const animate = options.showPort && options.portAnimation;
    if (animate) {
      timeRef.current += delta;
      port.update(timeRef.current, options.draft);
    }
    const {lift, speed, colorBy} = store.getState().stowage;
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
    if (!lift?.paused && (animate || lift)) port.advanceTraffic(delta * (lift ? speed : 1));
    const motions = cycles.current;
    const queue = ship && lift ? lift.queue : [];
    for (const [i,motion] of motions.entries()) {
      if (motion.item && !queue.includes(motion.item)) {
        port.drive(i, 0, null, 0, '', false);
        motion.item = null;
        motion.progress = 0;
      }
    }
    // The cranes share rails. Keep their bay order and finish the hold before closing it.
    if (queue.length && !lift?.paused) {
      const [left, right] = motions;
      const zone = queue[0].zone;
      if (!left.item && !right.item) {
        const first = queue[0];
        const second = queue.find(c => c.zone === zone && c.bay !== first.bay);
        if (second) {
          [left.item,right.item] = first.bay < second.bay ? [first,second] : [second,first];
        } else {
          motions[first.bay < BAY_CENTERS.length/2 ? 0 : 1].item = first;
        }
      } else if (!left.item && right.item) {
        left.item = queue.find(c => c.zone === zone && c.bay < right.item!.bay) ?? null;
      } else if (!right.item && left.item) {
        right.item = queue.find(c => c.zone === zone && c.bay > left.item!.bay) ?? null;
      }
    }
    for (const [i,motion] of motions.entries()) {
      const item = motion.item;
      if (!item || !ship) {
        port.drive(i, animate ? delta : 0, null, 0, '', false);
        continue;
      }
      if (!lift?.paused) motion.progress = Math.min(1, motion.progress + delta * speed / 8);
      const target = new THREE.Vector3(rowCenterX(item.row), containerCenterHeight(item, options.deckYAt), cargoZ(item));
      ship.localToWorld(target);
      motion.progress = port.drive(i, delta, target, motion.progress, containerColor(item, colorBy),
        item.feet === 20, item.id, lift?.kind ?? 'load');
      bundle.dirty = true;
      if (motion.progress >= 1) {
        store.dispatch(landCargoAt(item.id));
        motion.item = null;
        motion.progress = 0;
      }
    }
    if (bundle.zoom) {
      const step = bundle.zoom * (1 - Math.exp(-22 * delta));
      bundle.zoom -= step;
      if (Math.abs(bundle.zoom) < 0.0005) bundle.zoom = 0;
      camera.position.sub(controls.target).multiplyScalar(Math.exp(step)).add(controls.target);
      bundle.dirty = true;
    }
    if (controls.update(delta) || animate || bundle.dirty) {
      bundle.render();
      bundle.dirty = false;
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
        controls.target.set(0, (BERTH_BED_Y + bundle.shipHolder.position.y) / 2, 0);
        camera.position.set(-32, BERTH_BED_Y + 1.25, -12);
        break;
      default:
        controls.target.copy(INITIAL_TARGET);
        camera.position.copy(INITIAL_CAMERA);
    }
    controls.update();
    bundle.render();
  }, []);

  return { setView };
}
