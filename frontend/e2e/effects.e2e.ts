import { expect, test } from './support/app';

const about = { name: 'Giới thiệu', exact: true };

test('cửa sổ có hiệu ứng mở và đóng, đóng xong thì gỡ hẳn khỏi trang', async ({ app, page }) => {
  await app.open();
  const shell = page.locator('section[aria-label="Giới thiệu"]');
  const animations: string[] = [];
  await page.exposeFunction('recordAnimation', (name: string) => { animations.push(name); });
  await page.evaluate(() => document.addEventListener('animationstart',
    (event) => (window as unknown as { recordAnimation: (name: string) => void }).recordAnimation(event.animationName)));
  const toggle = page.getByRole('banner').getByRole('button', about);
  await toggle.click();
  await expect(app.window('Giới thiệu')).toBeVisible();
  await toggle.click();
  // Ngay khi đóng thì trình đọc màn hình và chuột không còn thấy cửa sổ, dù hình còn mờ dần.
  await expect(shell).toHaveCount(0);
  await expect.poll(() => animations).toEqual(expect.arrayContaining(['window-in', 'window-out']));
});

test('mở và đóng liên tục không để sót cửa sổ', async ({ app, page }) => {
  await app.open();
  const toggle = page.getByRole('banner').getByRole('button', about);
  for (let i = 0; i < 7; i += 1) await toggle.click();
  await expect(app.window('Giới thiệu')).toBeVisible();
  await expect(page.locator('section[aria-label="Giới thiệu"]')).toHaveCount(1);
});

test.describe('giảm chuyển động', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('mọi hiệu ứng dừng ngay, thao tác vẫn chạy đủ', async ({ app, page }) => {
    await app.open();
    const toggle = page.getByRole('banner').getByRole('button', about);
    await toggle.click();
    await expect(app.window('Giới thiệu')).toBeVisible();
    const longest = await page.evaluate(() => Math.max(0, ...document.getAnimations().map((a) => Number(a.effect?.getComputedTiming().duration ?? 0))));
    expect(longest).toBeLessThan(1);
    await toggle.click();
    await expect(page.locator('section[aria-label="Giới thiệu"]')).toHaveCount(0);
    const fold = app.controls.getByRole('button', { name: 'Kịch bản', exact: true });
    await fold.click();
    await expect(app.scenarioSelect).toHaveCount(0);
    await fold.click();
    await expect(app.scenarioSelect).toBeVisible();
  });
});
