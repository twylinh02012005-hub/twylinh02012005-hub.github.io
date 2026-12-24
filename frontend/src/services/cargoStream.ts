import {
  BoxGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, Quaternion, Vector3,
} from 'three';
import { carrierIndex, detailContainer } from './containerFinish';
import { INSTANCED_DEPTH, mat } from './sceneKit';
import { QUAY_TOP_Y } from './shipConstants';
import { CONT_40, type CargoContainer } from './stowage';

/** Thời gian một container đi từ làn xe tới chỗ trên tàu (s). Bằng nhau cho mọi container để giữ đúng thứ tự. */
export const FLIGHT_SECONDS = 1.2;
/** Tim container khi nằm trên rơ moóc, và khi được kéo lên hết để đi ngang trên hàng boong. */
export const LANE_Y = QUAY_TOP_Y + 2.375;
export const CLEAR_Y = QUAY_TOP_Y + 26.55;
const BOOM_Y = QUAY_TOP_Y + 34.4;
/** Đoạn bo góc giữa lúc nâng, đi ngang và hạ (m). */
const CORNER = 7;
/** Phần cuối hành trình, container chậm dần để đặt êm xuống ô. */
const SETTLE = 0.3;
const CAPACITY = 96;

/**
 * Vị trí trên đường nâng – đi ngang – hạ. `t` từ 0 (làn xe) tới 1 (ô trên tàu). Tốc độ đều nên các container
 * trong dòng luôn cách đều nhau, chỉ chậm lại lúc hạ xuống.
 */
export function flightPoint(from: Vector3, to: Vector3, t: number, out = new Vector3()): Vector3 {
  const top = Math.max(CLEAR_Y, to.y + 3);
  const up = top - from.y;
  const across = Math.abs(to.x - from.x);
  const length = up + across + (top - to.y);
  // Đều rồi giảm dần về 0.
  const cruise = 1 / (1 - SETTLE / 2);
  const rest = Math.max(0, t - (1 - SETTLE));
  const s = MathUtils.clamp((cruise * (t - (rest * rest) / (2 * SETTLE))), 0, 1) * length;
  // Bo góc bằng cách lấy trung bình một đoạn đường quanh vị trí hiện tại.
  const reach = Math.min(CORNER, s, length - s);
  const samples = 9;
  let x = 0;
  let y = 0;
  for (let k = 0; k < samples; k += 1) {
    const at = s + reach * ((2 * k) / (samples - 1) - 1);
    x += MathUtils.clamp((at - up) / (across || 1), 0, 1);
    y += at < up ? from.y + at : Math.min(top, top - (at - up - across));
  }
  x /= samples;
  // Trên cầu tàu container đi trong mặt phẳng của cẩu, ra tới tàu mới lệch dần về đúng ô.
  return out.set(MathUtils.lerp(from.x, to.x, x), y / samples, MathUtils.lerp(from.z, to.z, MathUtils.smoothstep(x, 0, 1)));
}

/** Lượt dỡ đã qua bao lâu (s) khi container vừa về tới phía trên làn xe, còn treo ở độ cao đi ngang. */
export function overLaneSeconds(lane: Vector3, cell: Vector3): number {
  const top = Math.max(CLEAR_Y, cell.y + 3);
  const up = top - lane.y;
  return FLIGHT_SECONDS * (1 - (up / (up + Math.abs(cell.x - lane.x) + top - cell.y)) * (1 - SETTLE / 2));
}

interface Flight {
  item: CargoContainer;
  crane: number;
  color: string;
  kind: 'load' | 'discharge';
  /** 0–1 theo thời gian. */
  t: number;
}

/** Dòng container đang được cẩu qua lại giữa làn xe và tàu, kèm khung chụp và cáp của từng container. */
export class CargoStream {
  readonly group = new Group();
  readonly airborne = new Set<CargoContainer>();
  private flights: Flight[] = [];
  private readonly boxes: InstancedMesh;
  private readonly gear: InstancedMesh;
  private readonly carriers = new InstancedBufferAttribute(new Float32Array(CAPACITY), 1);

  constructor() {
    const geometry = new BoxGeometry(CONT_40.w, CONT_40.h, CONT_40.l);
    geometry.setAttribute('carrierId', this.carriers);
    this.boxes = new InstancedMesh(geometry, detailContainer(new MeshStandardMaterial({ roughness: 0.65, metalness: 0.14 })), CAPACITY);
    this.boxes.setColorAt(0, new Color('#ffffff'));
    this.boxes.name = 'stream-containers';
    this.gear = new InstancedMesh(new BoxGeometry(1, 1, 1), mat('#23313d', 0.55, 0.2), CAPACITY * 4);
    for (const mesh of [this.boxes, this.gear]) {
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      mesh.customDepthMaterial = INSTANCED_DEPTH;
      this.group.add(mesh);
    }
    this.boxes.receiveShadow = true;
  }

  get active(): boolean { return this.flights.length > 0; }
  get full(): boolean { return this.flights.length >= CAPACITY; }

  /** `late`: đáng lẽ đã đi từ bao lâu trước khung hình này (s), để dòng cách đều dù khung hình không đều. */
  launch(item: CargoContainer, crane: number, color: string, kind: Flight['kind'], late = 0): void {
    this.flights.push({ item, crane, color, kind, t: late / FLIGHT_SECONDS });
    this.airborne.add(item);
  }

  /** Bỏ những container không còn thuộc lượt cẩu (hoàn tác, xếp xong ngay, đổi phương án). */
  keep(valid: (item: CargoContainer, kind: Flight['kind']) => boolean): void {
    this.remove((flight) => !valid(flight.item, flight.kind));
  }

  /** Cho dòng chạy tiếp, trả về các container vừa tới nơi theo thứ tự. */
  advance(delta: number): CargoContainer[] {
    for (const flight of this.flights) flight.t += delta / FLIGHT_SECONDS;
    return this.remove((flight) => flight.t >= 1).filter((flight) => flight.kind === 'load').map((flight) => flight.item);
  }

  /** Đặt lưới theo vị trí hiện tại. `lane` là điểm nhận hàng dưới cẩu, `place` là ô trên tàu; cùng hệ tọa độ cảnh. */
  draw(lane: (crane: number) => Vector3, place: (item: CargoContainer) => Vector3, shipTurn: Quaternion): void {
    const matrix = new Matrix4();
    const at = new Vector3();
    const size = new Vector3();
    const turn = new Quaternion();
    const level = new Quaternion();
    const color = new Color();
    this.flights.forEach(({ item, crane, color: paint, kind, t }, i) => {
      const s = kind === 'load' ? t : 1 - t;
      const from = lane(crane);
      flightPoint(from, place(item), MathUtils.clamp(s, 0, 1), at);
      // Lớn dần khi rời rơ moóc và nhỏ dần khi về rơ moóc, để không hiện ra đột ngột.
      const grow = MathUtils.smoothstep(at.y - from.y + (at.x === from.x ? 0 : CONT_40.h), 0, CONT_40.h);
      const long = item.feet === 20 ? 0.5 : 1;
      turn.slerpQuaternions(level, shipTurn, MathUtils.smoothstep(s, 0.7, 1));
      this.boxes.setMatrixAt(i, matrix.compose(at, turn, size.set(grow, grow, grow * long)));
      this.boxes.setColorAt(i, color.set(paint));
      this.carriers.setX(i, carrierIndex(item.id));
      const lid = at.y + CONT_40.h / 2;
      const { x, z } = at;
      const part = (k: number, y: number, dz: number, w: number, h: number, l: number) =>
        this.gear.setMatrixAt(4 * i + k, matrix.compose(at.set(x, y, z + dz), level, size.set(w * grow, h, l * grow)));
      part(0, lid + 0.25, 0, 2.2, 0.4, 5.4 * long);
      part(1, BOOM_Y, 0, 2.2, 0.8, 2.6);
      for (const k of [2, 3]) part(k, (lid + BOOM_Y) / 2, k === 2 ? -1.3 : 1.3, 0.09, BOOM_Y - lid, 0.09);
    });
    this.boxes.count = this.flights.length;
    this.gear.count = 4 * this.flights.length;
    for (const attribute of [this.boxes.instanceMatrix, this.boxes.instanceColor!, this.gear.instanceMatrix, this.carriers]) attribute.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of [this.boxes, this.gear]) {
      mesh.geometry.dispose();
      (mesh.material as MeshStandardMaterial).dispose();
      mesh.dispose();
    }
  }

  private remove(done: (flight: Flight) => boolean): Flight[] {
    const gone = this.flights.filter(done);
    if (!gone.length) return gone;
    this.flights = this.flights.filter((flight) => !gone.includes(flight));
    for (const { item } of gone) this.airborne.delete(item);
    return gone;
  }
}
