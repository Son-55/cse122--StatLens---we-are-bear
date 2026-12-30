# 02 — Trình đọc bài giảng 2 chế độ 3 cột (`lesson.html`)

- **Tệp giao diện:** `pages/student/lesson.html` (script: `js/pages/student-lesson.js`, module: `js/modules/lesson-renderer.js`, `js/modules/markdown.js`, style: `css/lesson.css`)
- **Vai trò:** Sinh viên
- **CRUD / Trạng thái:** R/U (Đọc nội dung 2 chế độ, cập nhật tiến độ `progress`, lưu ghi chú cá nhân theo mục vào `localStorage`)
- **Trạng thái thiết kế:** Đã hiện thực trên nhánh `feature/sv2-lessons-ui-overhaul`

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Cho phép sinh viên chuyển đổi tức thì giữa chế độ **📘 Học thuật** và **☕ Đời thường** mà không tải lại trang và giữ nguyên đúng mục đang đọc; mở nhanh hộp **💡 Liên hệ đời thường** dưới từng định nghĩa/định lí/ví dụ/bài tập.
- Tra cứu thuật ngữ tại chỗ qua Smart Wiki 2 lớp, ghi chú cá nhân tự động lưu theo từng mục và in bài sạch bằng `@media print`.
- **Vấn đề đề tài liên quan (`detai.md`):** **P1** (hiểu bản chất khái niệm xác suất) và **P4** (gắn công thức với ví dụ đời sống thực tế).

## 2. Wireframe ASCII

### Desktop (≥ 1024px — Bố cục 3 cột)
```text
+----------------------------------------------------------------------------------+
| [SL StatLens Learn]   Bảng ĐK | [Bài giảng*] | Bài tập | Mini Game | Công cụ v   |
| [=================>........................................] (Thanh tiến độ đọc) |
+----------------------------------------------------------------------------------+
| <- Quay lại 14 bài | Bài 2: Các quy tắc xác suất   [✓ Đánh dấu đã học] [🎲 Game] |
+----------------------------------------------------------------------------------+
| [📘 Học thuật* | ☕ Đời thường] [A-][A+]  | [Mở tất cả liên hệ] [🖨️ In] [📖 Từ điển]|
+----------------------------------------------------------------------------------+
| MỤC LỤC (Trái)  | NỘI DUNG BÀI GIẢNG (Giữa)             | SỔ TAY & WIKI (Phải)   |
| +-------------+ | +-----------------------------------+ | +--------------------+ |
| | 2.1 QT cộng | | | 2.4. XS đầy đủ & Quy tắc Bayes    | | | 📝 Ghi chú mục 2.4 | |
| | 2.2 XS ĐK   | | | +-------------------------------+ | | | (✓ Đã lưu)         | |
| | 2.3 QT nhân | | | | Định lí 2 (Quy tắc Bayes)     | | | | [Textarea tự lưu]  | |
| |*2.4 Bayes*  | | | | P(Bi|A) = ... (KaTeX)         | | | +--------------------+ |
| |             | | | | [v 💡 Liên hệ đời thường]     | | | +--------------------+ |
| | Phím tắt:   | | | |  Từ bản đời thường: Gmail...  | | | | 🔖 Thuật ngữ Wiki  | |
| | Alt+M, [/]  | | | +-------------------------------+ | | | [Quy tắc Bayes]    | |
| +-------------+ | +-----------------------------------+ | | [XS có điều kiện]  | |
|                 | [<- Bài 1]  [🎲 Luyện Bài 2] [Bài 3->] | +--------------------+ |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px — TOC Drawer trượt)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
| [========>................] |
+-----------------------------+
| <- 14 bài | Bài 2: Quy tắc  |
| [✓ Đã học]  [🎲 Luyện tập]  |
+-----------------------------+
| [📘 Học thuật* | ☕ Đời]    |
| [A-][A+] [📑 Mục lục] [🖨️]  |
+-----------------------------+
| +-------------------------+ |
| | 2.4. Quy tắc Bayes      | |
| | Định lí 2 (KaTeX)...    | |
| | [v 💡 Liên hệ đời thường| |
| +-------------------------+ |
| +-------------------------+ |
| | 📝 Ghi chú mục 2.4      | |
| | [Textarea tự lưu...]    | |
| +-------------------------+ |
| [<- Bài 1]        [Bài 3 ->]|
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Thanh tiến độ cuộn | `<div class="reading-progress-bar">` | Tính động từ vị trí `window.scrollY` |
| Tiêu đề & hành động bài | `<div class="page-header">`, `<h1>`, `<button>` | `lessons` (`id`, `title`, `summary`), `progress` (`id`, `userId`, `lessonId`, `status`, `updatedAt`) |
| Thanh công cụ đọc | `<div class="lesson-toolbar" role="region">` | `localStorage` (`statlens:lessonMode`, `statlens:lessonFontScale`: `sm` \| `md` \| `lg`) |
| Cột trái — Mục lục (TOC) | `<aside class="lesson-toc">`, `<ul class="toc-list">` | `lesson.sections[]` (`key`, `anchorId`, `title`, `everydayTitle`) |
| Cột giữa — Bài giảng | `<article class="lesson-article">`, `<section>`, `<details>` | `lesson.sections[].blocks[]` (`blockId`, `type`, `formalMd`, `realLife.md`, `realLife.source`), `everydayMd`, Smart Wiki (`wiki-glossary.js`) |
| Cột phải — Ghi chú & Wiki | `<aside class="lesson-side-panel">`, `<section>`, `<textarea>` | `localStorage` (`statlens:notes:<userId>:<lessonId>`), chỉ mục thuật ngữ từ `renderLessonWikiIndex` |
| Điều hướng chân bài | `<nav class="lesson-footer-nav">` | `lesson.id - 1`, `lesson.id + 1`, link `game.html?lesson=N` |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton 6 dòng (`renderLoading(articleEl, 6)`) và chờ KaTeX `renderMathInElement` sẵn sàng.
- **Rỗng:** Nếu mục chưa có thuật ngữ Wiki hoặc chưa có ghi chú → hiển thị trạng thái gợi ý nhẹ nhàng trong panel phải.
- **Lỗi:** Nếu không tải được bài giảng → `renderError(articleEl, { onRetry: init })`.
- **Thành công & Trạng thái nghiệp vụ:** Tự tạo bản ghi `progress` (`in_progress`) khi mở bài lần đầu; bấm **"Đánh dấu đã học"** chuyển sang `completed` kèm toast; trạng thái ghi chú hiển thị `Đang lưu...` → `✓ Đã lưu` (`aria-live="polite"`).

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Desktop `≥ 1200px` hiện 3 cột (`lesson-shell-3col`); màn `≤ 1023px` ẩn TOC sang ngăn kéo trượt mở bằng nút **"📑 Mục lục"** có backdrop và nút `✕`; in bài qua `@media print` tự ẩn navbar, toolbar, TOC và panel phụ.
- **a11y:** Phím tắt `Alt+M` đổi chế độ đọc, `[` / `]` chuyển bài trước/sau (không kích hoạt khi đang gõ trong textarea), `Esc` đóng TOC drawer; `aria-pressed` cho nút chế độ, `aria-expanded` cho nút TOC.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Thêm nút **"Xóa nhanh ghi chú mục này"** hoặc thêm tùy chọn cỡ chữ `xl` trong `lesson-renderer.js` và `lesson.css`, chạy thử trực tiếp trên trình duyệt rồi commit.
