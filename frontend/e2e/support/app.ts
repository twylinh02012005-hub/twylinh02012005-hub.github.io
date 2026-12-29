import { test as base, expect, type Locator, type Page } from '@playwright/test';

export { expect };

/** Số viết kiểu Việt Nam: "1.234,5" → 1234.5. */
export const toNumber = (text: string) => Number(text.replace(/\./g, '').replace(',', '.'));
/** Số đầu tiên trong chuỗi. */
export const firstNumber = (text: string | null) => toNumber(/-?\d[\d.]*(,\d+)?/.exec(text ?? '')?.[0] ?? 'NaN');

export interface CargoCount { short: number; long: number }

/** Thao tác trên màn hình chính, chọn phần tử theo vai trò và nhãn mà người dùng thấy. */
export class App {
  readonly controls: Locator;
  readonly readings: Locator;
  readonly dock: Locator;
  readonly canvas: Locator;

  constructor(readonly page: Page) {
    this.controls = page.getByRole('complementary', { name: 'Bảng điều khiển' });
    this.readings = page.getByRole('complementary', { name: 'Trạng thái tải' });
    this.dock = page.getByRole('region', { name: 'Sơ đồ bay và tính toán' });
    this.canvas = page.locator('main canvas');
  }

  /** Mở trang và chờ có kết quả tính đầu tiên. */
  async open(path = '/') {
    await this.page.goto(path);
    await this.ready();
  }

  /** Cảnh 3D đã dựng và đã có kết quả tính. Khởi động nặng hơn mọi thao tác khác nên được chờ lâu hơn. */
  async ready() {
    await expect(this.canvas).toBeVisible({ timeout: 60_000 });
    await expect(this.status).toHaveText(/Đạt các tiêu chí|ổn định khi nằm cầu|điểm cần lưu ý|Chưa đạt/, { timeout: 30_000 });
  }

  /** Thẻ kết luận an toàn ở đầu bảng Trạng thái tải. */
  get status() {
    return this.readings.getByRole('status').first();
  }

  button(name: string | RegExp) {
    return this.controls.getByRole('button', { name, exact: true });
  }

  /** Thông báo ngắn ở cuối khung 3D. */
  toast(text: string | RegExp) {
    return this.page.locator('main').getByRole('status').filter({ hasText: text });
  }

  /** Giá trị của một dòng trong bảng Trạng thái tải. */
  reading(label: string) {
    return this.readings.locator('.reading').filter({ hasText: label }).first().locator('strong');
  }

  async readNumber(label: string) {
    return firstNumber(await this.reading(label).textContent());
  }

  /** Hàng trên tàu đúng như mong đợi và kết quả tính đã theo kịp số hàng đó. */
  async expectCargo({ short, long }: CargoCount) {
    await expect(this.reading('Container')).toHaveText(new RegExp(`^${short} × 20′, ${long} × 40′`));
    await expect(this.readings.getByText('Đang tính lại theo hàng mới…')).toHaveCount(0);
  }

  async cargo(): Promise<CargoCount> {
    const [, short, long] = /^(\d+) × 20′, (\d+) × 40′/.exec((await this.reading('Container').textContent()) ?? '')!;
    return { short: Number(short), long: Number(long) };
  }

  /** Tổng số container, khi cỡ 20 và 40 ft do danh sách hàng sinh ra. */
  async expectTotal(total: number) {
    await expect.poll(async () => { const { short, long } = await this.cargo(); return short + long; }).toBe(total);
    await expect(this.readings.getByText('Đang tính lại theo hàng mới…')).toHaveCount(0);
  }

  /** Cẩu xếp ngay, để test không phụ thuộc nhịp chuyển động của cẩu. */
  async instantCrane() {
    await this.button('Tức thời').click();
    await expect(this.button('Tức thời')).toHaveAttribute('aria-pressed', 'true');
  }

  get scenarioSelect() {
    return this.controls.getByRole('combobox', { name: 'Kịch bản' });
  }

  /** Số container ghi ở ô xem trước của kịch bản đang chọn. */
  async scenarioPreview(): Promise<CargoCount> {
    const text = (await this.controls.getByText(/Dằn \d+%/).textContent()) ?? '';
    const [, short, long] = /(\d+) × 20′ · (\d+) × 40′/.exec(text) ?? ['', '0', '0'];
    return { short: Number(short), long: Number(long) };
  }

  async loadScenario(title: string): Promise<CargoCount> {
    await this.scenarioSelect.selectOption({ label: title });
    const cargo = await this.scenarioPreview();
    await this.button('Nạp kịch bản').click();
    await this.expectCargo(cargo);
    return cargo;
  }

  window(title: string) {
    return this.page.getByRole('dialog', { name: title, exact: true });
  }

  /** Mở cửa sổ từ danh mục Hồ sơ trên thanh công cụ. */
  async openFromDossier(link: string, title: string) {
    const hub = this.window('Hồ sơ tàu');
    // Bấm lần nữa để đóng: cửa sổ vừa mở có thể che nút đóng của cửa sổ Hồ sơ.
    const toggle = this.page.getByRole('banner').getByRole('button', { name: 'Hồ sơ', exact: true });
    await toggle.click();
    await hub.getByRole('button', { name: link, exact: true }).click();
    await toggle.click();
    await expect(hub).toHaveCount(0);
    await expect(this.window(title)).toBeVisible();
    return this.window(title);
  }

  async dockTab(name: string) {
    const tab = this.dock.getByRole('button', { name, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
  }

  async showBay(bay: string) {
    await this.dock.getByRole('button', { name: bay, exact: true }).click();
  }

  /**
   * Một ô trên sơ đồ bay ở bảng dưới, mã `BBRRTT` với BB là bay 20 ft (01, 03, 05…).
   * Container 40 ft hiện ở cả hai nửa bay với cùng nhãn nên phải chỉ rõ nửa nào.
   */
  slot(code: string, half = code.slice(0, 2)) {
    const [bay, row, tier] = code.match(/../g)!;
    return this.dock.locator(`svg[aria-label="Bay ${half}"]`)
      .getByRole('button', { name: new RegExp(`^(${bay}${row}${tier}:|${bay} ${row} ${tier} )`) });
  }
}

interface Fixtures {
  app: App;
  /** Lỗi cố ý gây ra trong test; null thì mọi lỗi trong console đều làm test trượt. */
  allowedErrors: RegExp | null;
  /** Vẽ thật cảnh 3D. Chỉ bật cho test cần nhìn hình, vì vẽ bằng CPU mất vài giây mỗi khung. */
  draw3d: boolean;
}

/** Bỏ các lệnh tốn GPU. Cảnh, camera, cẩu và việc chọn ô vẫn chạy như thường, chỉ không có điểm ảnh. */
function skipDrawing() {
  const skipped = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements',
    'clear', 'clearBufferfv', 'blitFramebuffer', 'invalidateFramebuffer', 'generateMipmap'] as const;
  for (const name of skipped) Object.assign(WebGL2RenderingContext.prototype, { [name]: () => {} });
}

export const test = base.extend<Fixtures>({
  allowedErrors: [null, { option: true }],
  draw3d: [false, { option: true }],
  app: async ({ page, context, allowedErrors, draw3d }, use) => {
    if (!draw3d) await context.addInitScript(skipDrawing);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await use(new App(page));
    expect(errors.filter((text) => !allowedErrors?.test(text)), 'lỗi trong console').toEqual([]);
  },
});
