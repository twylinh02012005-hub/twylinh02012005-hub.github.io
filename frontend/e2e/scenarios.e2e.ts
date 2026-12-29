import { expect, test } from './support/app';

const RIGHT = [
  'Tàu chạy dằn, chưa có hàng',
  'Xếp cân bằng theo cảng dỡ',
  'Điều kiện tải giới hạn theo trọng tải',
  'Điều kiện tải giới hạn theo dung tích',
  'Điều kiện tải một phần',
  'Điều kiện gần toàn tải',
  'Điều kiện khai thác đa cảng',
  'Vào vùng nước ngọt',
  'Chuyến đi 3 cảng, dỡ tuần tự',
  'Phương án xếp dỡ hợp lý',
];
const WRONG = [
  'Sai: Trọng tâm quá cao, GM âm',
  'Sai: Lệch tải ngang, tàu nghiêng mạn phải',
  'Sai: Lệch tải dọc, tàu chúi mũi',
  'Sai: Mômen uốn vồng vượt giới hạn',
  'Sai: Hàng boong che tầm nhìn buồng lái',
  'Sai: Két dằn lưng chừng, mặt thoáng lớn',
];

test.beforeEach(({ app }) => app.open());

test('danh sách kịch bản chia đúng hai nhóm', async ({ app }) => {
  const group = (name: string) => app.scenarioSelect.locator(`optgroup[label="${name}"] option`);
  await expect(group('Phương án xếp dỡ')).toHaveText(RIGHT);
  await expect(group('Phương án sai, có cảnh báo')).toHaveText(WRONG);
});

// Nạp lần lượt trên cùng một trang: nhanh hơn mở lại trang, và kiểm luôn việc phương án mới thay hẳn phương án cũ.
test('mọi phương án đúng: nạp đủ hàng, không trượt mục nào', async ({ app }) => {
  test.slow();
  for (const title of RIGHT) {
    await test.step(title, async () => {
      const cargo = await app.loadScenario(title);
      expect(cargo.short + cargo.long > 0).toBe(title !== RIGHT[0]);
      await expect(app.controls.getByText(`Kịch bản gốc · ${title}`, { exact: true })).toBeVisible();
      await expect(app.controls.getByRole('alert')).toHaveCount(0);
      await expect(app.status).toHaveText(/Đạt các tiêu chí|ổn định khi nằm cầu|điểm cần lưu ý/);
    });
  }
});

test('mọi phương án sai: cảnh báo trước khi nạp và báo chưa đạt sau khi nạp', async ({ app }) => {
  test.slow();
  for (const title of WRONG) {
    await test.step(title, async () => {
      await app.scenarioSelect.selectOption({ label: title });
      await expect(app.controls.getByRole('alert')).toContainText('Phương án sai.');
      await app.loadScenario(title);
      await expect(app.status).toHaveText(/Chưa đạt [1-9]\d* mục kiểm tra/);
    });
  }
});

test('chọn Hầm hoặc Boong thì chỉ nạp vùng đó', async ({ app }) => {
  const title = 'Xếp cân bằng theo cảng dỡ';
  const total = await app.loadScenario(title);
  const parts = [];
  for (const [zone, note] of [['Hầm', 'chỉ hầm'], ['Boong', 'chỉ boong']]) {
    await app.button(zone).click();
    parts.push(await app.loadScenario(title));
    await expect(app.controls.getByText(`Kịch bản gốc · ${title} (${note})`)).toBeVisible();
  }
  expect(parts.every((part) => part.short + part.long > 0)).toBe(true);
  expect(parts[0].short + parts[1].short).toBe(total.short);
  expect(parts[0].long + parts[1].long).toBe(total.long);
});

test('chỉnh nước dằn thì ghi kịch bản đã điều chỉnh', async ({ app }) => {
  const title = 'Điều kiện tải một phần';
  await app.loadScenario(title);
  const origin = app.controls.getByText(`Kịch bản gốc · ${title}`);
  await expect(origin).not.toContainText('đã điều chỉnh');
  await app.readings.getByRole('slider', { name: 'Nước dằn' }).press('ArrowRight');
  await expect(origin).toContainText('(đã điều chỉnh)');
  await app.button('Hoàn tác').click();
  await expect(origin).not.toContainText('đã điều chỉnh');
});
