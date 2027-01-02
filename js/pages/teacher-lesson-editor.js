// Trang biên tập bài giảng 2 chế độ của Giảng viên:
// + Thanh công cụ định dạng kiểu Word (không cần nhớ cú pháp Markdown)
// + Bộ chọn chèn nhanh thuật ngữ Smart Wiki, công thức XSTK mẫu và Bảng Markdown
// + Kiểm tra lỗi cú pháp tự động (dấu $ lẻ, mã [[slug]] chưa tồn tại)
// + Bấm vào khung Xem trước để nhảy tới đúng ô chỉnh sửa + hỗ trợ Smart Wiki & KaTeX
import { api } from '../api.js';
import { renderMarkdown } from '../modules/markdown.js';
import { ensureGlossaryLoaded, getTermLabelMap, attachWiki } from '../modules/wiki-glossary.js';
import { renderLoading, renderError, escapeHtml, toast } from '../ui.js';

const lessonSel = document.getElementById('ed-lesson');
const sectionSel = document.getElementById('ed-section');
const formWrap = document.getElementById('editor-form-wrap');
const previewEl = document.getElementById('editor-preview');
const saveBtn = document.getElementById('btn-save-section');

const MATH_TEMPLATES = [
  { label: 'Phân số', snippet: '$\\frac{a}{b}$', preview: '$\\frac{a}{b}$' },
  { label: 'Căn bậc hai', snippet: '$\\sqrt{x}$', preview: '$\\sqrt{x}$' },
  { label: 'Tổng xích-ma', snippet: '$\\sum_{i=1}^{n} x_i$', preview: '$\\sum_{i=1}^{n} x_i$' },
  { label: 'Trung bình mẫu', snippet: '$\\overline{x}$', preview: '$\\overline{x}$' },
  { label: 'Tổ hợp C(n, k)', snippet: '$C_n^k = \\frac{n!}{k!(n-k)!}$', preview: '$C_n^k = \\frac{n!}{k!(n-k)!}$' },
  { label: 'Xác suất có điều kiện', snippet: '$P(B|A) = \\frac{P(AB)}{P(A)}$', preview: '$P(B|A) = \\frac{P(AB)}{P(A)}$' },
  {
    label: 'Công thức Bayes (khối)',
    snippet: '\n$$\nP(B_i|A) = \\frac{P(B_i)P(A|B_i)}{\\sum_{j=1}^{n} P(B_j)P(A|B_j)}\n$$\n',
    preview: '$P(B_i|A) = \\frac{P(B_i)P(A|B_i)}{\\sum P(B_j)P(A|B_j)}$'
  },
  { label: 'Phân phối chuẩn', snippet: '$X \\sim N(\\mu, \\sigma^2)$', preview: '$X \\sim N(\\mu, \\sigma^2)$' },
  {
    label: 'Khoảng tin cậy (khối)',
    snippet: '\n$$\n\\overline{x} \\pm z_{\\alpha/2}\\frac{\\sigma}{\\sqrt{n}}\n$$\n',
    preview: '$\\overline{x} \\pm z_{\\alpha/2}\\frac{\\sigma}{\\sqrt{n}}$'
  },
  {
    label: 'Thống kê kiểm định z (khối)',
    snippet: '\n$$\nz = \\frac{\\overline{x} - \\mu_0}{\\sigma / \\sqrt{n}}\n$$\n',
    preview: '$z = \\frac{\\overline{x} - \\mu_0}{\\sigma / \\sqrt{n}}$'
  }
];

let lessons = [];
let glossaryMap = new Map();
let glossaryList = [];
let termMap = {};
let currentLesson = null;
let currentSectionIdx = 0;
let previewMode = 'formal';
let allowFormalEdit = false;
let activeTextarea = null;
let openPicker = null; // 'wiki' | 'math' | 'table' | null

function renderKaTeX(el) {
  if (!el || typeof window.renderMathInElement !== 'function') return;
  window.renderMathInElement(el, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false }
    ],
    throwOnError: false
  });
}

// Kiểm tra cú pháp Markdown/LaTeX/Wiki ở 1 chuỗi văn bản
function checkFieldSyntax(label, rawText, warnings) {
  const text = String(rawText || '');
  if (!text.trim()) return;

  // 1. Đếm $$ (bỏ qua ký tự đã escape \$$)
  const displayCount = (text.match(/(?<!\\)\$\$/g) || []).length;
  if (displayCount % 2 !== 0) {
    warnings.push(`${label}: thiếu cặp dấu $$ đóng/mở công thức khối.`);
  }

  // 2. Loại bỏ khối $$...$$ hoàn chỉnh rồi đếm dấu $ đơn (bỏ qua \$)
  const stripped = text.replace(/(?<!\\)\$\$[\s\S]*?(?<!\\)\$\$/g, '');
  const singleCount = (stripped.match(/(?<!\\)(?<!\$)\$(?!\$)/g) || []).length;
  if (singleCount % 2 !== 0) {
    warnings.push(`${label}: số dấu $ đơn lẻ (${singleCount}) — có thể quên đóng công thức inline.`);
  }

  // 3. Kiểm tra thẻ [[slug]] hoặc [[slug|label]]
  const wikiRe = /\[\[([a-z0-9-]+)(?:\|[^\]]+)?\]\]/gi;
  const missingSlugs = new Set();
  let match;
  while ((match = wikiRe.exec(text)) !== null) {
    const slug = match[1].trim();
    if (!glossaryMap.has(slug)) {
      missingSlugs.add(slug);
    }
  }
  for (const slug of missingSlugs) {
    warnings.push(`${label}: mã thuật ngữ [[${slug}]] chưa có trong Từ điển.`);
  }
}

function collectSyntaxWarnings(sec) {
  if (!sec) return [];
  const warnings = [];
  checkFieldSyntax('Bản Đời thường', sec.everydayMd, warnings);
  for (const blk of sec.blocks || []) {
    const blkName = blk.label || blk.blockId;
    checkFieldSyntax(`Học thuật (${blkName})`, blk.formalMd, warnings);
    if (blk.realLife?.md) {
      checkFieldSyntax(`Liên hệ đời thường (${blkName})`, blk.realLife.md, warnings);
    }
  }
  return warnings;
}

function renderSyntaxWarnings(sec) {
  const box = formWrap.querySelector('#ed-syntax-warnings');
  if (!box) return;
  const warnings = collectSyntaxWarnings(sec);
  if (warnings.length === 0) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  box.classList.remove('hidden');
  box.innerHTML = `
    <strong>⚠ Phát hiện ${warnings.length} cảnh báo cú pháp:</strong>
    <ul class="editor-syntax-list">
      ${warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}
    </ul>
  `;
}

// Helper thao tác con trỏ trong textarea
function emitInput(ta) {
  ta.dispatchEvent(new Event('input', { bubbles: true }));
}

function wrapSelection(ta, before, after, placeholder) {
  if (!ta) return;
  const start = ta.selectionStart ?? 0;
  const end = ta.selectionEnd ?? 0;
  const val = ta.value;
  const selected = val.slice(start, end) || placeholder;
  ta.value = val.slice(0, start) + before + selected + after + val.slice(end);
  ta.focus();
  ta.selectionStart = start + before.length;
  ta.selectionEnd = start + before.length + selected.length;
  emitInput(ta);
}

function prefixLines(ta, prefix) {
  if (!ta) return;
  const start = ta.selectionStart ?? 0;
  const end = ta.selectionEnd ?? 0;
  const val = ta.value;
  const lineStart = val.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const nextNl = val.indexOf('\n', end);
  const lineEnd = nextNl === -1 ? val.length : nextNl;
  const segment = val.slice(lineStart, lineEnd);
  const updated = segment
    .split('\n')
    .map((line, idx) => (prefix === '1. ' ? `${idx + 1}. ${line}` : `${prefix}${line}`))
    .join('\n');
  ta.value = val.slice(0, lineStart) + updated + val.slice(lineEnd);
  ta.focus();
  ta.selectionStart = lineStart;
  ta.selectionEnd = lineStart + updated.length;
  emitInput(ta);
}

function insertSnippet(ta, snippet) {
  if (!ta) return;
  const start = ta.selectionStart ?? 0;
  const end = ta.selectionEnd ?? 0;
  const val = ta.value;
  ta.value = val.slice(0, start) + snippet + val.slice(end);
  ta.focus();
  const pos = start + snippet.length;
  ta.selectionStart = pos;
  ta.selectionEnd = pos;
  emitInput(ta);
}

function buildMarkdownTable(cols, rows) {
  const c = Math.max(2, Math.min(5, Number(cols) || 3));
  const r = Math.max(1, Math.min(6, Number(rows) || 2));
  const header = `| ${Array.from({ length: c }, (_, i) => `Cột ${i + 1}`).join(' | ')} |`;
  const sep = `| ${Array.from({ length: c }, () => '---').join(' | ')} |`;
  const body = Array.from({ length: r }, (_, ri) =>
    `| ${Array.from({ length: c }, (_, ci) => `Dòng ${ri + 1}-${ci + 1}`).join(' | ')} |`
  ).join('\n');
  return `\n${header}\n${sep}\n${body}\n`;
}

function getTextareaLabel(ta) {
  if (!ta || !ta.id) return 'Bản Đời thường';
  const lbl = formWrap.querySelector(`label[for="${CSS.escape(ta.id)}"]`);
  return lbl ? lbl.textContent.replace(/\s+/g, ' ').trim() : 'Ô soạn thảo';
}

function updateActiveTargetUI() {
  const el = formWrap.querySelector('#ed-active-target');
  if (!el) return;
  el.textContent = activeTextarea
    ? `Đang chọn ô: ${getTextareaLabel(activeTextarea)}`
    : 'Bấm vào bất kỳ ô soạn thảo nào bên dưới để chèn định dạng.';
}

function setActivePicker(kind) {
  openPicker = openPicker === kind ? null : kind;
  ['wiki', 'math', 'table'].forEach((k) => {
    const panel = formWrap.querySelector(`#ed-${k}-picker`);
    const btn = formWrap.querySelector(`[data-picker-toggle="${k}"]`);
    if (panel) panel.classList.toggle('hidden', openPicker !== k);
    if (btn) btn.classList.toggle('active', openPicker === k);
  });
  if (openPicker === 'wiki') {
    const search = formWrap.querySelector('#ed-wiki-search');
    if (search) {
      renderWikiPickerList(search.value);
      search.focus();
    }
  } else if (openPicker === 'math') {
    renderKaTeX(formWrap.querySelector('#ed-math-picker'));
  }
}

function renderWikiPickerList(query = '') {
  const listEl = formWrap.querySelector('#ed-wiki-list');
  if (!listEl) return;
  const q = String(query).trim().toLowerCase();
  const filtered = glossaryList.filter((item) => {
    if (!q) return true;
    const hay = `${item.term} ${item.id} ${(item.aliases || []).join(' ')}`.toLowerCase();
    return hay.includes(q);
  });

  if (filtered.length === 0) {
    listEl.innerHTML = '<p class="text-xs text-muted">Không tìm thấy thuật ngữ phù hợp.</p>';
    return;
  }

  listEl.innerHTML = filtered.slice(0, 30).map((item) => `
    <button type="button" class="wiki-picker-item" data-pick-wiki="${escapeHtml(item.id)}" data-pick-label="${escapeHtml(item.term)}">
      <span><strong>${escapeHtml(item.term)}</strong> <span class="text-muted mono">(${escapeHtml(item.id)})</span></span>
      <span class="badge badge-primary">Bài ${item.lessonId}</span>
    </button>
  `).join('');

  listEl.querySelectorAll('[data-pick-wiki]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = activeTextarea || formWrap.querySelector('#ed-everyday-md');
      insertSnippet(target, `[[${btn.dataset.pickWiki}|${btn.dataset.pickLabel}]]`);
      setActivePicker(null);
    });
  });
}

function flashAndFocus(ta) {
  if (!ta) return;
  activeTextarea = ta;
  updateActiveTargetUI();
  ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
  ta.focus();
  ta.classList.remove('editor-flash');
  void ta.offsetWidth;
  ta.classList.add('editor-flash');
  setTimeout(() => ta.classList.remove('editor-flash'), 1400);
}

function bindPreviewJump() {
  if (previewEl.dataset.jumpBound === '1') return;
  previewEl.dataset.jumpBound = '1';

  previewEl.addEventListener('click', (e) => {
    if (e.target.closest('.wiki-term, summary, a, button')) return;
    const hit = e.target.closest('[data-jump-kind]');
    if (!hit) return;

    const kind = hit.dataset.jumpKind;
    const id = hit.dataset.jumpId;

    if (kind === 'everyday') {
      flashAndFocus(formWrap.querySelector('#ed-everyday-md'));
    } else if (kind === 'reallife' && id) {
      flashAndFocus(formWrap.querySelector(`[data-rl-block="${CSS.escape(id)}"]`));
    } else if (kind === 'formal' && id) {
      if (!allowFormalEdit) {
        const unlockCb = formWrap.querySelector('#ed-unlock-formal');
        if (unlockCb) {
          unlockCb.checked = true;
          unlockCb.dispatchEvent(new Event('change'));
          toast('Đã mở khóa sửa Học thuật để nhảy tới block này.', 'info', 2200);
        }
      }
      flashAndFocus(formWrap.querySelector(`[data-formal-block="${CSS.escape(id)}"]`));
    }
  });
}

function populateSections() {
  sectionSel.innerHTML = currentLesson.sections
    .map((s, idx) => `<option value="${idx}">${escapeHtml(s.title)}</option>`)
    .join('');
  currentSectionIdx = 0;
  renderEditorAndPreview();
}

function renderPreview() {
  const sec = currentLesson.sections[currentSectionIdx];
  if (!sec) return;

  if (previewMode === 'everyday') {
    previewEl.innerHTML = `
      <div class="preview-jumpable" data-jump-kind="everyday" title="Bấm để nhảy tới ô sửa Bản Đời thường">
        <h3>${escapeHtml(sec.everydayTitle || sec.title)}</h3>
        ${renderMarkdown(sec.everydayMd, { termMap, lessonId: currentLesson.id })}
      </div>
    `;
  } else {
    const blocksHtml = (sec.blocks || []).map((blk) => `
      <div class="lesson-block block-${escapeHtml(blk.type)} preview-jumpable" data-jump-kind="formal" data-jump-id="${escapeHtml(blk.blockId)}" title="Bấm để nhảy tới ô sửa Học thuật">
        ${renderMarkdown(blk.formalMd, { termMap, lessonId: currentLesson.id })}
        ${blk.realLife ? `
          <details class="real-life-box" open>
            <summary><span>💡 Liên hệ đời thường</span><span class="authored-tag">${blk.realLife.source === 'authored' ? 'Biên soạn bổ sung' : 'Bản đời thường'}</span></summary>
            <div class="real-life-content preview-jumpable" data-jump-kind="reallife" data-jump-id="${escapeHtml(blk.blockId)}" title="Bấm để nhảy tới ô sửa Liên hệ đời thường">${renderMarkdown(blk.realLife.md, { termMap, lessonId: currentLesson.id })}</div>
          </details>
        ` : ''}
      </div>
    `).join('');
    previewEl.innerHTML = `<h3>${escapeHtml(sec.title)}</h3>${blocksHtml}`;
  }
  renderKaTeX(previewEl);
  attachWiki(previewEl);
  bindPreviewJump();
}

function renderEditorAndPreview() {
  const sec = currentLesson.sections[currentSectionIdx];
  if (!sec) return;

  openPicker = null;
  const allBlocks = sec.blocks || [];
  const editableBlocks = allBlocks.filter((b) => b.type !== 'intro');

  formWrap.innerHTML = `
    <h2 class="card-title mb-3">Nội dung mục ${escapeHtml(sec.key)}</h2>

    <div class="editor-toolbar-wrap" role="region" aria-label="Thanh công cụ soạn thảo nhanh">
      <div class="editor-toolbar-row">
        <button type="button" class="editor-tool-btn" data-fmt="bold" title="In đậm (**chữ**)"><strong>B</strong></button>
        <button type="button" class="editor-tool-btn" data-fmt="italic" title="In nghiêng (*chữ*)"><em>I</em></button>
        <button type="button" class="editor-tool-btn" data-fmt="h3" title="Tiêu đề nhỏ (### )">H3</button>
        <button type="button" class="editor-tool-btn" data-fmt="ul" title="Danh sách chấm đầu dòng">• DS</button>
        <button type="button" class="editor-tool-btn" data-fmt="ol" title="Danh sách đánh số">1. DS</button>
        <button type="button" class="editor-tool-btn" data-fmt="quote" title="Khối trích dẫn / ghi chú">❝ Ghi chú</button>
        <span class="editor-toolbar-sep" aria-hidden="true"></span>
        <button type="button" class="editor-tool-btn" data-picker-toggle="wiki" title="Chọn & chèn thuật ngữ Smart Wiki">📖 Thuật ngữ Wiki</button>
        <button type="button" class="editor-tool-btn" data-picker-toggle="math" title="Chèn công thức XSTK mẫu">∑ Công thức</button>
        <button type="button" class="editor-tool-btn" data-picker-toggle="table" title="Tạo nhanh bảng Markdown">⊞ Bảng nhanh</button>
      </div>
      <div class="editor-toolbar-target" id="ed-active-target"></div>

      <div class="editor-picker-panel hidden" id="ed-wiki-picker">
        <input class="form-input" id="ed-wiki-search" type="search" placeholder="Tìm thuật ngữ (tên, mã hoặc tên gọi khác)..." aria-label="Tìm thuật ngữ Smart Wiki">
        <div class="wiki-picker-list" id="ed-wiki-list"></div>
      </div>

      <div class="editor-picker-panel hidden" id="ed-math-picker">
        <div class="math-picker-grid">
          ${MATH_TEMPLATES.map((t, idx) => `
            <button type="button" class="math-picker-item" data-pick-math="${idx}">
              <span class="math-picker-label">${escapeHtml(t.label)}</span>
              <span>${t.preview}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="editor-picker-panel hidden" id="ed-table-picker">
        <div class="form-row">
          <div class="form-group mb-0">
            <label class="form-label" for="ed-tbl-cols">Số cột (2–5)</label>
            <input class="form-input mono" id="ed-tbl-cols" type="number" min="2" max="5" value="3">
          </div>
          <div class="form-group mb-0">
            <label class="form-label" for="ed-tbl-rows">Số dòng dữ liệu (1–6)</label>
            <input class="form-input mono" id="ed-tbl-rows" type="number" min="1" max="6" value="2">
          </div>
        </div>
        <div class="row mt-2">
          <button type="button" class="btn btn-primary btn-sm" id="btn-insert-table">Chèn bảng vào ô đang chọn</button>
        </div>
      </div>
    </div>

    <div id="ed-syntax-warnings" class="alert alert-warning text-xs mb-4 hidden" role="status"></div>

    <div class="form-group">
      <label class="form-label" for="ed-everyday-title">Tiêu đề bản Đời thường</label>
      <input class="form-input" id="ed-everyday-title" value="${escapeHtml(sec.everydayTitle || sec.title)}">
    </div>
    <div class="form-group">
      <label class="form-label" for="ed-everyday-md">Nội dung bản Đời thường</label>
      <textarea class="form-textarea mono" id="ed-everyday-md" rows="8">${escapeHtml(sec.everydayMd)}</textarea>
    </div>

    <div class="formal-toggle-bar">
      <label class="formal-toggle-label" for="ed-unlock-formal">
        <input type="checkbox" id="ed-unlock-formal" ${allowFormalEdit ? 'checked' : ''}>
        Mở khóa chỉnh sửa nội dung Học thuật (<code>formalMd</code>)
      </label>
      <span class="badge">${allBlocks.length} block</span>
    </div>
    <div id="ed-formal-warning" class="alert alert-warning text-xs mt-2${allowFormalEdit ? '' : ' hidden'}">
      Lưu ý: Dùng thanh công cụ phía trên để chèn công thức hoặc thuật ngữ Smart Wiki an toàn, tránh xóa nhầm cặp dấu <code>$</code> hoặc <code>[[...]]</code>.
    </div>
    <div id="ed-formal-blocks" class="stack mt-2${allowFormalEdit ? '' : ' hidden'}">
      ${allBlocks.map((b) => `
        <div class="editor-block-card">
          <div class="form-group mb-0">
            <label class="form-label" for="fm-${escapeHtml(b.blockId)}">Học thuật — ${escapeHtml(b.label || b.blockId)} <span class="badge">${escapeHtml(b.type)}</span></label>
            <textarea class="form-textarea mono" id="fm-${escapeHtml(b.blockId)}" data-formal-block="${escapeHtml(b.blockId)}" rows="5">${escapeHtml(b.formalMd || '')}</textarea>
          </div>
        </div>
      `).join('')}
    </div>

    <h3 class="card-title mt-4 mb-2">Hộp 💡 Liên hệ đời thường cho từng block (${editableBlocks.length})</h3>
    <div class="stack">
      ${editableBlocks.map((b) => `
        <div class="editor-block-card">
          <div class="form-group mb-0">
            <label class="form-label" for="rl-${escapeHtml(b.blockId)}">${escapeHtml(b.label)} <span class="badge">${escapeHtml(b.type)}</span></label>
            <textarea class="form-textarea" id="rl-${escapeHtml(b.blockId)}" data-rl-block="${escapeHtml(b.blockId)}" rows="3">${escapeHtml(b.realLife?.md || '')}</textarea>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  activeTextarea = formWrap.querySelector('#ed-everyday-md');
  updateActiveTargetUI();

  // Theo dõi textarea đang focus
  formWrap.querySelectorAll('textarea').forEach((ta) => {
    ta.addEventListener('focus', () => {
      activeTextarea = ta;
      updateActiveTargetUI();
    });
  });

  // Gắn sự kiện các nút định dạng
  formWrap.querySelectorAll('[data-fmt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = activeTextarea || formWrap.querySelector('#ed-everyday-md');
      switch (btn.dataset.fmt) {
        case 'bold': wrapSelection(target, '**', '**', 'chữ đậm'); break;
        case 'italic': wrapSelection(target, '*', '*', 'chữ nghiêng'); break;
        case 'h3': prefixLines(target, '### '); break;
        case 'ul': prefixLines(target, '- '); break;
        case 'ol': prefixLines(target, '1. '); break;
        case 'quote': prefixLines(target, '> '); break;
      }
    });
  });

  // Gắn sự kiện mở/đóng 3 picker
  formWrap.querySelectorAll('[data-picker-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => setActivePicker(btn.dataset.pickerToggle));
  });

  formWrap.querySelector('#ed-wiki-search')?.addEventListener('input', (e) => {
    renderWikiPickerList(e.target.value);
  });

  formWrap.querySelectorAll('[data-pick-math]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tpl = MATH_TEMPLATES[Number(btn.dataset.pickMath)];
      if (!tpl) return;
      const target = activeTextarea || formWrap.querySelector('#ed-everyday-md');
      insertSnippet(target, tpl.snippet);
      setActivePicker(null);
    });
  });

  formWrap.querySelector('#btn-insert-table')?.addEventListener('click', () => {
    const cols = formWrap.querySelector('#ed-tbl-cols')?.value;
    const rows = formWrap.querySelector('#ed-tbl-rows')?.value;
    const target = activeTextarea || formWrap.querySelector('#ed-everyday-md');
    insertSnippet(target, buildMarkdownTable(cols, rows));
    setActivePicker(null);
  });

  // Đồng bộ model + preview + cảnh báo cú pháp
  formWrap.querySelector('#ed-everyday-title').addEventListener('input', (e) => {
    sec.everydayTitle = e.target.value;
    renderPreview();
  });
  formWrap.querySelector('#ed-everyday-md').addEventListener('input', (e) => {
    sec.everydayMd = e.target.value;
    renderSyntaxWarnings(sec);
    renderPreview();
  });

  const unlockCb = formWrap.querySelector('#ed-unlock-formal');
  const formalWarn = formWrap.querySelector('#ed-formal-warning');
  const formalWrap = formWrap.querySelector('#ed-formal-blocks');
  unlockCb.addEventListener('change', () => {
    allowFormalEdit = unlockCb.checked;
    formalWarn.classList.toggle('hidden', !allowFormalEdit);
    formalWrap.classList.toggle('hidden', !allowFormalEdit);
  });

  formWrap.querySelectorAll('[data-formal-block]').forEach((ta) => {
    ta.addEventListener('input', () => {
      const blk = sec.blocks.find((b) => b.blockId === ta.dataset.formalBlock);
      if (blk) {
        blk.formalMd = ta.value;
        renderSyntaxWarnings(sec);
        renderPreview();
      }
    });
  });

  formWrap.querySelectorAll('[data-rl-block]').forEach((ta) => {
    ta.addEventListener('input', () => {
      const blk = sec.blocks.find((b) => b.blockId === ta.dataset.rlBlock);
      if (blk) {
        blk.realLife = { md: ta.value, source: blk.realLife?.source || 'authored' };
        renderSyntaxWarnings(sec);
        renderPreview();
      }
    });
  });

  renderSyntaxWarnings(sec);
  renderPreview();
}

// Đóng picker đang mở bằng phím Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && openPicker) {
    setActivePicker(null);
  }
});

lessonSel.addEventListener('change', () => {
  currentLesson = lessons.find((l) => String(l.id) === lessonSel.value);
  populateSections();
});

sectionSel.addEventListener('change', () => {
  currentSectionIdx = Number(sectionSel.value);
  renderEditorAndPreview();
});

document.querySelectorAll('[data-preview-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    previewMode = btn.dataset.previewMode;
    document.querySelectorAll('[data-preview-mode]').forEach((b) => b.classList.toggle('active', b.dataset.previewMode === previewMode));
    renderPreview();
  });
});

saveBtn.addEventListener('click', async () => {
  if (!currentLesson) return;
  const sec = currentLesson.sections[currentSectionIdx];
  const warnings = collectSyntaxWarnings(sec);
  try {
    await api.update('lessons', currentLesson.id, { sections: currentLesson.sections });
    if (warnings.length > 0) {
      toast(`Đã lưu ${currentLesson.title}, nhưng còn ${warnings.length} cảnh báo cú pháp cần xem lại.`, 'warning', 4500);
    } else {
      toast(`Đã lưu thay đổi cho ${currentLesson.title}!`, 'success');
    }
  } catch (err) {
    toast(err.message || 'Không thể lưu thay đổi bài giảng.', 'error');
  }
});

async function init() {
  renderLoading(formWrap, 5);
  try {
    const [loadedLessons, loadedGlossaryMap] = await Promise.all([
      api.list('lessons'),
      ensureGlossaryLoaded()
    ]);
    lessons = loadedLessons;
    glossaryMap = loadedGlossaryMap;
    glossaryList = Array.from(glossaryMap.values()).sort(
      (a, b) => Number(a.lessonId) - Number(b.lessonId) || String(a.term).localeCompare(String(b.term), 'vi')
    );
    termMap = getTermLabelMap();
    for (let i = 0; i < 20; i++) {
      if (typeof window.renderMathInElement === 'function') break;
      await new Promise((r) => setTimeout(r, 50));
    }
    lessonSel.innerHTML = lessons.map((l) => `<option value="${l.id}">${escapeHtml(l.title)}</option>`).join('');
    currentLesson = lessons[0];
    populateSections();
  } catch (err) {
    renderError(formWrap, { message: err.message, onRetry: init });
  }
}

init();
