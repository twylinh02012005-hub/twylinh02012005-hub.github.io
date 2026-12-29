import * as THREE from 'three';
import { convexHull } from '../services/hydrostatics';
import type { PointCloudData } from '../types/ship';
import type { SceneBundle, ViewerOptions } from './types';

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

/** Dựng lại đường nước. Phải duyệt cả đám mây điểm, nên chỉ dựng khi người dùng bật. */
export function drawWaterline(bundle: SceneBundle, { cloud, showWaterline, waterlineDraft }: Pick<ViewerOptions, 'cloud' | 'showWaterline' | 'waterlineDraft'>): void {
  if (bundle.waterline) {
    bundle.overlayHolder.remove(bundle.waterline);
    bundle.waterline.geometry.dispose();
    (bundle.waterline.material as THREE.Material).dispose();
    bundle.waterline = null;
  }
  const line = cloud && showWaterline ? buildWaterlineLoop(cloud, waterlineDraft) : null;
  if (!line) return;
  bundle.overlayHolder.add(line);
  bundle.waterline = line;
}

export function clearPoints(bundle: SceneBundle): void {
  if (!bundle.overlay) return;
  bundle.pointsHolder.remove(bundle.overlay);
  bundle.overlay.geometry.dispose();
  (bundle.overlay.material as THREE.Material).dispose();
  bundle.overlay = null;
}

/** Dựng lại lớp phủ đám mây điểm trên vỏ. */
export function drawPoints(bundle: SceneBundle, { cloud, showPoints, pointSize, colorMode }: Pick<ViewerOptions, 'cloud' | 'showPoints' | 'pointSize' | 'colorMode'>): void {
  clearPoints(bundle);
  if (!cloud || !showPoints) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(cloud.positions, 3));
  if (cloud.colors) geometry.setAttribute('color', new THREE.BufferAttribute(cloud.colors, 3));
  geometry.computeBoundingSphere();
  const material = new THREE.PointsMaterial({
    size: pointSize,
    sizeAttenuation: true,
    vertexColors: colorMode === 'height' && Boolean(cloud.colors),
    color: new THREE.Color('#8bd3ff'),
    transparent: true,
    opacity: 0.95,
  });
  bundle.overlay = new THREE.Points(geometry, material);
  bundle.pointsHolder.add(bundle.overlay);
}
