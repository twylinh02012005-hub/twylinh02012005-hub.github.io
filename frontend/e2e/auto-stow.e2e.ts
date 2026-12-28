import { expect, test } from './support/app';

const PORTS = ['Đà Nẵng', 'Hải Phòng', 'Hồng Kông'];

test.beforeEach(async ({ app }) => {
  await app.open();
  await app.instantCrane();
});

test('xếp tự động theo danh sách hàng, rồi dỡ một cảng', async ({ app }) => {
  const window = await app.openFromDossier('Xếp tự động & bài học', 'Xếp dỡ tự động & bài học');
  for (const [i, count] of [30, 20, 10].entries()) {
    const input = window.getByRole('textbox', { name: `Số container đi ${PORTS[i]}` });
    await input.fill(String(count));
    await input.press('Enter');
  }
  await expect(window.getByText('Tổng 60 container')).toBeVisible();
  await window.getByRole('button', { name: 'Xếp hàng tự động' }).click();
  await app.expectTotal(60);
  await window.getByRole('button', { name: /Dỡ tại Đà Nẵng \(30\)/ }).click();
  await app.expectTotal(30);
  await expect(window.getByRole('button', { name: /Dỡ tại Đà Nẵng \(0\)/ })).toBeDisabled();
  await window.getByRole('button', { name: 'Về tàu dằn' }).click();
  await app.expectTotal(0);
});

test('khối lượng nhỏ nhất lớn hơn lớn nhất thì không cho xếp', async ({ app }) => {
  const window = await app.openFromDossier('Xếp tự động & bài học', 'Xếp dỡ tự động & bài học');
  const min = window.getByRole('textbox', { name: 'Khối lượng nhỏ nhất Đà Nẵng' });
  const before = await min.inputValue();
  await min.fill('30');
  await min.press('Enter');
  await expect(window.getByRole('alert')).toContainText('Đà Nẵng');
  await expect(window.getByRole('button', { name: 'Xếp hàng tự động' })).toBeDisabled();
  await min.fill(before);
  await min.press('Enter');
  await expect(window.getByRole('alert')).toHaveCount(0);
  await expect(window.getByRole('button', { name: 'Xếp hàng tự động' })).toBeEnabled();
});

test('danh sách vượt sức chứa thì báo số container để lại', async ({ app }) => {
  const window = await app.openFromDossier('Xếp tự động & bài học', 'Xếp dỡ tự động & bài học');
  const count = window.getByRole('textbox', { name: 'Số container đi Hải Phòng' });
  await count.fill('1000');
  await count.press('Enter');
  await expect(window.getByText('vượt mức tối đa, phần dư sẽ để lại')).toBeVisible();
  const total = Number(/Tổng ([\d.]+)/.exec((await window.getByText(/^Tổng [\d.]+ container/).textContent())!)![1].replace('.', ''));
  await window.getByRole('button', { name: 'Xếp hàng tự động' }).click();
  const notice = app.toast(/Đã xếp \d+ container, để lại \d+ container/);
  await expect(notice).toBeVisible();
  const [placed, left] = (await notice.textContent())!.match(/\d+/g)!.map(Number);
  expect(placed + left).toBe(total);
  await app.expectTotal(placed);
});

test('áp dụng bài học hiện nhiệm vụ và công thức', async ({ app }) => {
  const window = await app.openFromDossier('Xếp tự động & bài học', 'Xếp dỡ tự động & bài học');
  await expect(window.getByRole('button', { name: 'Áp dụng', exact: true })).toHaveCount(11);
  await window.getByRole('button', { name: 'Áp dụng', exact: true }).nth(1).click();
  await expect(window.getByRole('button', { name: 'Làm lại' })).toHaveCount(1);
  await expect(window.getByText('Nhiệm vụ')).toBeVisible();
  await expect(window.locator('.katex-display')).toBeVisible();
  await expect.poll(async () => { const { short, long } = await app.cargo(); return short + long; }).toBeGreaterThan(100);
  await expect(app.controls.getByText(/Kịch bản gốc · Xếp chuẩn theo cảng và khối lượng/)).toBeVisible();
});
