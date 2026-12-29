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

    const sortedLessons = [...lessons].sort((a, b) => Number(a.id) - Number(b.id));
    const totalLessons = sortedLessons.length || 14;
    const progressMap = new Map(progress.map((p) => [Number(p.lessonId), p]));
    const completedCount = progress.filter((p) => p.status === 'completed').length;
    const progressPct = Math.round((completedCount / totalLessons) * 100);

    // Lọc danh sách bài tập đang mở do giảng viên giao
    const activeExercises = exercises.filter((e) => e.active !== false);
    const exMap = new Map(exercises.map((e) => [Number(e.id), e.title]));

    // Ghi nhận trạng thái bài nộp mới nhất theo từng exerciseId
    const latestSubByEx = new Map();
    for (const s of submissions) {
      const eid = Number(s.exerciseId);
      if (!latestSubByEx.has(eid)) latestSubByEx.set(eid, s);
    }

    const submittedExCount = activeExercises.filter((e) => latestSubByEx.has(Number(e.id))).length;
    const pendingTasks = activeExercises.filter((e) => {
      const sub = latestSubByEx.get(Number(e.id));
      return !sub || sub.status === 'failed';
    });

    // Tính điểm trung bình trên các bài tập đã được chấm điểm
    const gradedSubs = submissions.filter((s) => s.score !== null && s.score !== undefined && !Number.isNaN(Number(s.score)));
    const avgScore = gradedSubs.length
      ? (gradedSubs.reduce((sum, s) => sum + Number(s.score), 0) / gradedSubs.length).toFixed(1)
      : null;

    const unreadNotifs = notifications.filter((n) => !n.read);

    // Danh sách bài giảng đang học dở hoặc bài tiếp theo cần học
    const inProgressLessons = sortedLessons.filter((l) => progressMap.get(Number(l.id))?.status === 'in_progress');
    const notStartedLessons = sortedLessons.filter((l) => !progressMap.has(Number(l.id)) || progressMap.get(Number(l.id))?.status === 'not_started');
    const suggestedLessons = [...inProgressLessons, ...notStartedLessons].slice(0, 4);

    root.innerHTML = `<div class="card"><span class="kpi-value">${completedCount}/${totalLessons}</span></div>`;
  } catch (err) {
    renderError(root, { message: err.message, onRetry: init });
  }
}

init();