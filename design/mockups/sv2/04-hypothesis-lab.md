# 04 — Phòng Lab Kiểm định giả thuyết 5 bước (`hypothesis-test.html`)

- **Tệp giao diện:** `pages/student/hypothesis-test.html` (script: `js/pages/student-hypothesis-test.js`, module: `js/modules/hypothesis-engine.js`, style: `css/charts.css`, `css/teacher.css`)
- **Vai trò:** Sinh viên
- **CRUD / Trạng thái:** C/R (Làm bài 5 bước chấm tự động, tự lưu nháp `localStorage`, nộp bài vào `submissions`, xem lịch sử bài nộp & điểm GV)
- **Trạng thái thiết kế:** Thiết kế mục tiêu — sẽ hiện thực ở Giai đoạn 4

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Giúp sinh viên thực hành trọn vẹn quy trình kiểm định giả thuyết **5 bước chuẩn Bài 11–12** trên 6 dạng bài (`mean_z`, `mean_t`, `prop_1`, `mean_diff_z`, `mean_diff_t_pooled`, `prop_diff`), chấm tự động từng bước và quan sát trực quan **miền bác bỏ $W_\alpha$ + vị trí thống kê quan sát** bằng đồ thị SVG ngay cạnh lời giải.
- Tích hợp trợ lý diễn giải p-value đời thường (quy tắc JS) và nộp bài cho Giảng viên chấm kèm nhận xét.
- **Vấn đề đề tài liên quan (`detai.md`):** **P2** (kiểm chứng tính toán z/t-score, p-value), **P3** (theo dõi rõ 5 bước suy luận) và **P4** (kết quả số + đồ thị cùng lúc).

## 2. Wireframe ASCII

### Desktop (≥ 1024px — Stepper 5 bước trái + Đồ thị miền bác bỏ SVG sticky phải)
```text
+----------------------------------------------------------------------------------+
| [SL StatLens Learn]   Bảng ĐK | Bài giảng | [Bài tập*] | Mini Game | Công cụ v   |
+----------------------------------------------------------------------------------+
| Bài tập kiểm định giả thuyết (5 bước chấm ngay)               [Đã nộp 3/13 bài]  |
| Tiến độ luyện tập: [=====>......................] 23%                            |
+----------------------------------------------------------------------------------+
| DANH SÁCH BÀI (Trái) | STEPPER 5 BƯỚC (Giữa)           | ĐỒ THỊ MIỀN BÁC BỎ SVG  |
| +------------------+ | +-----------------------------+ | +---------------------+ |
| | [Tất cả 6 dạng v]| | | #1. Kiểm định TB (mean_z)   | | | Đường cong Chuẩn /t | |
| | [Tất cả TT     v]| | | [B1✓][B2✓][B3•][B4 ][B5 ]   | | |    /\               | |
| | +--------------+ | | | Đề bài (KaTeX) + tham số    | | |   /  \   [W_alpha]  | |
| | |*#1. TB 1 mẫu*| | | | Bước 3: Tính giá trị Z_qs   | | | _/____\__|||||||_   | |
| | | Tự chấm 8/10 | | | | [Nhập số...] [Kiểm tra B3]  | | |         ^ Z_qs      | |
| | +--------------+ | | | Bước 4 (khóa) / Bước 5      | | | p-value = 0.0124    | |
| | | #2. Tỷ lệ... | | | | [Nộp bài cho GV] [Làm lại]  | | +---------------------+ |
| +------------------+ | +-----------------------------+ | | 💡 Diễn giải p-val  | |
|                      |                                 | | [Chấp nhận / Sửa]   | |
|                      |                                 | +---------------------+ |
+----------------------------------------------------------------------------------+
| Lịch sử bài kiểm định đã nộp: [Bảng: Bài | Thống kê | Tự chấm | TT | Điểm GV]    |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
+-----------------------------+
| Bài tập kiểm định (3/13)    |
| [====>................] 23% |
+-----------------------------+
| [Lọc 6 dạng v] [Trạng thái] |
| [Chọn bài: #1. TB 1 mẫu  v] |
+-----------------------------+
| [B1✓][B2✓][B3•][B4][B5]     |
| Đề bài (KaTeX)...           |
| Bước 3: Tính Z_qs           |
| [Nhập giá trị...]           |
| [    Kiểm tra Bước 3     ]  |
+-----------------------------+
| [Đồ thị SVG miền bác bỏ]    |
| [💡 Diễn giải p-value]      |
+-----------------------------+
| Bài đã nộp (cuộn ngang)     |
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Thanh tiến độ bài tập | `<section class="card">` | `exercises[]` (`id`, `status`), `submissions[]` (`userId`, `exerciseId`) |
| Cột danh sách & lọc | `<aside>`, `<select>`, `<button class="ht-item">` | `exercises[]` (`id`, `title`, `testType`, `lessonId`, `alpha`), `TEST_TYPES` (`hypothesis-engine.js`) |
| Khung làm bài 5 bước | `<section id="ht-workspace">`, `<ol class="ht-stepper">`, `<form>` | `solveTest(ex)`, `buildStepQuestions(ex, sol)`, `gradeStep(q, raw)`, nháp trong `localStorage` |
| Cột phải — Đồ thị SVG & AI p-value | `<aside class="ht-visual-panel">`, `<svg>` | `currentSol` (`statistic`, `criticalValue`, `pValue`, `tail`, `reject`), lưu nhận xét vào `aiTutorLogs` |
| Bảng bài đã nộp | `<section>`, `<table class="data-table">` | `submissions[]` (`exerciseId`, `computedStat`, `autoScore`, `status`: `pending` \| `passed` \| `failed`, `score`, `feedback`, `createdAt`) |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton khi tải `exercises` và `submissions` cùng KaTeX.
- **Rỗng:** Khi bộ lọc không có bài hoặc sinh viên chưa nộp bài nào → `renderEmpty` kèm gợi ý thao tác.
- **Lỗi:** `renderError` kèm nút **"Thử lại"**; báo lỗi validation bằng toast nếu chưa chọn đáp án/chưa nhập số khi kiểm tra bước.
- **Thành công & Trạng thái nghiệp vụ:** Khóa/mở từng bước `1 → 5` (`locked` / `current` / `ok` / `bad`), tính điểm tự chấm `autoScore` (0–10), hiển thị badge bài nộp `Đang chờ` (`pending`), `Đạt` (`passed`), `Chưa đạt` (`failed`).

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Desktop bố cục 3 vùng (danh sách trái + stepper giữa + đồ thị SVG sticky phải); Tablet/Mobile xếp dọc theo thứ tự chọn bài → làm từng bước → xem đồ thị miền bác bỏ → bảng lịch sử cuộn ngang.
- **a11y:** Radio nhóm `name="step-N"` có `<label>`, nút lọc có `aria-label`, trạng thái đúng/sai không chỉ dựa vào màu mà kèm biểu tượng `✓` / `✗`.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Thêm nút **"Tải lại nháp / Xóa nháp bài này"** hoặc đổi ngưỡng hiển thị badge điểm tự chấm `≥ 8/10` sang màu thành công rồi chạy thử một bài kiểm định hoàn chỉnh và commit.
