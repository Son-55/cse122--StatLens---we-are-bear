# 05 — Bảng điều khiển Giảng viên (`teacher/dashboard.html`)

- **Tệp giao diện:** `pages/teacher/dashboard.html` (script: `js/pages/teacher-dashboard.js`, style: `css/teacher.css`)
- **Vai trò:** Giảng viên
- **CRUD / Trạng thái:** R (Tổng quan KPI lớp học, hàng đợi bài nộp chờ chấm, bảng cảnh báo sinh viên cần hỗ trợ và lối tắt 8 công cụ Teacher Workspace)
- **Trạng thái thiết kế:** Thiết kế mục tiêu — sẽ hiện thực ở Giai đoạn 4

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Cung cấp bức tranh tức thì cho Giảng viên về tình hình lớp học: số sinh viên hoạt động, số bài nộp kiểm định đang chờ chấm (`pending`), tổng lượt chơi Mini Game và nhóm sinh viên có tiến độ thấp cần nhắc nhở.
- Tạo điểm xuất phát thống nhất cho **Teacher Workspace** (thanh điều hướng phụ + breadcrumb chung cho 8 trang Giảng viên).
- **Vấn đề đề tài liên quan (`detai.md`):** **P3** (theo dõi tiến độ giao/chấm bài và hỗ trợ sinh viên kịp thời).

## 2. Wireframe ASCII

### Desktop (≥ 1024px — Teacher Workspace Bento Dashboard)
```text
+----------------------------------------------------------------------------------+
| [SL StatLens Learn]  [Tổng quan GV*] | Chấm bài | Phân tích lớp | Học liệu v     |
+----------------------------------------------------------------------------------+
| Teacher Workspace > Tổng quan    [Tổng quan*][Chấm bài][Phân tích][Học liệu...]  |
+----------------------------------------------------------------------------------+
| Tổng quan Giảng viên                           [Chấm bài chờ duyệt] [Ngân hàng]  |
+----------------------------------------------------------------------------------+
| +---------------+ +---------------+ +---------------+ +------------------------+ |
| | SV hoạt động  | | Bài / Câu hỏi | | Bài chờ chấm  | | Tổng lượt Mini Game    | |
| |     14        | |   14 / 68     | |      3        | |          28            | |
| | 65CNTT1 & 2   | | 2 chế độ+Wiki | | Chấm ngay ->  | | Phân tích lớp ->       | |
| +---------------+ +---------------+ +---------------+ +------------------------+ |
+----------------------------------------------------------------------------------+
| +--------------------------------------+ +-------------------------------------+ |
| | BÀI NỘP CHỜ CHẤM (pending)           | | CẢNH BÁO SV CẦN HỖ TRỢ              | |
| | SV       | Bài | Stat | Tự chấm      | | SV chưa học >= 3 bài / điểm TB < 5  | |
| | SV1      | #2  | 2.15 | 8/10         | | - Nguyễn Văn B (1/14 bài)           | |
| | SV2      | #5  | -1.8 | 6/10         | | - Trần Thị C (chưa nộp kiểm định)   | |
| +--------------------------------------+ +-------------------------------------+ |
| +------------------------------------------------------------------------------+ |
| | LỐI TẮT BIÊN SOẠN HỌC LIỆU (Lưới 5 thẻ nhanh)                                | |
| | [✏️ Bài giảng] [📖 Từ điển] [🎲 Câu hỏi] [📊 Dữ liệu] [🧪 Bài kiểm định]      | |
| +------------------------------------------------------------------------------+ |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
+-----------------------------+
| Workspace > Tổng quan       |
| [Tổng quan*][Chấm bài] ->   |
+-----------------------------+
| +-----------+ +-----------+ |
| | SV: 14    | | Chờ: 3    | |
| +-----------+ +-----------+ |
| +-----------+ +-----------+ |
| | Câu: 68   | | Runs: 28  | |
| +-----------+ +-----------+ |
+-----------------------------+
| Bài nộp chờ chấm (cuộn)     |
+-----------------------------+
| Cảnh báo SV cần hỗ trợ      |
+-----------------------------+
| Lối tắt biên soạn (xếp dọc) |
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Thanh phụ Teacher Workspace | `<nav class="teacher-subnav">`, `<ol class="breadcrumb">` | Liên kết 8 màn hình `pages/teacher/*.html` |
| Dải 4 thẻ KPI (Bento) | `<section class="grid grid-4">`, `<article class="kpi-card">` | `users` (`role === 'student'`, `status === 'active'`), `lessons.length`, `quizQuestions.length`, `submissions` (`status === 'pending'`), `gameRuns.length` |
| Bảng bài nộp chờ chấm | `<section class="card">`, `<table class="data-table">` | `submissions[]` (`studentName`, `exerciseId`, `computedStat`, `autoScore`, `createdAt`, `status === 'pending'`) |
| Thẻ cảnh báo SV cần hỗ trợ | `<section class="card">`, `<ul>` | Giao cắt `users` (`role: 'student'`) với `progress` (`status === 'completed'`) và `submissions` (`score`) |
| Lối tắt 5 công cụ biên soạn | `<section class="card">`, `<nav>` | Liên kết tới `lesson-editor.html`, `glossary-manager.html`, `quiz-bank.html`, `dataset-builder.html`, `exercise-build.html` |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton 5 dòng (`renderLoading`) trong khi tải song song `users`, `lessons`, `quizQuestions`, `submissions`, `gameRuns`, `progress`.
- **Rỗng:** Khi không có bài nộp chờ chấm (`pendingSubs.length === 0`) hoặc không có sinh viên nguy cơ → hiển thị thông báo tích cực gọn gàng.
- **Lỗi:** `renderError` kèm nút **"Thử lại"**.
- **Thành công:** Số liệu đồng bộ thời gian thực với dữ liệu vừa chấm ở `grading.html` hoặc câu hỏi vừa thêm ở `quiz-bank.html`.

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Desktop lưới 4 KPI + 2 cột Bento; Tablet 2 KPI/hàng; Mobile 2 KPI nhỏ/hàng, thanh phụ Teacher Workspace cuộn ngang.
- **a11y:** Landmark `<nav aria-label="Điều hướng Teacher Workspace">`, bảng có `<thead>`/`<th>`, nút hành động rõ nhãn.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Thêm bộ lọc chọn lớp (`Tất cả / 65CNTT1 / 65CNTT2`) ngay đầu bảng "Cảnh báo SV cần hỗ trợ" trong `teacher-dashboard.js` rồi kiểm thử trực tiếp và commit.
