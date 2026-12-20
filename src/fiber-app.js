// 광 손실 예산 탭(fiber.html) 화면 컨트롤러 — DEC-279.
// 계산은 fiber-loss.js 만 호출한다(공식을 여기에 다시 쓰지 않는다). 다른 탭의 저장값은 읽지도 쓰지도 않는다.
import {
  FIBER_GRADES, WAVELENGTHS, LOSS_RULES, TYPICAL_ATT, GUIDE_EXAMPLE,
  gradeMode, defaultAttenuation, linkLoss, maxLength, measuredDiff, round2,
} from './fiber-loss.js?v=606';

const STATE_KEY = 'svtled_fiber_v1'; // 이 탭의 입력값(새로 고쳐도 남게)
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (v, d = 2) => (v === null || v === undefined || !Number.isFinite(v)) ? '—' : v.toFixed(d);
const fmtM = v => (v === null || v === undefined) ? '—' : (v === Infinity ? '제한 없음' : `${Math.round(v).toLocaleString('ko-KR')} m`);

const VERDICT = { pass: '합격', low: '여유 부족', fail: '불가', invalid: '입력 확인' };
const WARN = {
  distance: '장비 최대 거리를 넘습니다. 손실이 남아도 대역폭 때문에 동작하지 않을 수 있습니다.',
  overload: '수신 세기가 수신기 최대 입력을 넘습니다. 광 감쇠기가 필요합니다.',
};
const ERR = { grade: '광섬유 등급', wl: '파장', att: '감쇠', length: '길이', count: '커넥터 · 접속 수', budget: '손실 예산(송신 출력 · 수신 감도)' };
const GRADE_LABEL = g => `${g} · ${FIBER_GRADES[g].mode === 'MM' ? '멀티모드' : '싱글모드'}${FIBER_GRADES[g].legacy ? ' (구형)' : ''}`;

const blankSeg = n => ({
  name: `구간 ${n}`, grade: 'OS2', wl: 1310, lengthM: 300, connectors: 2, splices: 0, spliceType: 'fusion',
  budgetMode: 'power', txDbm: '', rxDbm: '', budgetDb: '', attOverride: '', maxDistM: '', rxMaxDbm: '', measured: '',
});
const exampleSeg = () => ({ ...GUIDE_EXAMPLE, budgetDb: '', maxDistM: '', rxMaxDbm: '', measured: '' });

let segs = load();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
    if (Array.isArray(s) && s.length) return s.map(x => ({ ...blankSeg(1), ...x }));
  } catch { /* 저장값이 깨졌으면 처음 상태로 */ }
  return [exampleSeg()];
}
function save() { try { localStorage.setItem(STATE_KEY, JSON.stringify(segs)); } catch { /* 비공개 창 */ } }

// ── 01 구간 입력 ──────────────────────────────────────────────
function opt(v, label, cur) { return `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`; }
function wlOptions(s) { return WAVELENGTHS[gradeMode(s.grade) ?? 'SM'].map(w => opt(w, `${w} nm`, s.wl)).join(''); }
function numField(i, key, label, s, attrs = '') {
  return `<label class="field"><span class="lab">${label}</span><input type="number" data-i="${i}" data-k="${key}" value="${esc(s[key])}" ${attrs}/></label>`;
}

function segHtml(s, i) {
  const std = defaultAttenuation(s.grade, s.wl);
  const power = s.budgetMode !== 'direct';
  return `<div class="fbSeg" data-seg="${i}">
    <div class="fbSegHead">
      <input type="text" class="fbName" data-i="${i}" data-k="name" value="${esc(s.name)}" aria-label="구간 이름"/>
      <button type="button" class="tiny fbDel" data-del="${i}"${segs.length < 2 ? ' disabled' : ''}>삭제</button>
    </div>
    <div class="fbGrid">
      <div class="fbBox">
        <div class="fbBoxT">장비 · 손실 예산</div>
        <label class="field"><span class="lab">입력 방식</span><select data-i="${i}" data-k="budgetMode">
          ${opt('power', '송신 출력 · 수신 감도 (dBm)', s.budgetMode)}${opt('direct', '손실 예산 직접 입력 (dB)', s.budgetMode)}</select></label>
        <div class="two"${power ? '' : ' hidden'}>
          ${numField(i, 'txDbm', '송신 출력 (dBm)', s, 'step="0.1"')}
          ${numField(i, 'rxDbm', '수신 감도 (dBm)', s, 'step="0.1"')}
        </div>
        <div${power ? ' hidden' : ''}>${numField(i, 'budgetDb', '손실 예산 (dB)', s, 'step="0.1" min="0"')}</div>
        <div class="two">
          ${numField(i, 'maxDistM', '장비 최대 거리 (m, 선택)', s, 'step="10" min="0" placeholder="없음"')}
          <div${power ? '' : ' hidden'}>${numField(i, 'rxMaxDbm', '수신 최대 입력 (dBm, 선택)', s, 'step="0.1" placeholder="없음"')}</div>
        </div>
      </div>
      <div class="fbBox">
        <div class="fbBoxT">광섬유</div>
        <div class="two">
          <label class="field"><span class="lab">등급</span><select data-i="${i}" data-k="grade">${Object.keys(FIBER_GRADES).map(g => opt(g, GRADE_LABEL(g), s.grade)).join('')}</select></label>
          <label class="field"><span class="lab">파장</span><select data-i="${i}" data-k="wl">${wlOptions(s)}</select></label>
        </div>
        <div class="two">
          ${numField(i, 'lengthM', '길이 (m)', s, 'step="10" min="0"')}
          ${numField(i, 'attOverride', '감쇠 직접 입력 (dB/km)', s, `step="0.1" min="0" placeholder="표준 ${std ?? '—'}"`)}
        </div>
      </div>
      <div class="fbBox">
        <div class="fbBoxT">커넥터 · 접속</div>
        <div class="two">
          ${numField(i, 'connectors', '커넥터 쌍 수', s, 'step="1" min="0"')}
          ${numField(i, 'splices', '접속 수', s, 'step="1" min="0"')}
        </div>
        <label class="field"><span class="lab">접속 방식</span><select data-i="${i}" data-k="spliceType">
          ${opt('fusion', `융착 (${LOSS_RULES.splice.fusion} dB)`, s.spliceType)}${opt('mechanical', `기계식 (${LOSS_RULES.splice.mechanical} dB)`, s.spliceType)}</select></label>
      </div>
    </div>
    <div class="fbRes" data-res="${i}"></div>
  </div>`;
}

function resHtml(s) {
  const r = linkLoss(s);
  if (r.errors.length) {
    return `<div class="fbResRow"><span class="fbV invalid">${VERDICT.invalid}</span><span class="fbMsg">${esc(r.errors.map(e => ERR[e]).join(' · '))} 값을 넣어 주세요.</span></div>`;
  }
  const cell = (k, v, u = 'dB', cls = '') => `<div class="fbCell${cls}"><span>${k}</span><b>${v}<small>${u}</small></b></div>`;
  const att = `${fmt(r.att, 2)} dB/km${r.attSource === 'override' ? ' 직접' : ' 표준'}`;
  const warns = r.warnings.map(w => `<li>${esc(WARN[w])}</li>`).join('');
  return `<div class="fbCells">
      ${cell('손실 예산', fmt(r.budget))}
      ${cell('광섬유', fmt(r.fiber), 'dB', ' sub')}
      ${cell('커넥터', fmt(r.connLoss), 'dB', ' sub')}
      ${cell('접속', fmt(r.spliceLoss), 'dB', ' sub')}
      ${cell('링크 손실', fmt(r.link))}
      ${cell('여유', fmt(r.margin), 'dB', ` big ${r.verdict}`)}
    </div>
    <div class="fbResRow"><span class="fbV ${r.verdict}">${VERDICT[r.verdict]}</span>
      <span class="fbMsg">감쇠 ${esc(att)} · 길이 ${fmt(r.lengthM / 1000, 3)} km${r.rxPower !== null ? ` · 수신 세기 ${fmt(r.rxPower)} dBm` : ''}</span></div>
    ${warns ? `<ul class="fbWarn">${warns}</ul>` : ''}`;
}

function renderSegs() {
  $('#fbSegs').innerHTML = segs.map(segHtml).join('');
  refresh();
}

// ── 02 · 03 표 ────────────────────────────────────────────────
function refresh() {
  segs.forEach((s, i) => { const el = document.querySelector(`[data-res="${i}"]`); if (el) el.innerHTML = resHtml(s); });

  $('#fbMaxRows').innerHTML = segs.map(s => {
    const r = linkLoss(s), m = maxLength(s);
    const over = m.applied !== null && r.lengthM !== null && r.lengthM > m.applied;
    return `<tr><td class="name">${esc(s.name)}</td><td>${fmt(r.att)}</td><td>${fmtM(m.byLoss)}</td><td>${m.byDevice === null ? '—' : fmtM(m.byDevice)}</td>
      <td class="${m.applied === null ? '' : 'fbStrong'}">${fmtM(m.applied)}${m.applied === null ? '' : ` <small>${m.limit === 'device' ? '장비 기준' : '손실 기준'}</small>`}</td>
      <td class="${over ? 'fbBad' : ''}">${r.lengthM === null ? '—' : fmtM(r.lengthM)}</td></tr>`;
  }).join('');

  // 측정 입력 칸은 다시 그리지 않는다(입력 중 커서가 사라지지 않게). 행 수가 바뀔 때만 새로 만든다.
  const body = $('#fbMeasRows');
  if (body.children.length !== segs.length) {
    body.innerHTML = segs.map((s, i) => `<tr data-meas="${i}"><td class="name"></td><td class="c"></td>
      <td><input type="number" class="fbMeasIn" data-i="${i}" data-k="measured" step="0.01" min="0" value="${esc(s.measured)}" aria-label="측정 링크 손실 (dB)"/></td>
      <td class="d"></td><td class="m"></td></tr>`).join('');
  }
  segs.forEach((s, i) => {
    const tr = body.querySelector(`[data-meas="${i}"]`); if (!tr) return;
    const r = linkLoss(s);
    const diff = measuredDiff(r.link, s.measured);
    const mMargin = (diff === null || r.budget === null) ? null : round2(r.budget - Number(s.measured));
    tr.querySelector('.name').textContent = s.name;
    tr.querySelector('.c').textContent = r.link === null ? '—' : `${fmt(r.link)} dB`;
    const d = tr.querySelector('.d');
    d.textContent = diff === null ? '—' : `${diff > 0 ? '+' : ''}${fmt(diff)} dB`;
    d.className = 'd' + (diff !== null && diff > 0 ? ' fbWarnTxt' : '');
    tr.querySelector('.m').textContent = mMargin === null ? '—' : `${fmt(mMargin)} dB`;
  });
  save();
}

// ── 04 기본값 표 ───────────────────────────────────────────────
function renderDefaults() {
  $('#fbGradeRows').innerHTML = Object.entries(FIBER_GRADES).flatMap(([g, d]) => Object.entries(d.att).map(([wl, v], k) => {
    const t = TYPICAL_ATT[d.mode][wl];
    // 행마다 등급을 다시 적는다(행 합치기를 쓰면 공용 표의 첫 칸 정렬이 둘째 행에서 어긋난다).
    return `<tr${k ? ' class="fbSub"' : ''}><td class="name">${g}${d.legacy ? ' <small>구형</small>' : ''}</td><td>${d.mode === 'MM' ? '멀티모드' : '싱글모드'}</td><td>${d.core}</td>
      <td>${wl} nm</td><td>${v.toFixed(1)}</td><td>${t ? `${t[0].toFixed(1)} ~ ${t[1].toFixed(1)}` : '—'}</td></tr>`;
  })).join('');
  const R = LOSS_RULES;
  $('#fbRuleRows').innerHTML = [
    ['커넥터 한 쌍', `${R.connectorPair.MM} dB`, `${R.connectorPair.SM} dB`],
    ['융착 접속 한 곳', `${R.splice.fusion} dB`, `${R.splice.fusion} dB`],
    ['기계식 접속 한 곳', `${R.splice.mechanical} dB`, `${R.splice.mechanical} dB`],
    ['권장 여유', `${R.margin} dB`, `${R.margin} dB`],
  ].map(([a, b, c]) => `<tr><td class="name">${a}</td><td>${b}</td><td>${c}</td></tr>`).join('');
}

// ── 입력 처리 ─────────────────────────────────────────────────
function onInput(e) {
  const el = e.target.closest('[data-k]'); if (!el) return;
  const i = Number(el.dataset.i), k = el.dataset.k, s = segs[i]; if (!s) return;
  s[k] = el.type === 'number' ? el.value : (k === 'wl' ? Number(el.value) : el.value);
  if (k === 'grade') {
    // 모드가 바뀌면 그 모드의 첫 파장으로 맞춘다(멀티모드 850 nm · 싱글모드 1310 nm).
    const ws = WAVELENGTHS[gradeMode(s.grade)];
    if (!ws.includes(Number(s.wl))) s.wl = ws[0];
  }
  if (k === 'grade' || k === 'wl' || k === 'budgetMode') {
    const box = document.querySelector(`[data-seg="${i}"]`);
    box.outerHTML = segHtml(s, i);
  }
  refresh();
}

function init() {
  renderDefaults();
  renderSegs();
  const root = document.querySelector('.fbMain');
  root.addEventListener('input', e => { if (e.target.tagName !== 'SELECT') onInput(e); });
  root.addEventListener('change', e => { if (e.target.tagName === 'SELECT') onInput(e); });
  $('#fbSegs').addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b || segs.length < 2) return;
    segs.splice(Number(b.dataset.del), 1);
    $('#fbMeasRows').innerHTML = '';
    renderSegs();
    $('#fbStatus').textContent = '구간을 삭제했습니다.';
  });
  $('#fbAdd').addEventListener('click', () => {
    segs.push(blankSeg(segs.length + 1));
    renderSegs();
    $('#fbStatus').textContent = '구간을 추가했습니다. 장비의 송신 출력 · 수신 감도를 넣어 주세요.';
    document.querySelector(`[data-seg="${segs.length - 1}"] .fbName`)?.focus();
  });
  $('#fbReset').addEventListener('click', () => {
    segs = [exampleSeg()];
    $('#fbMeasRows').innerHTML = '';
    renderSegs();
    $('#fbStatus').textContent = '원서 예시 한 구간으로 되돌렸습니다.';
  });

  // 단계 바로가기 — 다른 탭과 같은 동작(누르면 그 카드로 이동, 스크롤하면 지금 카드 표시).
  const nav = $('#fbStepNav');
  nav.addEventListener('click', e => {
    const b = e.target.closest('[data-stepgo]'); if (!b) return;
    document.querySelector(`.card[data-step="${b.dataset.stepgo}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  let raf = 0;
  const mark = () => {
    raf = 0;
    const top = nav.getBoundingClientRect().bottom;
    let best = null, bestD = Infinity;
    for (const c of document.querySelectorAll('.card[data-step]')) {
      const r = c.getBoundingClientRect();
      if (r.bottom < top + 60 || r.top > window.innerHeight) continue;
      const d = Math.abs(r.top - top);
      if (d < bestD - 1) { best = c; bestD = d; }
    }
    for (const b of nav.querySelectorAll('[data-stepgo]')) b.classList.toggle('on', b.dataset.stepgo === best?.dataset.step);
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(mark); };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  mark();
}

init();
