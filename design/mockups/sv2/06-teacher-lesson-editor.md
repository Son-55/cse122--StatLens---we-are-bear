# 06 — Studio Biên tập Bài giảng 2 chế độ (`teacher/lesson-editor.html`)

- **Tệp giao diện:** `pages/teacher/lesson-editor.html` (script: `js/pages/teacher-lesson-editor.js`, module: `js/modules/markdown.js`, style: `css/lesson.css`, `css/teacher.css`)
- **Vai trò:** Giảng viên
- **CRUD / Trạng thái:** R/U (Đọc và chỉnh sửa nội dung `formalMd`, `everydayTitle`, `everydayMd` và `blocks[].realLife` của từng mục, xem trước tức thì cả 2 chế độ + KaTeX)
- **Trạng thái thiết kế:** Thiết kế mục tiêu — sẽ hiện thực ở Giai đoạn 3

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Cho phép Giảng viên biên tập trực tiếp nội dung **Học thuật (`formalMd`)**, **Đời thường (`everydayMd`)** và từng hộp **💡 Liên hệ đời thường (`realLife`)** trên giao diện **Split-Screen 50/50** (Soạn thảo trái | Xem trước KaTeX phải), có thanh chèn nhanh thẻ Smart Wiki `[[id|label]]` và cảnh báo thay đổi chưa lưu.
- Bổ sung khả năng sửa `formalMd` (hiện bản MVP chỉ mới sửa được bản Đời thường & `realLife`).
- **Vấn đề đề tài liên quan (`detai.md`):** **P3** và **P4** (giảng viên chủ động biên soạn và chuẩn hóa học liệu trực quan gắn đời sống).

## 2. Wireframe ASCII

### Desktop (≥ 1024px — Split-Screen Studio 50/50)
```text
+----------------------------------------------------------------------------------+
| Teacher Workspace > Học liệu > Biên tập bài giảng                                |
+----------------------------------------------------------------------------------+
| [Bài 2: Các quy tắc XS v] [2.4. Quy tắc Bayes v]   [● Chưa lưu] [Khôi phục] [Lưu]|
+----------------------------------------------------------------------------------+
| SOẠN THẢO (50% Trái)                 | XEM TRƯỚC TRỰC TIẾP (50% Phải - Sticky)   |
| +----------------------------------+ | +---------------------------------------+ |
| | [📘 Tab Học thuật*] [☕ Đời thường]| | | Xem trước: [📘 Học thuật*] [☕ Đời]  | |
| | Thanh chèn: [[Wiki v]] [$LaTeX$] | | | 2.4. Quy tắc Bayes                    | |
| | +------------------------------+ | | | +-----------------------------------+ | |
| | | Block b1 (definition)        | | | | | Định lí 2 (render KaTeX sạch)     | | |
| | | formalMd: [Textarea mono...] | | | | | P(Bi|A) = ...                     | | |
| | | 💡 realLife: [Textarea...]   | | | | | [v 💡 Liên hệ đời thường]         | | |
| | +------------------------------+ | | | |  Từ bản đời thường: Gmail Spam... | | |
| | | Block b2 (theorem) ...       | | | | +-----------------------------------+ | |
| +----------------------------------+ | +---------------------------------------+ |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
+-----------------------------+
| Biên tập Bài giảng          |
| [Bài 2 v] [Mục 2.4 v]       |
| [💾 Lưu thay đổi mục này]   |
+-----------------------------+
| [Soạn thảo*] [Xem trước]    |
+-----------------------------+
| [Tab Học thuật*] [Đời thường|
| Block b1: formalMd...       |
| 💡 Liên hệ đời thường...    |
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Thanh điều hướng GV | `<nav class="teacher-subnav">` | Teacher Workspace |
| Thanh chọn bài/mục & Lưu | `<div class="toolbar">`, `<select>`, `<button>` | `lessons[]` (`id`, `title`, `sections[]`: `key`, `title`, `everydayTitle`) |
| Cột trái — Trình biên tập | `<section class="editor-pane">`, `<div role="tablist">`, `<textarea>` | `sec.everydayTitle`, `sec.everydayMd`, `sec.blocks[]` (`blockId`, `type`, `label`, `formalMd`, `realLife.md`, `realLife.source`), `glossary[]` (cho dropdown chèn `[[id|label]]`) |
| Cột phải — Live Preview | `<section class="preview-pane">`, `<article>`, `<details>` | Render tức thì qua `renderMarkdown(..., { lessonId })` + `renderMathInElement` (KaTeX) |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton trong vùng form biên tập khi gọi `api.list('lessons')` và `api.list('glossary')`.
- **Rỗng:** Nếu bài/mục chưa có block nào → hiển thị trạng thái rỗng hướng dẫn.
- **Lỗi:** `renderError` kèm nút **"Thử lại"**; báo lỗi nếu lưu thất bại.
- **Thành công & Trạng thái nghiệp vụ:** Badge **"● Có thay đổi chưa lưu"** (`dirty state`) khi người dùng sửa nội dung; bấm **"💾 Lưu thay đổi mục này"** gọi `api.update('lessons', currentLesson.id, { sections })` kèm toast thành công; nút **"Khôi phục bản gốc"** đưa mục về trạng thái trước khi sửa.

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Desktop chia đôi 50/50 (`.split-studio`) với khung xem trước sticky; Mobile chuyển thành 2 tab **Soạn thảo / Xem trước** để không phải cuộn quá dài.
- **a11y:** Mỗi `<textarea>` đều có `<label for="...">` gắn đúng ID, nút chuyển tab có `aria-selected`, cảnh báo `beforeunload` hoặc xác nhận khi đổi bài lúc đang có thay đổi chưa lưu.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Thêm nút chèn nhanh mẫu công thức LaTeX `$$P(A|B) = \frac{P(AB)}{P(B)}$$` trên thanh công cụ soạn thảo của `teacher-lesson-editor.js`, bấm chèn, xem KaTeX render ngay cột phải rồi commit.
