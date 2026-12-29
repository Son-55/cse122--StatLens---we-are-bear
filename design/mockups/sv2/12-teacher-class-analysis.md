# 12 — Phân tích năng lực lớp học (`teacher/class-analysis.html`)

- **Tệp giao diện:** `pages/teacher/class-analysis.html` (script: `js/pages/teacher-class-analysis.js`, module: `js/modules/charts.js`, style: `css/charts.css`, `css/teacher.css`)
- **Vai trò:** Giảng viên
- **CRUD / Trạng thái:** R (Tổng hợp KPI lớp từ `gameRuns`, `progress`, `quizQuestions`, `users`; biểu đồ hoàn thành 14 bài, bảng top 10 câu sai nhiều nhất, tỷ lệ dùng trợ giúp Mô phỏng/Bayes và xuất báo cáo CSV)
- **Trạng thái thiết kế:** Thiết kế mục tiêu — sẽ hiện thực ở Giai đoạn 4

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Giúp Giảng viên phát hiện nhanh bài giảng/chương nào lớp còn yếu thông qua **biểu đồ tiến độ 14 bài**, **top 10 câu hỏi sai nhiều nhất** từ `gameRuns.wrongQuestionIds` và **tỷ lệ sử dụng trợ giúp Mô phỏng / Gợi ý Bayes**.
- Bổ sung bộ lọc theo lớp (`65CNTT1` / `65CNTT2`), minh bạch nhãn dữ liệu mẫu (`isSampleData`) và nút **Xuất báo cáo CSV** để lưu trữ/chấm quá trình.
- **Vấn đề đề tài liên quan (`detai.md`):** **P3** và **P4** (đánh giá năng lực lớp học dựa trên dữ liệu thực hành).

## 2. Wireframe ASCII

### Desktop (≥ 1024px — KPI + Biểu đồ 14 bài + Top 10 câu sai + Xuất CSV)
```text
+----------------------------------------------------------------------------------+
| Teacher Workspace > Phân tích năng lực lớp     [Lớp: Tất cả v] [📥 Xuất CSV]     |
| [i] Có sử dụng dữ liệu lượt chơi mẫu (isSampleData)                              |
+----------------------------------------------------------------------------------+
| +---------------+ +---------------+ +---------------+ +------------------------+ |
| | Tổng lượt Game| | TB Mô phỏng   | | TB Gợi ý Bayes| | Điểm TB theo lớp       | |
| |      28       | |  1.45 / run   | |  1.12 / run   | | 65CNTT1: 185 | 2: 172  | |
| +---------------+ +---------------+ +---------------+ +------------------------+ |
+----------------------------------------------------------------------------------+
| SỐ SINH VIÊN HOÀN THÀNH THEO 14 BÀI (Biểu đồ cột SVG B1 -> B14)                  |
| |  █   █       █                                                                 |
| |  █   █   █   █   █   █   ▄   ▄   ▄   ▂   ▂   ▂   ▂   ▂                        |
| +------------------------------------------------------------------------------+ |
|   B1  B2  B3  B4  B5  B6  B7  B8  B9  B10 B11 B12 B13 B14                        |
+----------------------------------------------------------------------------------+
| TOP 10 CÂU HỎI SINH VIÊN SAI NHIỀU NHẤT (từ gameRuns.wrongQuestionIds)           |
| Mã câu   | Bài / Mục   | Đề bài                                    | Số lần sai  |
| q-2-4-01 | Bài 2 (2.4) | Một nhà máy có 3 máy B1, B2, B3...        | [ 9 lần ]   |
| q-11-2-1 | Bài 11(11.2)| Kiểm định trung bình mẫu nhỏ...           | [ 7 lần ]   |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
+-----------------------------+
| Phân tích năng lực lớp      |
| [Lớp: Tất cả v] [📥 CSV]    |
+-----------------------------+
| +-----------+ +-----------+ |
| | Runs: 28  | | Sim: 1.45 | |
| +-----------+ +-----------+ |
| +-----------+ +-----------+ |
| | Bayes:1.1 | | TB: 180   | |
| +-----------+ +-----------+ |
+-----------------------------+
| Biểu đồ 14 bài (SVG co giãn)|
+-----------------------------+
| Top 10 câu sai (cuộn ngang) |
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Thanh lọc lớp & Xuất CSV | `<div class="page-actions">`, `<select>`, `<button>` | Lọc `gameRuns[].className` (`65CNTT1`, `65CNTT2`), xuất CSV bằng Blob `text/csv;charset=utf-8` |
| Dải 4 KPI phân tích | `<section class="grid grid-4">`, `<article class="kpi-card">` | `gameRuns[]` (`score`, `helpersUsed.simulation`, `helpersUsed.bayes`, `className`), `users` (`role === 'student'`, `status === 'active'`) |
| Biểu đồ hoàn thành 14 bài | `<section class="card">`, `<svg>` (`renderBarChartSvg`) | `progress[]` (`lessonId` 1..14, `status === 'completed'`) |
| Bảng Top 10 câu hay sai | `<section class="card">`, `<table class="data-table">` | Đếm tần suất `gameRuns[].wrongQuestionIds[]` nối với `quizQuestions[]` (`id`, `lessonId`, `sectionKey`, `stem`) |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton 5 dòng khi tải song song `gameRuns`, `progress`, `quizQuestions`, `users`.
- **Rỗng:** Nếu chưa có lượt chơi hoặc chưa có câu sai → hiển thị thông báo rõ ràng.
- **Lỗi:** `renderError` kèm nút **"Thử lại"**.
- **Thành công:** Nút **"📥 Xuất báo cáo CSV"** tải về file `.csv` có BOM UTF-8 mở chuẩn tiếng Việt trong Excel kèm toast xác nhận; badge minh bạch dữ liệu mẫu `isSampleData`.

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Desktop lưới 4 KPI + biểu đồ SVG toàn chiều rộng + bảng đầy đủ; Mobile 2 KPI/hàng, SVG co giãn theo `viewBox`, bảng cuộn ngang.
- **a11y:** Biểu đồ SVG có `role="img"` và `aria-label` tóm tắt số liệu; bảng có `<thead>` và cột số liệu dùng font monospace dễ đối chiếu.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Thêm liên kết trực tiếp từ cột **"Bài / Mục"** trong bảng Top 10 câu sai mở thẳng sang `quiz-bank.html` hoặc `lesson-editor.html` để Giảng viên chỉnh sửa ngay câu hỏi/bài giảng mà lớp hay sai rồi commit.
