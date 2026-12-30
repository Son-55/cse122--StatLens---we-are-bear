# 09 — Xây dựng Bộ dữ liệu mẫu (`teacher/dataset-builder.html`)

- **Tệp giao diện:** `pages/teacher/dataset-builder.html` (script: `js/pages/teacher-dataset-builder.js`, module: `js/modules/calculator.js`, `js/modules/charts.js`, style: `css/teacher.css`)
- **Vai trò:** Giảng viên
- **CRUD / Trạng thái:** C/R/U (Tạo, sửa, tìm kiếm/lọc và chuyển trạng thái `active` / `archived` cho entity `datasets`; nhập nhanh từ CSV và xem trước Histogram + ngoại lai IQR)
- **Trạng thái thiết kế:** Thiết kế mục tiêu — sẽ hiện thực ở Giai đoạn 3

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Giúp Giảng viên tạo và quản lý các bộ số liệu mẫu gắn ngữ cảnh thực tế CNTT (độ trễ API, điểm thi, chiều cao...) để sinh viên chọn trực tiếp trên Máy tính thống kê (`stats-calculator.html`).
- Tự động tính xem trước $n, \bar{x}, s$, vẽ **Histogram SVG** và cảnh báo **giá trị ngoại lai theo quy tắc $1,5 \times IQR$** ngay khi giảng viên gõ số hoặc tải tệp `.csv`.
- **Vấn đề đề tài liên quan (`detai.md`):** **P2** và **P3** (chuẩn bị bộ dữ liệu mẫu nhất quán, kiểm chứng được ngay khi tạo).

## 2. Wireframe ASCII

### Desktop (≥ 1024px — Form + Nhập CSV + Histogram IQR trái | Danh sách lọc phải)
```text
+----------------------------------------------------------------------------------+
| Teacher Workspace > Học liệu > Xây dựng Bộ dữ liệu mẫu                           |
+----------------------------------------------------------------------------------+
| TẠO / SỬA BỘ DỮ LIỆU (50% Trái)      | DANH SÁCH BỘ DỮ LIỆU (50% Phải)           |
| +----------------------------------+ | +---------------------------------------+ |
| | Tên bộ dữ liệu | Đơn vị đo (ms)  | | | [🔍 Tìm bộ dữ liệu] [Hoạt động/Lưu v] | |
| | Mô tả ngữ cảnh                   | | | +-----------------------------------+ | |
| | Giá trị số (; hoặc xuống dòng)   | | | | Độ trễ API (ms)        [Hoạt động]| | |
| | [📂 Nhập từ tệp .CSV / .TXT]     | | | | n=20 · x̄=142.5 · s=18.3           | | |
| | +------------------------------+ | | | | [Sửa] [Lưu trữ]                   | | |
| | | XEM TRƯỚC THỐNG KÊ & IQR     | | | | +-----------------------------------+ | |
| | | n=12 · x̄=168.4 · s=4.8       | | | | +-----------------------------------+ | |
| | | [Biểu đồ cột Histogram SVG]  | | | | | Điểm thi 65CNTT1         [Lưu trữ]| | |
| | | ⚠ Ngoại lai IQR: 210 (1 giá) | | | | | n=30 · x̄=7.4 · s=1.2              | | |
| | +------------------------------+ | | | | [Sửa] [Khôi phục]                 | | |
| | [Lưu bộ dữ liệu] [Tạo mới]       | | | +-----------------------------------+ | |
| +----------------------------------+ | +---------------------------------------+ |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
+-----------------------------+
| Xây dựng Bộ dữ liệu mẫu     |
| Tên | Đơn vị | Mô tả        |
| Giá trị số + [📂 Nhập CSV]  |
| [Preview Histogram & IQR]   |
| [   Lưu bộ dữ liệu       ]  |
+-----------------------------+
| Danh sách bộ dữ liệu        |
| [🔍 Tìm...] [Trạng thái v]  |
| +-------------------------+ |
| | Độ trễ API [Hoạt động]  | |
| | n=20 · x̄=142.5 · s=18.3 | |
| | [Sửa]         [Lưu trữ] | |
| +-------------------------+ |
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Form tạo/sửa + nạp CSV | `<section>`, `<form id="ds-form" novalidate>`, `<input type="file" accept=".csv,.txt">` | `datasets` (`id`, `name`, `unit`, `description`, `values[]`, `status`: `active` \| `archived`, `createdBy`) |
| Khung xem trước Histogram & IQR | `<aside class="ds-preview">`, `<svg>` | Tính trực tiếp bằng `parseNumbers`, `describe` (`calculator.js`) và `renderBarChartSvg` (`charts.js`) |
| Bộ lọc & danh sách bộ dữ liệu | `<section>`, `<input type="search">`, `<select>`, `<article>` | `datasets[]` lọc theo tên/mô tả và `status` (`all` \| `active` \| `archived`) |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton 3 dòng khi gọi `api.list('datasets')`.
- **Rỗng:** Khi chưa có bộ dữ liệu hoặc lọc không ra → `renderEmpty`.
- **Lỗi & Validation:** `renderError` kèm nút **"Thử lại"**; tên tối thiểu 3 ký tự, cần ít nhất 3 số hợp lệ (`parseNumbers`), báo lỗi định dạng CSV nếu file không chứa số.
- **Thành công & Trạng thái nghiệp vụ:** Phân biệt badge `Hoạt động` (`active`) và `Lưu trữ` (`archived` — dùng thay cho xóa cứng theo quy tắc nghiệp vụ `detai.md` §9); nút chuyển nhanh `Lưu trữ` ↔ `Khôi phục`.

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Desktop chia 2 cột 50/50; Tablet/Mobile xếp dọc form trước, danh sách sau.
- **a11y:** Mọi ô nhập có `<label>` và `aria-describedby` nối tới `.field-error`; vùng cảnh báo ngoại lai có `aria-live="polite"`.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Thêm nút **"Tải bộ số liệu mẫu ngẫu nhiên (15 số)"** bên cạnh ô nhập giá trị trong `teacher-dataset-builder.js` để xem Histogram và chỉ số $n, \bar{x}, s$ cập nhật tức thì rồi commit.
