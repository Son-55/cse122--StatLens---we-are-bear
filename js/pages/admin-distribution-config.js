// Cấu hình danh mục phân phối xác suất (Admin)
// Gồm: KPI tổng quan, tìm kiếm/lọc, form tham số có ràng buộc, xem trước biểu đồ SVG trực tiếp,
// khôi phục mặc định, bật/tắt có xác nhận và lưu vết cập nhật (updatedAt/updatedBy).
import { api } from '../api.js';
import { getSession } from '../auth.js';
import { renderDistributionSvg } from '../modules/distribution.js';
import {
  renderLoading,
  renderEmpty,
  renderError,
  escapeHtml,
  setFieldError,
  confirmDialog,
  toast,
  formatDateTime
} from '../ui.js';

const root = document.getElementById('dist-cfg-root');
const kpiEl = document.getElementById('dist-cfg-kpi');
const toolbar = document.getElementById('dist-cfg-toolbar');
const searchIn = document.getElementById('dcfg-search');
const statusSel = document.getElementById('dcfg-status');

const session = getSession();
const actorName = session?.name || 'Quản trị viên';

const PREVIEW_CODES = new Set(['normal', 'binomial', 'poisson', 'student']);

// Tham số chuẩn để "Khôi phục mặc định"
const CANONICAL_DEFAULTS = {
  normal: { mu: 0, sigma: 1 },
  binomial: { n: 10, p: 0.5 },
  poisson: { lambda: 3 },
  student: { df: 8 }
};

// Ràng buộc & nhãn từng tham số — cùng miền giá trị với thanh trượt của Distribution Explorer
const PARAM_META = {
  mu: { label: 'Kỳ vọng μ', min: -5, max: 5, step: 0.1, hint: 'Trong khoảng −5 → 5' },
  sigma: { label: 'Độ lệch chuẩn σ', min: 0.4, max: 3, step: 0.1, hint: 'Trong khoảng 0,4 → 3 (σ > 0)' },
  n: { label: 'Số phép thử n', min: 2, max: 30, step: 1, integer: true, hint: 'Số nguyên 2 → 30' },
  p: { label: 'Xác suất thành công p', min: 0.05, max: 0.95, step: 0.01, hint: 'Trong khoảng 0,05 → 0,95' },
  lambda: { label: 'Tốc độ trung bình λ', min: 0.5, max: 12, step: 0.1, hint: 'Trong khoảng 0,5 → 12' },
  df: { label: 'Bậc tự do df', min: 1, max: 30, step: 1, integer: true, hint: 'Số nguyên 1 → 30' }
};

let dists = [];
let savedCounts = {};
const drafts = new Map(); // id -> { description, rawParams } của các thẻ đang sửa dở

function formatLimit(value) {
  return String(value).replace('.', ',');
}

function validateParam(name, rawValue) {
  const meta = PARAM_META[name] || { label: name };
  const raw = String(rawValue ?? '').trim();
  if (raw === '') return `${meta.label} không được để trống.`;
  const num = Number(raw);
  if (!Number.isFinite(num)) return `${meta.label} phải là số hợp lệ (dùng dấu chấm cho phần thập phân).`;
  if (meta.integer && !Number.isInteger(num)) return `${meta.label} phải là số nguyên.`;
  if (meta.min !== undefined && num < meta.min) return `${meta.label} phải ≥ ${formatLimit(meta.min)}.`;
  if (meta.max !== undefined && num > meta.max) return `${meta.label} phải ≤ ${formatLimit(meta.max)}.`;
  return '';
}

function paramNamesOf(dist) {
  const listed = Array.isArray(dist.params) ? dist.params : [];
  return Array.from(new Set([...listed, ...Object.keys(dist.default || {})]));
}

function parseParams(rawParams) {
  const params = {};
  const errors = {};
  for (const [name, raw] of Object.entries(rawParams)) {
    const msg = validateParam(name, raw);
    if (msg) errors[name] = msg;
    else params[name] = Number(String(raw).trim());
  }
  return { params, errors };
}

function readCardValues(card) {
  const description = card.querySelector('[data-desc-input]')?.value ?? '';
  const rawParams = {};
  card.querySelectorAll('[data-param-input]').forEach((input) => {
    rawParams[input.dataset.paramInput] = input.value;
  });
  return { description, rawParams };
}

function isDirty(dist, values) {
  if (String(values.description).trim() !== String(dist.description || '').trim()) return true;
  return paramNamesOf(dist).some((name) => {
    const raw = String(values.rawParams[name] ?? '').trim();
    const stored = dist.default?.[name];
    if (raw === '') return true;
    const num = Number(raw);
    return !Number.isFinite(num) || num !== Number(stored);
  });
}

function clearFieldError(input) {
  if (!input) return;
  input.classList.remove('is-invalid');
  input.removeAttribute('aria-invalid');
  const errId = input.getAttribute('aria-describedby');
  const errEl = errId ? document.getElementById(errId) : null;
  if (errEl) errEl.textContent = '';
}

function defaultRangeFor(code, p) {
  if (code === 'normal') return [p.mu - p.sigma, p.mu + p.sigma];
  if (code === 'binomial') return [0, Math.floor(p.n * p.p)];
  if (code === 'poisson') return [0, Math.round(p.lambda)];
  return [-1.96, 1.96];
}

function roundStr(value, digits = 2) {
  if (!Number.isFinite(value)) return '—';
  return String(Number(value.toFixed(digits)));
}

function statsText(code, p) {
  if (code === 'normal') {
    return `E[X] = μ = ${roundStr(p.mu)} · Var(X) = σ² = ${roundStr(p.sigma ** 2)}`;
  }
  if (code === 'binomial') {
    return `E[X] = np = ${roundStr(p.n * p.p)} · Var(X) = np(1 − p) = ${roundStr(p.n * p.p * (1 - p.p))}`;
  }
  if (code === 'poisson') {
    return `E[X] = λ = ${roundStr(p.lambda)} · Var(X) = λ = ${roundStr(p.lambda)}`;
  }
  if (code === 'student') {
    return p.df > 2
      ? `E[X] = 0 · Var(X) = df/(df − 2) = ${roundStr(p.df / (p.df - 2))}`
      : 'E[X] = 0 · Var(X) không xác định với df ≤ 2';
  }
  return '';
}

function refreshPreview(card, dist, params, errors) {
  const svgWrap = card.querySelector('[data-preview-svg]');
  const badge = card.querySelector('[data-prob-badge]');
  const statsEl = card.querySelector('[data-preview-stats]');
  if (!svgWrap) return;

  if (!PREVIEW_CODES.has(dist.code)) {
    svgWrap.innerHTML = '<div class="dcfg-preview-placeholder">Chưa hỗ trợ xem trước cho mã phân phối này.</div>';
    if (badge) badge.textContent = 'Không có bản xem trước';
    if (statsEl) statsEl.textContent = '';
    return;
  }

  if (Object.keys(errors).length > 0) {
    svgWrap.innerHTML = '<div class="dcfg-preview-placeholder">Nhập tham số hợp lệ để xem trước biểu đồ.</div>';
    if (badge) badge.textContent = 'Chưa đủ tham số hợp lệ';
    if (statsEl) statsEl.textContent = '';
    return;
  }

  try {
    const [a, b] = defaultRangeFor(dist.code, params);
    const { svg, probability } = renderDistributionSvg({ type: dist.code, params, a, b });
    svgWrap.innerHTML = svg;
    if (badge) badge.textContent = `P(${roundStr(a)} ≤ X ≤ ${roundStr(b)}) = ${probability.toFixed(4)}`;
    if (statsEl) statsEl.textContent = statsText(dist.code, params);
  } catch {
    svgWrap.innerHTML = '<div class="dcfg-preview-placeholder">Không thể vẽ biểu đồ với tham số hiện tại.</div>';
    if (badge) badge.textContent = 'Lỗi vẽ biểu đồ';
    if (statsEl) statsEl.textContent = '';
  }
}

function refreshCard(card, dist) {
  const values = readCardValues(card);
  const { params, errors } = parseParams(values.rawParams);
  const dirty = isDirty(dist, values);

  const dirtyBadge = card.querySelector('[data-dirty]');
  if (dirtyBadge) dirtyBadge.classList.toggle('hidden', !dirty);
  card.classList.toggle('dcfg-dirty', dirty);

  const jsonEl = card.querySelector('[data-json-preview]');
  if (jsonEl) jsonEl.textContent = Object.keys(errors).length ? '—' : JSON.stringify(params);

  refreshPreview(card, dist, params, errors);
}

function cardHtml(dist) {
  const draft = drafts.get(String(dist.id));
  const disabled = dist.status === 'disabled';
  const usage = savedCounts[dist.code] || 0;
  const dirty = draft ? isDirty(dist, draft) : false;
  const updatedText = dist.updatedAt
    ? `Cập nhật lần cuối: ${formatDateTime(dist.updatedAt)}${dist.updatedBy ? ` · ${dist.updatedBy}` : ''}`
    : 'Chưa có lần cập nhật nào kể từ dữ liệu mẫu';

  const paramsHtml = paramNamesOf(dist).map((name) => {
    const meta = PARAM_META[name] || { label: name, hint: 'Tham số tuỳ chỉnh (số thực).' };
    const rawVal = draft ? (draft.rawParams[name] ?? '') : (dist.default?.[name] ?? '');
    const id = `dp-${dist.id}-${name}`;
    const errId = `err-${dist.id}-${name}`;
    return `
      <div class="form-group dcfg-param">
        <label class="form-label" for="${escapeHtml(id)}">${escapeHtml(meta.label)} <span class="mono text-xs text-muted">(${escapeHtml(name)})</span></label>
        <input class="form-input mono" id="${escapeHtml(id)}" data-param-input="${escapeHtml(name)}" type="number" inputmode="decimal" step="${meta.step ?? 'any'}"${meta.min !== undefined ? ` min="${meta.min}"` : ''}${meta.max !== undefined ? ` max="${meta.max}"` : ''} value="${escapeHtml(String(rawVal))}" aria-describedby="${escapeHtml(errId)}">
        <span class="form-hint">${escapeHtml(meta.hint || '')}</span>
        <span class="field-error" id="${escapeHtml(errId)}"></span>
      </div>
    `;
  }).join('');

  const descVal = draft ? draft.description : (dist.description || '');

  return `
    <section class="card dcfg-card" data-dist-id="${escapeHtml(String(dist.id))}">
      <header class="dcfg-card-head">
        <h2 class="card-title">${escapeHtml(dist.name)} <span class="mono text-sm text-muted">(${escapeHtml(dist.symbol || dist.code)})</span></h2>
        <div class="row dcfg-badges">
          <span class="badge badge-primary mono">${escapeHtml(dist.code)}</span>
          <span class="badge ${disabled ? 'badge-danger' : 'badge-success'}">${disabled ? 'Đang tắt' : 'Đang bật'}</span>
          <span class="badge" title="Số cấu hình sinh viên đã lưu từ Distribution Explorer">Explorer đã lưu: ${usage}</span>
          <span class="badge badge-warning${dirty ? '' : ' hidden'}" data-dirty>Chưa lưu thay đổi</span>
        </div>
        <p class="text-xs text-muted dcfg-updated">${escapeHtml(updatedText)}</p>
      </header>

      <div class="dcfg-preview">
        <div class="row-between mb-2">
          <span class="text-xs text-muted">Xem trước SVG (vùng tô: khoảng mặc định)</span>
          <span class="badge badge-game mono" data-prob-badge>Đang tính…</span>
        </div>
        <div data-preview-svg></div>
        <p class="text-xs text-muted mt-2 dcfg-stats" data-preview-stats></p>
      </div>

      <form novalidate>
        <div class="form-group">
          <label class="form-label" for="dd-${escapeHtml(String(dist.id))}">Mô tả hiển thị cho sinh viên</label>
          <textarea class="form-textarea dcfg-desc" id="dd-${escapeHtml(String(dist.id))}" data-desc-input rows="2">${escapeHtml(descVal)}</textarea>
        </div>

        <fieldset class="dcfg-fieldset">
          <legend class="form-label">Tham số mặc định (giá trị khởi tạo trong Explorer)</legend>
          <div class="dcfg-params">${paramsHtml}</div>
        </fieldset>

        <p class="text-xs text-muted dcfg-json">Giá trị lưu vào <code>distributions.default</code>: <code class="mono" data-json-preview>—</code></p>

        <div class="dcfg-actions">
          <div class="row">
            <button type="submit" class="btn btn-primary btn-sm" data-save-btn>💾 Lưu cấu hình</button>
            <button type="button" class="btn btn-outline btn-sm" data-reset-btn>↺ Khôi phục mặc định</button>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-toggle-btn>${disabled ? 'Kích hoạt' : 'Vô hiệu hóa'}</button>
        </div>
      </form>
    </section>
  `;
}

function renderKpis() {
  const total = dists.length;
  const active = dists.filter((d) => d.status !== 'disabled').length;
  const disabled = total - active;
  const totalSaves = Object.values(savedCounts).reduce((sum, n) => sum + n, 0);
  const top = dists
    .map((d) => ({ name: d.name, count: savedCounts[d.code] || 0 }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)[0];

  kpiEl.innerHTML = `
    <article class="card kpi-card">
      <span class="kpi-label">Tổng phân phối</span>
      <span class="kpi-value">${total}</span>
      <span class="kpi-sub">Danh mục trong cấu hình hệ thống</span>
    </article>
    <article class="card kpi-card">
      <span class="kpi-label">Đang hoạt động</span>
      <span class="kpi-value">${active}/${total}</span>
      <span class="kpi-sub">Hiển thị trong Distribution Explorer</span>
    </article>
    <article class="card kpi-card">
      <span class="kpi-label">Đang tắt</span>
      <span class="kpi-value">${disabled}</span>
      <span class="kpi-sub">Ẩn khỏi Distribution Explorer</span>
    </article>
    <article class="card kpi-card">
      <span class="kpi-label">Lượt lưu Explorer</span>
      <span class="kpi-value">${totalSaves}</span>
      <span class="kpi-sub">${top ? `Nhiều nhất: ${escapeHtml(top.name)} (${top.count})` : 'Chưa có sinh viên nào lưu cấu hình'}</span>
    </article>
  `;
  kpiEl.classList.remove('hidden');
}

function bindCard(card, dist) {
  const form = card.querySelector('form');

  const syncDraft = () => {
    drafts.set(card.dataset.distId, readCardValues(card));
    refreshCard(card, dist);
  };

  card.querySelector('[data-desc-input]')?.addEventListener('input', syncDraft);

  card.querySelectorAll('[data-param-input]').forEach((input) => {
    input.addEventListener('input', () => {
      const wasInvalid = input.getAttribute('aria-invalid') === 'true';
      const msg = validateParam(input.dataset.paramInput, input.value);
      if (msg && wasInvalid) setFieldError(input, msg);
      else if (!msg) clearFieldError(input);
      syncDraft();
    });
    input.addEventListener('blur', () => {
      const msg = validateParam(input.dataset.paramInput, input.value);
      if (msg) setFieldError(input, msg);
      else clearFieldError(input);
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    let firstInvalid = null;
    card.querySelectorAll('[data-param-input]').forEach((input) => {
      const msg = validateParam(input.dataset.paramInput, input.value);
      if (msg) {
        setFieldError(input, msg);
        if (!firstInvalid) firstInvalid = input;
      } else {
        clearFieldError(input);
      }
    });
    if (firstInvalid) {
      firstInvalid.focus();
      toast('Vui lòng kiểm tra lại tham số mặc định.', 'error');
      return;
    }

    const values = readCardValues(card);
    const { params } = parseParams(values.rawParams);
    const saveBtn = card.querySelector('[data-save-btn]');
    const originalLabel = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Đang lưu…';

    try {
      await api.update('distributions', dist.id, {
        description: values.description.trim(),
        default: params,
        updatedAt: new Date().toISOString(),
        updatedBy: actorName
      });
      drafts.delete(card.dataset.distId);
      toast(`Đã lưu cấu hình ${dist.name}!`, 'success');
      await load({ skeleton: false });
    } catch (err) {
      saveBtn.disabled = false;
      saveBtn.textContent = originalLabel;
      toast(err?.message || 'Không thể lưu cấu hình phân phối.', 'error');
    }
  });

  card.querySelector('[data-toggle-btn]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const disabling = dist.status !== 'disabled';

    if (disabling) {
      const ok = await confirmDialog({
        title: `Vô hiệu hóa ${dist.name}?`,
        message: 'Phân phối này sẽ bị ẩn khỏi Distribution Explorer của sinh viên cho đến khi được kích hoạt lại.',
        confirmText: 'Vô hiệu hóa',
        danger: true
      });
      if (!ok) return;
    }

    btn.disabled = true;
    try {
      await api.update('distributions', dist.id, {
        status: disabling ? 'disabled' : 'active',
        updatedAt: new Date().toISOString(),
        updatedBy: actorName
      });
      toast(disabling ? `Đã vô hiệu hóa ${dist.name}.` : `Đã kích hoạt ${dist.name}.`, disabling ? 'info' : 'success');
      await load({ skeleton: false });
    } catch (err) {
      btn.disabled = false;
      toast(err?.message || 'Không thể đổi trạng thái phân phối.', 'error');
    }
  });

  card.querySelector('[data-reset-btn]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const defaults = CANONICAL_DEFAULTS[dist.code];
    if (!defaults) {
      toast('Phân phối này chưa có bộ tham số mặc định chuẩn.', 'warning');
      return;
    }

    const ok = await confirmDialog({
      title: `Khôi phục tham số mặc định cho ${dist.name}?`,
      message: `Tham số sẽ trở về ${JSON.stringify(defaults)}. Thay đổi chưa lưu trên thẻ này (nếu có) sẽ bị hủy.`,
      confirmText: 'Khôi phục mặc định'
    });
    if (!ok) return;

    btn.disabled = true;
    try {
      await api.update('distributions', dist.id, {
        default: { ...defaults },
        updatedAt: new Date().toISOString(),
        updatedBy: actorName
      });
      drafts.delete(card.dataset.distId);
      toast(`Đã khôi phục tham số mặc định cho ${dist.name}.`, 'success');
      await load({ skeleton: false });
    } catch (err) {
      btn.disabled = false;
      toast(err?.message || 'Không thể khôi phục mặc định.', 'error');
    }
  });
}

function getFilteredDists() {
  const q = searchIn.value.trim().toLowerCase();
  const status = statusSel.value;
  return dists.filter((d) => {
    if (status === 'active' && d.status === 'disabled') return false;
    if (status === 'disabled' && d.status !== 'disabled') return false;
    if (!q) return true;
    return [d.name, d.code, d.symbol, d.description].some((v) => String(v || '').toLowerCase().includes(q));
  });
}

function renderAll() {
  if (dists.length === 0) {
    kpiEl.classList.add('hidden');
    toolbar.classList.add('hidden');
    renderEmpty(root, {
      title: 'Chưa có phân phối nào',
      message: 'Bảng distributions đang trống. Kiểm tra db.json hoặc thử tải lại trang.',
      actionText: 'Tải lại',
      onAction: () => load()
    });
    return;
  }

  renderKpis();
  toolbar.classList.remove('hidden');

  const filtered = getFilteredDists();
  if (filtered.length === 0) {
    renderEmpty(root, {
      title: 'Không tìm thấy phân phối phù hợp',
      message: 'Thử từ khóa khác hoặc bỏ bộ lọc trạng thái.',
      actionText: 'Xóa bộ lọc',
      onAction: () => {
        searchIn.value = '';
        statusSel.value = 'all';
        renderAll();
      }
    });
    return;
  }

  root.innerHTML = filtered.map(cardHtml).join('');
  root.querySelectorAll('.dcfg-card').forEach((card) => {
    const dist = dists.find((d) => String(d.id) === card.dataset.distId);
    if (!dist) return;
    bindCard(card, dist);
    refreshCard(card, dist);
  });
}

function countSaves(calcs) {
  const counts = {};
  for (const c of calcs || []) {
    if (c && c.distCode) counts[c.distCode] = (counts[c.distCode] || 0) + 1;
  }
  return counts;
}

async function load({ skeleton = true } = {}) {
  if (skeleton) {
    kpiEl.classList.add('hidden');
    toolbar.classList.add('hidden');
    renderLoading(root, 5);
  }
  try {
    const [list, calcs] = await Promise.all([
      api.list('distributions'),
      api.list('calculations', { filter: { type: 'distribution' } }).catch(() => [])
    ]);
    dists = Array.isArray(list) ? list : [];
    savedCounts = countSaves(calcs);
    renderAll();
  } catch (err) {
    kpiEl.classList.add('hidden');
    toolbar.classList.add('hidden');
    renderError(root, {
      message: err?.message || 'Không thể tải danh mục phân phối.',
      onRetry: () => load()
    });
  }
}

searchIn.addEventListener('input', () => renderAll());
statusSel.addEventListener('change', () => renderAll());

load();
