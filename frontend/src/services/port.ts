import { detailContainer, labelInstances, labelCargo } from './containerFinish';
import {
  BoxGeometry,
  Color,
  ConeGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  DoubleSide,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  SphereGeometry,
  Vector3,
} from 'three';
import { mulberry32 } from '../utils/math';

/**
 * Cảng mô phỏng bằng hình học thủ tục: mặt nước, cầu tàu (fender, bollard,
 * vạch mép), bãi container, cột đèn, dây buộc tàu và hai cẩu
 * giàn STS có xe con di chuyển dọc cần.
 */

export const QUAY_EDGE_X = 14.2;
export const QUAY_TOP_Y = 6.9;
export const QUAY_BASE_Y = -3;
// Đáy phẳng giả định cho bài mô phỏng, chưa có số liệu khảo sát.
export const BERTH_BED_Y = QUAY_BASE_Y;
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

interface ForkliftRig {
  group: Group;
  laneZ: number;
  laneX: number;
  speed: number;
  offset: number;
  dir: 1 | -1;
}

interface YardCraneRig {
  trolley: Group;
  phase: number;
}

interface SmokePuff {
  mesh: Mesh;
  material: MeshBasicMaterial;
  base: Vector3;
  offset: number;
}

interface FlareRig {
  flame: Mesh;
  light: PointLight;
}

interface BuoyRig {
  group: Group;
  phase: number;
}

export interface PortScene {
  advanceTraffic: (seconds: number) => void;
  drive: (index: number, delta: number, target: Vector3 | null, progress: number, color: string, short: boolean, cargoId?: number, mode?: 'load' | 'discharge') => number;
  water: Mesh;
  group: Group;
  update: (time: number, draft: number) => void;
  /** Bật sáng đèn khi trời tối (chủ đề tối). */
  setNight: (night: boolean) => void;
  dispose: () => void;
}

const mat = (color: string, roughness = 0.85, metalness = 0.08): MeshStandardMaterial =>
  new MeshStandardMaterial({ color, roughness, metalness });

function box(
  parent: Group,
  material: MeshStandardMaterial,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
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

function buildForklift(parent: Group, color: string): Group {
  const forklift = new Group();
  const bodyMat = mat(color, 0.6, 0.2);
  const darkMat = mat('#20262c', 0.8, 0.15);
  box(forklift, bodyMat, 2.4, 1.5, 4.2, 0, 1.25, 0);
  box(forklift, mat('#e9edf0', 0.4, 0.2), 2.2, 1.6, 1.8, 0, 2.4, 0.8);
  box(forklift, mat('#16222e', 0.25, 0.45), 2.25, 0.8, 0.12, 0, 2.6, 1.72);
  for (const dx of [-0.85, 0.85]) {
    box(forklift, darkMat, 0.22, 3.6, 0.24, dx, 2.5, -2.2);
    box(forklift, darkMat, 0.18, 0.16, 2.4, dx, 0.75, -3.2);
  }
  box(forklift, darkMat, 2.2, 0.16, 0.24, 0, 0.75, -4.2);
  const wheelGeo = new CylinderGeometry(0.52, 0.52, 0.3, 12);
  for (const [wx, wz] of [[-1.2, 1.2], [1.2, 1.2], [-1.2, -1.2], [1.2, -1.2]] as const) {
    const wheel = new Mesh(wheelGeo, darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.52, wz);
    wheel.castShadow = true;
    forklift.add(wheel);
  }
  parent.add(forklift);
  return forklift;
}

const yardCenters = [64, 79, 94] as const;
const forkliftLanes = [71.5, 86.5] as const;

function buildYard(parent: Group): ForkliftRig[] {
  const geometry = new BoxGeometry(2.44, 2.59, 12.2);
  const material = new MeshStandardMaterial({ roughness: 0.7, metalness: 0.15 });
  detailContainer(material);
  const placements: Array<{ x: number; y: number; z: number; color: Color }> = [];

  // Bãi chờ sát cầu tàu và bãi chính dùng chung lối ngang ở giữa.
  const random = mulberry32(42);
  const paint = mat('#e4b844');
  function block(center: number, side: number, heights: number[], rows: number) {
    const slots = heights.length;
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
        const tiers = heights[bay] + (rows === 3 && row === 1 ? 1 : 0);
        let previous = -1;
        for (let level = 0; level < tiers; level++) {
          const pick = Math.floor(random() * YARD_COLORS.length);
          const tone = pick === previous ? (pick + 5) % YARD_COLORS.length : pick;
          previous = tone;
          const color = new Color(YARD_COLORS[tone]).multiplyScalar(.89 + .16 * random());
          placements.push({ x, y: QUAY_TOP_Y + (level + .5) * 2.59, z, color });
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    block(41.5, side, [2, 3, 2], 4);
    yardCenters.forEach(center => block(center, side, [2, 3, 4, 4, 3, 2], 3));
  }

  labelInstances(geometry, placements.map((_,i) => i));
  const instanced = new InstancedMesh(geometry, material, placements.length);
  const matrix = new Matrix4();
  placements.forEach((item, index) => {
    matrix.setPosition(item.x, item.y, item.z);
    instanced.setMatrixAt(index, matrix);
    instanced.setColorAt(index, item.color);
  });
  instanced.name = 'yard-containers';
  instanced.castShadow = true;
  instanced.receiveShadow = true;
  parent.add(instanced);

  // Đường di chuyển ngang và dọc trong bãi.
  const laneMat = mat('#434a50', 0.96, 0.02);
  const dashMat = mat('#e8e6df', 0.8, 0.05);
  box(parent, laneMat, 41, 0.08, 9, 80, QUAY_TOP_Y + 0.04, 0);
  for (let x = 62; x <= 98; x += 6) {
    box(parent, dashMat, 2.6, 0.1, 0.25, x, QUAY_TOP_Y + 0.11, 0);
  }
  for (const x of forkliftLanes) {
    for (const sign of [-1,1]) {
      box(parent, laneMat, 4.2, .08, 85.5, x, QUAY_TOP_Y + .04, sign * 47.25);
    }
    for (let z = -86; z <= 86; z += 6) {
      if (Math.abs(z) < 6) continue;
      box(parent, dashMat, 0.25, 0.1, 2.6, x, QUAY_TOP_Y + 0.11, z);
    }
  }

  const forklifts: ForkliftRig[] = [
    { group: buildForklift(parent, '#d9a514'), laneZ: 0, laneX: 60, speed: 5.5, offset: 0, dir: 1 },
    { group: buildForklift(parent, '#d9a514'), laneZ: 0, laneX: 96, speed: 4.2, offset: 22, dir: -1 },
    { group: buildForklift(parent, '#d97706'), laneZ: -47, laneX: forkliftLanes[0], speed: 6, offset: 60, dir: 1 },
    { group: buildForklift(parent, '#d97706'), laneZ: 47, laneX: forkliftLanes[1], speed: 5, offset: 110, dir: -1 },
  ];
  for (const rig of forklifts) {
    if (rig.laneZ === 0) rig.group.rotation.y = rig.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    else rig.group.rotation.y = rig.dir === 1 ? Math.PI : 0;
  }
  return forklifts;
}

/** Cẩu giàn bãi (RTG) đặt vắt qua khối container, có xe con chạy ngang. */
function buildYardCrane(parent: Group, x: number, z: number, color: string, phase: number): YardCraneRig {
  const halfSpan = 5.1;
  const crane = new Group();
  crane.position.set(x, QUAY_TOP_Y, z);
  parent.add(crane);
  const steel = mat(color, 0.6, 0.25);
  const dark = mat('#2e3942', 0.7, 0.3);

  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      box(crane, dark, 1.0, 16, 1.0, side * halfSpan, 8, end * 5.6);
      box(crane, dark, 1.4, 0.5, 1.8, side * halfSpan, 0.3, end * 5.6);
      const wheel = new Mesh(new CylinderGeometry(0.6, 0.6, 0.4, 12), mat('#101216', 0.9, 0));
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(side * halfSpan, 0.6, end * 5.6);
      crane.add(wheel);
    }
    box(crane, steel, 2 * halfSpan + 1.2, 1.1, 1.1, 0, 16.1, side * 5.6);
    beamBetween(crane, steel, new Vector3(side * halfSpan, 16.4, -5.6),
      new Vector3(0, 19.2, -5.6), 0.22);
    beamBetween(crane, steel, new Vector3(side * halfSpan, 16.4, 5.6),
      new Vector3(0, 19.2, 5.6), 0.22);
  }
  box(crane, steel, 1.2, 1.2, 12.4, -halfSpan, 18.3, 0);
  box(crane, steel, 1.2, 1.2, 12.4, halfSpan, 18.3, 0);

  const cab = box(crane, mat('#dfe6ea', 0.4, 0.2), 2.2, 2.0, 2.4, halfSpan, 13.4, 5.3);
  cab.castShadow = true;
  const trolley = new Group();
  const trolleyHeight = 15.3;
  const cableLength = trolleyHeight - 5 * 2.59 - .25 - .7;
  trolley.position.set(0, trolleyHeight, 0);
  crane.add(trolley);
  box(trolley, steel, 3.2, 1.0, 3.6, 0, 0, 0);
  for (const dx of [-1.1, 1.1]) {
    for (const dz of [-1.2, 1.2]) {
      const cable = new Mesh(new CylinderGeometry(0.04, 0.04, cableLength, 6), mat('#10151a', 0.5, 0.4));
      cable.position.set(dx, -cableLength / 2, dz);
      trolley.add(cable);
    }
  }
  box(trolley, dark, 2.6, 0.5, 6.4, 0, -cableLength, 0);
  return { trolley, phase };
}

/** Cột đèn sân bãi dọc các đường xe và quanh các khối container. */
function buildYardLights(
  parent: Group,
  lampMaterials: MeshStandardMaterial[],
  lamps: PointLight[],
): void {
  const poleMat = mat('#39434d', 0.7, 0.3);
  const lampMat = new MeshStandardMaterial({
    color: '#fff3c4',
    emissive: '#ffdf8a',
    emissiveIntensity: 0.05,
    roughness: 0.4,
  });
  lampMaterials.push(lampMat);
  const specs: Array<[number, number]> = [
    [48, -56], [48, -36], [48, 0], [48, 36], [48, 56],
    [69.5, -70], [69.5, -24], [69.5, 28], [69.5, 74],
    [84.5, -70], [84.5, -24], [84.5, 28], [84.5, 74],
  ];
  specs.forEach(([x, z], index) => {
    const pole = new Mesh(new CylinderGeometry(0.18, 0.26, 14, 8), poleMat);
    pole.position.set(x, QUAY_TOP_Y + 7, z);
    pole.castShadow = true;
    parent.add(pole);
    box(parent, lampMat, 2.6, 0.3, 0.8, x, QUAY_TOP_Y + 14, z);
    if (index % 4 === 0) {
      const light = new PointLight(0xffe0a0, 0, 36, 1.6);
      light.userData.fullIntensity = 22;
      light.position.set(x, QUAY_TOP_Y + 13.6, z);
      parent.add(light);
      lamps.push(light);
    }
  });
}

/** Tàu lai dắt nhỏ cặp bên tàu mẹ, sẵn sàng kéo tàu ra khỏi cầu. */
function buildTugboat(parent: Group): Group {
  const tug = new Group();
  tug.position.set(-24, 4.5, 46);
  parent.add(tug);
  const hull = mat('#a8342a', 0.7, 0.2);
  const deck = mat('#d8dde0', 0.7, 0.1);
  const dark = mat('#1d2932', 0.7, 0.3);
  box(tug, hull, 7, 3.2, 20, 0, 0.6, 0);
  const bow = new Mesh(new ConeGeometry(3.5, 7, 4), hull);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.6, 12.5);
  bow.castShadow = true;
  tug.add(bow);
  box(tug, deck, 6.4, 0.5, 18, 0, 2.4, 0);
  box(tug, mat('#e9edf0', 0.5, 0.15), 5.4, 3.4, 5.2, 0, 4.3, -3);
  box(tug, mat('#16222e', 0.25, 0.45), 5.5, 1.2, 0.15, 0, 4.9, -0.35);
  box(tug, dark, 1.8, 2.8, 2.2, 0, 6.7, -5);
  box(tug, mat('#d9a514', 0.7, 0.2), 0.5, 2.6, 0.5, 0, 8.5, -5);
  for (const side of [-1, 1]) {
    for (const z of [-6, 0, 6]) {
      const fender = new Mesh(new CylinderGeometry(0.6, 0.6, 1.6, 10), dark);
      fender.rotation.z = Math.PI / 2;
      fender.position.set(side * 3.5, 1.2, z);
      tug.add(fender);
    }
  }
  return tug;
}

/** Nhân viên giám sát với mũ và áo phản quang trong sân bãi. */
// Đứng trực tiếp trên nền bãi, ngoài lối xe chạy.
function buildSupervisor(parent: Group, x: number, z: number, lookX: number, lookZ: number) {
  const person = new Group();
  person.name = 'supervisor';
  person.position.set(x, QUAY_TOP_Y, z);
  person.scale.setScalar(.9);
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

/** Cây xanh dọc đường và quanh khu nhà máy. */
function buildTrees(parent: Group): void {
  const trunkMat = mat('#6b5237', 0.95, 0.02);
  const leafMats = [mat('#3e7d4f', 1, 0), mat('#4c8a56', 1, 0), mat('#356b45', 1, 0)];
  const spots: Array<[number, number, number]> = [
    [104, -88, 1.1], [104, -44, 1.2], [104, 0, 1], [104, 44, 1.2], [104, 88, 1.1],
    [44, 100, 1], [64, 100, 1.1],
    [150, -92, 1.3], [158, -48, 1.1], [154, -4, 1.2], [158, 40, 1.1], [150, 84, 1.3],
  ];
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

/** Cổng chính tại đầu đường vào cảng, gồm trụ, cần đẩy và nhà bảo vệ. */
function buildGate(
  parent: Group,
  lampMaterials: MeshStandardMaterial[],
  lamps: PointLight[],
): void {
  const gate = new Group();
  gate.name = 'terminal-gate';
  gate.position.set(GATE_X, QUAY_TOP_Y, GATE_Z);
  parent.add(gate);
  const pillar = mat('#d8dde0', 0.8, 0.1);
  const accent = mat('#2f6da3', 0.7, 0.15);
  for (const side of [-1, 1]) {
    box(gate, pillar, 1.1, 9.5, 1.1, side * 7, 4.75, 0);
    box(gate, accent, 1.3, 1.3, 1.3, side * 7, 9.9, 0);
    box(gate, mat('#1d2329', 0.8, 0.1), 0.45, 1.1, 5.5, side * 7, 1.1, -3);
  }
  box(gate, pillar, 15.5, 1.6, 1.2, 0, 10.5, 0);
  box(gate, accent, 9, 2.2, 0.3, 0, 10.5, 0.75);
  box(gate, mat('#e8e6df', 0.7, 0.1), 4.4, 3.6, 4.4, -12, 1.8, 0);
  box(gate, mat('#39434d', 0.8, 0.2), 4.8, 0.4, 4.8, -12, 3.8, 0);
  const glass = new MeshStandardMaterial({
    color: '#ffd98a',
    emissive: '#ffb85c',
    emissiveIntensity: 0.6,
    roughness: 0.4,
  });
  box(gate, glass, 0.12, 1.5, 3.2, -9.76, 2.1, 0);
  lampMaterials.push(glass);
  const gateLight = new PointLight(0xffe0a0, 0, 28, 1.6);
  gateLight.userData.fullIntensity = 18;
  gateLight.position.set(0, 9, 0);
  gate.add(gateLight);
  lamps.push(gateLight);
}

function buildSTS(parent: Group, zPos: number, phase: number, hangingColor: string): CraneRig {
  const steel = mat('#d9a514', 0.55, 0.25);
  const steelDark = mat('#8a6d1f', 0.65, 0.3);
  const accent = mat('#d97706', 0.55, 0.2);
  const cabMat = mat('#e8eef2', 0.4, 0.1);

  const crane = new Group();
  crane.position.set(0, QUAY_TOP_Y, zPos);
  parent.add(crane);

  // Chân cẩu: hai đường ray (phía nước x=9.5, phía bờ x=24.5).
  for (const x of [17.5, 32.5]) {
    for (const dz of [-3.2, 3.2]) {
      box(crane, steel, 1.1, 34, 1.1, x, 17, dz);
    }
    box(crane, steelDark, 1.4, 1.2, 8.2, x, 1.2, 0);
    box(crane, steel, 1.2, 1.4, 7.6, x, 32.8, 0);
  }
  for (const dz of [-3.2, 3.2]) {
    box(crane, steel, 16, 1.1, 1.1, 25, 32.8, dz);
  }

  // Cần chính vươn trên tàu và cần sau.
  box(crane, steel, 58, 1.5, 2.6, 12, 35.2, 0);
  box(crane, steelDark, 58, 0.5, 3.4, 12, 36.1, 0);
  box(crane, accent, 2.2, 1.8, 3, -16, 35.2, 0);

  // Tháp đỉnh hình chữ A và thanh giằng.
  const apex = new Vector3(27, 44, 0);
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
  crane.add(trolley);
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
      hoist.add(cable);
    }
  }
  const spreader = box(hoist, steelDark, 2.2, 0.5, 5.4, 0, -cableLength, 0);
  const hanging = box(hoist, detailContainer(mat(hangingColor, 0.55, 0.25)), 2.44, 2.59, 12.2, 0, -cableLength - 1.55, 0);
  hanging.name = 'hanging-container';

  return { crane, hanging, spreader, cables, trolley, hoist, phase };
}

function buildSmoke(parent: Group, top: Vector3): SmokePuff[] {
  const puffs: SmokePuff[] = [];
  const geometry = new SphereGeometry(1, 10, 8);
  for (let i = 0; i < 6; i += 1) {
    const material = new MeshBasicMaterial({
      color: '#d3d9de',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new Mesh(geometry, material);
    mesh.position.copy(top);
    parent.add(mesh);
    puffs.push({ mesh, material, base: top.clone(), offset: i / 6 });
  }
  return puffs;
}

function buildChimney(
  parent: Group,
  x: number,
  z: number,
  height: number,
  smokes: SmokePuff[],
): void {
  const red = mat('#b0452f', 0.7, 0.1);
  const white = mat('#e8e6df', 0.7, 0.05);
  const bands = 5;
  const segH = height / bands;
  for (let i = 0; i < bands; i += 1) {
    const rBottom = 1.9 - i * 0.16;
    const rTop = 1.9 - (i + 1) * 0.16;
    const segment = new Mesh(
      new CylinderGeometry(rTop, rBottom, segH, 14),
      i % 2 === 0 ? red : white,
    );
    segment.position.set(x, QUAY_TOP_Y + segH * (i + 0.5), z);
    segment.castShadow = true;
    segment.receiveShadow = true;
    parent.add(segment);
  }
  smokes.push(...buildSmoke(parent, new Vector3(x, QUAY_TOP_Y + height + 0.6, z)));
}

function buildFactory(
  parent: Group,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color: string,
): void {
  const wallMat = mat(color, 0.85, 0.08);
  const roofMat = mat('#4c5a66', 0.8, 0.15);
  const glassMat = mat('#1d2a36', 0.25, 0.45);
  box(parent, wallMat, w, h, d, x, QUAY_TOP_Y + h / 2, z);
  box(parent, glassMat, 0.18, 1.5, d * 0.82, x - w / 2 - 0.1, QUAY_TOP_Y + h * 0.62, z);
  box(parent, glassMat, 0.18, 1.2, d * 0.6, x - w / 2 - 0.1, QUAY_TOP_Y + h * 0.3, z);
  for (const side of [-1, 1]) {
    const slab = box(parent, roofMat, w * 0.62, 0.25, d + 0.7, x + side * w * 0.24, QUAY_TOP_Y + h + 1.05, z);
    slab.rotation.z = side * -0.42;
  }
  box(parent, roofMat, 1.4, 0.5, d + 0.4, x, QUAY_TOP_Y + h + 2.05, z);
  for (let i = -1; i <= 1; i += 1) {
    box(parent, mat('#39434d', 0.7, 0.2), 0.3, 3.2, 3.4, x - w / 2 - 0.15, QUAY_TOP_Y + 1.6, z + i * d * 0.28);
  }
}

function buildTruck(parent: Group, containerColor: string): Group {
  const truck = new Group();
  const cabMat = mat('#dfe5ea', 0.45, 0.2);
  const glassMat = mat('#16222e', 0.2, 0.5);
  const container = box(truck, detailContainer(mat(containerColor, 0.55, 0.25)), 2.44, 2.59, 12.2, 0, 2.295, -1.2);
  container.name = 'truck-container';
  box(truck, mat('#23272c', 0.7, 0.2), 2.3, 0.5, 15.5, 0, 0.75, 0);
  box(truck, cabMat, 2.3, 2.2, 2.2, 0, 1.75, 6.4);
  box(truck, glassMat, 2.0, 0.9, 0.15, 0, 2.2, 7.55);
  const wheelMat = mat('#101216', 0.9, 0);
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
    wheel.castShadow = true;
    truck.add(wheel);
  }
  parent.add(truck);
  return truck;
}

function buildBackdrop(parent: Group): BuoyRig[] {
  const rockMat = mat('#394048', 0.95, 0.02);
  const shoreMat = mat('#4c5c4e', 1, 0);

  // Bờ đối diện của vịnh và dãy đồi xa.
  box(parent, shoreMat, 30, 6, 440, -152, 2.4, 0);
  const hillColors = ['#3d5a46', '#46543f', '#37503f'];
  const hills: Array<[number, number, number, number]> = [
    [-188, -125, 58, 27],
    [-208, -42, 74, 35],
    [-192, 48, 62, 30],
    [-218, 132, 84, 39],
    [-178, 178, 52, 23],
    [-232, -195, 88, 41],
  ];
  hills.forEach(([x, z, r, h], index) => {
    const hill = new Mesh(
      new ConeGeometry(r, h, 7),
      new MeshStandardMaterial({
        color: hillColors[index % hillColors.length],
        roughness: 1,
        flatShading: true,
      }),
    );
    hill.position.set(x, h / 2 - 2, z);
    hill.rotation.y = index * 0.7;
    parent.add(hill);
  });

  // Đê chắn sóng với luồng tàu ở giữa, hải đăng ở đầu đê.
  box(parent, rockMat, 4.5, 3.6, 96, -96, 3.4, -62);
  box(parent, rockMat, 4.5, 3.6, 96, -96, 3.4, 62);
  const lighthouse = new Group();
  lighthouse.position.set(-96, 5.2, 15);
  parent.add(lighthouse);
  const whiteMat = mat('#ece7dc', 0.6, 0.05);
  const redMat = mat('#b03a2a', 0.6, 0.1);
  const tower = new Mesh(new CylinderGeometry(1.0, 1.45, 7.5, 14), whiteMat);
  tower.position.y = 3.75;
  tower.castShadow = true;
  lighthouse.add(tower);
  const band = new Mesh(new CylinderGeometry(1.18, 1.3, 1.8, 14), redMat);
  band.position.y = 4.6;
  lighthouse.add(band);
  const lamp = new Mesh(
    new SphereGeometry(0.85, 12, 10),
    new MeshBasicMaterial({ color: '#ffe9a8' }),
  );
  lamp.position.y = 8.3;
  lighthouse.add(lamp);
  const cap = new Mesh(new ConeGeometry(1.35, 1.5, 14), mat('#232a31', 0.7, 0.2));
  cap.position.y = 9.5;
  lighthouse.add(cap);

  // Tàu neo đậu xa trong vịnh.
  const anchored = new Group();
  anchored.position.set(-122, 4.4, -58);
  anchored.rotation.y = 0.35;
  parent.add(anchored);
  const shipMat = mat('#2a3641', 0.8, 0.15);
  box(anchored, shipMat, 7, 3.4, 44, 0, 1.2, 0);
  box(anchored, mat('#5d6d77', 0.8, 0.1), 6.4, 0.7, 38, 0, 3.2, 1);
  box(anchored, mat('#9aa4ab', 0.7, 0.1), 5.5, 5, 6, 0, 5.4, -17);
  box(anchored, detailContainer(mat('#b55242', 0.7, 0.1), 10, 2), 4.5, 2.4, 10, 0, 4.2, 6);
  box(anchored, detailContainer(mat('#2f6da3', 0.7, 0.1), 10, 3), 4.5, 2.4, 10, 0, 4.2, -6);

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
    parent.add(buoy);
    const base = new Mesh(new CylinderGeometry(0.9, 1.15, 1.1, 10), mat(color, 0.7, 0.1));
    base.position.y = 0.3;
    buoy.add(base);
    const top = new Mesh(new ConeGeometry(0.55, 1.2, 10), mat(color, 0.7, 0.1));
    top.position.y = 1.45;
    buoy.add(top);
    buoys.push({ group: buoy, phase: index * 1.7 });
  });

  return buoys;
}

function buildIndustry(parent: Group): {
  smokes: SmokePuff[];
  flare: FlareRig | null;
} {
  const groundMat = mat('#5d6266', 0.98, 0.02);
  box(parent, groundMat, 120, quayHeight, 214, 110, quayCenterY, 0);

  // Khu nhà máy lùi ra phía sau, nhường chỗ cho bãi container xếp chồng.
  buildFactory(parent, 122, -40, 26, 30, 9, '#8b94a0');
  buildFactory(parent, 127, -4, 30, 38, 11, '#7e8b96');
  buildFactory(parent, 121, 36, 24, 28, 8, '#97a091');
  buildFactory(parent, 136, 14, 34, 44, 13, '#8494a2');

  const smokes: SmokePuff[] = [];
  buildChimney(parent, 143, 0, 30, smokes);
  buildChimney(parent, 143, 24, 26, smokes);
  buildChimney(parent, 132, -44, 22, smokes);

  const office = new Group();
  office.position.set(114, QUAY_TOP_Y, 56);
  parent.add(office);
  box(office, mat('#a7b0b8', 0.8, 0.1), 16, 10, 12, 0, 5, 0);
  box(office, mat('#39434d', 0.8, 0.2), 17, 0.5, 13, 0, 10.2, 0);
  const litMat = new MeshStandardMaterial({
    color: '#ffd98a',
    emissive: '#ffb85c',
    emissiveIntensity: 0.7,
    roughness: 0.4,
  });
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      if ((r * 5 + c) % 4 === 3) continue;
      box(office, litMat, 0.15, 1.1, 1.6, -8.08, 2.4 + r * 3, -4.4 + c * 2.2);
    }
  }

  const tankMat = mat('#d8dde0', 0.55, 0.25);
  for (const [x, z] of [
    [112, -66],
    [120, -66],
    [128, -66],
    [112, -56],
    [120, -56],
    [128, -56],
  ] as const) {
    const tank = new Mesh(new CylinderGeometry(3.4, 3.4, 7, 18), tankMat);
    tank.position.set(x, QUAY_TOP_Y + 3.5, z);
    tank.castShadow = true;
    tank.receiveShadow = true;
    parent.add(tank);
    const rim = new Mesh(new CylinderGeometry(3.55, 3.55, 0.35, 18), mat('#9fb0ba', 0.6, 0.3));
    rim.position.set(x, QUAY_TOP_Y + 7.1, z);
    parent.add(rim);
  }
  for (const [x, z] of [
    [109, -48],
    [125, -48],
  ] as const) {
    const sphere = new Mesh(new SphereGeometry(3.2, 18, 14), tankMat);
    sphere.position.set(x, QUAY_TOP_Y + 4.8, z);
    sphere.castShadow = true;
    parent.add(sphere);
    for (const [dx, dz] of [
      [-1.8, -1.8],
      [1.8, -1.8],
      [-1.8, 1.8],
      [1.8, 1.8],
    ] as const) {
      const leg = new Mesh(new CylinderGeometry(0.2, 0.2, 3.4, 8), mat('#5d6d7e', 0.6, 0.3));
      leg.position.set(x + dx, QUAY_TOP_Y + 1.7, z + dz);
      parent.add(leg);
    }
  }

  for (let i = 0; i < 4; i += 1) {
    const silo = new Mesh(new CylinderGeometry(2.3, 2.3, 12, 16), mat('#bfc5c9', 0.8, 0.1));
    silo.position.set(114, QUAY_TOP_Y + 6, 44 + i * 5.4);
    silo.castShadow = true;
    silo.receiveShadow = true;
    parent.add(silo);
    const cone = new Mesh(new ConeGeometry(2.35, 1.7, 16), mat('#7c8894', 0.7, 0.2));
    cone.position.set(114, QUAY_TOP_Y + 12.8, 44 + i * 5.4);
    parent.add(cone);
  }

  // Tháp đuốc khí với lửa chập chờn.
  const flarePole = new Mesh(
    new CylinderGeometry(0.3, 0.65, 19, 10),
    mat('#3a3f45', 0.7, 0.3),
  );
  flarePole.position.set(140, QUAY_TOP_Y + 9.5, -58);
  flarePole.castShadow = true;
  parent.add(flarePole);
  const flame = new Mesh(
    new ConeGeometry(0.95, 3.4, 10),
    new MeshBasicMaterial({ color: '#ff9a3c' }),
  );
  flame.position.set(140, QUAY_TOP_Y + 20.4, -58);
  parent.add(flame);
  const flareLight = new PointLight(0xff8c3a, 60, 80, 1.4);
  flareLight.position.set(140, QUAY_TOP_Y + 20.5, -58);
  parent.add(flareLight);

  return { smokes, flare: { flame, light: flareLight } };
}

const GATE_X = 53.5;
const GATE_Z = 103;

function buildQuayTraffic(group: Group) {
  const outboundX = 22.5;
  const startZ = -90;
  const endZ = 90;
  const length = endZ - startZ;
  const apron = mat('#676e70');
  box(group, apron, 12, quayHeight, 9, 44, quayCenterY, 102.5);
  box(group, apron, 18, quayHeight, 13, GATE_X, quayCenterY, 113.5);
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
  function arrow(x: number, z: number) {
    const y = QUAY_TOP_Y + .115;
    band(white,x,.46,z-3,z+.45);
    surfaces.get(white)!.push(x-1.15,y,z+.45, x,y,z+3, x+1.15,y,z+.45);
  }

  // Đường xe giao hàng chạy thẳng đến mép cầu tàu, không rẽ vào đường sau bãi.
  const first = startZ - 8;
  const last = endZ + 8;
  band(asphalt,outboundX,6,first,last);
  for (const side of [-1,1]) {
    band(yellow,outboundX+side*2.76,.22,first,last);
    for (let z=first+1; z<last-4; z+=7) band(white,outboundX+side*1.98,.17,z,z+3.5);
  }
  for (let z=-80; z<=80; z+=32) arrow(outboundX,z);

  // Đường qua cổng chỉ có vạch kẻ chia hai làn, không tạo xe.
  const gateEnd = GATE_Z + 16;
  band(asphalt,GATE_X,9,first,gateEnd);
  for (const side of [-1,1]) {
    band(yellow,GATE_X+side*4.27,.22,first,gateEnd);
    const laneX = GATE_X + side*2.25;
    for (const d of [12,10,8]) band(yellow,laneX,3.5,GATE_Z-d,GATE_Z-d+.32);
    band(white,laneX,3.9,GATE_Z-4,GATE_Z-3.55);
  }
  for (let z=first+1; z<gateEnd-4; z+=7) band(white,GATE_X,.26,z,z+3.8);
  for (const [material, vertices] of surfaces) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
    geometry.computeVertexNormals();
    const mesh = new Mesh(geometry,material);
    mesh.name = material === asphalt ? 'quay-road' : 'quay-markings';
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const count = 6;
  const fleet = Array.from({length: count}, (_, i) => {
    const truck = buildTruck(group, YARD_COLORS[(3*i) % YARD_COLORS.length]);
    truck.name = 'quay-truck';
    const cargo = truck.getObjectByName('truck-container') as Mesh;
    labelCargo(cargo.material, i);
    const s = i * length / count;
    truck.position.set(outboundX, QUAY_TOP_Y + .08, startZ + s);
    return {truck, cargo, s, speed: 5, stop: null as number | null};
  });

  function advance(seconds: number) {
    while (seconds > 0) {
      const dt = Math.min(seconds, .05);
      seconds -= dt;
      const distances = fleet.map(v => v.s);
      const speeds = fleet.map(v => v.speed);
      fleet.forEach((v,i) => {
        const ahead = (i+1) % count;
        const gap = (distances[ahead] - v.s + length) % length;
        const room = Math.max(0, gap - 20);
        const toStop = Math.max(0, (v.stop ?? Infinity) - v.s);
        const desired = Math.min(10.5, Math.sqrt(speeds[ahead]**2 + 6*room), Math.sqrt(6*toStop));
        v.speed += Math.max(-4*dt, Math.min(3.4*dt, desired - v.speed));
        v.s += Math.min(room, toStop, v.speed * dt);
        if (v.s >= length) {
          v.s -= length;
          v.cargo.visible = true;
        }
        v.truck.position.z = startZ + v.s;
      });
    }
  }

  function reserve(z: number) {
    const stop = z - startZ + 1.2;
    let candidate: typeof fleet[number] | undefined;
    for (const v of fleet) {
      if (v.stop !== null || !v.cargo.visible) continue;
      if (stop - v.s < v.speed ** 2 / 8) continue;
      if (!candidate || v.s > candidate.s) candidate = v;
    }
    if (candidate) candidate.stop = stop;
    return candidate;
  }
  return {advance, reserve, outboundX};
}

export function buildPortScene(): PortScene {
  const group = new Group();
  const concrete = mat('#878d93', 0.95, 0.02);
  const concreteDark = mat('#6b7178', 0.95, 0.02);
  const black = mat('#1d2329', 0.8, 0.1);
  const yellow = mat('#d9a514', 0.7, 0.05);
  const rust = mat('#7a4a35', 0.85, 0.1);

  // Mặt nước.
  const water = new Mesh(
    new PlaneGeometry(600, 600),
    new MeshStandardMaterial({
      color: '#14707f',
      roughness: 0.85,
      metalness: 0,
      transparent: true,
      opacity: 0.74,
      side: DoubleSide,
      depthWrite: false,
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
      }`);
  };

  // Cầu tàu.
  box(group, concrete, 44, quayHeight, 196, QUAY_EDGE_X + 22, quayCenterY, 0);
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

  const forklifts = buildYard(group);
  const yardCranes: YardCraneRig[] = [
    buildYardCrane(group, yardCenters[0], -56, '#2f6da3', 0),
    buildYardCrane(group, yardCenters[1], 44, '#b03a2a', 1.8),
    buildYardCrane(group, yardCenters[2], -28, '#2f6da3', 3.4),
  ];
  const lampMaterials: MeshStandardMaterial[] = [];
  const lamps: PointLight[] = [];
  buildYardLights(group, lampMaterials, lamps);
  for (const side of [-1, 1]) {
    buildSupervisor(group, 36, 48 * side, 25, 36 * side);
    buildSupervisor(group, 100, 7.5 * side, 86.5, 3 * side);
  }
  buildTrees(group);
  const tug = buildTugboat(group);
  buildGate(group, lampMaterials, lamps);

  const cranes: CraneRig[] = [
    buildSTS(group, -24, 0, '#2f6da3'),
    buildSTS(group, 16, 2.4, '#c2512f'),
  ];

  const traffic = buildQuayTraffic(group);
  const jobs = cranes.map(rig => {
    rig.hanging.visible = false;
    return {
      start: new Vector3(),
      pickupZ: 0,
      active: false,
      vehicle: undefined as ReturnType<typeof traffic.reserve>,
    };
  });

  const buoys = buildBackdrop(group);
  const industry = buildIndustry(group);

  const update = (time: number, draft: number): void => {
    waveTime.value = time;
    water.position.y = draft + Math.sin(time * 0.55) * 0.04;
    for (const crane of yardCranes) {
      crane.trolley.position.x = 2.7 * Math.sin(time * 0.28 + crane.phase);
    }
    tug.position.y = draft + 0.12 * Math.sin(time * 0.9);
    tug.rotation.z = 0.02 * Math.sin(time * 0.7);
    for (const buoy of buoys) {
      buoy.group.position.y = draft + Math.sin(time * 0.9 + buoy.phase) * 0.18;
      buoy.group.rotation.z = 0.08 * Math.sin(time * 0.7 + buoy.phase);
      buoy.group.rotation.x = 0.06 * Math.cos(time * 0.55 + buoy.phase);
    }
    for (const rig of forklifts) {
      const span = rig.laneZ === 0 ? 32 : 72;
      const travelled = (((time * rig.speed + rig.offset) % span) + span) % span;
      if (rig.laneZ === 0) {
        rig.group.position.set(rig.dir === 1 ? 63 + travelled : 95 - travelled, QUAY_TOP_Y + .08, 2 * rig.dir);
      } else {
        rig.group.position.set(rig.laneX, QUAY_TOP_Y + .08,
          rig.laneZ + rig.dir * (travelled - span / 2));
      }
    }
    for (const puff of industry.smokes) {
      const cycle = (time * 0.07 + puff.offset) % 1;
      puff.mesh.position.set(
        puff.base.x + cycle * 11,
        puff.base.y + cycle * 15,
        puff.base.z + cycle * 3.5,
      );
      const scale = 0.9 + cycle * 3.4;
      puff.mesh.scale.set(scale, scale * 0.78, scale);
      puff.material.opacity = cycle < 0.12 ? cycle * 4 * 0.5 : 0.5 * (1 - cycle);
    }
    if (industry.flare) {
      const flicker = Math.sin(time * 12.3) * 0.5 + Math.sin(time * 27.1) * 0.5;
      industry.flare.flame.scale.set(1 + flicker * 0.12, 1 + flicker * 0.22, 1 + flicker * 0.12);
      industry.flare.light.intensity = 58 + flicker * 16;
    }
  };

  const setNight = (night: boolean): void => {
    for (const material of lampMaterials) {
      material.emissiveIntensity = night ? 1.3 : 0.05;
    }
    for (const light of lamps) {
      light.intensity = night ? (light.userData.fullIntensity as number) : 0;
    }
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

  function drive(index: number, delta: number, target: Vector3 | null, p: number, color: string, short: boolean, cargoId = 0, mode: 'load' | 'discharge' = 'load') {
    const {crane, hanging, cables, trolley, spreader} = cranes[index];
    const job = jobs[index];
    const release = () => {
      if (job.vehicle) job.vehicle.stop = null;
      job.vehicle = undefined;
    };
    const mix = (a:number,b:number,t:number) => a + (b-a)*t;
    const ramp = (a:number,b:number) => {
      const t = Math.max(0, Math.min(1, (p-a)/(b-a)));
      return t*t*(3-2*t);
    };
    const high = 6;
    let length = high;
    hanging.visible = false;
    if (!target) {
      release();
      job.active = false;
      length = Math.max(high, -spreader.position.y - delta * 24);
      if (length <= high) trolley.position.x = mix(trolley.position.x, traffic.outboundX, 1-Math.exp(-delta*2));
    } else {
      if (!job.active) {
        job.active = true;
        job.start.set(trolley.position.x, -spreader.position.y, crane.position.z);
        // Two adjacent bays need room for both tractor-trailers on one lane.
        job.pickupZ = target.z - (index === 0 ? 10.5 : 1.5);
      }
      if (p < .43 || job.vehicle) {
        job.vehicle ??= traffic.reserve(job.pickupZ);
        const vehicle = job.vehicle;
        if (!vehicle || vehicle.stop === null || vehicle.stop - vehicle.s > .001) p = Math.min(p, .24);
        if (vehicle) {
          labelCargo(vehicle.cargo.material, cargoId);
          vehicle.cargo.visible = mode === 'discharge' ? p >= .78 : p < .36;
          vehicle.cargo.scale.z = short ? .5 : 1;
          (vehicle.cargo.material as MeshStandardMaterial).color.set(color);
          if (p >= .43) release();
        }
      }
      const pickup = trolley.position.y - (.08 + 2.295) - 1.545;
      const drop = QUAY_TOP_Y + trolley.position.y - target.y - 1.545;
      const pickZ = mode === 'discharge' ? target.z : job.pickupZ;
      const dropZ = mode === 'discharge' ? job.pickupZ : target.z;
      crane.position.z = mix(job.start.z, pickZ, ramp(.10,.24))
        + (dropZ-pickZ)*ramp(.55,.78);
      // Move a parked neighbour out of the working bay on the same rails.
      const neighbour = cranes[1-index].crane;
      if (index === 0) neighbour.position.z = Math.max(neighbour.position.z, crane.position.z + 10);
      else neighbour.position.z = Math.min(neighbour.position.z, crane.position.z - 10);
      const pickX = mode === 'discharge' ? target.x : traffic.outboundX;
      const dropX = mode === 'discharge' ? traffic.outboundX : target.x;
      trolley.position.x = mix(job.start.x, pickX, ramp(0.10,0.24)) + (dropX-pickX)*ramp(0.55,0.78);
      length = mix(job.start.y,high,ramp(0,0.10)) + (pickup-high)*(ramp(0.24,0.36)-ramp(0.36,0.55))
        + (drop-high)*ramp(0.78,1);
      labelCargo(hanging.material, cargoId);
      hanging.visible = p >= .36 && p < 1;
      hanging.scale.z = short ? .5 : 1;
      (hanging.material as MeshStandardMaterial).color.set(color);
      if (p >= 1) job.active = false;
    }
    for (const cable of cables) {
      cable.scale.y = length/7;
      cable.position.y = -length/2;
    }
    spreader.position.y = -length;
    hanging.position.y = -length-1.545;
    return p;
  }
  return { group, water, update, setNight, dispose, drive, advanceTraffic: traffic.advance };
}
