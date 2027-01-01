# 08 — Ngân hàng câu hỏi Mini Game (`teacher/quiz-bank.html`)

- **Tệp giao diện:** `pages/teacher/quiz-bank.html` (script: `js/pages/teacher-quiz-bank.js`, module: `js/games/simulators.js`, `js/games/rng.js`, style: `css/teacher.css`)
- **Vai trò:** Giảng viên
- **CRUD / Trạng thái:** C/R/U/D (Thêm/sửa/nhân bản/xóa/bật-tắt câu hỏi `quizQuestions`, cấu hình `simulation` & `bayesHint`, chạy thử mô phỏng 10.000 lần kèm biểu đồ tần suất SVG)
- **Trạng thái thiết kế:** Thiết kế mục tiêu — sẽ hiện thực ở Giai đoạn 3

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Cho phép Giảng viên quản lý ngân hàng câu hỏi của Mini Game "Xúc Xắc Tri Thức", theo dõi **dải độ phủ câu hỏi trên cả 14 bài** để kịp bổ sung bài thiếu câu, lọc theo bài/độ khó/trạng thái/trợ giúp và nhân bản hoặc nhập/xuất JSON nhanh.
- Khi cấu hình câu hỏi có mô phỏng Monte Carlo, hộp thoại `<dialog>` cho phép bấm **"🧪 Chạy thử mô phỏng (10.000 lần)"** hiển thị cả sai lệch so với `expected` và **biểu đồ cột tần suất SVG** trực quan.
- **Vấn đề đề tài liên quan (`detai.md`):** **P1**, **P3** và **P4** (đảm bảo tính chính xác toán học của ngân hàng câu hỏi trực quan).

## 2. Wireframe ASCII

### Desktop (≥ 1024px — Dải độ phủ 14 bài + Bảng lọc + Dialog Chạy thử mô phỏng)
```text
+----------------------------------------------------------------------------------+
| Teacher Workspace > Học liệu > Ngân hàng câu hỏi    [Xuất JSON] [+ Thêm câu hỏi] |
+----------------------------------------------------------------------------------+
| ĐỘ PHỦ 14 BÀI: [B1:5][B2:11][B3:4][B4:4]...[B14:4]  | Tổng: 68 | Sim: 24 | By:58 |
+----------------------------------------------------------------------------------+
| [🔍 Tìm mã, đề bài...] [Bài 1-14 v] [Độ khó 1-4 v] [Trạng thái v] [Trợ giúp v]   |
+----------------------------------------------------------------------------------+
| Mã       | Bài/Mục   | Độ khó | Đề bài...             | Trợ giúp | TT  | Thao tác|
| q-2-4-01 | Bài 2 2.4 | ★★     | Một nhà máy có 3 máy..| Sim By   | Bật | Sửa|Nhân|
| q-5-1-02 | Bài 5 5.1 | ★      | Kỳ vọng của X...      | Bayes    | Bật | Sửa|Nhân|
+----------------------------------------------------------------------------------+
| [DIALOG THÊM/SỬA CÂU HỎI]                                                        |
| Bài(1-14) | sectionKey | Độ khó | Đáp án đúng | Đề bài (LaTeX) | 4 phương án A-D |
| Simulation JSON + [🧪 Chạy thử 10.000 lần] -> [Biểu đồ cột tần suất SVG + pass]  |
| Bayes Hint (clue, eliminable A/B/C/D không trùng answer, explanation)            |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
+-----------------------------+
| Ngân hàng câu hỏi (68 câu)  |
| [+ Thêm câu hỏi] [Xuất JSON]|
| [🔍 Tìm mã, đề bài...]      |
| [Bài v] [Độ khó v] [TT v]   |
+-----------------------------+
| +-------------------------+ |
| | q-2-4-01 · Bài 2 · ★★   | |
| | Một nhà máy có 3 máy... | |
| | [Sim] [Bayes] [Bật]     | |
| | [Sửa] [Nhân bản] [Tắt]  | |
| +-------------------------+ |
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Dải độ phủ 14 bài | `<section class="coverage-strip">` | Gom nhóm `quizQuestions[]` theo `lessonId` (1..14), đếm `simulation !== null`, `bayesHint !== null` |
| Thanh lọc đa tiêu chí | `<div class="toolbar">`, `<input type="search">`, `<select>` | Lọc trên `id`, `stem`, `lessonId`, `difficulty` (1–4), `status` (`active` \| `disabled`), loại trợ giúp |
| Bảng ngân hàng câu hỏi | `<table class="data-table">` | `quizQuestions[]` (`id`, `lessonId`, `sectionKey`, `difficulty`, `stem`, `options[]`, `answer`, `solution`, `realLife`, `simulation`, `bayesHint`, `status`) |
| Hộp thoại thêm/sửa & thử mô phỏng | `<dialog>` / modal, `<form id="qb-form">`, `<svg>` | Chạy `runSimulation(spec, 10000, mulberry32('teacher-preview'))` đối chiếu `spec.expected` (ngưỡng `≤ 0.015`) + vẽ cột tần suất SVG |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton bảng khi gọi `api.list('quizQuestions')`.
- **Rỗng:** Khi bộ lọc không khớp câu nào → `renderEmpty`.
- **Lỗi & Validation:** Bắt buộc JSON `simulation` hợp lệ nếu nhập; `bayesHint.eliminable` **không được chứa đáp án đúng (`answer`)**; mỗi câu phải có ít nhất `simulation` hoặc `bayesHint`.
- **Thành công & Trạng thái nghiệp vụ:** Trạng thái `Hoạt động` (`active`) / `Vô hiệu hóa` (`disabled`); kết quả chạy thử mô phỏng 10.000 lần hiện rõ `Đạt` (`≤ 0.015`) hoặc `Cảnh báo lệch`.

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Desktop bảng đầy đủ cột + dải độ phủ ngang; Mobile cuộn ngang bảng hoặc chuyển thẻ gọn, dialog cuộn mượt.
- **a11y:** Dialog có `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, đóng bằng `Esc`; checkbox `elim` có `<label>` rõ ràng.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Tạo 1 câu hỏi tung 2 xúc xắc ngay trong dialog, nhập JSON `simulation`, bấm **"Chạy thử mô phỏng (10.000 lần)"** chứng minh sai lệch `< 0.015` và thêm nút lọc nhanh **"Chỉ câu có Mô phỏng"** trên toolbar rồi commit.
