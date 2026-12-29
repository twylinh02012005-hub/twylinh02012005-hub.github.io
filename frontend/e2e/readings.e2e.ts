import { expect, test, toNumber } from './support/app';

test.beforeEach(({ app }) => app.open());

test('nước ngọt làm tàu chìm sâu hơn', async ({ app }) => {
  const before = await app.readNumber('Mớn tại LCF');
  const weight = await app.readNumber('Lượng chiếm nước');
  await app.controls.getByRole('combobox', { name: /Tỷ trọng/ }).selectOption('1');
  await expect.poll(() => app.readNumber('Mớn tại LCF')).toBeGreaterThan(before);
  expect(await app.readNumber('Lượng chiếm nước')).toBe(weight);
});

test('tăng nước dằn làm tàu nặng và chìm thêm, hoàn tác trả lại như cũ', async ({ app }) => {
  const ballast = app.readings.getByRole('slider', { name: 'Nước dằn' });
  const level = await ballast.inputValue();
  const before = await app.reading('Lượng chiếm nước').textContent();
  const draft = await app.readNumber('Mớn tại LCF');
  await ballast.fill('100');
  await expect(app.reading('Lượng chiếm nước')).not.toHaveText(before!);
  await expect.poll(() => app.readNumber('Mớn tại LCF')).toBeGreaterThan(draft);
  await app.button('Hoàn tác').click();
  await expect(ballast).toHaveValue(level);
  await expect(app.reading('Lượng chiếm nước')).toHaveText(before!);
});

test('độ sâu bến: nhận dấu phẩy, ép về giới hạn, cạn quá thì báo chạm đáy', async ({ app }) => {
  const depth = app.controls.getByRole('textbox', { name: /Độ sâu cầu bến/ });
  // Khoảng nước dưới ki trừ độ sâu bến không đổi khi chỉ đổi bến.
  const offset = await app.readNumber('Khoảng nước dưới ki') - toNumber(await depth.inputValue());
  const expectClearance = (berth: number) =>
    expect.poll(() => app.readNumber('Khoảng nước dưới ki')).toBeCloseTo(berth + offset, 1);
  await depth.fill('12,5');
  await depth.press('Enter');
  await expect(depth).toHaveValue('12,5');
  await expect(app.readings.getByText(/đáy bến sâu 12,5 m/)).toBeVisible();
  await expectClearance(12.5);

  await depth.fill('99');
  await depth.press('Enter');
  await expect(depth).toHaveValue('30');
  await expectClearance(30);

  await depth.fill('abc');
  await depth.press('Enter');
  await expect(depth).toHaveValue('30');

  await depth.fill('1');
  await depth.press('Enter');
  await expect(depth).toHaveValue('4');
  await expect(app.readings.getByText(/Tàu chạm đáy/).first()).toBeVisible();
  await expect(app.status).toContainText('Chưa đạt');
});

test('xếp hàng làm đổi đủ các nhóm số liệu', async ({ app }) => {
  const labels = ['Mớn tại LCF', 'KG', 'GM chưa hiệu chỉnh', 'Trọng tải (DWT)'];
  const before = await Promise.all(labels.map((label) => app.reading(label).textContent()));
  await app.loadScenario('Phương án chuẩn, cân bằng theo cảng dỡ');
  for (const [i, label] of labels.entries()) await expect(app.reading(label)).not.toHaveText(before[i]!);
});

test('thu gọn và mở lại một thẻ', async ({ app }) => {
  const fold = app.readings.getByRole('button', { name: 'Trọng lượng', exact: true });
  await fold.click();
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await expect(app.readings.getByText('Khối lượng hàng')).toHaveCount(0);
  await fold.click();
  await expect(app.readings.getByText('Khối lượng hàng')).toBeVisible();
});
