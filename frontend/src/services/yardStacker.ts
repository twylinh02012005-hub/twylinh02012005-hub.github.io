import { CylinderGeometry, Group, Mesh } from 'three';
import { detailContainer } from './containerFinish';
import { markMoving } from './mergeStatic';
import { box, mat } from './sceneKit';
import { QUAY_TOP_Y } from './shipConstants';

/**
 * Xe nâng container (reach stacker) xếp lại dãy chồng nằm ngang ở đầu bãi: gắp container trên đỉnh một chồng,
 * lùi ra lối ngang, hạ thấp để chở, rồi nâng lên đặt lên chồng đang trống chỗ.
 * Tọa độ dọc trong tệp này tính từ giữa bãi ra phía tường rào; `side` chọn đầu bãi.
 */

const BOX = { length: 12.2, height: 2.59, width: 2.44 };
/** Ba chồng mà xe phụ trách (x, m), trùng ba chồng đầu của dãy sát tường rào. */
export const STACKER_SLOTS = [78, 90.8, 103.6];
/** Tim hàng container sát lối ngang của dãy đó. */
export const STACKER_ROW_Z = 103;
/** Số container đứng yên ở mỗi chồng; xe đặt thêm một tầng phía trên. */
export const STACKER_BASE_TIERS = 2;
/** Tim xe khi chạy trong lối ngang: đủ xa để container dài 12,2 m quay ngang mà không chạm chồng nào. */
export const STACKER_AISLE_Z = 92.6;

const GROUND = 0.08;
/** Khoảng cách từ tim xe tới tim container đang kẹp. */
const REACH = 5.4;
const WORK_Z = STACKER_ROW_Z - REACH;
const CARRY = 1.3;
const SEAT = STACKER_BASE_TIERS * BOX.height - GROUND;
const CLEAR = SEAT + 0.6;

interface Pose {
  x: number;
  z: number;
  /** 0 là hướng vào chồng hàng, ±π/2 là chạy dọc lối ngang về phía +x / −x. */
  heading: number;
  /** Độ cao đáy container so với mặt đường (m). */
  lift: number;
}
interface Frame extends Pose {
  t: number;
  /** Trạng thái container từ khung này tới khung sau: số thứ tự chồng, hoặc -1 khi đang kẹp trên xe. */
  at: number[];
}

/** Lịch làm việc lặp lại: hai container, ba chồng; mỗi lượt chuyển một container vào chồng đang trống. */
function buildSchedule(): Frame[] {
  const at = [0, 1];
  let pose: Pose = { x: STACKER_SLOTS[0], z: STACKER_AISLE_Z, heading: 0, lift: CARRY };
  let t = 0;
  const frames: Frame[] = [{ ...pose, t, at: [...at] }];
  const go = (seconds: number, change: Partial<Pose> = {}) => {
    pose = { ...pose, ...change };
    t += seconds;
    frames.push({ ...pose, t, at: [...at] });
  };
  /** Đổi chỗ container ở đúng khung hiện tại, lúc khung ngoạm đang chạm nóc container. */
  const set = (cargo: number, place: number) => {
    at[cargo] = place;
    frames[frames.length - 1].at = [...at];
  };
  const drive = (slot: number) => {
    const distance = STACKER_SLOTS[slot] - pose.x;
    if (!distance) return;
    go(2.2, { heading: (Math.sign(distance) * Math.PI) / 2 });
    go(2 + Math.abs(distance) / 5, { x: STACKER_SLOTS[slot] });
    go(2.2, { heading: 0 });
  };
  const work = (action: () => void) => {
    go(2.2, { lift: CLEAR });
    go(2.4, { z: WORK_Z });
    go(1.2, { lift: SEAT });
    action();
    go(0.8);
    go(1.2, { lift: CLEAR });
    go(2.4, { z: STACKER_AISLE_Z });
    go(2.2, { lift: CARRY });
  };
  // Chồng trống lần lượt là 2, 0, 1 nên không container nào vừa đặt xuống đã bị gắp lại. Sáu lượt thì về như cũ.
  for (let turn = 0; turn < 6; turn += 1) {
    const from = turn % 3;
    const to = (turn + 2) % 3;
    const cargo = at.indexOf(from);
    drive(from);
    work(() => set(cargo, -1));
    drive(to);
    work(() => set(cargo, to));
  }
  drive(0);
  return frames;
}

const SCHEDULE = buildSchedule();
export const STACKER_CYCLE = SCHEDULE[SCHEDULE.length - 1].t;

export interface StackerState extends Pose {
  at: number[];
  /** Vị trí tâm container: x, độ cao đáy so với mặt bãi, z và góc quay. */
  cargo: { x: number; y: number; z: number; heading: number }[];
}

export function stackerState(time: number): StackerState {
  const t = ((time % STACKER_CYCLE) + STACKER_CYCLE) % STACKER_CYCLE;
  let i = 0;
  while (i < SCHEDULE.length - 2 && SCHEDULE[i + 1].t <= t) i += 1;
  const a = SCHEDULE[i];
  const b = SCHEDULE[i + 1];
  const p = Math.min(1, (t - a.t) / (b.t - a.t));
  const ease = p * p * (3 - 2 * p);
  const mix = (key: keyof Pose) => a[key] + (b[key] - a[key]) * ease;
  const pose: Pose = { x: mix('x'), z: mix('z'), heading: mix('heading'), lift: mix('lift') };
  return {
    ...pose,
    at: a.at,
    cargo: a.at.map((slot) => slot >= 0
      ? { x: STACKER_SLOTS[slot], y: SEAT + GROUND, z: STACKER_ROW_Z, heading: 0 }
      : {
        x: pose.x + Math.sin(pose.heading) * REACH,
        y: pose.lift + GROUND,
        z: pose.z + Math.cos(pose.heading) * REACH,
        heading: pose.heading,
      }),
  };
}

const PIVOT = { y: 4.5, z: -4 };
/** Đầu cần cao hơn đáy container chừng này (m). */
const HEAD_ABOVE = 5;
const RAM = { y: 2.1, z: 1.4, along: 5.6 };

/** Dựng xe và hai container của nó; trả về hàm đặt vị trí theo thời gian. */
export function buildYardStacker(parent: Group, side: 1 | -1, colors: [string, string]): (time: number) => void {
  const paint = mat('#e8650a', 0.6, 0.2);
  const dark = mat('#20262c', 0.6, 0.2);
  const steel = mat('#aeb8bf', 0.6, 0.2);
  const stacker = markMoving(new Group());
  stacker.name = 'reach-stacker';
  parent.add(stacker);

  box(stacker, paint, 2.5, 1.1, 7.4, 0, 1.55, -0.5);
  box(stacker, paint, 3.3, 1.7, 1.7, 0, 1.75, -4.4);
  const wheelGeometry = new CylinderGeometry(0.85, 0.85, 0.6, 16);
  for (const edge of [-1, 1]) {
    box(stacker, dark, 0.7, 0.14, 4.2, edge * 1.6, 1.95, -0.6);
    // Bánh trước chịu tải nên là bánh đôi.
    for (const [x, z] of [[1.15, 2.4], [1.85, 2.4], [1.4, -3.1]]) {
      const wheel = new Mesh(wheelGeometry, dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(edge * x, 0.85, z);
      wheel.castShadow = true;
      stacker.add(wheel);
    }
    box(stacker, paint, 0.3, 2.4, 1, edge * 0.75, 3.6, PIVOT.z);
  }
  // Ca bin nằm dưới cần.
  box(stacker, dark, 1.7, 1.5, 1.9, 0, 2.85, -0.7);
  box(stacker, paint, 1.85, 0.16, 2.05, 0, 3.65, -0.7);

  // Cần hai đoạn: đoạn ngoài quay quanh chốt sau, đoạn trong thò ra theo độ cao nâng.
  const boom = markMoving(new Group());
  boom.position.set(0, PIVOT.y, PIVOT.z);
  stacker.add(boom);
  box(boom, paint, 0.95, 0.95, 6.8, 0, 0, 3.4);
  const inner = markMoving(new Group());
  boom.add(inner);
  box(inner, steel, 0.68, 0.68, 5, 0, 0, -2.5);
  const rams = markMoving(new Group());
  rams.position.set(0, RAM.y, RAM.z);
  stacker.add(rams);
  for (const x of [-0.72, 0.72]) {
    const ram = new Mesh(new CylinderGeometry(0.13, 0.13, 1, 8), steel);
    ram.position.set(x, 0.5, 0);
    rams.add(ram);
  }

  // Đầu cần, cổ xoay và khung ngoạm; gốc của nhóm là đáy container.
  const head = markMoving(new Group());
  head.position.z = REACH;
  stacker.add(head);
  box(head, dark, 0.9, 1.6, 0.9, 0, HEAD_ABOVE - 0.75, 0);
  box(head, dark, 1.6, 0.7, 1.3, 0, BOX.height + 0.8, 0);
  box(head, paint, BOX.length, 0.4, 0.8, 0, BOX.height + 0.35, 0);
  for (const edge of [-1, 1]) box(head, paint, 0.35, 0.3, BOX.width, edge * (BOX.length / 2 - 0.18), BOX.height + 0.16, 0);

  const cargo = colors.map((color) => {
    const mesh = markMoving(box(parent, detailContainer(mat(color, 0.55, 0.25)), BOX.width, BOX.height, BOX.length, 0, 0, 0));
    mesh.name = 'stacker-container';
    return mesh;
  });
  const turn = (heading: number) => (side > 0 ? heading : Math.PI - heading);

  return (time) => {
    const state = stackerState(time);
    stacker.position.set(state.x, QUAY_TOP_Y + GROUND, side * state.z);
    stacker.rotation.y = turn(state.heading);
    head.position.y = state.lift;
    const rise = state.lift + HEAD_ABOVE - PIVOT.y;
    const run = REACH - PIVOT.z;
    const angle = Math.atan2(rise, run);
    boom.rotation.x = -angle;
    inner.position.z = Math.hypot(rise, run);
    const y = PIVOT.y + Math.sin(angle) * RAM.along - RAM.y;
    const z = PIVOT.z + Math.cos(angle) * RAM.along - RAM.z;
    rams.rotation.x = Math.atan2(z, y);
    rams.scale.y = Math.hypot(y, z);
    state.cargo.forEach((item, i) => {
      cargo[i].position.set(item.x, QUAY_TOP_Y + item.y + BOX.height / 2, side * item.z);
      cargo[i].rotation.y = turn(item.heading) + Math.PI / 2;
    });
  };
}
