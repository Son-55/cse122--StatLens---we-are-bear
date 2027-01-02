# 03 — Đọc thử Bài 1 chế độ Khách (`lesson-preview.html`)

- **Tệp giao diện:** `pages/visitor/lesson-preview.html` (script: `js/pages/visitor-lesson-preview.js`, module: `js/modules/lesson-renderer.js`, style: `css/lesson.css`)
- **Vai trò:** Khách (không cần đăng nhập, `data-role="any"`)
- **CRUD / Trạng thái:** R (Đọc thử trọn vẹn Bài 1 ở 2 chế độ + Smart Wiki + cỡ chữ + in bài; lời mời đăng nhập cho Sổ tay ghi chú & 13 bài còn lại)
- **Trạng thái thiết kế:** Đã hiện thực trên nhánh `feature/sv2-lessons-ui-overhaul`

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Cho khách trải nghiệm đầy đủ điểm nhấn **Bài giảng 2 chế độ (Học thuật ↔ Đời thường)**, hộp **💡 Liên hệ đời thường** và **Smart Wiki** ngay trên Bài 1 mà không cần tạo tài khoản.
- Chuyển đổi khách thành sinh viên đăng nhập qua banner thông báo trên đầu trang và thẻ giới thiệu Sổ tay ghi chú ở cột phải.
- **Vấn đề đề tài liên quan (`detai.md`):** **P1**, **P4** và hành trình khám phá của vai trò Khách.

## 2. Wireframe ASCII

### Desktop (≥ 1024px)
```text
+----------------------------------------------------------------------------------+
| [SL StatLens Learn] Trang chủ | [Đọc thử Bài 1*] | Biểu đồ mẫu | Chơi thử | Góp ý|
+----------------------------------------------------------------------------------+
| [i] Bạn đang đọc thử Bài 1 chế độ Khách. Đăng nhập SV mở đủ 14 bài! [Đăng nhập]  |
+----------------------------------------------------------------------------------+
| Bài 1: Biến cố và Xác suất                          [🎲 Chơi thử Mini Game 5 câu]|
+----------------------------------------------------------------------------------+
| [📘 Học thuật* | ☕ Đời thường] [A-][A+]  | [Mở tất cả liên hệ] [🖨️ In bài]      |
+----------------------------------------------------------------------------------+
| MỤC LỤC BÀI 1   | NỘI DUNG BÀI 1 (Giữa)                 | WIKI & MỜI ĐĂNG NHẬP   |
| +-------------+ | +-----------------------------------+ | +--------------------+ |
| |*1.1 Phép thử| | | 1.1. Phép thử & Không gian mẫu    | | | 🔖 Thuật ngữ Wiki  | |
| | 1.2 Biến cố | | | Định nghĩa + KaTeX + Wiki...      | | | [Không gian mẫu]   | |
| | 1.3 Định N  | | | [v 💡 Liên hệ đời thường]         | | | [Biến cố]          | |
| +-------------+ | +-----------------------------------+ | +--------------------+ |
|                 |                                       | +--------------------+ |
|                 |                                       | | 📝 Sổ tay ghi chú  | |
|                 |                                       | | Đăng nhập SV để... | |
|                 |                                       | | [Đăng nhập SV ->]  | |
|                 |                                       | +--------------------+ |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
+-----------------------------+
| [i] Đọc thử Bài 1 (Khách)   |
| [      Đăng nhập ngay     ] |
+-----------------------------+
| Bài 1: Biến cố & Xác suất   |
| [🎲 Chơi thử 5 câu]         |
+-----------------------------+
| [📘 Học thuật* | ☕ Đời]    |
| [A-][A+] [📑 Mục lục] [🖨️]  |
+-----------------------------+
| 1.1. Phép thử & KGM         |
| Định nghĩa + Liên hệ...     |
+-----------------------------+
| 🔖 Thuật ngữ Wiki Bài 1     |
| 📝 Đăng nhập mở sổ tay ->   |
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Banner lời mời đăng nhập | `<div class="alert alert-info">`, `<a>` | Tĩnh → liên kết `../auth/login.html` |
| Tiêu đề & CTA chơi thử | `<div class="page-header">`, `<h1>`, `<a>` | `lessons` (`id = 1`: `title`, `summary`), liên kết `../student/game.html?mode=demo` |
| Thanh công cụ 2 chế độ | `<div class="lesson-toolbar" role="region">` | `localStorage` (`statlens:lessonMode`, `statlens:lessonFontScale`) |
| Mục lục Bài 1 | `<aside class="lesson-toc">`, `<ul class="toc-list">` | `lesson.sections[]` (`key`, `anchorId`, `title`, `everydayTitle`) |
| Vùng đọc Bài 1 | `<article class="lesson-article">` | `mountLessonReader` dùng `lesson` (`id = 1`) + `glossary` qua `wiki-glossary.js` |
| Cột phải — Wiki & Gợi ý | `<aside class="lesson-side-panel">`, `<section>` | `renderLessonWikiIndex` + thẻ CTA đăng nhập |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton khi tải `api.get('lessons', 1)` và chờ KaTeX.
- **Rỗng:** Nếu chưa tổng hợp được thuật ngữ Wiki → hiển thị thông báo ngắn trong `#lesson-wiki-terms`.
- **Lỗi:** Nếu lỗi mạng/dữ liệu → `renderError` kèm nút **"Thử lại"**.
- **Thành công:** Cho phép chuyển đổi 2 chế độ, phóng to/thu nhỏ chữ, mở/thu gọn tất cả liên hệ đời thường, mở Smart Wiki Popover/Drawer/Bottom Sheet và in bài.

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Tái sử dụng hoàn toàn hệ thống 3 cột và Mobile TOC Drawer từ `css/lesson.css` (nhất quán 100% với trang `lesson.html` của Sinh viên).
- **a11y:** Đủ `aria-label`, `aria-pressed`, `aria-expanded`, hỗ trợ bàn phím `Tab`, `Enter`, `Esc`, `Alt+M`.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Thêm bộ đếm số thuật ngữ Smart Wiki xuất hiện trong Bài 1 ngay trên tiêu đề thẻ `"🔖 Thuật ngữ Wiki trong bài (N)"` trong `lesson-renderer.js` rồi kiểm tra lại cả trang Khách lẫn Sinh viên.
