import { expect, test } from './support/app';

test.beforeEach(async ({ app, page }) => {
  await page.goto('/');
  await expect(app.canvas).toBeVisible();
});

test('nạp kịch bản và xem kết quả bằng hai nút nổi', async ({ app, page }) => {
  await expect(app.controls).toHaveCount(0);
  await page.getByRole('button', { name: 'Hiện bảng điều khiển' }).tap();
  await page.getByRole('tab', { name: 'Kịch bản' }).tap();
  await app.scenarioSelect.selectOption({ label: 'Điều kiện tải một phần' });
  const { short, long } = await app.scenarioPreview();
  await app.button('Nạp kịch bản').tap();

  await page.getByRole('button', { name: 'Hiện bảng trạng thái tải' }).tap();
  await expect(app.controls).toHaveCount(0);
  await page.getByRole('tab', { name: 'Trọng lượng' }).tap();
  await expect(app.reading('Container')).toHaveText(new RegExp(`^${short} × 20′, ${long} × 40′`));
  await page.getByRole('tab', { name: 'Kiểm tra an toàn' }).tap();
  await expect(app.status).toHaveText(/Đạt các tiêu chí|ổn định khi nằm cầu|điểm cần lưu ý/);
  await page.getByRole('button', { name: 'Ẩn bảng trạng thái tải' }).tap();
  await expect(app.readings).toHaveCount(0);
});

test('cửa sổ rộng vẫn nằm trọn trong màn hình và đóng được', async ({ app, page }) => {
  await page.getByRole('button', { name: 'Hồ sơ', exact: true }).tap();
  const hub = app.window('Hồ sơ tàu');
  await hub.getByRole('button', { name: 'Mặt cắt bay', exact: true }).tap();
  const window = app.window('Mặt cắt bay');
  const box = (await window.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.y + box.height).toBeLessThanOrEqual(844);
  const close = window.getByRole('button', { name: 'Đóng Mặt cắt bay' });
  await expect(close).toBeInViewport({ ratio: 1 });
  await close.tap();
  await expect(window).toHaveCount(0);
});

test('trang không bị cuộn ngang', async ({ page }) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
