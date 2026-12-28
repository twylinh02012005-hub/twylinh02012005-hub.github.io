import { expect, test } from './support/app';

test('mở trang: tàu chạy dằn, có hình 3D và số liệu', async ({ app, page }) => {
  await app.open();
  await expect(page).toHaveTitle(/Tính ổn định/);
  await app.expectCargo({ short: 0, long: 0 });
  await expect(app.scenarioSelect).toHaveValue('ballast');
  expect(await app.readNumber('Lượng chiếm nước')).toBeGreaterThan(1000);
  expect(await app.readNumber('KM ngang')).toBeGreaterThan(0);
  await expect(app.reading('GM chưa hiệu chỉnh')).toHaveText(/^\d+,\d{2} m$/);
});

test('đường dẫn lạ quay về trang chính', async ({ app, page }) => {
  await app.open('/khong-co-trang-nay');
  await expect(page).toHaveURL('/');
});
