import {
  BoxGeometry,
  Color,
  ConeGeometry,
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
 * vạch mép), bãi container, nhà kho, cột đèn, dây buộc tàu và hai cẩu
 * giàn STS có xe con di chuyển dọc cần.
 */

export const QUAY_EDGE_X = 14.2;
export const QUAY_TOP_Y = 6.9;

export interface CraneRig {
  trolley: Group;
  hoist: Group;
  phase: number;
}

interface TruckRig {
  group: Group;
  laneX: number;
  speed: number;
  offset: number;
  dir: 1 | -1;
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
  group: Group;
  update: (time: number, draft: number) => void;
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

const CONTAINER_COLORS = ['#b55242', '#2f6da3', '#3e7d4f', '#c97e2c', '#5d6d7e', '#177e89', '#8e44ad'];

function buildYard(parent: Group): void {
  const geometry = new BoxGeometry(2.44, 2.59, 12.2);
  const material = new MeshStandardMaterial({ roughness: 0.7, metalness: 0.15 });
  const random = mulberry32(42);
  const placements: Array<{ x: number; y: number; z: number; color: Color }> = [];

  for (const x of [28.5, 32.4, 36.3, 40.2]) {
    for (let z = -44; z <= 44; z += 13.4) {
      if (random() < 0.22) continue;
      if (Math.abs(x - 32.4) < 0.1 && Math.min(Math.abs(z + 24), Math.abs(z - 16)) < 7) continue;
      const stack = 1 + Math.floor(random() * 3);
      for (let level = 0; level < stack; level += 1) {
        placements.push({
          x,
          y: QUAY_TOP_Y + 1.3 + level * 2.62,
          z: z + (random() - 0.5) * 0.3,
          color: new Color(CONTAINER_COLORS[Math.floor(random() * CONTAINER_COLORS.length)]),
        });
      }
    }
  }

  const instanced = new InstancedMesh(geometry, material, placements.length);
  const matrix = new Matrix4();
  placements.forEach((item, index) => {
    matrix.setPosition(item.x, item.y, item.z);
    instanced.setMatrixAt(index, matrix);
    instanced.setColorAt(index, item.color);
  });
  instanced.castShadow = true;
  instanced.receiveShadow = true;
  parent.add(instanced);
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
    box(crane, steelDark, 16, 0.7, 0.7, 25, 6, dz);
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
  const cableLength = 7;
  const cableMat = mat('#10151a', 0.5, 0.4);
  for (const dx of [-0.9, 0.9]) {
    for (const dz of [-1.4, 1.4]) {
      const cable = new Mesh(new CylinderGeometry(0.05, 0.05, cableLength, 6), cableMat);
      cable.position.set(dx, -cableLength / 2, dz);
      hoist.add(cable);
    }
  }
  box(hoist, steelDark, 2.2, 0.5, 5.4, 0, -cableLength, 0);
  const hanging = box(hoist, mat(hangingColor, 0.55, 0.25), 2.44, 2.59, 12.2, 0, -cableLength - 1.55, 0);
  hanging.name = 'hanging-container';

  return { trolley, hoist, phase };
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
  box(truck, mat(containerColor, 0.55, 0.25), 2.5, 2.6, 11.5, 0, 2.1, -1.2);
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
  box(anchored, mat('#b55242', 0.7, 0.1), 4.5, 2.4, 10, 0, 4.2, 6);
  box(anchored, mat('#2f6da3', 0.7, 0.1), 4.5, 2.4, 10, 0, 4.2, -6);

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
  trucks: TruckRig[];
  smokes: SmokePuff[];
  flare: FlareRig | null;
} {
  const groundMat = mat('#5d6266', 0.98, 0.02);
  box(parent, groundMat, 104, QUAY_TOP_Y + 3, 214, 100, (QUAY_TOP_Y - 3) / 2, 0);

  // Đường nội bộ chạy dọc cảng với xe container.
  const roadMat = mat('#2e3236', 0.95, 0.02);
  box(parent, roadMat, 7.5, 0.08, 214, 53.5, QUAY_TOP_Y + 0.04, 0);
  const dashMat = mat('#e8e6df', 0.8, 0.05);
  for (let z = -104; z <= 104; z += 7) {
    box(parent, dashMat, 0.28, 0.1, 2.6, 53.5, QUAY_TOP_Y + 0.1, z);
  }
  const trucks: TruckRig[] = [
    { group: buildTruck(parent, '#b55242'), laneX: 51.6, speed: 7.5, offset: 20, dir: 1 },
    { group: buildTruck(parent, '#2f6da3'), laneX: 55.4, speed: 6.2, offset: 130, dir: -1 },
    { group: buildTruck(parent, '#3e7d4f'), laneX: 51.6, speed: 8.4, offset: 170, dir: 1 },
  ];
  for (const truck of trucks) {
    truck.group.position.set(truck.laneX, QUAY_TOP_Y, 0);
    if (truck.dir === -1) truck.group.rotation.y = Math.PI;
  }

  // Khu nhà máy: xưởng xưởng, nhà điều hành, kho bồn, silo.
  buildFactory(parent, 74, -40, 26, 30, 9, '#8b94a0');
  buildFactory(parent, 79, -4, 30, 38, 11, '#7e8b96');
  buildFactory(parent, 73, 36, 24, 28, 8, '#97a091');
  buildFactory(parent, 88, 14, 34, 44, 13, '#8494a2');

  const smokes: SmokePuff[] = [];
  buildChimney(parent, 95, 0, 30, smokes);
  buildChimney(parent, 95, 24, 26, smokes);
  buildChimney(parent, 84, -44, 22, smokes);

  const office = new Group();
  office.position.set(66, QUAY_TOP_Y, 56);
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
    [64, -66],
    [72, -66],
    [80, -66],
    [64, -56],
    [72, -56],
    [80, -56],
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
    [61, -48],
    [77, -48],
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
    silo.position.set(66, QUAY_TOP_Y + 6, 44 + i * 5.4);
    silo.castShadow = true;
    silo.receiveShadow = true;
    parent.add(silo);
    const cone = new Mesh(new ConeGeometry(2.35, 1.7, 16), mat('#7c8894', 0.7, 0.2));
    cone.position.set(66, QUAY_TOP_Y + 12.8, 44 + i * 5.4);
    parent.add(cone);
  }

  // Tháp đuốc khí với lửa chập chờn.
  const flarePole = new Mesh(
    new CylinderGeometry(0.3, 0.65, 19, 10),
    mat('#3a3f45', 0.7, 0.3),
  );
  flarePole.position.set(92, QUAY_TOP_Y + 9.5, -58);
  flarePole.castShadow = true;
  parent.add(flarePole);
  const flame = new Mesh(
    new ConeGeometry(0.95, 3.4, 10),
    new MeshBasicMaterial({ color: '#ff9a3c' }),
  );
  flame.position.set(92, QUAY_TOP_Y + 20.4, -58);
  parent.add(flame);
  const flareLight = new PointLight(0xff8c3a, 60, 80, 1.4);
  flareLight.position.set(92, QUAY_TOP_Y + 20.5, -58);
  parent.add(flareLight);

  return { trucks, smokes, flare: { flame, light: flareLight } };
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
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: 0.58,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 4.6;
  water.receiveShadow = true;
  group.add(water);

  // Cầu tàu.
  box(group, concrete, 44, QUAY_TOP_Y + 3, 196, QUAY_EDGE_X + 22, (QUAY_TOP_Y - 3) / 2, 0);
  box(group, concreteDark, 1.2, QUAY_TOP_Y + 3, 196, QUAY_EDGE_X + 0.2, (QUAY_TOP_Y - 3) / 2, 0);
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

  buildYard(group);

  // Nhà kho phía sau bãi.
  const warehouse = new Group();
  warehouse.position.set(44.5, QUAY_TOP_Y, -28);
  group.add(warehouse);
  const wall = mat('#9aa3ab', 0.85, 0.05);
  const roofMat = mat('#4c5a66', 0.8, 0.15);
  box(warehouse, wall, 7, 5.5, 34, 0, 2.75, 0);
  for (const side of [-1, 1]) {
    const slab = box(warehouse, roofMat, 4.6, 0.25, 35, side * 1.85, 6.3, 0);
    slab.rotation.z = side * -0.42;
  }
  for (let i = -2; i <= 2; i += 1) {
    box(warehouse, black, 0.3, 3.4, 3, -3.55, 1.7, i * 6.5);
  }

  // Cột đèn.
  const lampHead = new MeshStandardMaterial({
    color: '#fff3c4',
    emissive: '#ffdf8a',
    emissiveIntensity: 0.9,
    roughness: 0.4,
  });
  for (const z of [-36, 36]) {
    const pole = new Mesh(new CylinderGeometry(0.22, 0.3, 17, 10), mat('#3c4a57', 0.6, 0.3));
    pole.position.set(25.5, QUAY_TOP_Y + 8.5, z);
    pole.castShadow = true;
    group.add(pole);
    box(group, lampHead as MeshStandardMaterial, 2.4, 0.35, 0.8, 24.4, QUAY_TOP_Y + 17, z);
  }

  const cranes: CraneRig[] = [
    buildSTS(group, -24, 0, '#2f6da3'),
    buildSTS(group, 16, 2.4, '#c2512f'),
  ];

  const buoys = buildBackdrop(group);
  const industry = buildIndustry(group);

  const update = (time: number, draft: number): void => {
    water.position.y = draft + Math.sin(time * 0.55) * 0.04;
    for (const crane of cranes) {
      crane.trolley.position.x = 4.5 + 8.5 * Math.sin(time * 0.22 + crane.phase);
      crane.hoist.rotation.z = 0.03 * Math.sin(time * 0.75 + crane.phase);
      crane.hoist.rotation.x = 0.018 * Math.sin(time * 0.6 + crane.phase * 1.7);
    }
    for (const buoy of buoys) {
      buoy.group.position.y = draft + Math.sin(time * 0.9 + buoy.phase) * 0.18;
      buoy.group.rotation.z = 0.08 * Math.sin(time * 0.7 + buoy.phase);
      buoy.group.rotation.x = 0.06 * Math.cos(time * 0.55 + buoy.phase);
    }
    for (const truck of industry.trucks) {
      const span = 230;
      const travelled = (((time * truck.speed + truck.offset) % span) + span) % span;
      truck.group.position.x = truck.laneX;
      truck.group.position.z = truck.dir === 1 ? -span / 2 + travelled : span / 2 - travelled;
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

  const dispose = (): void => {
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

  return { group, update, dispose };
}
