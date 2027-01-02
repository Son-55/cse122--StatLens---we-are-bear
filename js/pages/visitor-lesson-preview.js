// Trang đọc thử Bài 1 cho Khách — đồng bộ trình đọc 3 cột, minh họa SVG, Quick-Check & đầy đủ công cụ
import { api } from '../api.js';
import {
  mountLessonReader,
  renderLessonWikiIndex,
  extractLessonFormulas,
  getSavedFontScale,
  saveFontScale
} from '../modules/lesson-renderer.js';
import { renderLoading, renderError, escapeHtml } from '../ui.js';

const shellEl = document.getElementById('lesson-shell');
const titleEl = document.getElementById('lesson-title');
const summaryEl = document.getElementById('lesson-summary');
const articleEl = document.getElementById('lesson-article');
const tocAsideEl = document.getElementById('lesson-toc-aside');
const tocBackdropEl = document.getElementById('toc-backdrop');
const tocEl = document.getElementById('lesson-toc-list');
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
  wiki: document.getElementById('panel-wiki'),
  formulas: document.getElementById('panel-formulas')
};
const wikiIndexEl = document.getElementById('lesson-wiki-index');
const formulaListEl = document.getElementById('lesson-formula-list');

let isFocusMode = false;
let isToolsCollapsed = false;

function applyFontScale(scale) {
  articleEl.dataset.fontScale = scale;
  scaleButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.fontScale === scale));
  saveFontScale(scale);
}

function setToolsCollapsed(collapsed) {
  isToolsCollapsed = collapsed;
  shellEl?.classList.toggle('tools-collapsed', isToolsCollapsed);
  if (toggleToolsBtn) {
    toggleToolsBtn.setAttribute('aria-pressed', String(!isToolsCollapsed));
    toggleToolsBtn.textContent = isToolsCollapsed ? '🧰 Mở công cụ' : '🧰 Ẩn công cụ';
  }
}

function setFocusMode(enabled) {
  isFocusMode = enabled;
  shellEl?.classList.toggle('is-focus', isFocusMode);
  document.body.classList.toggle('lesson-focus-active', isFocusMode);
  if (focusBtn) {
    focusBtn.setAttribute('aria-pressed', String(isFocusMode));
    focusBtn.classList.toggle('active', isFocusMode);
    focusBtn.textContent = isFocusMode ? '✕ Thoát tập trung' : '🎯 Tập trung';
  }
}

function openMobileToc() {
  tocAsideEl?.classList.add('open');
  if (tocBackdropEl) {
    tocBackdropEl.hidden = false;
    tocBackdropEl.classList.add('open');
  }
  mobileTocBtn?.setAttribute('aria-expanded', 'true');
}

function closeMobileToc() {
  tocAsideEl?.classList.remove('open');
  if (tocBackdropEl) {
    tocBackdropEl.classList.remove('open');
    tocBackdropEl.hidden = true;
  }
  mobileTocBtn?.setAttribute('aria-expanded', 'false');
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
    const [lesson, quizList] = await Promise.all([
      api.get('lessons', 1),
      api.list('quizQuestions', { filter: { lessonId: 1 } }).catch(() => [])
    ]);

    document.title = `Đọc thử ${lesson.title} — StatLens Learn`;
    titleEl.textContent = lesson.title;
    summaryEl.textContent = lesson.summary || '';

    await waitForKaTeX();
    renderFormulaList(lesson);

    await mountLessonReader({
      lesson,
      articleEl,
      tocEl,
      modeButtons,
      toggleAllBtn,
      progressFillEl,
      quizList,
      visualMount: true,
      onModeChange(mode) {
        if (mode === 'split') setToolsCollapsed(true);
        else if (!isFocusMode) setToolsCollapsed(false);
      },
      onRendered({ articleEl: art, termMap }) {
        renderLessonWikiIndex(art, wikiIndexEl, termMap);
      }
    });
  } catch (err) {
    renderError(articleEl, { message: err.message, onRetry: init });
  }
}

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

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && tocAsideEl?.classList.contains('open')) {
    closeMobileToc();
    return;
  }
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key.toLowerCase() === 'f') {
    setFocusMode(!isFocusMode);
  }
});

init();
