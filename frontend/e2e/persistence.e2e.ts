import { App, expect, test } from './support/app';

const openSaved = (count: number) => `Mở phương án (${count})`;

test('lưu, mở lại và xóa phương án', async ({ app, page }) => {
  await app.open();
  const cargo = await app.loadScenario('Chở vơi, còn nhiều chỗ trống');
  await app.button('Lưu phương án').click();
  await expect(app.toast('Đã lưu phương án')).toBeVisible();

  await app.button('Dỡ toàn bộ hàng').click();
  await app.expectCargo({ short: 0, long: 0 });
  await page.reload();
  await app.button(openSaved(1)).click();
  await app.button('Mở').click();
  await app.expectCargo(cargo);
  await expect(app.toast('Đã mở phương án')).toBeVisible();

  await app.button(openSaved(1)).click();
  await app.button(/^Xóa phương án /).click();
  await expect(app.controls.getByText('Chưa có phương án nào được lưu.')).toBeVisible();
  await page.reload();
  await expect(app.button(openSaved(0))).toBeVisible();
});

test('phương án không đạt được đánh dấu Sai khi lưu', async ({ app }) => {
  await app.open();
  await app.loadScenario('Sai: Hàng nặng trên boong, GM âm');
  await expect(app.status).toContainText('Chưa đạt');
  await app.button('Lưu phương án').click();
  await expect(app.toast('Cảnh báo')).toBeVisible();
  await app.button(openSaved(1)).click();
  await expect(app.controls.getByText(/^Sai: \d/)).toBeVisible();
});

test('tải lại trang giữ phần đang làm, mở trang mới thì tàu trống', async ({ app, page, context }) => {
  await app.open();
  const title = 'Ghé nhiều cảng, có hàng quá cảnh';
  const cargo = await app.loadScenario(title);
  const depth = app.controls.getByRole('textbox', { name: /Độ sâu cầu bến/ });
  await depth.fill('14');
  await depth.press('Enter');
  await page.reload();
  await expect(app.toast(`Đã mở lại phương án đang làm (${cargo.short + cargo.long} container).`)).toBeVisible();
  await app.expectCargo(cargo);
  await expect(depth).toHaveValue('14');
  await expect(app.controls.getByText(`Kịch bản gốc · ${title}`, { exact: true })).toBeVisible();

  const fresh = new App(await context.newPage());
  await fresh.open();
  await fresh.expectCargo({ short: 0, long: 0 });
});

test('dữ liệu lưu bị hỏng vẫn mở được trang', async ({ app, page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('tinh-on-dinh-plans', JSON.stringify([
      { name: 'Còn dùng được', containers: [], ballastFill: 0.5, density: 1.025 }, { name: 'Hỏng' }, 7,
    ]));
    sessionStorage.setItem('tinh-on-dinh-session', '{hỏng');
  });
  await app.open();
  await app.expectCargo({ short: 0, long: 0 });
  await app.button(openSaved(1)).click();
  await expect(app.controls.getByText('Bỏ qua 2 phương án đã lưu vì dữ liệu bị hỏng.')).toBeVisible();
  await expect(app.controls.getByText('Còn dùng được')).toBeVisible();
});
