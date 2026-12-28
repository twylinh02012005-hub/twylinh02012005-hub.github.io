import { detailContainer, labelInstances } from './containerFinish';
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Shape,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  Vector3,
} from 'three';
import { buildSmoothHull, type SmoothHull } from './hull';
import { markMoving, mergeStatic } from './mergeStatic';
import { INSTANCED_DEPTH, strip as buildStrip, type Point } from './sceneKit';
import {
  cargoZ,
  CONT_40,
  HOLD_TANK_TOP_Y,
  ROW_PITCH,
  ROWS,
  containerCenterHeight,
  containerColor,
  rowCenterX,
  rowsForBay,
  BAY_TIER_CAPS,
  type CargoContainer,
} from './stowage';

import { BRIDGE, FEEDER_BEAM, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LOA, FORECASTLE, HULL_PAINT, PROPELLER_AXIS } from './shipConstants';

export { BAY_CENTERS, BAY_TIER_CAPS } from './stowage';
export * from './shipConstants';

/**
 * Tàu container mẫu SV Feeder 1200 dựng bằng thủ tục theo thông số công bố:
 * Lpp 140 m (LOA 150 m), B 25 m, chiều sâu 14 m, mớn nước mùa hè 8,60 m,
 * 8 bay container 40 ft (đánh số 02–30), boong 10 hàng, hầm 8 hàng,
 * hầm và boong tới 5 tầng; sức chở theo sơ đồ bay ở bayPlanCapacityTeu(). Màu container theo cảng dỡ:
 * Đà Nẵng (xanh dương), Hải Phòng (cam), Hồng Kông (xanh lá).
 */

export interface ContainerShipAssets {
  group: Group;
  hullGeometry: BufferGeometry;
  containerCount: number;
  deckYAt: (z: number) => number;
  setContainers: (containers: CargoContainer[], colorBy?: 'port' | 'weight') => void;
  /** Container cẩu đang nhấc đi để dỡ: vẫn tính là hàng trên tàu nhưng không vẽ ở chỗ cũ nữa. */
  setLifted: (ids: ReadonlySet<number>) => void;
  /** Đặt trạng thái nắp hầm từng bay: true là đóng. */
  setHatches: (closed: boolean[]) => void;
}

const HOLD_CENTERS = [-32.3, -5.5, 21.3, 48.1];
const forwardHoldZ = HOLD_CENTERS[HOLD_CENTERS.length - 1];
/** Miệng hầm mũi: thu dần theo mép boong nhưng vẫn đủ rộng cho hàng 07/08 của Bay 06 và Bay 03. */
const FORWARD_HATCH_HALF = 11.2;
const bowInsetAt = (z: number): number => 1.75 * Math.max(0, Math.min(1, (z - forwardHoldZ) / 13.2));

function mat(
  color: string,
  roughness = 0.7,
  metalness = 0.15,
  emissive?: string,
): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...(emissive ? { emissive: new Color(emissive), emissiveIntensity: 0.55 } : {}),
  });
}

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

/** Cắt các mặt của khoang theo vỏ thay vì kéo các đỉnh thừa về sống tàu. */
function fitInsideHull(mesh: Mesh, hull: SmoothHull, width: number, height: number, depth: number, atDeck = false): void {
  const source = new BoxGeometry(width, height, depth,
    Math.max(1, Math.ceil(width / 0.6)), Math.max(1, Math.ceil(height / 0.4)), Math.max(1, Math.ceil(depth / 0.6)));
  const position = source.getAttribute('position');
  const index = source.index!;
  const result: number[] = [];
  const distance = (p: Vector3): number => {
    if (atDeck) return hull.deckHalfBreadthAt(p.z + mesh.position.z) - Math.abs(p.x + mesh.position.x) - 0.04;
    const section = hull.sectionAt(p.z + mesh.position.z, p.y + mesh.position.y);
    return Math.min(p.y + mesh.position.y - section.keel - 0.12,
      section.halfBreadth - Math.abs(p.x + mesh.position.x) - 0.12);
  };
  const vertex = (i: number): Vector3 => new Vector3().fromBufferAttribute(position, i);
  for (let i = 0; i < index.count; i += 3) {
    const triangle = [vertex(index.getX(i)), vertex(index.getX(i + 1)), vertex(index.getX(i + 2))];
    const clipped: Vector3[] = [];
    for (let j = 0; j < 3; j += 1) {
      const a = triangle[j];
      const b = triangle[(j + 1) % 3];
      const da = distance(a);
      const db = distance(b);
      if (da >= 0) clipped.push(a);
      if ((da >= 0) !== (db >= 0)) {
        let lo = 0;
        let hi = 1;
        for (let step = 0; step < 10; step += 1) {
          const mid = (lo + hi) / 2;
          if ((distance(a.clone().lerp(b, mid)) >= 0) === (da >= 0)) lo = mid;
          else hi = mid;
        }
        clipped.push(a.clone().lerp(b, (lo + hi) / 2));
      }
    }
    for (let j = 1; j + 1 < clipped.length; j += 1) {
      for (const p of [clipped[0], clipped[j], clipped[j + 1]]) result.push(p.x, p.y, p.z);
    }
  }
  source.dispose();
  mesh.geometry.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(result, 3));
  geometry.computeVertexNormals();
  mesh.geometry = geometry;
}

function bollardPair(parent: Group, material: MeshStandardMaterial, x: number, y: number, z: number): void {
  for (const dx of [-0.45, 0.45]) {
    const post = new Mesh(new CylinderGeometry(0.26, 0.3, 0.95, 10), material);
    post.position.set(x + dx, y + 0.48, z);
    post.castShadow = true;
    parent.add(post);
  }
}

function buildContainerMesh(
  containers: CargoContainer[],
  hull: SmoothHull,
  colorBy: 'port' | 'weight' = 'port',
): Group {
  // Mở nắp hầm để quan sát không làm biến mất hàng trên boong.
  const visible = containers;
  const group = new Group();
  const fitsHull = (container: CargoContainer): boolean => {
    if (container.zone !== 'hold') return true;
    const x = Math.abs(rowCenterX(container.row)) + CONT_40.w / 2;
    const y = containerCenterHeight(container, hull.deckYAt) - CONT_40.h / 2;
    const z = cargoZ(container);
    const extent = CONT_40.l / (container.feet === 20 ? 4 : 2);
    return [-extent, 0, extent].every((dz) => {
      const section = hull.sectionAt(z + dz, y);
      return y >= section.keel + 0.12 && x <= section.halfBreadth - 0.12;
    });
  };
  const intact = visible.filter(fitsHull);
  const geometry = new BoxGeometry(CONT_40.w, CONT_40.h, CONT_40.l);
  const material = detailContainer(new MeshStandardMaterial({ roughness: 0.65, metalness: 0.14 }));
  labelInstances(geometry, intact.map(c => c.id));
  const instanced = new InstancedMesh(geometry, material, intact.length);
  const matrix = new Matrix4();
  intact.forEach((container, index) => {
    matrix.makeScale(1, 1, container.feet === 20 ? 0.5 : 1);
    matrix.setPosition(
      rowCenterX(container.row),
      containerCenterHeight(container, hull.deckYAt),
      cargoZ(container),
    );
    instanced.setMatrixAt(index, matrix);
    instanced.setColorAt(index, new Color(containerColor(container, colorBy)));
  });
  instanced.castShadow = true;
  instanced.receiveShadow = true;
  instanced.name = 'deck-containers';
  instanced.customDepthMaterial = INSTANCED_DEPTH;
  group.add(instanced);
  for (const container of visible) {
    if (fitsHull(container)) continue;
    const length = container.feet === 20 ? CONT_40.l / 2 : CONT_40.l;
    const clipped = new Mesh(new BoxGeometry(CONT_40.w, CONT_40.h, length),
      detailContainer(new MeshStandardMaterial({ color: containerColor(container, colorBy), roughness: 0.65, metalness: 0.14 }), length, container.id));
    clipped.position.set(rowCenterX(container.row), containerCenterHeight(container, hull.deckYAt), cargoZ(container));
    clipped.castShadow = true;
    clipped.receiveShadow = true;
    fitInsideHull(clipped, hull, CONT_40.w, CONT_40.h, length);
    group.add(clipped);
  }
  return group;
}

function buildHolds(parent: Group, hull: SmoothHull): Mesh[] {
  const coamingMat = mat('#4c5a55', 0.75, 0.25);
  const coverMat = mat('#335e78', 0.8, 0.15);
  coverMat.flatShading = true;
  const floorMat = mat('#2e3a36', 0.9, 0.1);
  const bulkheadMat = mat('#46524c', 0.85, 0.15);
  const forwardHalfWidth = hull.openings[hull.openings.length - 1].halfAt(forwardHoldZ);
  for (const [index, holdZ] of HOLD_CENTERS.entries()) {
    const deckY = hull.deckYAt(holdZ);
    const isForward = holdZ === forwardHoldZ;
    const opening = hull.openings[index];
    const halfWidth = opening.halfAt(holdZ);
    const bowHalfWidth = opening.halfAt(opening.z1);
    for (const side of [-1, 1]) {
      if (isForward) {
        const aftSide = box(parent, coamingMat, 0.5, 1.1, 13.2, side * (halfWidth + 0.05), deckY + 0.55, holdZ - 6.6);
        fitInsideHull(aftSide, hull, 0.5, 1.1, 13.2, true);
        const deltaX = side * (bowHalfWidth - halfWidth);
        const bowSide = box(parent, coamingMat, 0.5, 1.1, Math.hypot(13.2, deltaX),
          side * ((halfWidth + bowHalfWidth) / 2 + 0.05), deckY + 0.55, holdZ + 6.6);
        bowSide.rotation.y = Math.atan2(deltaX, 13.2);
      } else {
        const coaming = box(parent, coamingMat, 0.5, 1.1, 26.4, side * (halfWidth + 0.05), deckY + 0.55, holdZ);
        fitInsideHull(coaming, hull, 0.5, 1.1, 26.4, true);
      }
    }
    // Hầm mũi có hai bay: đặt xà ngang và vách tại khe giữa hai nắp,
    // thay vì để hai nắp che chung một khoang dài không được phân chia.
    const partitions = holdZ === forwardHoldZ ? [-1, 0, 1] : [-1, 1];
    for (const end of partitions) {
      const endWidth = 2 * (end === 1 ? bowHalfWidth : halfWidth) + 0.6;
      const coaming = box(parent, coamingMat, endWidth, 1.1, 0.5, 0, deckY + 0.55, holdZ + end * 13.2);
      fitInsideHull(coaming, hull, endWidth, 1.1, 0.5, true);
    }
    if (isForward) {
      for (const end of [-1, 1]) {
        const width = end === 1 ? Math.min(23.6, 2 * bowHalfWidth - 0.3) : 23.6;
        const floor = box(parent, floorMat, width, 0.3, 13.1, 0, HOLD_TANK_TOP_Y - 0.15, holdZ + end * 6.55);
        fitInsideHull(floor, hull, width, 0.3, 13.1);
      }
    } else {
      const floor = box(parent, floorMat, 23.6, 0.3, 26.2, 0, HOLD_TANK_TOP_Y - 0.15, holdZ);
      fitInsideHull(floor, hull, 23.6, 0.3, 26.2);
    }
    for (const end of partitions) {
      const width = isForward && end === 1 ? Math.min(23.6, 2 * bowHalfWidth) : 23.6;
      const bulkhead = box(
        parent,
        bulkheadMat,
        width,
        deckY - HOLD_TANK_TOP_Y,
        0.4,
        0,
        HOLD_TANK_TOP_Y + (deckY - HOLD_TANK_TOP_Y) / 2,
        holdZ + end * 13.0,
      );
      fitInsideHull(bulkhead, hull, width, deckY - HOLD_TANK_TOP_Y, 0.4);
    }
  }

  // Lưới vị trí trên sàn: đường dọc là row, đường ngang là ranh giới bay.
  // Đây là dấu bố trí chứ không phải các vách kín giữa các container.
  const gridLines: number[] = [];
  const gridY = HOLD_TANK_TOP_Y + 0.025;
  const insideAt = (z: number): number => {
    const section = hull.sectionAt(z, gridY);
    const floorHalf = z > forwardHoldZ ? Math.min(11.68, forwardHalfWidth - bowInsetAt(forwardHoldZ + 13.2) - 0.15) : 11.68;
    return gridY > section.keel + 0.12 ? Math.max(0, Math.min(floorHalf, section.halfBreadth - 0.16)) : 0;
  };
  for (const holdZ of HOLD_CENTERS) {
    const z0 = holdZ - 13.05;
    const z1 = holdZ + 13.05;
    for (let row = 1; row < ROWS; row += 1) {
      const x = (row - ROWS / 2) * ROW_PITCH;
      for (let z = z0; z < z1; z += 0.3) {
        const next = Math.min(z + 0.3, z1);
        if (Math.abs(x) <= Math.min(insideAt(z), insideAt(next))) {
          gridLines.push(x, gridY, z, x, gridY, next);
        }
      }
    }
    for (const z of [z0, holdZ, z1]) {
      const half = insideAt(z);
      if (half > 0) gridLines.push(-half, gridY, z, half, gridY, z);
    }
  }
  const gridGeometry = new BufferGeometry();
  gridGeometry.setAttribute('position', new Float32BufferAttribute(gridLines, 3));
  const grid = new LineSegments(gridGeometry, new LineBasicMaterial({ color: '#9aaba2' }));
  grid.name = 'hold-bay-row-grid';
  parent.add(grid);

  // Mỗi miệng hầm có hai bay, mỗi bay một nắp riêng; thứ tự nắp trùng chỉ số bay từ lái về mũi.
  const covers = hull.openings.flatMap(({ z0, z1, halfAt }, index) => {
    const middle = (z0 + z1) / 2;
    return [{ start: z0, end: middle, halfWidthAt: halfAt, index }, { start: middle, end: z1, halfWidthAt: halfAt, index }];
  });
  return covers.map(({ start, end, halfWidthAt, index }) => {
    const top = hull.deckYAt(HOLD_CENTERS[index]) + 1.65;
    const bottom = top - 0.55;
    const segments = 2;
    const vertices: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segments; i += 1) {
      const z = start + (end - start) * i / segments;
      const w = halfWidthAt(z);
      vertices.push(-w, top, z, w, top, z, -w, bottom, z, w, bottom, z);
      if (i === segments) continue;
      const a = i * 4;
      const b = a + 4;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
      indices.push(a + 2, a + 3, b + 2, b + 2, a + 3, b + 3);
      indices.push(a + 2, b + 2, a, b + 2, b, a);
      indices.push(a + 1, b + 1, a + 3, b + 1, b + 3, a + 3);
    }
    indices.push(0, 1, 2, 1, 3, 2);
    const last = segments * 4;
    indices.push(last, last + 2, last + 1, last + 1, last + 2, last + 3);
    const coverGeometry = new BufferGeometry();
    coverGeometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    coverGeometry.setIndex(indices);
    coverGeometry.computeVertexNormals();
    const cover = new Mesh(coverGeometry, coverMat);
    cover.name = 'hatch-cover';
    cover.castShadow = true;
    cover.receiveShadow = true;
    parent.add(markMoving(cover));

    const seamVertices: number[] = [];
    {
      const z = (start + end) / 2;
      const w = halfWidthAt(z);
      seamVertices.push(-w, top + 0.01, z, w, top + 0.01, z);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < segments; i += 1) {
        const z0 = start + (end - start) * i / segments;
        const z1 = start + (end - start) * (i + 1) / segments;
        seamVertices.push(side * halfWidthAt(z0) / 3, top + 0.01, z0,
          side * halfWidthAt(z1) / 3, top + 0.01, z1);
      }
    }
    const seamGeometry = new BufferGeometry();
    seamGeometry.setAttribute('position', new Float32BufferAttribute(seamVertices, 3));
    cover.add(new LineSegments(seamGeometry, new LineBasicMaterial({ color: '#284d64' })));
    return cover;
  });
}

function buildSuperstructure(parent: Group, hull: SmoothHull): void {
  const white = mat('#eef1f3', 0.6, 0.1);
  const glass = mat('#16222e', 0.2, 0.5);
  const steel = mat('#3a3f45', 0.7, 0.3);
  const sternDeck = hull.deckYAt(BRIDGE.deckZ);

  box(parent, white, 20, 9, 11, 0, sternDeck + 4.5, -60);
  for (const y of [sternDeck + 2.4, sternDeck + 5.1, sternDeck + 7.8]) {
    box(parent, glass, 17.5, 1.0, 0.18, 0, y, -54.4);
    box(parent, glass, 0.18, 1.0, 9, -10.05, y, -60);
    box(parent, glass, 0.18, 1.0, 9, 10.05, y, -60);
  }

  const bridgeY = sternDeck + BRIDGE.centerAboveDeck;
  box(parent, white, 24.5, 3.4, 7, 0, bridgeY, -58);
  box(parent, glass, 24.7, 1.5, 7.2, 0, sternDeck + BRIDGE.eyeAboveDeck, -58);
  box(parent, white, 25.2, 0.4, 7.8, 0, bridgeY + 1.9, -58);

  const mast = new Mesh(new CylinderGeometry(0.12, 0.16, 6.5, 8), steel);
  mast.position.set(0, bridgeY + 5, -57);
  mast.castShadow = true;
  parent.add(mast);
  box(parent, steel, 3.6, 0.28, 0.55, 0, bridgeY + 7, -57);

  box(parent, white, 16, 3.2, 8, 0, hull.deckYAt(-52) + 1.2, -52);
  box(parent, glass, 15, 0.9, 0.18, 0, hull.deckYAt(-52) + 1.9, -48.05);

  const funnelMat = mat('#33475e', 0.6, 0.2);
  // Vỏ ống khói đứng từ boong lái lên, nửa trước ăn vào lầu.
  box(parent, funnelMat, 6, 14.5, 4, 0, sternDeck + 7.25, -65);
  box(parent, mat('#e8e6df', 0.6, 0.1), 6.2, 1.1, 4.2, 0, sternDeck + 13.6, -65);
  box(parent, mat('#14181d', 0.7, 0.2), 6.2, 1.0, 4.2, 0, sternDeck + 14.6, -65);
}

/** Thước mớn ở mũi, giữa và lái; cao độ tính từ mặt cơ sở của tàu. */
function buildDraftMarks(parent: Group, hull: SmoothHull): void {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const height = FEEDER_DEPTH;
  const py = (draft: number): number => canvas.height * (1 - draft / height);
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'right';
  ctx.font = 'bold 29px Arial';
  for (let dm = 2; dm <= height * 10; dm += 2) {
    const y = py(dm / 10);
    const major = dm % 10 === 0;
    ctx.fillRect(major ? 144 : 190, y - 6, major ? 100 : 54, 6);
    if (major) ctx.fillText(String(dm / 10), 134, y + 1);
  }
  const texture = new CanvasTexture(canvas);
  // Hình dán phẳng nên vẽ một lượt là đủ; vẽ hai lượt làm three.js tra lại shader ở mọi khung hình.
  const material = new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true });
  for (const zCenter of [-67, -2, 67]) {
    for (const side of [-1, 1]) {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const across = 4;
      const vertical = 140;
      for (let row = 0; row <= vertical; row += 1) {
        const y = height * row / vertical + hull.params.keelY;
        for (let column = 0; column <= across; column += 1) {
          const u = column / across;
          const z = zCenter + (u - 0.5) * 1.5;
          const section = hull.sectionAt(z, y);
          positions.push(side * (section.halfBreadth + 0.06), y, z);
          uvs.push(side > 0 ? 1 - u : u, row / vertical);
        }
      }
      for (let row = 0; row < vertical; row += 1) {
        const y = height * (row + 0.5) / vertical + hull.params.keelY;
        if (hull.sectionAt(zCenter, y).halfBreadth < 0.2) continue;
        for (let column = 0; column < across; column += 1) {
          const a = row * (across + 1) + column;
          const b = a + across + 1;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
      geometry.setIndex(indices);
      const marks = new Mesh(geometry, material);
      marks.name = 'draft-marks';
      marks.renderOrder = 3;
      parent.add(marks);
    }
  }
}

// Sơ đồ Plimsoll phóng lớn để quan sát. Chỉ vạch S neo theo mớn thiết kế.
function buildLoadLines(parent: Group, hull: SmoothHull): void {
  const centerY = hull.params.keelY + hull.params.designDraft;
  for (const side of [-1, 1]) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    // Mũi tàu nằm theo +Z. Đảo vị trí vạch giữa hai mạn, giữ chữ đọc xuôi.
    const forward = -side;
    const x = (offset: number) => 512 + forward * (offset - 300);
    ctx.fillStyle = ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(x(0), 256, 136, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillRect(x(0) - 220, 256, 440, 24);
    ctx.fillRect(x(540) - 12, 66, 24, 404);
    ctx.font = 'bold 68px Arial';
    ctx.textBaseline = 'bottom';
    const line = (label: string, y: number, fresh = false) => {
      const direction = fresh ? -forward : forward;
      ctx.fillRect(x(540), y, direction * 230, 24);
      ctx.textAlign = direction > 0 ? 'right' : 'left';
      ctx.fillText(label, x(540) + direction * 224, y - 2);
    };
    line('TF', 66, true);
    line('F', 161, true);
    line('T', 161);
    line('S', 256);
    line('W', 351);
    line('WNA', 446);
    const positions: number[] = [];
    const uv: number[] = [];
    const indices: number[] = [];
    for (let row = 0; row <= 8; row++) {
      const y = centerY + (row / 8 - 0.5) * 1.536;
      for (let col = 0; col <= 16; col++) {
        const z = (col * 64 - 512 + 300) * 0.003;
        const width = hull.sectionAt(z, y).halfBreadth;
        positions.push(side * (width + 0.04), y, z);
        uv.push(side > 0 ? 1 - col / 16 : col / 16, row / 8);
        if (row && col) {
          const i = row * 17 + col;
          indices.push(i-18, i-17, i, i-18, i, i-1);
        }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    const texture = new CanvasTexture(canvas);
    const mark = new Mesh(geometry, new MeshBasicMaterial({
      map: texture, transparent: true, side: DoubleSide, depthWrite: false, forceSinglePass: true,
    }));
    mark.name = 'plimsoll-mark';
    mark.renderOrder = 3;
    parent.add(mark);
  }
}

/** Boong mũi nâng cao một bậc, bao quanh là thành chắn sóng nối tiếp độ loe của mạn. */
function buildForecastle(parent: Group, hull: SmoothHull, topside = HULL_PAINT.topside): void {
  const paint = mat(topside, 0.5, 0.18);
  const deck = mat('#54626b', 0.8, 0.1);
  const trim = mat('#e8edf0', 0.6, 0.1);
  const bow = hull.bounds.max.z;
  const steps = 22;
  const sections = Array.from({ length: steps + 1 }, (_, i) => {
    // Dày trạm hơn về phía sống mũi, nơi mép boong cong gấp.
    const t = 1 - (1 - i / steps) ** 2;
    const z = FORECASTLE.z0 + (bow - FORECASTLE.z0) * t;
    const half = hull.deckHalfBreadthAt(z);
    const y = hull.deckYAt(z) - 0.05;
    const rail = FORECASTLE.railY(z);
    const at = (height: number) => half * (1 + 0.09 * Math.max(0, (height - y) / (rail - y)));
    return { z, y, half, rail, railHalf: at(rail), deckHalf: at(FORECASTLE.deckY) };
  });
  const strip = (material: MeshStandardMaterial, a: Point[], b: Point[]) => {
    buildStrip(parent, material, a, b).name = 'forecastle';
  };
  // Đi một vòng: mạn trái từ sau ra mũi, rồi mạn phải về sau, nên sống mũi tự khép kín.
  const around = (point: (s: (typeof sections)[number], side: number) => Point): Point[] => [
    ...sections.map((s) => point(s, -1)),
    ...[...sections].reverse().map((s) => point(s, 1)),
  ];
  strip(paint, around((s, side) => [side * s.half, s.y, s.z]), around((s, side) => [side * s.railHalf, s.rail, s.z]));
  strip(trim, around((s, side) => [side * (s.railHalf + 0.05), s.rail + 0.02, s.z + 0.03]),
    around((s, side) => [side * Math.max(0, s.railHalf - 0.3), s.rail + 0.02, s.z - 0.25]));
  const row = (side: number): Point[] => sections.map((s) => [side * s.deckHalf, FORECASTLE.deckY, s.z]);
  strip(deck, row(1), row(-1));
  const [aft] = sections;
  strip(trim, [[-aft.half, aft.y, aft.z], [aft.half, aft.y, aft.z]],
    [[-aft.deckHalf, FORECASTLE.deckY, aft.z], [aft.deckHalf, FORECASTLE.deckY, aft.z]]);
}

/** Neo không ngáng xếp sát lỗ neo ở hai mạn mũi, đặt theo pháp tuyến của mặt vỏ. */
function buildAnchors(parent: Group, hull: SmoothHull): void {
  const iron = mat('#14191e', 0.6, 0.45);
  const plate = mat('#dfe5e9', 0.6, 0.2);
  const z = 64.6;
  const y = hull.params.keelY + FEEDER_DEPTH - 1.5;
  const half = (py: number, pz: number) => hull.sectionAt(pz, py).halfBreadth;
  const slopeY = (half(y + 0.6, z) - half(y - 1.8, z)) / 2.4;
  const slopeZ = (half(y, z + 0.6) - half(y, z - 0.6)) / 1.2;
  for (const side of [-1, 1]) {
    const normal = new Vector3(side, -slopeY, -slopeZ).normalize();
    const up = new Vector3(0, 1, 0).addScaledVector(normal, -normal.y).normalize();
    const anchor = new Group();
    anchor.name = 'anchor';
    anchor.position.set(side * half(y, z), y, z);
    anchor.quaternion.copy(new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(new Vector3().crossVectors(up, normal), up, normal)));
    parent.add(anchor);
    const add = (geometry: BufferGeometry, material: MeshStandardMaterial, px: number, py: number, pz: number) => {
      const mesh = new Mesh(geometry, material);
      mesh.position.set(px, py, pz);
      mesh.castShadow = true;
      anchor.add(mesh);
      return mesh;
    };
    // Lỗ neo: vành thép và miệng ống tối.
    add(new TorusGeometry(0.72, 0.17, 10, 28), plate, 0, 0, 0.08);
    add(new CylinderGeometry(0.62, 0.62, 0.3, 24), iron, 0, 0, 0).rotation.x = Math.PI / 2;
    // Thân, đế và hai lưỡi neo.
    box(anchor, iron, 0.32, 2.1, 0.3, 0, -1.0, 0.3);
    box(anchor, iron, 2.1, 0.5, 0.55, 0, -2.05, 0.32);
    for (const arm of [-1, 1]) {
      const fluke = add(new CylinderGeometry(0.06, 0.34, 1.55, 4), iron, arm * 0.86, -1.2, 0.36);
      fluke.rotation.z = -arm * 0.12;
    }
  }
}

function buildBowAndSternFittings(parent: Group, hull: SmoothHull): void {
  const steel = mat('#39434d', 0.65, 0.3);
  const dark = mat('#23282e', 0.7, 0.3);

  for (const side of [-1, 1]) {
    box(parent, steel, 2.6, 1.3, 2.4, side * 3.6, FORECASTLE.deckY + 0.65, 65.6);
    bollardPair(parent, dark, side * 7.4, FORECASTLE.deckY, 64.2);
    bollardPair(parent, dark, side * 10.4, hull.deckYAt(-68), -68);
  }
  box(parent, steel, 2.4, 1.0, 2.6, 0, FORECASTLE.deckY + 0.5, 65.6);

  const foremast = new Mesh(new CylinderGeometry(0.16, 0.24, 8, 8), steel);
  foremast.position.set(0, FORECASTLE.deckY + 4, 69);
  foremast.castShadow = true;
  parent.add(foremast);
  box(parent, steel, 4.4, 0.25, 0.4, 0, FORECASTLE.deckY + 6.8, 69);

  const bronze = new MeshStandardMaterial({
    color: '#a87f42',
    roughness: 0.45,
    metalness: 0.75,
    emissive: new Color('#2a1c05'),
    emissiveIntensity: 0.7,
  });
  const stern = hull.bounds.min.z;
  const axisY = hull.params.keelY + PROPELLER_AXIS;
  const prop = new Group();
  prop.name = 'propeller';
  prop.position.set(0, axisY, stern + 2.95);
  parent.add(prop);

  // Trục nằm ngang, ống bao ăn vào vỏ ở đầu phía mũi.
  const shaft = new Mesh(new CylinderGeometry(0.32, 0.32, 5.4, 24), bronze);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, axisY, prop.position.z + 2.7);
  shaft.castShadow = true;
  parent.add(shaft);
  const boss = new Mesh(new CylinderGeometry(1.05, 0.46, 5.6, 32), steel);
  boss.rotation.x = Math.PI / 2;
  boss.position.set(0, axisY, prop.position.z + 4);
  parent.add(boss);

  const hub = new Mesh(new CylinderGeometry(0.54, 0.38, 1.16, 32), bronze);
  hub.rotation.x = Math.PI / 2;
  prop.add(hub);
  const profile = new Shape();
  profile.moveTo(-0.19, 0.24);
  profile.bezierCurveTo(-0.42, 1.1, -0.95, 2.18, -0.3, 2.53);
  profile.bezierCurveTo(0.35, 2.84, 1.22, 2.13, 0.83, 1.51);
  profile.bezierCurveTo(0.51, 1.01, 0.26, 0.7, 0.19, 0.24);
  profile.closePath();
  const bladeGeometry = new ExtrudeGeometry(profile, {
    depth: 0.08, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3,
  });
  bladeGeometry.translate(0, 0, -0.04);
  bladeGeometry.rotateY(0.48);
  for (let i = 0; i < 5; i++) {
    const blade = new Mesh(bladeGeometry, bronze);
    blade.rotation.z = i * 2 * Math.PI / 5;
    blade.castShadow = true;
    prop.add(blade);
  }

  const rudderZ = stern + 1.1;
  const stock = new Mesh(new CylinderGeometry(0.23, 0.23, 2.6, 20), dark);
  stock.position.set(0, axisY + 4, rudderZ);
  parent.add(stock);
  const rudder = new Mesh(new CylinderGeometry(1, 0.82, 5.85, 32), mat('#813629', 0.65, 0.22));
  rudder.name = 'rudder';
  rudder.scale.set(0.22, 1, 0.98);
  rudder.position.set(0, axisY + 0.24, rudderZ);
  rudder.castShadow = true;
  parent.add(rudder);
}

/** Chân mũi của mũi thẳng: đoạn lượn từ ki phẳng lên sống mũi thẳng đứng (m). */
export const FOREFOOT = { length: 6, height: 5.5 };

/**
 * Vỏ để vẽ: mũi thẳng đứng không quả lê, như các tàu feeder cùng cỡ chạy khoảng 15–17 hải lý/giờ.
 * Tính toán thủy tĩnh vẫn dùng buildFeederHull() để khớp số liệu và kịch bản đã hiệu chỉnh.
 */
export function buildDisplayHull(): SmoothHull {
  // Loe mũi chỉ bắt đầu phía trên mớn thiết kế; phần ngâm nước giữ nguyên.
  return buildFeederHull({ stemRake: 0, flareBow: 0.32, flareFrom: 0.64, forefoot: FOREFOOT });
}

export function buildFeederHull(bow: Partial<Parameters<typeof buildSmoothHull>[0]> = {}): SmoothHull {
  return buildSmoothHull({
    loa: FEEDER_LOA,
    beam: FEEDER_BEAM,
    keelY: 0,
    centerX: 0,
    centerZ: 0,
    depthDeck: FEEDER_DEPTH,
    designDraft: FEEDER_DESIGN_DRAFT,
    sheerStern: 0.9,
    sheerBow: 1.8,
    keelRiseStern: 7.6,
    keelRiseBow: 4.2,
    stemRake: 3.4,
    flareBow: 0.06,
    deckOpenings: HOLD_CENTERS.map((holdZ) => ({
      z0: holdZ - 13.2, z1: holdZ + 13.2, halfWidth: holdZ === forwardHoldZ ? FORWARD_HATCH_HALF : 'fit' as const,
      insetAt: holdZ === forwardHoldZ ? bowInsetAt : undefined,
    })),
    ...bow,
  });
}

/** Thân tàu sơn ba dải: đáy, vệt mớn nước và mạn. */
function buildHullMesh(hull: SmoothHull, paint: typeof HULL_PAINT): Mesh {
  const hullMaterial = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.18,
    side: DoubleSide,
  });
  // Các màu trên mạn được chọn theo cao độ từng pixel, tránh nội suy màu
  // giữa các đỉnh khiến đường sơn bị răng cưa hoặc loang ở vùng mũi.
  hullMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.hullAntifouling = { value: new Color(paint.bottom) };
    shader.uniforms.hullBoottop = { value: new Color(paint.boottop) };
    shader.uniforms.hullTopside = { value: new Color(paint.topside) };
    shader.uniforms.hullPaintLow = { value: hull.params.keelY + hull.params.designDraft - 0.3 };
    shader.uniforms.hullPaintHigh = { value: hull.params.keelY + hull.params.designDraft + 0.35 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float part;\nvarying float vHullPart;\nvarying float vHullHeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHullPart = part;\nvHullHeight = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHullPart;\nvarying float vHullHeight;\nuniform vec3 hullAntifouling;\nuniform vec3 hullBoottop;\nuniform vec3 hullTopside;\nuniform float hullPaintLow;\nuniform float hullPaintHigh;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vHullPart < 1.5) {
          diffuseColor.rgb = vHullHeight < hullPaintLow ? hullAntifouling
            : (vHullHeight < hullPaintHigh ? hullBoottop : hullTopside);
        }`);
  };
  const hullMesh = new Mesh(
    hull.geometry,
    hullMaterial,
  );
  hullMesh.name = 'smooth-hull';
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  return hullMesh;
}

/**
 * Lớp chắn vô hình ngang miệng hầm. Nó chỉ ghi độ sâu, vẽ sau mọi vật đặc và trước mặt nước,
 * nên nhìn từ trên vào hầm đang mở vẫn thấy lòng hầm và hàng mà không thấy nước biển cắt qua thân tàu.
 */
function buildWaterMask(hull: SmoothHull): Mesh {
  const vertices: number[] = [];
  const indices: number[] = [];
  hull.openings.forEach(({ z0, z1, halfAt }, index) => {
    const y = hull.deckYAt(HOLD_CENTERS[index]) + 1.08;
    [z0, (z0 + z1) / 2, z1].forEach((z, i) => {
      const base = vertices.length / 3;
      vertices.push(-halfAt(z), y, z, halfAt(z), y, z);
      if (i) indices.push(base - 2, base, base - 1, base - 1, base, base + 1);
    });
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  const mask = new Mesh(geometry, new MeshBasicMaterial({ colorWrite: false }));
  mask.name = 'water-mask';
  mask.renderOrder = 10;
  return mask;
}

/** Tàu container khác đang neo chờ cầu, chở đầy hàng trên boong. Chỉ để làm cảnh nền. */
export function buildWaitingShip(): { group: Group; draft: number } {
  const hull = buildDisplayHull();
  const group = new Group();
  group.name = 'waiting-ship';
  const paint = { bottom: '#8f3a2e', boottop: '#dfe4e6', topside: '#2f6b4f' };
  group.add(buildHullMesh(hull, paint));
  buildHolds(group, hull);
  buildSuperstructure(group, hull);
  buildForecastle(group, hull, paint.topside);
  buildAnchors(group, hull);
  buildBowAndSternFittings(group, hull);
  // Nắp hầm tàu này luôn đóng nên gộp chung với thân.
  group.traverse((object) => { object.userData.moving = false; });
  mergeStatic(group);

  const cargo: CargoContainer[] = [];
  BAY_TIER_CAPS.forEach((cap, bay) => {
    const [first, last] = rowsForBay(bay, 'deck');
    for (let row = first; row <= last; row += 1) {
      // Chiều cao chồng hơi khác nhau như tàu đang khai thác thật.
      const tiers = cap - ((bay * 7 + row * 5) % 4 === 0 ? 1 : 0);
      for (let tier = 0; tier < tiers; tier += 1) {
        cargo.push({ id: cargo.length * 3 + row, bay, row, tier, zone: 'deck', port: 'other', weight: 10, shade: 0, feet: 40 });
      }
    }
  });
  const stacks = buildContainerMesh(cargo, hull);
  const boxes = stacks.getObjectByName('deck-containers') as InstancedMesh;
  const colors = ['#a8372d', '#2f6da3', '#c97e2c', '#3e7d4f', '#7a8794', '#1f4e79', '#8c2f39', '#d8dde0'];
  cargo.forEach((_, i) => boxes.setColorAt(i, new Color(colors[(i * 5 + Math.floor(i / 7)) % colors.length])));
  group.add(stacks);
  return { group, draft: 8 };
}

export function buildContainerShip(): ContainerShipAssets {
  const hull = buildDisplayHull();
  const group = new Group();
  group.add(buildHullMesh(hull, HULL_PAINT));

  const panels = buildHolds(group, hull);
  buildSuperstructure(group, hull);
  buildForecastle(group, hull);
  buildAnchors(group, hull);
  buildBowAndSternFittings(group, hull);
  buildDraftMarks(group, hull);
  buildLoadLines(group, hull);
  group.add(buildWaterMask(hull));

  mergeStatic(group);

  // Hàng chia cụm theo bay và vùng: cụm ngoài khung nhìn không phải vẽ, cẩu hạ một container chỉ dựng lại cụm đó.
  interface CargoCluster { items: CargoContainer[]; colorBy?: 'port' | 'weight'; mesh: Group; bay: number; zone: CargoContainer['zone'] }
  const clusters = new Map<string, CargoCluster>();
  let hatches: boolean[] = [];
  // Hai bay liền nhau chung một hầm. Hàng trong hầm chỉ khuất hẳn khi cả hai nắp đều đóng.
  const showCluster = ({ mesh, bay, zone }: CargoCluster): void => {
    const pair = bay - (bay % 2);
    mesh.visible = zone === 'deck' || !(hatches[pair] && hatches[pair + 1]);
  };
  const removeCluster = ({ mesh }: CargoCluster): void => {
    group.remove(mesh);
    mesh.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      (object.material as MeshStandardMaterial).dispose();
      if (object instanceof InstancedMesh) object.dispose();
    });
  };
  let lifted: ReadonlySet<number> = new Set();
  let aboard: Parameters<ContainerShipAssets['setContainers']> = [[]];
  const assets: ContainerShipAssets = {
    group,
    hullGeometry: buildFeederHull().geometry,
    containerCount: 0,
    deckYAt: hull.deckYAt,
    setContainers(containers, colorBy) {
      aboard = [containers, colorBy];
      const next = new Map<string, CargoContainer[]>();
      for (const container of containers) {
        if (lifted.has(container.id)) continue;
        const key = `${container.bay}|${container.zone}`;
        const items = next.get(key);
        if (items) items.push(container);
        else next.set(key, [container]);
      }
      for (const [key, cluster] of clusters) {
        if (next.has(key)) continue;
        removeCluster(cluster);
        clusters.delete(key);
      }
      for (const [key, items] of next) {
        const old = clusters.get(key);
        // Store không sửa container tại chỗ, nên so sánh tham chiếu là đủ.
        if (old && old.colorBy === colorBy && old.items.length === items.length && items.every((item, i) => item === old.items[i])) continue;
        if (old) removeCluster(old);
        const cluster: CargoCluster = { items, colorBy, mesh: buildContainerMesh(items, hull, colorBy), bay: items[0].bay, zone: items[0].zone };
        clusters.set(key, cluster);
        showCluster(cluster);
        group.add(cluster.mesh);
      }
      assets.containerCount = containers.length;
    },
    setLifted(ids) {
      if (ids.size === lifted.size && [...ids].every((id) => lifted.has(id))) return;
      lifted = ids;
      assets.setContainers(...aboard);
    },
    setHatches(closed) {
      hatches = closed;
      for (const [bay, panel] of panels.entries()) panel.visible = closed[bay];
      clusters.forEach(showCluster);
    },
  };

  return assets;
}
