import { expect, firstNumber, test } from './support/app';

test('bấm nút trong cửa sổ ghim phía trên ăn ngay lần đầu, thứ tự giữ nguyên', async ({ app, page }) => {
  await app.open();
  const panel = page.locator('[data-window-dock-panel]');
  for (const title of ['Giới thiệu', 'Bố trí chung']) {
    await page.getByRole('banner').getByRole('button', { name: title, exact: true }).click();
    // Dùng bàn phím: panel ghim có thể che nút của cửa sổ nổi vừa mở.
    await page.getByRole('dialog').getByRole('button', { name: /^Ghim .* vào panel$/ }).press('Enter');
  }
  const docked = panel.getByRole('dialog');
  await expect(docked).toHaveCount(2);
  const names = () => docked.evaluateAll((items) => items.map((item) => item.getAttribute('aria-label')));
  const order = await names();
  await docked.first().locator('header h2').click();
  expect(await names()).toEqual(order);
  // Bấm bằng chuột thật: nhấn, đợi vẽ lại, rồi nhả tại chỗ. Cửa sổ nhảy chỗ lúc nhấn thì cú bấm bị mất.
  const box = (await docked.first().getByRole('button', { name: /^Đóng/ }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(docked).toHaveCount(1);
  expect(await names()).toEqual([order[1]]);
});

test('khối lượng ngẫu nhiên áp dụng cả khi bấm trên sơ đồ bay', async ({ app }) => {
  await app.open();
  await app.instantCrane();
  await app.controls.getByRole('checkbox', { name: 'Ngẫu nhiên mỗi lần xếp' }).check();
  await app.showBay('14');
  const slots = ['130102', '130202', '130302', '130402', '130502', '130602'];
  for (const slot of slots) await app.slot(slot).click();
  await app.expectCargo({ short: 0, long: slots.length });
  const labels = await app.dock.locator('svg[aria-label="Bay 13"]').getByRole('button', { name: /dỡ tại/ })
    .evaluateAll((items) => items.map((item) => item.getAttribute('aria-label')!));
  const weights = labels.map((label) => firstNumber(label.split('′, ')[1]));
  expect(weights).toHaveLength(slots.length);
  // Sáu lần rút trong 25 giá trị trùng hết nhau thì gần như không thể.
  expect(new Set(weights).size).toBeGreaterThan(1);
  for (const weight of weights) { expect(weight).toBeGreaterThanOrEqual(4); expect(weight).toBeLessThanOrEqual(28); }
});

test('phóng to rồi thu nhỏ khung 3D: bảng dưới giữ bay đang xem', async ({ app, page }) => {
  await app.open();
  await app.instantCrane();
  await app.showBay('14');
  await app.slot('130102').click();
  await app.expectCargo({ short: 0, long: 1 });
  await app.showBay('06');
  await page.getByRole('button', { name: 'Phóng to khung 3D, ẩn các bảng' }).click();
  await expect(app.dock).toHaveCount(0);
  await page.getByRole('button', { name: 'Thu nhỏ khung 3D, hiện các bảng' }).click();
  await expect(app.dock.getByRole('button', { name: '06', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test.describe('một tab bảng dưới không tải được', () => {
  test.use({ allowedErrors: /Failed to load resource|dynamically imported module/ });
  test('các tab khác vẫn mở được', async ({ app, page }) => {
    await page.route('**/assets/TankTableWindow-*.js', (route) => route.abort());
    await app.open();
    await app.dockTab('Két và nước dằn');
    await expect(app.dock.getByRole('alert')).toContainText('Không hiển thị được phần này.');
    await app.dockTab('Sức bền dọc');
    await expect(app.dock).toContainText('Lực cắt');
    await expect(app.dock.getByRole('alert')).toHaveCount(0);
  });
});
