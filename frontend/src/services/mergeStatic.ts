import {
  BufferGeometry,
  Float32BufferAttribute,
  Material,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type InstancedMesh,
  type Object3D,
} from 'three';

/** Đánh dấu nhánh tự chuyển động hoặc bật/tắt riêng, để không bị gộp chung vào nền tĩnh. */
export function markMoving<T extends Object3D>(object: T): T {
  object.userData.moving = true;
  return object;
}

type StaticMesh = Mesh<BufferGeometry, MeshStandardMaterial>;

function mergeable(object: Object3D): object is StaticMesh {
  const mesh = object as StaticMesh;
  if (!mesh.isMesh || (object as InstancedMesh).isInstancedMesh || mesh.userData.moving || mesh.children.length) return false;
  const material = mesh.material;
  return material.type === 'MeshStandardMaterial' && !material.transparent && !material.map && !material.vertexColors
    // Vật liệu có shader riêng (vỏ tàu, container) phải giữ nguyên.
    && material.onBeforeCompile === Material.prototype.onBeforeCompile;
}

const glows = (material: MeshStandardMaterial): boolean => material.emissive.getHex() !== 0;

/** Các lưới cùng khóa vẽ được trong một lệnh. Màu nằm trong đỉnh nên không cần cùng màu. */
function keyOf(mesh: StaticMesh): string {
  const m = mesh.material;
  // Đèn đổi độ sáng theo chủ đề qua chính vật liệu gốc.
  const surface = glows(m) ? m.uuid : [m.roughness, m.metalness, m.side, m.flatShading].join();
  return [surface, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder].join('|');
}

/**
 * Gộp lưới tĩnh dưới `root` để mỗi khung hình ít lệnh vẽ hơn; hình ảnh không đổi.
 * Nhánh đánh dấu `markMoving` được gộp riêng trong hệ tọa độ của nó nên vẫn di chuyển được.
 * `cell` (m) chia nền tĩnh theo ô vuông, để three.js bỏ qua những ô nằm ngoài khung nhìn.
 */
export function mergeStatic(root: Object3D, cell = Infinity): void {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const groups = new Map<string, StaticMesh[]>();
  const branches: Object3D[] = [];
  const center = new Vector3();

  const visit = (object: Object3D): void => {
    for (const child of object.children) {
      if (child.userData.moving) {
        branches.push(child);
      } else if (mergeable(child)) {
        let key = keyOf(child);
        if (cell !== Infinity) {
          if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
          child.geometry.boundingBox!.getCenter(center).applyMatrix4(child.matrixWorld).applyMatrix4(toRoot);
          key += `|${Math.floor(center.x / cell)}|${Math.floor(center.z / cell)}`;
        }
        const list = groups.get(key);
        if (list) list.push(child);
        else groups.set(key, [child]);
      } else {
        visit(child);
      }
    }
  };
  visit(root);

  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const merged = mergeMeshes(meshes, toRoot);
    for (const mesh of meshes) {
      // Bỏ cả nhóm rỗng còn lại, để mỗi khung hình không phải duyệt qua.
      let parent = mesh.parent;
      mesh.removeFromParent();
      while (parent && parent !== root && !parent.children.length && !parent.userData.moving) {
        const next: Object3D | null = parent.parent;
        parent.removeFromParent();
        parent = next;
      }
    }
    for (const geometry of new Set(meshes.map((mesh) => mesh.geometry))) geometry.dispose();
    root.add(merged);
  }
  for (const branch of branches) mergeStatic(branch);
}

function mergeMeshes(meshes: StaticMesh[], toRoot: Matrix4): Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const matrix = new Matrix4();
  const normalMatrix = new Matrix3();
  const v = new Vector3();
  const source = meshes[0].material;
  const keepMaterial = glows(source);

  for (const mesh of meshes) {
    const { geometry, material } = mesh;
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const offset = positions.length / 3;
    matrix.multiplyMatrices(toRoot, mesh.matrixWorld);
    normalMatrix.getNormalMatrix(matrix);
    for (let i = 0; i < position.count; i += 1) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      normals.push(v.x, v.y, v.z);
      if (!keepMaterial) colors.push(material.color.r, material.color.g, material.color.b);
    }
    const count = geometry.index?.count ?? position.count;
    for (let i = 0; i < count; i += 1) indices.push(offset + (geometry.index ? geometry.index.getX(i) : i));
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  if (!keepMaterial) geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const merged = new Mesh(geometry, keepMaterial ? source : new MeshStandardMaterial({
    vertexColors: true,
    roughness: source.roughness,
    metalness: source.metalness,
    side: source.side,
    flatShading: source.flatShading,
  }));
  merged.name = 'merged-static';
  merged.castShadow = meshes[0].castShadow;
  merged.receiveShadow = meshes[0].receiveShadow;
  merged.renderOrder = meshes[0].renderOrder;
  merged.matrixAutoUpdate = false;
  return merged;
}
