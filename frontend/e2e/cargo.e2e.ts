import { expect, test } from './support/app';

test.beforeEach(async ({ app }) => {
  await app.open();
  await app.instantCrane();
});

test('xếp một container theo cỡ, khối lượng và cảng đã chọn, rồi hoàn tác', async ({ app }) => {
  await expect(app.button('Hoàn tác')).toBeDisabled();
  await app.button('20 feet').click();
  await app.button('Hải Phòng').click();
  await app.controls.getByRole('slider', { name: 'Khối lượng' }).fill('21');
  await app.button('+ Xếp một container').click();
  await app.expectCargo({ short: 1, long: 0 });
  await expect(app.reading('Khối lượng hàng')).toHaveText('21 t');
  await expect(app.dock.getByRole('button', { name: /20′, 21 t, dỡ tại Hải Phòng$/ })).toHaveCount(1);

  await app.button('40 feet').click();
  await app.button('+ Xếp một container').click();
  await app.expectCargo({ short: 1, long: 1 });

  await app.button('Hoàn tác').click();
  await app.expectCargo({ short: 1, long: 0 });
  await expect(app.toast('Đã hoàn tác thao tác trước.')).toBeVisible();
  await app.button('Hoàn tác').click();
  await app.expectCargo({ short: 0, long: 0 });
});

test('sơ đồ bay: xếp, chọn, di chuyển rồi dỡ một container', async ({ app }) => {
  await app.showBay('14');
  await app.slot('130102').click();
  await app.expectCargo({ short: 0, long: 1 });
  // Container 40 ft mang số bay chẵn và chiếm cả hai nửa bay.
  await expect(app.slot('140102', '13')).toBeVisible();
  await expect(app.slot('140102', '15')).toBeVisible();

  await app.dock.getByRole('button', { name: 'Di chuyển', exact: true }).click();
  await app.slot('140102', '13').click();
  await expect(app.dock.getByText(/Đang chọn 14 01 02/)).toBeVisible();
  await app.slot('130202').click();
  await expect(app.slot('140202', '13')).toBeVisible();
  await expect(app.slot('140102', '13')).toHaveCount(0);
  await app.expectCargo({ short: 0, long: 1 });

  await app.dock.getByRole('button', { name: 'Dỡ', exact: true }).click();
  await app.slot('140202', '13').click();
  await app.expectCargo({ short: 0, long: 0 });
});

test('sơ đồ bay báo lý do khi ô không hợp lệ', async ({ app }) => {
  await app.showBay('14');
  await app.slot('130106').click();
  await expect(app.toast('Cần hai nửa bay trống cùng tầng và có đủ hàng đỡ bên dưới.')).toBeVisible();

  await app.slot('130102').click();
  await app.slot('130104').click();
  await app.expectCargo({ short: 0, long: 2 });
  await app.dock.getByRole('button', { name: 'Dỡ', exact: true }).click();
  await app.slot('140102', '13').click();
  await expect(app.toast('Dỡ hàng phía trên hoặc trên nắp hầm trước.')).toBeVisible();

  await app.dock.getByRole('button', { name: 'Xếp', exact: true }).click();
  await app.slot('130182').click();
  await app.expectCargo({ short: 0, long: 3 });
  await app.slot('130202').click();
  await expect(app.toast('Dỡ hàng trên nắp hầm của bay này trước.')).toBeVisible();

  await app.button('Hầm').click();
  // Đang chọn Hầm thì vùng boong không còn ô trống để bấm nhầm khi đã nạp phương án; tàu xếp tay vẫn hiện đủ ô.
  await app.slot('130282').click();
  await expect(app.toast(/Đang chọn xếp vào hầm/)).toBeVisible();
  await app.expectCargo({ short: 0, long: 3 });
});

test('dỡ theo cảng rồi dỡ toàn bộ', async ({ app }) => {
  const start = await app.loadScenario('Xếp cân bằng theo cảng dỡ');
  await app.button('Dỡ').click();
  await app.button('Dỡ tại Đà Nẵng').click();
  await expect.poll(async () => { const c = await app.cargo(); return c.short + c.long; }).toBeLessThan(start.short + start.long);
  const rest = await app.cargo();
  expect(rest.short + rest.long).toBeGreaterThan(0);
  await expect(app.dock.getByRole('button', { name: /dỡ tại Đà Nẵng/ })).toHaveCount(0);

  await app.button('Dỡ tại Đà Nẵng').click();
  await expect(app.toast('Trên tàu không có hàng dỡ tại Đà Nẵng.')).toBeVisible();

  await app.button('Dỡ toàn bộ hàng').click();
  await app.expectCargo({ short: 0, long: 0 });
  await app.button('Hoàn tác').click();
  await app.expectCargo(rest);
});

test('sơ đồ xếp dỡ theo cảng: bấm ô để xếp và dỡ', async ({ app }) => {
  await app.button('Chọn vị trí trên sơ đồ').click();
  const plan = app.window('Sơ đồ xếp dỡ theo cảng');
  const cell = plan.getByRole('img', { name: 'Sơ đồ xếp dỡ theo cảng' }).locator('rect').nth(35);
  await cell.click();
  await app.expectCargo({ short: 0, long: 1 });
  await expect(plan.getByText('1T · 14t')).toBeVisible();
  await plan.getByRole('button', { name: 'Dỡ hàng', exact: true }).click();
  await cell.click();
  await app.expectCargo({ short: 0, long: 0 });
  await cell.click();
  await expect(app.toast('Ô này không có hàng để dỡ.')).toBeVisible();
});

test('mặt cắt bay: chọn container để xem vị trí rồi dỡ', async ({ app }) => {
  await app.button('+ Xếp một container').click();
  await app.expectCargo({ short: 0, long: 1 });
  const bays = await app.openFromDossier('Mặt cắt bay', 'Mặt cắt bay');
  await bays.getByRole('button', { name: /40′, 14 t/ }).first().click();
  await expect(bays.getByText('Container đang chọn')).toBeVisible();
  await bays.getByRole('button', { name: 'Dỡ container', exact: true }).click();
  await app.expectCargo({ short: 0, long: 0 });
  await expect(bays.getByText('Container đang chọn')).toHaveCount(0);
});
