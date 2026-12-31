// Phân tích năng lực học thuật theo từng lớp: KPI bài tập/bài giảng/game, hành vi Mô phỏng & Bayes, biểu đồ 14 bài, top 10 câu sai và xuất CSV
import { api } from '../api.js';
import { renderBarChartSvg } from '../modules/charts.js';
import { renderLoading, renderEmpty, renderError, escapeHtml, toast } from '../ui.js';

const classFilterEl = document.getElementById('ca-class-filter');
const scopeSummaryEl = document.getElementById('ca-scope-summary');
const exportBtn = document.getElementById('btn-export-csv');
const kpiRoot = document.getElementById('ca-kpi-root');
const behaviorRoot = document.getElementById('ca-behavior-root');
const chartRoot = document.getElementById('ca-chart-root');
const wrongRoot = document.getElementById('ca-wrong-root');

let rawData = {
  classes: [],
  students: [],
  lessons: [],
  activeExercises: [],
  submissions: [],
  progress: [],
  runs: [],
  qMap: new Map()
};

let lastMetrics = null;

function populateClassFilter() {
  classFilterEl.innerHTML = [
    '<option value="all">Tất cả các lớp</option>',
    ...rawData.classes.map((cls) => `<option value="${escapeHtml(cls)}">Lớp ${escapeHtml(cls)}</option>`)
  ].join('');

  const clsParam = new URLSearchParams(window.location.search).get('class');
  if (clsParam && rawData.classes.includes(clsParam)) {
    classFilterEl.value = clsParam;
  }
}

function buildBehaviorNote(runCount, avgSim, avgBayes) {
  if (runCount === 0) {
    return 'Chưa có lượt chơi Mini Game nào cho phạm vi lớp đang chọn để đánh giá hành vi dùng trợ giúp.';
  }
  if (avgSim < 0.5 && avgBayes < 0.5) {
    return 'Cảnh báo: Lớp ít sử dụng cả Mô phỏng Monte Carlo lẫn Gợi ý Bayes (< 0,5 lần/lượt). Sinh viên có thể đang đoán đáp án thay vì kiểm chứng trực quan.';
  }
  if (avgSim - avgBayes >= 0.4) {
    return 'Nhận định: Lớp tận dụng tốt thực nghiệm Mô phỏng (Luật số lớn) nhưng còn ít dùng Gợi ý Bayes. Nên củng cố thêm tư duy xác suất có điều kiện (Bài 2.4).';
  }
  if (avgBayes - avgSim >= 0.4) {
    return 'Nhận định: Lớp vận dụng tốt suy luận loại trừ Bayes nhưng ít thử Mô phỏng Monte Carlo. Khuyến khích SV kiểm nghiệm tần suất thực nghiệm với N lớn.';
  }
  return 'Nhận định: Lớp phối hợp cân bằng giữa thực nghiệm Mô phỏng Monte Carlo và suy luận có điều kiện Bayes trong quá trình làm bài.';
}

function computeMetrics(selectedClass) {
  const isAll = selectedClass === 'all';
  const filteredStudents = isAll
    ? rawData.students
    : rawData.students.filter((s) => (s.className || 'Chưa phân lớp') === selectedClass);
  const studentIds = new Set(filteredStudents.map((s) => Number(s.id)));

  const filteredSubs = rawData.submissions.filter((s) => studentIds.has(Number(s.userId)));
  const filteredProgress = rawData.progress.filter((p) => studentIds.has(Number(p.userId)));
  const filteredRuns = rawData.runs.filter((r) => {
    if (isAll) return true;
    return (r.className || 'Chưa phân lớp') === selectedClass;
  });

  // 1. Chỉ số bài tập kiểm định
  const scoredSubs = filteredSubs.filter(
    (s) => s.score !== null && s.score !== undefined && Number.isFinite(Number(s.score))
  );
  const avgExerciseScore = scoredSubs.length
    ? scoredSubs.reduce((sum, s) => sum + Number(s.score), 0) / scoredSubs.length
    : null;
  const pendingCount = filteredSubs.filter((s) => s.status === 'pending').length;

  const submittedPairs = new Set(filteredSubs.map((s) => `${s.userId}:${s.exerciseId}`));
  const totalPossibleEx = filteredStudents.length * rawData.activeExercises.length;
  const exerciseCompletionPct = totalPossibleEx > 0
    ? (submittedPairs.size / totalPossibleEx) * 100
    : 0;

  // 2. Tỷ lệ đọc hoàn thành bài giảng
  const lessonTotal = rawData.lessons.length || 14;
  const completedLessons = filteredProgress.filter((p) => p.status === 'completed');
  const completedPairs = new Set(completedLessons.map((p) => `${p.userId}:${p.lessonId}`));
  const totalPossibleLessons = filteredStudents.length * lessonTotal;
  const lessonReadPct = totalPossibleLessons > 0
    ? (completedPairs.size / totalPossibleLessons) * 100
    : 0;

  // 3. Mini Game & hành vi trợ giúp
  const avgGameScore = filteredRuns.length
    ? Math.round(filteredRuns.reduce((sum, r) => sum + (Number(r.score) || 0), 0) / filteredRuns.length)
    : null;

  let simTotal = 0;
  let bayesTotal = 0;
  let simRunCount = 0;
  let bayesRunCount = 0;
  const wrongCounts = new Map();

  for (const r of filteredRuns) {
    const simUsed = Number(r.helpersUsed?.simulation || 0);
    const bayesUsed = Number(r.helpersUsed?.bayes || 0);
    simTotal += simUsed;
    bayesTotal += bayesUsed;
    if (simUsed > 0) simRunCount++;
    if (bayesUsed > 0) bayesRunCount++;

    for (const qid of r.wrongQuestionIds || []) {
      wrongCounts.set(qid, (wrongCounts.get(qid) || 0) + 1);
    }
  }

  const avgSim = filteredRuns.length ? simTotal / filteredRuns.length : 0;
  const avgBayes = filteredRuns.length ? bayesTotal / filteredRuns.length : 0;
  const pctSimRuns = filteredRuns.length ? Math.round((simRunCount / filteredRuns.length) * 100) : 0;
  const pctBayesRuns = filteredRuns.length ? Math.round((bayesRunCount / filteredRuns.length) * 100) : 0;

  // 4. Số SV hoàn thành theo từng bài (1..14)
  const doneByLesson = Array.from({ length: lessonTotal }, (_, idx) => {
    const lid = idx + 1;
    const doneUsers = new Set(
      completedLessons.filter((p) => Number(p.lessonId) === lid).map((p) => Number(p.userId))
    );
    return doneUsers.size;
  });

  // 5. Top 10 câu sai nhiều nhất
  const topWrong = Array.from(wrongCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([qid, count]) => ({ qid, count, q: rawData.qMap.get(qid) }));

  return {
    selectedClass,
    scopeLabel: isAll ? 'Tất cả các lớp' : `Lớp ${selectedClass}`,
    studentCount: filteredStudents.length,
    scoredSubCount: scoredSubs.length,
    avgExerciseScore,
    pendingCount,
    submittedPairCount: submittedPairs.size,
    totalPossibleEx,
    exerciseCompletionPct,
    completedLessonPairs: completedPairs.size,
    totalPossibleLessons,
    lessonReadPct,
    runCount: filteredRuns.length,
    avgGameScore,
    simTotal,
    bayesTotal,
    avgSim,
    avgBayes,
    pctSimRuns,
    pctBayesRuns,
    behaviorNote: buildBehaviorNote(filteredRuns.length, avgSim, avgBayes),
    doneByLesson,
    topWrong
  };
}

function renderAll() {
  const m = computeMetrics(classFilterEl.value || 'all');
  lastMetrics = m;

  const gradingUrl = m.selectedClass === 'all'
    ? 'grading.html?status=pending'
    : `grading.html?class=${encodeURIComponent(m.selectedClass)}&status=pending`;

  scopeSummaryEl.textContent = `${m.scopeLabel} · ${m.studentCount} SV hoạt động · ${m.runCount} lượt Mini Game`;

  // 1. 6 KPI học thuật
  kpiRoot.innerHTML = `
    <article class="card kpi-card">
      <span class="kpi-label">Tổng số sinh viên</span>
      <span class="kpi-value">${m.studentCount}</span>
      <span class="kpi-sub">${escapeHtml(m.scopeLabel)}</span>
    </article>
    <article class="card kpi-card">
      <span class="kpi-label">Điểm TB bài tập</span>
      <span class="kpi-value">${m.avgExerciseScore !== null ? `${m.avgExerciseScore.toFixed(2)}/10` : '—'}</span>
      <span class="kpi-sub">${m.scoredSubCount > 0 ? `Tính trên ${m.scoredSubCount} bài đã chấm GV` : 'Chưa có bài chấm GV'}</span>
    </article>
    <article class="card kpi-card">
      <span class="kpi-label">Số bài cần chấm</span>
      <span class="kpi-value">${m.pendingCount}</span>
      <span class="kpi-sub"><a href="${gradingUrl}">${m.pendingCount > 0 ? 'Chấm ngay →' : 'Mở trang chấm bài →'}</a></span>
    </article>
    <article class="card kpi-card">
      <span class="kpi-label">Tỷ lệ hoàn thành bài tập</span>
      <span class="kpi-value">${m.exerciseCompletionPct.toFixed(1)}%</span>
      <span class="kpi-sub">${m.submittedPairCount}/${m.totalPossibleEx} lượt (SV × bài)</span>
    </article>
    <article class="card kpi-card">
      <span class="kpi-label">Tỷ lệ đọc bài giảng</span>
      <span class="kpi-value">${m.lessonReadPct.toFixed(1)}%</span>
      <span class="kpi-sub">${m.completedLessonPairs}/${m.totalPossibleLessons} lượt (SV × bài)</span>
    </article>
    <article class="card kpi-card">
      <span class="kpi-label">Điểm TB Mini Game</span>
      <span class="kpi-value">${m.avgGameScore !== null ? m.avgGameScore : '—'}</span>
      <span class="kpi-sub">Tính trên ${m.runCount} lượt chơi</span>
    </article>
  `;

  // 2. Hành vi trợ giúp Mô phỏng & Bayes + nhận xét tự động
  behaviorRoot.innerHTML = `
    <div class="behavior-grid">
      <article class="behavior-card">
        <div class="behavior-card-head">
          <span class="behavior-card-title">TB lượt Mô phỏng / run</span>
          <span class="badge badge-primary mono">${m.pctSimRuns}% lượt có dùng</span>
        </div>
        <span class="behavior-card-value">${m.avgSim.toFixed(2)}</span>
        <span class="behavior-card-meta">Tổng ${m.simTotal} lần chạy mô phỏng Monte Carlo</span>
      </article>
      <article class="behavior-card is-bayes">
        <div class="behavior-card-head">
          <span class="behavior-card-title">TB lượt Gợi ý Bayes / run</span>
          <span class="badge badge-info mono">${m.pctBayesRuns}% lượt có dùng</span>
        </div>
        <span class="behavior-card-value">${m.avgBayes.toFixed(2)}</span>
        <span class="behavior-card-meta">Tổng ${m.bayesTotal} lần mở manh mối cập nhật Bayes</span>
      </article>
    </div>
    <p class="behavior-note" role="note">${escapeHtml(m.behaviorNote)}</p>
  `;

  // 3. Biểu đồ cột SVG hoàn thành 14 bài
  chartRoot.innerHTML = renderBarChartSvg({
    labels: Array.from({ length: m.doneByLesson.length }, (_, i) => `B${i + 1}`),
    counts: m.doneByLesson,
    height: 195,
    color: 'var(--accent-primary)'
  });

  // 4. Top 10 câu hỏi sai nhiều nhất
  if (m.topWrong.length === 0) {
    renderEmpty(wrongRoot, {
      title: 'Chưa có dữ liệu câu sai',
      message: `${m.scopeLabel} chưa ghi nhận câu trả lời sai nào trong Mini Game.`
    });
    return;
  }

  wrongRoot.innerHTML = `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Mã câu</th>
            <th>Bài / Mục</th>
            <th>Đề bài</th>
            <th>Số lần sai</th>
          </tr>
        </thead>
        <tbody>
          ${m.topWrong.map((item) => `
            <tr>
              <td class="mono text-xs">${escapeHtml(item.qid)}</td>
              <td>${item.q ? `Bài ${item.q.lessonId} (${escapeHtml(item.q.sectionKey)})` : '—'}</td>
              <td class="text-xs">${escapeHtml(item.q?.stem?.slice(0, 110) || item.qid)}</td>
              <td class="mono"><span class="badge badge-danger">${item.count} lần</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function csvCell(val) {
  const s = String(val ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

function exportCsv() {
  if (!lastMetrics) {
    toast('Chưa có dữ liệu để xuất báo cáo.', 'warning');
    return;
  }
  const m = lastMetrics;
  const rows = [
    ['Báo cáo năng lực lớp học — StatLens Learn'],
    ['Phạm vi', m.scopeLabel],
    ['Chỉ số', 'Giá trị', 'Ghi chú'],
    ['Tổng số sinh viên', m.studentCount, 'Tài khoản đang hoạt động'],
    ['Điểm TB bài tập', m.avgExerciseScore !== null ? m.avgExerciseScore.toFixed(2) : 'Chưa có điểm', `${m.scoredSubCount} bài đã chấm GV`],
    ['Số bài cần chấm (pending)', m.pendingCount, ''],
    ['Tỷ lệ hoàn thành bài tập (%)', `${m.exerciseCompletionPct.toFixed(1)}%`, `${m.submittedPairCount}/${m.totalPossibleEx}`],
    ['Tỷ lệ đọc bài giảng (%)', `${m.lessonReadPct.toFixed(1)}%`, `${m.completedLessonPairs}/${m.totalPossibleLessons}`],
    ['Điểm TB Mini Game', m.avgGameScore !== null ? m.avgGameScore : 'Chưa có lượt chơi', `${m.runCount} lượt chơi`],
    ['TB lượt Mô phỏng / run', m.avgSim.toFixed(2), `Tổng ${m.simTotal} lần (${m.pctSimRuns}% lượt có dùng)`],
    ['TB lượt Gợi ý Bayes / run', m.avgBayes.toFixed(2), `Tổng ${m.bayesTotal} lần (${m.pctBayesRuns}% lượt có dùng)`],
    ['Nhận định hành vi', m.behaviorNote, ''],
    [],
    ['Top 10 câu hỏi sai nhiều nhất'],
    ['Mã câu', 'Bài', 'Mục', 'Đề bài', 'Số lần sai'],
    ...m.topWrong.map((item) => [
      item.qid,
      item.q ? `Bài ${item.q.lessonId}` : '',
      item.q?.sectionKey || '',
      item.q?.stem || item.qid,
      item.count
    ])
  ];

  const csvContent = '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const slug = m.selectedClass === 'all' ? 'tat-ca-lop' : m.selectedClass.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  const a = document.createElement('a');
  a.href = url;
  a.download = `bao-cao-nang-luc-${slug}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast(`Đã xuất báo cáo CSV cho ${m.scopeLabel}!`, 'success');
}

async function init() {
  renderLoading(kpiRoot, 3);
  renderLoading(behaviorRoot, 2);
  renderLoading(chartRoot, 3);
  renderLoading(wrongRoot, 4);

  try {
    const [users, lessons, exercises, submissions, progress, runs, questions] = await Promise.all([
      api.list('users'),
      api.list('lessons'),
      api.list('exercises'),
      api.list('submissions'),
      api.list('progress'),
      api.list('gameRuns'),
      api.list('quizQuestions')
    ]);

    const students = users.filter((u) => u.role === 'student' && u.status === 'active');
    const classes = [...new Set(students.map((s) => s.className || 'Chưa phân lớp'))].sort((a, b) =>
      a.localeCompare(b, 'vi')
    );

    rawData = {
      classes,
      students,
      lessons,
      activeExercises: exercises.filter((e) => e.status !== 'disabled'),
      submissions,
      progress,
      runs,
      qMap: new Map(questions.map((q) => [q.id, q]))
    };

    populateClassFilter();
    renderAll();
  } catch (err) {
    renderError(kpiRoot, { message: err.message, onRetry: init });
    renderError(behaviorRoot, { message: err.message, onRetry: init });
    renderError(chartRoot, { message: err.message, onRetry: init });
    renderError(wrongRoot, { message: err.message, onRetry: init });
  }
}

classFilterEl.addEventListener('change', renderAll);
exportBtn.addEventListener('click', exportCsv);
init();
