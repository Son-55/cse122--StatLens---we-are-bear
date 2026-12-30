# 01 — Lộ trình 14 bài giảng Xác suất Thống kê (`lessons.html`)

- **Tệp giao diện:** `pages/student/lessons.html` (script: `js/pages/student-lessons.js`, style: `css/lesson.css`)
- **Vai trò:** Sinh viên
- **CRUD / Trạng thái:** R (Đọc danh mục bài giảng, lọc/tìm kiếm, hiển thị trạng thái `not_started` / `in_progress` / `completed`)
- **Trạng thái thiết kế:** Đã hiện thực trên nhánh `feature/sv2-lessons-ui-overhaul`

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Giúp sinh viên nắm toàn cảnh 14 bài giảng Xác suất Thống kê chia theo 4 cụm chương, biết ngay tỷ lệ hoàn thành và bấm tiếp tục bài đang học dở chỉ với 1 thao tác.
- Hỗ trợ tìm kiếm nhanh bài học theo từ khóa hoặc mục kiến thức (ví dụ: Bayes, phân phối chuẩn) và lọc theo trạng thái hoàn thành.
- **Vấn đề đề tài liên quan (`detai.md`):** **P1** (hệ thống hóa kiến thức từ cơ bản đến phân phối) và **P4** (tạo lộ trình học gắn với thực hành Mini Game).

## 2. Wireframe ASCII

### Desktop (≥ 1024px)
```text
+----------------------------------------------------------------------------------+
| [SL StatLens Learn]   Bảng ĐK | [Bài giảng*] | Bài tập | Mini Game | Công cụ v   |
+----------------------------------------------------------------------------------+
| 14 Bài giảng Xác suất Thống kê                        [📖 Từ điển A-Z] [🎲 Game] |
| Học song song 2 chế độ Học thuật <-> Đời thường, tích hợp Smart Wiki             |
+----------------------------------------------------------------------------------+
| [BANNER LỘ TRÌNH KHÓA HỌC]                                                       |
| Tiến độ hoàn thành khóa học           5/14 bài (36%)    | Bắt đầu từ bài tiếp... |
| [========>...........................]                  | [ ▶ Học tiếp Bài 6  ]  |
| (✓ Đã xong: 5)  (◔ Đang học: 2)  (○ Chưa học: 7)       |                        |
+----------------------------------------------------------------------------------+
| [Tất cả 14 bài*] [C1: Xác suất] [C2: Biến NN] [C3: Mẫu & ƯL] [C4: Kiểm định]    |
+----------------------------------------------------------------------------------+
| [🔍 Tìm theo tên bài, mục kiến thức...                  ] [Tất cả trạng thái  v] |
+----------------------------------------------------------------------------------+
| Cụm 1: Xác suất cơ bản (Bài 1–2)                                                 |
| +-------------------------+ +-------------------------+ +----------------------+ |
| | [Bài 1]   [✓ Đã xong]   | | [Bài 2]   [◔ Đang học]  | | ...                  | |
| | Không gian mẫu & XS     | | Các quy tắc xác suất    | |                      | |
| | Tóm tắt bài học...      | | Tóm tắt bài học...      | |                      | |
| | 3 mục · ~8 phút · 📝    | | 4 mục · ~12 phút        | |                      | |
| | [Vào học ->] [🎲 Luyện] | | [Vào học ->] [🎲 Luyện] | |                      | |
| +-------------------------+ +-------------------------+ +----------------------+ |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
+-----------------------------+
| 14 Bài giảng XSTK           |
| [📖 Từ điển] [🎲 Mini Game] |
+-----------------------------+
| Tiến độ: 5/14 (36%)         |
| [======>..............]     |
| ✓5   ◔2   ○7                |
| [   ▶ Học tiếp Bài 6     ]  |
+-----------------------------+
| [Tất cả*] [C1] [C2] [C3] -> |
+-----------------------------+
| [🔍 Tìm tên bài, mục...   ] |
| [Tất cả trạng thái       v] |
+-----------------------------+
| Cụm 1: Xác suất cơ bản      |
| +-------------------------+ |
| | [Bài 1]    [✓ Đã xong]  | |
| | Không gian mẫu & XS     | |
| | 3 mục · ~8 phút · 📝    | |
| | [Vào học ->] [🎲 Luyện] | |
| +-------------------------+ |
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Thanh điều hướng | `<header>`, `<nav>` | Phiên đăng nhập từ `auth.js` (`session.id`, `session.role`) |
| Đầu trang & lối tắt | `<div class="page-header">`, `<h1>`, `<a>` | Tĩnh + liên kết `glossary.html`, `game.html` |
| Banner lộ trình & CTA Học tiếp | `<section class="roadmap-banner">` | `lessons[]` (`id`, `title`), `progress[]` (`userId`, `lessonId`, `status`: `completed` \| `in_progress`) |
| Thanh Tab 4 cụm chương | `<nav class="chapter-tabs" role="tablist">`, `<button role="tab">` | `chapters[]` (`id`, `title`, `description`, `lessonIds[]`) |
| Thanh tìm kiếm & lọc | `<div class="toolbar">`, `<input type="search">`, `<select>` | Lọc client-side trên `lessons` (`title`, `everydayTitle`, `summary`, `sections[].title`) và `progress` |
| Danh mục thẻ 14 bài giảng | `<section>`, `<article class="card">`, `<a>` | `lessons[]` (`id`, `title`, `summary`, `sections[]`), `localStorage` (`statlens:notes:<userId>:<lessonId>`) để hiển thị huy hiệu ghi chú & ước lượng phút đọc |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton 5 dòng (`renderLoading(root, 5)`) trong khi tải song song `lessons`, `chapters`, `progress`.
- **Rỗng:** Khi từ khóa/bộ lọc không khớp bài nào → `renderEmpty` kèm nút **"Xóa bộ lọc"** đặt lại tab chương, ô tìm kiếm và trạng thái về mặc định.
- **Lỗi:** Nếu lỗi đọc `api.list(...)` → `renderError` kèm thông báo và nút **"Thử lại"**.
- **Thành công & Trạng thái nghiệp vụ:** Hiển thị badge phân biệt `Chưa học`, `Đang học` (`in_progress`), `✓ Đã hoàn thành` (`completed`), cập nhật thanh tiến độ và nút **"▶ Học tiếp Bài N"** (tự chọn bài đang học dở hoặc bài chưa học đầu tiên).

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Desktop lưới 3 cột (`.grid-3`), Tablet 2 cột, Mobile 1 cột; thanh `.chapter-tabs` cuộn ngang mượt; `.roadmap-banner` xếp dọc trên màn nhỏ.
- **a11y:** Có `skip-link`, `role="tablist"` / `role="tab"` / `aria-selected` cho thanh chương, `aria-label` đầy đủ cho ô tìm kiếm và bộ lọc; điều hướng được bằng `Tab` và `Enter`.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Thêm tùy chọn lọc **"Chỉ hiện bài có ghi chú cá nhân"** trên thanh toolbar hoặc đổi nút CTA trên thẻ bài giảng hiển thị số lượng mục đã có ghi chú ngay trong `student-lessons.js` rồi commit lên nhánh.
