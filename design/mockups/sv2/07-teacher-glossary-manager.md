# 07 — Quản lý Từ điển Smart Wiki (`teacher/glossary-manager.html`)

- **Tệp giao diện:** `pages/teacher/glossary-manager.html` (script: `js/pages/teacher-glossary-manager.js`, style: `css/teacher.css`, `css/wiki-glossary.css`)
- **Vai trò:** Giảng viên
- **CRUD / Trạng thái:** C/R/U/D (Thêm, đọc, sửa, xóa thuật ngữ Smart Wiki trong entity `glossary`, kiểm tra trùng `id`/alias, chọn `anchorId` từ danh mục mục bài giảng thật)
- **Trạng thái thiết kế:** Thiết kế mục tiêu — sẽ hiện thực ở Giai đoạn 3

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Giúp Giảng viên quản lý tập trung 40–55 thuật ngữ Smart Wiki trên giao diện **2 cột Master–Detail**: bên trái là danh sách lọc theo Bài 1–14, bên phải là biểu mẫu biên tập kèm **khung xem trước trực tiếp Popover Card** (hiển thị KaTeX).
- Thay thế ô nhập tay `anchorId` dễ sai chính tả bằng dropdown chọn trực tiếp từ 39 mục trong `lessons[]`.
- **Vấn đề đề tài liên quan (`detai.md`):** **P3** và **P4** (chuẩn hóa hệ thống thuật ngữ tra cứu tại chỗ không đứt mạch đọc).

## 2. Wireframe ASCII

### Desktop (≥ 1024px — Danh sách lọc trái | Form + Preview Popover phải)
```text
+----------------------------------------------------------------------------------+
| Teacher Workspace > Học liệu > Quản lý Từ điển Smart Wiki    [+ Thêm thuật ngữ]  |
+----------------------------------------------------------------------------------+
| DANH SÁCH THUẬT NGỮ (45% Trái)      | BIÊN TẬP & XEM TRƯỚC POPOVER (55% Phải)    |
| +---------------------------------+ | +----------------------------------------+ |
| | [🔍 Tìm thuật ngữ...] [Bài 1-14v]| | | Sửa thuật ngữ: Phương sai (phuong-sai) | |
| | Tổng: 40 thuật ngữ              | | | Slug: [phuong-sai] | Bài: [Bài 5    v] | |
| | +-----------------------------+ | | | Tên: [Phương sai]  | Alias: [D(X),Var] | |
| | |*phuong-sai*   [Bài 5]       | | | | Anchor ID: [bai-5-5-2 (5.2 Phương..)v] | |
| | | Phương sai — Đo độ phân tán | | | | Công thức LaTeX: [D(X) = E(X^2) - ...] | |
| | +-----------------------------+ | | | Giải thích ngắn: [Textarea...]         | |
| | | ky-vong       [Bài 5]       | | | | Ví dụ thực tế:   [Textarea...]         | |
| | | Kỳ vọng — Giá trị TB...     | | | | Liên quan: [ky-vong, do-lech-chuan]    | |
| | +-----------------------------+ | | | [Lưu thuật ngữ] [Xóa]                  | |
| | | quy-tac-bayes [Bài 2]       | | | +----------------------------------------+ |
| +---------------------------------+ | | XEM TRƯỚC POPOVER SMART WIKI           | |
|                                     | | [Phương sai] [Bài 5]                   | |
|                                     | | Giải thích đời thường + KaTeX D(X)...  | |
|                                     | +----------------------------------------+ |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
+-----------------------------+
| Quản lý Từ điển Smart Wiki  |
| [+ Thêm thuật ngữ]          |
| [🔍 Tìm...]  [Tất cả bài v] |
+-----------------------------+
| +-------------------------+ |
| | phuong-sai      [Bài 5] | |
| | Phương sai — Đo độ...   | |
| | [Sửa]            [Xóa]  | |
| +-------------------------+ |
| (Bấm Sửa/Thêm mở Modal Form |
|  kèm xem trước Popover)     |
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Thanh phụ Teacher Workspace | `<nav class="teacher-subnav">` | Teacher Workspace |
| Cột trái — Bộ lọc & Danh sách | `<aside>`, `<input type="search">`, `<select>`, `<ul class="gm-list">` | `glossary[]` (`id`, `term`, `lessonId`, `shortDesc`, `aliases[]`) |
| Cột phải — Form biên tập | `<section>`, `<form id="gm-form" novalidate>`, `<select>` | `glossary` (`id`, `term`, `lessonId`, `lessonTitle`, `aliases`, `shortDesc`, `formula`, `example`, `anchorId`, `relatedIds`); `lessons[].sections[]` (`anchorId`, `title`) cho dropdown chọn `anchorId` |
| Khung xem trước Popover | `<aside class="wiki-popover-preview">` | Render trực tiếp từ dữ liệu form + KaTeX |
| Hộp thoại xác nhận xóa | `<dialog>` (`confirmDialog` từ `ui.js`) | Gọi `api.remove('glossary', id)` |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton khi tải song song `glossary` và `lessons`.
- **Rỗng:** Khi không có thuật ngữ khớp bộ lọc → `renderEmpty` kèm nút đặt lại tìm kiếm.
- **Lỗi & Validation:** `renderError` kèm nút **"Thử lại"**; kiểm tra slug regex `/^[a-z0-9-]+$/`, chống trùng `id`/alias, tên ≥ 2 ký tự, giải thích ≥ 10 ký tự, báo lỗi đỏ từng trường (`setFieldError`).
- **Thành công:** Toast xác nhận sau khi thêm/cập nhật/xóa thuật ngữ; danh sách và khung xem trước Popover cập nhật ngay.

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Desktop chia 2 cột Master–Detail; Mobile hiển thị danh sách thẻ và mở form biên tập dạng modal/sheet để dễ thao tác.
- **a11y:** Trường lỗi liên kết qua `aria-describedby`, đóng modal/dialog bằng `Esc`, focus tự chuyển vào ô nhập đầu tiên khi mở form thêm mới.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Thêm bộ đếm ký tự trực tiếp bên dưới ô **"Giải thích đời thường (1–2 câu)"** (cảnh báo nếu > 180 ký tự để Popover không bị quá dài) trong `teacher-glossary-manager.js`, chạy thử và commit.
