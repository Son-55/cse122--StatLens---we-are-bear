// Danh sách 14 bài giảng chia theo 4 cụm chương, lộ trình tiến độ, tab chương & tìm kiếm
import { api } from '../api.js';
import { getSession } from '../auth.js';
import { renderLoading, renderEmpty, renderError, escapeHtml } from '../ui.js';

const root = document.getElementById('lessons-root');
const searchInput = document.getElementById('search-lessons');
const statusSelect = document.getElementById('filter-status');
const progressText = document.getElementById('lessons-progress-text');
const progressFill = document.getElementById('lessons-progress-fill');
const statCompletedEl = document.getElementById('stat-completed');
const statInProgressEl = document.getElementById('stat-in-progress');
const statNotStartedEl = document.getElementById('stat-not-started');
const resumeBtn = document.getElementById('btn-resume-lesson');
const resumeHint = document.getElementById('resume-lesson-hint');
const chapterTabsEl = document.getElementById('chapter-tabs');

const session = getSession();
let lessons = [];
let chapters = [];
let progressMap = new Map();
let activeChapterId = 'all';

function statusBadge(status) {
  if (status === 'completed') return '<span class="badge badge-success">✓ Đã hoàn thành</span>';
  if (status === 'in_progress') return '<span class="badge badge-warning">Đang học</span>';
  return '<span class="badge">Chưa học</span>';
}

// Ước lượng thời gian đọc (phút) dựa trên tổng số từ trong các mục bài giảng
function estimateReadingMinutes(lesson) {
  const words = (lesson.sections || []).reduce((sum, sec) => {
    const text = `${sec.formalMd || ''} ${sec.title || ''}`.trim();
    return sum + (text ? text.split(/\s+/).length : 0);
  }, 0);
  return Math.max(3, Math.round(words / 200));
}

// Kiểm tra sinh viên đã lưu ghi chú cá nhân cho bài giảng này chưa
function hasLessonNotes(lessonId) {
  try {
    const raw = localStorage.getItem(`statlens:notes:${session.id}:${lessonId}`);
    if (!raw) return false;
    const obj = JSON.parse(raw);
    return Object.values(obj || {}).some((val) => String(val || '').trim().length > 0);
  } catch {
    return false;
  }
}

function renderChapterTabs() {
  if (!chapterTabsEl) return;
  const tabsHtml = [
    `<button type="button" class="chapter-tab${activeChapterId === 'all' ? ' active' : ''}" role="tab" aria-selected="${activeChapterId === 'all'}" data-chapter="all">Tất cả ${lessons.length} bài</button>`,
    ...chapters.map((ch) => {
      const idStr = String(ch.id);
      const isCur = activeChapterId === idStr;
      return `<button type="button" class="chapter-tab${isCur ? ' active' : ''}" role="tab" aria-selected="${isCur}" data-chapter="${escapeHtml(idStr)}">${escapeHtml(ch.title)}</button>`;
    })
  ].join('');

  chapterTabsEl.innerHTML = tabsHtml;
  chapterTabsEl.querySelectorAll('.chapter-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeChapterId = btn.dataset.chapter;
      renderChapterTabs();
      renderList();
    });
  });
}

function updateRoadmapBanner() {
  let completedCount = 0;
  let inProgressCount = 0;
  let notStartedCount = 0;

  for (const l of lessons) {
    const st = progressMap.get(l.id)?.status || 'not_started';
    if (st === 'completed') completedCount++;
    else if (st === 'in_progress') inProgressCount++;
    else notStartedCount++;
  }

  const pct = lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0;
  progressText.textContent = `${completedCount}/${lessons.length} bài (${pct}%)`;
  progressFill.style.width = `${pct}%`;

  if (statCompletedEl) statCompletedEl.textContent = String(completedCount);
  if (statInProgressEl) statInProgressEl.textContent = String(inProgressCount);
  if (statNotStartedEl) statNotStartedEl.textContent = String(notStartedCount);

  if (resumeBtn && resumeHint && lessons.length > 0) {
    const nextInProgress = lessons.find((l) => progressMap.get(l.id)?.status === 'in_progress');
    const nextTodo = lessons.find((l) => (progressMap.get(l.id)?.status || 'not_started') === 'not_started');
    const target = nextInProgress || nextTodo || lessons[lessons.length - 1];
    resumeBtn.href = `lesson.html?id=${target.id}`;
    if (nextInProgress) {
      resumeHint.textContent = `Tiếp tục bài đang học dở: ${target.title}`;
      resumeBtn.textContent = `▶ Học tiếp Bài ${target.id}`;
    } else if (nextTodo) {
      resumeHint.textContent = `Bài tiếp theo trong lộ trình: ${target.title}`;
      resumeBtn.textContent = `▶ Bắt đầu Bài ${target.id}`;
    } else {
      resumeHint.textContent = 'Bạn đã hoàn thành toàn bộ 14 bài giảng!';
      resumeBtn.textContent = `✓ Ôn lại Bài ${target.id}`;
    }
  }
}

function renderList() {
  const q = searchInput.value.trim().toLowerCase();
  const statusFilter = statusSelect.value;

  updateRoadmapBanner();

  const htmlParts = [];
  let matchedTotal = 0;

  for (const ch of chapters) {
    if (activeChapterId !== 'all' && String(ch.id) !== activeChapterId) continue;

    const chLessons = lessons.filter((l) => {
      if (!ch.lessonIds.includes(l.id)) return false;
      const st = progressMap.get(l.id)?.status || 'not_started';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (q) {
        const hay = `${l.title} ${l.everydayTitle} ${l.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (chLessons.length === 0) continue;
    matchedTotal += chLessons.length;

    const cardsHtml = chLessons.map((l) => {
      const st = progressMap.get(l.id)?.status || 'not_started';
      const secCount = (l.sections || []).length;
      const mins = estimateReadingMinutes(l);
      const noted = hasLessonNotes(l.id);
      return `
        <article class="card">
          <div class="row-between mb-2">
            <span class="badge badge-primary">Bài ${l.id}</span>
            ${statusBadge(st)}
          </div>
          <h3 class="card-title mb-2">${escapeHtml(l.title.replace(/^Bài\s+\d+:\s*/i, ''))}</h3>
          <p class="text-sm text-muted mb-2">${escapeHtml(l.summary || '')}</p>
          <div class="lesson-card-meta">
            <span>📑 ${secCount} mục</span>
            <span>⏱ ~${mins} phút đọc</span>
            ${noted ? '<span>📝 Có ghi chú</span>' : ''}
          </div>
          <div class="row-between">
            <a class="btn btn-primary btn-sm" href="lesson.html?id=${l.id}">Vào học →</a>
            <a class="btn btn-ghost btn-sm" href="game.html?lesson=${l.id}">🎲 Luyện tập</a>
          </div>
        </article>
      `;
    }).join('');

    htmlParts.push(`
      <section>
        <h2 class="section-heading">${escapeHtml(ch.title)}</h2>
        <p class="section-desc">${escapeHtml(ch.description)}</p>
        <div class="grid grid-3">${cardsHtml}</div>
      </section>
    `);
  }

  if (matchedTotal === 0) {
    renderEmpty(root, {
      title: 'Không tìm thấy bài giảng phù hợp',
      message: 'Hãy thử từ khóa khác hoặc đặt lại bộ lọc chương và trạng thái.',
      actionText: 'Xóa bộ lọc',
      onAction: () => {
        searchInput.value = '';
        statusSelect.value = 'all';
        activeChapterId = 'all';
        renderChapterTabs();
        renderList();
      }
    });
    return;
  }

  root.innerHTML = htmlParts.join('');
}

async function init() {
  renderLoading(root, 5);
  try {
    const [ls, chs, prog] = await Promise.all([
      api.list('lessons'),
      api.list('chapters'),
      api.list('progress', { filter: { userId: session.id } })
    ]);
    lessons = ls;
    chapters = chs;
    progressMap = new Map(prog.map((p) => [Number(p.lessonId), p]));
    renderChapterTabs();
    renderList();
  } catch (err) {
    renderError(root, { message: err.message, onRetry: init });
  }
}

searchInput.addEventListener('input', renderList);
statusSelect.addEventListener('change', renderList);
init();
