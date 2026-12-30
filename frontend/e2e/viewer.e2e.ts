import { createHash } from 'node:crypto';
import { expect, test } from './support/app';

test('rê chuột trên hình 3D hiện chú thích ô, bấm thì xếp đúng một container', async ({ app, page }) => {
  await app.open();
  await app.instantCrane();
  await page.getByRole('button', { name: 'Hiện thanh góc nhìn' }).click();
  const views = page.getByRole('group', { name: 'Góc nhìn tàu' });
  await views.getByRole('button', { name: 'Trên', exact: true }).click();
  const tip = page.locator('main strong').filter({ hasText: /· \d{6} ·/ });
  const box = (await app.canvas.boundingBox())!;

  // Dò từ giữa khung hình ra tới khi gặp một ô xếp được, vì vị trí tàu trên màn hình tùy góc nhìn và cỡ khung.
  const find = async () => {
    for (const dy of [0, 12, -12, 24, -24]) for (let dx = 0; dx <= 240; dx += 30) for (const side of [1, -1]) {
      await page.mouse.move(box.x + box.width / 2 + side * dx, box.y + box.height / 2 + dy);
      if (await tip.isVisible() && /Xếp container/.test((await tip.locator('..').textContent()) ?? '')) return true;
    }
    return false;
  };
  await expect.poll(find, { timeout: 30_000 }).toBe(true);
  const [, bay, row, tier] = /· (\d\d)(\d\d)(\d\d) ·/.exec((await tip.textContent())!)!;
  await page.mouse.down();
  await page.mouse.up();
  await app.expectCargo({ short: 0, long: 1 });
  await app.dockTab('Nhật ký');
  await expect(app.dock.getByRole('listitem')).toContainText(`vào Bay ${bay}, Row ${row}, Tier ${tier}`);
});

test('cẩu đang dỡ cả loạt mà bấm container trên hình 3D thì báo phải chờ, bấm ra ngoài tàu thì thôi', async ({ app, page }) => {
  await app.open();
  await app.instantCrane();
  await app.loadScenario('Điều kiện tải một phần');
  await app.button('1×').click();
  await app.button('Dỡ').click();
  await page.getByRole('button', { name: 'Hiện thanh góc nhìn' }).click();
  await page.getByRole('group', { name: 'Góc nhìn tàu' }).getByRole('button', { name: 'Trên', exact: true }).click();
  const tip = page.locator('main strong').filter({ hasText: /· \d{6} ·/ });
  const box = (await app.canvas.boundingBox())!;
  const spot = { x: 0, y: box.y + box.height / 2 };
  await expect.poll(async () => {
    for (let dx = 0; dx <= 240; dx += 30) for (const side of [1, -1]) {
      spot.x = box.x + box.width / 2 + side * dx;
      await page.mouse.move(spot.x, spot.y);
      if (await tip.isVisible()) return true;
    }
    return false;
  }, { timeout: 30_000 }).toBe(true);
  await app.button(/^Dỡ tại Đà Nẵng/).click();
  const wait = app.toast('Chờ cẩu hoàn tất trước khi dỡ.');
  await page.mouse.click(box.x + 20, box.y + box.height / 2);
  await expect(wait).toHaveCount(0);
  await page.mouse.click(spot.x, spot.y);
  await expect(wait).toBeVisible();
});

test('phóng to khung 3D: các bảng bên ẩn đi, mở lại bằng nút nổi', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: 'Phóng to khung 3D, ẩn các bảng' }).click();
  await expect(app.controls).toHaveCount(0);
  await expect(app.readings).toHaveCount(0);
  await expect(app.dock).toHaveCount(0);

  await page.getByRole('button', { name: 'Hiện bảng điều khiển' }).click();
  await page.getByRole('tab', { name: 'Kịch bản' }).click();
  await expect(app.scenarioSelect).toBeVisible();
  await page.getByRole('button', { name: 'Hiện bảng trạng thái tải' }).click();
  await expect(app.controls).toHaveCount(0);
  await page.getByRole('tab', { name: 'Trọng lượng' }).click();
  await expect(app.reading('Lượng chiếm nước')).toBeVisible();
  await page.getByRole('button', { name: 'Hiện sơ đồ bay và tính toán' }).click();
  await expect(app.dock.getByRole('navigation', { name: 'Bảng tính toán' })).toBeVisible();

  await page.getByRole('button', { name: 'Thu nhỏ khung 3D, hiện các bảng' }).click();
  await expect(app.controls).toBeVisible();
  await expect(app.readings).toBeVisible();
});

test('khung 3D phóng to: Chọn ô để dỡ mở sơ đồ bên cạnh, bấm liền nhiều ô thì cẩu dỡ lần lượt', async ({ app, page }) => {
  await app.open();
  await app.instantCrane();
  const cargo = await app.loadScenario('Điều kiện tải một phần');
  await app.button('5×').click();
  await app.button('Dỡ').click();
  await page.getByRole('button', { name: 'Phóng to khung 3D, ẩn các bảng' }).click();
  await page.getByRole('button', { name: 'Hiện bảng điều khiển' }).click();
  await app.button('Chọn ô để dỡ').click();
  const plan = app.window('Sơ đồ xếp dỡ theo cảng');
  await expect(plan).toBeVisible();
  // Khung 3D thu lại nên sơ đồ không che cảnh.
  const [scene, panel] = [(await page.locator('main canvas').boundingBox())!, (await plan.boundingBox())!];
  expect(scene.x + scene.width).toBeLessThanOrEqual(panel.x + 1);

  const cells = plan.getByRole('img', { name: 'Sơ đồ xếp dỡ theo cảng' }).locator('rect.cursor-pointer');
  for (const cell of [32, 33, 34]) await cells.nth(cell).click();
  const progress = page.getByRole('group', { name: 'Thanh xem xếp dỡ' }).getByRole('status');
  await expect(progress).toContainText('/3 container');
  await expect(progress).toHaveText(/^Đã dỡ 3\/3/, { timeout: 60_000 });
  const total = cargo.short + cargo.long;
  await page.getByRole('button', { name: 'Thu nhỏ khung 3D, hiện các bảng' }).click();
  await app.expectTotal(total - 3);
});

test.describe('hình vẽ thật', () => {
  // Khung nhỏ nhất vẫn còn đủ ba cột, vì vẽ bằng CPU tốn theo số điểm ảnh.
  test.use({ draw3d: true, viewport: { width: 1024, height: 600 } });

  test('cảnh có hình, đổi góc nhìn thì hình đổi', async ({ app, page }) => {
    test.setTimeout(180_000);
    await app.open();
    const shot = async () => (await page.evaluate(() => new Promise<string>((resolve) => {
      // Đọc ngay sau khi vẽ, trước khi trình duyệt xóa bộ đệm hình.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const canvas = document.querySelector<HTMLCanvasElement>('main canvas')!;
        const small = Object.assign(document.createElement('canvas'), { width: 64, height: 36 });
        const context = small.getContext('2d')!;
        context.drawImage(canvas, 0, 0, 64, 36);
        resolve(JSON.stringify([...context.getImageData(0, 0, 64, 36).data]));
      }));
    })));
    const colors = async () => { const data: number[] = JSON.parse(await shot()); return new Set(data.map((v) => v >> 4)).size; };
    await expect.poll(colors, { timeout: 60_000 }).toBeGreaterThan(5);
    const hash = async () => createHash('md5').update(await shot()).digest('hex');
    const before = await hash();
    await page.getByRole('button', { name: 'Hiện thanh góc nhìn' }).click();
    await page.getByRole('group', { name: 'Góc nhìn tàu' }).getByRole('button', { name: 'Dưới nước' }).click();
    await expect.poll(hash, { timeout: 60_000 }).not.toBe(before);
  });
});
