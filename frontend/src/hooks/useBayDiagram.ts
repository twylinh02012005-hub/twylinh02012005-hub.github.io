import { useCallback, useMemo, useRef, useState } from 'react';
import { useAppDispatch } from '../app/hooks';
import { pressBaySlot, type BayAction, type BaySlot } from '../features/stowage/bayClick';
import {
  cargoAfterLoading, dischargeContainer, hatchClosed, loadAt, moveContainer, selectContainer,
  setCompactPlan, setFocusedBay, setNewWeight, setNotice,
} from '../features/stowage/stowageSlice';
import { overstowed, tierCapacity } from '../services/autoStow';
import { verticalScale } from '../services/bayGeometry';
import { validateBayPlan } from '../services/bayValidation';
import type { CargoContainer, CargoZone } from '../services/stowage';
import { useCalmStowage } from './useCalmStowage';

/** Dữ liệu và thao tác của sơ đồ mặt cắt một bay. `mode` trống: theo kiểu làm hàng đang chọn. */
export function useBayDiagram(bay: number, mode?: BayAction, compact = false) {
  const state = useCalmStowage();
  const dispatch = useAppDispatch();
  const [hovered, setHovered] = useState<number>();
  /** Bay trống mà người dùng vừa tự xếp vào: vẫn hiện ô để xếp tiếp. */
  const [filling, setFilling] = useState<number>();
  const { containers, lift } = state;
  const action = mode ?? state.mode;
  const selected = containers.find((c) => c.id === state.selectedId);
  const planned = useMemo(() => cargoAfterLoading({ containers, lift }).filter((c) => c.bay === bay), [containers, lift, bay]);
  const blocked = useMemo(() => new Set(overstowed(planned).map((c) => c.id)), [planned]);
  const issues = useMemo(() => validateBayPlan(planned), [planned]);
  const pending = useMemo(() => new Set(lift?.queue.map((c) => c.id)), [lift]);

  // Ô trống luôn hiện, kể cả lúc cẩu xếp dỡ, trừ khi người dùng bỏ chọn «Hiện ô trống»;
  // khi đó vẫn hiện lại ở nơi cần chọn ô (chỗ chuyển đến).
  // Bay chưa có hàng thì luôn hiện ô để thấy các chỗ còn xếp được.
  const emptyBay = !planned.length;
  const showEmpty = emptyBay || filling === bay || !state.compactPlan;
  const emptyIn = (zone: CargoZone) => {
    if (compact) return true;
    if (action === 'move' && selected) return selected.zone === zone;
    return showEmpty && (action !== 'add' || state.placement === 'auto' || state.placement === zone);
  };
  const deckTiers = emptyIn('deck') ? tierCapacity(bay, 'deck')
    : Math.max(0, ...planned.filter((c) => c.zone === 'deck').map((c) => c.tier + 1));
  const scale = useMemo(() => verticalScale(bay, deckTiers), [bay, deckTiers]);

  function press(slot: Omit<BaySlot, 'bay'>, item?: CargoContainer) {
    const result = pressBaySlot(state, action, { ...slot, bay }, item);
    switch (result.type) {
      case 'none': return;
      case 'refuse': dispatch(setNotice(result.reason)); return;
      case 'select':
        dispatch(setFocusedBay(bay));
        dispatch(selectContainer(result.id));
        if (result.then.type === 'refuse') dispatch(setNotice(result.then.reason));
        if (result.then.type === 'discharge') dispatch(dischargeContainer(result.id));
        return;
      case 'move':
        if (emptyBay) setFilling(bay);
        dispatch(moveContainer({ id: result.id, bay, row: slot.row, half: slot.half, tier: slot.tier }));
        return;
      case 'load':
        if (emptyBay) setFilling(bay);
        if (result.weight) dispatch(setNewWeight(result.weight));
        dispatch(loadAt({ ...slot, bay }));
    }
  }
  // Hàm giữ nguyên giữa các lần vẽ để ô không đổi khỏi vẽ lại; khi bấm vẫn dùng trạng thái mới nhất.
  const pressRef = useRef(press);
  pressRef.current = press;
  const onPress = useCallback((slot: Omit<BaySlot, 'bay'>, item?: CargoContainer) => { pressRef.current(slot, item); }, []);

  return {
    planned,
    onboard: containers.filter((c) => c.bay === bay),
    blocked,
    pending,
    /** Hàng chờ xếp chưa có trên tàu; hàng chờ dỡ thì vẫn còn tính tải. */
    loading: lift?.kind === 'load',
    issues,
    selected: selected?.bay === bay ? selected : undefined,
    active: hovered ?? state.selectedId,
    hatchShut: hatchClosed(state, bay),
    colorBy: state.colorBy,
    emptyBay,
    showEmpty,
    toggleEmpty: (show: boolean) => { setFilling(undefined); dispatch(setCompactPlan(!show)); },
    emptyIn,
    deckTiers,
    scale,
    onPress,
    onHover: setHovered,
  };
}
export type BayView = ReturnType<typeof useBayDiagram>;
