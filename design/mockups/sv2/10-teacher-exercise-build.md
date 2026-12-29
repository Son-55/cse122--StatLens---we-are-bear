# 10 — Xây dựng Bài tập kiểm định 6 dạng (`teacher/exercise-build.html`)

- **Tệp giao diện:** `pages/teacher/exercise-build.html` (script: `js/pages/teacher-exercise-build.js`, module: `js/modules/hypothesis-engine.js`, style: `css/teacher.css`)
- **Vai trò:** Giảng viên
- **CRUD / Trạng thái:** C/R/U (Tạo/sửa/nhân bản/bật-tắt bài tập trong `exercises`, tự sinh ô tham số cho 6 dạng `TEST_TYPES`, xem trước lời giải 5 bước & đồ thị miền bác bỏ SVG)
- **Trạng thái thiết kế:** Thiết kế mục tiêu — sẽ hiện thực ở Giai đoạn 4

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Giúp Giảng viên tạo nhanh bài tập kiểm định giả thuyết cho đủ **6 dạng chuẩn Bài 11–12** (`mean_z`, `mean_t`, `prop_1`, `mean_diff_z`, `mean_diff_t_pooled`, `prop_diff`) bằng form tham số động tự ràng buộc toán học ($n \ge 2$, $\sigma > 0$, $0 < p_0 < 1$, $0 \le x \le n$).
- Xem trước trực tiếp lời giải 5 bước và đồ thị miền bác bỏ SVG do `solveTest(draft)` tính trước khi lưu vào `exercises`.
- **Vấn đề đề tài liên quan (`detai.md`):** **P3** (giao bài tập kiểm định có đáp án từng bước nhất quán, không sai sót số học).

## 2. Wireframe ASCII

### Desktop (≥ 1024px — Form tham số 6 dạng trái | Xem trước 5 bước + Danh sách lọc phải)
```text
+----------------------------------------------------------------------------------+
| Teacher Workspace > Học liệu > Xây dựng Bài tập Kiểm định (6 dạng)               |
+----------------------------------------------------------------------------------+
| FORM TẠO / SỬA ĐỀ (50% Trái)         | XEM TRƯỚC LỜI GIẢI & DANH SÁCH (50% Phải) |
| +----------------------------------+ | +---------------------------------------+ |
| | Dạng bài: [1 TB cỡ lớn (mean_z)v]| | | XEM TRƯỚC LỜI GIẢI 5 BƯỚC + ĐỒ THỊ    | |
| | Tiêu đề bài tập                  | | | B1: H0/H1 · B2: Chọn Z · B3: Z=2.50   | |
| | Đề bài chi tiết (hỗ trợ LaTeX)   | | | B4: |Z|>1.96 · B5: Bác bỏ H0          | |
| | Đối thuyết H1 [2 phía v] α [0.05]| | | [Đồ thị SVG mini miền bác bỏ W_alpha] | |
| | Tham số động (auto theo dạng):   | | +---------------------------------------+ |
| |  n=[36]  x̄=[172.5]  μ0=[170]     | | | DANH SÁCH BÀI TẬP (Lọc 6 dạng [v])    | |
| |  sd=[6]                          | | | +-----------------------------------+ | |
| | [🔍 Xem trước] [Lưu] [Tạo mới]   | | | | #1. Kiểm định TB   [Hoạt động]    | | |
| +----------------------------------+ | | | 1 TB (Z) · α=0.05 · stat=2.50     | | |
|                                      | | | [Sửa] [Nhân bản] [Vô hiệu hóa]    | | |
|                                      | | +-----------------------------------+ | |
|                                      | +---------------------------------------+ |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
+-----------------------------+
| Xây dựng Bài tập (6 dạng)   |
| Dạng bài [mean_z         v] |
| Tiêu đề · Đề bài (LaTeX)    |
| Đối thuyết H1 · Mức α       |
| Tham số động (n, x̄, μ0, sd) |
| [🔍 Xem trước] [Lưu bài tập]|
+-----------------------------+
| [Khung xem trước 5 bước+SVG]|
+-----------------------------+
| Danh sách bài tập [Lọc 6 v] |
| #1. Kiểm định TB [Hoạt động]|
| [Sửa] [Nhân bản] [Tắt]      |
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Form tạo/sửa đề 6 dạng | `<section>`, `<form id="ex-form" novalidate>`, `<div id="ex-dynamic-params">` | `TEST_TYPES` (`hypothesis-engine.js`: `label`, `shortLabel`, `lessonId`, `sectionKey`, `fields[]`), lưu vào `exercises` (`testType`, `title`, `prompt`, `alpha`, `tail`, `params`, `expected`, `source`, `status`) |
| Khung xem trước lời giải 5 bước & đồ thị | `<section id="ex-preview-box">`, `<svg>` | Tính bằng `solveTest(draft)` và `buildStepQuestions(draft, sol)` |
| Danh sách bài tập & lọc | `<section>`, `<select>`, `<article>` | `exercises[]` lọc theo `testType` (6 dạng) và `status` (`active` \| `disabled`) |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton khi gọi `api.list('exercises')`.
- **Rỗng:** Khi chưa có bài tập hoặc lọc không khớp → `renderEmpty`.
- **Lỗi & Validation:** Ràng buộc toán học theo từng dạng (`n ≥ 2`, `sd > 0`, `mean_t` yêu cầu `n < 30`, `0 < p0 < 1`, `0 ≤ x ≤ n`), hiển thị lỗi tại `#err-ex-params`.
- **Thành công & Trạng thái nghiệp vụ:** Phân biệt `Hoạt động` (`active`) và `Vô hiệu hóa` (`disabled` — ẩn khỏi trang sinh viên nhưng giữ lịch sử bài nộp); nút **"Nhân bản"** tạo nhanh đề tương tự.

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Desktop chia đôi 2 cột; Mobile xếp dọc Form → Xem trước → Danh sách bài tập.
- **a11y:** Mọi ô tham số sinh động đều có `<label for="p-...">`, `step` và `type="number"`; khung xem trước có `aria-live="polite"`.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Chọn dạng `prop_1` (1 tỷ lệ), nhập tham số kiểm định tỷ lệ click, bấm **"Xem trước lời giải"** để chứng minh máy tự tính $Z_{qs}$ và miền bác bỏ, sau đó thêm tùy chọn mức ý nghĩa `α = 0.005` vào dropdown `#ex-alpha` và commit.
