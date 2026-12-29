import { Box3, BoxGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial, PerspectiveCamera, Raycaster, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { BAY_CENTERS, buildContainerShip } from '../containerShip';
import { markMoving, mergeStatic } from '../mergeStatic';
import { buildPortScene, CRANE_HOME } from '../port';
import { buildScenario } from '../scenarios';

const meshes = (root: Object3D) => {
  const list: Mesh[] = [];
  root.traverse((object) => { if ((object as Mesh).isMesh) list.push(object as Mesh); });
  return list;
};
const triangles = (root: Object3D) => meshes(root).reduce((sum, mesh) => {
  const { index, attributes } = mesh.geometry;
  return sum + (index?.count ?? attributes.position.count) / 3 * ((mesh as InstancedMesh).isInstancedMesh ? (mesh as InstancedMesh).count : 1);
}, 0);

describe('gộp lưới tĩnh', () => {
  const block = (color: string, x: number) => {
    const mesh = new Mesh(new BoxGeometry(1, 2, 3), new MeshStandardMaterial({ color }));
    mesh.position.x = x;
    return mesh;
  };

  it('còn một lưới, giữ nguyên hình và màu', () => {
    const root = new Group();
    const nested = new Group();
    nested.rotation.y = 0.4;
    nested.add(block('#ff0000', 4), block('#0000ff', 9));
    root.add(block('#00ff00', 0), nested);
    const before = new Box3().setFromObject(root, true);
    mergeStatic(root);
    const after = new Box3().setFromObject(root, true);
    expect(meshes(root)).toHaveLength(1);
    expect(triangles(root)).toBe(36);
    expect(after.min.distanceTo(before.min)).toBeLessThan(1e-5);
    expect(after.max.distanceTo(before.max)).toBeLessThan(1e-5);
    const color = meshes(root)[0].geometry.getAttribute('color');
    expect(new Set(Array.from({ length: color.count }, (_, i) => [color.getX(i), color.getY(i), color.getZ(i)].join())).size).toBe(3);
  });

  it('nhánh chuyển động gộp riêng và vẫn di chuyển được', () => {
    const root = new Group();
    const crane = markMoving(new Group());
    crane.add(block('#ff0000', 0), block('#ff0000', 2));
    root.add(block('#00ff00', 0), block('#00ff00', 5), crane);
    mergeStatic(root);
    expect(meshes(root)).toHaveLength(2);
    crane.position.z = 50;
    expect(new Box3().setFromObject(crane, true).getCenter(new Vector3()).z).toBeCloseTo(50);
  });

  it('chia ô để phần ngoài khung nhìn được bỏ qua', () => {
    const root = new Group();
    for (const x of [1, 5, 101, 105]) root.add(block('#ff0000', x));
    mergeStatic(root, 50);
    expect(meshes(root)).toHaveLength(2);
  });
});

describe('cảng dựng theo hướng nhìn', () => {
  const look = (from: [number, number, number], to: [number, number, number]) => {
    const camera = new PerspectiveCamera(42, 2, 0.5, 520);
    camera.position.set(...from);
    camera.lookAt(...to);
    return camera;
  };
  const loadAll = (port: ReturnType<typeof buildPortScene>, camera: PerspectiveCamera) => {
    let count = 0;
    while (port.loadVisible(camera)) count += 1;
    return count;
  };

  it('nhìn sát tàu ra phía biển: chưa dựng bãi container', () => {
    const port = buildPortScene();
    loadAll(port, look([5, 25, 0], [-20, 8, 0]));
    expect(port.group.getObjectByName('yard-containers')).toBeUndefined();
    expect(loadAll(port, look([0, 40, 0], [80, 7, 0]))).toBeGreaterThan(0);
    expect(port.group.getObjectByName('yard-containers')).toBeDefined();
  });

  it('góc phối cảnh mặc định: đủ các khu, mỗi khu một lần, ít lưới', () => {
    const port = buildPortScene();
    const camera = look([-96, 52, 106], [10, 8, 0]);
    expect(loadAll(port, camera)).toBe(5);
    expect(port.loadVisible(camera)).toBe(false);
    // Tính cả đất liền, tàu chờ và 22 xe chạy vòng qua cổng.
    expect(meshes(port.group).length).toBeLessThan(320);
    port.update(3, 6);
    port.setNight(true);
  }, 20_000);

  it('cảng đang ẩn thì không dựng gì', () => {
    const port = buildPortScene();
    port.group.visible = false;
    expect(port.loadVisible(look([-96, 52, 106], [10, 8, 0]))).toBe(false);
  });
});

describe('cẩu bờ', () => {
  const step = 1 / 30;
  const box = (id: number) => ({ color: '#ffffff', short: false, id });
  /** Hai cẩu làm hàng ở hai bay cạnh nhau tới khi xong, trả về khoảng cách nhỏ nhất và số khung hình. */
  const work = (port: ReturnType<typeof buildPortScene>, cranes: Object3D[]) => {
    const progress = [0, 0];
    const targets = [new Vector3(0, 20, -12.2), new Vector3(0, 20, 1.2)];
    // Hai bay kề nhau: hai xe phải đỗ cách nhau đủ một thân xe.
    const stops = [-15, 4].map((z) => ({ now: z, next: z }));
    let gap = Infinity;
    let jump = 0;
    let frames = 0;
    for (; frames < 2000 && progress.some((p) => p < 1); frames += 1) {
      port.advanceTraffic(step);
      targets.forEach((target, i) => {
        const before = cranes[i].position.z;
        const done = progress[i] >= 1;
        const next = port.drive(i, step, done ? null : target, Math.min(1, progress[i] + step / 8), box(1), 'load', undefined, stops[i]);
        progress[i] = done ? 1 : next;
        if (progress[i] < 1) jump = Math.max(jump, Math.abs(cranes[i].position.z - before));
      });
      gap = Math.min(gap, cranes[1].position.z - cranes[0].position.z);
    }
    return { gap, frames, jump };
  };

  it('dỡ hàng: xe trống vào dưới cẩu, đứng yên nhận container rồi chở ra cổng', () => {
    const port = buildPortScene();
    const find = (name: string) => {
      const found: Object3D[] = [];
      port.group.traverse((object) => { if (object.name === name) found.push(object); });
      return found;
    };
    const trucks = find('quay-truck');
    const hanging = find('hanging-container');
    const cargo = trucks.map((truck) => truck.getObjectByName('truck-container')!);
    // Mỗi cẩu dỡ sáu container ở bay của mình; container ở độ cao 24 m trên tàu.
    const left = [6, 6];
    const progress = [0, 0];
    const targets = [new Vector3(-4, 24, -25.6), new Vector3(4, 24, 28)];
    const taken = new Set<number>();
    let seconds = 0;
    for (; seconds < 400 && left.some(Boolean); seconds += step) {
      port.advanceTraffic(step);
      targets.forEach((target, i) => {
        const before = cargo.map((item) => item.visible);
        const hook = hanging[i].getWorldPosition(new Vector3());
        progress[i] = left[i] ? port.drive(i, step, target, Math.min(1, progress[i] + step / 8), box(left[i]), 'discharge', left[i] > 1 ? box(left[i] - 1) : undefined) : port.drive(i, step, null, 0);
        if (!left[i]) return;
        if (progress[i] >= .36 && progress[i] < .4) expect(hanging[i].getWorldPosition(new Vector3()).y).toBeGreaterThan(23.9);
        const filled = cargo.flatMap((item, k) => (item.visible && !before[k] ? [k] : []));
        expect(filled).toHaveLength(progress[i] >= 1 ? 1 : 0);
        if (progress[i] < 1) return;
        // Container không nhảy chỗ khi chuyển từ móc cẩu sang rơ moóc.
        expect(hook.distanceTo(cargo[filled[0]].getWorldPosition(new Vector3()))).toBeLessThan(.3);
        taken.add(filled[0]);
        progress[i] = 0;
        left[i] -= 1;
      });
    }
    expect(left).toEqual([0, 0]);
    expect(taken.size).toBe(12);
    // Mười hai container, hai cẩu: không phải chờ xe quá lâu.
    expect(seconds).toBeLessThan(100);
    for (let i = 0; i < 100; i += 1) port.advanceTraffic(.1);
    for (const k of taken) expect(trucks[k].position.z > 60 || trucks[k].position.x > 30).toBe(true);
  });

  it('xếp hàng: xe chở container dừng dưới cẩu, cẩu gắp lên rồi xe chạy ra trống', () => {
    const port = buildPortScene();
    const cargo: Object3D[] = [];
    const hanging: Object3D[] = [];
    port.group.traverse((object) => {
      if (object.name === 'truck-container') cargo.push(object);
      if (object.name === 'hanging-container') hanging.push(object);
    });
    const left = [6, 6];
    const progress = [0, 0];
    const targets = [new Vector3(-4, 24, -25.6), new Vector3(4, 24, 28)];
    let picked = 0;
    let seconds = 0;
    for (; seconds < 400 && left.some(Boolean); seconds += step) {
      port.advanceTraffic(step);
      targets.forEach((target, i) => {
        const before = cargo.map((item) => item.visible);
        const places = cargo.map((item) => item.getWorldPosition(new Vector3()));
        progress[i] = left[i] ? port.drive(i, step, target, Math.min(1, progress[i] + step / 8), box(left[i]), 'load', left[i] > 1 ? box(left[i] - 1) : undefined) : port.drive(i, step, null, 0);
        // Xe chỉ hết hàng đúng lúc container đã treo dưới móc cẩu, ngay tại chỗ xe đứng.
        const emptied = cargo.flatMap((item, k) => (!item.visible && before[k] ? [k] : []));
        for (const k of emptied) {
          expect(hanging[i].visible).toBe(true);
          expect(hanging[i].getWorldPosition(new Vector3()).distanceTo(places[k])).toBeLessThan(.3);
        }
        picked += emptied.length;
        if (left[i] && progress[i] >= 1) { progress[i] = 0; left[i] -= 1; }
      });
    }
    expect([left, picked]).toEqual([[0, 0], 12]);
    expect(seconds).toBeLessThan(100);
  });

  it('lúc đầu đứng xa nhau, làm hàng xong tự về chỗ cũ', () => {
    const port = buildPortScene();
    const cranes: Object3D[] = [];
    port.group.traverse((object) => { if (object.name === 'sts-crane') cranes.push(object); });
    expect(cranes.map((crane) => crane.position.z)).toEqual(CRANE_HOME);
    const { gap, frames, jump } = work(port, cranes);
    expect(frames).toBeLessThan(600);
    expect(gap).toBeGreaterThanOrEqual(10 - 1e-6);
    // Không nhảy vọt: dưới 45 m/s ở nhịp 30 khung hình mỗi giây.
    expect(jump).toBeLessThan(1.5);
    let still = 0;
    for (let i = 0; i < 600 && still < 60; i += 1) {
      const moving = [0, 1].map((index) => port.drive(index, step, null, 0));
      still = moving.some(Boolean) ? 0 : still + 1;
    }
    expect(cranes[0].position.z).toBeCloseTo(CRANE_HOME[0], 2);
    expect(cranes[1].position.z).toBeCloseTo(CRANE_HOME[1], 2);
  });
});

describe('xe trên cầu tàu', () => {
  it('chạy một vòng liền mạch: vào qua cổng, xuống dưới cẩu, ra lại cổng và chỉ khuất trong kho', () => {
    const port = buildPortScene();
    const trucks: Object3D[] = [];
    port.group.traverse((object) => { if (object.name === 'quay-truck') trucks.push(object); });
    const [truck] = trucks;
    let underCrane = 0;
    let through = 0;
    let wraps = 0;
    for (let i = 0; i < 1500; i += 1) {
      const before = trucks.map((item) => item.position.clone());
      port.advanceTraffic(0.1);
      trucks.forEach((item, k) => {
        if (item.position.distanceTo(before[k]) < 1.2) return;
        // Chỉ được nhảy về đầu vòng khi đang ở trong kho ngoài cổng.
        wraps += 1;
        expect(before[k].x).toBeGreaterThan(236);
        expect(item.position.x).toBeGreaterThan(236);
      });
      if (Math.abs(truck.position.x - 25) < 0.01 && Math.abs(truck.position.z) < 80) underCrane += 1;
      if (Math.abs(truck.position.z - 128) < 1) through += 1;
    }
    expect(wraps).toBeGreaterThan(10);
    expect(underCrane).toBeGreaterThan(100);
    expect(through).toBeGreaterThan(2);
    const others = trucks.map((a) => Math.min(...trucks.filter((b) => b !== a).map((b) => a.position.distanceTo(b.position))));
    expect(Math.min(...others)).toBeGreaterThan(4);
  });

  it('mọi khúc cua trên tuyến: xe đánh lái từ từ, không gãy hướng', () => {
    const port = buildPortScene();
    const trucks: Object3D[] = [];
    port.group.traverse((object) => { if (object.name === 'quay-truck') trucks.push(object); });
    // Vòng quay đầu phía nam, đoạn chuyển làn ra cổng, và hai góc rẽ nối cổng với đường bộ.
    const areas = [
      { name: 'quay đầu', in: (_: number, z: number) => z < -60, radius: 0, seen: 0 },
      { name: 'chuyển làn', in: (x: number, z: number) => x < 44 && z > 50 && z < 125, radius: 0, seen: 0 },
      { name: 'rẽ đường bộ', in: (x: number, z: number) => x < 100 && z > 135, radius: 0, seen: 0 },
    ];
    const sharpest = areas.map(() => 0);
    let before = trucks.map((truck) => ({ yaw: truck.rotation.y, at: truck.position.clone() }));
    for (let i = 0; i < 1200; i += 1) {
      port.advanceTraffic(0.1);
      trucks.forEach((truck, k) => {
        const moved = before[k].at.distanceTo(truck.position);
        const area = areas.findIndex((item) => item.in(truck.position.x, truck.position.z));
        if (area < 0 || moved < 0.2 || moved > 2) return;
        const turn = truck.rotation.y - before[k].yaw;
        sharpest[area] = Math.max(sharpest[area], Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) / moved);
        areas[area].seen += 1;
      });
      before = trucks.map((truck) => ({ yaw: truck.rotation.y, at: truck.position.clone() }));
    }
    areas.forEach((area, i) => { area.radius = 1 / sharpest[i]; });
    for (const area of areas) expect(area.seen).toBeGreaterThan(200);
    expect(areas[0].radius).toBeGreaterThan(12);
    expect(areas[1].radius).toBeGreaterThan(20);
    expect(areas[2].radius).toBeGreaterThan(12);
  });
});

describe('container trên tàu', () => {
  // Thước mớn vẽ chữ bằng canvas; Node không có nên trả về ngữ cảnh rỗng, tàu bỏ qua phần chữ.
  globalThis.document ??= { createElement: () => ({ getContext: () => null }) } as unknown as Document;
  const assets = buildContainerShip();
  const { containers } = buildScenario('good');
  const clusters = () => assets.group.children.filter((child) => child.getObjectByName('deck-containers'));

  it('lớp chắn nước phủ kín bốn miệng hầm, chỉ ghi độ sâu và hướng lên trên', () => {
    const mask = assets.group.getObjectByName('water-mask') as Mesh;
    const material = mask.material as MeshStandardMaterial;
    expect([material.colorWrite, material.depthWrite, material.transparent, mask.castShadow]).toEqual([false, true, false, false]);
    mask.updateMatrixWorld(true);
    for (const z of BAY_CENTERS) {
      const hit = (y: number, dir: number) => new Raycaster(new Vector3(0, y, z), new Vector3(0, dir, 0)).intersectObject(mask).length;
      expect(hit(40, -1)).toBe(1);
      expect(hit(3, 1)).toBe(0);
    }
  });

  it('đổi một container chỉ dựng lại đúng cụm bay của nó', () => {
    assets.setContainers(containers);
    const before = clusters();
    const removed = containers.findIndex((c) => c.bay === 3 && c.zone === 'deck');
    assets.setContainers(containers.filter((_, i) => i !== removed));
    const after = clusters();
    expect(after).toHaveLength(before.length);
    expect(after.filter((mesh) => !before.includes(mesh))).toHaveLength(1);
    assets.setContainers([]);
    expect(clusters()).toHaveLength(0);
  });

  it('hàng trong hầm chỉ ẩn khi cả hai nắp của hầm đó đóng', () => {
    const hold = containers.filter((c) => c.zone === 'hold' && c.bay < 2);
    assets.setHatches(Array(8).fill(true));
    assets.setContainers(hold);
    expect(clusters().every((mesh) => !mesh.visible)).toBe(true);
    assets.setHatches([true, false, ...Array(6).fill(true)]);
    expect(clusters().every((mesh) => mesh.visible)).toBe(true);
  });
});
