// Bảng điều khiển Giảng viên (Trung tâm tác vụ hằng ngày theo từng lớp phụ trách)
import { api } from '../api.js';
import { renderLoading, renderEmpty, renderError, escapeHtml, formatDateTime } from '../ui.js';

const classOpsRoot = document.getElementById('class-ops-root');
const classesMetaEl = document.getElementById('classes-summary-meta');
const pendingQueueRoot = document.getElementById('pending-queue-root');
const atRiskRoot = document.getElementById('at-risk-root');
const atRiskCountEl = document.getElementById('at-risk-count');
const classFilterEl = document.getElementById('dash-class-filter');

let state = {
  classes: [],
  students: [],
  userMap: new Map(),
  exMap: new Map(),
  lessons: [],
  exercises: [],
  submissions: [],
  progressByUser: new Map(),
  subsByUser: new Map(),
  riskByUser: new Map()
};

const MIN_LESSONS_THRESHOLD = 3;

function evaluateStudentRisk(student, progressList, subsList) {
  const doneLessons = progressList.filter((p) => p.status === 'completed').length;
  const failedSubs = subsList.filter(
    (s) => s.status === 'failed' || (s.score !== null && s.score !== undefined && Number(s.score) < 5)
  );
  const reasons = [];

  if (failedSubs.length > 0) {
    reasons.push({
      label: `${failedSubs.length} bài chưa đạt / < 5đ`,
      critical: true
    });
  }
  if (doneLessons < MIN_LESSONS_THRESHOLD) {
    reasons.push({
      label: `Mới học ${doneLessons}/${state.lessons.length || 14} bài`,
      critical: false
    });
  }

  return {
    student,
    doneLessons,
    failedCount: failedSubs.length,
    reasons,
    isAtRisk: reasons.length > 0,
    isCritical: failedSubs.length > 0
  };
}

function getStudentClass(userId) {
  return state.userMap.get(Number(userId))?.className || 'Chưa phân lớp';
}

function populateClassFilter() {
  const current = classFilterEl.value || 'all';
  classFilterEl.innerHTML = [
    '<option value="all">Tất cả các lớp</option>',
    ...state.classes.map((cls) => `<option value="${escapeHtml(cls)}">${escapeHtml(cls)}</option>`)
  ].join('');
  classFilterEl.value = state.classes.includes(current) ? current : 'all';
}

function renderClassOps() {
  if (state.classes.length === 0) {
    renderEmpty(classOpsRoot, {
      title: 'Chưa có lớp học nào',
      message: 'Chưa ghi nhận tài khoản sinh viên đang hoạt động trong hệ thống.'
    });
    return;
  }

  classesMetaEl.textContent = `${state.classes.length} lớp · ${state.students.length} sinh viên đang hoạt động`;

  classOpsRoot.innerHTML = state.classes.map((cls) => {
    const classStudents = state.students.filter((s) => (s.className || 'Chưa phân lớp') === cls);
    const studentIds = new Set(classStudents.map((s) => Number(s.id)));
    const classSubs = state.submissions.filter((s) => studentIds.has(Number(s.userId)));
    const pendingCount = classSubs.filter((s) => s.status === 'pending').length;
    const riskCount = classStudents.filter((s) => state.riskByUser.get(Number(s.id))?.isAtRisk).length;

    return `
      <article class="card class-ops-card${pendingCount > 0 ? ' has-pending' : ''}">
        <div class="class-ops-head">
          <div>
            <h3 class="class-ops-title">Lớp ${escapeHtml(cls)}</h3>
            <span class="text-xs text-muted">Thống kê vận hành nhanh</span>
          </div>
          <span class="badge ${pendingCount > 0 ? 'badge-warning' : 'badge-success'}">
            ${pendingCount > 0 ? `${pendingCount} bài chờ chấm` : 'Đã chấm hết'}
          </span>
        </div>

        <div class="class-ops-metrics">
          <div class="class-ops-metric">
            <span class="class-ops-metric-label">Sĩ số hoạt động</span>
            <span class="class-ops-metric-value">${classStudents.length}</span>
          </div>
          <div class="class-ops-metric${pendingCount > 0 ? ' is-warning' : ''}">
            <span class="class-ops-metric-label">Số bài cần chấm</span>
            <span class="class-ops-metric-value">${pendingCount}</span>
          </div>
          <div class="class-ops-metric">
            <span class="class-ops-metric-label">Tiến độ đã nộp</span>
            <span class="class-ops-metric-value">${classSubs.length}</span>
          </div>
          <div class="class-ops-metric${riskCount > 0 ? ' is-warning' : ''}">
            <span class="class-ops-metric-label">SV chậm tiến độ</span>
            <span class="class-ops-metric-value">${riskCount}</span>
          </div>
        </div>

        <div class="class-ops-foot">
          <button type="button" class="btn btn-outline btn-sm" data-filter-class="${escapeHtml(cls)}">Lọc bảng bên dưới</button>
          <a class="btn ${pendingCount > 0 ? 'btn-primary' : 'btn-outline'} btn-sm" href="${pendingCount > 0
            ? `grading.html?class=${encodeURIComponent(cls)}&status=pending`
            : `grading.html?class=${encodeURIComponent(cls)}`}">${pendingCount > 0 ? 'Chấm bài lớp này →' : 'Xem bài nộp lớp →'}</a>
        </div>
      </article>
    `;
  }).join('');

  classOpsRoot.querySelectorAll('[data-filter-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      classFilterEl.value = btn.dataset.filterClass;
      renderPendingAndRisk(classFilterEl.value);
      document.getElementById('sec-queue-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

function renderPendingAndRisk(selectedClass = 'all') {
  const matchClass = (cls) => selectedClass === 'all' || cls === selectedClass;

  // 1. Hàng đợi bài nộp chờ chấm
  const pendingSubs = state.submissions.filter(
    (s) => s.status === 'pending' && matchClass(getStudentClass(s.userId))
  );

  if (pendingSubs.length === 0) {
    renderEmpty(pendingQueueRoot, {
      title: 'Không còn bài nộp chờ chấm',
      message: selectedClass === 'all'
        ? 'Tất cả bài kiểm định hiện tại đã được xử lý.'
        : `Lớp ${selectedClass} hiện không có bài nộp nào đang chờ duyệt.`
    });
  } else {
    pendingQueueRoot.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Sinh viên</th>
              <th>Lớp</th>
              <th>Bài tập</th>
              <th>Thống kê</th>
              <th>Thời gian</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${pendingSubs.slice(0, 8).map((s) => {
              const ex = state.exMap.get(Number(s.exerciseId));
              const subClass = getStudentClass(s.userId);
              const exLabel = ex ? `#${ex.id} · ${ex.title.slice(0, 32)}${ex.title.length > 32 ? '…' : ''}` : `#${s.exerciseId}`;
              return `
                <tr>
                  <td><strong>${escapeHtml(s.studentName)}</strong></td>
                  <td class="text-xs">${escapeHtml(subClass)}</td>
                  <td class="text-xs">${escapeHtml(exLabel)}</td>
                  <td class="mono">${escapeHtml(String(s.computedStat))}</td>
                  <td class="text-xs">${formatDateTime(s.createdAt)}</td>
                  <td><a class="btn btn-outline btn-sm" href="grading.html?class=${encodeURIComponent(subClass)}&amp;exercise=${s.exerciseId}&amp;status=pending">Chấm →</a></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // 2. Danh sách sinh viên cần hỗ trợ
  const atRiskList = state.students
    .filter((s) => matchClass(s.className || 'Chưa phân lớp'))
    .map((s) => state.riskByUser.get(Number(s.id)))
    .filter((r) => r && r.isAtRisk)
    .sort((a, b) => {
      if (a.isCritical !== b.isCritical) return a.isCritical ? -1 : 1;
      if (b.failedCount !== a.failedCount) return b.failedCount - a.failedCount;
      return a.doneLessons - b.doneLessons;
    });

  atRiskCountEl.textContent = `${atRiskList.length} SV`;
  atRiskCountEl.className = `badge mono ${atRiskList.length > 0 ? 'badge-warning' : 'badge-success'}`;

  if (atRiskList.length === 0) {
    renderEmpty(atRiskRoot, {
      title: 'Không có sinh viên cảnh báo',
      message: selectedClass === 'all'
        ? 'Toàn bộ sinh viên đang đạt tiến độ tốt.'
        : `Lớp ${selectedClass} chưa có sinh viên chậm tiến độ hoặc chưa đạt.`
    });
    return;
  }

  atRiskRoot.innerHTML = `
    <div class="at-risk-list">
      ${atRiskList.map((item) => `
        <article class="at-risk-item${item.isCritical ? ' is-critical' : ''}">
          <div class="at-risk-head">
            <strong>${escapeHtml(item.student.name)}</strong>
            <span class="at-risk-meta mono">${escapeHtml(item.student.studentCode || '—')} · ${escapeHtml(item.student.className || 'Chưa phân lớp')}</span>
          </div>
          <div class="at-risk-reasons">
            ${item.reasons.map((r) => `<span class="badge ${r.critical ? 'badge-danger' : 'badge-warning'}">${escapeHtml(r.label)}</span>`).join('')}
          </div>
        </article>
      `).join('')}
    </div>
  `;
}

async function init() {
  renderLoading(classOpsRoot, 2);
  renderLoading(pendingQueueRoot, 4);
  renderLoading(atRiskRoot, 4);

  try {
    const [users, lessons, submissions, progress, exercises] = await Promise.all([
      api.list('users'),
      api.list('lessons'),
      api.list('submissions', { sort: '-createdAt' }),
      api.list('progress'),
      api.list('exercises')
    ]);

    const students = users.filter((u) => u.role === 'student' && u.status === 'active');
    const classes = [...new Set(students.map((s) => s.className || 'Chưa phân lớp'))].sort((a, b) =>
      a.localeCompare(b, 'vi')
    );

    const progressByUser = new Map();
    for (const p of progress) {
      const uid = Number(p.userId);
      if (!progressByUser.has(uid)) progressByUser.set(uid, []);
      progressByUser.get(uid).push(p);
    }

    const subsByUser = new Map();
    for (const s of submissions) {
      const uid = Number(s.userId);
      if (!subsByUser.has(uid)) subsByUser.set(uid, []);
      subsByUser.get(uid).push(s);
    }

    state = {
      classes,
      students,
      userMap: new Map(users.map((u) => [Number(u.id), u])),
      exMap: new Map(exercises.map((e) => [Number(e.id), e])),
      lessons,
      exercises,
      submissions,
      progressByUser,
      subsByUser,
      riskByUser: new Map()
    };

    for (const s of students) {
      const uid = Number(s.id);
      state.riskByUser.set(
        uid,
        evaluateStudentRisk(s, progressByUser.get(uid) || [], subsByUser.get(uid) || [])
      );
    }

    populateClassFilter();
    renderClassOps();
    renderPendingAndRisk(classFilterEl.value);
  } catch (err) {
    renderError(classOpsRoot, { message: err.message, onRetry: init });
    renderError(pendingQueueRoot, { message: err.message, onRetry: init });
    renderError(atRiskRoot, { message: err.message, onRetry: init });
  }
}

classFilterEl.addEventListener('change', () => {
  renderPendingAndRisk(classFilterEl.value);
});

init();
