import { BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { mulberry32 } from '../utils/math';
import { detailContainer, labelInstances } from './containerFinish';
import { box, mat, strip, type Point } from './sceneKit';
import { QUAY_BASE_Y, QUAY_TOP_Y } from './shipConstants';

/** Mặt đất thấp hơn mặt bãi một chút để hai mặt không trùng nhau. */
const GROUND_Y = QUAY_TOP_Y - 0.05;
const EDGE = 640;

/** Tim đường bộ ngoài cổng và mặt trước kho hàng, nơi xe container đi ra rồi quay vào. */
export const LAND_ROAD_Z = 172;
export const DEPOT_X = 236;

type Coast = Array<[x: number, z: number]>;

/** Mép bờ phía cảng từ nam lên bắc (z tăng dần). Đoạn giữa nằm khuất trong khối cầu tàu. */
const COAST: Coast = [
  [205, -EDGE], [190, -480], [170, -380], [150, -300], [122, -240], [90, -195], [58, -155], [32, -125], [25, -96],
  [60, -90], [60, 90],
  [25, 96], [25, 122], [27, 150], [30, 182], [44, 212], [72, 250], [98, 300], [120, 380], [140, 480], [150, EDGE],
];
/** Bờ đối diện: hai cù lao thấp, ở giữa là một nhánh sông. */
const FAR_BANKS: Coast[] = [
  [[-330, -EDGE], [-262, -480], [-228, -340], [-212, -230], [-226, -130], [-262, -84], [-420, -58]],
  [[-420, -8], [-250, 6], [-205, 40], [-190, 120], [-206, 220], [-192, 320], [-222, 430], [-260, EDGE]],
];

function coastAt(line: Coast, z: number): number {
  for (let i = 1; i < line.length; i += 1) {
    const [x0, z0] = line[i - 1];
    const [x1, z1] = line[i];
    if (z <= z1) return x0 + ((x1 - x0) * Math.max(0, z - z0)) / (z1 - z0);
  }
  return line[line.length - 1][0];
}

/** Chia nhỏ đường bờ và cho lượn nhẹ, trừ đoạn sát cầu tàu. */
function shoreline(line: Coast, calm: number): Coast {
  const points: Coast = [];
  for (let i = 1; i < line.length; i += 1) {
    const [x0, z0] = line[i - 1];
    const [x1, z1] = line[i];
    const parts = Math.max(1, Math.round((z1 - z0) / 10));
    for (let k = 0; k < parts; k += 1) {
      const t = k / parts;
      const z = z0 + (z1 - z0) * t;
      const wobble = Math.abs(z) > calm ? 2.4 * Math.sin(z * 0.11) + 1.3 * Math.sin(z * 0.31) : 0;
      points.push([x0 + (x1 - x0) * t + wobble, z]);
    }
  }
  points.push(line[line.length - 1]);
  return points;
}

interface Item { at: Point; scale: Point; color?: Color; turn?: number }

function place(parent: Group, geometry: BufferGeometry, material: MeshStandardMaterial, items: Item[]): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, items.length);
  const matrix = new Matrix4();
  const up = new Vector3(0, 1, 0);
  items.forEach(({ at, scale, color, turn = 0 }, i) => {
    matrix.compose(new Vector3(...at), new Quaternion().setFromAxisAngle(up, turn), new Vector3(...scale));
    mesh.setMatrixAt(i, matrix);
    if (color) mesh.setColorAt(i, color);
  });
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Tường có cửa sổ vẽ theo mét thật, nên nhà cao thấp dùng chung một khối hộp. */
function windowWalls(): MeshStandardMaterial {
  const material = mat('#ffffff', 0.9, 0.02);
  material.customProgramCacheKey = () => 'window-walls';
  material.onBeforeCompile = (shader) => {
    const varying = 'varying vec3 wallPos; varying vec3 wallNormal;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      wallNormal = normal;
      wallPos = (position + vec3(0., .5, 0.)) * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));`);
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (abs(wallNormal.y) < .5) {
        vec2 cell = vec2(abs(wallNormal.x) > .5 ? wallPos.z : wallPos.x, wallPos.y) / vec2(2.7, 3.2);
        vec2 f = fract(cell);
        vec2 blur = fwidth(cell);
        // Ở xa ô cửa nhỏ hơn điểm ảnh: mờ dần về màu trung bình để không nhấp nháy.
        float near = 1. - smoothstep(.25, .8, max(blur.x, blur.y));
        float pane = step(.24, f.x) * step(f.x, .76) * step(.32, f.y) * step(f.y, .78);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .15, .2), mix(.2, pane, near) * .85);
      }`);
  };
  return material;
}

/** Mái dốc hai phía, đỉnh mái chạy dọc theo z; kích thước đơn vị. */
function gableRoof(): BufferGeometry {
  const [a, b, c, d, e, f]: Point[] = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0, 1, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [0, 1, 0.5]];
  const faces = [a, d, f, a, f, c, b, c, f, b, f, e, a, c, b, d, e, f];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(faces.flat(), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Cột điện cao thế dạng giàn thép. */
function buildPylon(parent: Group, x: number, z: number, height: number): void {
  const steel = mat('#aab4ba', 0.7, 0.3);
  const base = height * 0.09;
  const half = (y: number) => base * (1 - 0.88 * (y / height));
  const beam = (a: Vector3, b: Vector3, r: number) => {
    const direction = b.clone().sub(a);
    const mesh = new Mesh(new CylinderGeometry(r, r, direction.length(), 5), steel);
    mesh.position.copy(a).addScaledVector(direction, 0.5);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction.clone().normalize());
    parent.add(mesh);
  };
  const corner = (i: number, y: number) => {
    const h = half(y);
    return new Vector3(x + (i === 0 || i === 3 ? -h : h), GROUND_Y + y, z + (i < 2 ? -h : h));
  };
  for (let i = 0; i < 4; i += 1) {
    beam(corner(i, 0), corner(i, height), 0.28);
    for (let k = 0; k < 6; k += 1) {
      const y0 = (height * k) / 6;
      const y1 = (height * (k + 1)) / 6;
      beam(corner(i, y0), corner((i + 1) % 4, y1), 0.14);
      beam(corner((i + 1) % 4, y0), corner(i, y1), 0.14);
    }
  }
  for (const y of [0.74, 0.85, 0.96]) box(parent, steel, height * 0.26, 0.5, 0.7, x, GROUND_Y + height * y, z);
}

/** Nhà kho mái dốc dài. Cửa cuốn nằm ở mặt -x. */
function buildWarehouse(parent: Group, x: number, z: number, w: number, d: number, h: number, roof: string, doors: number[]): void {
  const wall = mat('#dfe3e4', 0.85, 0.08);
  box(parent, wall, w, h, d, x, GROUND_Y + h / 2, z);
  const top = new Mesh(gableRoof(), mat(roof, 0.75, 0.12));
  top.scale.set(d + 1.6, h * 0.36, w + 1.6);
  top.rotation.y = Math.PI / 2;
  top.position.set(x, GROUND_Y + h, z);
  parent.add(top);
  box(parent, mat(roof, 0.75, 0.12), 0.2, 1.1, d + 0.2, x - w / 2 - 0.1, GROUND_Y + h - 0.8, z);
  for (const door of doors) box(parent, mat('#0d1114', 1, 0), 0.2, 5.6, 4.3, x - w / 2 - 0.08, GROUND_Y + 2.8, door);
}

/** Vùng đất quanh cảng: hai bờ sông thấp, khu văn phòng, kho, bãi ngoài, khu dân cư và cây. */
export function buildLand(parent: Group): void {
  const random = mulberry32(7);
  const grass = mat('#6f8a5c', 1, 0);
  const mud = mat('#a89873', 1, 0);
  const bed = mat('#8d8062', 1, 0);
  const raise = (line: Coast, inland: number, calm: number) => {
    const shore = shoreline(line, calm);
    const out = Math.sign(-inland);
    const row = (offset: number, y: number) => shore.map(([x, z]): Point => [x + out * offset, y, z]);
    for (const mesh of [
      strip(parent, grass, row(0, GROUND_Y), shore.map(([, z]): Point => [inland, GROUND_Y, z])),
      strip(parent, mud, row(5, GROUND_Y - 1.1), row(0, GROUND_Y)),
      strip(parent, bed, row(17, QUAY_BASE_Y), row(5, GROUND_Y - 1.1)),
    ]) mesh.castShadow = false;
  };
  raise(COAST, EDGE, 128);
  for (const bank of FAR_BANKS) raise(bank, -EDGE, 0);

  // Kè đá sát mép nước hai bên cầu tàu.
  const rock = mat('#ffffff', 1, 0);
  rock.flatShading = true;
  place(parent, new DodecahedronGeometry(1), rock, Array.from({ length: 150 }, () => {
    const z = (random() < 0.5 ? -1 : 1) * (99 + 70 * random());
    const size = 0.7 + 1.2 * random();
    const offset = 5 + 5 * random();
    return {
      at: [coastAt(COAST, z) - offset, GROUND_Y - 1.1 - (offset - 5) * 0.73, z],
      scale: [size, size * 0.7, size * 1.1],
      color: new Color('#7f8583').multiplyScalar(0.75 + 0.4 * random()),
      turn: random() * 3,
    };
  }));

  // Kho hàng ngoài cổng: xe container vào cửa này, ra cửa kia.
  buildWarehouse(parent, DEPOT_X + 27, LAND_ROAD_Z, 54, 46, 10, '#4c8f6b', [LAND_ROAD_Z - 2.25, LAND_ROAD_Z + 2.25, LAND_ROAD_Z - 14, LAND_ROAD_Z + 14]);
  // Dãy kho sau bãi.
  buildWarehouse(parent, 238, -70, 34, 72, 9, '#4f7f9e', [-95, -78, -61, -44]);
  buildWarehouse(parent, 238, 4, 34, 58, 9, '#5b9a83', [-15, -2, 11, 24]);
  buildWarehouse(parent, 238, 76, 34, 66, 9, '#4f7f9e', [50, 66, 82, 98]);

  const cube = new BoxGeometry(1, 1, 1);
  const wall = windowWalls();
  const plain = mat('#ffffff', 0.9, 0.02);
  const roofs = gableRoof();

  // Khối văn phòng cảng sát tường rào phía bắc.
  const offices: Array<[x: number, z: number, w: number, d: number, h: number]> = [
    [118, 131, 38, 12, 12.8], [118, 145, 14, 14, 9.6], [164, 132, 40, 13, 9.6], [196, 134, 12, 18, 16],
  ];
  place(parent, cube, wall, offices.map(([x, z, w, d, h]) => ({ at: [x, GROUND_Y + h / 2, z], scale: [w, h, d], color: new Color('#efe8cf') })));
  place(parent, cube, plain, offices.map(([x, z, w, d, h]) => ({ at: [x, GROUND_Y + h + 0.35, z], scale: [w + 1, 0.7, d + 1], color: new Color('#c9cf8e') })));
  // Nhà tròn mái nón.
  const drum = new Mesh(new CylinderGeometry(10.5, 10.5, 7, 28), mat('#eceae0', 0.85, 0.02));
  drum.position.set(84, GROUND_Y + 3.5, 134);
  const cone = new Mesh(new ConeGeometry(12, 3.4, 28), mat('#d9cfae', 0.85, 0.02));
  cone.position.set(84, GROUND_Y + 8.7, 134);
  parent.add(drum, cone);

  // Bãi container ngoài, xa hơn nên chỉ là các chồng gọn không đổ bóng.
  const tones = ['#b43f2e', '#973529', '#214a86', '#204071', '#2274b2', '#c3ccce', '#198478', '#e88029'];
  const depot: Item[] = [];
  for (let column = 0; column < 4; column += 1) {
    for (let bay = 0; bay < 12; bay += 1) {
      for (let row = 0; row < 4; row += 1) {
        const tiers = 2 + Math.floor(3 * random());
        for (let tier = 0; tier < tiers; tier += 1) {
          depot.push({
            at: [282 + column * 17 + row * 2.7, GROUND_Y + (tier + 0.5) * 2.59, -86 + bay * 13.4],
            scale: [1, 1, 1],
            color: new Color(tones[Math.floor(random() * tones.length)]),
          });
        }
      }
    }
  }
  const crate = new BoxGeometry(2.44, 2.59, 12.2);
  labelInstances(crate, depot.map((_, i) => i * 3));
  place(parent, crate, detailContainer(mat('#ffffff', 0.75, 0.1)), depot);

  // Khu dân cư: nhà thấp mái tôn san sát, vài khối cao tầng ở xa.
  const houses: Array<{ x: number; z: number; w: number; d: number; h: number; flat: boolean }> = [];
  const free = (x: number, z: number, gap: number) =>
    x > coastAt(COAST, z) + 7 + gap
    && !(Math.abs(z - LAND_ROAD_Z) < 7 + gap && x < DEPOT_X + 60)
    && !(x < 72 + gap && z > 90 && z < LAND_ROAD_Z + gap)
    && !(x < 258 + gap && Math.abs(z) < 117 + gap)
    && !(x > 70 - gap && x < 206 + gap && z > 110 && z < 154 + gap)
    && !(x > 224 - gap && x < 294 + gap && z > 144 - gap && z < 200 + gap)
    && !(x > 274 - gap && x < 348 + gap && Math.abs(z + 13) < 84 + gap)
    && houses.every((b) => Math.abs(b.x - x) > b.w / 2 + gap || Math.abs(b.z - z) > b.d / 2 + gap);
  for (let i = 0; i < 5200 && houses.length < 330; i += 1) {
    const z = -290 + 600 * random();
    const x = coastAt(COAST, z) + 8 + 330 * random() ** 1.25;
    const flat = x > 270 && random() < 0.3;
    const w = flat ? 12 + 8 * random() : 6.5 + 7 * random();
    const d = flat ? 14 + 10 * random() : 8 + 12 * random();
    if (!free(x, z, Math.max(w, d) / 2 + 0.8)) continue;
    houses.push({ x, z, w, d, flat, h: 3.2 * (flat ? 4 + Math.floor(6 * random()) : 1 + Math.floor(2.4 * random())) });
  }
  const paints = ['#f0e6cf', '#e3cda6', '#dfe5e6', '#f4f2ea', '#d6b594', '#c2d2d6', '#ecd9c6'];
  const tin = ['#a8452f', '#b9553c', '#7f3a2b', '#5f8f86', '#8f9aa0', '#4f7f9e', '#c8c3b4', '#6f7a80'];
  const pick = (list: string[]) => new Color(list[Math.floor(random() * list.length)]).multiplyScalar(0.92 + 0.14 * random());
  place(parent, cube, wall, houses.map(({ x, z, w, d, h }) => ({ at: [x, GROUND_Y + h / 2, z], scale: [w, h, d], color: pick(paints) })));
  place(parent, roofs, plain, houses.filter(({ flat }) => !flat).map(({ x, z, w, d, h }) => ({
    at: [x, GROUND_Y + h, z],
    // Đỉnh mái chạy theo cạnh dài của nhà.
    scale: d >= w ? [w + 0.9, 0.24 * w, d + 0.9] : [d + 0.9, 0.24 * d, w + 0.9],
    turn: d >= w ? 0 : Math.PI / 2,
    color: pick(tin),
  })));
  place(parent, cube, plain, houses.filter(({ flat }) => flat).map(({ x, z, w, d, h }) => ({
    at: [x, GROUND_Y + h + 0.4, z], scale: [w + 0.6, 0.8, d + 0.6], color: new Color('#c4c9cb'),
  })));

  // Cây: xen giữa nhà ở bờ cảng, thành rừng thấp ở hai cù lao đối diện.
  const trees: Array<{ x: number; z: number; size: number }> = [];
  for (let i = 0; i < 4000 && trees.length < 520; i += 1) {
    const z = i % 3 ? (random() < 0.5 ? -1 : 1) * (112 + 120 * random()) : -420 + 840 * random();
    const x = coastAt(COAST, z) + 7 + 280 * random() ** 1.3;
    if (free(x, z, 1.8)) trees.push({ x, z, size: 0.8 + 0.7 * random() });
  }
  place(parent, new CylinderGeometry(0.28, 0.42, 3, 6), mat('#6b5237', 1, 0), trees.map(({ x, z, size }) => ({
    at: [x, GROUND_Y + 1.5 * size, z], scale: [size, size, size],
  })));
  const leaf = mat('#ffffff', 1, 0);
  leaf.flatShading = true;
  const leaves = ['#3e7d4f', '#4c8a56', '#356b45', '#5b8f4d', '#47763f'];
  const forest = FAR_BANKS.flatMap((bank) => Array.from({ length: 330 }, () => {
    const z = Math.max(bank[0][1], -470) + (Math.min(bank[bank.length - 1][1], 470) - Math.max(bank[0][1], -470)) * random();
    return { x: coastAt(bank, z) - 4 - 90 * random() ** 1.8, z, size: 1.3 + 1.2 * random() };
  }));
  place(parent, new SphereGeometry(2.5, 7, 5), leaf, [...trees, ...forest].map(({ x, z, size }, i) => ({
    at: [x, GROUND_Y + (i < trees.length ? 4.2 : 1.6) * size, z],
    scale: [size * (0.9 + 0.3 * random()), size * (0.8 + 0.3 * random()), size],
    color: pick(leaves),
    turn: random() * 3,
  })));

  buildPylon(parent, -228, 70, 74);
  buildPylon(parent, -240, -215, 74);
  buildPylon(parent, 214, -140, 62);
  buildPylon(parent, 352, 120, 62);
}
