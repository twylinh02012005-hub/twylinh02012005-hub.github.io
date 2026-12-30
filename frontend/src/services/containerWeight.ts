/** Khối lượng container (t), luôn tính cả vỏ. */

export type ContainerFeet = 20 | 40;

/** Vỏ rỗng của container hàng khô thông dụng. */
export const TARE: Record<ContainerFeet, number> = { 20: 2.3, 40: 3.8 };
/** Khối lượng cả vỏ lớn nhất theo ISO 668, giống nhau cho hai cỡ. */
export const MAX_GROSS = 30.48;
/** Dải rút ngẫu nhiên, hợp với cả hai cỡ. */
export const RANDOM_WEIGHT = { min: 4, max: 28 };

export const clampWeight = (weight: number, feet: ContainerFeet): number => Math.min(Math.max(weight, TARE[feet]), MAX_GROSS);
/** Trị trên thanh kéo: chẵn nửa tấn, riêng hai đầu là vỏ rỗng và khối lượng tối đa. */
export function snapWeight(weight: number, feet: ContainerFeet): number {
  const half = Math.round(weight * 2) / 2;
  // Vỏ rỗng không chẵn nửa tấn: gần vỏ rỗng hơn thì lấy vỏ rỗng, nếu không sẽ không kéo tới đầu dưới được.
  return Math.abs(weight - TARE[feet]) <= Math.abs(weight - half) ? TARE[feet] : clampWeight(half, feet);
}
