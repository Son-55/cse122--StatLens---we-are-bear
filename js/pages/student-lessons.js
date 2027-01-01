// Danh sách 14 bài giảng: Banner Học tiếp, 3 chỉ số cá nhân, Tab 4 chương, tiến độ mục & badge ghi chú/bookmark
import { api } from '../api.js';
import { getSession } from '../auth.js';
import { renderLoading, renderEmpty, renderError, escapeHtml } from '../ui.js';

const root = document.getElementById('lessons-root');
const searchInput = document.getElementById('search-lessons');
const statusSelect = document.getElementById('filter-status');
const progressText = document.getElementById('lessons-progress-text');
const progressFill = document.getElementById('lessons-progress-fill');
const chapterTabsEl = document.getElementById('chapter-tabs');
const resumeTitleEl = document.getElementById('resume-title');
const resumeSubEl = document.getElementById('resume-subtitle');
const resumeBtn = document.getElementById('btn-resume-lesson');
const statDoneEl = document.getElementById('stat-done-count');
const statNotesEl = document.getElementById('stat-notes-count');
const statBmEl = document.getElementById('stat-bm-count');

const session = getSession();
const userId = session?.id || 'guest';

let lessons = [];
let chapters = [];
let progressMap = new Map();
let activeChapterId = 'all';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function getLessonLocalMeta(lesson) {
  const notes = readJson(`statlens:notes:${userId}:${lesson.id}`, {});
  const noteCount = Object.values(notes).filter((v) => String(v || '').trim().length > 0).length;

  const allBm = readJson(`statlens:bookmarks:${userId}`, {});
  const bmKeys = Array.isArray(allBm[lesson.id]) ? allBm[lesson.id] : [];
  const firstBmSection = (lesson.sections || []).find((s) => bmKeys.includes(s.key)) || null;

  const secDoneArr = readJson(`statlens:secProgress:${userId}:${lesson.id}`, []);
  const totalSec = (lesson.sections || []).length;
  const doneSec = Array.isArray(secDoneArr)
    ? (lesson.sections || []).filter((s) => secDoneArr.includes(s.key)).length
    : 0;

  let words = 0;
  for (const sec of lesson.sections || []) {
    for (const blk of sec.blocks || []) {
      words += String(blk.formalMd || '').split(/\s+/).filter(Boolean).length;
    }
  }
  const readMins = Math.max(3, Math.round(words / 180));

  return { noteCount, bmCount: bmKeys.length, firstBmSection, doneSec, totalSec, readMins };
}

function statusBadge(status) {
  if (status === 'completed') return '<span class="badge badge-success">✓ Đã hoàn thành</span>';
  if (status === 'in_progress') return '<span class="badge badge-warning">Đang học</span>';
  return '<span class="badge">Chưa học</span>';
}

function renderChapterTabs() {
  if (!chapterTabsEl) return;
  const tabs = [
    { id: 'all', label: `Tất cả (${lessons.length} bài)` },
    ...chapters.map((c, idx) => ({
      id: String(c.id),
      label: `Chương ${idx + 1} (${c.lessonIds.length} bài)`
    }))
  ];
  chapterTabsEl.innerHTML = tabs.map((t) => {
    const active = String(activeChapterId) === t.id;
    return `<button type="button" class="chapter-tab${active ? ' active' : ''}" role="tab" aria-selected="${String(active)}" data-ch-tab="${escapeHtml(t.id)}">${escapeHtml(t.label)}</button>`;
  }).join('');

  chapterTabsEl.querySelectorAll('[data-ch-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeChapterId = btn.dataset.chTab;
      renderChapterTabs();
      renderList();
    });
  });
}

function renderBanner() {
  const completedCount = lessons.filter((l) => progressMap.get(l.id)?.status === 'completed').length;
  const pct = lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0;
  progressText.textContent = `${completedCount}/${lessons.length} bài (${pct}%)`;
  progressFill.style.width = `${pct}%`;

  let totalNotes = 0;
  let totalBm = 0;
  for (const l of lessons) {
    const m = getLessonLocalMeta(l);
    totalNotes += m.noteCount;
    totalBm += m.bmCount;
  }
  if (statDoneEl) statDoneEl.textContent = `${completedCount}/${lessons.length}`;
  if (statNotesEl) statNotesEl.textContent = String(totalNotes);
  if (statBmEl) statBmEl.textContent = String(totalBm);

  // Tìm bài học tiếp theo
  const last = readJson(`statlens:lastLesson:${userId}`, null);
  let targetLesson = last ? lessons.find((l) => l.id === Number(last.lessonId)) : null;
  if (!targetLesson) targetLesson = lessons.find((l) => progressMap.get(l.id)?.status === 'in_progress');
  if (!targetLesson) targetLesson = lessons.find((l) => progressMap.get(l.id)?.status !== 'completed') || lessons[0];

  if (targetLesson) {
    resumeTitleEl.textContent = targetLesson.title;
    const sec = last?.lessonId === targetLesson.id && last.sectionKey
      ? (targetLesson.sections || []).find((s) => s.key === last.sectionKey)
      : null;
    resumeSubEl.textContent = sec
      ? `Bạn đang dừng ở mục: ${sec.title}`
      : (targetLesson.summary || 'Sẵn sàng vào học với 3 chế độ và minh họa tương tác.');
    resumeBtn.href = sec ? `lesson.html?id=${targetLesson.id}#${sec.anchorId}` : `lesson.html?id=${targetLesson.id}`;
  }
}

function renderList() {
  const q = searchInput.value.trim().toLowerCase();
  const statusFilter = statusSelect.value;

  const htmlParts = [];
  let matchedTotal = 0;

  for (const ch of chapters) {
    if (activeChapterId !== 'all' && String(ch.id) !== activeChapterId) continue;

    const chLessons = lessons.filter((l) => {
      if (!ch.lessonIds.includes(l.id)) return false;
      const st = progressMap.get(l.id)?.status || 'not_started';
      const meta = getLessonLocalMeta(l);
      if (statusFilter === 'bookmarked' && meta.bmCount === 0) return false;
      else if (statusFilter === 'noted' && meta.noteCount === 0) return false;
      else if (!['all', 'bookmarked', 'noted'].includes(statusFilter) && st !== statusFilter) return false;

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
      const meta = getLessonLocalMeta(l);
      const secPct = meta.totalSec ? Math.round((meta.doneSec / meta.totalSec) * 100) : 0;
      const bmLink = meta.firstBmSection
        ? `<a class="lesson-card-chip chip-bm" href="lesson.html?id=${l.id}#${escapeHtml(meta.firstBmSection.anchorId)}" title="Nhảy tới mục cần ôn">🔖 ${meta.bmCount} cần ôn</a>`
        : '';
      const noteBadge = meta.noteCount > 0
        ? `<span class="lesson-card-chip chip-note">📝 ${meta.noteCount} ghi chú</span>`
        : '';

      return `
        <article class="card lesson-catalog-card">
          <div class="row-between mb-2">
            <span class="badge badge-primary">Bài ${l.id}</span>
            ${statusBadge(st)}
          </div>
          <h3 class="card-title mb-2">${escapeHtml(l.title.replace(/^Bài\s+\d+:\s*/i, ''))}</h3>
          <p class="text-sm text-muted mb-3">${escapeHtml(l.summary || '')}</p>
          <div class="lesson-card-meta">
            <span class="lesson-card-chip">⏱ ~${meta.readMins} phút</span>
            <span class="lesson-card-chip">✓ ${meta.doneSec}/${meta.totalSec} mục</span>
            ${noteBadge}
            ${bmLink}
          </div>
          <div class="progress-track lesson-card-progress mb-3">
            <div class="progress-fill" data-pct="${secPct}"></div>
          </div>
          <div class="row-between mt-auto">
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
      message: 'Hãy thử từ khóa khác hoặc đặt lại bộ lọc chương / trạng thái.',
      actionText: 'Xóa bộ lọc',
      onAction: () => {
        activeChapterId = 'all';
        searchInput.value = '';
        statusSelect.value = 'all';
        renderChapterTabs();
        renderList();
      }
    });
    return;
  }

  root.innerHTML = htmlParts.join('');
  root.querySelectorAll('.lesson-card-progress .progress-fill').forEach((el) => {
    el.style.width = `${el.dataset.pct || 0}%`;
  });
}

async function init() {
  renderLoading(root, 5);
  try {
    const [ls, chs, prog] = await Promise.all([
      api.list('lessons'),
      api.list('chapters'),
      api.list('progress', { filter: { userId } })
    ]);
    lessons = ls;
    chapters = chs;
    progressMap = new Map(prog.map((p) => [Number(p.lessonId), p]));
    renderBanner();
    renderChapterTabs();
    renderList();
  } catch (err) {
    renderError(root, { message: err.message, onRetry: init });
  }
}

searchInput.addEventListener('input', renderList);
statusSelect.addEventListener('change', renderList);
init();
