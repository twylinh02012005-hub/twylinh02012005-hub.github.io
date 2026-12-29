import * as THREE from 'three';
import type { AppStore } from '../app/store';
import { landCargoBatch, landNext } from '../features/stowage/stowageSlice';
import { cargoPerSecond, cranePace, GROUPED_RATE, VISIBLE_RATE } from '../services/cranePace';
import { cargoZ, containerCenterHeight, containerColor, rowCenterX } from '../services/stowage';
import type { SceneBundle, ViewerOptions } from './types';

/** Cẩu và xe tăng giảm tốc dần khi bắt đầu, tạm dừng hoặc đổi tốc độ (1/s). */
const PACE_RATE = 5;

/** Nhịp đang chạy của cẩu và của xe trên cầu tàu. `share`: phần container đã làm được khi chạy theo nhóm (0–1). */
export interface Pace { crane: number; traffic: number; share: number }

/**
 * Cẩu làm thêm một khung hình; container vừa hạ xong thì ghi vào store. `delta` là thời gian thật giữa hai khung hình,
 * nên máy vẽ chậm thì lượt cẩu vẫn xong đúng giờ. `animate`: xe cộ trên cảng đang chạy.
 */
export function stepCrane(bundle: SceneBundle, store: AppStore, { ship, deckYAt, setLifted }: ViewerOptions, pace: Pace, delta: number, animate: boolean): void {
  const { crew } = bundle;
  const { lift, speed, colorBy } = store.getState().stowage;
  const grouped = !!lift && speed === GROUPED_RATE;
  const wanted = cranePace(lift ? Math.min(speed, VISIBLE_RATE) : 1, !!lift?.bulk);
  pace.crane = THREE.MathUtils.damp(pace.crane, wanted, PACE_RATE, delta);
  pace.traffic = THREE.MathUtils.damp(pace.traffic, lift?.paused ? 0 : wanted, PACE_RATE, delta);
  const { landed, moving } = crew.advance(
    lift?.paused ? 0 : delta * pace.crane,
    animate || lift ? delta * pace.traffic : 0,
    ship && lift ? {
      queue: lift.queue,
      kind: lift.kind,
      running: !lift.paused,
      grouped,
      epoch: lift.epoch,
      place: (item) => ship.localToWorld(new THREE.Vector3(rowCenterX(item.row), containerCenterHeight(item, deckYAt), cargoZ(item))),
      look: (item) => ({ color: containerColor(item, colorBy), short: item.feet === 20, id: item.id }),
    } : null,
  );
  if (moving) {
    bundle.dirty = true;
    bundle.shadowDirty = true;
  }
  if (landed.length) store.dispatch(landCargoBatch(landed.map((c) => c.id)));
  if (grouped && !lift.paused && ship) {
    pace.share += delta * cargoPerSecond(speed, !!lift.bulk);
    const count = Math.floor(pace.share);
    pace.share -= count;
    if (count) store.dispatch(landNext(count));
  } else pace.share = 0;
  setLifted(new Set(lift?.kind === 'discharge' ? crew.lifted.map((c) => c.id) : []));
}
