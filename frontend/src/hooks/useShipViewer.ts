import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useAppStore } from '../app/hooks';
import { selectScreenCovered } from '../features/windows/windowsSlice';
import { floatingPose } from '../services/loadingDossier';
import { ResolutionGovernor } from '../services/resolutionGovernor';
import { LEVEL, poseShip, stepAttitude, type Attitude } from '../viewer/attitude';
import { focusBay } from '../viewer/bayFocus';
import { applyView, stepZoom } from '../viewer/camera';
import { stepCrane, type Pace } from '../viewer/crane';
import { drawPoints, drawWaterline } from '../viewer/overlays';
import { createShipScene } from '../viewer/scene';
import type { SceneBundle, ShipView, ViewerOptions } from '../viewer/types';
import { useAnimationFrame } from './useAnimationFrame';
import { useLatest } from './useLatest';

/**
 * Vòng đời Three.js cho cảnh cảng: giữ tàu và cảng ở mét thật,
 * đổ bóng, sương và chỉ vẽ khi có thay đổi và khung 3D đang nhìn thấy được.
 */
export function useShipViewer(
  containerRef: RefObject<HTMLDivElement | null>,
  options: ViewerOptions,
): { setView: (view: ShipView) => void } {
  const store = useAppStore();
  const bundleRef = useRef<SceneBundle | null>(null);
  const optionsRef = useLatest(options);
  const timeRef = useRef(0);
  const focusedBayRef = useRef<number | null>(null);
  /** Tư thế đang vẽ; null khi chưa có kết quả tính nào. */
  const poseRef = useRef<Attitude | null>(null);
  const paceRef = useRef<Pace>({ crane: 1, traffic: 1, share: 0 });
  const governorRef = useRef(new ResolutionGovernor());

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const { bundle, dispose } = createShipScene(container, store, () => optionsRef.current, () => governorRef.current.reset());
    poseShip(bundle, poseRef.current ?? LEVEL);
    bundleRef.current = bundle;
    return () => {
      dispose();
      bundleRef.current = null;
    };
  }, [containerRef, store, optionsRef]);

  const { ship, cloud, showPoints, pointSize, colorMode, showWaterline, waterlineDraft, showPort, draft, autoRotate } = options;

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.shipHolder.clear();
    if (ship) bundle.shipHolder.add(ship);
  }, [ship]);

  useEffect(() => {
    if (bundleRef.current) drawPoints(bundleRef.current, { cloud, showPoints, pointSize, colorMode });
  }, [cloud, showPoints, pointSize, colorMode]);

  useEffect(() => {
    if (bundleRef.current) drawWaterline(bundleRef.current, { cloud, showWaterline, waterlineDraft });
  }, [waterlineDraft, cloud, showWaterline]);

  useEffect(() => {
    bundleRef.current?.port.update(timeRef.current, draft);
  }, [showPort, draft]);

  // Mọi thay đổi từ React gom lại, vẽ một lần ở khung hình kế tiếp.
  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    bundle.dirty = true;
    bundle.shadowDirty = true;
  });

  useEffect(() => {
    const bundle = bundleRef.current;
    if (bundle) bundle.controls.autoRotate = autoRotate;
  }, [autoRotate]);

  useAnimationFrame((delta, elapsed) => {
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
    const { ops } = store.getState().dossier;
    if (ops) {
      const jump = !visible || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const pose = stepAttitude(poseRef.current, floatingPose(ops, options.draft), delta, jump);
      if (pose !== poseRef.current) {
        poseRef.current = pose;
        poseShip(bundle, pose);
        bundle.dirty = true;
        bundle.shadowDirty = true;
      }
    }
    const { focusedBay } = store.getState().stowage;
    if (focusedBay !== focusedBayRef.current) {
      focusedBayRef.current = focusedBay;
      focusBay(bundle, focusedBay, options.deckYAt);
    }
    stepCrane(bundle, store, options, paceRef.current, elapsed, animate);
    stepZoom(bundle, delta);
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
    if (bundleRef.current) applyView(bundleRef.current, view, poseRef.current?.sinkY ?? 0);
  }, []);

  return { setView };
}
