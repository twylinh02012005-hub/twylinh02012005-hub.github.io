import { BoxGeometry, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, type Object3D } from 'three';

/** Các mảnh dựng hình dùng chung cho cảng, tàu lai và vùng đất quanh cảng. */

export type Point = [x: number, y: number, z: number];

export const mat = (color: string, roughness = 0.85, metalness = 0.08): MeshStandardMaterial =>
  new MeshStandardMaterial({ color, roughness, metalness });

/** Vật liệu đổ bóng riêng cho lưới instanced. Dùng chung với lưới thường thì three.js phải đổi shader qua lại mỗi lần vẽ bóng. */
export const INSTANCED_DEPTH = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });

export function box(
  parent: Object3D,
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

/** Dải mặt hai phía nối hai đường có cùng số điểm. */
export function strip(parent: Object3D, material: MeshStandardMaterial, a: Point[], b: Point[]): Mesh {
  const n = a.length;
  const indices: number[] = [];
  for (let i = 0; i + 1 < n; i += 1) indices.push(i, i + 1, n + i, i + 1, n + i + 1, n + i);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([...a, ...b].flat(), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  material.side = DoubleSide;
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
