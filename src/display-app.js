// display-app.js — '디스플레이 계산기' 탭의 화면 동작. (DEC-205)
// ─────────────────────────────────────────────────────────────────────────────
// LED 설계(app.js)와 **따로** 돈다. 계산은 display-calc.js 를 부르기만 하고, 제품 자료는
//   signage-data.js 를 읽기만 한다. LED 설계의 저장값은 '가져오기' 때 읽기만 하고 쓰지 않는다.
// ─────────────────────────────────────────────────────────────────────────────
import { screenFromInches, diagonalInches, defaultSeatSpan, viewChecks, viewRanges } from './display-calc.js?v=507';
import { SIGNAGE_MODELS } from './signage-data.js?v=276';

const $ = s => document.querySelector(s);
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('ko-KR', { maximumFractionDigits: d });
const m2 = mm => fmt(mm / 1000, 2);

const STATE_KEY = 'svtled_display_v1';     // 이 탭의 입력값(새로 고쳐도 남게)
const LED_LAST_KEY = 'svtled_last_v1';     // LED 설계의 마지막 상태 — **읽기만** 한다
const FIELDS = ['dcRoomW', 'dcCeiling', 'dcNear', 'dcFar', 'dcEye', 'dcSeatSpan', 'dcKind', 'dcModel',
  'dcInches', 'dcAspect', 'dcLedW', 'dcLedH', 'dcBottom'];

const STANDALONE = SIGNAGE_MODELS.filter(m => m.category === 'standalone_signage'
  && m.physical.widthMm != null && m.physical.heightMm != null);
const inchOf = m => (m.model && /(\d+)/.test(m.model)) ? parseInt(m.model.match(/(\d+)/)[1], 10)
  : (m.display?.screenSizeCm != null ? Math.round(m.display.screenSizeCm / 2.54) : null);

/** 지금 고른 화면 — { w, h, title, kindLabel, inch, res } (mm). 정할 수 없으면 null. */
function currentScreen() {
  const kind = $('#dcKind').value;
  if (kind === 'signage') {
    const m = STANDALONE.find(x => x.modelCode === $('#dcModel').value) || STANDALONE[0];
    if (!m) return null;
    const r = m.display?.resolution;
    return { w: m.physical.widthMm, h: m.physical.heightMm, inch: inchOf(m), kindLabel: '삼성 사이니지',
      title: `${m.model} · ${inchOf(m)}인치`, res: r?.width ? `${fmt(r.width)} × ${fmt(r.height)}` : null };
  }
  if (kind === 'inch') {
    const inches = num($('#dcInches').value), s = screenFromInches(inches, $('#dcAspect').value);
    if (!s) return null;
    return { ...s, inch: inches, kindLabel: 'TV · 모니터', title: `${fmt(inches, 1)}인치 · ${$('#dcAspect').value}`, res: null };
  }
  const w = num($('#dcLedW').value), h = num($('#dcLedH').value);
  if (!(w > 0 && h > 0)) return null;
  return { w, h, inch: diagonalInches(w, h), kindLabel: 'LED', title: `LED ${fmt(w)} × ${fmt(h)} mm`, res: null };
}

function render() {
  for (const [id, kind] of [['#dcKindSignage', 'signage'], ['#dcKindInch', 'inch'], ['#dcKindLed', 'led']]) {
    $(id).hidden = $('#dcKind').value !== kind;
  }
  const roomW = num($('#dcRoomW').value) * 1000;
  const spanIn = $('#dcSeatSpan').value.trim();
  const seatSpan = spanIn === '' ? defaultSeatSpan(roomW) : num(spanIn) * 1000;
  $('#dcSeatSpan').placeholder = `자동 ${m2(defaultSeatSpan(roomW))}`;
  const scr = currentScreen();
  const near = num($('#dcNear').value) * 1000, far = num($('#dcFar').value) * 1000;
  const bottom = num($('#dcBottom').value);
  const res = viewChecks({
    screenW: scr?.w, screenH: scr?.h, bottom, ceiling: num($('#dcCeiling').value) * 1000,
    near, far, eye: num($('#dcEye').value) * 1000, seatSpan,
  });
  const err = $('#dcError'), list = $('#dcChecks'), score = $('#dcScore');
  $('#dcTitle').textContent = scr ? scr.title : '—';
  if (!res.ok) {
    err.hidden = false; err.textContent = res.error;
    list.innerHTML = ''; score.innerHTML = ''; $('#dcMetrics').innerHTML = ''; $('#dcSummary').innerHTML = '';
    return;
  }
  err.hidden = true;
  score.innerHTML = `<b>${res.passed}</b><span>/ ${res.checks.length} 충족</span>`;
  list.innerHTML = res.checks.map(c => `<li class="dcCheck ${c.pass ? 'ok' : 'warn'}" data-check="${c.id}">`
    + `<span class="dcPill">${c.pass ? '충족' : '확인 필요'}</span>`
    + `<span class="dcCheckTxt"><b>${esc(c.label)}</b><span>${esc(c.detail)}</span></span></li>`).join('');

  const top = res.values.top, rg = viewRanges({ screenH: scr.h, near, far, roomW });
  const metric = (k, v, u) => `<div class="metric"><div class="k">${k}</div><div class="v">${v}<span class="u">${u}</span></div></div>`;
  $('#dcMetrics').innerHTML =
    metric('화면 크기', `${m2(scr.w)} × ${m2(scr.h)}`, 'm')
    + metric('대각', scr.inch != null ? fmt(scr.inch, 1) : '—', '인치')
    + metric('화면 위끝', m2(top), 'm')
    + metric('권장 자리', `${m2(rg.recNear)} ~ ${m2(rg.recFar)}`, 'm');
  const lines = [
    `${esc(scr.kindLabel)} ${esc(scr.title)} · 가로 ${m2(scr.w)} × 세로 ${m2(scr.h)} m${scr.res ? ` · ${esc(scr.res)}` : ''}`,
    `설치 높이: 하단 ${m2(bottom)} m · 상단 ${m2(top)} m`,
    `권장 자리: 화면에서 ${m2(rg.recNear)} ~ ${m2(rg.recFar)} m · 맨 앞 ${m2(near)} m · 맨 뒤 ${m2(far)} m`,
    `좌우 폭(편한 45° / 볼 수 있는 60°): 맨 앞 ±${m2(rg.front.comfort)} / ±${m2(rg.front.view)} m · 맨 뒤 ±${m2(rg.back.comfort)} / ±${m2(rg.back.view)} m`,
  ];
  $('#dcSummary').innerHTML = lines.map((t, i) => `<li><i>(${i + 1})</i><span>${t}</span></li>`).join('');
}

function saveState() {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(Object.fromEntries(FIELDS.map(id => [id, $('#' + id).value])))); } catch { /* 비공개 창 */ }
}
function restoreState() {
  try {
    const s = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
    if (!s || typeof s !== 'object') return;
    for (const id of FIELDS) {
      const el = $('#' + id);
      if (!el || typeof s[id] !== 'string') continue;
      if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === s[id])) continue;
      el.value = s[id];
    }
  } catch { /* 저장값이 깨졌으면 기본값으로 */ }
}

/** LED 설계 탭의 마지막 공간 값(가로 · 천장 · 하단 높이)을 가져온다. 읽기만 한다. */
function importFromLed() {
  const note = $('#dcImportNote');
  let s = null;
  try { s = JSON.parse(localStorage.getItem(LED_LAST_KEY) || 'null'); } catch { s = null; }
  if (!s || !(Number(s.spaceW) > 0) || !(Number(s.spaceH) > 0)) {
    note.textContent = '이 브라우저에 저장된 LED 설계가 없습니다. LED 설계 탭을 한 번 열어 주세요.';
    return;
  }
  $('#dcRoomW').value = String(Number(s.spaceW) / 1000);
  $('#dcCeiling').value = String(Number(s.spaceH) / 1000);
  if (Number(s.baseHeight) >= 0) $('#dcBottom').value = String(Math.round(Number(s.baseHeight)));
  note.textContent = `가져왔습니다: 가로 ${m2(s.spaceW)} m · 천장 ${m2(s.spaceH)} m · 하단 ${fmt(s.baseHeight || 0)} mm`;
  saveState(); render();
}

$('#dcModel').innerHTML = STANDALONE.map(m =>
  `<option value="${esc(m.modelCode)}">${esc(m.model)} · ${inchOf(m)}인치</option>`).join('');
$('#dcModel').value = (STANDALONE.find(m => inchOf(m) === 65) || STANDALONE[0])?.modelCode || '';
restoreState();
for (const id of FIELDS) {
  $('#' + id).addEventListener('input', () => { saveState(); render(); });
  $('#' + id).addEventListener('change', () => { saveState(); render(); });
}
$('#dcImport').addEventListener('click', importFromLed);
render();
