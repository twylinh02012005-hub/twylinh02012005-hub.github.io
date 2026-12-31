import { detailContainer, labelInstances, labelCargo } from './containerFinish';
import {
  Box3,
  BoxGeometry,
  Camera,
  Color,
  ConeGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  DoubleSide,
  CylinderGeometry,
  Frustum,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  SphereGeometry,
  Vector3,
} from 'three';
import { mulberry32 } from '../utils/math';
import { markMoving, mergeStatic } from './mergeStatic';
import { buildLand, DEPOT_X, LAND_ROAD_Z } from './harborLand';
import { beside, bend, buildRoute, shiftLane, type Spot } from './roadPath';
import { buildGate, buildMedianLamps, GATE_LANES, GATE_MEDIAN, GATE_Z } from './portGate';
import { buildWaitingShip } from './containerShip';
import { box, INSTANCED_DEPTH, mat } from './sceneKit';
import { buildTugboat } from './tugboat';
import { buildYardStacker, STACKER_BASE_TIERS, STACKER_CYCLE, STACKER_ROW_Z, STACKER_SLOTS } from './yardStacker';
import { QUAY_BASE_Y, QUAY_EDGE_X, QUAY_TOP_Y, STS_CRANE } from './shipConstants';

/**
 * Cảng mô phỏng bằng hình học thủ tục: mặt nước, cầu tàu (fender, bollard,
 * vạch mép), bãi container, cột đèn, dây buộc tàu và hai cẩu
 * giàn STS có xe con di chuyển dọc cần.
 */

const quayHeight = QUAY_TOP_Y - QUAY_BASE_Y;
const quayCenterY = (QUAY_TOP_Y + QUAY_BASE_Y) / 2;

export interface CraneRig {
  crane: Group;
  hanging: Mesh;
  spreader: Mesh;
  cables: Mesh[];
  trolley: Group;
  hoist: Group;
  phase: number;
}

/** Xe nâng nhỏ chạy tới rồi lùi về trong làn giữa hai khối, không quay đầu. */
interface ForkliftRig {
  group: Group;
  from: number;
  to: number;
  /** Thời gian một vòng tới và lùi (s). */
  period: number;
  /** Lệch nhịp (0–1 vòng) để các xe không chạy đều nhau. */
  phase: number;
}

interface YardCraneRig {
  /** Tim khối container so với tim cẩu. */
  x: number;
  trolley: Group;
  phase: number;
}

interface BuoyRig {
  group: Group;
  phase: number;
  /** Phương tiện lớn, gần như không lắc theo sóng. */
  calm?: boolean;
}

/** Hình thức của container cẩu đang làm: màu, cỡ 20 ft và số để chọn tên hãng. */
export interface CraneCargo {
  color: string;
  short: boolean;
  id: number;
}

/** Chỗ xe đỗ (z, m) dưới một cẩu, lượt này và lượt sau. */
export interface TruckStops { now: number; next: number }

export interface PortScene {
  advanceTraffic: (seconds: number) => void;
  /** Hàng các lượt sau của từng cẩu, theo thứ tự, để xe từ kho ra chở đúng hàng đó. Lúc dỡ thì không cần. */
  expectCargo: (coming: readonly [near: CraneCargo[], far: CraneCargo[]]) => void;
  /** Bỏ trống `stops` thì xe đỗ ngay dưới cẩu. */
  drive: (index: number, delta: number, target: Vector3 | null, progress: number, cargo?: CraneCargo, mode?: 'load' | 'discharge', next?: CraneCargo, stops?: TruckStops) => number;
  water: Mesh;
  group: Group;
  update: (time: number, draft: number) => void;
  /** Dựng thêm một khu cảng nếu camera đang nhìn tới mà chưa có. Trả về true khi vừa dựng. */
  loadVisible: (camera: Camera) => boolean;
  /** Bật sáng đèn khi trời tối (chủ đề tối). */
  setNight: (night: boolean) => void;
  dispose: () => void;
}

function beamBetween(
  parent: Group,
  material: MeshStandardMaterial,
  a: Vector3,
  b: Vector3,
  radius: number,
): Mesh {
  const direction = b.clone().sub(a);
  const length = direction.length();
  const mesh = new Mesh(new CylinderGeometry(radius, radius, length, 8), material);
  mesh.position.copy(a).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function mooringLine(
  parent: Group,
  material: MeshStandardMaterial,
  from: Vector3,
  to: Vector3,
): void {
  const mid = from.clone().lerp(to, 0.5);
  mid.y -= 0.8;
  beamBetween(parent, material, from, mid, 0.07);
  beamBetween(parent, material, mid, to, 0.07);
}

// Đỏ oxit, xanh biển và trắng ngà chiếm phần lớn bãi.
const YARD_COLORS = [
  '#b43f2e', '#df4932', '#973529', '#b94d36',
  '#214a86', '#2274b2', '#204071', '#3393bf',
  '#e4e3d9', '#c3ccce', '#198478', '#25844e',
  '#e88029', '#eab642',
];

/** Xe nâng càng nhỏ, càng hướng −z; bề ngang 2,7 m nên chạy được trong làn giữa hai khối. */
function buildForklift(parent: Group, color: string): Group {
  const forklift = new Group();
  forklift.name = 'forklift';
  const paint = mat(color, 0.6, 0.2);
  const dark = mat('#20262c', 0.6, 0.2);
  box(forklift, paint, 2.4, 1.5, 4.2, 0, 1.25, 0);
  box(forklift, mat('#e9edf0', 0.6, 0.2), 2.2, 1.6, 1.8, 0, 2.8, 0.8);
  box(forklift, dark, 2.25, 0.8, 0.12, 0, 3, -0.12);
  for (const x of [-0.85, 0.85]) {
    box(forklift, dark, 0.22, 3.6, 0.24, x, 2.5, -2.2);
    box(forklift, dark, 0.18, 0.16, 2.4, x, 0.75, -3.2);
  }
  box(forklift, dark, 2, 0.2, 0.24, 0, 4.2, -2.2);
  const wheelGeometry = new CylinderGeometry(0.52, 0.52, 0.3, 12);
  for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) {
    const wheel = new Mesh(wheelGeometry, dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.52, z);
    wheel.castShadow = true;
    forklift.add(wheel);
  }
  parent.add(markMoving(forklift));
  return forklift;
}

/** Tim sáu khối container chính, song song cầu tàu; giữa hai khối là làn xe. */
const YARD_PITCH = 24;
const yardCenters = [0, 1, 2, 3, 4, 5].map((i) => 69 + i * YARD_PITCH);
const YARD_ROWS = 6;
const yardLanes = yardCenters.map((x) => x + YARD_PITCH / 2);
const YARD_END_X = 212;
const YARD_HALF_Z = 114;
const CRANE_BLUE = '#1f6fd6', CRANE_RED = '#e2321f', CRANE_YELLOW = '#f5b800';
/** Mỗi cẩu bãi ôm vừa một khối, chân đứng sát hai bên khối; đặt thưa và so le hai đầu bãi, làn xe để trống. */
const YARD_CRANES: Array<[block: number, z: number, color: string]> = [
  [0, -51.2, CRANE_BLUE], [1, 38.4, CRANE_RED], [2, -38.4, CRANE_YELLOW], [3, 51.2, CRANE_BLUE], [4, -51.2, CRANE_RED],
];
/** Nửa khẩu độ cẩu bãi: mép khối container cộng khoảng hở cho chân cẩu (m). */
const YARD_CRANE_HALF_SPAN = YARD_ROWS * 1.35 + 1.4;

function buildYard(parent: Group): ForkliftRig[] {
  const material = new MeshStandardMaterial({ roughness: 0.7, metalness: 0.15 });
  detailContainer(material);
  type Placement = { id: number; x: number; y: number; z: number; color: Color; across?: boolean };
  // Hai khối cạnh nhau chung một cụm, để cụm nằm ngoài khung nhìn không phải vẽ.
  const clusters = new Map<string, Placement[]>();
  let placed = 0;

  // Bãi chờ sát cầu tàu và bãi chính dùng chung lối ngang ở giữa.
  const random = mulberry32(42);
  const paint = mat('#e4b844', 0.92, 0.02);
  function block(center: number, side: number, heights: number[], rows: number) {
    const slots = heights.length;
    const clusterKey = `${side}|${center < 60 ? 0 : 1 + Math.floor(yardCenters.indexOf(center) / 2)}`;
    const cluster = clusters.get(clusterKey) ?? [];
    clusters.set(clusterKey, cluster);
    const pitch = 12.8;
    const width = rows * 2.7 + 0.3;
    const start = 6.4;
    const length = slots * pitch;
    for (const edge of [-1, 1]) {
      box(parent, paint, .12, .035, length, center + edge * width/2, QUAY_TOP_Y + .02, side * (start + length/2));
      box(parent, paint, width, .035, .12, center, QUAY_TOP_Y + .02, side * (start + (edge + 1) * length/2));
    }
    for (let bay = 0; bay < slots; bay++) {
      const z = side * (start + (bay + .5) * pitch);
      for (let row = 0; row < rows; row++) {
        const x = center + (row - (rows-1)/2) * 2.7;
        const tiers = heights[bay] + (rows === YARD_ROWS && (row * 5 + bay * 3) % 4 === 1 ? 1 : 0) - (rows === YARD_ROWS && (row + bay) % 5 === 0 ? 1 : 0);
        let previous = -1;
        for (let level = 0; level < tiers; level++) {
          const pick = Math.floor(random() * YARD_COLORS.length);
          const tone = pick === previous ? (pick + 5) % YARD_COLORS.length : pick;
          previous = tone;
          const color = new Color(YARD_COLORS[tone]).multiplyScalar(.89 + .16 * random());
          cluster.push({ id: placed++, x, y: QUAY_TOP_Y + (level + .5) * 2.59, z, color });
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    block(41.5, side, [2, 3, 2], 4);
    yardCenters.forEach((center, i) => block(center, side, i % 2 ? [3, 4, 4, 3, 4, 3] : [3, 4, 3, 4, 4, 3], YARD_ROWS));
    // Dãy chồng nằm ngang ở đầu bãi, sát tường rào.
    const cluster: Placement[] = [];
    clusters.set(side + '|end', cluster);
    for (let bay = 0; bay < 10; bay += 1) {
      for (let row = 0; row < 3; row += 1) {
        const drawn = 2 + Math.floor(random() * 3);
        // Ba chồng ngoài cùng do xe nâng container xếp dỡ tầng trên.
        const tiers = row === 0 && bay < STACKER_SLOTS.length ? STACKER_BASE_TIERS : drawn;
        for (let level = 0; level < tiers; level += 1) {
          const color = new Color(YARD_COLORS[Math.floor(random() * YARD_COLORS.length)]).multiplyScalar(.89 + .16 * random());
          cluster.push({ id: placed++, x: STACKER_SLOTS[0] + bay * 12.8, y: QUAY_TOP_Y + (level + .5) * 2.59, z: side * (STACKER_ROW_Z + row * 2.7), color, across: true });
        }
      }
    }
  }

  const matrix = new Matrix4();
  for (const cluster of clusters.values()) {
    const geometry = new BoxGeometry(2.44, 2.59, 12.2);
    labelInstances(geometry, cluster.map(item => item.id));
    const instanced = new InstancedMesh(geometry, material, cluster.length);
    cluster.forEach((item, index) => {
      if (item.across) matrix.makeRotationY(Math.PI / 2);
      else matrix.identity();
      matrix.setPosition(item.x, item.y, item.z);
      instanced.setMatrixAt(index, matrix);
      instanced.setColorAt(index, item.color);
    });
    instanced.name = 'yard-containers';
    instanced.customDepthMaterial = INSTANCED_DEPTH;
    // Vùng đổ bóng của mặt trời chỉ phủ tới khoảng 115 m quanh tàu.
    instanced.castShadow = cluster.some(({ x }) => x < 125);
    instanced.receiveShadow = true;
    parent.add(instanced);
  }

  // Đường di chuyển ngang và dọc trong bãi.
  const laneMat = mat('#434a50', 0.92, 0.02);
  const dashMat = mat('#e8e6df', 0.92, 0.02);
  const from = GATE_LANES.in + 3;
  const across = YARD_END_X - 2 - from;
  for (const z of [-93, 0, 93]) {
    box(parent, laneMat, across, 0.08, 9, from + across / 2, QUAY_TOP_Y + 0.04, z);
    for (let x = from + 3; x <= YARD_END_X - 5; x += 6) box(parent, dashMat, 2.6, 0.1, 0.25, x, QUAY_TOP_Y + 0.11, z);
  }
  // Lối ngang phía nam kéo dài tới vòng quay đầu của xe, thấp hơn mặt đường xe để không nhấp nháy.
  box(parent, laneMat, from - 46, 0.06, 9, (from + 46) / 2, QUAY_TOP_Y + 0.03, -93);
  for (const x of yardLanes) {
    for (const sign of [-1, 1]) box(parent, laneMat, 4, .08, 84, x, QUAY_TOP_Y + .04, sign * 46.5);
    for (let z = -84; z <= 84; z += 6) {
      if (Math.abs(z) > 5) box(parent, dashMat, 0.25, 0.1, 2.6, x, QUAY_TOP_Y + 0.11, z);
    }
  }

  // Xe nâng nhỏ chạy trong làn giữa hai khối, so le hai nửa bãi và không ra tới các lối ngang của xe lớn.
  return yardLanes.slice(0, 4).map((x, i): ForkliftRig => {
    const side = i % 2 ? -1 : 1;
    const group = buildForklift(parent, i % 2 ? '#e2321f' : '#f5b800');
    group.position.set(x, QUAY_TOP_Y + 0.08, 0);
    if (side > 0) group.rotation.y = Math.PI;
    return { group, from: side * 14, to: side * 78, period: 46 + i * 5, phase: i * 0.23 };
  });
}

/** Cẩu giàn bãi (RTG) đặt vắt qua khối container, có xe con chạy ngang. */
function buildYardCrane(parent: Group, x: number, z: number, color: string, phase: number): YardCraneRig {
  const halfSpan = YARD_CRANE_HALF_SPAN;
  const crane = new Group();
  crane.position.set(x, QUAY_TOP_Y, z);
  parent.add(crane);
  const steel = mat(color, 0.65, 0.2);
  const dark = mat('#2e3942', 0.65, 0.2);

  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      box(crane, dark, 1.0, 16, 1.0, side * halfSpan, 8, end * 5.6);
      box(crane, dark, 1.4, 0.5, 1.8, side * halfSpan, 0.3, end * 5.6);
      const wheel = new Mesh(new CylinderGeometry(0.6, 0.6, 0.4, 12), mat('#101216', 0.65, 0.2));
      // Trục bánh nằm ngang khối: cẩu chạy dọc theo khối.
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * halfSpan, 0.6, end * 5.6);
      crane.add(wheel);
    }
    box(crane, steel, 2 * halfSpan + 1.2, 1.1, 1.1, 0, 16.1, side * 5.6);
    beamBetween(crane, steel, new Vector3(side * halfSpan, 16.4, -5.6),
      new Vector3(0, 19.2, -5.6), 0.22);
    beamBetween(crane, steel, new Vector3(side * halfSpan, 16.4, 5.6),
      new Vector3(0, 19.2, 5.6), 0.22);
  }
  box(crane, steel, 1.2, 1.2, 12.4, -halfSpan, 17.2, 0);
  box(crane, steel, 1.2, 1.2, 12.4, halfSpan, 17.2, 0);

  const cab = box(crane, mat('#dfe6ea', 0.65, 0.2), 2.2, 2.0, 2.4, halfSpan, 13.4, 5.3);
  cab.castShadow = true;
  const trolley = new Group();
  const trolleyHeight = 15.3;
  const cableLength = trolleyHeight - 5 * 2.59 - .25 - .7;
  trolley.position.set(0, trolleyHeight, 0);
  crane.add(markMoving(trolley));
  box(trolley, steel, 3.2, 1.0, 3.6, 0, 0, 0);
  for (const dx of [-1.1, 1.1]) {
    for (const dz of [-1.2, 1.2]) {
      const cable = new Mesh(new CylinderGeometry(0.04, 0.04, cableLength, 6), mat('#10151a', 0.65, 0.2));
      cable.position.set(dx, -cableLength / 2, dz);
      trolley.add(cable);
    }
  }
  box(trolley, dark, 2.6, 0.5, 6.4, 0, -cableLength, 0);
  return { trolley, phase, x: 0 };
}

const YARD_LAMPS: Array<[number, number]> = [
  [48, -56], [48, -36], [48, 0], [48, 36], [48, 56],
  [93, -5.5], [141, -5.5], [189, -5.5], [93, 5.5], [141, 5.5], [189, 5.5],
  [69, -87], [117, -87], [69, 87], [117, 87], [165, -87], [165, 87],
];

/**
 * Nguồn sáng ban đêm. Tạo sẵn cả lúc cột đèn chưa dựng, vì đổi số đèn đang bật buộc three.js
 * biên dịch lại mọi shader. Ban ngày đèn ẩn hẳn nên không tốn phép tính chiếu sáng.
 */
function buildLampLights(parent: Group): PointLight[] {
  const lamp = (intensity: number, distance: number, x: number, y: number, z: number) => {
    const light = new PointLight(0xffe0a0, intensity, distance, 1.6);
    light.position.set(x, y, z);
    light.visible = false;
    parent.add(light);
    return light;
  };
  return [
    ...YARD_LAMPS.filter((_, index) => index % 4 === 0).map(([x, z]) => lamp(22, 36, x, QUAY_TOP_Y + 13.6, z)),
    lamp(18, 28, GATE_MEDIAN.x, QUAY_TOP_Y + 9, GATE_Z),
  ];
}

/** Cột đèn sân bãi dọc các đường xe và quanh các khối container. */
function buildYardLights(parent: Group, lampMaterials: MeshStandardMaterial[]): void {
  const poleMat = mat('#39434d', 0.65, 0.2);
  const lampMat = new MeshStandardMaterial({
    color: '#fff3c4',
    emissive: '#ffdf8a',
    emissiveIntensity: 0.05,
    roughness: 0.4,
  });
  lampMaterials.push(lampMat);
  YARD_LAMPS.forEach(([x, z]) => {
    const pole = new Mesh(new CylinderGeometry(0.18, 0.26, 14, 8), poleMat);
    pole.position.set(x, QUAY_TOP_Y + 7, z);
    pole.castShadow = true;
    parent.add(pole);
    box(parent, lampMat, 2.6, 0.3, 0.8, x, QUAY_TOP_Y + 14, z);
  });
}

/** Tàu lai dắt nhỏ cặp bên tàu mẹ, sẵn sàng kéo tàu ra khỏi cầu. */
/** Nhân viên giám sát với mũ và áo phản quang trong sân bãi. */
// Đứng trực tiếp trên nền bãi, ngoài lối xe chạy.
function buildSupervisor(parent: Group, x: number, z: number, lookX: number, lookZ: number, lift = 0) {
  const person = new Group();
  person.name = 'supervisor';
  person.position.set(x, QUAY_TOP_Y + lift, z);
  person.scale.setScalar(1.4);
  person.rotation.y = Math.atan2(lookX - x, lookZ - z);
  parent.add(person);
  const vest = mat('#ff740f', 0.8, 0.05);
  const trousers = mat('#243447', 0.85, 0.05);
  const skin = mat('#d9a77c', 0.9, 0);
  const helmet = mat('#e8e6df', 0.7, 0.1);
  const boots = mat('#17212a');
  for (const dx of [-0.18, 0.18]) {
    box(person, boots, .29, .16, .42, dx, .08, .05);
    box(person, trousers, 0.26, 1.0, 0.3, dx, 0.5, 0);
  }
  box(person, vest, 0.72, 0.95, 0.4, 0, 1.48, 0);
  box(person, mat('#f0f3f5', 0.8, 0.05), 0.74, 0.12, 0.42, 0, 1.62, 0.02);
  for (const dx of [-0.45, 0.45]) {
    box(person, skin, 0.18, 0.8, 0.18, dx, 1.42, 0);
  }
  box(person, skin, 0.36, 0.38, 0.34, 0, 2.15, 0);
  const hat = new Mesh(new SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), helmet);
  hat.position.set(0, 2.3, 0);
  hat.castShadow = true;
  person.add(hat);
  box(person, helmet, .52, .045, .57, 0, 2.3, .06);
  box(person, trousers, .33, .095, .055, 0, 2.18, .175);
}

type TreeSpot = [x: number, z: number, scale: number];
/** Hàng cây trên dải phân cách của đường dẫn vào cổng và quanh sân cổng. */
const GATE_TREES: TreeSpot[] = [[49.4, 144, .8], [49.4, 153, .85], [49.4, 158, .8], [36, 150, 1], [36, 160, 1.1], [64, 150, 1.1], [68, 158, 1]];

/** Cây xanh dọc đường và quanh khu nhà máy. */
function buildTrees(parent: Group, spots: TreeSpot[]): void {
  const trunkMat = mat('#6b5237', 0.95, 0.02);
  const leafMats = [mat('#3e7d4f', 1, 0), mat('#4c8a56', 1, 0), mat('#356b45', 1, 0)];
  spots.forEach(([x, z, scale], index) => {
    const tree = new Group();
    tree.position.set(x, QUAY_TOP_Y, z);
    tree.scale.setScalar(scale);
    parent.add(tree);
    const trunk = new Mesh(new CylinderGeometry(0.28, 0.42, 4.2, 8), trunkMat);
    trunk.position.y = 2.1;
    trunk.castShadow = true;
    tree.add(trunk);
    for (let layer = 0; layer < 3; layer += 1) {
      const crown = new Mesh(
        new ConeGeometry(2.4 - layer * 0.45, 3.6, 9),
        leafMats[(index + layer) % leafMats.length],
      );
      crown.position.y = 4.2 + layer * 1.4;
      crown.castShadow = true;
      tree.add(crown);
    }
  });
}

/** Tim hai đường ray cẩu bờ: phía nước và phía bãi. */
const CRANE_RAILS = STS_CRANE.rails;
/** Vị trí chờ của hai cẩu (z, m): xa nhau, gần hai đầu tàu. Làm hàng xong cẩu tự chạy về đây. */
export const CRANE_HOME = [-48, 48];
/** Khoảng cách tối thiểu giữa tâm hai xe nối nhau (m): xe dài 15,5 m. */
export const TRUCK_GAP = 18;
/** Khoảng cách tối thiểu giữa tâm hai cẩu trên cùng đường ray (m). */
export const CRANE_GAP = 10;
/** Thời gian đứng yên trước khi về vị trí chờ (s), để cẩu không chạy đi chạy lại giữa hai lượt. */
const CRANE_IDLE = 1.5;
/** Phần lượt cẩu đã qua khi khung chụp nhấc container lên khỏi chỗ cũ. */
export const PICKED = 0.36;
/** Lượt xếp dừng ở đây, khung chụp treo trên làn, cho tới khi xe đỗ xong. */
const AT_TRUCK = 0.24;
/** Lượt xếp qua đây thì container đã lên khỏi xe, xe được chạy. */
const CLEAR_TRUCK = 0.43;
/** Lượt dỡ dừng ở đây, container treo trên làn, cho tới khi xe đỗ xong. */
const OVER_LANE = 0.78;
const NO_CARGO: CraneCargo = { color: '#ffffff', short: false, id: 0 };
const RAIL_TOP = 0.36;

/** Hai đường ray cẩu bờ chạy dọc cầu tàu: nền, tà vẹt, thanh ray và chốt chặn hai đầu. */
function buildCraneRails(parent: Group): void {
  // Hai đầu ray dừng trước chỗ đường xe quay đầu và chỗ chuyển sang làn ra cổng.
  const length = 152;
  const bed = mat('#3f464b', 0.95, 0.02);
  const steel = mat('#c3ccd2', 0.35, 0.75);
  const stop = mat('#c2412d', 0.7, 0.1);
  const count = length / 2;
  const sleepers = new InstancedMesh(new BoxGeometry(1.7, 0.1, 0.5), mat('#8b8478', 0.95, 0.02), count * CRANE_RAILS.length);
  const matrix = new Matrix4();
  CRANE_RAILS.forEach((x, side) => {
    box(parent, bed, 2.1, 0.06, length, x, QUAY_TOP_Y + 0.03, 0);
    box(parent, steel, 0.5, 0.08, length, x, QUAY_TOP_Y + 0.15, 0);
    box(parent, steel, 0.24, RAIL_TOP - 0.19, length, x, QUAY_TOP_Y + (RAIL_TOP + 0.19) / 2, 0);
    for (const end of [-1, 1]) box(parent, stop, 1.1, 1.3, 0.8, x, QUAY_TOP_Y + 0.65, end * (length / 2 - 0.4));
    for (let i = 0; i < count; i += 1) {
      matrix.setPosition(x, QUAY_TOP_Y + 0.08, -length / 2 + 1 + i * 2);
      sleepers.setMatrixAt(side * count + i, matrix);
    }
  });
  sleepers.name = 'crane-sleepers';
  sleepers.receiveShadow = true;
  parent.add(sleepers);
}

function buildSTS(parent: Group, zPos: number, phase: number, hangingColor: string): CraneRig {
  const steel = mat('#f5b800', 0.55, 0.25);
  const steelDark = mat('#c48a06', 0.65, 0.3);
  const accent = mat('#23313d', 0.55, 0.2);
  const cabMat = mat('#e8eef2', 0.4, 0.1);

  const crane = new Group();
  crane.name = 'sts-crane';
  crane.position.set(0, QUAY_TOP_Y, zPos);
  parent.add(markMoving(crane));

  // Chân cẩu đứng trên cụm bánh xe chạy theo hai đường ray.
  const wheelGeometry = new CylinderGeometry(0.34, 0.34, 0.36, 14);
  const wheelMat = mat('#20262b', 0.6, 0.4);
  for (const x of CRANE_RAILS) {
    for (const dz of [-3.2, 3.2]) {
      box(crane, steel, 1.1, 33, 1.1, x, 17.5, dz);
      box(crane, steelDark, 0.9, 0.5, 2.8, x, 1.02, dz);
      for (const offset of [-0.95, 0, 0.95]) {
        const wheel = new Mesh(wheelGeometry, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, RAIL_TOP + 0.34, dz + offset);
        wheel.castShadow = true;
        crane.add(wheel);
      }
    }
    box(crane, steelDark, 1.4, 1.1, 8.2, x, 1.75, 0);
    box(crane, steel, 1.2, 1.4, 7.6, x, 32.8, 0);
  }
  for (const dz of [-3.2, 3.2]) {
    box(crane, steel, 16, 1.1, 1.1, 25, 32.8, dz);
  }

  // Cần chính vươn trên tàu và cần sau.
  box(crane, steel, STS_CRANE.boomLength, 1.5, 2.6, STS_CRANE.boomX, STS_CRANE.boomY, 0);
  box(crane, steelDark, 58, 0.5, 3.4, 12, 36.1, 0);
  box(crane, accent, 2.2, 1.8, 3, -16, 35.2, 0);

  // Tháp đỉnh hình chữ A và thanh giằng.
  const apex = new Vector3(STS_CRANE.apexX, STS_CRANE.apexY, 0);
  beamBetween(crane, steel, new Vector3(20, 35.7, -2.4), apex.clone().setZ(-0.8), 0.34);
  beamBetween(crane, steel, new Vector3(20, 35.7, 2.4), apex.clone().setZ(0.8), 0.34);
  beamBetween(crane, steel, new Vector3(34, 35.7, -2.4), apex.clone().setZ(-0.8), 0.34);
  beamBetween(crane, steel, new Vector3(34, 35.7, 2.4), apex.clone().setZ(0.8), 0.34);
  beamBetween(crane, steelDark, apex, new Vector3(-16, 35.8, 0), 0.13);
  beamBetween(crane, steelDark, apex, new Vector3(44, 35.8, 0), 0.13);
  box(crane, steelDark, 6, 3, 4.5, 40, 37.4, 0);

  // Xe con + tời treo container.
  const trolley = new Group();
  trolley.position.set(4, 34.1, 0);
  crane.add(markMoving(trolley));
  box(trolley, accent, 2.6, 1.1, 3.2, 0, 0.4, 0);
  box(trolley, cabMat, 1.8, 1.6, 1.8, -0.4, -1.2, 0);

  const hoist = new Group();
  trolley.add(hoist);
  const cables: Mesh[] = [];
  const cableLength = 7;
  const cableMat = mat('#10151a', 0.5, 0.4);
  for (const dx of [-0.9, 0.9]) {
    for (const dz of [-1.4, 1.4]) {
      const cable = new Mesh(new CylinderGeometry(0.05, 0.05, cableLength, 6), cableMat);
      cable.position.set(dx, -cableLength / 2, dz);
      cables.push(cable);
      hoist.add(markMoving(cable));
    }
  }
  const spreader = markMoving(box(hoist, steelDark, 2.2, 0.5, 5.4, 0, -cableLength, 0));
  const hanging = markMoving(box(hoist, detailContainer(mat(hangingColor, 0.55, 0.25)), 2.44, 2.59, 12.2, 0, -cableLength - 1.55, 0));
  hanging.name = 'hanging-container';

  return { crane, hanging, spreader, cables, trolley, hoist, phase };
}

function buildTruck(parent: Group, containerColor: string): Group {
  const truck = new Group();
  // Cùng độ nhám và độ kim loại để thân xe gộp thành một lưới.
  const cabMat = mat('#dfe5ea', 0.6, 0.2);
  const glassMat = mat('#16222e', 0.6, 0.2);
  const container = box(truck, detailContainer(mat(containerColor, 0.55, 0.25)), 2.44, 2.59, 12.2, 0, 2.295, -1.2);
  container.name = 'truck-container';
  box(truck, mat('#23272c', 0.6, 0.2), 2.3, 0.5, 15.5, 0, 0.75, 0);
  box(truck, cabMat, 2.3, 2.2, 2.2, 0, 1.75, 6.4);
  box(truck, glassMat, 2.0, 0.9, 0.15, 0, 2.2, 7.55);
  const wheelMat = mat('#101216', 0.6, 0.2);
  const wheelGeo = new CylinderGeometry(0.52, 0.52, 0.35, 12);
  for (const [wx, wz] of [
    [-1.15, 6.2],
    [1.15, 6.2],
    [-1.15, -4.5],
    [1.15, -4.5],
    [-1.15, -6.2],
    [1.15, -6.2],
  ] as const) {
    const wheel = new Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.52, wz);
    wheel.receiveShadow = true;
    wheel.castShadow = true;
    truck.add(wheel);
  }
  parent.add(markMoving(truck));
  return truck;
}

function buildBackdrop(parent: Group): BuoyRig[] {
  // Phao luồng tàu.
  const buoys: BuoyRig[] = [];
  const buoySpecs: Array<[number, number, string]> = [
    [-64, -26, '#c0392b'],
    [-64, 30, '#1e8449'],
    [-42, 0, '#d35400'],
  ];
  buoySpecs.forEach(([x, z, color], index) => {
    const buoy = new Group();
    buoy.position.set(x, 4.4, z);
    parent.add(markMoving(buoy));
    const base = new Mesh(new CylinderGeometry(0.9, 1.15, 1.1, 10), mat(color, 0.7, 0.1));
    base.position.y = 0.3;
    buoy.add(base);
    const top = new Mesh(new ConeGeometry(0.55, 1.2, 10), mat(color, 0.7, 0.1));
    top.position.y = 1.45;
    buoy.add(top);
    buoys.push({ group: buoy, phase: index * 1.7 });
  });


  // Sà lan neo ven bờ đối diện và chạy dọc sông.
  const barges: Array<[x: number, z: number, turn: number, loaded: boolean]> = [
    [-165, 78, 0.05, true], [-172, 150, -0.1, false], [-178, -190, 0.12, true], [-120, 215, 0.4, false],
  ];
  barges.forEach(([x, z, turn, loaded], index) => {
    const barge = new Group();
    barge.position.set(x, 4.4, z);
    barge.rotation.order = 'YXZ';
    barge.rotation.y = turn;
    parent.add(markMoving(barge));
    const hull = mat('#6e3f33', 0.65, 0.1);
    box(barge, hull, 9.5, 2.6, 44, 0, 0.2, 0);
    box(barge, hull, 7, 1.8, 4, 0, 0.7, 23.6);
    box(barge, mat('#3d464c', 0.65, 0.1), 8.6, 0.3, 42, 0, 1.6, 0);
    box(barge, mat('#e8ecee', 0.65, 0.1), 6.4, 2.6, 5, 0, 2.9, -18.5);
    box(barge, mat('#2c6b8f', 0.65, 0.1), 7, 0.3, 5.6, 0, 4.3, -18.5);
    if (loaded) {
      const geometry = new BoxGeometry(2.44, 2.59, 12.2);
      labelInstances(geometry, [0, 1, 2, 3, 4, 5].map((i) => i * 3 + index));
      const cargo = new InstancedMesh(geometry, detailContainer(mat('#ffffff', 0.7, 0.1)), 6);
      for (let i = 0; i < 6; i += 1) {
        cargo.setMatrixAt(i, new Matrix4().setPosition((i % 3 - 1) * 2.6, 3.05, i < 3 ? -7 : 6.5));
        cargo.setColorAt(i, new Color(YARD_COLORS[(i * 5 + index) % YARD_COLORS.length]));
      }
      barge.add(cargo);
    } else box(barge, mat('#b59b67', 0.65, 0.1), 6.6, 1.4, 30, 0, 2.2, 1.5);
    buoys.push({ group: barge, phase: index * 1.3, calm: true });
  });

  return buoys;
}

function buildQuayTraffic(group: Group) {
  // Tim đường xe nằm giữa hai chân cẩu.
  const outboundX = (CRANE_RAILS[0] + CRANE_RAILS[1]) / 2;
  /** Chỗ bắt đầu và kết thúc vòng quay đầu ở phía nam cầu tàu. */
  const turnZ = -68;
  /** Đoạn chuyển sang làn ra: từ sau chỗ xe dừng xa nhất dưới cẩu tới trước vạch dừng của cổng. */
  const shiftFrom = 64;
  const shiftTo = 114;
  const laneX = 2.25;
  const inX = GATE_LANES.in;
  const outX = GATE_LANES.out;
  const farX = DEPOT_X + 12;
  // Một chiều, không cắt nhau: từ kho ngoài cổng vào làn vào, dọc đường sau cầu tàu, vòng xuống dưới cẩu,
  // rồi chuyển dần sang làn ra của cổng.
  const shift = shiftLane([outboundX, shiftFrom], [outX, shiftTo]);
  /** Khoảng từ góc rẽ tới hai đầu khúc cua nối cổng với đường bộ; làn ra hẹp chỗ hơn vì sát dải phân cách. */
  const inTurn = 24, outTurn = 18;
  const inZ = LAND_ROAD_Z - laneX, outZ = LAND_ROAD_Z + laneX;
  const enter = bend([inX + inTurn, inZ], [inX, inZ - inTurn], Math.PI / 2);
  const uTurn = bend([inX, turnZ], [outboundX, turnZ], -Math.PI);
  const leave = bend([outX, outZ - outTurn], [outX + outTurn, outZ], -Math.PI / 2);
  const route = buildRoute([[farX, inZ], ...enter, ...uTurn, ...shift, ...leave, [farX, outZ]]);
  const length = route.length;
  /** Vị trí trên tuyến ứng với z = 0 dưới chân cẩu. */
  const laneZero = route.distanceAt(outboundX, 0);
  const apron = mat('#676e70');
  // Sân cổng nối cầu tàu với đường bộ, thấp hơn 4 cm vì chồng lên nền cầu tàu và nền bãi.
  box(group, apron, 34, quayHeight, 48, 49.7, quayCenterY - .04, 119);
  const asphalt = mat('#30373d', .96, .02);
  const white = mat('#fffdf2', .86, 0);
  const yellow = mat('#ffc331', .86, 0);
  const surfaces = new Map<MeshStandardMaterial, number[]>();
  for (const material of [asphalt, white, yellow]) surfaces.set(material, []);

  function band(material: MeshStandardMaterial, x: number, width: number, from: number, to: number) {
    const y = QUAY_TOP_Y + (material === asphalt ? .08 : .115);
    const left = x - width/2, right = x + width/2;
    surfaces.get(material)!.push(
      left,y,from, left,y,to, right,y,from,
      right,y,from, left,y,to, right,y,to,
    );
  }
  /** Mũi tên chỉ chiều chạy: `way` = 1 theo +z, -1 theo -z. */
  function arrow(x: number, z: number, way = 1) {
    const y = QUAY_TOP_Y + .115;
    band(white,x,.46,Math.min(z-3*way,z+.45*way),Math.max(z-3*way,z+.45*way));
    surfaces.get(white)!.push(x-1.15*way,y,z+.45*way, x,y,z+3*way, x+1.15*way,y,z+.45*way);
  }

  /** Dải mặt đường chạy theo một chuỗi điểm. */
  function ribbon(material: MeshStandardMaterial, points: Spot[], width: number) {
    const y = QUAY_TOP_Y + (material === asphalt ? .08 : .115);
    const left = beside(points, -width / 2), right = beside(points, width / 2);
    for (let i = 0; i + 1 < points.length; i += 1) {
      const [ax, az] = left[i], [bx, bz] = right[i];
      const [cx, cz] = left[i + 1], [dx, dz] = right[i + 1];
      surfaces.get(material)!.push(ax,y,az, cx,y,cz, bx,y,bz, bx,y,bz, cx,y,cz, dx,y,dz);
    }
  }

  // Mặt đường phủ hết tuyến xe chạy, kể cả các khúc cua.
  ribbon(asphalt, route.points, 6);
  /** Vạch mép và vạch đứt chạy theo khúc cong; dừng ở chỗ nhập vào phần đường của làn `other`. */
  const markCurve = (curve: Spot[], other: Spot[] = []) => {
    const clear = ([x, z]: Spot) => other.every(([ox, oz]) => Math.hypot(x - ox, z - oz) > 2.76);
    for (const side of [-1,1]) {
      ribbon(yellow,beside(curve,side*2.76).filter(clear),.22);
      const dashes = beside(curve,side*1.98);
      for (let i=2; i+3<dashes.length; i+=7) {
        const dash = dashes.slice(i,i+4);
        if (dash.every(clear)) ribbon(white,dash,.17);
      }
    }
  };
  markCurve(uTurn);
  markCurve(shift);
  // Hai làn nhập vào đường bộ: vạch trong của mỗi làn kéo tới khi chụm vào nhau.
  const roadX = inX + inTurn;
  const merge = [...leave];
  for (let x=outX+outTurn+1; x<roadX; x+=1) merge.push([x,outZ]);
  merge.push([roadX,outZ]);
  markCurve(enter,merge);
  markCurve(merge,enter);
  for (const side of [-1,1]) {
    band(yellow,outboundX+side*2.76,.22,turnZ,shiftFrom);
    for (let z=turnZ+1; z<shiftFrom-3; z+=7) band(white,outboundX+side*1.98,.17,z,z+3.5);
  }
  for (let z=-64; z<=64; z+=32) arrow(outboundX,z);

  // Đường vào và đường ra: mỗi chiều một làn cùng khổ, chạy suốt từ cầu tàu qua cổng ra đường bộ.
  const lane = (x: number, from: number, to: number) => {
    for (const side of [-1,1]) {
      band(yellow,x+side*2.76,.22,from,to);
      for (let z=from+1; z<to-3; z+=7) if (Math.abs(z+1.75-GATE_Z)>12) band(white,x+side*1.98,.17,z,z+3.5);
    }
  };
  lane(inX,turnZ,inZ-inTurn);
  lane(outX,shiftTo,outZ-outTurn);
  for (let z=-60; z<=96; z+=39) arrow(inX,z,-1);
  // Vạch dừng trước cổng.
  band(white,inX,5.2,GATE_Z+9.4,GATE_Z+9.9);
  band(white,outX,5.2,GATE_Z-9.9,GATE_Z-9.4);
  for (const z of [GATE_Z+15,GATE_Z-14]) arrow(inX,z,-1);
  for (const z of [GATE_Z-15,GATE_Z+14]) arrow(outX,z);
  box(group, mat('#6f9160', 1, 0), GATE_MEDIAN.width-.6, .3, 22, GATE_MEDIAN.x, QUAY_TOP_Y+.1, 151);

  // Đường bộ hai chiều ra kho hàng ngoài cổng.
  ribbon(asphalt,[[roadX,LAND_ROAD_Z],[DEPOT_X+1,LAND_ROAD_Z]],10);
  ribbon(yellow,[[roadX,outZ+2.76],[DEPOT_X,outZ+2.76]],.22);
  ribbon(yellow,[[roadX,inZ-2.76],[DEPOT_X,inZ-2.76]],.22);
  for (let x=roadX; x<DEPOT_X-4; x+=7) ribbon(white,[[x,LAND_ROAD_Z],[x+3.8,LAND_ROAD_Z]],.22);
  for (const [material, vertices] of surfaces) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
    geometry.computeVertexNormals();
    const mesh = new Mesh(geometry,material);
    mesh.name = material === asphalt ? 'quay-road' : 'quay-markings';
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const count = 22;
  /** Xe đã qua điểm này thì sắp vào dưới cẩu, không đổi có hàng hay trống nữa. */
  const nearCranes = laneZero - 70;
  /** Xe từ kho ra có chở sẵn container (lúc xếp hàng) hay chạy trống (lúc dỡ hàng). */
  let arriveLoaded = true;
  const pose = (truck: Group, s: number) => {
    // Đầu kéo và rơ moóc bám hai điểm trên tuyến nên xe tự quay theo khúc cua.
    const [ax, az] = route.at(s - 5);
    const [bx, bz] = route.at(s + 5);
    truck.position.set((ax + bx) / 2, QUAY_TOP_Y + .08, (az + bz) / 2);
    truck.rotation.y = Math.atan2(bx - ax, bz - az);
  };
  const fleet = Array.from({length: count}, (_, i) => {
    const paint = YARD_COLORS[(3*i) % YARD_COLORS.length];
    const truck = buildTruck(group, paint);
    truck.name = 'quay-truck';
    const cargo = truck.getObjectByName('truck-container') as Mesh;
    labelCargo(cargo.material, i);
    const s = i * length / count;
    pose(truck, s);
    return {truck, cargo, paint, s, speed: 5, stop: null as number | null};
  });

  type Truck = typeof fleet[number];

  const dress = (v: Truck) => {
    v.cargo.visible = arriveLoaded;
    v.cargo.scale.z = 1;
    (v.cargo.material as MeshStandardMaterial).color.set(v.paint);
  };
  /** Container trên xe mang màu, cỡ và tên hãng của món hàng này. */
  const paint = (v: Truck, item: CraneCargo) => {
    labelCargo(v.cargo.material, item.id);
    v.cargo.scale.z = item.short ? .5 : 1;
    (v.cargo.material as MeshStandardMaterial).color.set(item.color);
  };

  function advance(seconds: number) {
    if (seconds > 0) dispatch();
    while (seconds > 0) {
      const dt = Math.min(seconds, .05);
      seconds -= dt;
      const distances = fleet.map(v => v.s);
      const speeds = fleet.map(v => v.speed);
      fleet.forEach((v,i) => {
        const ahead = (i+1) % count;
        const gap = (distances[ahead] - v.s + length) % length;
        const room = Math.max(0, gap - TRUCK_GAP);
        const toStop = Math.max(0, (v.stop ?? Infinity) - v.s);
        const desired = Math.min(11.5, Math.sqrt(speeds[ahead]**2 + 9*room), Math.sqrt(9*toStop));
        v.speed += Math.max(-6*dt, Math.min(5*dt, desired - v.speed));
        v.s += Math.min(room, toStop, v.speed * dt);
        if (v.s >= length) {
          v.s -= length;
          dress(v);
        }
        pose(v.truck, v.s);
      });
    }
  }

  /** Bắt đầu xếp hoặc dỡ: xe còn ở xa đổi ngay cho đúng việc, để cẩu không phải chờ hết một vòng xe. */
  function prepare(loaded: boolean) {
    if (arriveLoaded === loaded) return;
    arriveLoaded = loaded;
    for (const v of fleet) if (v.stop === null && v.s < nearCranes) dress(v);
  }
  /** Hết việc: xe mới lại chở hàng ra vào như thường, xe đang trên đường giữ nguyên. */
  const resume = () => { arriveLoaded = true; };

  /** Quãng đường tới chỗ dừng để thùng xe nằm ngay dưới cẩu. */
  const stopAt = (z: number) => laneZero + z + 1.2;
  /** Việc của mỗi cẩu: cẩu 0 đứng đầu làn, cẩu 1 đứng cuối làn. */
  const posts = [0, 1].map(() => ({
    /** Cần xe có hàng hay xe trống, đỗ ở đâu; null là không cần xe. */
    call: null as { z: number; loaded: boolean } | null,
    truck: undefined as Truck | undefined,
    /** Đang gắp khỏi xe hoặc thả lên xe: xe phải đứng yên. */
    held: false,
  }));
  const parked = (v: Truck, z: number) => v.stop !== null && Math.abs(stopAt(z) - v.s) <= .001;

  /**
   * Chia xe cho hai cẩu. Làn xe một chiều nên xe của cẩu cuối làn phải chạy trước; nếu không, xe đỗ ở cẩu đầu làn
   * chắn nó. Chia lại ở mỗi bước theo việc hiện tại, nên không xe nào giữ chỗ cũ mà làm kẹt đoàn.
   */
  function dispatch() {
    const [near, far] = posts;
    const line = [...fleet].sort((a, b) => b.s - a.s);
    const able = (v: Truck, { z, loaded }: { z: number; loaded: boolean }) =>
      v.cargo.visible === loaded && (v.stop === stopAt(z) || stopAt(z) - v.s >= v.speed ** 2 / 12);
    const between = (a: Truck, b: Truck) => line.filter((v) => v.s < a.s && v.s > b.s).length;
    const apart = near.call && far.call ? far.call.z - near.call.z : Infinity;
    if (!far.held) {
      const { call } = far;
      // Các xe theo sau không dừng ở cẩu đầu làn sẽ dồn vào khoảng giữa hai cẩu, nên phải đủ chỗ cho chúng.
      const fits = (v: Truck) => {
        if (!near.call || near.held) return true;
        const follower = line.find((w) => w.s < v.s && able(w, near.call!));
        return !!follower && (between(v, follower) + 1) * TRUCK_GAP <= apart;
      };
      far.truck = call ? line.find((v) => !(near.held && v === near.truck) && able(v, call) && fits(v)) : undefined;
    }
    if (!near.held) {
      const { call } = near;
      const ahead = far.truck;
      const choices = !call || (far.call && !ahead) ? [] : line.filter((v) => (!ahead || v.s < ahead.s) && able(v, call));
      const [first, second] = choices;
      // Còn chỗ thì cho một xe lên trước, chờ sẵn giữa hai cẩu để lượt sau tới cẩu cuối làn cho kịp.
      // Giữa hai cẩu còn cả xe vừa làm xong ở cẩu đầu làn, nên phải đủ chỗ cho ba xe thì lượt nào cũng có xe chờ sẵn.
      const waiting = !!ahead && !!call && line.some((v) => v.s < ahead.s && !able(v, call) && able(v, far.call!));
      const roomy = ahead && second && !waiting && apart >= Math.max(3, between(ahead, first) + 2) * TRUCK_GAP && !parked(first, call!.z);
      near.truck = roomy ? second : first;
    }
    for (const v of fleet) if (!posts.some((post) => post.truck === v)) v.stop = null;
    for (const { truck, call, held } of posts) if (truck && call && !held) truck.stop = stopAt(call.z);
  }

  /**
   * Đoán xe nào sẽ về cẩu nào để chất sẵn đúng hàng từ xa, không đổi màu hay đổi cỡ ngay dưới cẩu. Xe đã qua cẩu đầu
   * làn là của cẩu cuối làn; các xe còn lại lần lượt về cẩu cuối làn rồi cẩu đầu làn, như cách chia xe ở trên.
   */
  function expectCargo([near, far]: readonly [CraneCargo[], CraneCargo[]]) {
    const [nearPost, farPost] = posts;
    const from = nearPost.truck?.s ?? -Infinity;
    const until = farPost.truck?.s ?? (farPost.call ? stopAt(farPost.call.z) : Infinity);
    const line = fleet.filter((v) => v.cargo.visible && v !== nearPost.truck && v !== farPost.truck && v.s < until).sort((a, b) => b.s - a.s);
    const passed = line.filter((v) => v.s > from).length;
    const order = far.slice(0, passed);
    for (let i = 0; i < Math.max(near.length, far.length - passed); i += 1) {
      order.push(...[far[passed + i], near[i]].filter(Boolean));
    }
    line.forEach((v, i) => { if (order[i] && v.s < nearCranes) paint(v, order[i]); });
  }
  return {advance, posts, parked, prepare, paint, expectCargo, resume, outboundX};
}

/** Cạnh ô khi gộp nền tĩnh (m): đủ lớn để ít lệnh vẽ, đủ nhỏ để bỏ được phần ngoài khung nhìn. */
const CELL = 80;
/** Khu ở sát ngoài khung nhìn vẫn có thể đổ bóng vào trong (m). */
const SHADOW_REACH = 15;

export function buildPortScene(): PortScene {
  const group = new Group();
  const concrete = mat('#878d93', 0.95, 0.02);
  const concreteDark = mat('#6b7178', 0.95, 0.02);
  const black = mat('#1d2329', 0.8, 0.1);
  const yellow = mat('#d9a514', 0.7, 0.05);
  const rust = mat('#7a4a35', 0.85, 0.1);

  // Mặt nước.
  const water = new Mesh(
    new PlaneGeometry(1280, 1280),
    new MeshStandardMaterial({
      color: '#14707f',
      roughness: 0.85,
      metalness: 0,
      transparent: true,
      opacity: 0.74,
      side: DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 4.6;
  water.receiveShadow = true;
  const waveTime = { value: 0 };
  water.material.onBeforeCompile = (shader) => {
    shader.uniforms.waveTime = waveTime;
    shader.vertexShader = 'varying vec2 seaPos;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nseaPos = position.xy;');
    shader.fragmentShader = 'varying vec2 seaPos; uniform float waveTime;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      vec2 p = seaPos + 1.4 * sin(seaPos.yx * 0.37 + waveTime * 0.35)
                     + 0.48 * cos(seaPos.xy * 0.89 - waveTime * 0.55);
      float wave = sin(p.x * 1.7 + p.y * 0.7 + waveTime)
                 + 0.65 * sin(p.y * 2.3 - p.x * 0.55 - waveTime * 1.3)
                 + 0.35 * cos(p.x * 3.1 + p.y * 1.2 - waveTime);
      diffuseColor.rgb *= 1.0 + 0.045 * wave;
      if (!gl_FrontFacing) {
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.32, 0.40), 0.28 + 0.08 * wave);
        diffuseColor.a = 0.82;
      }`)
      // Từ three r188 đèn bán cầu phản chiếu cả lên vật liệu nhám, làm nước bạc màu.
      .replace('#include <lights_fragment_end>', 'radiance = vec3(0.0);\n#include <lights_fragment_end>');
  };

  // Nền bãi container và tường rào quanh bãi.
  box(group, mat('#767b7e', 0.98, 0.02), YARD_END_X - 50, quayHeight, 2 * YARD_HALF_Z, (50 + YARD_END_X) / 2, quayCenterY, 0);
  const fence = mat('#c9ced1', 0.9, 0.02);
  for (const side of [-1, 1]) {
    const west = side > 0 ? 66 : 50.4;
    box(group, fence, YARD_END_X - west, 1.9, 0.3, (west + YARD_END_X) / 2, QUAY_TOP_Y + 0.95, side * (YARD_HALF_Z - 0.4));
  }
  box(group, fence, 0.3, 1.9, 2 * YARD_HALF_Z - 0.8, YARD_END_X - 0.4, QUAY_TOP_Y + 0.95, 0);

  // Cầu tàu.
  // Dừng đúng mép nền bãi (x = 50): hai mặt nền trùng cao độ mà chồng lên nhau sẽ nhấp nháy.
  box(group, concrete, 50 - QUAY_EDGE_X, quayHeight, 196, (50 + QUAY_EDGE_X) / 2, quayCenterY, 0);
  box(group, concreteDark, 1.2, quayHeight, 196, QUAY_EDGE_X + 0.2, quayCenterY, 0);
  box(group, yellow, 0.55, 0.08, 196, QUAY_EDGE_X + 0.9, QUAY_TOP_Y + 0.04, 0);

  for (let z = -90; z <= 90; z += 10) {
    box(group, black, 0.6, 4.4, 1.5, QUAY_EDGE_X - 0.25, 3.2, z);
  }
  for (let z = -84; z <= 84; z += 12) {
    const bollard = new Mesh(new CylinderGeometry(0.32, 0.42, 0.9, 12), black);
    bollard.position.set(QUAY_EDGE_X + 1.1, QUAY_TOP_Y + 0.45, z);
    bollard.castShadow = true;
    bollard.receiveShadow = true;
    group.add(bollard);
    const cap = new Mesh(new CylinderGeometry(0.5, 0.5, 0.22, 12), rust);
    cap.position.set(bollard.position.x, QUAY_TOP_Y + 0.95, z);
    cap.castShadow = true;
    group.add(cap);
  }

  // Dây buộc tàu.
  const rope = mat('#14181d', 0.9, 0);
  const bollardX = QUAY_EDGE_X + 1.1;
  const bollardY = QUAY_TOP_Y + 0.7;
  mooringLine(group, rope, new Vector3(10.8, 14.8, 62), new Vector3(bollardX, bollardY, 72));
  mooringLine(group, rope, new Vector3(12.1, 14.2, 52), new Vector3(bollardX, bollardY, 60));
  mooringLine(group, rope, new Vector3(11.2, 14.6, -60), new Vector3(bollardX, bollardY, -72));
  mooringLine(group, rope, new Vector3(12.0, 14.1, -50), new Vector3(bollardX, bollardY, -60));

  const lampMaterials: MeshStandardMaterial[] = [];
  const lamps = buildLampLights(group);
  for (const side of [-1, 1]) {
    // Cạnh tàu: giữa ray phía nước và mép đường xe, nhìn về phía tàu.
    buildSupervisor(group, 20, 34 * side, 8, 26 * side);
    buildSupervisor(group, 36, 48 * side, 25, 36 * side);
    buildSupervisor(group, 78.2, 5.7 * side, 70, 1 * side);
  }
  // Chờ chếch phía sau đuôi, không che thân tàu ở góc nhìn mặc định và khi nhìn từ mạn phải.
  const tug = buildTugboat(group);
  tug.position.set(-45, 4.5, -105);
  tug.rotation.order = 'YXZ';
  tug.rotation.y = -0.5;

  buildCraneRails(group);
  const cranes: CraneRig[] = [
    buildSTS(group, CRANE_HOME[0], 0, '#2f6da3'),
    buildSTS(group, CRANE_HOME[1], 2.4, '#c2512f'),
  ];

  const traffic = buildQuayTraffic(group);
  const jobs = cranes.map(rig => {
    rig.hanging.visible = false;
    return {
      start: new Vector3(),
      pickupZ: 0,
      active: false,
      /** Đang chạy dọc ray tới bay ở xa trước khi bắt đầu lượt cẩu. */
      travelling: false,
      idle: 0,
      speed: 0,
    };
  });

  mergeStatic(group, CELL);

  let forklifts: ForkliftRig[] = [];
  let stackers: Array<(time: number) => void> = [];
  let yardCranes: YardCraneRig[] = [];
  let buoys: BuoyRig[] = [];
  let waitingShip: ReturnType<typeof buildWaitingShip> | null = null;

  // Các khu ngoài cầu tàu chỉ được dựng khi camera nhìn tới. `bounds` là vùng khu đó chiếm chỗ (m).
  const area = (x0: number, x1: number, y1: number, z0: number, z1: number) =>
    new Box3(new Vector3(x0, QUAY_BASE_Y, z0), new Vector3(x1, y1, z1)).expandByScalar(SHADOW_REACH);
  const waiting: Array<{ bounds: Box3; cell: number; build: (sector: Group) => void }> = [
    {
      bounds: area(34, YARD_END_X, 28, -YARD_HALF_Z, YARD_HALF_Z),
      cell: 2 * CELL,
      build: (sector) => {
        forklifts = buildYard(sector);
        stackers = [
          buildYardStacker(sector, 1, ['#2274b2', '#e88029']),
          buildYardStacker(sector, -1, ['#25844e', '#e4e3d9']),
        ];
        const rigs = YARD_CRANES.map(([block, z, color], i) =>
          buildYardCrane(sector, yardCenters[block], z, color, i * 1.7));
        // Hai cẩu gần cầu tàu chạy xe con; các cẩu còn lại đứng yên và gộp vào nền.
        yardCranes = rigs.slice(0, 2);
        for (const [i, rig] of rigs.slice(2).entries()) {
          rig.trolley.position.x = rig.x + 5 * Math.sin(i * 2.1);
          rig.trolley.userData.moving = false;
        }
        buildYardLights(sector, lampMaterials);
        // Hai người theo dõi hai cẩu bãi gần tàu, đứng sát khối container và ngoài làn xe.
        for (const [block, z] of YARD_CRANES.slice(0, 2)) {
          buildSupervisor(sector, yardCenters[block] - YARD_CRANE_HALF_SPAN + 0.3, z + 9, yardCenters[block], z);
        }
      },
    },
    {
      bounds: area(32, 70, 21, 95, 170),
      cell: CELL,
      build: (sector) => {
        buildGate(sector, lampMaterials);
        // Người kiểm xe đứng trên đảo cạnh ca bin làn vào, nhìn ra xe đang tới.
        buildSupervisor(sector, GATE_LANES.in + 3.8, GATE_Z + 3, GATE_LANES.in, GATE_Z + 8, 0.33);
        buildMedianLamps(sector, lampMaterials);
        buildTrees(sector, GATE_TREES);
      },
    },
    {
      bounds: area(-190, -40, 14, -220, 245),
      cell: 2 * CELL,
      build: (sector) => { buoys = buildBackdrop(sector); },
    },
    {
      bounds: area(-640, 640, 90, -640, 640),
      cell: Infinity,
      build: buildLand,
    },
    {
      // Tàu khác neo chờ cầu ở khúc sông rộng, cách bến hơn 200 m.
      bounds: area(-115, 75, 50, -340, -240),
      cell: Infinity,
      build: (sector) => {
        waitingShip = buildWaitingShip();
        waitingShip.group.position.set(-20, 0, -290);
        waitingShip.group.rotation.y = 1.3;
        sector.add(markMoving(waitingShip.group));
      },
    },
  ];
  const frustum = new Frustum();
  const viewMatrix = new Matrix4();
  let clock = { time: 0, draft: water.position.y };
  let night = false;

  const loadVisible = (camera: Camera): boolean => {
    if (!waiting.length || !group.visible) return false;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // Mỗi lần gọi chỉ dựng một khu để không khựng hình.
    const index = waiting.findIndex((item) => frustum.intersectsBox(item.bounds));
    if (index < 0) return false;
    const [{ build, cell }] = waiting.splice(index, 1);
    const sector = new Group();
    build(sector);
    mergeStatic(sector, cell);
    group.add(sector);
    update(clock.time, clock.draft);
    applyNight();
    return true;
  };

  const update = (time: number, draft: number): void => {
    clock = { time, draft };
    waveTime.value = time;
    water.position.y = draft + Math.sin(time * 0.55) * 0.04;
    for (const crane of yardCranes) {
      crane.trolley.position.x = crane.x + 6.5 * Math.sin(time * 0.28 + crane.phase);
    }
    // Hai xe nâng container làm lệch nhịp nhau.
    stackers.forEach((move, i) => move(time + (i * STACKER_CYCLE) / 2.6));
    if (waitingShip) waitingShip.group.position.y = draft - waitingShip.draft + 0.05 * Math.sin(time * 0.4);
    tug.position.y = draft + 0.12 * Math.sin(time * 0.9);
    tug.rotation.z = 0.02 * Math.sin(time * 0.7);
    for (const buoy of buoys) {
      if (buoy.calm) {
        buoy.group.position.y = draft + Math.sin(time * 0.5 + buoy.phase) * 0.06;
        continue;
      }
      buoy.group.position.y = draft + Math.sin(time * 0.9 + buoy.phase) * 0.18;
      buoy.group.rotation.z = 0.08 * Math.sin(time * 0.7 + buoy.phase);
      buoy.group.rotation.x = 0.06 * Math.cos(time * 0.55 + buoy.phase);
    }
    for (const { group: vehicle, from, to, period, phase } of forklifts) {
      vehicle.position.z = from + (to - from) * (0.5 - 0.5 * Math.cos((time / period + phase) * 2 * Math.PI));
    }
  };

  function applyNight(): void {
    for (const material of lampMaterials) material.emissiveIntensity = night ? 1.3 : 0.05;
    for (const light of lamps) light.visible = night;
  }
  const setNight = (next: boolean): void => {
    if (next === night) return;
    night = next;
    applyNight();
  };

  const dispose = (): void => {
    water.geometry.dispose();
    water.material.dispose();
    const materials = new Set<MeshStandardMaterial>();
    group.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list) materials.add(material as MeshStandardMaterial);
    });
    materials.forEach((material) => material.dispose());
  };

  function drive(index: number, delta: number, target: Vector3 | null, p: number, cargo: CraneCargo = NO_CARGO, mode: 'load' | 'discharge' = 'load', next?: CraneCargo,
    stops: TruckStops = { now: target?.z ?? 0, next: target?.z ?? 0 }) {
    const {crane, hanging, cables, trolley, spreader} = cranes[index];
    const job = jobs[index];
    const post = traffic.posts[index];
    const mix = (a:number,b:number,t:number) => a + (b-a)*t;
    const ramp = (a:number,b:number) => {
      const t = Math.max(0, Math.min(1, (p-a)/(b-a)));
      return t*t*(3-2*t);
    };
    const high = 6;
    let length: number;
    hanging.visible = false;
    /** Chạy dọc ray tới `z`: tăng tốc đều, chậm dần khi gần tới. Trả về quãng còn lại. */
    const travel = (z: number) => {
      const rest = z - crane.position.z;
      job.speed = Math.min(job.speed + 16 * delta, 22, .6 + 1.6*Math.abs(rest));
      crane.position.z += Math.sign(rest) * Math.min(Math.abs(rest), job.speed * delta);
      return Math.abs(z - crane.position.z);
    };
    const raise = () => Math.max(high, -spreader.position.y - delta * 24);
    let moving = false;
    const unloading = mode === 'discharge';
    if (!target) {
      post.held = false;
      job.active = false;
      job.travelling = false;
      job.idle += delta;
      // Xe đã gọi trước đợi thêm một chút, phòng khi có việc ngay.
      if (job.idle > CRANE_IDLE) post.call = null;
      if (jobs.every((item) => item.idle > CRANE_IDLE)) traffic.resume();
      length = raise();
      moving = -spreader.position.y > high;
      if (length <= high) {
        const x = mix(trolley.position.x, traffic.outboundX, 1-Math.exp(-delta*2));
        moving ||= Math.abs(x - trolley.position.x) > 1e-4;
        trolley.position.x = x;
        if (job.idle > CRANE_IDLE) {
          // Cẩu kia đang chắn đường thì chờ ở khoảng cách an toàn.
          const other = cranes[1-index].crane.position.z;
          const home = index === 0 ? Math.min(CRANE_HOME[0], other - CRANE_GAP) : Math.max(CRANE_HOME[1], other + CRANE_GAP);
          if (Math.abs(home - crane.position.z) > 1e-3) {
            travel(home);
            moving = true;
          } else job.speed = 0;
        }
      }
    } else {
      job.idle = 0;
      traffic.prepare(!unloading);
      if (!job.active) {
        job.active = true;
        job.speed = 0;
        job.travelling = Math.abs((unloading ? target.z : stops.now) - crane.position.z) > 18;
        job.start.set(trolley.position.x, -spreader.position.y, crane.position.z);
        job.pickupZ = stops.now;
      }
      const pickZ = unloading ? target.z : job.pickupZ;
      if (job.travelling) {
        // Kéo khung chụp lên hết rồi mới chạy, để không quệt vào hàng trên boong.
        length = raise();
        if (length <= high) {
          if (travel(pickZ) < 6) job.travelling = false;
          // Cẩu kia đang chờ mà đứng chắn thì cũng phải chạy về bay của nó; cẩu rảnh thì bị đẩy đi cùng.
          const other = jobs[1-index];
          if (job.travelling && other.active && Math.abs(cranes[1-index].crane.position.z - crane.position.z) <= CRANE_GAP + .01) other.travelling = true;
        }
        job.start.set(trolley.position.x, length, crane.position.z);
        p = 0;
      }
      const { truck } = post;
      /** Xe đúng loại đã đỗ hẳn ở chỗ của lượt này. */
      const ready = !!truck && truck.cargo.visible !== unloading && traffic.parked(truck, job.pickupZ);
      const now = { z: job.pickupZ, loaded: !unloading };
      const later = next ? { z: stops.next, loaded: !unloading } : null;
      if (unloading) {
        // Container chỉ hạ khi xe đã dừng hẳn, và xe chỉ chạy khi hàng đã nằm trên rơ moóc.
        if (!post.held && !ready) p = Math.min(p, OVER_LANE);
        post.held = p > OVER_LANE && p < 1;
        post.call = p < 1 ? now : later;
        if (truck && p >= 1) {
          traffic.paint(truck, cargo);
          truck.cargo.visible = true;
        }
      } else {
        if (!post.held && !ready) p = p < CLEAR_TRUCK ? Math.min(p, AT_TRUCK) : p;
        post.held = p > AT_TRUCK && p < CLEAR_TRUCK;
        post.call = p < CLEAR_TRUCK ? now : later;
        if (truck) {
          traffic.paint(truck, p < CLEAR_TRUCK ? cargo : next ?? cargo);
          if (post.held) truck.cargo.visible = p < PICKED;
        }
      }
      const onTruck = trolley.position.y - (.08 + 2.295) - 1.545;
      const aboard = QUAY_TOP_Y + trolley.position.y - target.y - 1.545;
      const [pickup, drop] = unloading ? [aboard, onTruck] : [onTruck, aboard];
      const dropZ = unloading ? job.pickupZ : target.z;
      crane.position.z = mix(job.start.z, pickZ, ramp(.10,.24))
        + (dropZ-pickZ)*ramp(.55,.78);
      // Move a parked neighbour out of the working bay on the same rails.
      const neighbour = cranes[1-index].crane;
      if (index === 0) neighbour.position.z = Math.max(neighbour.position.z, crane.position.z + CRANE_GAP);
      else neighbour.position.z = Math.min(neighbour.position.z, crane.position.z - CRANE_GAP);
      const pickX = unloading ? target.x : traffic.outboundX;
      const dropX = unloading ? traffic.outboundX : target.x;
      trolley.position.x = mix(job.start.x, pickX, ramp(0.10,0.24)) + (dropX-pickX)*ramp(0.55,0.78);
      length = mix(job.start.y,high,ramp(0,0.10)) + (pickup-high)*(ramp(0.24,0.36)-ramp(0.36,0.55))
        + (drop-high)*ramp(0.78,1);
      labelCargo(hanging.material, cargo.id);
      hanging.visible = p >= PICKED && p < 1;
      hanging.scale.z = cargo.short ? .5 : 1;
      (hanging.material as MeshStandardMaterial).color.set(cargo.color);
      if (p >= 1) job.active = false;
    }
    for (const cable of cables) {
      cable.scale.y = length/7;
      cable.position.y = -length/2;
    }
    spreader.position.y = -length;
    hanging.position.y = -length-1.545;
    // Cẩu không có hàng: trả về 1 khi còn đang chuyển động để khung hình được vẽ lại.
    return target ? p : Number(moving);
  }
  return { group, water, update, loadVisible, setNight, dispose, drive, advanceTraffic: traffic.advance, expectCargo: traffic.expectCargo };
}
