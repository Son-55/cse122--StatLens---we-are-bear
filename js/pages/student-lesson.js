// Trang chi tiết bài giảng: Trình đọc 3 cột (TOC | Bài giảng + SVG tương tác + Inline Quiz | Ghi chú/Wiki/Công thức)
import { api } from '../api.js';
import { getSession } from '../auth.js';
import {
  mountLessonReader,
  renderLessonWikiIndex,
  extractLessonFormulas,
  getSavedFontScale,
  saveFontScale
} from '../modules/lesson-renderer.js';
import { renderLoading, renderError, toast, escapeHtml } from '../ui.js';

const params = new URLSearchParams(window.location.search);
const lessonId = Math.max(1, Math.min(14, Number(params.get('id')) || 1));
const session = getSession();
const userId = session?.id || 'guest';

const NOTES_KEY = `statlens:notes:${userId}:${lessonId}`;
const BOOKMARKS_KEY = `statlens:bookmarks:${userId}`;
const SEC_PROGRESS_KEY = `statlens:secProgress:${userId}:${lessonId}`;
const LAST_LESSON_KEY = `statlens:lastLesson:${userId}`;

// DOM refs
const shellEl = document.getElementById('lesson-shell');
const titleEl = document.getElementById('lesson-title');
const summaryEl = document.getElementById('lesson-summary');
const readTimeEl = document.getElementById('meta-read-time');
const metaSecProgEl = document.getElementById('meta-section-progress');
const tocProgFillEl = document.getElementById('toc-progress-fill');
const tocProgTextEl = document.getElementById('toc-progress-text');
const articleEl = document.getElementById('lesson-article');
const tocAsideEl = document.getElementById('lesson-toc-aside');
const tocBackdropEl = document.getElementById('toc-backdrop');
const tocEl = document.getElementById('lesson-toc-list');
const footerNavEl = document.getElementById('lesson-footer-nav');

const markBtn = document.getElementById('btn-mark-complete');
const practiceLink = document.getElementById('btn-practice-lesson');
const toggleAllBtn = document.getElementById('btn-toggle-all-reallife');
const progressFillEl = document.getElementById('reading-progress-fill');
const modeButtons = Array.from(document.querySelectorAll('.mode-btn'));
const scaleButtons = Array.from(document.querySelectorAll('[data-font-scale]'));
const focusBtn = document.getElementById('btn-focus-mode');
const toggleToolsBtn = document.getElementById('btn-toggle-tools');
const printBtn = document.getElementById('btn-print-lesson');
const mobileTocBtn = document.getElementById('btn-mobile-toc');
const closeTocBtn = document.getElementById('btn-close-toc');

const toolTabBtns = Array.from(document.querySelectorAll('[data-tool-tab]'));
const toolPanels = {
  notes: document.getElementById('panel-notes'),
  wiki: document.getElementById('panel-wiki'),
  formulas: document.getElementById('panel-formulas')
};
const noteSectionTitleEl = document.getElementById('note-active-section-title');
const noteInputEl = document.getElementById('section-note-input');
const noteSaveStatusEl = document.getElementById('note-save-status');
const exportNotesBtn = document.getElementById('btn-export-notes');
const bookmarkCountEl = document.getElementById('bookmark-count');
const bookmarkListEl = document.getElementById('bookmark-list');
const wikiIndexEl = document.getElementById('lesson-wiki-index');
const formulaListEl = document.getElementById('lesson-formula-list');

let currentLesson = null;
let progressRecord = null;
let activeSectionKey = '';
let noteSaveTimer = null;
let readerApi = null;
let isFocusMode = false;
let isToolsCollapsed = false;

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

const notesMap = readJson(NOTES_KEY, {});
const notedSections = new Set(Object.keys(notesMap).filter((k) => String(notesMap[k] || '').trim().length > 0));
const allBookmarks = readJson(BOOKMARKS_KEY, {});
const bookmarkedSections = new Set(Array.isArray(allBookmarks[lessonId]) ? allBookmarks[lessonId] : []);
const sectionProgress = new Set(readJson(SEC_PROGRESS_KEY, []));

function saveLastLesson(secKey = activeSectionKey) {
  writeJson(LAST_LESSON_KEY, {
    lessonId,
    sectionKey: secKey || '',
    updatedAt: new Date().toISOString()
  });
}

function estimateReadingMinutes(lesson) {
  let words = 0;
  for (const sec of lesson.sections || []) {
    for (const blk of sec.blocks || []) {
      words += String(blk.formalMd || '').split(/\s+/).filter(Boolean).length;
    }
  }
  return Math.max(3, Math.round(words / 180));
}

function updateSectionProgressUI() {
  if (!currentLesson) return;
  const total = currentLesson.sections.length || 1;
  const done = currentLesson.sections.filter((s) => sectionProgress.has(s.key)).length;
  const pct = Math.round((done / total) * 100);

  if (metaSecProgEl) metaSecProgEl.textContent = `✓ Đã đọc ${done}/${total} mục`;
  if (tocProgTextEl) tocProgTextEl.textContent = `${done}/${total} mục (${pct}%)`;
  if (tocProgFillEl) tocProgFillEl.style.width = `${pct}%`;

  const isCompleted = progressRecord?.status === 'completed';
  if (!isCompleted && done === total) {
    markBtn.classList.add('btn-ready-pulse');
  } else {
    markBtn.classList.remove('btn-ready-pulse');
  }
}

function updateMarkButton() {
  const isDone = progressRecord?.status === 'completed';
  markBtn.textContent = isDone ? '✓ Đã hoàn thành bài này' : 'Đánh dấu đã học';
  markBtn.classList.toggle('btn-primary', isDone);
  markBtn.classList.toggle('btn-outline', !isDone);
  updateSectionProgressUI();
}

function renderBookmarksList() {
  if (!currentLesson || !bookmarkListEl) return;
  const items = currentLesson.sections.filter((s) => bookmarkedSections.has(s.key));
  if (bookmarkCountEl) bookmarkCountEl.textContent = String(items.length);

  if (!items.length) {
    bookmarkListEl.innerHTML = '<p class="text-xs text-muted">Chưa có mục nào được đánh dấu.</p>';
    return;
  }

  bookmarkListEl.innerHTML = items.map((s) => `
    <a class="bookmark-item" href="#${escapeHtml(s.anchorId)}" data-bm-jump="${escapeHtml(s.key)}">
      <span>🔖 ${escapeHtml(s.title)}</span>
    </a>
  `).join('');
}

function renderFormulaList(lesson) {
  if (!formulaListEl) return;
  const formulas = extractLessonFormulas(lesson);
  if (!formulas.length) {
    formulaListEl.innerHTML = '<p class="text-sm text-muted">Bài học này chủ yếu trình bày khái niệm trực quan, chưa có khối công thức $$ riêng.</p>';
    return;
  }

  formulaListEl.innerHTML = formulas.map((f) => `
    <button type="button" class="formula-index-item" data-formula-anchor="${escapeHtml(f.anchorId)}">
      <span class="formula-sec-label">${escapeHtml(f.sectionTitle)}</span>
      <span class="formula-latex">$$${escapeHtml(f.latex)}$$</span>
    </button>
  `).join('');

  if (typeof window.renderMathInElement === 'function') {
    window.renderMathInElement(formulaListEl, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false }
      ],
      throwOnError: false
    });
  }

  formulaListEl.querySelectorAll('[data-formula-anchor]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.formulaAnchor);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        target.classList.add('anchor-highlight');
        setTimeout(() => target.classList.remove('anchor-highlight'), 2000);
      }
    });
  });
}

function syncNoteEditor(sectionKey) {
  if (!currentLesson || !sectionKey) return;
  activeSectionKey = sectionKey;
  const sec = currentLesson.sections.find((s) => s.key === sectionKey);
  if (noteSectionTitleEl) noteSectionTitleEl.textContent = sec ? sec.title : sectionKey;
  if (noteInputEl) noteInputEl.value = notesMap[sectionKey] || '';
  if (noteSaveStatusEl) noteSaveStatusEl.textContent = notedSections.has(sectionKey) ? 'Đã lưu' : 'Sẵn sàng';
  saveLastLesson(sectionKey);
}

function applyFontScale(scale) {
  articleEl.dataset.fontScale = scale;
  scaleButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.fontScale === scale));
  saveFontScale(scale);
}

function setToolsCollapsed(collapsed) {
  isToolsCollapsed = collapsed;
  shellEl.classList.toggle('tools-collapsed', isToolsCollapsed);
  if (toggleToolsBtn) {
    toggleToolsBtn.setAttribute('aria-pressed', String(!isToolsCollapsed));
    toggleToolsBtn.textContent = isToolsCollapsed ? '🧰 Mở công cụ' : '🧰 Ẩn công cụ';
  }
}

function setFocusMode(enabled) {
  isFocusMode = enabled;
  shellEl.classList.toggle('is-focus', isFocusMode);
  document.body.classList.toggle('lesson-focus-active', isFocusMode);
  if (focusBtn) {
    focusBtn.setAttribute('aria-pressed', String(isFocusMode));
    focusBtn.classList.toggle('active', isFocusMode);
    focusBtn.textContent = isFocusMode ? '✕ Thoát tập trung' : '🎯 Tập trung';
  }
}

function openMobileToc() {
  tocAsideEl.classList.add('open');
  tocBackdropEl.hidden = false;
  tocBackdropEl.classList.add('open');
  mobileTocBtn?.setAttribute('aria-expanded', 'true');
}

function closeMobileToc() {
  tocAsideEl.classList.remove('open');
  tocBackdropEl.classList.remove('open');
  tocBackdropEl.hidden = true;
  mobileTocBtn?.setAttribute('aria-expanded', 'false');
}

function exportNotesMarkdown() {
  if (!currentLesson) return;
  const lines = [
    `# Ghi chú học tập — ${currentLesson.title}`,
    `> Xuất từ StatLens Learn lúc ${new Date().toLocaleString('vi-VN')}`,
    ''
  ];
  let hasContent = false;
  for (const sec of currentLesson.sections) {
    const note = (notesMap[sec.key] || '').trim();
    const isBm = bookmarkedSections.has(sec.key);
    if (!note && !isBm) continue;
    hasContent = true;
    lines.push(`## ${sec.title}${isBm ? ' [Cần ôn lại]' : ''}`);
    if (note) lines.push(note);
    lines.push('');
  }
  if (!hasContent) {
    toast('Bạn chưa có ghi chú hoặc mục đánh dấu nào để xuất.', 'warning');
    return;
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ghi-chu-bai-${lessonId}.md`;
  a.click();
  URL.revokeObjectURL(url);
  toast('Đã tải xuống tệp ghi chú (.md)!', 'success');
}

async function waitForKaTeX() {
  for (let i = 0; i < 30; i++) {
    if (typeof window.renderMathInElement === 'function') return;
    await new Promise((r) => setTimeout(r, 50));
  }
}

async function init() {
  renderLoading(articleEl, 6);
  applyFontScale(getSavedFontScale());

  try {
    const [lesson, progList, quizList] = await Promise.all([
      api.get('lessons', lessonId),
      api.list('progress', { filter: { userId, lessonId } }),
      api.list('quizQuestions', { filter: { lessonId } }).catch(() => [])
    ]);

    currentLesson = lesson;
    document.title = `${lesson.title} — StatLens Learn`;
    titleEl.textContent = lesson.title;
    summaryEl.textContent = lesson.summary || '';
    if (readTimeEl) readTimeEl.textContent = `⏱ ~${estimateReadingMinutes(lesson)} phút đọc`;
    practiceLink.href = `game.html?lesson=${lesson.id}`;

    progressRecord = progList[0] || null;
    if (!progressRecord) {
      progressRecord = await api.create('progress', {
        userId,
        lessonId: lesson.id,
        status: 'in_progress',
        updatedAt: new Date().toISOString()
      });
    }
    updateMarkButton();
    renderBookmarksList();
    saveLastLesson(lesson.sections[0]?.key || '');

    await waitForKaTeX();
    renderFormulaList(lesson);

    readerApi = await mountLessonReader({
      lesson,
      articleEl,
      tocEl,
      modeButtons,
      toggleAllBtn,
      progressFillEl,
      quizList,
      visualMount: true,
      sectionProgress,
      bookmarkedSections,
      notedSections,
      onToggleSectionRead(secKey, isRead, autoTriggered) {
        if (isRead) sectionProgress.add(secKey);
        else sectionProgress.delete(secKey);
        writeJson(SEC_PROGRESS_KEY, Array.from(sectionProgress));
        updateSectionProgressUI();
        if (!autoTriggered) {
          toast(isRead ? 'Đã đánh dấu hiểu mục này.' : 'Đã bỏ đánh dấu mục.', 'info', 1400);
        }
      },
      onToggleBookmark(secKey) {
        if (bookmarkedSections.has(secKey)) {
          bookmarkedSections.delete(secKey);
          toast('Đã bỏ đánh dấu cần ôn.', 'info', 1400);
        } else {
          bookmarkedSections.add(secKey);
          toast('Đã đánh dấu mục cần ôn lại.', 'success', 1400);
        }
        allBookmarks[lessonId] = Array.from(bookmarkedSections);
        writeJson(BOOKMARKS_KEY, allBookmarks);
        renderBookmarksList();
      },
      onSectionChange(secKey) {
        syncNoteEditor(secKey);
      },
      onModeChange(mode) {
        // Khi vào chế độ Song song tự thu gọn panel phải để 2 cột so sánh rộng rãi
        if (mode === 'split') setToolsCollapsed(true);
        else if (!isFocusMode) setToolsCollapsed(false);
      },
      onRendered({ articleEl: art, termMap }) {
        renderLessonWikiIndex(art, wikiIndexEl, termMap);
      }
    });

    footerNavEl.innerHTML = `
      <div>${lesson.id > 1 ? `<a class="btn btn-outline btn-sm" href="lesson.html?id=${lesson.id - 1}">← Bài ${lesson.id - 1}</a>` : ''}</div>
      <a class="btn btn-game btn-sm" href="game.html?lesson=${lesson.id}">🎲 Luyện tập Bài ${lesson.id}</a>
      <div>${lesson.id < 14 ? `<a class="btn btn-primary btn-sm" href="lesson.html?id=${lesson.id + 1}">Bài ${lesson.id + 1} →</a>` : ''}</div>
    `;
  } catch (err) {
    renderError(articleEl, { message: err.message, onRetry: init });
  }
}

// ============================================================
// Sự kiện giao diện
// ============================================================
markBtn.addEventListener('click', async () => {
  if (!progressRecord) return;
  const nextStatus = progressRecord.status === 'completed' ? 'in_progress' : 'completed';
  progressRecord = await api.update('progress', progressRecord.id, {
    status: nextStatus,
    updatedAt: new Date().toISOString()
  });
  updateMarkButton();
  toast(nextStatus === 'completed' ? 'Đã đánh dấu hoàn thành bài giảng!' : 'Đã chuyển trạng thái về đang học.', 'success');
});

scaleButtons.forEach((btn) => {
  btn.addEventListener('click', () => applyFontScale(btn.dataset.fontScale));
});

focusBtn?.addEventListener('click', () => setFocusMode(!isFocusMode));
toggleToolsBtn?.addEventListener('click', () => setToolsCollapsed(!isToolsCollapsed));
printBtn?.addEventListener('click', () => window.print());
mobileTocBtn?.addEventListener('click', openMobileToc);
closeTocBtn?.addEventListener('click', closeMobileToc);
tocBackdropEl?.addEventListener('click', closeMobileToc);
tocEl?.addEventListener('click', (e) => {
  if (e.target.closest('.toc-link') && window.innerWidth < 1024) closeMobileToc();
});

toolTabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.toolTab;
    toolTabBtns.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    Object.entries(toolPanels).forEach(([k, el]) => {
      if (el) el.hidden = k !== key;
    });
  });
});

noteInputEl?.addEventListener('input', () => {
  if (!activeSectionKey) return;
  if (noteSaveStatusEl) noteSaveStatusEl.textContent = 'Đang lưu...';
  clearTimeout(noteSaveTimer);
  noteSaveTimer = setTimeout(() => {
    const val = noteInputEl.value;
    notesMap[activeSectionKey] = val;
    if (val.trim().length > 0) notedSections.add(activeSectionKey);
    else {
      notedSections.delete(activeSectionKey);
      delete notesMap[activeSectionKey];
    }
    writeJson(NOTES_KEY, notesMap);
    if (noteSaveStatusEl) noteSaveStatusEl.textContent = 'Đã lưu ✓';
    readerApi?.refreshToc();
  }, 300);
});

exportNotesBtn?.addEventListener('click', exportNotesMarkdown);

// Phím tắt toàn cục: [ / ] chuyển bài, F chế độ tập trung, Esc đóng drawer mobile
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && tocAsideEl.classList.contains('open')) {
    closeMobileToc();
    return;
  }
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === '[' && lessonId > 1) {
    window.location.href = `lesson.html?id=${lessonId - 1}`;
  } else if (e.key === ']' && lessonId < 14) {
    window.location.href = `lesson.html?id=${lessonId + 1}`;
  } else if (e.key.toLowerCase() === 'f') {
    setFocusMode(!isFocusMode);
  }
});

init();
