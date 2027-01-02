// Trang chấm bài của Giảng viên: lọc theo Lớp / Bài tập / Trạng thái, đọc URL query, cập nhật submissions và tạo notification cho SV
import { api } from '../api.js';
import { renderLoading, renderEmpty, renderError, escapeHtml, formatDateTime, toast } from '../ui.js';

const root = document.getElementById('grading-root');
const classSel = document.getElementById('gr-class');
const exerciseSel = document.getElementById('gr-exercise');
const filterSel = document.getElementById('gr-filter');
const resetBtn = document.getElementById('gr-reset-filters');
const countBadge = document.getElementById('gr-count');

let submissions = [];
let exMap = new Map();
let userMap = new Map();
let classes = [];
let exercises = [];

function getSubmissionClass(sub) {
  return userMap.get(Number(sub.userId))?.className || 'Chưa phân lớp';
}

function populateFilters() {
  const curClass = classSel.value || 'all';
  const curEx = exerciseSel.value || 'all';

  classSel.innerHTML = [
    '<option value="all">Tất cả các lớp</option>',
    ...classes.map((cls) => `<option value="${escapeHtml(cls)}">${escapeHtml(cls)}</option>`)
  ].join('');
  classSel.value = classes.includes(curClass) ? curClass : 'all';

  exerciseSel.innerHTML = [
    '<option value="all">Tất cả bài tập</option>',
    ...exercises.map((ex) => `<option value="${ex.id}">#${ex.id} · ${escapeHtml(ex.title)}</option>`)
  ].join('');
  exerciseSel.value = exercises.some((e) => String(e.id) === curEx) ? curEx : 'all';
}

function applyUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const clsParam = params.get('class');
  const exParam = params.get('exercise');
  const stParam = params.get('status');

  if (clsParam && classes.includes(clsParam)) {
    classSel.value = clsParam;
  }
  if (exParam && exercises.some((e) => String(e.id) === exParam)) {
    exerciseSel.value = exParam;
  }
  if (stParam && ['pending', 'passed', 'failed'].includes(stParam)) {
    filterSel.value = stParam;
  }
}

function renderList() {
  const cls = classSel.value;
  const exId = exerciseSel.value;
  const st = filterSel.value;

  const list = submissions.filter((s) => {
    if (st !== 'all' && s.status !== st) return false;
    if (cls !== 'all' && getSubmissionClass(s) !== cls) return false;
    if (exId !== 'all' && String(s.exerciseId) !== exId) return false;
    return true;
  });

  countBadge.textContent = `${list.length} bài nộp`;

  if (list.length === 0) {
    renderEmpty(root, {
      title: 'Không có bài nộp nào',
      message: 'Không tìm thấy bài nộp phù hợp với bộ lọc hiện tại.',
      actionText: 'Đặt lại bộ lọc',
      onAction: resetFilters
    });
    return;
  }

  const badges = { pending: 'badge-warning', passed: 'badge-success', failed: 'badge-danger' };
  const labels = { pending: 'Đang chờ', passed: 'Đạt', failed: 'Chưa đạt' };

  root.innerHTML = list.map((s) => {
    const subClass = getSubmissionClass(s);
    return `
      <article class="card">
        <div class="row-between mb-2">
          <div>
            <strong>${escapeHtml(s.studentName)}</strong>
            <span class="badge badge-info">${escapeHtml(subClass)}</span>
            · <span class="text-sm text-muted">${escapeHtml(exMap.get(Number(s.exerciseId)) || `Bài #${s.exerciseId}`)}</span>
          </div>
          <span class="badge ${badges[s.status] || ''}">${labels[s.status] || s.status}</span>
        </div>
        <p class="text-sm mb-2">
          Thống kê SV tính: <strong class="mono">${s.computedStat}</strong> · p-value máy: <span class="mono">${s.pValue}</span> ·
          Quyết định: <strong>${s.decision === 'reject_h0' ? 'Bác bỏ H₀' : 'Không bác bỏ H₀'}</strong>
          ${s.autoScore !== undefined ? ` · <span class="badge badge-info mono">Điểm tự chấm: ${s.autoScore}/10</span>` : ''}
        </p>
        ${Array.isArray(s.stepResults) && s.stepResults.length ? `
          <p class="text-xs text-muted mb-2 mono">
            Kết quả 5 bước: ${s.stepResults.map((r) => `B${r.step}: ${r.correct ? '✓' : '✗'}`).join(' | ')}
          </p>
        ` : ''}
        <p class="alert text-sm mb-4"><strong>Suy luận của SV:</strong> ${escapeHtml(s.explanation)}</p>
        <form class="form-row" data-grade-form="${s.id}">
          <div class="form-group">
            <label class="form-label" for="sc-${s.id}">Điểm (0–10)</label>
            <input class="form-input mono" id="sc-${s.id}" name="score" type="number" min="0" max="10" step="0.5" value="${s.score ?? s.autoScore ?? 8}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="st-${s.id}">Kết quả</label>
            <select class="form-select" id="st-${s.id}" name="status">
              <option value="passed" ${s.status === 'passed' ? 'selected' : ''}>Đạt</option>
              <option value="failed" ${s.status === 'failed' ? 'selected' : ''}>Chưa đạt</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="fb-${s.id}">Nhận xét của Giảng viên</label>
            <input class="form-input" id="fb-${s.id}" name="feedback" value="${escapeHtml(s.feedback || '')}" placeholder="Nhận xét về cách trình bày 5 bước...">
          </div>
          <div class="form-group">
            <span class="form-label">Thao tác (${formatDateTime(s.createdAt)})</span>
            <button type="submit" class="btn btn-primary">Lưu điểm &amp; Gửi SV</button>
          </div>
        </form>
      </article>
    `;
  }).join('');

  root.querySelectorAll('[data-grade-form]').forEach((f) => {
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = f.dataset.gradeForm;
      const sub = submissions.find((x) => String(x.id) === String(id));
      const score = Number(f.score.value);
      if (!Number.isFinite(score) || score < 0 || score > 10) {
        toast('Điểm phải nằm trong khoảng 0 đến 10.', 'error');
        return;
      }
      const status = f.status.value;
      const feedback = f.feedback.value.trim();

      await api.update('submissions', id, { score, status, feedback });
      // Gửi thông báo tự động tới sinh viên
      await api.create('notifications', {
        userId: sub.userId,
        title: `Bài kiểm định đã được chấm (${score}/10)`,
        body: `Giảng viên đã chấm "${exMap.get(Number(sub.exerciseId)) || `Bài #${sub.exerciseId}`}" — Kết quả: ${status === 'passed' ? 'Đạt' : 'Chưa đạt'}. ${feedback}`,
        read: false,
        createdAt: new Date().toISOString()
      });
      toast(`Đã lưu điểm ${score}/10 và gửi thông báo cho ${sub.studentName}!`, 'success');
      load();
    });
  });
}

function resetFilters() {
  classSel.value = 'all';
  exerciseSel.value = 'all';
  filterSel.value = 'all';
  if (window.location.search) {
    window.history.replaceState({}, '', window.location.pathname);
  }
  renderList();
}

classSel.addEventListener('change', renderList);
exerciseSel.addEventListener('change', renderList);
filterSel.addEventListener('change', renderList);
resetBtn.addEventListener('click', resetFilters);

async function load(applyQuery = false) {
  renderLoading(root, 4);
  try {
    const [subs, exs, users] = await Promise.all([
      api.list('submissions', { sort: '-createdAt' }),
      api.list('exercises'),
      api.list('users')
    ]);
    submissions = subs;
    exercises = exs;
    exMap = new Map(exs.map((e) => [Number(e.id), e.title]));
    userMap = new Map(users.map((u) => [Number(u.id), u]));

    const classSet = new Set();
    for (const u of users) {
      if (u.role === 'student' && u.status === 'active') {
        classSet.add(u.className || 'Chưa phân lớp');
      }
    }
    for (const s of subs) {
      classSet.add(getSubmissionClass(s));
    }
    classes = [...classSet].sort((a, b) => a.localeCompare(b, 'vi'));

    populateFilters();
    if (applyQuery) applyUrlParams();
    renderList();
  } catch (err) {
    renderError(root, { message: err.message, onRetry: () => load(applyQuery) });
  }
}

load(true);
