# Bộ Wireframe & Đặc tả Thiết kế 12 Màn hình — SV2 (StatLens Learn)

> **Phạm vi:** 12 màn hình thuộc phân công của **SV2** (Cụm 3 màn hình Bài giảng 2 chế độ + 1 màn hình Kiểm định giả thuyết 5 bước + 8 màn hình Cổng Giảng viên) trong đề tài **BTL-25 CSE122 — StatLens Learn**.  
> **Ghi chú:** Đây là bộ **wireframe low-fi** (Markdown + SVG vẽ tay tự chủ không phụ thuộc ảnh/font ngoài) phục vụ rà soát bố cục, ánh xạ entity và quay video OBS. Bản Figma chính thức (nếu có) sẽ bổ sung sau tại `design/figma-link.txt`.

## 1. Bảng chỉ mục 12 màn hình SV2

| # | Tên màn hình | Tệp giao diện HTML | Đặc tả (`.md`) | Wireframe (`.svg`) | Trạng thái thiết kế |
| :-: | :--- | :--- | :---: | :---: | :--- |
| 01 | Lộ trình 14 bài giảng | `pages/student/lessons.html` | [01-lessons-roadmap.md](01-lessons-roadmap.md) | [01-lessons-roadmap.svg](01-lessons-roadmap.svg) | Đã hiện thực trên nhánh `feature/sv2-lessons-ui-overhaul` |
| 02 | Trình đọc bài giảng 3 cột | `pages/student/lesson.html` | [02-lesson-reader.md](02-lesson-reader.md) | [02-lesson-reader.svg](02-lesson-reader.svg) | Đã hiện thực trên nhánh `feature/sv2-lessons-ui-overhaul` |
| 03 | Đọc thử Bài 1 (Khách) | `pages/visitor/lesson-preview.html` | [03-visitor-lesson-preview.md](03-visitor-lesson-preview.md) | [03-visitor-lesson-preview.svg](03-visitor-lesson-preview.svg) | Đã hiện thực trên nhánh `feature/sv2-lessons-ui-overhaul` |
| 04 | Phòng Lab Kiểm định 5 bước | `pages/student/hypothesis-test.html` | [04-hypothesis-lab.md](04-hypothesis-lab.md) | [04-hypothesis-lab.svg](04-hypothesis-lab.svg) | Thiết kế mục tiêu — Giai đoạn 4 |
| 05 | Bảng điều khiển Giảng viên | `pages/teacher/dashboard.html` | [05-teacher-dashboard.md](05-teacher-dashboard.md) | [05-teacher-dashboard.svg](05-teacher-dashboard.svg) | Thiết kế mục tiêu — Giai đoạn 4 |
| 06 | Biên tập Bài giảng 2 chế độ | `pages/teacher/lesson-editor.html` | [06-teacher-lesson-editor.md](06-teacher-lesson-editor.md) | [06-teacher-lesson-editor.svg](06-teacher-lesson-editor.svg) | Thiết kế mục tiêu — Giai đoạn 3 |
| 07 | Quản lý Từ điển Smart Wiki | `pages/teacher/glossary-manager.html` | [07-teacher-glossary-manager.md](07-teacher-glossary-manager.md) | [07-teacher-glossary-manager.svg](07-teacher-glossary-manager.svg) | Thiết kế mục tiêu — Giai đoạn 3 |
| 08 | Ngân hàng câu hỏi Mini Game | `pages/teacher/quiz-bank.html` | [08-teacher-quiz-bank.md](08-teacher-quiz-bank.md) | [08-teacher-quiz-bank.svg](08-teacher-quiz-bank.svg) | Thiết kế mục tiêu — Giai đoạn 3 |
| 09 | Xây dựng Bộ dữ liệu mẫu | `pages/teacher/dataset-builder.html` | [09-teacher-dataset-builder.md](09-teacher-dataset-builder.md) | [09-teacher-dataset-builder.svg](09-teacher-dataset-builder.svg) | Thiết kế mục tiêu — Giai đoạn 3 |
| 10 | Xây dựng Bài tập kiểm định 6 dạng | `pages/teacher/exercise-build.html` | [10-teacher-exercise-build.md](10-teacher-exercise-build.md) | [10-teacher-exercise-build.svg](10-teacher-exercise-build.svg) | Thiết kế mục tiêu — Giai đoạn 4 |
| 11 | Chấm bài & Phản hồi Sinh viên | `pages/teacher/grading.html` | [11-teacher-grading.md](11-teacher-grading.md) | [11-teacher-grading.svg](11-teacher-grading.svg) | Thiết kế mục tiêu — Giai đoạn 4 |
| 12 | Phân tích năng lực lớp học | `pages/teacher/class-analysis.html` | [12-teacher-class-analysis.md](12-teacher-class-analysis.md) | [12-teacher-class-analysis.svg](12-teacher-class-analysis.svg) | Thiết kế mục tiêu — Giai đoạn 4 |

## 2. Quy ước đọc Wireframe
- **Khung hình SVG (`viewBox="0 0 1900 1100"`):** Bên trái là bố cục **Desktop (`1440px`)**, bên phải là bố cục **Mobile (`375px`)** đặt song song để đối chiếu responsive trực quan.
- **Bảng màu low-fi:** Nền xám nhạt (`#f4f4f5`), thẻ trắng (`#ffffff`), viền xám (`#d4d4d8`), chữ xám đậm/nhạt (`#3f3f46` / `#71717a`) và duy nhất **1 màu nhấn chính (`#0f8b8d`)** biểu thị hành động chính (CTA), mục đang chọn hoặc thành phần trực quan nổi bật.
- **Cấu trúc đặc tả `.md`:** Mỗi tệp gồm đủ 5 phần: mục tiêu & vấn đề (`P1–P4`), wireframe ASCII Desktop/Mobile, bảng ánh xạ thẻ HTML5 ngữ nghĩa ↔ entity trong `db.json`, 4 trạng thái UI bắt buộc (*Đang tải / Rỗng / Lỗi / Thành công*), và kịch bản chỉnh sửa nóng 5 phút cho video OBS.
