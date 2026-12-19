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

```bash
npm install
npm run dev
```

Build kiểm tra kiểu và đóng gói:

```bash
npm run build
```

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
