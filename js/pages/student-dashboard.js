// Bảng điều khiển Sinh viên: tập trung tiến độ bài giảng, nhiệm vụ bài tập GV giao và thông báo học tập
import { api } from '../api.js';
import { getSession } from '../auth.js';
import { renderLoading, renderError, escapeHtml, formatDateTime, toast } from '../ui.js';

const root = document.getElementById('student-dash-root');
const greetingEl = document.getElementById('dash-greeting');
const session = getSession();

if (session) greetingEl.textContent = `Xin chào, ${session.name}`;

async function init() {
  renderLoading(root, 6);
  try {
    const [lessons, progress, exercises, submissions, notifications] = await Promise.all([
      api.list('lessons'),
      api.list('progress', { filter: { userId: session.id } }),
      api.list('exercises'),
      api.list('submissions', { filter: { userId: session.id }, sort: '-createdAt' }),
      api.list('notifications', { filter: { userId: session.id }, sort: '-createdAt' })
    ]);

    const completedCount = progress.filter((p) => p.status === 'completed').length;
    root.innerHTML = `<div class="card"><span class="kpi-value">${completedCount}</span></div>`;
  } catch (err) {
    renderError(root, { message: err.message, onRetry: init });
  }
}

init();