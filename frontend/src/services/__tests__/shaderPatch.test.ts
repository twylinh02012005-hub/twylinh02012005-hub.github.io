import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderChunk, ShaderLib, type Object3D, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import programSource from 'three/src/renderers/webgl/WebGLProgram.js?raw';
import { describe, expect, it, vi } from 'vitest';
import { detailContainer } from '../containerFinish';
import { buildContainerShip } from '../containerShip';
import { buildLand } from '../harborLand';
import { buildPortScene } from '../port';

type Surface = MeshStandardMaterial | MeshBasicMaterial;

/** Node không có canvas: lúc dựng cảnh trả về ngữ cảnh rỗng, lúc vẽ tên hãng lên container thì trả về ngữ cảnh giả. */
let context: object | null = null;
globalThis.document = { createElement: () => ({ getContext: () => context }) } as unknown as Document;

function materialOf(root: Object3D, match: (material: Surface, mesh: Mesh) => boolean): Surface {
  let found: Surface | undefined;
  root.traverse((object) => {
    const { material } = object as Mesh;
    if (material && !Array.isArray(material) && match(material as Surface, object as Mesh)) found ??= material as Surface;
  });
  if (!found) throw new Error('không thấy vật liệu cần kiểm');
  return found;
}

function land() {
  const group = new Group();
  buildLand(group);
  return group;
}

/** Vá shader gốc của three.js và ghi lại những chuỗi cần thay mà không tìm thấy. */
function patch(material: Surface) {
  const { vertexShader, fragmentShader } = material instanceof MeshStandardMaterial ? ShaderLib.standard : ShaderLib.basic;
  const shader = { vertexShader, fragmentShader, uniforms: {} } as WebGLProgramParametersWithUniforms;
  const missing: string[] = [];
  const replace = String.prototype.replace;
  const spy = vi.spyOn(String.prototype, 'replace').mockImplementation(function (this: string, ...args: unknown[]) {
    if (typeof args[0] === 'string' && !this.includes(args[0])) missing.push(args[0]);
    return Reflect.apply(replace, this, args) as string;
  });
  context = new Proxy({}, { get: () => () => undefined, set: () => true });
  try {
    material.onBeforeCompile(shader, null as unknown as WebGLRenderer);
  } finally {
    spy.mockRestore();
    context = null;
  }
  return { shader, missing, original: { vertexShader, fragmentShader } };
}

const expand = (source: string): string =>
  source.replace(/#include <(\w+)>/g, (_, name: keyof typeof ShaderChunk) => expand(ShaderChunk[name]));
/** Phần shader chạy trước chỗ chèn, đã bung hết các #include. */
const before = (source: string, chunk: string) => expand(source.slice(0, source.indexOf(`#include <${chunk}>`)));

const PATCHES: { name: string; material: () => Surface; absent?: string[]; radiance?: boolean }[] = [
  { name: 'vỏ container', material: () => detailContainer(new MeshStandardMaterial()) },
  // Bóng mờ xem trước ô không chiếu sáng nên không có bước pháp tuyến.
  { name: 'container xem trước', material: () => detailContainer(new MeshBasicMaterial()), absent: ['#include <normal_fragment_maps>'] },
  { name: 'sơn thân tàu', material: () => materialOf(buildContainerShip().group, (_, mesh) => mesh.name === 'smooth-hull') },
  { name: 'tường cửa sổ', material: () => materialOf(land(), (material) => material.customProgramCacheKey() === 'window-walls') },
  { name: 'mặt nước', material: () => buildPortScene().water.material as Surface, radiance: true },
];

describe('đoạn vá shader còn khớp với three.js', () => {
  it.each(PATCHES)('$name', ({ material, absent = [], radiance }) => {
    const target = material();
    const { shader, missing, original } = patch(target);
    expect(missing).toEqual(absent);
    expect(shader.vertexShader).not.toBe(original.vertexShader);
    expect(shader.fragmentShader).not.toBe(original.fragmentShader);

    // Biến GLSL mà đoạn vá dùng phải được khai báo trước chỗ chèn.
    expect(before(original.fragmentShader, 'color_fragment')).toMatch(/\bvec4 diffuseColor\b/);
    if (target instanceof MeshStandardMaterial) {
      expect(before(original.fragmentShader, 'normal_fragment_maps')).toMatch(/\bvec3 normal\b/);
    }
    if (radiance) {
      expect(before(original.fragmentShader, 'lights_fragment_end')).toMatch(/\bvec3 radiance\b/);
      expect(ShaderChunk.lights_fragment_end).toMatch(/RE_IndirectSpecular\( radiance\b/);
    }
  });

  it('three.js vẫn cấp sẵn các biến đỉnh mà đoạn vá dùng', () => {
    for (const declaration of ['attribute vec3 position;', 'attribute vec3 normal;', 'attribute mat4 instanceMatrix;', 'uniform mat4 modelViewMatrix;', '#ifdef USE_INSTANCING']) {
      expect(programSource).toContain(declaration);
    }
  });
});
