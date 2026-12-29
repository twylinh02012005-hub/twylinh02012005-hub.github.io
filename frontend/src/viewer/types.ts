import type * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CraneCrew } from '../services/craneCrew';
import type { PortScene } from '../services/port';
import type { PointCloudData } from '../types/ship';

export interface ViewerOptions {
  deckYAt: (z: number) => number;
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

export type ShipView = 'perspective' | 'top' | 'left' | 'right' | 'bow' | 'stern' | 'underwater';

export interface SceneBundle {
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
  /** Hai cẩu bờ, làm từng container một. */
  crew: CraneCrew;
  zoom: number;
  /** Cần vẽ lại khung hình (camera, vật thể hoặc cài đặt vừa đổi). */
  dirty: boolean;
  /** Vật đổ bóng vừa đổi. Xoay camera không làm bóng đổi nên không đặt cờ này. */
  shadowDirty: boolean;
  /** Khung 3D đang nằm trong vùng nhìn thấy của trang. */
  onScreen: boolean;
  /** Đang ở góc nhìn kiểm tra tàu: cảnh cảng ẩn đi, trừ lúc cẩu làm hàng. */
  inspection: boolean;
  /** Cảng có đang được vẽ không, tính cho khung hình sắp tới. */
  portShown: () => boolean;
  render: () => void;
}
