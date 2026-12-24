import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { markMoving } from './mergeStatic';
import { box, mat, strip, type Point } from './sceneKit';

const HALF = 4.6;
const BOW = 14;
const STERN = -13;

/** Mép boong nhìn từ trên: mũi tròn đầy, đuôi bo góc. Đi một vòng khép kín từ mũi qua mạn phải. */
function outline(): Array<{ x: number; z: number }> {
  const side = Array.from({ length: 41 }, (_, i) => {
    // Dày điểm ở hai đầu, nơi mép boong cong gấp.
    const z = (BOW + STERN) / 2 + ((BOW - STERN) / 2) * Math.cos((Math.PI * i) / 40);
    const fore = Math.max(0, (z - 3) / (BOW - 3));
    const aft = Math.max(0, (-9 - z) / (-9 - STERN));
    return { x: HALF * Math.sqrt(Math.max(0, 1 - fore ** 2.3)) * Math.max(0, 1 - aft ** 3) ** 0.4, z };
  });
  return [...side, ...side.slice(0, -1).reverse().map(({ x, z }) => ({ x: -x, z }))];
}

const sheer = (z: number): number => 1.3 * Math.max(0, (z - 1) / (BOW - 1)) ** 2;

/** Tàu lai cảng: vỏ đen viền lốp, boong đỏ, thượng tầng trắng, cột tháp cao và tời mũi. Gốc ở mặt nước, mũi theo +z. */
export function buildTugboat(parent: Group): Group {
  const tug = new Group();
  tug.name = 'tugboat';
  parent.add(markMoving(tug));
  const black = mat('#1b2025', 0.65, 0.1);
  const rubber = mat('#0f1215', 0.65, 0.1);
  const red = mat('#c8352a', 0.65, 0.1);
  const white = mat('#f3f5f6', 0.65, 0.1);
  const glass = mat('#14202b', 0.2, 0.5);
  const steel = mat('#cfd6da', 0.65, 0.1);
  const yellow = mat('#e8b41c', 0.65, 0.1);
  const blue = mat('#2458a6', 0.65, 0.1);

  // Vỏ, vệt đỏ dưới mép và thành chắn sóng.
  const edge = outline();
  const row = (scale: number, height: (z: number) => number): Point[] =>
    edge.map(({ x, z }): Point => [x * scale, height(z), z * (0.4 + 0.6 * scale)]);
  const levels = [
    row(0.72, () => -2.2),
    row(0.93, () => -0.3),
    row(1, (z) => 1.5 + sheer(z)),
    row(1, (z) => 1.75 + sheer(z)),
    row(1.02, (z) => 2.75 + sheer(z)),
  ];
  strip(tug, black, levels[0], levels[1]);
  strip(tug, black, levels[1], levels[2]);
  strip(tug, red, levels[2], levels[3]);
  strip(tug, black, levels[3], levels[4]);
  strip(tug, red, row(0.965, (z) => 2.75 + sheer(z)), row(0.955, (z) => 1.6 + sheer(z)));
  strip(tug, black, levels[4], row(0.965, (z) => 2.75 + sheer(z)));
  // Boong đỏ: nối điểm mạn phải với điểm đối xứng ở mạn trái.
  const deck = edge.slice(0, 41);
  strip(tug, red, deck.map(({ x, z }): Point => [x * 0.96, 1.62 + sheer(z), z * 0.975]),
    deck.map(({ x, z }): Point => [-x * 0.96, 1.62 + sheer(z), z * 0.975]));

  // Lốp chống va treo đều quanh mạn, hai hàng ở mũi.
  const tyre = new TorusGeometry(0.52, 0.24, 6, 12);
  const forward = new Vector3(0, 0, 1);
  let travelled = 0;
  for (let i = 1; i < edge.length; i += 1) {
    const a = edge[i - 1];
    const b = edge[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    while (travelled < length) {
      const t = travelled / length;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const normal = new Vector3(a.z - b.z, 0, b.x - a.x).normalize();
      if (normal.x * x + normal.z * z < 0) normal.negate();
      for (const drop of z > 9 ? [0, 1.15] : [0]) {
        const mesh = new Mesh(tyre, rubber);
        mesh.quaternion.copy(new Quaternion().setFromUnitVectors(forward, normal));
        mesh.position.set(x + normal.x * 0.2, 1.75 + sheer(z) - drop, z + normal.z * 0.2);
        tug.add(mesh);
      }
      travelled += 1.35;
    }
    travelled -= length;
  }

  const cylinder = (material: MeshStandardMaterial, top: number, bottom: number, height: number, x: number, y: number, z: number, segments = 14) => {
    const mesh = new Mesh(new CylinderGeometry(top, bottom, height, segments), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    tug.add(mesh);
    return mesh;
  };

  // Thượng tầng hai cấp với cửa sổ tròn, cửa ra vào.
  box(tug, white, 6, 2.6, 10.5, 0, 2.9, -1);
  box(tug, red, 6.5, 0.14, 11.2, 0, 4.27, -1);
  box(tug, white, 4.8, 2, 6.4, 0, 5.3, 0);
  box(tug, red, 5.8, 0.14, 7.2, 0, 6.36, 0);
  for (const side of [-1, 1]) {
    for (const z of [-4.6, -2.8, 1, 2.8]) {
      cylinder(glass, 0.27, 0.27, 0.08, side * 3.02, 3.2, z).rotation.z = Math.PI / 2;
    }
    box(tug, steel, 0.08, 1.8, 0.85, side * 3.02, 2.65, -0.9);
    for (const z of [-1.6, 0, 1.6]) box(tug, glass, 0.08, 0.6, 0.9, side * 2.42, 5.45, z);
  }
  for (const x of [-1.4, 0, 1.4]) box(tug, glass, 0.9, 0.6, 0.08, x, 5.45, 3.22);

  // Buồng lái tám cạnh, kính quanh bốn phía.
  const turn = Math.PI / 8;
  cylinder(white, 2.35, 2.2, 0.9, 0, 6.85, 0.2, 8).rotation.y = turn;
  cylinder(glass, 2.5, 2.32, 1.05, 0, 7.8, 0.2, 8).rotation.y = turn;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4 + turn;
    box(tug, white, 0.17, 1.1, 0.17, 2.42 * Math.sin(angle), 7.8, 0.2 + 2.42 * Math.cos(angle));
  }
  cylinder(white, 2.75, 2.75, 0.3, 0, 8.45, 0.2, 8).rotation.y = turn;
  cylinder(red, 2.3, 2.3, 0.08, 0, 8.63, 0.2, 8).rotation.y = turn;

  // Lan can hai tầng.
  const rail = (halfX: number, z0: number, z1: number, y: number) => {
    for (const height of [0.5, 0.95]) {
      for (const side of [-1, 1]) box(tug, steel, 0.06, 0.06, z1 - z0, side * halfX, y + height, (z0 + z1) / 2);
      for (const z of [z0, z1]) box(tug, steel, 2 * halfX, 0.06, 0.06, 0, y + height, z);
    }
    for (const side of [-1, 1]) {
      for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 5) box(tug, steel, 0.07, 0.95, 0.07, side * halfX, y + 0.48, z);
    }
  };
  rail(3.15, -6.4, 4.4, 4.34);
  rail(2.8, -3.4, 3.4, 6.43);

  // Cột tháp với radar, đèn hành trình và ăng ten.
  for (const side of [-1, 1]) cylinder(white, 0.11, 0.16, 6.4, side * 0.5, 11.8, -1);
  cylinder(white, 0.09, 0.12, 3, 0, 16.2, -1);
  for (let y = 9.4; y < 15; y += 1.1) box(tug, white, 1.1, 0.12, 0.12, 0, y, -1);
  box(tug, white, 3.4, 0.14, 0.9, 0, 11.6, -0.7);
  box(tug, white, 2.6, 0.14, 0.7, 0, 13.8, -0.8);
  box(tug, steel, 2.2, 0.26, 0.24, 0, 12.1, -0.3);
  box(tug, steel, 1.5, 0.22, 0.2, 0, 14.2, -0.4);
  for (const side of [-1, 1]) {
    cylinder(red, 0.2, 0.2, 0.4, side * 1.5, 11.9, -0.7, 10);
    cylinder(steel, 0.03, 0.03, 2.2, side * 1.15, 15, -0.8, 6);
    const dome = new Mesh(new SphereGeometry(0.42, 12, 8), white);
    dome.position.set(side * 1.7, 9.05, -0.9);
    tug.add(dome);
  }

  // Hai ống khói phía sau, đỉnh đen.
  for (const side of [-1, 1]) {
    box(tug, red, 1.1, 2.4, 1.6, side * 2, 5.5, -4.8);
    box(tug, black, 1.15, 0.5, 1.65, side * 2, 6.9, -4.8);
    cylinder(black, 0.2, 0.2, 0.9, side * 2, 7.5, -4.9, 10);
  }

  // Tời mũi: tang vàng quấn cáp trên giá xanh, cọc bích và cần dẫn cáp.
  cylinder(yellow, 0.95, 0.95, 2.2, 0, 3.35, 7.3, 18).rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) {
    cylinder(yellow, 1.3, 1.3, 0.16, side * 1.15, 3.35, 7.3, 18).rotation.z = Math.PI / 2;
    box(tug, blue, 0.7, 1.8, 1.8, side * 1.75, 2.75, 7.3);
    cylinder(black, 0.24, 0.24, 1.4, side * 0.75, 3, 10.4, 12);
    cylinder(black, 0.24, 0.24, 1.1, side * 2.6, 2.3, -9.4, 12);
  }
  box(tug, black, 2.2, 0.3, 0.4, 0, 3.6, 10.4);

  // Boong lái: hòm thiết bị xanh lá, móc kéo và lốp dự phòng.
  box(tug, mat('#2f7d4a', 0.65, 0.1), 1.8, 1, 1.6, 1.5, 2.15, -7.9);
  box(tug, yellow, 0.8, 1, 1.4, -0.8, 2.15, -8);
  for (const x of [-1.2, 0.2]) {
    const spare = new Mesh(new TorusGeometry(0.7, 0.3, 8, 16), rubber);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(x, 1.95, -10.8);
    tug.add(spare);
  }

  // Cờ Tổ quốc trên cột sau buồng lái.
  cylinder(steel, 0.04, 0.05, 3.6, -1.9, 10.2, -1.6, 6);
  box(tug, mat('#da251d', 0.65, 0.1), 0.05, 1.2, 1.8, -1.9, 11.4, -2.5);
  const star = new Shape();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? 0.14 : 0.36;
    const angle = Math.PI / 2 + (i * Math.PI) / 5;
    if (i) star.lineTo(radius * Math.cos(angle), radius * Math.sin(angle));
    else star.moveTo(radius * Math.cos(angle), radius * Math.sin(angle));
  }
  star.closePath();
  for (const side of [-1, 1]) {
    const mesh = new Mesh(new ShapeGeometry(star), mat('#ffde2e', 0.65, 0.1));
    mesh.rotation.y = (side * Math.PI) / 2;
    mesh.position.set(-1.9 + side * 0.035, 11.4, -2.5);
    tug.add(mesh);
  }
  return tug;
}
