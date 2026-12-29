import type { Page } from '@playwright/test';
import { expect, firstNumber, test } from './support/app';

const SCENARIO = 'Chở vơi, còn nhiều chỗ trống';
const bar = (page: Page) => page.getByRole('group', { name: 'Thanh xem xếp dỡ' });
/** Kéo thanh tới một phần của lượt (0 đến 1), chưa thả chuột. */
async function drag(page: Page, share: number) {
  const slider = bar(page).getByRole('slider');
  const box = (await slider.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 8, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * share * 0.6, y, { steps: 4 });
  await page.mouse.move(box.x + box.width * share, y, { steps: 4 });
  await expect(bar(page).getByRole('status')).toHaveText(/^Xem lại/);
  return Number(await slider.getAttribute('max'));
}
const count = async (page: Page) => firstNumber(await bar(page).getByRole('status').textContent());

test.beforeEach(async ({ app, page }) => {
  await app.open();
  await expect(bar(page)).toHaveCount(0);
  await app.button('20×').click();
  await app.controls.getByRole('checkbox', { name: 'Xem cẩu xếp khi nạp kịch bản' }).check();
  await app.scenarioSelect.selectOption({ label: SCENARIO });
});

test('xếp ở 20× tới hết, tua lại, số liệu theo đúng chỗ đang xem', async ({ app, page }) => {
  const cargo = await app.scenarioPreview();
  await app.button('Nạp kịch bản').click();
  await expect.poll(() => count(page), { timeout: 30_000 }).toBeGreaterThan(5);
  // Tua tới gần cuối để không phải chờ cẩu xếp hết từng container của cả lượt.
  await drag(page, 0.95);
  await page.mouse.up();
  await expect(bar(page).getByRole('status')).toHaveText(/^Đã xếp /, { timeout: 60_000 });
  await app.expectCargo(cargo);
  const full = await app.readNumber('Lượng chiếm nước');

  await bar(page).getByRole('button', { name: 'Về đầu' }).click();
  await expect(bar(page).getByRole('status')).toHaveText(/^Xem lại lúc xếp 0\//);
  await app.expectCargo({ short: 0, long: 0 });
  await expect.poll(() => app.readNumber('Lượng chiếm nước')).toBeLessThan(full);

  await bar(page).getByRole('button', { name: 'Tới một container' }).click();
  await app.expectTotal(1);
  await bar(page).getByRole('button', { name: 'Lùi một container' }).click();
  await app.expectTotal(0);

  // Đang tua thì không xếp thêm được.
  await app.button(/Xếp một container/).click();
  await expect(app.toast(/Đang xem lại lúc xếp/)).toBeVisible();

  await bar(page).getByRole('button', { name: 'Xếp xong ngay' }).click();
  await app.expectCargo(cargo);
  await expect.poll(() => app.readNumber('Lượng chiếm nước')).toBe(full);
});

test('kéo thanh trong lúc chạy: thả ra thì chạy tiếp từ chỗ vừa kéo tới', async ({ app, page }) => {
  await app.button('5×').click();
  await app.button('Nạp kịch bản').click();
  const total = await drag(page, 0.5);
  const dropped = await count(page);
  expect(Math.abs(dropped / total - 0.5)).toBeLessThan(0.03);
  await page.mouse.up();
  await expect(bar(page).getByRole('button', { name: 'Tạm dừng' })).toBeVisible();
  await expect.poll(() => count(page), { timeout: 30_000 }).toBeGreaterThan(dropped);
});

test('bấm vào thanh mà không kéo thì không làm dừng; phím mũi tên tua từng container', async ({ app, page }) => {
  await app.button('1×').click();
  await app.button('Nạp kịch bản').click();
  const slider = bar(page).getByRole('slider');
  await slider.dispatchEvent('pointerdown');
  await slider.dispatchEvent('pointerup');
  await expect(bar(page).getByRole('button', { name: 'Tạm dừng' })).toBeVisible();
  await slider.focus();
  await page.keyboard.press('End');
  await expect(bar(page).getByRole('status')).toHaveText(/^Đã xếp/);
  await page.keyboard.press('Home');
  await expect.poll(() => count(page)).toBe(0);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => count(page)).toBe(1);
});

test('đổi tốc độ giữa chừng vẫn chạy tiếp, tải lại trang khi đang tua vẫn đủ hàng', async ({ app, page }) => {
  const cargo = await app.scenarioPreview();
  await app.button('10×').click();
  await app.button('Nạp kịch bản').click();
  await expect.poll(() => count(page), { timeout: 30_000 }).toBeGreaterThan(2);
  await bar(page).getByRole('button', { name: '20×' }).click();
  const before = await count(page);
  await expect.poll(() => count(page), { timeout: 30_000 }).toBeGreaterThan(before + 20);
  await bar(page).getByRole('button', { name: 'Về đầu' }).click();
  await expect.poll(() => count(page)).toBe(0);
  await page.reload();
  await app.ready();
  await app.expectCargo(cargo);
  await expect(bar(page)).toHaveCount(0);
});

test('bấm GM thấp nhất thì tua tới đúng lúc đó; đóng thanh thì hàng giữ nguyên', async ({ app, page }) => {
  await app.scenarioSelect.selectOption({ label: 'Sai: Hàng nặng trên boong, GM âm' });
  const cargo = await app.scenarioPreview();
  await app.button('Nạp kịch bản').click();
  await bar(page).getByRole('button', { name: 'Xếp xong ngay' }).click();
  const lowest = bar(page).getByRole('button', { name: /thấp nhất/ });
  await expect(lowest).toBeVisible();
  const [, value] = /(-?\d+,\d+)/.exec((await lowest.textContent())!)!;
  await lowest.click();
  await expect(app.readings.getByText(`${value} m`).first()).toBeVisible();
  // GM thấp nhất có thể ở ngay cuối lượt; tua về đầu trước để luôn có việc phải làm nốt.
  await bar(page).getByRole('button', { name: 'Về đầu' }).click();
  await bar(page).getByRole('button', { name: 'Xếp xong ngay' }).click();
  await app.expectCargo(cargo);
  await bar(page).getByRole('button', { name: 'Đóng thanh xem xếp dỡ' }).click();
  await expect(bar(page)).toHaveCount(0);
  await app.expectCargo(cargo);
});
