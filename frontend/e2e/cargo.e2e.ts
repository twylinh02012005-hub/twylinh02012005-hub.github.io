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
  await app.button('Xếp một container').click();
  await app.expectCargo({ short: 1, long: 0 });
  await expect(app.reading('Khối lượng hàng')).toHaveText('21 t');
  await expect(app.dock.getByRole('button', { name: /20′, 21 t, dỡ tại Hải Phòng$/ })).toHaveCount(1);

  await app.button('40 feet').click();
  await app.button('Xếp một container').click();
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

  // Chọn Hầm thì ô trống trên boong ẩn đi, không bấm nhầm vùng được.
  await expect(app.slot('130282')).toBeVisible();
  await app.button('Hầm').click();
  await expect(app.slot('130282')).toHaveCount(0);
  await expect(app.slot('130202')).toBeVisible();
});

test('dỡ theo cảng rồi dỡ toàn bộ', async ({ app }) => {
  const start = await app.loadScenario('Xếp cân bằng theo cảng dỡ');
  await app.button('Dỡ').click();
  await expect(app.controls.getByRole('button', { name: /cảng khác/ })).toHaveCount(0);
  await app.button(/^Dỡ tại Đà Nẵng \([1-9]\d*\)$/).click();
  await expect.poll(async () => { const c = await app.cargo(); return c.short + c.long; }).toBeLessThan(start.short + start.long);
  const rest = await app.cargo();
  expect(rest.short + rest.long).toBeGreaterThan(0);
  await expect(app.dock.getByRole('button', { name: /dỡ tại Đà Nẵng/ })).toHaveCount(0);

  await expect(app.button('Dỡ tại Đà Nẵng (0)')).toBeDisabled();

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
  await app.button('Xếp một container').click();
  await app.expectCargo({ short: 0, long: 1 });
  const bays = await app.openFromDossier('Mặt cắt bay', 'Mặt cắt bay');
  await bays.getByRole('button', { name: /40′, 14 t/ }).first().click();
  await expect(bays.getByText('Container đang chọn')).toBeVisible();
  await bays.getByRole('button', { name: 'Dỡ container', exact: true }).click();
  await app.expectCargo({ short: 0, long: 0 });
  await expect(bays.getByText('Container đang chọn')).toHaveCount(0);
});

test('khối lượng ngẫu nhiên: khóa thanh trượt và xếp trong khoảng 4–28 t', async ({ app }) => {
  const weight = app.controls.getByRole('slider', { name: 'Khối lượng' });
  const random = app.controls.getByRole('checkbox', { name: 'Ngẫu nhiên mỗi lần xếp' });
  await random.check();
  await expect(weight).toBeDisabled();
  await app.button('Xếp một container').click();
  await app.expectCargo({ short: 0, long: 1 });
  const loaded = await app.readNumber('Khối lượng hàng');
  expect(loaded).toBeGreaterThanOrEqual(4);
  expect(loaded).toBeLessThanOrEqual(28);
  await random.uncheck();
  await expect(weight).toBeEnabled();
});

test('chế độ Quan sát ẩn nút xếp và mở được trạng thái tải; đổi cách tô màu', async ({ app }) => {
  await app.button('Quan sát').click();
  await expect(app.button('Xếp một container')).toHaveCount(0);
  await app.button('Xem trạng thái tải').click();
  const window = app.window('Ổn định khi xếp dỡ');
  await expect(window).toBeVisible();
  await window.getByRole('button', { name: 'Đóng Ổn định khi xếp dỡ' }).click();
  await app.button('Xếp').click();
  await expect(app.button('Xếp một container')).toBeVisible();

  await app.button('Khối lượng').click();
  await expect(app.controls.getByText(/Xanh nhạt → đỏ đậm/)).toBeVisible();
  await app.button('Cảng dỡ').click();
  await expect(app.controls.getByText(/Xanh nhạt → đỏ đậm/)).toHaveCount(0);
});

test('cảng dỡ: mặc định theo tuyến, chọn cảng khiến hàng bị đè thì sắp xếp lại và hoàn tác được', async ({ app }) => {
  await expect(app.button('Tự động theo tuyến')).toHaveAttribute('aria-pressed', 'true');
  await expect(app.button('Khác')).toHaveCount(0);
  await app.loadScenario('Xếp cân bằng theo cảng dỡ');
  await app.button('Xếp một container').click();
  const restow = app.button('Sắp xếp lại theo cảng dỡ');
  await expect(restow).toHaveCount(0);

  await app.controls.getByRole('button', { name: 'Hồng Kông', exact: true }).click();
  // Báo ngay lúc chọn cảng, trước khi xếp.
  await expect(app.controls.getByRole('note', { name: 'Container kế tiếp' })).toContainText(/Hồng Kông.*Sẽ đè lên \d+ container dỡ trước/);
  await app.button('Xếp một container').click();
  await expect(app.toast(/Hồng Kông đang nằm trên \d+ container dỡ trước/)).toBeVisible();
  const cargo = await app.cargo();
  await restow.click();
  await expect(app.toast(/Sắp xếp lại theo cảng dỡ: đổi chỗ \d+ container/)).toBeVisible();
  await app.expectCargo(cargo);
  await app.button('Hoàn tác').click();
  await expect(restow).toBeVisible();
});

test('container kế tiếp báo trước đúng cảng và đúng chỗ sẽ xếp', async ({ app }) => {
  const next = app.controls.getByRole('note', { name: 'Container kế tiếp' });
  for (let i = 0; i < 3; i += 1) {
    const [, port, bay, tier] = /kế tiếp: (.+), Bay (\d+), hầm, tầng (\d+)\./.exec((await next.textContent())!)!;
    await app.button('Xếp một container').click();
    await app.expectCargo({ short: 0, long: i + 1 });
    await app.showBay(bay);
    // Container vừa xếp được chọn sẵn trên sơ đồ bay.
    const chosen = app.dock.getByText(new RegExp(`Đang chọn ${bay} \\d\\d ${tier},`));
    await expect(chosen).toBeVisible();
    const code = /\d\d \d\d \d\d/.exec((await chosen.textContent())!)![0].replaceAll(' ', '');
    await expect(app.dock.getByRole('button', { name: new RegExp(`^${code}:.*dỡ tại ${port}$`) }).first()).toBeVisible();
  }
});

test('khối lượng: gõ số hoặc kéo thanh, giữ trong giới hạn của cỡ container', async ({ app }) => {
  const typed = app.controls.getByRole('textbox', { name: 'Khối lượng', exact: true });
  const slider = app.controls.getByRole('slider', { name: 'Kéo chọn khối lượng' });
  await typed.fill('21,5');
  await typed.press('Enter');
  await expect(slider).toHaveAttribute('aria-valuetext', '21,5 t');
  await slider.press('End');
  await expect(typed).toHaveValue('30,48');
  await slider.press('Home');
  await expect(typed).toHaveValue('3,8');
  await typed.fill('1');
  await app.button('20 feet').click();
  await expect(typed).toHaveValue('3,8');
  await typed.fill('1');
  await typed.press('Enter');
  await expect(typed).toHaveValue('2,3');
  await app.controls.getByRole('checkbox', { name: 'Ngẫu nhiên mỗi lần xếp' }).check();
  await expect(typed).toHaveCount(0);
  await expect(slider).toBeDisabled();
});

test('đổi cảng tàu đang cập: hành trình đổi theo, hàng cũ thành hàng quá cảnh, nạp kịch bản thì về Cát Lái', async ({ app }) => {
  const berth = app.controls.getByRole('combobox', { name: 'Cảng xếp' });
  const here = app.controls.getByRole('group', { name: 'Hành trình' }).locator('[aria-current="step"]');
  await expect(here).toHaveText('Cát Lái, tàu đang cập');
  await berth.selectOption('Singapore');
  await expect(here).toHaveText('Singapore, tàu đang cập');
  await app.button('Xếp một container').click();
  await berth.selectOption('Cái Mép');
  await app.button('Xếp một container').click();
  await app.expectCargo({ short: 0, long: 2 });
  await expect(app.controls.getByText('1 container trên tàu đã xếp từ cảng trước.')).toBeVisible();
  await app.dock.getByRole('button', { name: 'Trình tự', exact: true }).click();
  await expect(app.dock.getByText(/Hàng xếp tính tại Cái Mép.*Có 1 container quá cảnh/)).toBeVisible();
  await app.loadScenario('Xếp cân bằng theo cảng dỡ');
  await expect(berth).toHaveValue('Cát Lái');
  await app.button('Hoàn tác').click();
  await app.expectCargo({ short: 0, long: 2 });
  await expect(berth).toHaveValue('Cái Mép');
});

test('dỡ lần lượt theo tuyến; nằm cầu thì báo tàu ổn định, không báo cảnh báo', async ({ app }) => {
  await app.loadScenario('Xếp cân bằng theo cảng dỡ');
  await app.button('Nằm cầu').click();
  await app.button('Dỡ').click();
  for (const port of ['Đà Nẵng', 'Hải Phòng', 'Hồng Kông']) await app.button(`Dỡ cảng kế tiếp: ${port}`).click();
  await app.expectCargo({ short: 0, long: 0 });
  await expect(app.status).toContainText('Tàu ổn định khi nằm cầu');
  await expect(app.status).toContainText('Cần làm trước khi rời bến');
  await app.readings.getByRole('button', { name: 'Bơm nước dằn để ra biển' }).click();
  await expect(app.status).toContainText(/Đạt các tiêu chí/);
});
