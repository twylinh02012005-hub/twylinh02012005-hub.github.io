import { expect, test } from './support/app';

test.beforeEach(({ app }) => app.open());

test('mọi tab bảng dưới đều có nội dung', async ({ app }) => {
  await app.loadScenario('Xếp cân bằng theo cảng dỡ');
  const contents: [tab: string, content: string | RegExp][] = [
    ['Sơ đồ bay', 'nhìn từ lái về mũi'],
    ['Đường cong GZ', /GZ/],
    ['Tiêu chuẩn thời tiết', 'Đồ thị tiêu chuẩn thời tiết'],
    ['Sức bền dọc', 'Lực cắt'],
    ['Két và nước dằn', 'Bấm vào két để tra dung tích.'],
    ['Cách tính', /\S{3}/],
    ['Nhật ký', 'Xếp cân bằng theo cảng dỡ'],
    ['Dữ liệu', 'Hạng mục'],
  ];
  for (const [tab, content] of contents) {
    await test.step(tab, async () => {
      await app.dockTab(tab);
      const body = app.dock.locator(':scope > div').last();
      await expect(body).not.toHaveText(/Đang tải…|Đang tính đường cong/);
      await expect(body).toContainText(content);
      await expect(body.getByRole('alert')).toHaveCount(0);
    });
  }
});

test('bảng Trình tự: tổng khớp số hàng, bấm ô để mở sơ đồ bay đó', async ({ app }) => {
  const cargo = await app.loadScenario('Xếp cân bằng theo cảng dỡ');
  await app.dock.getByRole('button', { name: 'Trình tự', exact: true }).click();
  const load = app.dock.getByRole('row', { name: /^Xếp/ });
  const totals = await load.getByRole('cell').last().textContent();
  expect(await load.count()).toBeGreaterThan(0);
  expect(Number(totals)).toBeLessThanOrEqual(cargo.short + cargo.long);
  const cell = load.first().getByRole('button').first();
  const bay = /Bay (\d\d)/.exec((await cell.getAttribute('title'))!)![1];
  await cell.click();
  await expect(app.dock.getByRole('button', { name: bay, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(app.dock.getByText(`Bay ${bay}:`)).toBeVisible();
});

test('chọn két trên hình để xem dung tích', async ({ app, page }) => {
  await app.dockTab('Két và nước dằn');
  const tanks = app.dock.locator('svg[aria-label="Mặt bằng các két"]').getByRole('button');
  const label = (await tanks.first().getAttribute('aria-label'))!;
  const name = label.split(':')[0];
  // Tìm theo tên: két đang chọn được vẽ sau cùng nên thứ tự các két đổi sau khi bấm.
  const tank = tanks.and(page.getByRole('button', { name: label, exact: true }));
  await expect(tank).toHaveAttribute('aria-pressed', 'false');
  await tank.click();
  await expect(tank).toHaveAttribute('aria-pressed', 'true');
  await expect(app.dock.locator('p[aria-live="polite"]')).toContainText(name);
});

test('nhật ký ghi từng thao tác', async ({ app }) => {
  await app.instantCrane();
  await app.dockTab('Nhật ký');
  await expect(app.dock.getByText('Chưa có thao tác nào được ghi nhận.')).toBeVisible();
  await app.controls.getByRole('button', { name: 'Đà Nẵng', exact: true }).click();
  await app.button('Xếp một container').click();
  await expect(app.dock.getByRole('listitem')).toHaveCount(1);
  await expect(app.dock.getByRole('listitem')).toContainText(/Xếp container 40 ft, 14 t, cảng dỡ Đà Nẵng, vào Bay \d+, Row \d+, Tier \d+/);
  await app.button('Dỡ toàn bộ hàng').click();
  await expect(app.dock.getByRole('listitem').first()).toContainText('Dỡ toàn bộ 1 container');
});

test('kéo đổi chiều cao, bấm đúp trả về mặc định, phóng to rồi Esc', async ({ app, page }) => {
  const height = async () => Math.round((await app.dock.boundingBox())!.height);
  const start = await height();
  const grip = app.dock.getByRole('separator', { name: 'Kéo để đổi chiều cao bảng' });
  const box = (await grip.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 120, { steps: 4 });
  await page.mouse.up();
  await expect.poll(height).toBe(start - 120);
  await grip.dblclick();
  await expect.poll(height).toBe(start);

  await app.dock.getByRole('button', { name: 'Phóng to bảng toàn màn hình' }).click();
  await expect.poll(height).toBe(900);
  await page.keyboard.press('Escape');
  await expect.poll(height).toBe(start);
});
