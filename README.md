# StatLens Learn — Hệ thống hỗ trợ học tập Xác suất Thống kê gắn với đời sống

Sản phẩm Bài tập lớn **BTL-25 (StatLens)** — Học phần **Phát triển ứng dụng Web cơ bản (CSE122)**, Khoa CNTT, Đại học Thủy Lợi.  
Tech stack: **HTML5 ngữ nghĩa + CSS3 thuần (Design Tokens Sáng/Tối) + JavaScript ES Modules thuần + KaTeX CDN + SVG**, hoàn toàn không dùng framework/thư viện UI.

## Tính năng nổi bật
1. **Bài giảng 3 chế độ (`📘 Học thuật` | `⚖️ Song song` | `☕ Đời thường`) + 14 minh họa SVG tương tác + Inline Quick-Check:**
   - Toàn bộ 14 bài giảng (39 mục) được ghép cặp tự động từ `docs/source/baigiang.md` và `docs/source/baigiang_doithuong.md`.
   - Trình đọc 3 cột (`Mục lục` | `Nội dung` | `Panel công cụ 3 tab: Ghi chú & Bookmark / Thuật ngữ / Công thức`), tự thu gọn panel phải khi vào chế độ **Song song** để đối chiếu 2 cột.
   - Đổi chế độ tức thì không reload trang, giữ nguyên vị trí đọc; dưới mỗi định nghĩa/định lí/ví dụ/bài tập ở chế độ Học thuật đều có hộp gập-mở **💡 Liên hệ đời thường** (gắn nhãn rõ *"Từ bản đời thường"* hoặc *"Biên soạn bổ sung"*).
   - **14 minh họa SVG tương tác + Thử công thức** phủ đủ 14/14 bài (`js/modules/lesson-visuals.js`) và **Inline Quick-Check** chấm ngay cuối mỗi mục lấy từ `quizQuestions`.
   - Hỗ trợ **Focus Mode (`F`)**, chỉnh cỡ chữ (`A- / A / A+`), phím tắt (`Alt+M`, `[` / `]`), **In PDF sạch (`@media print`)**, đồng bộ đầy đủ cho trang Khách đọc thử Bài 1 (`pages/visitor/lesson-preview.html`).
2. **Smart Wiki & Glossary 2 lớp:**
   - 40 thuật ngữ XSTK cốt lõi gắn bằng cú pháp an toàn `[[id|label]]` (không làm hỏng công thức KaTeX).
   - Desktop: Hover (220ms) hiện Preview Popover tự lật chống tràn màn hình; Click mở Side Drawer. Mobile/Tablet: Tap mở Bottom Sheet. Có trang Từ điển A–Z tìm kiếm realtime.
3. **Mini Game trắc nghiệm Roguelike ("Xúc Xắc Tri Thức"):**
   - 20 câu / 4 tầng, 3 mạng ❤️, điểm khởi đầu 50đ, 68 câu hỏi đã xác minh toán học.
   - **Mô phỏng Monte Carlo thật trong trình duyệt:** Chọn `N = 10 / 50 / 200 / 1000` (chi phí `3 / 8 / 15 / 25` điểm + 1 lượt), vẽ histogram SVG minh họa Luật số lớn.
   - **Gợi ý Bayes:** Tốn 10đ + 1 lượt, mở manh mối cập nhật; sinh viên **tự bấm gạch bỏ tối đa 2 đáp án vô lý** (hệ thống không tự loại) để nhận thưởng **Thám tử Bayes (+5đ)**.
   - **Rút thẻ Roguelike sau mỗi 5 câu (câu 5, 10, 15):** Lật chọn 1 trong 3 thẻ hồi lượt trợ giúp (kiến trúc mở rộng qua `effectHandlers`).
4. **Đầy đủ 4 vai trò, phòng thí nghiệm trực quan & Cổng Giảng viên (`css/teacher.css`):**
   - Distribution Explorer (4 phân phối SVG), Stats Calculator (giải từng bước KaTeX), **Kiểm định giả thuyết 5 bước chấm tự động** (13 bài phủ đủ 6 dạng từ Bài 11–12, kèm nộp bài cho Giảng viên), Flashcard 20 công thức + bảng tra Z/t/χ² tính trực tiếp.
   - **Cổng Giảng viên (Teacher Workspace):** Trung tâm tác vụ vận hành hằng ngày theo từng lớp (`pages/teacher/dashboard.html`), Báo cáo Phân tích năng lực lớp với bộ lọc đồng bộ, 6 KPI học thuật, nhận định hành vi Mô phỏng/Bayes & Xuất CSV (`pages/teacher/class-analysis.html`), và lọc lớp/bài tập/tham số URL trên bàn chấm bài (`pages/teacher/grading.html`).
   - Bộ công cụ cấu hình hệ thống và cân bằng Mini Game cho Quản trị viên (`pages/admin/*`).

## Phân công thành viên (Nhóm we are bear — CSE122-67TTNT02)
| STT | Họ và tên | MSSV | Vai trò | Phạm vi phụ trách |
| :-: | :--- | :---: | :--- | :--- |
| 1 | **LE NAM SON** | `2551261078` | Nhóm trưởng (SV1) | Khách + Sinh viên cốt lõi (Smart Wiki, Từ điển, Mini Game UI & Công cụ ôn tập) |
| 2 | **LE VAN THONG** | `2551261088` | Thành viên (SV2) | Hệ thống Bài giảng 2 chế độ + Giảng viên + Kiểm định & Dữ liệu kiểm chứng |
| 3 | **TA DUC SOAT** | `2551261077` | Thành viên (SV3) | Quản trị viên + Hạ tầng hệ thống, Design System & Biểu đồ SVG |

Chi tiết màn hình, module và video OBS xem tại [`docs/team-assignment.md`](docs/team-assignment.md).

## Cách chạy dự án trên máy cá nhân

> **Lưu ý:** Vì dự án dùng ES Modules (`type="module"`) và `fetch('./db.json')`, cần chạy qua HTTP server (không mở trực tiếp bằng `file://`).

### Cách 1 (Khuyến nghị — không cần cài npm)
```bash
cd cse122--StatLens---we-are-bear
node scripts/serve.mjs
```
Mở trình duyệt tại: **http://localhost:5500**  
*(Ứng dụng tự động fallback sang `LocalStorage` seed từ `db.json` khi không chạy JSON Server — sẵn sàng triển khai tĩnh trên GitHub Pages).*

### Cách 2 (Tùy chọn chạy kèm JSON Server)
```bash
npx.cmd json-server db.json --port 3000
```
Sau đó mở `http://localhost:5500` — `js/api.js` sẽ tự phát hiện và kết nối REST API tại `http://localhost:3000`.

## Tài khoản Demo (mật khẩu chung: `123456`)
| Vai trò | Email | Mật khẩu |
| :--- | :--- | :---: |
| **Sinh viên (SV1)** | `sv1@statlens.vn` | `123456` |
| **Sinh viên (SV2)** | `sv2@statlens.vn` | `123456` |
| **Sinh viên (SV3)** | `sv3@statlens.vn` | `123456` |
| **Giảng viên** | `gv@statlens.vn` | `123456` |
| **Quản trị viên** | `admin@statlens.vn` | `123456` |

Trang đăng nhập có sẵn 3 nút **Đăng nhập nhanh** cho Sinh viên, Giảng viên và Quản trị viên.

## Các script kiểm thử & xây dựng dữ liệu
- `node scripts/serve.mjs` — Khởi chạy static server cổng 5500.
- `node scripts/build-lessons.mjs` — Parse 2 file bài giảng nguồn → `data/lessons.json` + merge `db.json`.
- `node scripts/test-engine.mjs` — Unit test logic thuần của `quiz-engine.js` với seed cố định.
- `node scripts/verify-quiz.mjs` — Kiểm tra schema 68 câu hỏi và chạy 100.000 lần mô phỏng Monte Carlo đối chiếu đáp án (thêm `--write` để ghi vào `db.json`).
- `node scripts/verify-exercises.mjs` — Kiểm tra 13 bài tập kiểm định giả thuyết (6 dạng, 5 bước/bài) và độ chính xác bảng phân vị (thêm `--write` để ghi vào `db.json`).
- `node scripts/check-links.mjs` — Kiểm tra toàn bộ liên kết nội bộ trong HTML và JS.

## Quản lý dự án, Pull Requests & Minh chứng Video OBS

### Liên kết quản trị dự án
| Hạng mục | Liên kết / Vị trí |
| :--- | :--- |
| **Kho mã nguồn GitHub** | https://github.com/Son-55/cse122--StatLens---we-are-bear |
| **Bảng Trello / Notion** | `[Cập nhật link bảng Trello/Notion của nhóm]` |
| **Wireframe / Mockup thiết kế** | `design/mockups/sv2/` (12 màn hình `.md` + `.svg`) · `design/figma-link.txt` |
| **Báo cáo khai báo AI** | `docs/ai-usage-report.md` |
| **Theo dõi yêu cầu thay đổi** | `docs/CHANGE_REQUESTS.md` |

### Danh sách Pull Requests & Nhánh chính
| PR / Nhánh | Thành viên | Phạm vi chính | Trạng thái |
| :--- | :---: | :--- | :---: |
| `PR #2` — `feature/sv2-teacher-dashboard-ops` | SV2 (`gnoTh07`) | CR-01 (`teacher/dashboard.html`, `css/teacher.css`), CR-02 (`teacher/class-analysis.html`), lọc lớp `grading.html`, CR-03 (trình đọc 3 cột + 14 minh họa SVG `lesson-visuals.js`) | Đã merge / đang cập nhật |
| `feature/sv2-design-and-ownership` | SV2 (`gnoTh07`) | Phân công lại cụm Bài giảng cho SV2 + bộ 12 wireframe/mockup `design/mockups/sv2/` | Đã merge `main` |
| `feature/sv2-lessons-ui-overhaul` | SV2 (`gnoTh07`) | Đại tu giao diện lộ trình 14 bài giảng (`lessons.html`) & trình đọc 3 cột (`lesson.html`) | Đã merge `main` |
| `feature/sv3-polish-and-integration` | SV3 (`tasoat-pixel`) | Tích hợp & tinh chỉnh hạ tầng / giao diện chung | Đã merge `main` |
| `feature/sv1-...` | SV1 (`Son-55`) | `[Cập nhật PR/nhánh chính tiếp theo của SV1]` | Chờ cập nhật |

### Thư mục / Link Video OBS của 3 sinh viên
| Thành viên | Tài khoản GitHub | Quy ước tên file video OBS (`docs/team-assignment.md`) | Thư mục / Link Drive |
| :---: | :---: | :--- | :--- |
| **SV1** | `Son-55` | `SV1-01-smart-wiki.mp4`, `SV1-02-roguelike-game.mp4`, `SV1-03-stats-calculator.mp4`, `SV1-04-student-dashboard.mp4` | `[Cập nhật link thư mục OBS SV1]` |
| **SV2** | `gnoTh07` | `SV2-01-lesson-2mode.mp4`, `SV2-02-quiz-bank-sim.mp4`, `SV2-03-lesson-editor.mp4`, `SV2-04-grading-flow.mp4`, `SV2-05-class-analysis.mp4` | `[Cập nhật link thư mục OBS SV2]` |
| **SV3** | `tasoat-pixel` | `SV3-01-distribution-explorer.mp4`, `SV3-02-admin-game-config.mp4`, `SV3-03-api-fallback-architecture.mp4` | `[Cập nhật link thư mục OBS SV3]` |

## Backlog mở rộng thẻ Roguelike (cho phiên bản sau MVP)
Nhờ thiết kế `effectHandlers` trong `js/games/cards.js`, có thể thêm nhanh các loại thẻ mới:
- Thẻ **Hồi 1 mạng ❤️** (tối đa không vượt `maxLives`).
- Thẻ **Giảm 50% chi phí Mô phỏng** trong tầng tiếp theo.
- Thẻ **Nhân đôi điểm câu tiếp theo (×2)**.
- Thẻ **Khiên bảo vệ chuỗi đúng** (sai 1 câu không mất streak).
