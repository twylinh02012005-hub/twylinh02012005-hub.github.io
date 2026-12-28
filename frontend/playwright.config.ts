import { defineConfig } from '@playwright/test';

const PORT = 4173;
const CI = !!process.env.CI;
/** Đặt E2E_URL để kiểm một trang đang chạy sẵn, không build lại. */
const URL = process.env.E2E_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'e2e',
  // Không đặt .spec/.test: vitest cũng nhặt các tên đó.
  testMatch: '*.e2e.ts',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  // Mỗi trang dựng tàu và tính KN mất vài giây CPU. Ở máy cá nhân chỉ mở một trang mỗi lúc để không làm treo máy;
  // máy khỏe thì thêm --workers=4.
  workers: CI ? 2 : 1,
  // Rộng hơn nhiều so với bình thường (4–10 s) vì máy bận có lúc khựng nửa phút khi mở trang.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: URL,
    browserName: 'chromium',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    // Ghi trace làm mỗi test chậm gấp đôi, nên chỉ ghi ở lần chạy lại trên CI. Ở máy: thêm --trace on khi cần soi lỗi.
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // WebGL phần mềm: máy cá nhân và CI chạy giống nhau, không cần card đồ họa.
    // Ghép trang bằng CPU thường thay vì qua WebGL phần mềm: tốn khoảng 1/6 CPU lúc mở trang.
    launchOptions: { args: ['--enable-unsafe-swiftshader', '--disable-gpu-compositing'] },
  },
  projects: [
    { name: 'desktop', testIgnore: 'mobile.e2e.ts', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', testMatch: 'mobile.e2e.ts', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: process.env.E2E_URL ? undefined : {
    // Không dùng `npm run build`: lệnh đó ghi vào ../docs, thư mục đang xuất bản lên GitHub Pages.
    command: `npx vite build --outDir dist --emptyOutDir && npx vite preview --outDir dist --port ${PORT} --strictPort`,
    port: PORT,
    timeout: 180_000,
    // Chạy lại bản build cũ sẽ kiểm nhầm mã cũ.
    reuseExistingServer: false,
  },
});
