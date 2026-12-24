import { CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { box, mat } from './sceneKit';
import { QUAY_TOP_Y } from './shipConstants';

/** Tim làn vào và làn ra (x, m): mỗi chiều một làn, thẳng với đường trong cảng. */
export const GATE_LANES = { in: 55.75, out: 43 } as const;
export const GATE_Z = 128;
/** Dải phân cách giữa chiều vào và chiều ra. */
export const GATE_MEDIAN = { x: 49.4, width: 6 };

/** Biển chữ hai mặt; bỏ qua khi môi trường không có canvas (kiểm thử). */
function sign(parent: Group, text: string, color: string, w: number, h: number, x: number, y: number, z: number, depth: number): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * h) / w);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.round(canvas.height * 0.62)}px Arial`;
  ctx.fillText(text, 512, canvas.height * 0.53, 960);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new MeshBasicMaterial({ map: texture });
  for (const side of [-1, 1]) {
    const mesh = new Mesh(new PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z + side * depth);
    if (side < 0) mesh.rotation.y = Math.PI;
    parent.add(mesh);
  }
}

/** Cổng cảng kiểu trạm thu phí: mái che, làn vào và làn ra tách riêng, ca bin kiểm soát và cần chắn. */
export function buildGate(parent: Group, lampMaterials: MeshStandardMaterial[]): void {
  const gate = new Group();
  gate.name = 'terminal-gate';
  gate.position.set(0, QUAY_TOP_Y, GATE_Z);
  parent.add(gate);
  const white = mat('#eef1f3', 0.7, 0.1);
  const blue = mat('#1d4f91', 0.7, 0.1);
  const curb = mat('#c9ced1', 0.9, 0.02);
  const yellow = mat('#f0b429', 0.8, 0.05);
  const red = mat('#d0342c', 0.7, 0.05);
  const dark = mat('#1a242d', 0.4, 0.3);
  const lit = new MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffb85c', emissiveIntensity: 0.6, roughness: 0.4 });
  lampMaterials.push(lit);

  // Mái che phủ cả hai làn, trụ đứng trên đảo ngoài và trên dải phân cách.
  const left = 38.2;
  const right = 60.55;
  const middle = (left + right) / 2;
  box(gate, white, right - left, 0.5, 11, middle, 7.6, 0);
  for (const side of [-1, 1]) {
    box(gate, blue, right - left + 0.4, 1.3, 0.3, middle, 7.5, side * 5.6);
    box(gate, blue, 0.3, 1.3, 11.4, side < 0 ? left - 0.1 : right + 0.1, 7.5, 0);
  }
  for (const x of [GATE_LANES.out - 3.8, GATE_LANES.in + 3.8]) {
    box(gate, curb, 1.5, 0.25, 17, x, 0.2, 0);
    for (const z of [-4.4, 4.4]) box(gate, white, 0.5, 7.2, 0.5, x, 3.8, z);
    for (const z of [-8.2, 8.2]) box(gate, yellow, 0.5, 1, 0.5, x, 0.8, z);
    box(gate, white, 1.35, 1.2, 3, x, 0.9, 0);
    box(gate, lit, 1.3, 1.1, 2.9, x, 2.05, 0);
    box(gate, blue, 1.5, 0.2, 3.3, x, 2.7, 0);
  }
  // Nhà điều hành cổng trên dải phân cách.
  box(gate, curb, GATE_MEDIAN.width, 0.25, 20, GATE_MEDIAN.x, 0.2, 0);
  for (const side of [-1, 1]) for (const z of [-4.4, 4.4]) box(gate, white, 0.4, 7.2, 0.4, GATE_MEDIAN.x + side * 2.76, 3.8, z);
  box(gate, white, 4.6, 3.4, 10, GATE_MEDIAN.x, 2, 0);
  box(gate, dark, 4.7, 1.2, 8.6, GATE_MEDIAN.x, 2.4, 0);
  box(gate, blue, 5, 0.3, 10.6, GATE_MEDIAN.x, 3.85, 0);

  // Cần chắn giơ lên cho xe chạy, trụ đặt sát dải phân cách.
  for (const { x, stop, post } of [{ x: GATE_LANES.in, stop: 6.8, post: -1 }, { x: GATE_LANES.out, stop: -6.8, post: 1 }]) {
    const base = x + post * 3;
    box(gate, yellow, 0.45, 1.2, 0.45, base, 0.75, stop);
    const arm = new Group();
    arm.position.set(base, 1.25, stop);
    // Quay quanh trụ: cần dài về phía giữa làn.
    arm.rotation.z = post * -1.45;
    gate.add(arm);
    for (let i = 0; i < 8; i += 1) box(arm, i % 2 ? white : red, 0.6, 0.16, 0.1, -post * (0.3 + i * 0.6), 0, 0);
    // Đèn xanh trên mái: làn đang mở.
    box(gate, mat('#28a745', 0.6, 0.05), 0.8, 0.8, 0.14, x, 6.4, Math.sign(stop) * 5.5);
  }
  sign(gate, 'CỔNG VÀO', '#18794e', 8, 1.5, GATE_LANES.in, 9.2, 0, 5.8);
  sign(gate, 'CỔNG RA', '#a8372d', 8, 1.5, GATE_LANES.out, 9.2, 0, 5.8);
  // Lưng biển: nhìn từ phía sau vẫn thấy tấm biển, không chỉ còn cọc.
  for (const [x, color] of [[GATE_LANES.in, '#18794e'], [GATE_LANES.out, '#a8372d']] as const) {
    for (const side of [-1, 1]) box(gate, mat(color, 0.7, 0.1), 8, 1.5, 0.1, x, 9.2, side * 5.72);
  }
  for (const x of [40.25, 45.75, 53, 58.5]) for (const side of [-1, 1]) box(gate, white, 0.2, 1.4, 0.2, x, 8.8, side * 5.6);

  // Dải cỏ giữa làn xe và tường rào hai bên sân cổng.
  for (const [from, to] of [[33.5, 37.8], [61, 65.9]]) box(gate, mat('#6f9160', 1, 0), to - from, 0.3, 26, (from + to) / 2, 0.1, 1);
  // Tường rào hai bên sân cổng.
  for (const x of [33.2, 66.2]) box(gate, curb, 0.3, 1.9, x < 50 ? 34 : 20, x, 0.95, x < 50 ? -13 : -6);
}

/** Đèn đường hai nhánh trên dải phân cách của đường dẫn vào cổng. */
export function buildMedianLamps(parent: Group, lampMaterials: MeshStandardMaterial[]): void {
  const pole = mat('#4a555f', 0.7, 0.3);
  const lamp = new MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffdf8a', emissiveIntensity: 0.05, roughness: 0.4 });
  lampMaterials.push(lamp);
  for (const z of [148, 162]) {
    const mesh = new Mesh(new CylinderGeometry(0.12, 0.18, 9, 8), pole);
    mesh.position.set(GATE_MEDIAN.x, QUAY_TOP_Y + 4.5, z);
    mesh.castShadow = true;
    parent.add(mesh);
    box(parent, pole, 7, 0.14, 0.14, GATE_MEDIAN.x, QUAY_TOP_Y + 9, z);
    for (const side of [-1, 1]) box(parent, lamp, 1.4, 0.2, 0.5, GATE_MEDIAN.x + side * 3.3, QUAY_TOP_Y + 8.9, z);
  }
}
