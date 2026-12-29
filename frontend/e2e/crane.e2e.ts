import { expect, firstNumber, test } from './support/app';

const SCENARIO = 'Chở vơi, còn nhiều chỗ trống';

test.beforeEach(async ({ app }) => {
  await app.open();
  await app.button('10×').click();
  await app.controls.getByRole('checkbox', { name: 'Xem cẩu xếp khi nạp kịch bản' }).check();
  await app.scenarioSelect.selectOption({ label: SCENARIO });
});

test('cẩu xếp dần, tạm dừng, tiếp tục rồi xếp xong ngay', async ({ app, page }) => {
  const cargo = await app.scenarioPreview();
  await app.button('Nạp kịch bản').click();
  const player = page.getByRole('group', { name: 'Thanh xem xếp dỡ' });
  const progress = player.getByRole('status');
  const done = async () => firstNumber(await progress.textContent());
  await expect(progress).toContainText(`/${cargo.short + cargo.long} container`);
  await expect.poll(done, { timeout: 30_000 }).toBeGreaterThan(0);

  await player.getByRole('button', { name: 'Tạm dừng' }).click();
  await expect(player.getByRole('button', { name: 'Tiếp tục' })).toBeVisible();
  const paused = await done();
  // Đứng yên phải đo theo thời gian: 60 khung hình là đủ để cẩu 10× hạ thêm nếu chưa dừng.
  await page.evaluate(() => new Promise<void>((resolve) => {
    let left = 60;
    const tick = () => { left -= 1; if (left) requestAnimationFrame(tick); else resolve(); };
    requestAnimationFrame(tick);
  }));
  expect(await done()).toBe(paused);

  await player.getByRole('button', { name: 'Tiếp tục' }).click();
  await expect.poll(done, { timeout: 30_000 }).toBeGreaterThan(paused);
  await player.getByRole('button', { name: 'Xếp xong ngay' }).click();
  await expect(progress).toHaveText(/^Đã xếp (\d+)\/\1 container$/);
  await app.expectCargo(cargo);
});

test('đang xếp thì không cho dỡ theo cảng; phương án sai được báo trước khi xếp xong', async ({ app, page }) => {
  await app.scenarioSelect.selectOption({ label: 'Sai: Hàng nặng trên boong, GM âm' });
  await app.button('Nạp kịch bản').click();
  await expect(app.status).toContainText(/Phương án không đạt \d+ mục kiểm tra/);
  await app.button('Dỡ').click();
  await app.button('Dỡ tại Đà Nẵng').click();
  await expect(app.toast('Chờ cẩu hoàn tất trước khi dỡ theo cảng.')).toBeVisible();
  await page.getByRole('group', { name: 'Thanh xem xếp dỡ' }).getByRole('button', { name: 'Xếp xong ngay' }).click();
  await expect(app.status).toContainText(/Chưa đạt \d+ mục kiểm tra/);
});

test('tải lại trang khi cẩu đang xếp vẫn giữ đủ hàng của phương án', async ({ app, page }) => {
  const cargo = await app.scenarioPreview();
  await app.button('Nạp kịch bản').click();
  await expect(page.locator('main').getByText(/Đang xếp \d+\/\d+ container/)).toBeVisible();
  await page.reload();
  await app.ready();
  await app.expectCargo(cargo);
});
