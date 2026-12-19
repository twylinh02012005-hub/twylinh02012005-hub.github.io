import { useCallback, useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildPortScene, type PortScene } from '../services/port';
import { convexHull } from '../services/hydrostatics';
import { useAnimationFrame } from './useAnimationFrame';
import type { PointCloudData } from '../types/ship';

export interface ViewerOptions {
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
  pointsHolder: THREE.Group;
  overlayHolder: THREE.Group;
  overlay: THREE.Points | null;
  waterline: THREE.LineLoop | null;
  port: PortScene;
  initialCamera: THREE.Vector3;
  initialTarget: THREE.Vector3;
  render: () => void;
}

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
): { resetView: () => void } {
  const bundleRef = useRef<SceneBundle | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const timeRef = useRef(0);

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

    // Đèn hắt từ mạn trái (phía camera mặc định) và từ dưới đáy để quan sát bulb/bánh lái.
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
    controls.enableDamping = false;
    controls.autoRotateSpeed = 0.8;
    controls.minDistance = 8;
    controls.maxDistance = 340;

    const shipHolder = new THREE.Group();
    scene.add(shipHolder);

    const pointsHolder = new THREE.Group();
    scene.add(pointsHolder);

    const overlayHolder = new THREE.Group();
    scene.add(overlayHolder);

    const port = buildPortScene();
    scene.add(port.group);

    const render = () => renderer.render(scene, camera);
    controls.addEventListener('change', render);

    const bundle: SceneBundle = {
      renderer,
      scene,
      camera,
      controls,
      shipHolder,
      pointsHolder,
      overlayHolder,
      overlay: null,
      waterline: null,
      port,
      initialCamera: INITIAL_CAMERA.clone(),
      initialTarget: INITIAL_TARGET.clone(),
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

    const resize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      render();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    return () => {
      observer.disconnect();
      controls.removeEventListener('change', render);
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
    bundle.render();
  }, [options.sinkY, options.trimRad, options.heelRad]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.port.group.visible = options.showPort;
    bundle.port.update(timeRef.current, options.draft);
    bundle.render();
  }, [options.showPort, options.draft]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    const dark = options.theme === 'dark';
    const background = new THREE.Color(dark ? '#0b1220' : '#eef3f7');
    bundle.scene.background = background;
    if (bundle.scene.fog) bundle.scene.fog.color.copy(background);
    bundle.render();
  }, [options.theme]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.controls.autoRotate = options.autoRotate;
  }, [options.autoRotate]);

  const animationActive = options.autoRotate || (options.showPort && options.portAnimation);

  useAnimationFrame(
    (delta) => {
      const bundle = bundleRef.current;
      if (!bundle) return;
      timeRef.current += delta;
      if (optionsRef.current.showPort && optionsRef.current.portAnimation) {
        bundle.port.update(timeRef.current, optionsRef.current.draft);
      }
      bundle.controls.update();
      bundle.render();
    },
    animationActive,
  );

  const resetView = useCallback(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.camera.position.copy(bundle.initialCamera);
    bundle.controls.target.copy(bundle.initialTarget);
    bundle.controls.update();
    bundle.render();
  }, []);

  return { resetView };
}
