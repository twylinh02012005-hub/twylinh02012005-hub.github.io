import { buildFeederHull } from './containerShip';

let deck: ((z: number) => number) | undefined;

/** Cao độ mép boong tại vị trí dọc z (m từ giữa tàu). Vỏ không đổi nên chỉ dựng một lần, không kèm lưới container. */
export function feederDeckY(z: number): number {
  deck ??= buildFeederHull().deckYAt;
  return deck(z);
}
