import { FORECASTLE, FOREFOOT } from '../../../services/containerShip';

interface ProfilePoint { z: number; y: number }

/** Mép trên của thân tàu ở hình chiếu đứng: mép boong, rồi bậc lên thành chắn sóng của boong mũi. */
export function sheerLine(deck: ProfilePoint[]): ProfilePoint[] {
  const { z0, railY } = FORECASTLE;
  const aft = deck.filter((p) => p.z < z0);
  return [
    ...aft,
    { z: z0, y: aft[aft.length - 1].y },
    { z: z0, y: railY(z0) },
    ...deck.filter((p) => p.z > z0).map(({ z }) => ({ z, y: railY(z) })),
  ];
}

/**
 * Đường ki và sống mũi cho hình chiếu đứng, từ lái tới mép boong mũi: sống mũi thẳng đứng,
 * chân mũi lượn theo cung một phần tư elip. Lưới 3D có cùng dáng nhưng thưa điểm nên vẽ lại cho trơn.
 */
export function fairBow(keel: ProfilePoint[], tip: ProfilePoint): ProfilePoint[] {
  const start = tip.z - FOREFOOT.length;
  const aft = keel.filter((p) => p.z < start).map(({ z, y }) => ({ z, y }));
  const base = aft[aft.length - 1].y;
  const foot = Array.from({ length: 25 }, (_, i) => {
    const angle = (i / 24) * (Math.PI / 2);
    return { z: start + FOREFOOT.length * Math.sin(angle), y: base + FOREFOOT.height * (1 - Math.cos(angle)) };
  });
  return [...aft, ...foot, { z: tip.z, y: tip.y }];
}
