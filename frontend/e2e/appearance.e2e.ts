import { expect, test } from './support/app';

test.beforeEach(({ app }) => app.open());

test('đổi chủ đề từ thanh công cụ và từ cửa sổ Giao diện', async ({ app, page }) => {
  const html = page.locator('html');
  const toolbar = page.getByRole('banner');
  await expect(html).not.toHaveClass(/dark/);
  await toolbar.getByRole('button', { name: 'Đổi chủ đề' }).click();
  await expect(html).toHaveClass(/dark/);
  await toolbar.getByRole('button', { name: 'Giao diện', exact: true }).click();
  const window = app.window('Giao diện');
  await expect(window.getByRole('button', { name: 'Tối', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await window.getByRole('button', { name: 'Sáng', exact: true }).click();
  await expect(html).not.toHaveClass(/dark/);
});

test('đổi số điểm đám mây: giữ giá trị mới, trang vẫn có kết quả tính', async ({ app, page }) => {
  await page.getByRole('banner').getByRole('button', { name: 'Đám mây điểm' }).click();
  const window = app.window('Đám mây điểm');
  const points = window.getByRole('slider', { name: 'Số điểm phân tích trên vỏ' });
  await points.fill('20000');
  await expect(window.getByText('20k', { exact: true })).toBeVisible();
  await window.getByRole('button', { name: 'Đóng Đám mây điểm' }).click();
  await page.getByRole('banner').getByRole('button', { name: 'Đám mây điểm' }).click();
  await expect(points).toHaveValue('20000');
  await expect(app.status).toHaveText(/Đạt các tiêu chí|ổn định khi nằm cầu|điểm cần lưu ý/);
});

test('phím H đóng mở nắp hầm, không ăn khi đang chọn cảng xếp', async ({ app, page }) => {
  await app.button('Chọn vị trí trên sơ đồ').click();
  const hatch = app.window('Sơ đồ xếp dỡ theo cảng').getByRole('switch', { name: 'Mở nắp hầm' });
  await expect(hatch).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('h');
  await expect(hatch).toHaveAttribute('aria-checked', 'false');

  const origin = app.controls.getByRole('combobox', { name: 'Cảng xếp' });
  await origin.focus();
  // Trong danh sách, gõ chữ là nhảy tới cảng bắt đầu bằng chữ đó.
  await page.keyboard.press('s');
  await expect(origin).toHaveValue('Singapore');
  await page.keyboard.press('h');
  await expect(hatch).toHaveAttribute('aria-checked', 'false');
  await origin.blur();
  await page.keyboard.press('h');
  await expect(hatch).toHaveAttribute('aria-checked', 'true');
});
