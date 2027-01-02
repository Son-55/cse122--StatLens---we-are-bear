// Trang cài đặt: lưu theme, chế độ bài giảng mặc định, tốc độ animation và khôi phục dữ liệu mẫu
import { api } from '../api.js';
import { applyTheme, getTheme } from '../main.js';
import { confirmDialog, toast } from '../ui.js';

const LESSON_MODE_KEY = 'statlens:lessonMode';
const GAME_ANIM_KEY = 'statlens:gameAnim';

const form = document.getElementById('settings-form');
const modeBadge = document.getElementById('api-mode-badge');
const resetBtn = document.getElementById('btn-reset-db');
let currentMode = 'local';

form.theme.value = getTheme();
form.lessonMode.value = localStorage.getItem(LESSON_MODE_KEY) || 'formal';
form.gameAnim.value = localStorage.getItem(GAME_ANIM_KEY) || 'normal';

form.addEventListener('submit', (e) => {
  e.preventDefault();
  applyTheme(form.theme.value);
  localStorage.setItem(LESSON_MODE_KEY, form.lessonMode.value);
  localStorage.setItem(GAME_ANIM_KEY, form.gameAnim.value);
  toast('Đã lưu cài đặt cá nhân!', 'success');
});

api.getMode()
  .then((m) => {
    currentMode = m;
    modeBadge.textContent = m === 'server' ? 'JSON Server (localhost:3000)' : 'LocalStorage (seed từ db.json)';
    if (m === 'server') {
      resetBtn.disabled = true;
      resetBtn.title = 'Chỉ khả dụng khi ứng dụng chạy ở chế độ LocalStorage (không có JSON Server).';
    }
  })
  .catch(() => {
    modeBadge.textContent = 'Không xác định (đang dùng LocalStorage)';
  });

resetBtn.addEventListener('click', async () => {
  if (currentMode === 'server') {
    toast('Đang kết nối JSON Server nên không thể khôi phục dữ liệu LocalStorage.', 'info');
    return;
  }
  const ok = await confirmDialog({
    title: 'Khôi phục dữ liệu mẫu?',
    message: 'Toàn bộ thay đổi lưu trong LocalStorage sẽ bị xóa và tải lại từ db.json.',
    confirmText: 'Khôi phục ngay',
    danger: true
  });
  if (!ok) return;
  resetBtn.disabled = true;
  try {
    await api.resetLocalDb();
    toast('Đã khôi phục dữ liệu mẫu thành công! Đang tải lại trang...', 'success');
    setTimeout(() => window.location.reload(), 700);
  } catch (err) {
    resetBtn.disabled = false;
    toast(err.message || 'Không thể khôi phục dữ liệu mẫu.', 'error');
  }
});
