// Module trực quan hóa SVG tương tác + thử nhanh công thức cho đủ 14 bài giảng StatLens Learn
// Thuần ES Module + SVG, dùng biến màu từ css/tokens.css (tự đổi theo Light/Dark mode)

import {
  normalPdf,
  normalCdf,
  normalInv,
  binomialPmf,
  poissonPmf,
  studentPdf,
  tCdf,
  tInv
} from './distribution.js';
import { escapeHtml } from '../ui.js';

const VISUAL_META = {
  1: {
    title: 'Biểu đồ Venn & Công thức cộng xác suất',
    subtitle: 'Chọn phép toán biến cố và kéo các xác suất để quan sát vùng biến cố cùng công thức cộng.',
    targetSectionIndex: 0
  },
  2: {
    title: 'Sơ đồ cây xác suất & Công thức Bayes',
    subtitle: 'Điều chỉnh xác suất tiên nghiệm P(A) và độ nhạy/báo giả để thấy xác suất hậu nghiệm P(A|B).',
    targetSectionIndex: 1
  },
  3: {
    title: 'Hàm khối xác suất (PMF) & Hàm phân phối (CDF)',
    subtitle: 'Chỉnh trọng số của biến ngẫu nhiên rời rạc X ∈ {1, 2, 3, 4} và ngưỡng x₀ để xem F(x₀) = P(X ≤ x₀).',
    targetSectionIndex: 0
  },
  4: {
    title: 'Bảng phân phối đồng thời 2×2 & Kiểm tra độc lập',
    subtitle: 'Thay đổi xác suất từng ô (X, Y) để quan sát phân phối biên và kiểm chứng tính độc lập.',
    targetSectionIndex: 0
  },
  5: {
    title: 'Bập bênh trọng tâm E(X) & Độ lệch chuẩn σ',
    subtitle: 'Quan sát kỳ vọng như điểm cân bằng vật lý và phương sai như mức độ phân tán quanh E(X).',
    targetSectionIndex: 0
  },
  6: {
    title: 'Biểu đồ phân tán & Hệ số tương quan r',
    subtitle: 'Kéo thanh hệ số tương quan r từ -0.98 đến +0.98 để xem hình dạng đám mây điểm thay đổi.',
    targetSectionIndex: 1
  },
  7: {
    title: 'Khám phá nhanh 3 phân phối thường gặp',
    subtitle: 'Chuyển giữa Nhị thức B(n, p), Poisson P(λ) và Chuẩn N(μ, σ²) để tính ngay P(a ≤ X ≤ b).',
    targetSectionIndex: 0
  },
  8: {
    title: 'Phân phối của trung bình mẫu X̄ theo cỡ mẫu n',
    subtitle: 'So sánh phân phối gốc N(μ, σ²) với phân phối mẫu N(μ, σ²/n) khi tăng n.',
    targetSectionIndex: 0
  },
  9: {
    title: 'Khoảng tin cậy cho trung bình μ',
    subtitle: 'Thay đổi độ tin cậy 1−α và cỡ mẫu n để quan sát biên sai số ε và độ phủ của 15 mẫu.',
    targetSectionIndex: 0
  },
  10: {
    title: 'Khoảng tin cậy cho tỷ lệ & Cỡ mẫu tối thiểu',
    subtitle: 'Điều chỉnh tỷ lệ mẫu f, cỡ mẫu n và độ tin cậy để xem sai số ε và đường cong phương sai f(1−f).',
    targetSectionIndex: 0
  },
  11: {
    title: 'Miền bác bỏ Wα & p-value (Kiểm định trung bình)',
    subtitle: 'Chọn loại kiểm định, mức ý nghĩa α và kéo giá trị quan sát z_qs / t_qs để kiểm tra kết luận.',
    targetSectionIndex: 0
  },
  12: {
    title: 'Kiểm định giả thuyết về tỷ lệ p = p₀',
    subtitle: 'Nhập tỷ lệ giả thuyết p₀, tỷ lệ mẫu f và cỡ mẫu n để tự tính z_qs và định vị trên miền bác bỏ.',
    targetSectionIndex: 0
  },
  13: {
    title: 'Hồi quy tuyến tính OLS & Phần dư eᵢ',
    subtitle: 'Quan sát đường hồi quy ŷ = a + bx, các đoạn sai số dọc eᵢ và chỉ số xác định R².',
    targetSectionIndex: 0
  },
  14: {
    title: 'Dải tin cậy & Dự báo trên đường hồi quy',
    subtitle: 'Kéo điểm dự báo x₀ ra xa x̄ để thấy khoảng tin cậy và khoảng dự báo loe rộng theo dạng đồng hồ cát.',
    targetSectionIndex: 0
  }
};

export function getVisualMeta(lessonId) {
  const id = Number(lessonId);
  return VISUAL_META[id] || null;
}

function fmt(num, digits = 3) {
  if (!Number.isFinite(num)) return '—';
  return num.toFixed(digits);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function gaussianPair(rng) {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  const mag = Math.sqrt(-2 * Math.log(u1));
  return [mag * Math.cos(2 * Math.PI * u2), mag * Math.sin(2 * Math.PI * u2)];
}

function makeShell(containerEl, meta) {
  containerEl.innerHTML = `
    <section class="lesson-visual-card" aria-label="${escapeHtml(meta.title)}">
      <div class="visual-card-header">
        <div>
          <span class="badge badge-primary">🔬 Trực quan tương tác + Thử công thức</span>
          <h3 class="visual-card-title">${escapeHtml(meta.title)}</h3>
          <p class="visual-card-subtitle">${escapeHtml(meta.subtitle)}</p>
        </div>
      </div>
      <div class="visual-stage"></div>
      <div class="visual-controls"></div>
      <div class="visual-readout"></div>
    </section>
  `;
  return {
    stage: containerEl.querySelector('.visual-stage'),
    controls: containerEl.querySelector('.visual-controls'),
    readout: containerEl.querySelector('.visual-readout')
  };
}

function controlSlider({ id, label, min, max, step, value, display }) {
  return `
    <label class="visual-control-item" for="${id}">
      <span class="visual-control-label">
        <span>${escapeHtml(label)}</span>
        <strong class="mono" data-val-for="${id}">${escapeHtml(display)}</strong>
      </span>
      <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" class="visual-range">
    </label>
  `;
}

// ============================================================
// Bài 1: Biểu đồ Venn & Công thức cộng xác suất
// ============================================================
function mountLesson1(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  let op = 'union';
  let pA = 0.45;
  let pB = 0.40;
  let pAB = 0.15;

  controls.innerHTML = `
    <div class="visual-btn-group" role="group" aria-label="Chọn phép toán biến cố">
      <button type="button" class="visual-chip active" data-op="union">A ∪ B</button>
      <button type="button" class="visual-chip" data-op="inter">A ∩ B</button>
      <button type="button" class="visual-chip" data-op="diff">A \ B</button>
      <button type="button" class="visual-chip" data-op="comp">Ā</button>
    </div>
    <div class="visual-sliders-grid">
      ${controlSlider({ id: 'v1-pa', label: 'P(A)', min: 0.1, max: 0.85, step: 0.05, value: pA, display: fmt(pA, 2) })}
      ${controlSlider({ id: 'v1-pb', label: 'P(B)', min: 0.1, max: 0.85, step: 0.05, value: pB, display: fmt(pB, 2) })}
      ${controlSlider({ id: 'v1-pab', label: 'P(A ∩ B)', min: 0, max: 0.8, step: 0.01, value: pAB, display: fmt(pAB, 2) })}
    </div>
  `;

  const sPA = controls.querySelector('#v1-pa');
  const sPB = controls.querySelector('#v1-pb');
  const sPAB = controls.querySelector('#v1-pab');

  function update() {
    pA = Number(sPA.value);
    pB = Number(sPB.value);
    const minAB = Math.max(0, Number((pA + pB - 1).toFixed(2)));
    const maxAB = Number(Math.min(pA, pB).toFixed(2));
    sPAB.min = String(minAB);
    sPAB.max = String(maxAB);
    pAB = clamp(Number(sPAB.value), minAB, maxAB);
    sPAB.value = String(pAB);

    controls.querySelector('[data-val-for="v1-pa"]').textContent = fmt(pA, 2);
    controls.querySelector('[data-val-for="v1-pb"]').textContent = fmt(pB, 2);
    controls.querySelector('[data-val-for="v1-pab"]').textContent = fmt(pAB, 2);

    const pUnion = clamp(pA + pB - pAB, 0, 1);
    const pDiff = clamp(pA - pAB, 0, 1);
    const pComp = clamp(1 - pA, 0, 1);

    // Khoảng cách tâm 2 vòng tròn phản ánh mức độ giao nhau
    const ratio = Math.min(pA, pB) > 0 ? pAB / Math.min(pA, pB) : 0;
    const dist = 128 - ratio * 84;
    const cxA = 280 - dist / 2;
    const cxB = 280 + dist / 2;
    const rA = 56 + pA * 32;
    const rB = 56 + pB * 32;

    const uid = 'v1clip';
    const isUnion = op === 'union';
    const isInter = op === 'inter';
    const isDiff = op === 'diff';
    const isComp = op === 'comp';

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 560 220" role="img" aria-label="Biểu đồ Venn tương tác">
        <defs>
          <clipPath id="${uid}-a"><circle cx="${cxA.toFixed(1)}" cy="112" r="${rA.toFixed(1)}"></circle></clipPath>
          <mask id="${uid}-diff">
            <rect x="0" y="0" width="560" height="220" fill="white"></rect>
            <circle cx="${cxB.toFixed(1)}" cy="112" r="${rB.toFixed(1)}" fill="black"></circle>
          </mask>
          <mask id="${uid}-comp">
            <rect x="0" y="0" width="560" height="220" fill="white"></rect>
            <circle cx="${cxA.toFixed(1)}" cy="112" r="${rA.toFixed(1)}" fill="black"></circle>
          </mask>
        </defs>
        <rect x="28" y="16" width="504" height="190" rx="12" fill="${isComp ? 'var(--accent-primary-soft)' : 'var(--bg-surface-alt)'}" mask="${isComp ? `url(#${uid}-comp)` : ''}" stroke="var(--border-strong)" stroke-width="1.5"></rect>
        <rect x="28" y="16" width="504" height="190" rx="12" fill="none" stroke="var(--border-strong)" stroke-width="1.5"></rect>
        <text x="44" y="38" font-size="13" font-weight="700" fill="var(--text-secondary)">Ω (Không gian mẫu = 1)</text>
        <circle cx="${cxA.toFixed(1)}" cy="112" r="${rA.toFixed(1)}" fill="${isUnion ? 'var(--accent-primary-soft)' : 'var(--bg-surface)'}" opacity="0.9"></circle>
        <circle cx="${cxB.toFixed(1)}" cy="112" r="${rB.toFixed(1)}" fill="${isUnion ? 'var(--accent-primary-soft)' : 'var(--bg-surface)'}" opacity="0.9"></circle>
        ${isInter ? `<circle cx="${cxB.toFixed(1)}" cy="112" r="${rB.toFixed(1)}" clip-path="url(#${uid}-a)" fill="var(--accent-game)" opacity="0.55"></circle>` : ''}
        ${isDiff ? `<circle cx="${cxA.toFixed(1)}" cy="112" r="${rA.toFixed(1)}" mask="url(#${uid}-diff)" fill="var(--accent-game)" opacity="0.55"></circle>` : ''}
        ${isUnion ? `<circle cx="${cxB.toFixed(1)}" cy="112" r="${rB.toFixed(1)}" clip-path="url(#${uid}-a)" fill="var(--accent-primary)" opacity="0.32"></circle>` : ''}
        <circle cx="${cxA.toFixed(1)}" cy="112" r="${rA.toFixed(1)}" fill="none" stroke="var(--accent-primary)" stroke-width="2.5"></circle>
        <circle cx="${cxB.toFixed(1)}" cy="112" r="${rB.toFixed(1)}" fill="none" stroke="var(--color-info)" stroke-width="2.5"></circle>
        <text x="${(cxA - rA * 0.42).toFixed(1)}" y="110" text-anchor="middle" font-size="15" font-weight="700" fill="var(--text-primary)">A</text>
        <text x="${(cxA - rA * 0.42).toFixed(1)}" y="128" text-anchor="middle" font-size="12" font-family="var(--font-mono)" fill="var(--text-secondary)">${fmt(pA, 2)}</text>
        <text x="${(cxB + rB * 0.42).toFixed(1)}" y="110" text-anchor="middle" font-size="15" font-weight="700" fill="var(--text-primary)">B</text>
        <text x="${(cxB + rB * 0.42).toFixed(1)}" y="128" text-anchor="middle" font-size="12" font-family="var(--font-mono)" fill="var(--text-secondary)">${fmt(pB, 2)}</text>
        ${pAB > 0 ? `<text x="${((cxA + cxB) / 2).toFixed(1)}" y="116" text-anchor="middle" font-size="12" font-weight="600" font-family="var(--font-mono)" fill="var(--text-primary)">${fmt(pAB, 2)}</text>` : ''}
      </svg>
    `;

    let formulaText = '';
    if (isUnion) formulaText = `P(A ∪ B) = P(A) + P(B) − P(A ∩ B) = ${fmt(pA, 2)} + ${fmt(pB, 2)} − ${fmt(pAB, 2)} = <strong>${fmt(pUnion, 2)}</strong>`;
    if (isInter) formulaText = `P(A ∩ B) = <strong>${fmt(pAB, 2)}</strong> ${pAB === 0 ? '(A, B xung khắc)' : ''}`;
    if (isDiff) formulaText = `P(A \\ B) = P(A) − P(A ∩ B) = ${fmt(pA, 2)} − ${fmt(pAB, 2)} = <strong>${fmt(pDiff, 2)}</strong>`;
    if (isComp) formulaText = `P(Ā) = 1 − P(A) = 1 − ${fmt(pA, 2)} = <strong>${fmt(pComp, 2)}</strong>`;

    readout.innerHTML = `<div class="visual-formula mono">${formulaText}</div>`;
  }

  controls.querySelectorAll('[data-op]').forEach((btn) => {
    btn.addEventListener('click', () => {
      op = btn.dataset.op;
      controls.querySelectorAll('[data-op]').forEach((b) => b.classList.toggle('active', b === btn));
      update();
    });
  });
  [sPA, sPB, sPAB].forEach((el) => el.addEventListener('input', update));
  update();
}

// ============================================================
// Bài 2: Sơ đồ cây xác suất & Công thức Bayes
// ============================================================
function mountLesson2(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  controls.innerHTML = `
    <div class="visual-sliders-grid">
      ${controlSlider({ id: 'v2-pa', label: 'Tiên nghiệm P(A)', min: 0.01, max: 0.99, step: 0.01, value: 0.10, display: '0.10' })}
      ${controlSlider({ id: 'v2-pba', label: 'Độ nhạy P(B|A)', min: 0.05, max: 0.99, step: 0.01, value: 0.90, display: '0.90' })}
      ${controlSlider({ id: 'v2-pbna', label: 'Báo giả P(B|Ā)', min: 0.01, max: 0.80, step: 0.01, value: 0.10, display: '0.10' })}
    </div>
  `;
  const sPA = controls.querySelector('#v2-pa');
  const sPBA = controls.querySelector('#v2-pba');
  const sPBnA = controls.querySelector('#v2-pbna');

  function update() {
    const pA = Number(sPA.value);
    const pnA = 1 - pA;
    const pBA = Number(sPBA.value);
    const pnBA = 1 - pBA;
    const pBnA = Number(sPBnA.value);
    const pnBnA = 1 - pBnA;

    controls.querySelector('[data-val-for="v2-pa"]').textContent = fmt(pA, 2);
    controls.querySelector('[data-val-for="v2-pba"]').textContent = fmt(pBA, 2);
    controls.querySelector('[data-val-for="v2-pbna"]').textContent = fmt(pBnA, 2);

    const pAB = pA * pBA;
    const pAnB = pA * pnBA;
    const pnAB = pnA * pBnA;
    const pnAnB = pnA * pnBnA;
    const pB = pAB + pnAB;
    const post = pB > 0 ? pAB / pB : 0;

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 600 225" role="img" aria-label="Sơ đồ cây xác suất Bayes">
        <line x1="60" y1="112" x2="225" y2="58" stroke="var(--accent-primary)" stroke-width="${(1.5 + pA * 4).toFixed(1)}"></line>
        <line x1="60" y1="112" x2="225" y2="168" stroke="var(--text-muted)" stroke-width="${(1.5 + pnA * 4).toFixed(1)}"></line>

        <line x1="255" y1="58" x2="430" y2="30" stroke="var(--accent-game)" stroke-width="${(1.5 + pBA * 4).toFixed(1)}"></line>
        <line x1="255" y1="58" x2="430" y2="86" stroke="var(--border-strong)" stroke-width="1.5"></line>
        <line x1="255" y1="168" x2="430" y2="140" stroke="var(--color-danger)" stroke-width="${(1.5 + pBnA * 4).toFixed(1)}"></line>
        <line x1="255" y1="168" x2="430" y2="196" stroke="var(--border-strong)" stroke-width="1.5"></line>

        <circle cx="60" cy="112" r="10" fill="var(--text-primary)"></circle>
        <circle cx="240" cy="58" r="16" fill="var(--accent-primary)"></circle>
        <text x="240" y="63" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">A</text>
        <circle cx="240" cy="168" r="16" fill="var(--text-muted)"></circle>
        <text x="240" y="173" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">Ā</text>

        <text x="128" y="74" font-size="12" font-family="var(--font-mono)" fill="var(--accent-primary)">${fmt(pA, 2)}</text>
        <text x="128" y="158" font-size="12" font-family="var(--font-mono)" fill="var(--text-secondary)">${fmt(pnA, 2)}</text>
        <text x="330" y="34" font-size="11" font-family="var(--font-mono)" fill="var(--accent-game)">B|A: ${fmt(pBA, 2)}</text>
        <text x="330" y="88" font-size="11" font-family="var(--font-mono)" fill="var(--text-muted)">B̄|A: ${fmt(pnBA, 2)}</text>
        <text x="330" y="144" font-size="11" font-family="var(--font-mono)" fill="var(--color-danger)">B|Ā: ${fmt(pBnA, 2)}</text>
        <text x="330" y="198" font-size="11" font-family="var(--font-mono)" fill="var(--text-muted)">B̄|Ā: ${fmt(pnBnA, 2)}</text>

        <rect x="436" y="14" width="144" height="32" rx="6" fill="var(--accent-game-soft)" stroke="var(--accent-game)"></rect>
        <text x="508" y="35" text-anchor="middle" font-size="11.5" font-family="var(--font-mono)" fill="var(--text-primary)">P(A∩B) = ${fmt(pAB, 4)}</text>
        <rect x="436" y="70" width="144" height="32" rx="6" fill="var(--bg-surface-alt)" stroke="var(--border-color)"></rect>
        <text x="508" y="91" text-anchor="middle" font-size="11.5" font-family="var(--font-mono)" fill="var(--text-secondary)">P(A∩B̄) = ${fmt(pAnB, 4)}</text>
        <rect x="436" y="124" width="144" height="32" rx="6" fill="var(--color-danger-soft)" stroke="var(--color-danger)"></rect>
        <text x="508" y="145" text-anchor="middle" font-size="11.5" font-family="var(--font-mono)" fill="var(--text-primary)">P(Ā∩B) = ${fmt(pnAB, 4)}</text>
        <rect x="436" y="180" width="144" height="32" rx="6" fill="var(--bg-surface-alt)" stroke="var(--border-color)"></rect>
        <text x="508" y="201" text-anchor="middle" font-size="11.5" font-family="var(--font-mono)" fill="var(--text-secondary)">P(Ā∩B̄) = ${fmt(pnAnB, 4)}</text>
      </svg>
    `;

    readout.innerHTML = `
      <div class="visual-formula mono">
        P(B) = ${fmt(pAB, 4)} + ${fmt(pnAB, 4)} = <strong>${fmt(pB, 4)}</strong>
        &nbsp;|&nbsp;
        P(A|B) = ${fmt(pAB, 4)} / ${fmt(pB, 4)} = <strong class="visual-accent">${fmt(post * 100, 1)}%</strong>
      </div>
    `;
  }

  [sPA, sPBA, sPBnA].forEach((el) => el.addEventListener('input', update));
  update();
}

// ============================================================
// Bài 3: PMF rời rạc & CDF bậc thang
// ============================================================
function mountLesson3(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  controls.innerHTML = `
    <div class="visual-sliders-grid visual-sliders-4">
      ${controlSlider({ id: 'v3-w1', label: 'Trọng số x=1', min: 1, max: 10, step: 1, value: 2, display: '2' })}
      ${controlSlider({ id: 'v3-w2', label: 'Trọng số x=2', min: 1, max: 10, step: 1, value: 4, display: '4' })}
      ${controlSlider({ id: 'v3-w3', label: 'Trọng số x=3', min: 1, max: 10, step: 1, value: 3, display: '3' })}
      ${controlSlider({ id: 'v3-w4', label: 'Trọng số x=4', min: 1, max: 10, step: 1, value: 1, display: '1' })}
    </div>
    <div class="visual-sliders-grid mt-2">
      ${controlSlider({ id: 'v3-x0', label: 'Ngưỡng x₀ (tính F(x₀))', min: 0.5, max: 4.5, step: 0.5, value: 2.5, display: '2.5' })}
    </div>
  `;
  const ws = [1, 2, 3, 4].map((i) => controls.querySelector(`#v3-w${i}`));
  const sx0 = controls.querySelector('#v3-x0');

  function update() {
    const raw = ws.map((el, idx) => {
      controls.querySelector(`[data-val-for="v3-w${idx + 1}"]`).textContent = el.value;
      return Number(el.value);
    });
    const sum = raw.reduce((a, b) => a + b, 0) || 1;
    const probs = raw.map((v) => v / sum);
    const x0 = Number(sx0.value);
    controls.querySelector('[data-val-for="v3-x0"]').textContent = fmt(x0, 1);

    const cum = [];
    let acc = 0;
    for (const p of probs) { acc += p; cum.push(acc); }
    const fx0 = probs.reduce((s, p, i) => s + (i + 1 <= x0 ? p : 0), 0);

    // PMF trái (x: 30..250), CDF phải (x: 310..560)
    const maxP = Math.max(0.4, ...probs);
    const bars = probs.map((p, i) => {
      const active = i + 1 <= x0;
      const x = 48 + i * 50;
      const h = (p / maxP) * 130;
      const y = 175 - h;
      return `
        <rect x="${x}" y="${y.toFixed(1)}" width="34" height="${h.toFixed(1)}" rx="4" fill="${active ? 'var(--accent-game)' : 'var(--accent-primary)'}" opacity="${active ? '0.95' : '0.48'}"></rect>
        <text x="${x + 17}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--text-primary)">${fmt(p, 2)}</text>
        <text x="${x + 17}" y="194" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--text-secondary)">${i + 1}</text>
      `;
    }).join('');

    // Vẽ bậc thang CDF
    const mapCX = (x) => 320 + (x / 5) * 230;
    const mapCY = (y) => 175 - y * 130;
    const steps = [
      `<line x1="${mapCX(0)}" y1="${mapCY(0)}" x2="${mapCX(1)}" y2="${mapCY(0)}" stroke="var(--accent-primary)" stroke-width="2.5"></line>`,
      ...probs.map((_, i) => {
        const x1 = mapCX(i + 1);
        const x2 = mapCX(i + 2);
        const y = mapCY(cum[i]);
        return `
          <line x1="${x1}" y1="${y.toFixed(1)}" x2="${x2}" y2="${y.toFixed(1)}" stroke="var(--accent-primary)" stroke-width="2.5"></line>
          <circle cx="${x1}" cy="${y.toFixed(1)}" r="4" fill="var(--accent-primary)"></circle>
        `;
      }),
      `<line x1="${mapCX(x0).toFixed(1)}" y1="40" x2="${mapCX(x0).toFixed(1)}" y2="175" stroke="var(--accent-game)" stroke-width="2" stroke-dasharray="4 4"></line>`,
      `<circle cx="${mapCX(x0).toFixed(1)}" cy="${mapCY(fx0).toFixed(1)}" r="5" fill="var(--accent-game)"></circle>`
    ].join('');

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 580 212" role="img" aria-label="Biểu đồ PMF và hàm phân phối CDF">
        <text x="135" y="22" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text-primary)">PMF: P(X = x)</text>
        <line x1="36" y1="175" x2="255" y2="175" stroke="var(--border-strong)"></line>
        ${bars}
        <text x="435" y="22" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text-primary)">CDF bậc thang: F(x) = P(X ≤ x)</text>
        <line x1="320" y1="175" x2="558" y2="175" stroke="var(--border-strong)"></line>
        <line x1="320" y1="40" x2="320" y2="175" stroke="var(--border-strong)"></line>
        <text x="312" y="49" text-anchor="end" font-size="10" font-family="var(--font-mono)" fill="var(--text-muted)">1</text>
        <text x="312" y="177" text-anchor="end" font-size="10" font-family="var(--font-mono)" fill="var(--text-muted)">0</text>
        ${steps}
        <text x="${mapCX(x0).toFixed(1)}" y="194" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--accent-game)">x₀=${fmt(x0, 1)}</text>
      </svg>
    `;

    readout.innerHTML = `<div class="visual-formula mono">F(${fmt(x0, 1)}) = P(X ≤ ${fmt(x0, 1)}) = <strong>${fmt(fx0, 3)}</strong> &nbsp;|&nbsp; P(X &gt; ${fmt(x0, 1)}) = <strong>${fmt(1 - fx0, 3)}</strong></div>`;
  }

  [...ws, sx0].forEach((el) => el.addEventListener('input', update));
  update();
}

// ============================================================
// Bài 4: Bảng phân phối đồng thời 2×2 & Độc lập
// ============================================================
function mountLesson4(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  controls.innerHTML = `
    <div class="visual-sliders-grid">
      ${controlSlider({ id: 'v4-p00', label: 'p(0,0)', min: 0.05, max: 0.50, step: 0.01, value: 0.24, display: '0.24' })}
      ${controlSlider({ id: 'v4-p01', label: 'p(0,1)', min: 0.05, max: 0.50, step: 0.01, value: 0.16, display: '0.16' })}
      ${controlSlider({ id: 'v4-p10', label: 'p(1,0)', min: 0.05, max: 0.50, step: 0.01, value: 0.36, display: '0.36' })}
    </div>
    <div class="visual-btn-group mt-2">
      <button type="button" class="visual-chip" id="v4-indep">Đặt độc lập mẫu</button>
    </div>
  `;
  const s00 = controls.querySelector('#v4-p00');
  const s01 = controls.querySelector('#v4-p01');
  const s10 = controls.querySelector('#v4-p10');

  function update() {
    let p00 = Number(s00.value);
    let p01 = Number(s01.value);
    let p10 = Number(s10.value);
    const total3 = p00 + p01 + p10;
    let p11 = 1 - total3;
    if (p11 < 0.01) {
      const k = 0.99 / total3;
      p00 *= k; p01 *= k; p10 *= k; p11 = 0.01;
    }

    controls.querySelector('[data-val-for="v4-p00"]').textContent = fmt(p00, 2);
    controls.querySelector('[data-val-for="v4-p01"]').textContent = fmt(p01, 2);
    controls.querySelector('[data-val-for="v4-p10"]').textContent = fmt(p10, 2);

    const px0 = p00 + p01;
    const px1 = p10 + p11;
    const py0 = p00 + p10;
    const py1 = p01 + p11;
    const maxDiff = Math.max(
      Math.abs(p00 - px0 * py0),
      Math.abs(p01 - px0 * py1),
      Math.abs(p10 - px1 * py0),
      Math.abs(p11 - px1 * py1)
    );
    const isIndep = maxDiff < 0.008;

    const cellAlpha = (p) => Math.max(0.08, Math.min(0.75, p * 1.4)).toFixed(2);
    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 520 198" role="img" aria-label="Heatmap phân phối đồng thời 2x2">
        <text x="195" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text-primary)">Y = 0</text>
        <text x="315" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text-primary)">Y = 1</text>
        <text x="430" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent-primary)">Biên P(X)</text>

        <text x="95" y="70" text-anchor="end" font-size="12" font-weight="700" fill="var(--text-primary)">X = 0</text>
        <rect x="135" y="36" width="120" height="54" rx="8" fill="var(--accent-primary)" opacity="${cellAlpha(p00)}"></rect>
        <text x="195" y="68" text-anchor="middle" font-size="14" font-weight="700" font-family="var(--font-mono)" fill="var(--text-primary)">${fmt(p00, 2)}</text>
        <rect x="255" y="36" width="120" height="54" rx="8" fill="var(--accent-primary)" opacity="${cellAlpha(p01)}"></rect>
        <text x="315" y="68" text-anchor="middle" font-size="14" font-weight="700" font-family="var(--font-mono)" fill="var(--text-primary)">${fmt(p01, 2)}</text>
        <text x="430" y="68" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-primary)">${fmt(px0, 2)}</text>

        <text x="95" y="128" text-anchor="end" font-size="12" font-weight="700" fill="var(--text-primary)">X = 1</text>
        <rect x="135" y="94" width="120" height="54" rx="8" fill="var(--accent-primary)" opacity="${cellAlpha(p10)}"></rect>
        <text x="195" y="126" text-anchor="middle" font-size="14" font-weight="700" font-family="var(--font-mono)" fill="var(--text-primary)">${fmt(p10, 2)}</text>
        <rect x="255" y="94" width="120" height="54" rx="8" fill="var(--accent-primary)" opacity="${cellAlpha(p11)}"></rect>
        <text x="315" y="126" text-anchor="middle" font-size="14" font-weight="700" font-family="var(--font-mono)" fill="var(--text-primary)">${fmt(p11, 2)}</text>
        <text x="430" y="126" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-primary)">${fmt(px1, 2)}</text>

        <text x="95" y="176" text-anchor="end" font-size="12" font-weight="700" fill="var(--accent-game)">Biên P(Y)</text>
        <text x="195" y="176" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-game)">${fmt(py0, 2)}</text>
        <text x="315" y="176" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-game)">${fmt(py1, 2)}</text>
        <text x="430" y="176" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--text-muted)">Σ = 1.00</text>
      </svg>
    `;

    readout.innerHTML = `
      <div class="visual-formula mono">
        p(1,1) = <strong>${fmt(p11, 2)}</strong> &nbsp;|&nbsp;
        max|p(x,y) − P(X)·P(Y)| = ${fmt(maxDiff, 3)} &nbsp;|&nbsp;
        <span class="${isIndep ? 'text-success' : 'text-danger'}"><strong>${isIndep ? '✓ Độc lập' : '✗ Phụ thuộc'}</strong></span>
      </div>
    `;
  }

  controls.querySelector('#v4-indep').addEventListener('click', () => {
    s00.value = '0.24';
    s01.value = '0.16';
    s10.value = '0.36';
    update();
  });
  [s00, s01, s10].forEach((el) => el.addEventListener('input', update));
  update();
}

// ============================================================
// Bài 5: Bập bênh trọng tâm E(X) & Độ lệch chuẩn σ
// ============================================================
function mountLesson5(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  const presets = {
    sym: [0.1, 0.2, 0.4, 0.2, 0.1],
    skew: [0.45, 0.25, 0.15, 0.1, 0.05],
    tight: [0.02, 0.13, 0.70, 0.13, 0.02],
    wide: [0.35, 0.10, 0.10, 0.10, 0.35]
  };
  let probs = [...presets.sym];

  controls.innerHTML = `
    <div class="visual-btn-group">
      <button type="button" class="visual-chip active" data-preset="sym">Đối xứng</button>
      <button type="button" class="visual-chip" data-preset="skew">Lệch phải</button>
      <button type="button" class="visual-chip" data-preset="tight">Tập trung (σ nhỏ)</button>
      <button type="button" class="visual-chip" data-preset="wide">Phân tán (σ lớn)</button>
    </div>
  `;

  function update() {
    const xs = [1, 2, 3, 4, 5];
    const mean = xs.reduce((s, x, i) => s + x * probs[i], 0);
    const variance = xs.reduce((s, x, i) => s + (x - mean) ** 2 * probs[i], 0);
    const sd = Math.sqrt(variance);
    const mapX = (x) => 70 + (x - 1) * 105;

    const weights = xs.map((x, i) => {
      const cx = mapX(x);
      const r = 10 + probs[i] * 28;
      return `
        <circle cx="${cx}" cy="${(118 - r).toFixed(1)}" r="${r.toFixed(1)}" fill="var(--accent-primary)" opacity="0.88"></circle>
        <text x="${cx}" y="${(122 - r).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="#ffffff">${fmt(probs[i], 2)}</text>
        <text x="${cx}" y="144" text-anchor="middle" font-size="12" font-family="var(--font-mono)" fill="var(--text-secondary)">x=${x}</text>
      `;
    }).join('');

    const mx = mapX(mean);
    const lo = mapX(clamp(mean - sd, 1, 5));
    const hi = mapX(clamp(mean + sd, 1, 5));

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 560 205" role="img" aria-label="Bập bênh trọng tâm E(X) và độ lệch chuẩn">
        <line x1="56" y1="120" x2="504" y2="120" stroke="var(--text-primary)" stroke-width="5" stroke-linecap="round"></line>
        <line x1="${lo.toFixed(1)}" y1="168" x2="${hi.toFixed(1)}" y2="168" stroke="var(--accent-game)" stroke-width="6" stroke-linecap="round"></line>
        <text x="${mx.toFixed(1)}" y="190" text-anchor="middle" font-size="11.5" font-family="var(--font-mono)" fill="var(--accent-game)">E(X) ± σ = [${fmt(mean - sd, 2)}, ${fmt(mean + sd, 2)}]</text>
        ${weights}
        <polygon points="${mx.toFixed(1)},124 ${(mx - 14).toFixed(1)},152 ${(mx + 14).toFixed(1)},152" fill="var(--accent-game)"></polygon>
        <text x="${mx.toFixed(1)}" y="18" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-game)">Trọng tâm E(X) = ${fmt(mean, 2)}</text>
      </svg>
    `;

    readout.innerHTML = `<div class="visual-formula mono">E(X) = <strong>${fmt(mean, 2)}</strong> &nbsp;|&nbsp; V(X) = <strong>${fmt(variance, 3)}</strong> &nbsp;|&nbsp; σ = √V(X) = <strong>${fmt(sd, 3)}</strong></div>`;
  }

  controls.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      probs = [...presets[btn.dataset.preset]];
      controls.querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('active', b === btn));
      update();
    });
  });
  update();
}

// ============================================================
// Bài 6: Biểu đồ phân tán Scatter theo hệ số tương quan r
// ============================================================
function mountLesson6(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  const rng = makeRng(6122);
  const basePairs = Array.from({ length: 36 }, () => gaussianPair(rng));

  controls.innerHTML = `
    <div class="visual-sliders-grid">
      ${controlSlider({ id: 'v6-r', label: 'Hệ số tương quan r', min: -0.98, max: 0.98, step: 0.02, value: 0.78, display: '0.78' })}
    </div>
  `;
  const sr = controls.querySelector('#v6-r');

  function update() {
    const r = Number(sr.value);
    controls.querySelector('[data-val-for="v6-r"]').textContent = fmt(r, 2);
    const ortho = Math.sqrt(Math.max(0, 1 - r * r));
    const pts = basePairs.map(([z1, z2]) => ({
      x: clamp(z1, -2.6, 2.6),
      y: clamp(r * z1 + ortho * z2, -2.6, 2.6)
    }));
    const mapX = (x) => 280 + x * 78;
    const mapY = (y) => 112 - y * 34;

    const dots = pts.map((p) => `<circle cx="${mapX(p.x).toFixed(1)}" cy="${mapY(p.y).toFixed(1)}" r="4.5" fill="var(--accent-primary)" opacity="0.8"></circle>`).join('');
    const lineColor = r >= 0 ? 'var(--color-success)' : 'var(--color-danger)';
    const label = Math.abs(r) > 0.7 ? 'Mạnh' : Math.abs(r) > 0.35 ? 'Trung bình' : 'Yếu / gần không tương quan';
    const dir = r > 0.1 ? 'Đồng biến (+)' : r < -0.1 ? 'Nghịch biến (−)' : 'Không rõ chiều';

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 560 220" role="img" aria-label="Biểu đồ phân tán tương quan">
        <line x1="60" y1="112" x2="500" y2="112" stroke="var(--border-strong)" stroke-dasharray="4 4"></line>
        <line x1="280" y1="18" x2="280" y2="206" stroke="var(--border-strong)" stroke-dasharray="4 4"></line>
        <line x1="${mapX(-2.5)}" y1="${mapY(-2.5 * r).toFixed(1)}" x2="${mapX(2.5)}" y2="${mapY(2.5 * r).toFixed(1)}" stroke="${lineColor}" stroke-width="2.5"></line>
        ${dots}
      </svg>
    `;

    readout.innerHTML = `<div class="visual-formula mono">r = <strong>${fmt(r, 2)}</strong> &nbsp;|&nbsp; R² = <strong>${fmt(r * r, 3)}</strong> &nbsp;|&nbsp; ${dir} — Mức độ: <strong>${label}</strong></div>`;
  }

  sr.addEventListener('input', update);
  update();
}

// ============================================================
// Bài 7: Khám phá nhanh 3 phân phối thường gặp
// ============================================================
function mountLesson7(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  let dist = 'normal';

  function renderControls() {
    let sliders = '';
    if (dist === 'normal') {
      sliders = `
        ${controlSlider({ id: 'v7-mu', label: 'Trung bình μ', min: -3, max: 3, step: 0.5, value: 0, display: '0.0' })}
        ${controlSlider({ id: 'v7-sd', label: 'Độ lệch chuẩn σ', min: 0.5, max: 2.5, step: 0.1, value: 1, display: '1.0' })}
        ${controlSlider({ id: 'v7-b', label: 'Ngưỡng trên b', min: -3, max: 4, step: 0.2, value: 1.4, display: '1.4' })}
      `;
    } else if (dist === 'binomial') {
      sliders = `
        ${controlSlider({ id: 'v7-n', label: 'Số phép thử n', min: 4, max: 24, step: 1, value: 12, display: '12' })}
        ${controlSlider({ id: 'v7-p', label: 'Xác suất p', min: 0.1, max: 0.9, step: 0.05, value: 0.5, display: '0.50' })}
        ${controlSlider({ id: 'v7-b', label: 'Ngưỡng k ≤ b', min: 0, max: 24, step: 1, value: 7, display: '7' })}
      `;
    } else {
      sliders = `
        ${controlSlider({ id: 'v7-lam', label: 'Tham số λ', min: 1, max: 12, step: 0.5, value: 4, display: '4.0' })}
        ${controlSlider({ id: 'v7-b', label: 'Ngưỡng k ≤ b', min: 0, max: 18, step: 1, value: 5, display: '5' })}
      `;
    }

    controls.innerHTML = `
      <div class="visual-btn-group">
        <button type="button" class="visual-chip${dist === 'normal' ? ' active' : ''}" data-dist="normal">Chuẩn N(μ, σ²)</button>
        <button type="button" class="visual-chip${dist === 'binomial' ? ' active' : ''}" data-dist="binomial">Nhị thức B(n, p)</button>
        <button type="button" class="visual-chip${dist === 'poisson' ? ' active' : ''}" data-dist="poisson">Poisson P(λ)</button>
      </div>
      <div class="visual-sliders-grid mt-2">${sliders}</div>
    `;

    controls.querySelectorAll('[data-dist]').forEach((btn) => {
      btn.addEventListener('click', () => {
        dist = btn.dataset.dist;
        renderControls();
        update();
      });
    });
    controls.querySelectorAll('input[type="range"]').forEach((el) => el.addEventListener('input', update));
  }

  function update() {
    if (dist === 'normal') {
      const mu = Number(controls.querySelector('#v7-mu').value);
      const sd = Number(controls.querySelector('#v7-sd').value);
      const b = Number(controls.querySelector('#v7-b').value);
      controls.querySelector('[data-val-for="v7-mu"]').textContent = fmt(mu, 1);
      controls.querySelector('[data-val-for="v7-sd"]').textContent = fmt(sd, 1);
      controls.querySelector('[data-val-for="v7-b"]').textContent = fmt(b, 1);

      const xMin = mu - 4 * sd;
      const xMax = mu + 4 * sd;
      const maxY = normalPdf(mu, mu, sd) * 1.12;
      const mapX = (x) => 42 + ((x - xMin) / (xMax - xMin)) * 500;
      const mapY = (y) => 176 - (y / maxY) * 146;
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const x = xMin + ((xMax - xMin) * i) / 120;
        pts.push(`${mapX(x).toFixed(1)},${mapY(normalPdf(x, mu, sd)).toFixed(1)}`);
      }
      const shadeHi = clamp(b, xMin, xMax);
      const sPts = [];
      for (let i = 0; i <= 60; i++) {
        const x = xMin + ((shadeHi - xMin) * i) / 60;
        sPts.push(`${mapX(x).toFixed(1)},${mapY(normalPdf(x, mu, sd)).toFixed(1)}`);
      }
      const prob = normalCdf(b, mu, sd);
      stage.innerHTML = `
        <svg class="visual-svg" viewBox="0 0 580 206" role="img" aria-label="Phân phối chuẩn">
          <path d="M${mapX(xMin).toFixed(1)},176 L${sPts.join(' L')} L${mapX(shadeHi).toFixed(1)},176 Z" fill="var(--accent-game)" opacity="0.38"></path>
          <path d="M${pts.join(' L')}" fill="none" stroke="var(--accent-primary)" stroke-width="2.5"></path>
          <line x1="42" y1="176" x2="542" y2="176" stroke="var(--border-strong)"></line>
          <line x1="${mapX(mu).toFixed(1)}" y1="26" x2="${mapX(mu).toFixed(1)}" y2="176" stroke="var(--accent-primary)" stroke-dasharray="4 4"></line>
          <text x="${mapX(mu).toFixed(1)}" y="196" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--accent-primary)">μ=${fmt(mu, 1)}</text>
        </svg>
      `;
      readout.innerHTML = `<div class="visual-formula mono">E(X)=${fmt(mu, 1)} | V(X)=${fmt(sd * sd, 2)} | P(X ≤ ${fmt(b, 1)}) = <strong>${fmt(prob, 4)}</strong></div>`;
      return;
    }

    const isBin = dist === 'binomial';
    const n = isBin ? Number(controls.querySelector('#v7-n').value) : Math.ceil(Number(controls.querySelector('#v7-lam').value) * 2.5 + 4);
    const p = isBin ? Number(controls.querySelector('#v7-p').value) : 0;
    const lam = isBin ? 0 : Number(controls.querySelector('#v7-lam').value);
    const sb = controls.querySelector('#v7-b');
    sb.max = String(n);
    const b = Math.min(n, Number(sb.value));
    sb.value = String(b);

    if (isBin) {
      controls.querySelector('[data-val-for="v7-n"]').textContent = String(n);
      controls.querySelector('[data-val-for="v7-p"]').textContent = fmt(p, 2);
    } else {
      controls.querySelector('[data-val-for="v7-lam"]').textContent = fmt(lam, 1);
    }
    controls.querySelector('[data-val-for="v7-b"]').textContent = String(b);

    const ks = Array.from({ length: n + 1 }, (_, k) => k);
    const probs = ks.map((k) => (isBin ? binomialPmf(k, n, p) : poissonPmf(k, lam)));
    const maxP = Math.max(0.05, ...probs);
    const slot = 500 / ks.length;
    const bw = Math.max(4, Math.min(28, slot * 0.72));
    let cdfVal = 0;
    const bars = ks.map((k, i) => {
      const inSet = k <= b;
      if (inSet) cdfVal += probs[i];
      const h = (probs[i] / maxP) * 140;
      const x = 42 + i * slot + (slot - bw) / 2;
      const showLbl = ks.length <= 16 || i % Math.ceil(ks.length / 12) === 0;
      return `
        <rect x="${x.toFixed(1)}" y="${(176 - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${inSet ? 'var(--accent-game)' : 'var(--accent-primary)'}" opacity="${inSet ? '0.92' : '0.45'}"></rect>
        ${showLbl ? `<text x="${(x + bw / 2).toFixed(1)}" y="195" text-anchor="middle" font-size="10.5" font-family="var(--font-mono)" fill="var(--text-secondary)">${k}</text>` : ''}
      `;
    }).join('');
    stage.innerHTML = `<svg class="visual-svg" viewBox="0 0 580 206" role="img" aria-label="Phân phối rời rạc"><line x1="42" y1="176" x2="542" y2="176" stroke="var(--border-strong)"></line>${bars}</svg>`;
    const mean = isBin ? n * p : lam;
    const vr = isBin ? n * p * (1 - p) : lam;
    readout.innerHTML = `<div class="visual-formula mono">E(X)=${fmt(mean, 2)} | V(X)=${fmt(vr, 2)} | P(X ≤ ${b}) = <strong>${fmt(cdfVal, 4)}</strong></div>`;
  }

  renderControls();
  update();
}

// ============================================================
// Bài 8: Phân phối mẫu của trung bình X̄ theo cỡ mẫu n
// ============================================================
function mountLesson8(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  controls.innerHTML = `
    <div class="visual-sliders-grid">
      ${controlSlider({ id: 'v8-n', label: 'Cỡ mẫu n', min: 2, max: 64, step: 1, value: 9, display: '9' })}
      ${controlSlider({ id: 'v8-sd', label: 'Độ lệch chuẩn tổng thể σ', min: 2, max: 12, step: 1, value: 6, display: '6' })}
    </div>
  `;
  const sn = controls.querySelector('#v8-n');
  const ssd = controls.querySelector('#v8-sd');

  function update() {
    const n = Number(sn.value);
    const sd = Number(ssd.value);
    const se = sd / Math.sqrt(n);
    controls.querySelector('[data-val-for="v8-n"]').textContent = String(n);
    controls.querySelector('[data-val-for="v8-sd"]').textContent = String(sd);

    const xMin = -28;
    const xMax = 28;
    const maxY = normalPdf(0, 0, se) * 1.1;
    const mapX = (x) => 42 + ((x - xMin) / (xMax - xMin)) * 500;
    const mapY = (y) => 176 - (y / maxY) * 148;

    const pPop = [];
    const pBar = [];
    for (let i = 0; i <= 140; i++) {
      const x = xMin + ((xMax - xMin) * i) / 140;
      pPop.push(`${mapX(x).toFixed(1)},${mapY(normalPdf(x, 0, sd)).toFixed(1)}`);
      pBar.push(`${mapX(x).toFixed(1)},${mapY(normalPdf(x, 0, se)).toFixed(1)}`);
    }

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 580 206" role="img" aria-label="Phân phối gốc và phân phối trung bình mẫu">
        <path d="M${pPop.join(' L')}" fill="none" stroke="var(--text-muted)" stroke-width="2" stroke-dasharray="6 4"></path>
        <path d="M${pBar.join(' L')}" fill="var(--accent-primary-soft)" stroke="var(--accent-primary)" stroke-width="2.5"></path>
        <line x1="42" y1="176" x2="542" y2="176" stroke="var(--border-strong)"></line>
        <text x="530" y="34" text-anchor="end" font-size="11.5" fill="var(--accent-primary)">— Phân phối X̄ (SE = ${fmt(se, 2)})</text>
        <text x="530" y="52" text-anchor="end" font-size="11.5" fill="var(--text-muted)">-- Phân phối gốc X (σ = ${sd})</text>
      </svg>
    `;
    readout.innerHTML = `<div class="visual-formula mono">SE = σ / √n = ${sd} / √${n} = <strong>${fmt(se, 3)}</strong> &nbsp;(giảm ${fmt(Math.sqrt(n), 2)}× so với σ)</div>`;
  }

  [sn, ssd].forEach((el) => el.addEventListener('input', update));
  update();
}

// ============================================================
// Bài 9: Khoảng tin cậy cho trung bình μ
// ============================================================
function mountLesson9(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  const rng = makeRng(9012);
  const zSamples = Array.from({ length: 15 }, () => gaussianPair(rng)[0]);

  controls.innerHTML = `
    <div class="visual-sliders-grid">
      ${controlSlider({ id: 'v9-conf', label: 'Độ tin cậy (1−α)', min: 80, max: 99, step: 1, value: 95, display: '95%' })}
      ${controlSlider({ id: 'v9-n', label: 'Cỡ mẫu n', min: 10, max: 200, step: 5, value: 36, display: '36' })}
      ${controlSlider({ id: 'v9-sd', label: 'Độ lệch chuẩn σ', min: 5, max: 20, step: 1, value: 12, display: '12' })}
    </div>
  `;
  const sc = controls.querySelector('#v9-conf');
  const sn = controls.querySelector('#v9-n');
  const ssd = controls.querySelector('#v9-sd');

  function update() {
    const conf = Number(sc.value) / 100;
    const n = Number(sn.value);
    const sd = Number(ssd.value);
    const zStar = normalInv(0.5 + conf / 2);
    const se = sd / Math.sqrt(n);
    const me = zStar * se;

    controls.querySelector('[data-val-for="v9-conf"]').textContent = `${sc.value}%`;
    controls.querySelector('[data-val-for="v9-n"]').textContent = String(n);
    controls.querySelector('[data-val-for="v9-sd"]').textContent = String(sd);

    const mu = 50;
    const xMin = 35;
    const xMax = 65;
    const mapX = (x) => 42 + ((x - xMin) / (xMax - xMin)) * 500;
    let covered = 0;

    const lines = zSamples.map((z, i) => {
      const xbar = mu + z * se;
      const lo = xbar - me;
      const hi = xbar + me;
      const hit = lo <= mu && mu <= hi;
      if (hit) covered++;
      const y = 26 + i * 11;
      const col = hit ? 'var(--color-success)' : 'var(--color-danger)';
      return `
        <line x1="${mapX(clamp(lo, xMin, xMax)).toFixed(1)}" y1="${y}" x2="${mapX(clamp(hi, xMin, xMax)).toFixed(1)}" y2="${y}" stroke="${col}" stroke-width="3" stroke-linecap="round"></line>
        <circle cx="${mapX(clamp(xbar, xMin, xMax)).toFixed(1)}" cy="${y}" r="2.8" fill="${col}"></circle>
      `;
    }).join('');

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 580 206" role="img" aria-label="15 khoảng tin cậy mô phỏng">
        <line x1="${mapX(mu)}" y1="14" x2="${mapX(mu)}" y2="190" stroke="var(--accent-primary)" stroke-width="2" stroke-dasharray="4 3"></line>
        ${lines}
        <text x="${mapX(mu)}" y="202" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--accent-primary)">μ thật = ${mu}</text>
      </svg>
    `;
    readout.innerHTML = `<div class="visual-formula mono">z<sub>α/2</sub> = ${fmt(zStar, 3)} | Biên sai số ε = <strong>±${fmt(me, 2)}</strong> | Độ phủ mẫu: <strong>${covered}/15</strong> (${Math.round((covered / 15) * 100)}%)</div>`;
  }

  [sc, sn, ssd].forEach((el) => el.addEventListener('input', update));
  update();
}

// ============================================================
// Bài 10: Khoảng tin cậy tỷ lệ & Cỡ mẫu tối thiểu
// ============================================================
function mountLesson10(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  controls.innerHTML = `
    <div class="visual-sliders-grid">
      ${controlSlider({ id: 'v10-f', label: 'Tỷ lệ mẫu f', min: 0.05, max: 0.95, step: 0.01, value: 0.50, display: '0.50' })}
      ${controlSlider({ id: 'v10-n', label: 'Cỡ mẫu n', min: 30, max: 1000, step: 10, value: 250, display: '250' })}
      ${controlSlider({ id: 'v10-conf', label: 'Độ tin cậy (1−α)', min: 90, max: 99, step: 1, value: 95, display: '95%' })}
    </div>
  `;
  const sf = controls.querySelector('#v10-f');
  const sn = controls.querySelector('#v10-n');
  const sc = controls.querySelector('#v10-conf');

  function update() {
    const f = Number(sf.value);
    const n = Number(sn.value);
    const conf = Number(sc.value) / 100;
    const zStar = normalInv(0.5 + conf / 2);
    const me = zStar * Math.sqrt((f * (1 - f)) / n);
    const lo = Math.max(0, f - me);
    const hi = Math.min(1, f + me);
    const nMin = Math.ceil((zStar * zStar * f * (1 - f)) / (0.03 * 0.03));

    controls.querySelector('[data-val-for="v10-f"]').textContent = fmt(f, 2);
    controls.querySelector('[data-val-for="v10-n"]').textContent = String(n);
    controls.querySelector('[data-val-for="v10-conf"]').textContent = `${sc.value}%`;

    const mapX = (x) => 48 + x * 484;
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const p = i / 80;
      const y = 176 - (p * (1 - p) / 0.25) * 90;
      pts.push(`${mapX(p).toFixed(1)},${y.toFixed(1)}`);
    }

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 580 206" role="img" aria-label="Khoảng tin cậy cho tỷ lệ">
        <text x="290" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text-primary)">Khoảng tin cậy [f − ε, f + ε] trên [0, 1]</text>
        <line x1="${mapX(0)}" y1="54" x2="${mapX(1)}" y2="54" stroke="var(--border-strong)" stroke-width="2"></line>
        <line x1="${mapX(lo).toFixed(1)}" y1="54" x2="${mapX(hi).toFixed(1)}" y2="54" stroke="var(--accent-primary)" stroke-width="8" stroke-linecap="round"></line>
        <circle cx="${mapX(f).toFixed(1)}" cy="54" r="6" fill="var(--accent-game)"></circle>
        <text x="${mapX(f).toFixed(1)}" y="76" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--text-primary)">[${fmt(lo, 3)}, ${fmt(hi, 3)}]</text>

        <path d="M${pts.join(' L')}" fill="var(--accent-game-soft)" stroke="var(--accent-game)" stroke-width="2"></path>
        <circle cx="${mapX(f).toFixed(1)}" cy="${(176 - (f * (1 - f) / 0.25) * 90).toFixed(1)}" r="5" fill="var(--accent-game)"></circle>
        <line x1="${mapX(0)}" y1="176" x2="${mapX(1)}" y2="176" stroke="var(--border-strong)"></line>
        <text x="290" y="196" text-anchor="middle" font-size="11" fill="var(--text-secondary)">Phương sai f(1−f) đạt cực đại tại f = 0.50</text>
      </svg>
    `;
    readout.innerHTML = `<div class="visual-formula mono">ε = <strong>±${fmt(me, 4)}</strong> &nbsp;|&nbsp; Để ε ≤ 0.03 cần n<sub>min</sub> = <strong>${nMin}</strong></div>`;
  }

  [sf, sn, sc].forEach((el) => el.addEventListener('input', update));
  update();
}

// ============================================================
// Bài 11: Miền bác bỏ Wα & p-value (Kiểm định trung bình)
// ============================================================
function mountLesson11(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  let tail = 'two';
  controls.innerHTML = `
    <div class="visual-btn-group">
      <button type="button" class="visual-chip active" data-tail="two">Hai phía (H₁: μ ≠ μ₀)</button>
      <button type="button" class="visual-chip" data-tail="right">Phía phải (H₁: μ &gt; μ₀)</button>
      <button type="button" class="visual-chip" data-tail="left">Phía trái (H₁: μ &lt; μ₀)</button>
    </div>
    <div class="visual-sliders-grid mt-2">
      ${controlSlider({ id: 'v11-alpha', label: 'Mức ý nghĩa α', min: 0.01, max: 0.15, step: 0.01, value: 0.05, display: '0.05' })}
      ${controlSlider({ id: 'v11-z', label: 'Thống kê quan sát z_qs', min: -3.5, max: 3.5, step: 0.05, value: 2.15, display: '2.15' })}
    </div>
  `;
  const sa = controls.querySelector('#v11-alpha');
  const sz = controls.querySelector('#v11-z');

  function update() {
    const alpha = Number(sa.value);
    const zqs = Number(sz.value);
    controls.querySelector('[data-val-for="v11-alpha"]').textContent = fmt(alpha, 2);
    controls.querySelector('[data-val-for="v11-z"]').textContent = fmt(zqs, 2);

    const xMin = -4;
    const xMax = 4;
    const maxY = normalPdf(0, 0, 1) * 1.12;
    const mapX = (x) => 42 + ((x - xMin) / (xMax - xMin)) * 500;
    const mapY = (y) => 174 - (y / maxY) * 144;

    const shade = (a, b) => {
      const sPts = [];
      for (let i = 0; i <= 36; i++) {
        const x = a + ((b - a) * i) / 36;
        sPts.push(`${mapX(x).toFixed(1)},${mapY(normalPdf(x, 0, 1)).toFixed(1)}`);
      }
      return `<path d="M${mapX(a).toFixed(1)},174 L${sPts.join(' L')} L${mapX(b).toFixed(1)},174 Z" fill="var(--color-danger)" opacity="0.38"></path>`;
    };

    let rejSvg = '';
    let pVal = 0;
    let reject = false;
    if (tail === 'two') {
      const c = normalInv(1 - alpha / 2);
      rejSvg = shade(xMin, -c) + shade(c, xMax);
      pVal = 2 * (1 - normalCdf(Math.abs(zqs)));
      reject = Math.abs(zqs) > c;
    } else if (tail === 'right') {
      const c = normalInv(1 - alpha);
      rejSvg = shade(c, xMax);
      pVal = 1 - normalCdf(zqs);
      reject = zqs > c;
    } else {
      const c = normalInv(alpha);
      rejSvg = shade(xMin, c);
      pVal = normalCdf(zqs);
      reject = zqs < c;
    }

    const pts = [];
    for (let i = 0; i <= 120; i++) {
      const x = xMin + ((xMax - xMin) * i) / 120;
      pts.push(`${mapX(x).toFixed(1)},${mapY(normalPdf(x, 0, 1)).toFixed(1)}`);
    }
    const markerColor = reject ? 'var(--color-danger)' : 'var(--color-success)';

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 580 206" role="img" aria-label="Miền bác bỏ kiểm định">
        ${rejSvg}
        <path d="M${pts.join(' L')}" fill="none" stroke="var(--accent-primary)" stroke-width="2.5"></path>
        <line x1="42" y1="174" x2="542" y2="174" stroke="var(--border-strong)"></line>
        <line x1="${mapX(zqs).toFixed(1)}" y1="26" x2="${mapX(zqs).toFixed(1)}" y2="174" stroke="${markerColor}" stroke-width="2.5"></line>
        <circle cx="${mapX(zqs).toFixed(1)}" cy="${mapY(normalPdf(zqs, 0, 1)).toFixed(1)}" r="5" fill="${markerColor}"></circle>
        <text x="${mapX(zqs).toFixed(1)}" y="194" text-anchor="middle" font-size="11" font-weight="700" font-family="var(--font-mono)" fill="${markerColor}">z_qs=${fmt(zqs, 2)}</text>
      </svg>
    `;
    readout.innerHTML = `
      <div class="visual-formula mono">
        p-value = <strong>${fmt(pVal, 4)}</strong> &nbsp;|&nbsp;
        <span class="${reject ? 'text-danger' : 'text-success'}"><strong>${reject ? '✗ Bác bỏ H₀ (nằm trong Wα)' : '✓ Chưa bác bỏ H₀'}</strong></span>
      </div>
    `;
  }

  controls.querySelectorAll('[data-tail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tail = btn.dataset.tail;
      controls.querySelectorAll('[data-tail]').forEach((b) => b.classList.toggle('active', b === btn));
      update();
    });
  });
  [sa, sz].forEach((el) => el.addEventListener('input', update));
  update();
}

// ============================================================
// Bài 12: Kiểm định tỷ lệ p = p₀
// ============================================================
function mountLesson12(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  controls.innerHTML = `
    <div class="visual-sliders-grid">
      ${controlSlider({ id: 'v12-p0', label: 'Giả thuyết p₀', min: 0.1, max: 0.9, step: 0.05, value: 0.50, display: '0.50' })}
      ${controlSlider({ id: 'v12-f', label: 'Tỷ lệ mẫu f', min: 0.05, max: 0.95, step: 0.01, value: 0.58, display: '0.58' })}
      ${controlSlider({ id: 'v12-n', label: 'Cỡ mẫu n', min: 30, max: 500, step: 10, value: 160, display: '160' })}
    </div>
  `;
  const sp0 = controls.querySelector('#v12-p0');
  const sf = controls.querySelector('#v12-f');
  const sn = controls.querySelector('#v12-n');

  function update() {
    const p0 = Number(sp0.value);
    const f = Number(sf.value);
    const n = Number(sn.value);
    controls.querySelector('[data-val-for="v12-p0"]').textContent = fmt(p0, 2);
    controls.querySelector('[data-val-for="v12-f"]').textContent = fmt(f, 2);
    controls.querySelector('[data-val-for="v12-n"]').textContent = String(n);

    const se = Math.sqrt((p0 * (1 - p0)) / n);
    const zqs = se > 0 ? (f - p0) / se : 0;
    const zClip = clamp(zqs, -3.9, 3.9);
    const crit = 1.96;
    const reject = Math.abs(zqs) > crit;
    const pVal = 2 * (1 - normalCdf(Math.abs(zqs)));

    const xMin = -4;
    const xMax = 4;
    const maxY = normalPdf(0, 0, 1) * 1.12;
    const mapX = (x) => 42 + ((x - xMin) / (xMax - xMin)) * 500;
    const mapY = (y) => 174 - (y / maxY) * 144;
    const shade = (a, b) => {
      const sPts = [];
      for (let i = 0; i <= 32; i++) {
        const x = a + ((b - a) * i) / 32;
        sPts.push(`${mapX(x).toFixed(1)},${mapY(normalPdf(x, 0, 1)).toFixed(1)}`);
      }
      return `<path d="M${mapX(a).toFixed(1)},174 L${sPts.join(' L')} L${mapX(b).toFixed(1)},174 Z" fill="var(--color-danger)" opacity="0.35"></path>`;
    };
    const pts = [];
    for (let i = 0; i <= 120; i++) {
      const x = xMin + ((xMax - xMin) * i) / 120;
      pts.push(`${mapX(x).toFixed(1)},${mapY(normalPdf(x, 0, 1)).toFixed(1)}`);
    }
    const markerColor = reject ? 'var(--color-danger)' : 'var(--color-success)';

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 580 206" role="img" aria-label="Kiểm định tỷ lệ 2 phía mức 5%">
        ${shade(xMin, -crit)}${shade(crit, xMax)}
        <path d="M${pts.join(' L')}" fill="none" stroke="var(--accent-primary)" stroke-width="2.5"></path>
        <line x1="42" y1="174" x2="542" y2="174" stroke="var(--border-strong)"></line>
        <line x1="${mapX(zClip).toFixed(1)}" y1="26" x2="${mapX(zClip).toFixed(1)}" y2="174" stroke="${markerColor}" stroke-width="2.5"></line>
        <text x="${mapX(zClip).toFixed(1)}" y="194" text-anchor="middle" font-size="11" font-weight="700" font-family="var(--font-mono)" fill="${markerColor}">z_qs=${fmt(zqs, 2)}</text>
      </svg>
    `;
    readout.innerHTML = `<div class="visual-formula mono">z<sub>qs</sub> = (${fmt(f, 2)}−${fmt(p0, 2)}) / ${fmt(se, 4)} = <strong>${fmt(zqs, 2)}</strong> | p-value = <strong>${fmt(pVal, 4)}</strong> | <span class="${reject ? 'text-danger' : 'text-success'}"><strong>${reject ? 'Bác bỏ H₀ (α=5%)' : 'Chưa bác bỏ H₀'}</strong></span></div>`;
  }

  [sp0, sf, sn].forEach((el) => el.addEventListener('input', update));
  update();
}

// ============================================================
// Bài 13: Hồi quy tuyến tính OLS & Phần dư
// ============================================================
function mountLesson13(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  const xs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const baseNoise = [0.6, -0.8, 0.3, -0.4, 0.9, -0.7, 0.2, 0.8, -0.6, -0.2];

  controls.innerHTML = `
    <div class="visual-sliders-grid">
      ${controlSlider({ id: 'v13-slope', label: 'Độ dốc b', min: -1.2, max: 1.5, step: 0.1, value: 0.8, display: '0.8' })}
      ${controlSlider({ id: 'v13-noise', label: 'Độ nhiễu dữ liệu', min: 0.2, max: 3.5, step: 0.2, value: 1.2, display: '1.2' })}
    </div>
  `;
  const ss = controls.querySelector('#v13-slope');
  const sn = controls.querySelector('#v13-noise');

  function update() {
    const slope = Number(ss.value);
    const noise = Number(sn.value);
    controls.querySelector('[data-val-for="v13-slope"]').textContent = fmt(slope, 1);
    controls.querySelector('[data-val-for="v13-noise"]').textContent = fmt(noise, 1);

    const ys = xs.map((x, i) => 5 + slope * (x - 5.5) + baseNoise[i] * noise);
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
    const sxy = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0);
    const syy = ys.reduce((s, y) => s + (y - my) ** 2, 0);
    const b = sxx > 0 ? sxy / sxx : 0;
    const a = my - b * mx;
    const sse = xs.reduce((s, x, i) => s + (ys[i] - (a + b * x)) ** 2, 0);
    const r2 = syy > 0 ? clamp(1 - sse / syy, 0, 1) : 1;

    const mapX = (x) => 52 + ((x - 0) / 11) * 484;
    const mapY = (y) => 182 - ((y - 0) / 14) * 158;

    const resLines = xs.map((x, i) => {
      const yHat = a + b * x;
      return `
        <line x1="${mapX(x).toFixed(1)}" y1="${mapY(clamp(ys[i], 0, 14)).toFixed(1)}" x2="${mapX(x).toFixed(1)}" y2="${mapY(clamp(yHat, 0, 14)).toFixed(1)}" stroke="var(--accent-game)" stroke-width="2" stroke-dasharray="3 2"></line>
        <circle cx="${mapX(x).toFixed(1)}" cy="${mapY(clamp(ys[i], 0, 14)).toFixed(1)}" r="5" fill="var(--accent-primary)"></circle>
      `;
    }).join('');

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 580 206" role="img" aria-label="Hồi quy tuyến tính OLS">
        <line x1="52" y1="182" x2="536" y2="182" stroke="var(--border-strong)"></line>
        <line x1="52" y1="24" x2="52" y2="182" stroke="var(--border-strong)"></line>
        <line x1="${mapX(0.5).toFixed(1)}" y1="${mapY(clamp(a + b * 0.5, 0, 14)).toFixed(1)}" x2="${mapX(10.5).toFixed(1)}" y2="${mapY(clamp(a + b * 10.5, 0, 14)).toFixed(1)}" stroke="var(--color-info)" stroke-width="2.5"></line>
        ${resLines}
      </svg>
    `;
    readout.innerHTML = `<div class="visual-formula mono">ŷ = <strong>${fmt(a, 2)}</strong> + <strong>${fmt(b, 2)}</strong>x &nbsp;|&nbsp; R² = <strong>${fmt(r2, 3)}</strong> &nbsp;|&nbsp; SSE = <strong>${fmt(sse, 2)}</strong></div>`;
  }

  [ss, sn].forEach((el) => el.addEventListener('input', update));
  update();
}

// ============================================================
// Bài 14: Dải tin cậy & Dự báo hồi quy
// ============================================================
function mountLesson14(containerEl, meta) {
  const { stage, controls, readout } = makeShell(containerEl, meta);
  const xs = [2, 3, 4, 5, 6, 7, 8, 9];
  const ys = [3.1, 3.8, 4.9, 5.1, 6.2, 6.7, 7.8, 8.6];
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  const sxy = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0);
  const b = sxy / sxx;
  const a = my - b * mx;
  const sse = xs.reduce((s, x, i) => s + (ys[i] - (a + b * x)) ** 2, 0);
  const s = Math.sqrt(sse / (n - 2));
  const tCrit = tInv(0.975, n - 2);

  controls.innerHTML = `
    <div class="visual-sliders-grid">
      ${controlSlider({ id: 'v14-x0', label: 'Điểm dự báo x₀ (x̄ = 5.5)', min: 1.5, max: 9.5, step: 0.25, value: 5.5, display: '5.50' })}
    </div>
  `;
  const sx0 = controls.querySelector('#v14-x0');

  function update() {
    const x0 = Number(sx0.value);
    controls.querySelector('[data-val-for="v14-x0"]').textContent = fmt(x0, 2);

    const mapX = (x) => 52 + ((x - 1) / 9) * 484;
    const mapY = (y) => 182 - ((y - 1) / 10) * 158;

    const upper = [];
    const lower = [];
    for (let i = 0; i <= 40; i++) {
      const x = 1.5 + (8 * i) / 40;
      const yh = a + b * x;
      const me = tCrit * s * Math.sqrt(1 / n + ((x - mx) ** 2) / sxx);
      upper.push(`${mapX(x).toFixed(1)},${mapY(yh + me).toFixed(1)}`);
      lower.unshift(`${mapX(x).toFixed(1)},${mapY(yh - me).toFixed(1)}`);
    }

    const y0 = a + b * x0;
    const meMean = tCrit * s * Math.sqrt(1 / n + ((x0 - mx) ** 2) / sxx);
    const mePred = tCrit * s * Math.sqrt(1 + 1 / n + ((x0 - mx) ** 2) / sxx);
    const dots = xs.map((x, i) => `<circle cx="${mapX(x).toFixed(1)}" cy="${mapY(ys[i]).toFixed(1)}" r="4" fill="var(--text-secondary)"></circle>`).join('');

    stage.innerHTML = `
      <svg class="visual-svg" viewBox="0 0 580 206" role="img" aria-label="Dải tin cậy hồi quy">
        <polygon points="${upper.join(' ')} ${lower.join(' ')}" fill="var(--accent-primary-soft)"></polygon>
        <line x1="${mapX(1.5).toFixed(1)}" y1="${mapY(a + b * 1.5).toFixed(1)}" x2="${mapX(9.5).toFixed(1)}" y2="${mapY(a + b * 9.5).toFixed(1)}" stroke="var(--accent-primary)" stroke-width="2.5"></line>
        ${dots}
        <line x1="${mapX(x0).toFixed(1)}" y1="${mapY(y0 - mePred).toFixed(1)}" x2="${mapX(x0).toFixed(1)}" y2="${mapY(y0 + mePred).toFixed(1)}" stroke="var(--accent-game)" stroke-width="3"></line>
        <line x1="${mapX(x0).toFixed(1)}" y1="${mapY(y0 - meMean).toFixed(1)}" x2="${mapX(x0).toFixed(1)}" y2="${mapY(y0 + meMean).toFixed(1)}" stroke="var(--color-info)" stroke-width="6"></line>
        <circle cx="${mapX(x0).toFixed(1)}" cy="${mapY(y0).toFixed(1)}" r="5" fill="var(--accent-game)"></circle>
        <text x="${mapX(x0).toFixed(1)}" y="198" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--accent-game)">x₀=${fmt(x0, 2)}</text>
      </svg>
    `;
    readout.innerHTML = `<div class="visual-formula mono">ŷ(${fmt(x0, 2)}) = <strong>${fmt(y0, 2)}</strong> | KTC TB: ±${fmt(meMean, 2)} | KTC Dự báo: ±${fmt(mePred, 2)}</div>`;
  }

  sx0.addEventListener('input', update);
  update();
}

const MOUNTERS = {
  1: mountLesson1,
  2: mountLesson2,
  3: mountLesson3,
  4: mountLesson4,
  5: mountLesson5,
  6: mountLesson6,
  7: mountLesson7,
  8: mountLesson8,
  9: mountLesson9,
  10: mountLesson10,
  11: mountLesson11,
  12: mountLesson12,
  13: mountLesson13,
  14: mountLesson14
};

export function mountLessonVisual(lessonId, containerEl) {
  const id = Number(lessonId);
  const meta = getVisualMeta(id);
  const fn = MOUNTERS[id];
  if (!meta || !fn || !containerEl) return false;
  fn(containerEl, meta);
  return true;
}
