// Distribution Explorer: tương tác 4 phân phối từ entity distributions + tô diện tích [a, b] + lưu cấu hình
import { api } from '../api.js';
import { getSession } from '../auth.js';
import { renderDistributionSvg } from '../modules/distribution.js';
import { renderLoading, renderEmpty, renderError, escapeHtml, formatDateTime, confirmDialog, toast } from '../ui.js';

const root = document.getElementById('explorer-root');
const savedListEl = document.getElementById('saved-dist-list');
const saveBtn = document.getElementById('btn-save-dist');
const session = getSession();

let distributions = [];
let currentDist = null;
let paramsState = {};
let rangeA = -1;
let rangeB = 1;
let lastProb = 0;

function defaultRangeFor(code, p) {
  if (code === 'normal') return [p.mu - p.sigma, p.mu + p.sigma];
  if (code === 'binomial') return [0, Math.floor(p.n * p.p)];
  if (code === 'poisson') return [0, Math.round(p.lambda)];
  return [-1.96, 1.96];
}

function sliderMeta(paramName, currentValue = 0) {
  const map = {
    mu: { label: 'Kỳ vọng μ', min: -5, max: 5, step: 0.5 },
    sigma: { label: 'Độ lệch chuẩn σ', min: 0.4, max: 3, step: 0.1 },
    n: { label: 'Số phép thử n', min: 2, max: 30, step: 1 },
    p: { label: 'Xác suất thành công p', min: 0.05, max: 0.95, step: 0.05 },
    lambda: { label: 'Tốc độ trung bình λ', min: 0.5, max: 12, step: 0.5 },
    df: { label: 'Bậc tự do df', min: 1, max: 30, step: 1 }
  };
  const meta = map[paramName] || { label: paramName, min: 0, max: 10, step: 1 };
  const val = Number(currentValue);
  // Nếu quản trị viên cấu hình giá trị ngoài khoảng trượt mặc định, mở rộng thanh trượt để không bị kẹp giá trị
  if (Number.isFinite(val)) {
    return {
      ...meta,
      min: Math.min(meta.min, val),
      max: Math.max(meta.max, val)
    };
  }
  return meta;
}

function formatBound(value) {
  return Number.isFinite(value) ? String(Number(value.toFixed(4))) : '—';
}

function formatProbability(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(4) : '—';
}

function renderExplorer() {
  if (!currentDist) return;
  const { svg, probability } = renderDistributionSvg({
    type: currentDist.code,
    params: paramsState,
    a: rangeA,
    b: rangeB
  });
  lastProb = probability;
  const lo = Math.min(rangeA, rangeB);
  const hi = Math.max(rangeA, rangeB);

  const slidersHtml = (currentDist.params || []).map((pName) => {
    const val = paramsState[pName];
    const meta = sliderMeta(pName, val);
    return `
      <div class="slider-group">
        <div class="slider-head">
          <label for="sl-${pName}">${meta.label}</label>
          <span class="mono" id="val-${pName}">${val}</span>
        </div>
        <input class="range-input" id="sl-${pName}" data-param="${pName}" type="range" min="${meta.min}" max="${meta.max}" step="${meta.step}" value="${val}">
      </div>
    `;
  }).join('');

  root.innerHTML = `
    <section class="card">
      <div class="form-group">
        <label class="form-label" for="dist-select">Chọn phân phối xác suất</label>
        <select class="form-select" id="dist-select">
          ${distributions.map((d) => `<option value="${d.code}" ${d.code === currentDist.code ? 'selected' : ''}>${escapeHtml(d.name)} (${escapeHtml(d.symbol)})</option>`).join('')}
        </select>
      </div>
      <p class="text-sm text-muted mb-4">${escapeHtml(currentDist.description || '')}</p>
      ${slidersHtml}
      <div class="form-row mt-4">
        <div class="form-group">
          <label class="form-label" for="range-a">Cận dưới a</label>
          <input class="form-input mono" id="range-a" type="number" step="0.1" inputmode="decimal" value="${rangeA}" aria-describedby="err-range-a">
          <span class="field-error" id="err-range-a"></span>
        </div>
        <div class="form-group">
          <label class="form-label" for="range-b">Cận trên b</label>
          <input class="form-input mono" id="range-b" type="number" step="0.1" inputmode="decimal" value="${rangeB}" aria-describedby="err-range-b">
          <span class="field-error" id="err-range-b"></span>
        </div>
      </div>
    </section>

    <section class="chart-panel">
      <div class="row-between mb-2">
        <h2 class="card-title">${escapeHtml(currentDist.name)}</h2>
        <span class="badge badge-game mono" id="prob-out">P(${formatBound(lo)} ≤ X ≤ ${formatBound(hi)}) = ${probability.toFixed(4)}</span>
      </div>
      <div id="dist-svg-wrap">${svg}</div>
      <p class="text-xs text-muted mt-4" id="range-hint">Vùng màu vàng biểu thị xác suất biến ngẫu nhiên rơi vào đoạn [${formatBound(lo)}; ${formatBound(hi)}].</p>
    </section>
  `;

  root.querySelector('#dist-select').addEventListener('change', (e) => {
    currentDist = distributions.find((d) => d.code === e.target.value);
    if (!currentDist) return;
    paramsState = { ...currentDist.default };
    [rangeA, rangeB] = defaultRangeFor(currentDist.code, paramsState);
    renderExplorer();
  });

  const setRangeError = (input, message) => {
    const errEl = root.querySelector(`#err-${input.id}`);
    if (message) {
      input.classList.add('is-invalid');
      input.setAttribute('aria-invalid', 'true');
      if (errEl) errEl.textContent = message;
    } else {
      input.classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');
      if (errEl) errEl.textContent = '';
    }
  };

  const updateChartOnly = () => {
    if (!Number.isFinite(rangeA) || !Number.isFinite(rangeB)) return;
    const res = renderDistributionSvg({ type: currentDist.code, params: paramsState, a: rangeA, b: rangeB });
    lastProb = res.probability;
    const lower = Math.min(rangeA, rangeB);
    const upper = Math.max(rangeA, rangeB);
    root.querySelector('#dist-svg-wrap').innerHTML = res.svg;
    root.querySelector('#prob-out').textContent = `P(${formatBound(lower)} ≤ X ≤ ${formatBound(upper)}) = ${res.probability.toFixed(4)}`;
    root.querySelector('#range-hint').textContent = `Vùng màu vàng biểu thị xác suất biến ngẫu nhiên rơi vào đoạn [${formatBound(lower)}; ${formatBound(upper)}].`;
  };

  root.querySelectorAll('[data-param]').forEach((sl) => {
    sl.addEventListener('input', () => {
      const pName = sl.dataset.param;
      paramsState[pName] = Number(sl.value);
      root.querySelector(`#val-${pName}`).textContent = sl.value;
      updateChartOnly();
    });
  });

  const bindRangeInput = (input, key) => {
    input.addEventListener('input', (e) => {
      const raw = e.target.value.trim();
      if (raw === '' || e.target.validity.badInput) {
        setRangeError(e.target, 'Vui lòng nhập một số hợp lệ.');
        return;
      }
      const val = Number(raw);
      if (!Number.isFinite(val)) {
        setRangeError(e.target, 'Giá trị phải là số hữu hạn.');
        return;
      }
      setRangeError(e.target, '');
      if (key === 'a') rangeA = val;
      else rangeB = val;
      updateChartOnly();
    });
  };
  bindRangeInput(root.querySelector('#range-a'), 'a');
  bindRangeInput(root.querySelector('#range-b'), 'b');
}

async function loadSaved() {
  if (!session?.id) {
    renderEmpty(savedListEl, {
      title: 'Cần đăng nhập',
      message: 'Đăng nhập bằng tài khoản sinh viên để xem các cấu hình phân phối đã lưu.'
    });
    return;
  }
  renderLoading(savedListEl, 2);
  try {
    const list = await api.list('calculations', { filter: { userId: session.id, type: 'distribution' }, sort: '-createdAt' });
    if (list.length === 0) {
      renderEmpty(savedListEl, { title: 'Chưa lưu cấu hình nào', message: 'Bấm "Lưu cấu hình này" để lưu lại tham số phân phối yêu thích.' });
      return;
    }
    savedListEl.innerHTML = `
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Phân phối</th><th>Tham số</th><th>Khoảng [a, b]</th><th>Xác suất</th><th>Thời gian</th><th></th></tr></thead>
        <tbody>
          ${list.map((c) => `
            <tr>
              <td><strong>${escapeHtml(c.distName)}</strong></td>
              <td class="mono text-xs">${escapeHtml(JSON.stringify(c.params))}</td>
              <td class="mono">[${formatBound(Number(c.rangeA))}; ${formatBound(Number(c.rangeB))}]</td>
              <td class="mono"><strong>${formatProbability(c.probability)}</strong></td>
              <td class="text-xs">${formatDateTime(c.createdAt)}</td>
              <td><button type="button" class="btn btn-ghost btn-sm" data-del-calc="${c.id}" aria-label="Xóa cấu hình ${escapeHtml(c.distName)}">Xóa</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>
    `;
    savedListEl.querySelectorAll('[data-del-calc]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Xóa cấu hình đã lưu?',
          message: 'Cấu hình phân phối này sẽ bị xóa khỏi danh sách đã lưu của bạn.',
          confirmText: 'Xóa',
          danger: true
        });
        if (!ok) return;
        try {
          await api.remove('calculations', btn.dataset.delCalc);
          toast('Đã xóa cấu hình đã lưu.', 'info');
          loadSaved();
        } catch (err) {
          toast(err.message || 'Không thể xóa cấu hình.', 'error');
        }
      });
    });
  } catch (err) {
    renderError(savedListEl, { message: err.message, onRetry: loadSaved });
  }
}

saveBtn.addEventListener('click', async () => {
  if (!currentDist) {
    toast('Chưa có phân phối hoạt động để lưu.', 'error');
    return;
  }
  if (root.querySelector('.form-input.is-invalid')) {
    toast('Vui lòng sửa khoảng [a, b] hợp lệ trước khi lưu.', 'error');
    return;
  }
  if (!session?.id) {
    toast('Bạn cần đăng nhập để lưu cấu hình.', 'error');
    return;
  }
  saveBtn.disabled = true;
  try {
    await api.create('calculations', {
      userId: session.id,
      type: 'distribution',
      distCode: currentDist.code,
      distName: currentDist.name,
      params: { ...paramsState },
      rangeA,
      rangeB,
      probability: Number(lastProb.toFixed(4)),
      createdAt: new Date().toISOString()
    });
    toast('Đã lưu cấu hình phân phối!', 'success');
    await loadSaved();
  } catch (err) {
    toast(err.message || 'Không thể lưu cấu hình phân phối.', 'error');
  } finally {
    saveBtn.disabled = false;
  }
});

async function init() {
  renderLoading(root, 4);
  try {
    const all = await api.list('distributions');
    distributions = all.filter((d) => d.status !== 'disabled');
    if (distributions.length === 0) {
      renderEmpty(root, { title: 'Chưa có phân phối hoạt động', message: 'Quản trị viên chưa kích hoạt phân phối nào.' });
      await loadSaved();
      return;
    }
    currentDist = distributions[0];
    paramsState = { ...currentDist.default };
    [rangeA, rangeB] = defaultRangeFor(currentDist.code, paramsState);
    renderExplorer();
    await loadSaved();
  } catch (err) {
    renderError(root, { message: err.message, onRetry: init });
  }
}

init();
