# 11 — Bàn chấm bài & Phản hồi Sinh viên (`teacher/grading.html`)

- **Tệp giao diện:** `pages/teacher/grading.html` (script: `js/pages/teacher-grading.js`, style: `css/teacher.css`)
- **Vai trò:** Giảng viên
- **CRUD / Trạng thái:** R/U (Duyệt hàng đợi `submissions`, đối chiếu 5 bước tự chấm, cập nhật `score`, `status`: `pending` / `passed` / `failed`, `feedback`, và tự động tạo thông báo trong `notifications`)
- **Trạng thái thiết kế:** Thiết kế mục tiêu — sẽ hiện thực ở Giai đoạn 4

## 1. Mục tiêu người dùng & Vấn đề liên quan
- Chuyển từ danh sách thẻ dài sang bố cục **Master–Detail Chấm bài chuyên nghiệp**: cột trái là hàng đợi bài nộp lọc theo trạng thái (`Đang chờ / Đạt / Chưa đạt`) & theo bài tập; cột phải hiển thị bảng đối chiếu chi tiết **Bước 1 → Bước 5** của sinh viên so với đáp án máy, kèm nút gợi ý nhận xét nhanh và form lưu điểm.
- Mỗi lần lưu điểm sẽ tự động tạo bản ghi `notifications` báo về cho đúng sinh viên đó.
- **Vấn đề đề tài liên quan (`detai.md`):** **P3** (chấm bài kiểm định nhất quán theo từng bước suy luận và phản hồi kịp thời).

## 2. Wireframe ASCII

### Desktop (≥ 1024px — Master–Detail: Hàng đợi trái | Đối chiếu B1→B5 & Chấm điểm phải)
```text
+----------------------------------------------------------------------------------+
| Teacher Workspace > Chấm bài & Phản hồi Sinh viên             [Chờ chấm: 3 bài]  |
+----------------------------------------------------------------------------------+
| HÀNG ĐỢI BÀI NỘP (38% Trái)          | CHI TIẾT BÀI LÀM & CHẤM ĐIỂM (62% Phải)   |
| +----------------------------------+ | +---------------------------------------+ |
| | [Đang chờ v] [Tất cả bài tập  v] | | | Nguyễn Văn A (SV1) · #1. Kiểm định TB | |
| | +------------------------------+ | | | Tự chấm: 8/10 | Stat: 2.50 | p=0.0124 | |
| | |*Nguyễn Văn A · Bài #1*       | | | | BẢNG ĐỐI CHIẾU 5 BƯỚC (B1 -> B5)      | |
| | | Tự chấm 8/10    [Đang chờ]   | | | | B1: H0/H1 [✓] | B2: Chọn Z [✓]        | |
| | +------------------------------+ | | | B3: Z_qs  [✓] | B4: W_a    [✗]        | |
| | | Trần Thị B · Bài #5          | | | | B5: Kết luận [✓]                      | |
| | | Tự chấm 6/10    [Đang chờ]   | | | | Suy luận của SV: "Vì Z_qs nằm trong.."| |
| | +------------------------------+ | | +---------------------------------------+ |
| | | Lê Minh C · Bài #2           | | | | FORM CHẤM ĐIỂM & GỬI THÔNG BÁO        | |
| | | Điểm GV: 9/10   [Đạt]        | | | | Điểm (0-10): [8.5] | KQ: [Đạt      v] | |
| +----------------------------------+ | | Gợi ý nhanh: [+Tốt] [+Xem lại B4]     | |
|                                      | | Nhận xét: [Textarea nhận xét...]      | |
|                                      | | [💾 Lưu điểm & Gửi thông báo cho SV]  | |
|                                      | +---------------------------------------+ |
+----------------------------------------------------------------------------------+
```

### Mobile (≤ 767px)
```text
+-----------------------------+
| [SL] StatLens        🌙 [☰] |
+-----------------------------+
| Chấm bài & Phản hồi         |
| [Đang chờ v] [Tất cả bài v] |
+-----------------------------+
| Hàng đợi bài nộp (chọn 1):  |
| *Nguyễn Văn A · #1 [Chờ]*   |
| Trần Thị B · #5 [Chờ]       |
+-----------------------------+
| Đối chiếu B1✓ B2✓ B3✓ B4✗ B5✓|
| Suy luận của SV...          |
| Điểm [8.5] | KQ [Đạt v]     |
| Nhận xét: [Input...]        |
| [Lưu điểm & Gửi thông báo]  |
+-----------------------------+
```

## 3. Bảng thành phần & Dữ liệu nguồn

| Vùng giao diện | Thẻ HTML ngữ nghĩa | Entity / Trường dữ liệu nguồn |
| :--- | :--- | :--- |
| Bộ lọc & Hàng đợi bài nộp | `<aside>`, `<select>`, `<button class="gr-queue-item">` | `submissions[]` (`id`, `studentName`, `userId`, `exerciseId`, `autoScore`, `status`, `score`, `createdAt`), `exercises[]` (`id`, `title`) |
| Bảng đối chiếu 5 bước | `<section>`, `<table class="data-table">` | `sub.stepResults[]` (`step`, `answer`, `correct`), `sub.computedStat`, `sub.pValue`, `sub.decision`, `sub.explanation` |
| Form chấm điểm & gợi ý nhận xét | `<form data-grade-form>`, `<input type="number">`, `<select>`, `<textarea>` | Cập nhật `submissions` (`score`, `status`: `passed` \| `failed`, `feedback`) và `api.create('notifications', { userId, title, body, read: false, createdAt })` |

## 4. Trạng thái bắt buộc
- **Đang tải:** Skeleton khi tải song song `submissions` và `exercises`.
- **Rỗng:** Khi không có bài nộp trong trạng thái lọc → `renderEmpty`.
- **Lỗi & Validation:** Điểm bắt buộc là số hợp lệ trong `[0, 10]`; lỗi mạng hiển thị `renderError` kèm nút **"Thử lại"**.
- **Thành công & Trạng thái nghiệp vụ:** Phân biệt rõ 3 trạng thái `Đang chờ` (`pending`), `Đạt` (`passed`), `Chưa đạt` (`failed`); sau khi chấm, hiện toast xác nhận đã lưu điểm và gửi thông báo tới sinh viên, tự động chuyển sang bài chờ chấm tiếp theo.

## 5. Responsive, Khả năng tiếp cận (a11y) & Kịch bản OBS
- **Responsive:** Desktop chia 2 cột Master–Detail (38% / 62%); Mobile xếp danh sách chọn ở trên, khung chấm chi tiết ở dưới.
- **a11y:** Mục đang chọn trong hàng đợi có `aria-current="true"`, các ô điểm/trạng thái/nhận xét đều có `<label>`, biểu tượng `✓`/`✗` đi kèm chữ cho từng bước.
- **Kịch bản chỉnh sửa nóng cho video OBS (5 phút):** Thêm chip nhận xét nhanh **"+ Nhắc kiểm tra dấu 1 phía/2 phía ở Bước 4"** nối tự động vào ô nhận xét trong `teacher-grading.js`, chấm thử 1 bài `pending` và mở sang tài khoản SV kiểm tra thông báo mới rồi commit.
