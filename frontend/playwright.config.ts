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
  // Cảnh 3D vẽ bằng CPU nên mỗi trang chiếm nhiều nhân; chạy quá nhiều trang cùng lúc sẽ quá giờ chờ.
  workers: CI ? 2 : '25%',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: URL,
    browserName: 'chromium',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
    // WebGL phần mềm: máy cá nhân và CI vẽ giống nhau, không cần card đồ họa.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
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
