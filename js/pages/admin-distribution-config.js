// Cấu hình danh mục phân phối xác suất (Admin)
import { api } from '../api.js';
import { renderLoading, renderError, escapeHtml, toast } from '../ui.js';

const root = document.getElementById('dist-cfg-root');
let dists = [];

function validateDistributionDefault(code, defObj) {
  if (!defObj || typeof defObj !== 'object' || Array.isArray(defObj)) {
    return 'Tham số mặc định phải là JSON object.';
  }
  const num = (k) => Number(defObj[k]);
  if (code === 'normal') {
    if (!Number.isFinite(num('mu'))) return 'Phân phối Chuẩn cần mu là số hợp lệ.';
    if (!Number.isFinite(num('sigma')) || num('sigma') <= 0) return 'Độ lệch chuẩn sigma phải > 0.';
  } else if (code === 'binomial') {
    if (!Number.isInteger(num('n')) || num('n') < 1) return 'Số phép thử n phải là số nguyên ≥ 1.';
    if (!Number.isFinite(num('p')) || num('p') <= 0 || num('p') >= 1) return 'Xác suất p phải nằm trong khoảng (0, 1).';
  } else if (code === 'poisson') {
    if (!Number.isFinite(num('lambda')) || num('lambda') <= 0) return 'Tham số lambda phải > 0.';
  } else if (code === 'student') {
    if (!Number.isInteger(num('df')) || num('df') < 1) return 'Bậc tự do df phải là số nguyên ≥ 1.';
  }
  return '';
}

function renderList() {
  root.innerHTML = dists.map((d) => `
    <section class="card">
      <div class="row-between mb-2">
        <h2 class="card-title">${escapeHtml(d.name)} <span class="mono text-sm text-muted">(${escapeHtml(d.symbol)})</span></h2>
        <span class="badge ${d.status === 'disabled' ? 'badge-danger' : 'badge-success'}">${d.status === 'disabled' ? 'Tắt' : 'Bật'}</span>
      </div>
      <form data-dist-form="${d.id}">
        <div class="form-group">
          <label class="form-label" for="dd-${d.id}">Mô tả</label>
          <textarea class="form-textarea" id="dd-${d.id}" name="description" rows="2">${escapeHtml(d.description || '')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label" for="dp-${d.id}">Tham số mặc định (JSON)</label>
          <input class="form-input mono" id="dp-${d.id}" name="defaultJson" value="${escapeHtml(JSON.stringify(d.default || {}))}">
        </div>
        <div class="row-between">
          <button type="submit" class="btn btn-primary btn-sm">Lưu cấu hình</button>
          <button type="button" class="btn btn-secondary btn-sm" data-toggle="${d.id}">${d.status === 'disabled' ? 'Kích hoạt' : 'Vô hiệu hóa'}</button>
        </div>
      </form>
    </section>
  `).join('');

  root.querySelectorAll('[data-dist-form]').forEach((f) => {
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = f.dataset.distForm;
      const dist = dists.find((x) => String(x.id) === String(id));
      let defObj;
      try {
        defObj = JSON.parse(f.defaultJson.value);
      } catch {
        toast('JSON tham số mặc định không hợp lệ.', 'error');
        return;
      }
      const errMsg = validateDistributionDefault(dist?.code, defObj);
      if (errMsg) {
        toast(errMsg, 'error');
        return;
      }
      await api.update('distributions', id, {
        description: f.description.value.trim(),
        default: defObj
      });
      toast('Đã lưu cấu hình phân phối!', 'success');
      load();
    });
  });

  root.querySelectorAll('[data-toggle]').forEach((b) => {
    b.addEventListener('click', async () => {
      const d = dists.find((x) => String(x.id) === b.dataset.toggle);
      const next = d.status === 'disabled' ? 'active' : 'disabled';
      await api.update('distributions', d.id, { status: next });
      toast(`Đã chuyển ${d.name} sang ${next}.`, 'info');
      load();
    });
  });
}

async function load() {
  renderLoading(root, 4);
  try {
    dists = await api.list('distributions');
    renderList();
  } catch (err) {
    renderError(root, { message: err.message, onRetry: load });
  }
}

load();
