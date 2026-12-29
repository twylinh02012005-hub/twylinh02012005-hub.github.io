import { expect, firstNumber, test } from './support/app';

test.beforeEach(({ app }) => app.open());

test('tra thủy tĩnh: mớn sâu hơn thì lượng chiếm nước lớn hơn, rồi về mớn hiện tại', async ({ app }) => {
  const window = await app.openFromDossier('Thủy tĩnh nội suy', 'Bảng thủy tĩnh & nội suy');
  const draft = window.getByRole('slider', { name: 'Mớn nước cần tra' });
  const displacement = window.locator('dl > div').filter({ hasText: 'Lượng chiếm nước' }).locator('dd');
  const back = window.getByRole('button', { name: /^Về mớn hiện tại/ });
  await expect(back).toBeDisabled();
  const current = (await displacement.textContent())!;

  await draft.press('Home');
  await expect(back).toBeEnabled();
  await expect.poll(async () => firstNumber(await displacement.textContent())).toBeLessThan(firstNumber(current));
  await draft.press('End');
  await expect.poll(async () => firstNumber(await displacement.textContent())).toBeGreaterThan(firstNumber(current));
  await back.click();
  await expect(back).toBeDisabled();
  await expect(displacement).toHaveText(current);
});

test('ảnh hưởng thao tác: lượng chiếm nước tăng đúng khối lượng vừa xếp, xóa được nhật ký', async ({ app }) => {
  const title = 'Ảnh hưởng thao tác';
  await app.instantCrane();
  const empty = await app.openFromDossier(title, title);
  await expect(empty).toContainText('Chưa có thao tác nào.');
  await empty.getByRole('button', { name: `Đóng ${title}` }).click();

  await app.button('Xếp một container').click();
  await app.expectCargo({ short: 0, long: 1 });
  const weight = await app.readNumber('Khối lượng hàng');
  const window = await app.openFromDossier(title, title);
  await expect(window).toContainText('Xếp thêm 1 container');
  const cells = window.locator('tr').filter({ hasText: 'Lượng chiếm nước' }).locator('td');
  const [before, after, change] = await Promise.all([1, 2, 3].map(async (i) => firstNumber(await cells.nth(i).textContent())));
  expect(after - before).toBeCloseTo(weight, 0);
  expect(change).toBeCloseTo(weight, 0);

  await window.getByRole('button', { name: 'Xoá nhật ký' }).click();
  await expect(window.getByText('Trống.', { exact: true })).toBeVisible();
});

test('bảng tính ổn định: đủ sáu phần và mở được bảng két', async ({ app }) => {
  await app.loadScenario('Phương án chuẩn, cân bằng theo cảng dỡ');
  const window = await app.openFromDossier('Bảng tính ổn định', 'Bảng tính ổn định');
  const parts = [
    ['1. Trọng tâm', 'Bảng két: mức đầy'],
    ['2. Mớn & chúi', 'Thể tích chiếm nước'],
    ['3. GM & lắc', 'Hiệu chỉnh mặt thoáng chất lỏng'],
    ['4. GZ & IMO', 'Tiêu chuẩn ổn định nguyên vẹn IMO'],
    ['5. Thời tiết', 'Đồ thị tiêu chuẩn thời tiết'],
    ['6. Góc nhỏ', 'Công thức thành thẳng'],
  ];
  for (const [part, content] of parts) {
    await test.step(part, async () => {
      const tab = window.getByRole('button', { name: part, exact: true });
      await tab.click();
      await expect(tab).toHaveAttribute('aria-pressed', 'true');
      await expect(window).toContainText(content);
      await expect(window).not.toContainText('NaN');
    });
  }
  await window.getByRole('button', { name: parts[0][0], exact: true }).click();
  const tanks = window.getByRole('button', { name: /Bảng két: mức đầy/ });
  await expect(tanks).toHaveAttribute('aria-expanded', 'false');
  await tanks.click();
  await expect(tanks).toHaveAttribute('aria-expanded', 'true');
  await expect(window.getByRole('columnheader', { name: 'Két', exact: true })).toBeVisible();
});

test('cửa sổ Ổn định khi xếp dỡ và bảng hai bên dùng chung nước dằn, tỷ trọng', async ({ app }) => {
  const window = await app.openFromDossier('Ổn định xếp dỡ', 'Ổn định khi xếp dỡ');
  const weight = (await app.reading('Lượng chiếm nước').textContent())!;
  await window.getByRole('slider', { name: 'Nước dằn (mức đầy két)' }).press('End');
  await expect(app.readings.getByRole('slider', { name: 'Nước dằn' })).toHaveValue('100');
  await expect(app.reading('Lượng chiếm nước')).not.toHaveText(weight);
  await window.getByRole('combobox').selectOption('1');
  await expect(app.controls.getByRole('combobox', { name: /Tỷ trọng/ })).toHaveValue('1');
});

test('bản bố trí chung: chuyển giữa hình tàu và bản vẽ bố trí két', async ({ app, page }) => {
  await page.getByRole('banner').getByRole('button', { name: 'Bố trí chung', exact: true }).click();
  const window = app.window('Bản bố trí chung');
  await expect(window.getByRole('img', { name: 'Bản bố trí chung nhìn bên' })).toBeVisible();
  await expect(window.getByRole('img', { name: 'Bản bố trí chung nhìn bằng' })).toBeVisible();
  await window.getByRole('button', { name: 'Bản vẽ bố trí két' }).click();
  await expect(window.locator('svg[aria-label="Mặt bằng các két"]')).toBeVisible();
  await expect(window.getByRole('img', { name: 'Bản bố trí chung nhìn bên' })).toHaveCount(0);
});

test('bản bố trí chung vẽ đúng hàng trên tàu khi xếp, hoàn tác và dỡ', async ({ app, page }) => {
  await app.instantCrane();
  await page.getByRole('banner').getByRole('button', { name: 'Bố trí chung', exact: true }).click();
  const window = app.window('Bản bố trí chung');
  const views = ['nhìn bên', 'nhìn bằng'].map((view) => window.getByRole('img', { name: `Bản bố trí chung ${view}` }));
  const expectBoxes = async (count: number) => { for (const view of views) await expect(view.locator('[data-cargo]')).toHaveCount(count); };
  await expectBoxes(0);
  await app.button('Xếp một container').click();
  await expectBoxes(1);
  await expect(window.getByText('Trên tàu: 0 × 20′, 1 × 40′')).toBeVisible();
  await app.button('Hoàn tác').click();
  await expectBoxes(0);

  const { short, long } = await app.loadScenario('Phương án chuẩn, cân bằng theo cảng dỡ');
  await expect(window.getByText(`Trên tàu: ${short} × 20′, ${long} × 40′`)).toBeVisible();
  await expect(views[0].locator('[data-cargo="hold"]')).not.toHaveCount(0);
  await expect(views[0].locator('[data-cargo="deck"]')).not.toHaveCount(0);
  await app.button('Dỡ').click();
  await app.button('Dỡ toàn bộ hàng').click();
  await expectBoxes(0);
});
