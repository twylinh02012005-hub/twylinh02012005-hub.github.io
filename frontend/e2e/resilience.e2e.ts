import { expect, test } from './support/app';

test.describe('trình duyệt không có WebGL', () => {
  test.use({ allowedErrors: /WebGL/i });
  test('chỉ khung 3D báo lỗi, thanh công cụ, cửa sổ và bảng dưới vẫn dùng được', async ({ app, page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return type.startsWith('webgl') ? null : Reflect.apply(original, this, [type, ...rest]);
      } as typeof original;
    });
    await page.goto('/');
    await expect(page.locator('main').getByRole('alert')).toContainText('không có hình 3D');
    await expect(app.dock).toBeVisible();
    await expect(app.controls).toBeVisible();
    await page.getByRole('banner').getByRole('button', { name: 'Giới thiệu', exact: true }).click();
    await expect(app.window('Giới thiệu')).toBeVisible();
  });
});

test.describe('mất mạng khi tải một phần', () => {
  test.use({ allowedErrors: /Failed to load resource|dynamically imported module/ });
  test('tệp của một cửa sổ không tải được thì chỉ cửa sổ đó báo lỗi', async ({ app, page }) => {
    await page.route('**/assets/ReportWindow-*.js', (route) => route.abort());
    await app.open();
    await page.getByRole('button', { name: 'Xem và xuất báo cáo' }).click();
    const window = app.window('Báo cáo');
    await expect(window.getByRole('alert')).toContainText('Không hiển thị được phần này.');
    await expect(window.getByRole('button', { name: 'Tải lại trang' })).toBeVisible();
    await window.getByRole('button', { name: 'Đóng Báo cáo' }).click();
    await app.loadScenario('Chở vơi, còn nhiều chỗ trống');
  });

  test('Worker không tải được thì vẫn tính trên luồng chính', async ({ app, page }) => {
    let blocked = 0;
    await page.route('**/assets/stability.worker-*.js', (route) => { blocked += 1; return route.abort(); });
    await app.open();
    await app.loadScenario('Phương án chuẩn, cân bằng theo cảng dỡ');
    await expect(app.reading('GZ lớn nhất')).toHaveText(/\d+,\d{2} m ở/);
    expect(blocked).toBeGreaterThan(0);
  });
});
