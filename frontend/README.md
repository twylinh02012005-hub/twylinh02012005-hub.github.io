# Tính ổn định · Point Cloud Workbench

Ứng dụng React-only để dựng đám mây điểm từ mô hình tàu GLB và tính các đại lượng thuỷ tĩnh
(thể tích chiếm nước, KB, BM, GM…) ngay trong trình duyệt.

## Công nghệ

- React 19 + Vite + TypeScript
- Tailwind CSS v4
- Redux Toolkit + React Redux
- Three.js (render theo nhu cầu)
- KaTeX cho công thức

## Chạy

Cần Node 26 (xem `.nvmrc`; Node 22.22 trở lên và 24 cũng dùng được).

```bash
npm ci
npm run dev
```

- `npm ci` cài đúng phiên bản trong `package-lock.json`. Chỉ dùng `npm install <gói>` khi thêm hoặc nâng thư viện,
  rồi commit cả `package.json` và `package-lock.json`.
- Giữ TypeScript ở 6.0.x cho tới khi `typescript-eslint` hỗ trợ bản 7.

| Lệnh | Việc |
|------|------|
| `npm run check` | Kiểm tra kiểu, ESLint và unit test. Chạy trước khi commit |
| `npm run test:e2e` | Kiểm thử trên trình duyệt (Playwright) |
| `npm run build` | Kiểm tra kiểu và đóng gói vào `dist/` |
| `npm run preview` | Xem thử bản đóng gói |

## Triển khai

Mỗi lần push lên `main`, `.github/workflows/deploy.yml` kiểm tra, đóng gói và đăng lên GitHub Pages. Không commit bản đóng gói.
Kho phải đặt Settings → Pages → Source là **GitHub Actions**.

## Cấu trúc

Xem [`../docs/KE_HOACH_REFACTOR.md`](../docs/KE_HOACH_REFACTOR.md).

## Mô hình

Tàu container mẫu SV Feeder 1200 (theo [Lasan Marine](https://lasanmarine.com/cong-cu/mo-phong-xep-do-tau-container/))
được dựng hoàn toàn bằng thủ tục trong Three.js: vỏ loft trơn Lpp 140 m, B 25 m, D 14 m,
container 40 ft xếp theo bay/hàng/tầng với màu theo cảng dỡ.

## Ghi chú thuật toán

- Bảng tiết diện ngang được dựng một lần cho mỗi đám mây điểm + số lát cắt.
- Mỗi lát cắt: bao lồi 2D → diện tích, trọng tâm, mô men quán tính cấp 2.
- Tích phân theo mớn nước cho ∇, LCB, KB; `BM_T = I_T / ∇`; `GM = KB + BM_T − KG`.
- Đây là mô hình xấp xỉ phục vụ trực quan hoá, không thay thế tính toán hồ sơ ổn định đã được
  kiểm định.
