import { useEffect, useMemo, useState } from 'react';
import { Box3, type BufferGeometry, type Group, type Material, type Mesh, type Texture } from 'three';
import { useAppStore } from '../app/hooks';
import { hatchClosed, type StowageState } from '../features/stowage/stowageSlice';
import { buildContainerShip, type ContainerShipAssets } from '../services/containerShip';
import { buildPointCloud, sampleSurfacePoints } from '../services/pointCloud';
import { BAY_CENTERS } from '../services/stowage';
import type { PointCloudData, ShipModelMeta } from '../types/ship';

export interface ShipPointCloudParams {
  pointCount: number;
  seed: number;
}

export interface ShipSceneState {
  status: 'loading' | 'ready' | 'error';
  /** Nhóm tàu container hoàn chỉnh dựng theo mẫu SV Feeder 1200. */
  ship: Group | null;
  /** Đám mây điểm trên vỏ trơn, dùng cho phân tích thuỷ tĩnh và lớp phủ điểm. */
  cloud: PointCloudData | null;
  meta: ShipModelMeta | null;
  error: string | null;
  sampleMs: number;
  hullGeometry: BufferGeometry;
  deckYAt: (z: number) => number;
  setLifted: ContainerShipAssets['setLifted'];
}

export const SAMPLE_SHIP_URL = 'https://lasanmarine.com/cong-cu/mo-phong-xep-do-tau-container/';

function disposeGroup(root: Group): void {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      for (const value of Object.values(material as unknown as Record<string, unknown>)) {
        if ((value as Texture)?.isTexture) (value as Texture).dispose();
      }
      material.dispose();
    }
  });
}

function buildMeta(assets: ContainerShipAssets): ShipModelMeta {
  const box = new Box3().setFromObject(assets.group);
  const hullIndexCount = (assets.hullGeometry as BufferGeometry).index?.count ?? 0;
  return {
    name: 'SV Feeder 1200',
    url: SAMPLE_SHIP_URL,
    triangles: Math.round(hullIndexCount / 3) + assets.containerCount * 12 + 6000,
    vertices: assets.hullGeometry.getAttribute('position').count + assets.containerCount * 24,
    bounds: {
      min: { x: box.min.x, y: box.min.y, z: box.min.z },
      max: { x: box.max.x, y: box.max.y, z: box.max.z },
    },
  };
}

/** Rải điểm trên vỏ trơn (chỉ phần thân) và đo thời gian rải. */
function sampleHull(hull: BufferGeometry, pointCount: number, seed: number) {
  const started = performance.now();
  const positions = sampleSurfacePoints(hull, pointCount, {
    seed,
    triangleFilter: (_centroidY, _normalY, part) => part === 1,
  });
  return { cloud: buildPointCloud(positions), sampleMs: performance.now() - started };
}

/**
 * Dựng tàu mẫu SV Feeder 1200 một lần, lấy mẫu đám mây điểm đều trên vỏ trơn
 * mỗi khi mật độ/seed thay đổi (cho phân tích thuỷ tĩnh và lớp phủ điểm).
 */
export function useShipPointCloud({ pointCount, seed }: ShipPointCloudParams): ShipSceneState {
  const store = useAppStore();
  const [assets] = useState(buildContainerShip);

  // Hàng và nắp hầm đi thẳng từ store vào cảnh 3D: cẩu hạ một container không phải vẽ lại trang.
  useEffect(() => {
    let shown: StowageState | null = null;
    const sync = () => {
      const next = store.getState().stowage;
      const previous = shown;
      if (next === previous) return;
      shown = next;
      const cargoChanged = next.containers !== previous?.containers;
      if (cargoChanged || next.colorBy !== previous?.colorBy) assets.setContainers(next.containers, next.colorBy);
      if (cargoChanged || next.lift !== previous?.lift || next.hatchOpen !== previous?.hatchOpen) {
        assets.setHatches(BAY_CENTERS.map((_, bay) => hatchClosed(next, bay)));
      }
    };
    sync();
    return store.subscribe(sync);
  }, [assets, store]);

  useEffect(() => {
    const current = assets;
    return () => disposeGroup(current.group);
  }, [assets]);

  const meta = useMemo(() => buildMeta(assets), [assets]);

  const sampled = useMemo(() => sampleHull(assets.hullGeometry, pointCount, seed), [assets, pointCount, seed]);

  return {
    status: 'ready',
    ship: assets.group,
    cloud: sampled.cloud,
    meta,
    error: null,
    sampleMs: sampled.sampleMs,
    hullGeometry: assets.hullGeometry,
    deckYAt: assets.deckYAt,
    setLifted: assets.setLifted,
  };
}
