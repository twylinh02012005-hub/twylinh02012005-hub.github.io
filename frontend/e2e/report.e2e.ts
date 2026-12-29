import { readFile } from 'node:fs/promises';
import { strFromU8, unzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { expect, test } from './support/app';

test('báo cáo có chuyến, người lập và đúng các mục đã chọn', async ({ app, page }) => {
  await app.open();
  await app.loadScenario('Điều kiện tải một phần');
  await page.getByRole('button', { name: 'Xem và xuất báo cáo' }).click();
  const window = app.window('Báo cáo');
  const report = window.frameLocator('iframe[title="Xem trước báo cáo"]');
  await expect(report.locator('body')).toContainText('dựa trên "Điều kiện tải một phần"');
  await expect(report.getByRole('heading', { name: /Sức bền dọc/ })).toBeVisible();

  await window.getByRole('button', { name: 'Xuất báo cáo', exact: true }).click();
  await window.getByRole('textbox', { name: 'Chuyến' }).fill('SV-042 <b>đậm</b>');
  await window.getByRole('textbox', { name: 'Người lập' }).fill('Sĩ quan Thử');
  await window.getByRole('checkbox', { name: 'Sức bền dọc' }).uncheck();
  await window.getByRole('checkbox', { name: 'Danh sách từng container' }).check();
  await window.getByRole('button', { name: 'Xem báo cáo', exact: true }).click();
  await expect(report.locator('body')).toContainText('Chuyến: SV-042 <b>đậm</b>');
  await expect(report.locator('body')).toContainText('Người lập: Sĩ quan Thử');
  await expect(report.getByRole('heading', { name: /Sức bền dọc/ })).toHaveCount(0);
  await expect(report.getByRole('heading', { name: /Danh sách từng container/ })).toBeVisible();
});

test('tải danh sách container: đúng tên tệp, mỗi container một dòng', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: 'Xem và xuất báo cáo' }).click();
  const window = app.window('Báo cáo');
  await window.getByRole('button', { name: 'Xuất báo cáo', exact: true }).click();
  const button = window.getByRole('button', { name: /Tải danh sách container/ });
  await expect(button).toBeDisabled();

  const { short, long } = await app.loadScenario('Điều kiện tải một phần');
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  expect(download.suggestedFilename()).toBe('danh-sach-container.csv');
  const text = await readFile(await download.path(), 'utf8');
  // Excel cần BOM để đọc đúng tiếng Việt.
  expect(text.startsWith('\uFEFF"Bay";"Row";"Tier"')).toBe(true);
  expect(text.split('\r\n')).toHaveLength(short + long + 1);
});

test('tải bảng tính Excel: có đủ trang tính, số trùng với bảng Trạng thái tải', async ({ app, page }) => {
  await app.open();
  await app.loadScenario('Điều kiện tải một phần');
  await page.getByRole('button', { name: 'Xem và xuất báo cáo' }).click();
  const window = app.window('Báo cáo');
  await window.getByRole('button', { name: 'Xuất báo cáo', exact: true }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), window.getByRole('button', { name: 'Tải bảng tính Excel' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^bang-tinh-on-dinh-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const files = unzipSync(new Uint8Array(await readFile(await download.path())));
  const names = [...strFromU8(files['xl/workbook.xml']).matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]);
  expect(names).toHaveLength(21);
  expect(names).toEqual(expect.arrayContaining(['Đường hình', 'Bố trí chung', 'Dung tích két', 'Đồ thị GZ', 'Đồ thị KN', 'Đồ thị sức bền dọc']));
  const sheet = (name: string) => strFromU8(files[`xl/worksheets/sheet${names.indexOf(name) + 1}.xml`]);
  expect(sheet('So sánh')).not.toMatch(/>Lệch<\/(v|t)>/);
  const kg = Number(/<c r="D9"[^>]*>.*?<v>([^<]+)<\/v>/.exec(sheet('Ổn định'))![1]);
  expect(Math.abs(kg - await app.readNumber('KG'))).toBeLessThan(0.006);
});
