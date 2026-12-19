# Kế hoạch chỉnh sửa mã nguồn · Tính ổn định

> Trạng thái: đã thực hiện. Tài liệu mô tả kiến trúc đích và cách chuyển đổi.

## 1. Mục tiêu

| # | Yêu cầu | Cách thực hiện |
|---|---------|----------------|
| 1 | Xoá backend, dùng React hoàn toàn | Toàn bộ tính toán chuyển vào hook/thuật toán chạy trong trình duyệt; xoá `backend/` |
| 2 | Tailwind + Redux + Three.js cho phần đồ hoạ | Tailwind v4, Redux Toolkit, Three.js thô trong hook riêng |
| 3 | Phương trình và số dùng KaTeX | Component `Katex` + `FormulaCard`, render một lần bằng `useMemo` |
| 4 | Popup cài đặt thành cửa sổ riêng | `WindowLayer` + cửa sổ nổi kéo được, mỗi mục cài đặt là một cửa sổ |
| 5 | Tái sử dụng component/layout | UI kit (`Button`, `Card`, `Field`, `Slider`, `Switch`, `Select`, `SegmentedControl`), `MainLayout` |
| 6 | Tối ưu hiệu năng | Xem mục 5 |

## 2. Kiến trúc thư mục

```
frontend/
  src/
    app/            # store, typed hooks
    components/
      layout/       # Toolbar, Sidebar, Inspector, StatusBar
      math/         # Katex, FormulaCard
      three/        # ShipViewer
      ui/           # UI kit tái sử dụng
      windows/      # FloatingWindow, WindowLayer, registry, nội dung cài đặt
    features/       # Redux slices: settings, ship, hydro, windows
    hooks/          # thuật toán & vòng đời
    layouts/        # MainLayout
    pages/          # WorkspacePage
    routes/         # router
    services/       # thuật toán thuần (point cloud, hydrostatics, nạp GLB)
    styles/         # Tailwind + token
    theme/          # token giao diện
    types/          # kiểu dữ liệu dùng chung
    utils/          # toán, định dạng số
```

## 3. Luồng dữ liệu

```
GLB ──► mergePositionGeometry ──► sampleSurfacePoints ──► PointCloud
                                                      ├──► Three.js (Points)
                                                      └──► buildSectionTable ──► evaluateHydrostatics
                                                                                    │
Redux settings ───────────────────────────────────────────────────────────────────► └──► Redux hydro
Redux windows  ─────────────────────────────────────────────────────────────────────► WindowLayer
```

- **Redux** giữ dữ liệu tuần tự hoá được: cài đặt, metadata mô hình, kết quả thuỷ tĩnh, trạng thái cửa sổ.
- **Đám mây điểm** (`Float32Array`) giữ cục bộ trong hook, không đưa vào store để tránh cảnh báo
  non-serializable và tránh re-render toàn cây.

## 4. Thuật toán và hook riêng

| Hook | Trách nhiệm | Tối ưu |
|------|-------------|--------|
| `useShipPointCloud` | Nạp GLB một lần, gộp mesh, lấy mẫu lại khi đổi mật độ/seed/vỏ tàu | `useMemo` theo `geometry + tham số`; huỷ async khi unmount; giải phóng geometry |
| `useHydrostatics` | Dựng bảng tiết diện, tích phân theo mớn nước | `useDeferredValue` cho mớn nước; bảng tiết diện chỉ dựng lại khi đổi số lát cắt |
| `useStability` | GM, trạng thái ổn định, GZ xấp xỉ 10° | `useMemo` |
| `useShipViewer` | Toàn bộ vòng đời Three.js | Render theo nhu cầu, DPR ≤ 2, resize bằng `ResizeObserver`, dọn GPU |
| `useWindowDrag` | Kéo cửa sổ | Gộp cập nhật bằng `requestAnimationFrame` |
| `useAnimationFrame` | Vòng lặp RAF có delta | Chỉ chạy khi bật (tự xoay) |
| `useElementSize` | Kích thước phần tử | `ResizeObserver` |

Thuật toán thuần nằm trong `services/`:

- `pointCloud.ts`: gộp mesh chỉ giữ `position` (+ tag `part`), lấy mẫu theo diện tích tam giác,
  lọc vỏ tàu, tô màu theo chiều cao.
- `hydrostatics.ts`: bao lồi monotone chain, diện tích/trọng tâm/mô men quán tính đa giác,
  bảng tiết diện, tích phân thể tích − KB − BM − GM.
- `shipModel.ts`: nạp GLTF, thống kê đa giác/đỉnh, dispose texture/material.

## 5. Tối ưu hiệu năng

1. **Render theo nhu cầu**: Three.js chỉ vẽ khi OrbitControls đổi, resize hoặc cài đặt đổi.
   Vòng lặp RAF chỉ bật khi "tự xoay".
2. **Typed array**: đám mây điểm là `Float32Array`; một `BufferGeometry` duy nhất → một draw call.
3. **Giảm dữ liệu**: bỏ UV/normal/index khi gộp; chỉ giữ `position` + màu.
4. **Defer**: thanh trượt mật độ và mớn nước dùng `useDeferredValue`, UI phản hồi trước khi tính lại.
5. **Memo hoá selector**: `createSelector` cho danh sách cửa sổ mở.
6. **Chia bundle**: `three`, `katex`, `icons`, `react-vendor` thành chunk riêng (Vite `manualChunks`).
7. **Giải phóng tài nguyên**: geometry/material/texture/renderer được dispose khi unmount.
8. **Giới hạn DPR** ở 2, tránh vẽ thừa trên màn hình retina.
9. **KaTeX** render một lần cho mỗi công thức nhờ `useMemo`.

## 6. Mô hình tàu, vỏ trơn và cảng

- Nguồn mẫu: tàu container SV Feeder 1200 của Lasan Marine
  (`lasanmarine.com/cong-cu/mo-phong-xep-do-tau-container/`): Lpp 140 m, B 25 m,
  chiều sâu 14 m, mớn nước mùa hè 8,60 m, sức chở 1188 TEU. Tàu được dựng lại
  hoàn toàn bằng thủ tục trong Three.js (`services/containerShip.ts`), không dùng GLB.
- Vỏ tàu trơn bằng lofting (`services/hull.ts`): mặt cắt ngang nội suy mượt
  Catmull-Rom theo từng trạm, đối xứng hai mạn, có sheer boong, keel rise hai đầu,
  đuôi transom phẳng và màu sơn theo mớn nước thiết kế; kèm bulb mũi,
  chân vịt 5 cánh và bánh lái.
- Bố trí container theo mẫu: 8 bay 40 ft (02–30), 10 hàng ngang, hầm 4 tầng,
  trên boong tới 5 tầng (giảm tầng ở hai đầu và bay gần lầu cầu), màu theo cảng dỡ
  (Đà Nẵng xanh dương, Hải Phòng cam, Hồng Kông xanh lá).
- Đám mây điểm phân tích được lấy đều theo diện tích trên vỏ trơn mới;
  toạ độ trọng tâm đều: `p = (1 − √u)·A + √u(1 − v)·B + √u·v·C`.
- Cảng mô phỏng (`services/port.ts`): mặt nước theo mớn nước, cầu tàu có fender,
  bollard, dây buộc tàu, bãi container xếp tầng (instanced), nhà kho, cột đèn,
  khu công nghiệp phía sau (nhà máy, ống khói, bồn chứa, silo, tháp đuốc),
  vịnh phía sau với đê chắn sóng/hải đăng/đồi bờ đối diện, và hai cẩu giàn STS
  vàng có xe con chạy dọc cần cùng container treo.

## 7. Cửa sổ cài đặt

`windowCatalog` khai báo id, tiêu đề, vị trí mặc định; `windowsSlice` lưu `open/x/y/z`;
`windowRegistry` ánh xạ id → component. Thêm cửa sổ mới chỉ cần thêm một mục vào catalog và registry.
Kéo cửa sổ dùng pointer events + `requestAnimationFrame`, z-index tăng khi focus.
