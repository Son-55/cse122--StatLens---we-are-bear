// Module render trang bài giảng 3 chế độ (Học thuật | Song song | Đời thường)
// + Minh họa SVG tương tác + Inline Quick-Check từng mục + Chỉ mục Smart Wiki + Trích công thức
// Tái sử dụng tương thích ngược cho cả pages/student/lesson.html và pages/visitor/lesson-preview.html

import { renderMarkdown } from './markdown.js';
import { attachWiki, ensureGlossaryLoaded, getTermLabelMap, openDrawer } from './wiki-glossary.js';
import { getVisualMeta, mountLessonVisual } from './lesson-visuals.js';
import { escapeHtml } from '../ui.js';

const LESSON_MODE_KEY = 'statlens:lessonMode';
const FONT_SCALE_KEY = 'statlens:lessonFontScale';
const VALID_MODES = ['formal', 'split', 'everyday'];
const VALID_SCALES = ['sm', 'md', 'lg'];

export function getSavedLessonMode() {
  const saved = localStorage.getItem(LESSON_MODE_KEY);
  return VALID_MODES.includes(saved) ? saved : 'formal';
}

export function saveLessonMode(mode) {
  const safe = VALID_MODES.includes(mode) ? mode : 'formal';
  localStorage.setItem(LESSON_MODE_KEY, safe);
}

export function getSavedFontScale() {
  const saved = localStorage.getItem(FONT_SCALE_KEY);
  return VALID_SCALES.includes(saved) ? saved : 'md';
}

export function saveFontScale(scale) {
  const safe = VALID_SCALES.includes(scale) ? scale : 'md';
  localStorage.setItem(FONT_SCALE_KEY, safe);
}

function renderKaTeX(container) {
  if (!container || typeof window.renderMathInElement !== 'function') return;
  window.renderMathInElement(container, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false }
    ],
    throwOnError: false
  });
}

// Trích xuất toàn bộ công thức $$...$$ từ nguồn Markdown của bài giảng (không dùng regex trên HTML đã render)
export function extractLessonFormulas(lesson) {
  const results = [];
  const blockMathRe = /\$\$([\s\S]+?)\$\$/g;

  for (const sec of lesson.sections || []) {
    const seen = new Set();
    const sources = [];
    for (const blk of sec.blocks || []) {
      if (blk.formalMd) sources.push(blk.formalMd);
    }
    if (!sources.length && sec.everydayMd) sources.push(sec.everydayMd);

    for (const md of sources) {
      let match;
      blockMathRe.lastIndex = 0;
      while ((match = blockMathRe.exec(md)) !== null) {
        const latex = match[1].trim();
        if (!latex || latex.length < 3 || seen.has(latex)) continue;
        seen.add(latex);
        results.push({
          sectionKey: sec.key,
          anchorId: sec.anchorId,
          sectionTitle: sec.title,
          latex
        });
      }
    }
  }
  return results;
}

// Quét các thẻ .wiki-term đã render trong bài để tạo chỉ mục thuật ngữ (bấm mở Drawer)
export function renderLessonWikiIndex(articleEl, containerEl, termMap = new Map()) {
  if (!containerEl) return;
  const nodes = articleEl ? Array.from(articleEl.querySelectorAll('.wiki-term[data-term-id]')) : [];
  const counts = new Map();
  const labels = new Map();

  for (const node of nodes) {
    const id = node.dataset.termId;
    if (!id) continue;
    counts.set(id, (counts.get(id) || 0) + 1);
    if (!labels.has(id)) {
      const fromMap = typeof termMap.get === 'function' ? termMap.get(id) : termMap[id];
      labels.set(id, fromMap || node.textContent.trim() || id);
    }
  }

  if (counts.size === 0) {
    containerEl.innerHTML = '<p class="text-sm text-muted">Không có thuật ngữ Smart Wiki nào trong chế độ đọc hiện tại.</p>';
    return;
  }

  const items = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => `
      <button type="button" class="wiki-index-chip" data-wiki-open="${escapeHtml(id)}">
        <span>${escapeHtml(labels.get(id))}</span>
        <span class="wiki-index-count">${count}</span>
      </button>
    `)
    .join('');

  containerEl.innerHTML = `
    <p class="text-xs text-muted mb-2">${counts.size} thuật ngữ xuất hiện trong bài — bấm để mở định nghĩa.</p>
    <div class="wiki-index-list">${items}</div>
  `;

  containerEl.querySelectorAll('[data-wiki-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openDrawer(btn.dataset.wikiOpen, btn);
    });
  });
}

function renderFormalBlocks(sec, lessonId, termMap, { showRealLife = true } = {}) {
  return (sec.blocks || []).map((blk) => {
    const bodyHtml = renderMarkdown(blk.formalMd, { termMap, lessonId });
    if (blk.type === 'intro') {
      return `<div class="lesson-block block-intro">${bodyHtml}</div>`;
    }

    const realLifeHtml = showRealLife && blk.realLife
      ? `
        <details class="real-life-box" data-real-life>
          <summary>
            <span>💡 Liên hệ đời thường</span>
            ${blk.realLife.source === 'authored'
              ? '<span class="authored-tag">Biên soạn bổ sung</span>'
              : '<span class="authored-tag">Từ bản đời thường</span>'}
          </summary>
          <div class="real-life-content">
            ${renderMarkdown(blk.realLife.md, { termMap, lessonId })}
          </div>
        </details>
      `
      : '';

    return `
      <div class="lesson-block block-${escapeHtml(blk.type)}" data-block-id="${escapeHtml(blk.blockId)}">
        ${bodyHtml}
        ${realLifeHtml}
      </div>
    `;
  }).join('');
}

function renderSectionHeader(sec, currentMode, { showActions, isRead, isBookmarked }) {
  const title = currentMode === 'everyday' ? (sec.everydayTitle || sec.title) : sec.title;
  const actionsHtml = showActions
    ? `
      <div class="section-meta-actions">
        <button type="button" class="section-action-btn${isBookmarked ? ' active-bookmark' : ''}" data-action-bookmark="${escapeHtml(sec.key)}" title="Đánh dấu mục cần ôn lại" aria-pressed="${String(isBookmarked)}">
          ${isBookmarked ? '🔖 Cần ôn' : '🔖 Đánh dấu'}
        </button>
        <button type="button" class="section-action-btn${isRead ? ' active-read' : ''}" data-action-read="${escapeHtml(sec.key)}" title="Đánh dấu đã hiểu mục này" aria-pressed="${String(isRead)}">
          ${isRead ? '✓ Đã hiểu' : '○ Đã hiểu?'}
        </button>
      </div>
    `
    : '';

  return `
    <div class="lesson-section-head">
      <h2>${escapeHtml(title)}</h2>
      ${actionsHtml}
    </div>
  `;
}

// Tạo thẻ Inline Quick-Check cho 1 mục
function pickQuestionsForSection(sec, secIdx, quizList) {
  if (!Array.isArray(quizList) || quizList.length === 0) return [];
  const exact = quizList.filter((q) => q.sectionKey === sec.key);
  if (exact.length > 0) return exact;
  // Dự phòng: chọn câu theo vòng tròn để mỗi mục luôn có câu kiểm tra nhanh
  const rotated = [...quizList.slice(secIdx % quizList.length), ...quizList.slice(0, secIdx % quizList.length)];
  return rotated;
}

function renderInlineQuizHtml(sec, q, poolSize, currentIdx, termMap, lessonId) {
  const optionsHtml = (q.options || []).map((opt) => `
    <button type="button" class="sq-option" data-sq-opt="${escapeHtml(opt.id)}">
      <span class="sq-opt-key">${escapeHtml(opt.id)}</span>
      <span class="sq-opt-text">${renderMarkdown(opt.text, { termMap, lessonId })}</span>
    </button>
  `).join('');

  return `
    <div class="section-quiz-card" data-sq-section="${escapeHtml(sec.key)}" data-sq-idx="${currentIdx}">
      <div class="sq-head">
        <span class="badge badge-warning">⚡ Kiểm tra nhanh mục ${escapeHtml(sec.key)}</span>
        ${poolSize > 1 ? `<button type="button" class="btn btn-ghost btn-sm" data-sq-next="${escapeHtml(sec.key)}">↻ Đổi câu (${currentIdx + 1}/${poolSize})</button>` : ''}
      </div>
      <div class="sq-stem">${renderMarkdown(q.stem, { termMap, lessonId })}</div>
      <div class="sq-options">${optionsHtml}</div>
      <div class="sq-feedback" hidden></div>
    </div>
  `;
}

export async function mountLessonReader({
  lesson,
  articleEl,
  tocEl,
  modeButtons = [],
  toggleAllBtn = null,
  progressFillEl = null,
  quizList = null,
  visualMount = false,
  sectionProgress = null,
  bookmarkedSections = null,
  notedSections = null,
  onToggleSectionRead = null,
  onToggleBookmark = null,
  onSectionChange = null,
  onModeChange = null,
  onRendered = null
}) {
  await ensureGlossaryLoaded();
  const termMap = getTermLabelMap();

  const availableModes = modeButtons.map((b) => b.dataset.mode).filter((m) => VALID_MODES.includes(m));
  let currentMode = getSavedLessonMode();
  if (availableModes.length && !availableModes.includes(currentMode)) {
    currentMode = availableModes.includes('formal') ? 'formal' : availableModes[0];
  }

  const showSectionActions = typeof onToggleSectionRead === 'function' || typeof onToggleBookmark === 'function';
  const hasQuiz = Array.isArray(quizList) && quizList.length > 0;
  const visualMeta = visualMount ? getVisualMeta(lesson.id) : null;

  let activeSectionKey = lesson.sections[0]?.key || '';
  let allExpanded = false;
  let observer = null;
  const sectionQuizIndex = new Map();
  const autoReadSeen = new Set();

  function isSecRead(key) {
    return sectionProgress ? sectionProgress.has(key) : false;
  }

  function isSecBookmarked(key) {
    return bookmarkedSections ? bookmarkedSections.has(key) : false;
  }

  function isSecNoted(key) {
    return notedSections ? notedSections.has(key) : false;
  }

  function renderToc() {
    if (!tocEl) return;
    tocEl.innerHTML = lesson.sections.map((s) => {
      const label = currentMode === 'everyday' ? (s.everydayTitle || s.title) : s.title;
      const readCls = isSecRead(s.key) ? ' is-read' : '';
      const activeCls = s.key === activeSectionKey ? ' active' : '';
      const icons = [
        isSecRead(s.key) ? '<span class="toc-icon toc-icon-read" title="Đã đọc">✓</span>' : '',
        isSecBookmarked(s.key) ? '<span class="toc-icon toc-icon-bm" title="Cần ôn lại">🔖</span>' : '',
        isSecNoted(s.key) ? '<span class="toc-icon toc-icon-note" title="Có ghi chú">📝</span>' : ''
      ].join('');
      return `
        <li>
          <a class="toc-link${activeCls}${readCls}" href="#${escapeHtml(s.anchorId)}" data-toc-key="${escapeHtml(s.key)}">
            <span class="toc-label">${escapeHtml(label)}</span>
            ${icons ? `<span class="toc-icons">${icons}</span>` : ''}
          </a>
        </li>
      `;
    }).join('');
  }

  function updateSectionActionButtons(sectionKey) {
    const secEl = articleEl.querySelector(`[data-section-key="${CSS.escape(sectionKey)}"]`);
    if (!secEl) return;
    const bmBtn = secEl.querySelector('[data-action-bookmark]');
    if (bmBtn) {
      const bm = isSecBookmarked(sectionKey);
      bmBtn.classList.toggle('active-bookmark', bm);
      bmBtn.setAttribute('aria-pressed', String(bm));
      bmBtn.textContent = bm ? '🔖 Cần ôn' : '🔖 Đánh dấu';
    }
    const readBtn = secEl.querySelector('[data-action-read]');
    if (readBtn) {
      const rd = isSecRead(sectionKey);
      readBtn.classList.toggle('active-read', rd);
      readBtn.setAttribute('aria-pressed', String(rd));
      readBtn.textContent = rd ? '✓ Đã hiểu' : '○ Đã hiểu?';
    }
  }

  function attachQuizHandlers(secEl, sec, secIdx) {
    if (!hasQuiz) return;
    const pool = pickQuestionsForSection(sec, secIdx, quizList);
    if (!pool.length) return;

    const card = secEl.querySelector('.section-quiz-card');
    if (!card) return;
    const qIdx = sectionQuizIndex.get(sec.key) || 0;
    const q = pool[qIdx % pool.length];

    const feedbackEl = card.querySelector('.sq-feedback');
    const optBtns = card.querySelectorAll('.sq-option');

    optBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.sqOpt;
        const isCorrect = chosen === q.answer;

        optBtns.forEach((b) => {
          b.disabled = true;
          if (b.dataset.sqOpt === q.answer) b.classList.add('is-correct');
          else if (b === btn && !isCorrect) b.classList.add('is-wrong');
        });

        const solHtml = renderMarkdown(q.solution || '', { termMap, lessonId: lesson.id });
        const rlHtml = q.realLife ? `<p class="sq-reallife">💡 ${renderMarkdown(q.realLife, { termMap, lessonId: lesson.id })}</p>` : '';
        feedbackEl.hidden = false;
        feedbackEl.className = `sq-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}`;
        feedbackEl.innerHTML = `
          <strong>${isCorrect ? '✓ Chính xác!' : `✗ Chưa đúng — đáp án là ${escapeHtml(q.answer)}.`}</strong>
          <div class="sq-solution">${solHtml}</div>
          ${rlHtml}
        `;
        renderKaTeX(feedbackEl);

        if (onToggleSectionRead && !isSecRead(sec.key)) {
          onToggleSectionRead(sec.key, true, true);
          updateSectionActionButtons(sec.key);
          renderToc();
        }
      });
    });

    const nextBtn = card.querySelector('[data-sq-next]');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const nextIdx = (qIdx + 1) % pool.length;
        sectionQuizIndex.set(sec.key, nextIdx);
        const nextQ = pool[nextIdx];
        const wrapper = document.createElement('div');
        wrapper.innerHTML = renderInlineQuizHtml(sec, nextQ, pool.length, nextIdx, termMap, lesson.id);
        const newCard = wrapper.firstElementChild;
        card.replaceWith(newCard);
        renderKaTeX(newCard);
        attachQuizHandlers(secEl, sec, secIdx);
      });
    }
  }

  function observeSections() {
    if (observer) observer.disconnect();
    const sections = articleEl.querySelectorAll('.lesson-section');
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const key = entry.target.dataset.sectionKey;
            if (key && key !== activeSectionKey) {
              activeSectionKey = key;
              tocEl?.querySelectorAll('.toc-link').forEach((a) => {
                a.classList.toggle('active', a.dataset.tocKey === activeSectionKey);
              });
              if (onSectionChange) onSectionChange(activeSectionKey);
            }
          }
        }
      },
      { rootMargin: '-120px 0px -65% 0px', threshold: 0.01 }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  function updateToolbarState() {
    modeButtons.forEach((btn) => {
      const isCurrent = btn.dataset.mode === currentMode;
      btn.classList.toggle('active', isCurrent);
      btn.setAttribute('aria-pressed', String(isCurrent));
    });
    if (toggleAllBtn) {
      toggleAllBtn.classList.toggle('hidden', currentMode !== 'formal');
      toggleAllBtn.textContent = allExpanded ? 'Thu gọn liên hệ đời thường' : 'Mở tất cả liên hệ đời thường';
    }
  }

  function switchMode(nextMode, keepScroll = true) {
    if (!VALID_MODES.includes(nextMode) || nextMode === currentMode) return;
    const keepKey = keepScroll ? activeSectionKey : null;
    currentMode = nextMode;
    allExpanded = false;
    saveLessonMode(currentMode);
    renderContent(keepKey);
    if (onModeChange) onModeChange(currentMode);
  }

  function renderContent(preserveSectionKey = null) {
    const html = lesson.sections
      .map((sec, secIdx) => {
        const head = renderSectionHeader(sec, currentMode, {
          showActions: showSectionActions,
          isRead: isSecRead(sec.key),
          isBookmarked: isSecBookmarked(sec.key)
        });

        let body = '';
        if (currentMode === 'everyday') {
          body = `<div class="lesson-everyday-body">${renderMarkdown(sec.everydayMd, { termMap, lessonId: lesson.id })}</div>`;
        } else if (currentMode === 'split') {
          body = `
            <div class="split-compare-grid">
              <div class="split-col split-col-formal">
                <div class="split-col-label">📘 Bản Học thuật</div>
                ${renderFormalBlocks(sec, lesson.id, termMap, { showRealLife: false })}
              </div>
              <div class="split-col split-col-everyday">
                <div class="split-col-label">☕ Bản Đời thường</div>
                ${renderMarkdown(sec.everydayMd, { termMap, lessonId: lesson.id })}
              </div>
            </div>
          `;
        } else {
          body = renderFormalBlocks(sec, lesson.id, termMap, { showRealLife: true });
        }

        const visualPlaceholder = visualMeta && secIdx === Math.min(visualMeta.targetSectionIndex, lesson.sections.length - 1)
          ? '<div class="lesson-visual-mount" data-lesson-visual></div>'
          : '';

        let quizHtml = '';
        if (hasQuiz) {
          const pool = pickQuestionsForSection(sec, secIdx, quizList);
          if (pool.length > 0) {
            const qIdx = sectionQuizIndex.get(sec.key) || 0;
            quizHtml = renderInlineQuizHtml(sec, pool[qIdx % pool.length], pool.length, qIdx, termMap, lesson.id);
          }
        }

        const splitCls = currentMode === 'split' ? ' lesson-section-split' : '';
        return `
          <section class="lesson-section${splitCls}" id="${escapeHtml(sec.anchorId)}" data-section-key="${escapeHtml(sec.key)}">
            ${head}
            ${body}
            ${visualPlaceholder}
            ${quizHtml}
          </section>
        `;
      })
      .join('');

    articleEl.innerHTML = html;

    // Gắn SVG trực quan hóa tương tác
    const visualHost = articleEl.querySelector('[data-lesson-visual]');
    if (visualHost) {
      mountLessonVisual(lesson.id, visualHost);
    }

    renderKaTeX(articleEl);
    attachWiki(articleEl);

    // Gắn hành động từng section + Inline Quick-Check
    lesson.sections.forEach((sec, secIdx) => {
      const secEl = articleEl.querySelector(`[data-section-key="${CSS.escape(sec.key)}"]`);
      if (!secEl) return;

      const bmBtn = secEl.querySelector('[data-action-bookmark]');
      if (bmBtn && onToggleBookmark) {
        bmBtn.addEventListener('click', () => {
          onToggleBookmark(sec.key);
          updateSectionActionButtons(sec.key);
          renderToc();
        });
      }

      const readBtn = secEl.querySelector('[data-action-read]');
      if (readBtn && onToggleSectionRead) {
        readBtn.addEventListener('click', () => {
          onToggleSectionRead(sec.key, !isSecRead(sec.key), false);
          updateSectionActionButtons(sec.key);
          renderToc();
        });
      }

      attachQuizHandlers(secEl, sec, secIdx);
    });

    renderToc();
    updateToolbarState();
    observeSections();

    if (onRendered) {
      onRendered({ articleEl, termMap, currentMode });
    }

    if (preserveSectionKey) {
      const target = articleEl.querySelector(`[data-section-key="${CSS.escape(preserveSectionKey)}"]`);
      if (target) {
        target.scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    }
  }

  // Gắn sự kiện chuyển đổi chế độ (không reload, giữ vị trí đọc)
  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      switchMode(btn.dataset.mode, true);
    });
  });

  // Nút mở/thu gọn tất cả hộp Liên hệ đời thường
  if (toggleAllBtn) {
    toggleAllBtn.addEventListener('click', () => {
      allExpanded = !allExpanded;
      articleEl.querySelectorAll('details[data-real-life]').forEach((d) => {
        d.open = allExpanded;
      });
      updateToolbarState();
    });
  }

  // Thanh tiến độ đọc phía trên cùng + tự đánh dấu đã đọc khi cuộn qua đáy section
  const handleScroll = () => {
    if (progressFillEl) {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 100;
      progressFillEl.style.width = `${pct.toFixed(1)}%`;
    }

    if (onToggleSectionRead) {
      const viewBottom = window.innerHeight * 0.92;
      articleEl.querySelectorAll('.lesson-section').forEach((secEl) => {
        const key = secEl.dataset.sectionKey;
        if (!key || autoReadSeen.has(key) || isSecRead(key)) return;
        const rect = secEl.getBoundingClientRect();
        if (rect.height > 0 && rect.bottom <= viewBottom && rect.top < window.innerHeight) {
          autoReadSeen.add(key);
          onToggleSectionRead(key, true, true);
          updateSectionActionButtons(key);
          renderToc();
        }
      });
    }
  };
  window.addEventListener('scroll', handleScroll, { passive: true });

  // Phím tắt Alt+M đổi chế độ đọc (không can thiệp khi đang nhập liệu)
  if (availableModes.length > 1) {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.altKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        const idx = availableModes.indexOf(currentMode);
        switchMode(availableModes[(idx + 1) % availableModes.length], true);
      }
    });
  }

  renderContent();
  handleScroll();

  if (onSectionChange && activeSectionKey) {
    onSectionChange(activeSectionKey);
  }
  if (onModeChange) {
    onModeChange(currentMode);
  }

  // Nếu URL có #anchor -> cuộn tới mục đích và highlight 2.4s
  if (window.location.hash) {
    const targetId = decodeURIComponent(window.location.hash.slice(1));
    const el = document.getElementById(targetId);
    if (el) {
      setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.classList.add('anchor-highlight');
        setTimeout(() => el.classList.remove('anchor-highlight'), 2400);
      }, 120);
    }
  }

  return {
    getCurrentMode: () => currentMode,
    getActiveSectionKey: () => activeSectionKey,
    refreshToc: renderToc,
    switchMode
  };
}
