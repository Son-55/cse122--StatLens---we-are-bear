// Trang hồ sơ cá nhân: xem và cập nhật ảnh đại diện, thông tin tài khoản, mật khẩu
import { api } from '../api.js';
import { getSession, saveSession, ROLE_LABELS, AVATAR_OPTIONS, getAvatar } from '../auth.js';
import { refreshLayout } from '../main.js';
import { renderLoading, renderError, escapeHtml, clearFormErrors, setFieldError, toast } from '../ui.js';

const root = document.getElementById('profile-root');
const session = getSession();

async function loadProfile() {
  renderLoading(root, 4);
  try {
    const user = await api.get('users', session.id);
    const currentAvatar = getAvatar(user);
    const avatarChoices = AVATAR_OPTIONS.some((item) => item.emoji === currentAvatar)
      ? AVATAR_OPTIONS
      : [{ emoji: currentAvatar, label: 'Hiện tại' }, ...AVATAR_OPTIONS];

    root.innerHTML = `
      <section class="card">
        <h2 class="card-title mb-4">Thông tin tài khoản</h2>
        <form id="profile-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="p-avatar">Ảnh đại diện</label>
            <div class="avatar-field">
              <span class="profile-avatar" id="p-avatar-preview" aria-hidden="true">${escapeHtml(currentAvatar)}</span>
              <select class="form-select" id="p-avatar" name="avatar" aria-describedby="p-avatar-hint">
                ${avatarChoices.map((item) => `
                  <option value="${escapeHtml(item.emoji)}" ${item.emoji === currentAvatar ? 'selected' : ''}>${escapeHtml(item.emoji)} — ${escapeHtml(item.label)}</option>
                `).join('')}
              </select>
            </div>
            <span class="text-xs text-muted" id="p-avatar-hint">Biểu tượng này hiển thị cạnh tên của bạn trên thanh điều hướng.</span>
          </div>
          <div class="form-group">
            <label class="form-label" for="p-name">Họ và tên</label>
            <input class="form-input" id="p-name" name="name" value="${escapeHtml(user.name)}" required aria-describedby="err-p-name">
            <span class="field-error" id="err-p-name"></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="p-email">Email</label>
            <input class="form-input" id="p-email" value="${escapeHtml(user.email)}" disabled>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="p-class">Lớp / Đơn vị</label>
              <input class="form-input" id="p-class" name="className" value="${escapeHtml(user.className || '')}">
            </div>
            <div class="form-group">
              <label class="form-label" for="p-role">Vai trò</label>
              <input class="form-input" id="p-role" value="${escapeHtml(ROLE_LABELS[user.role] || user.role)}" disabled>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Lưu thay đổi</button>
        </form>
      </section>

      <section class="card">
        <h2 class="card-title mb-4">Đổi mật khẩu</h2>
        <form id="pass-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="old-pass">Mật khẩu hiện tại</label>
            <input class="form-input" id="old-pass" name="oldPass" type="password" autocomplete="current-password" required aria-describedby="err-old-pass">
            <span class="field-error" id="err-old-pass"></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="new-pass">Mật khẩu mới</label>
            <input class="form-input" id="new-pass" name="newPass" type="password" autocomplete="new-password" required aria-describedby="err-new-pass">
            <span class="field-error" id="err-new-pass"></span>
          </div>
          <button type="submit" class="btn btn-outline">Cập nhật mật khẩu</button>
        </form>
      </section>
    `;

    const avatarSelect = root.querySelector('#p-avatar');
    avatarSelect.addEventListener('change', () => {
      root.querySelector('#p-avatar-preview').textContent = avatarSelect.value;
    });

    root.querySelector('#profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      clearFormErrors(form);
      const name = form.name.value.trim();
      const className = form.className.value.trim();
      const avatar = form.avatar.value;
      if (name.length < 2) {
        setFieldError(form.name, 'Họ tên phải có ít nhất 2 ký tự.');
        form.name.focus();
        return;
      }
      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      try {
        const updated = await api.update('users', user.id, { name, className, avatar });
        Object.assign(user, updated);
        saveSession(updated);
        refreshLayout();
        toast('Đã cập nhật hồ sơ thành công!', 'success');
      } catch (err) {
        toast(err.message || 'Không thể cập nhật hồ sơ.', 'error');
      } finally {
        submitBtn.disabled = false;
      }
    });

    root.querySelector('#pass-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      clearFormErrors(form);
      const oldPass = form.oldPass.value;
      const newPass = form.newPass.value;
      let ok = true;
      if (oldPass !== user.password) {
        setFieldError(form.oldPass, 'Mật khẩu hiện tại không đúng.');
        ok = false;
      }
      if (newPass.length < 6) {
        setFieldError(form.newPass, 'Mật khẩu mới phải từ 6 ký tự trở lên.');
        ok = false;
      }
      if (newPass && newPass === oldPass) {
        setFieldError(form.newPass, 'Mật khẩu mới không được trùng mật khẩu hiện tại.');
        ok = false;
      }
      if (!ok) return;
      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      try {
        await api.update('users', user.id, { password: newPass });
        user.password = newPass;
        form.reset();
        toast('Đã đổi mật khẩu thành công!', 'success');
      } catch (err) {
        toast(err.message || 'Không thể đổi mật khẩu.', 'error');
      } finally {
        submitBtn.disabled = false;
      }
    });
  } catch (err) {
    renderError(root, { message: err.message, onRetry: loadProfile });
  }
}

loadProfile();
