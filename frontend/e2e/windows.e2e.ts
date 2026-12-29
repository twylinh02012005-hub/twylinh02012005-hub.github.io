import type { Locator } from '@playwright/test';
import { expect, test, type App } from './support/app';

/** Nút trên thanh công cụ hoặc khung 3D → tiêu đề cửa sổ. */
const TOOLBAR = [
  ['Bố trí chung', 'Bản bố trí chung'],
  ['Hồ sơ', 'Hồ sơ tàu'],
  ['Giao diện', 'Giao diện'],
  ['Thuật toán', 'Thuật toán'],
  ['Đám mây điểm', 'Đám mây điểm'],
  ['Giới thiệu', 'Giới thiệu'],
];
/** Nút trong cửa sổ Hồ sơ tàu → tiêu đề cửa sổ. */
const DOSSIER = [
  ['Thủy tĩnh', 'Bảng thủy tĩnh'],
  ['KN & GZ', 'Bảng KN & GZ'],
  ['Bố trí chung', 'Bản bố trí chung'],
  ['Dung két', 'Bảng dung két'],
  ['Kế hoạch xếp dỡ', 'Sơ đồ xếp dỡ theo cảng'],
  ['Mặt cắt bay', 'Mặt cắt bay'],
  ['Xếp tự động & bài học', 'Xếp dỡ tự động & bài học'],
  ['Bảng tính ổn định', 'Bảng tính ổn định'],
  ['Ảnh hưởng thao tác', 'Ảnh hưởng thao tác'],
  ['Ổn định xếp dỡ', 'Ổn định khi xếp dỡ'],
  ['Thông số tàu', 'Thông số tàu'],
  ['Thủy tĩnh nội suy', 'Bảng thủy tĩnh & nội suy'],
  ['Bảng KN', 'Bảng KN / GZ'],
  ['Bãi chứa và cẩu bờ', 'Bãi chứa và cẩu bờ'],
];

const header = (window: Locator) => window.getByRole('heading', { level: 2 }).first();

/** Cửa sổ đã tải xong nội dung, rồi đóng lại. */
async function checkAndClose(app: App, title: string) {
  const window = app.window(title);
  await expect(window).toBeVisible();
  await expect(header(window)).toHaveText(title);
  await expect(window.getByRole('alert')).toHaveCount(0);
  // Phần dưới tiêu đề phải có nội dung thật, không còn dòng chờ.
  const body = window.locator(':scope > div');
  await expect(body).not.toHaveText(/Đang tải…|Đang tính/);
  await expect(body).toHaveText(/\S{2}/);
  await window.getByRole('button', { name: `Đóng ${title}`, exact: true }).click();
  await expect(window).toHaveCount(0);
}

test.beforeEach(({ app }) => app.open());

test('mở mọi cửa sổ từ thanh công cụ và khung 3D', async ({ app, page }) => {
  for (const [button, title] of TOOLBAR) {
    await test.step(title, async () => {
      await page.getByRole('banner').getByRole('button', { name: button, exact: true }).click();
      await checkAndClose(app, title);
    });
  }
  await page.getByTitle('Thông tin mô hình').click();
  await checkAndClose(app, 'Mô hình tàu');
  await page.getByRole('button', { name: 'Xem và xuất báo cáo' }).click();
  await expect(app.window('Báo cáo').getByTitle('Xem trước báo cáo')).toBeVisible();
  await checkAndClose(app, 'Báo cáo');
});

test('mở mọi cửa sổ trong Hồ sơ tàu', async ({ app }) => {
  test.slow();
  for (const [link, title] of DOSSIER) {
    await test.step(title, async () => {
      await app.openFromDossier(link, title);
      await checkAndClose(app, title);
    });
  }
});

test('Hồ sơ tàu không có mục nào ngoài danh sách đã kiểm', async ({ app, page }) => {
  await page.getByRole('banner').getByRole('button', { name: 'Hồ sơ', exact: true }).click();
  await expect(app.window('Hồ sơ tàu').locator(':scope > div > div').getByRole('button')).toHaveText(DOSSIER.map(([link]) => link));
});

test('kéo, phóng to rồi thu nhỏ bằng Esc', async ({ app, page }) => {
  await page.getByRole('banner').getByRole('button', { name: 'Giới thiệu', exact: true }).click();
  const window = app.window('Giới thiệu');
  const start = (await window.boundingBox())!;
  await page.mouse.move(start.x + 60, start.y + 20);
  await page.mouse.down();
  await page.mouse.move(start.x + 160, start.y - 60, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => { const box = (await window.boundingBox())!; return [Math.round(box.x - start.x), Math.round(box.y - start.y)]; })
    .toEqual([100, -80]);

  await window.getByRole('button', { name: 'Phóng to Giới thiệu' }).click();
  await expect.poll(async () => (await window.boundingBox())!.width).toBeGreaterThan(1400);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await window.boundingBox())!.width).toBeCloseTo(start.width, 0);
});

test('ghim vào panel bằng nút hoặc kéo tới mép phải, rồi tách ra', async ({ app, page }) => {
  await page.getByRole('banner').getByRole('button', { name: 'Giới thiệu', exact: true }).click();
  const window = app.window('Giới thiệu');
  const panel = page.locator('[data-window-dock-panel]');
  await window.getByRole('button', { name: 'Ghim Giới thiệu vào panel' }).click();
  await expect(panel.getByRole('dialog', { name: 'Giới thiệu' })).toBeVisible();
  await panel.getByRole('button', { name: 'Tách Giới thiệu thành cửa sổ nổi' }).click();
  await expect(panel).toHaveCount(0);
  await expect(window).toBeVisible();

  const box = (await window.boundingBox())!;
  const main = (await page.locator('main').boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(main.x + main.width - 15, main.y + 200, { steps: 8 });
  await page.mouse.up();
  await expect(panel.getByRole('dialog', { name: 'Giới thiệu' })).toBeVisible();
  await panel.getByRole('button', { name: 'Đóng Giới thiệu' }).click();
  await expect(window).toHaveCount(0);
});
