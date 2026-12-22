import { useEffect, useMemo, useRef } from 'react';
import { Box3, type BufferGeometry, type Group, type Material, type Mesh, type Texture } from 'three';
import { buildContainerShip, type ContainerShipAssets } from '../services/containerShip';
import { buildPointCloud, sampleSurfacePoints } from '../services/pointCloud';
import type { CargoContainer } from '../services/stowage';
import type { PointCloudData, ShipModelMeta } from '../types/ship';

export interface ShipPointCloudParams {
  url: string;
  pointCount: number;
  seed: number;
  containers: CargoContainer[];
  hatchOpen: boolean;
  colorBy?: 'port' | 'weight';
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

/**
 * Dựng tàu mẫu SV Feeder 1200 một lần, lấy mẫu đám mây điểm đều trên vỏ trơn
 * mỗi khi mật độ/seed thay đổi (cho phân tích thuỷ tĩnh và lớp phủ điểm).
 */
export function useShipPointCloud({ pointCount, seed, containers, hatchOpen, colorBy = 'port' }: ShipPointCloudParams): ShipSceneState {
  const assetsRef = useRef<ContainerShipAssets | null>(null);
  if (!assetsRef.current) {
    assetsRef.current = buildContainerShip();
  }
  const assets = assetsRef.current;

  useEffect(() => {
    assets.setContainers(containers, hatchOpen, colorBy);
    assets.setHatchOpen(hatchOpen);
  }, [assets, containers, hatchOpen, colorBy]);

  useEffect(() => {
    const current = assets;
    return () => disposeGroup(current.group);
  }, [assets]);

  const meta = useMemo(() => buildMeta(assets), [assets]);

  const sampled = useMemo(() => {
    const started = performance.now();
    const positions = sampleSurfacePoints(assets.hullGeometry, pointCount, {
      seed,
      triangleFilter: (_centroidY, _normalY, part) => part === 1,
    });
    const cloud = buildPointCloud(positions);
    return { cloud, sampleMs: performance.now() - started };
  }, [assets, pointCount, seed]);

  return {
    status: 'ready',
    ship: assets.group,
    cloud: sampled.cloud,
    meta,
    error: null,
    sampleMs: sampled.sampleMs,
    hullGeometry: assets.hullGeometry,
    deckYAt: assets.deckYAt,
  };
}
