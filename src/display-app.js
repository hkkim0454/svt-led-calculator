// display-app.js — '디스플레이 계산기' 탭의 화면 동작. (DEC-205)
// ─────────────────────────────────────────────────────────────────────────────
// LED 설계(app.js)와 **따로** 돈다. 계산은 display-calc.js 를 부르기만 하고, 제품 자료는
//   signage-data.js 를 읽기만 한다. LED 설계의 저장값은 '가져오기' 때 읽기만 하고 쓰지 않는다.
// ─────────────────────────────────────────────────────────────────────────────
import { screenFromInches, diagonalInches, layoutSeatSpan, MEETING_TABLE, MEETING_U, MEETING_LIMIT, meetingTooLong, meetingSeatSpan, NEAR_UNKNOWN_MM, viewChecks, viewRanges, seatInfo, seatBdm, RESOLUTIONS, lcdPixelMm, VIEW_RULES } from './display-calc.js?v=619';
import { sideViewSvg, frontViewSvg, planViewSvg, zoneText, bdmTableHtml, seatViewSpec, seatMove, seatPreset, seatSnap, miniPlanSvg, lookWedge, seatLayout, meetingVOpts, meetingVSpan, vTypeCompareHtml } from './display-views.js?v=619';
import { createSeatView } from './display-3d.js?v=619';
import { slideLayout, judgeSlide, CONTENT_LABEL, JUDGE_LABEL } from './screen-slides.js?v=619';
import { ledSeatSnapshot, ledSeatLayout, ledRoomLabel, LARGE_CONF_LAYOUTS, largeConfLayout } from './display-led-seats.js?v=619';
import { SIGNAGE_MODELS } from './signage-data.js?v=276';

const $ = s => document.querySelector(s);
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('ko-KR', { maximumFractionDigits: d });
const m2 = mm => fmt(mm / 1000, 2);

const STATE_KEY = 'svtled_display_v1';     // 이 탭의 입력값(새로 고쳐도 남게)
const LED_SEATS_KEY = 'svtdc_led_seats_v1'; // '공간 가져오기'를 누른 때의 LED 설계 좌석 배치 값 — 이 탭이 따로 보관한다(DEC-259)
const LED_LAST_KEY = 'svtled_last_v1';     // LED 설계의 마지막 상태 — **읽기만** 한다
const LED_SCREEN_KEY = 'svtled_last_screen_v1';   // LED 설계가 적어 둔 '지금 구성한 화면' 요약 — **읽기만** 한다(DEC-211)
const SUMMARY_KEY = 'svtled_display_summary_v1';   // 기술 근거 탭이 그림에 쓰는 '지금 화면 · 좌석' 요약(DEC-241) — 이 탭이 쓰고 기술 근거는 읽기만 한다
const LEGEND_KEY = 'svtdc_legend_open_v1';   // 상단 보기 범례를 펴 두었는가(DEC-328)
const FIELDS = ['dcRoomW', 'dcRoomD', 'dcCeiling', 'dcNear', 'dcFar', 'dcEye', 'dcSeatSpan', 'dcLayout', 'dcKind', 'dcModel',
  'dcInches', 'dcAspect', 'dcRes', 'dcLedW', 'dcLedH', 'dcLedPitch', 'dcBottom', 'dcVRows', 'dcVPerRow', 'dcVCurve', 'dcVAux', 'dcVAngle', 'dcVAisle', 'dcVType'];

// ── V자형 배치 타입(DEC-319) ─ LED 설계 대회의실과 같은 표(LARGE_CONF_LAYOUTS)를 쓴다 ─────────────
/** 지금 세부 칸 값과 똑같은 배치 타입 이름. 없으면 ''(직접 설정). 바깥 보조석 줄이 있으면 직접 설정이다. */
function vTypeOfFields() {
  if ($('#dcVAux').value !== 'none') return '';
  const cur = { vRows: Number($('#dcVRows').value) || 0, vPerRow: Number($('#dcVPerRow').value) || 0, vCurve: $('#dcVCurve').value,
    vAngle: $('#dcVAngle').value, vAisle: Math.round((Number($('#dcVAisle').value) || 0) * 1000) };
  for (const [id, p] of Object.entries(LARGE_CONF_LAYOUTS)) {
    if (cur.vRows === p.vRows && cur.vPerRow === p.vPerRow && cur.vCurve === p.vCurve && cur.vAngle === p.vAngle && cur.vAisle === p.vAisle) return id;
  }
  return '';
}
/** 배치 타입의 세부 값을 칸에 넣는다. 모르는 값('' = 직접 설정)이면 아무것도 바꾸지 않는다. */
const V_TYPE_LABEL = Object.freeze({ curve4: '곡선 4줄', parallel4: '평행 4줄', curve2: '곡선 2줄' });
function setVTypeFields(id) {
  const p = largeConfLayout(id);
  if (!p.tableShape) return;
  $('#dcVRows').value = String(p.vRows); $('#dcVPerRow').value = String(p.vPerRow); $('#dcVCurve').value = p.vCurve;
  $('#dcVAux').value = 'none'; $('#dcVAngle').value = p.vAngle; $('#dcVAisle').value = p.vAisle > 0 ? String(p.vAisle / 1000) : '';
}
function syncVType() {
  if ($('#dcVType').value && vTypeOfFields() !== $('#dcVType').value) $('#dcVType').value = '';
}

const STANDALONE = SIGNAGE_MODELS.filter(m => m.category === 'standalone_signage'
  && m.physical.widthMm != null && m.physical.heightMm != null);
let applied = null;                         // LED 설계에서 가져온 화면 { kind, name, cols, rows, w, h } — 크기를 손으로 바꾸면 이름표만 사라진다
let ledSeats = null;                        // 가져온 LED 설계 좌석(의자 · 테이블). '좌석 배치'가 'LED 설계와 같게'일 때만 쓴다(DEC-259)
let pick = null;                            // 상단 보기에서 고른 자리 { x, d } (mm). 저장하지 않는다.
/**
 * 사이니지 한 대의 픽셀 간격(mm) — 바깥 크기(베젤 포함)가 아니라, 화면 대각과 해상도의 화면비로 구한 유효 화면 세로 ÷ 세로 해상도.
 *   대각이 자료에 없으면 바깥 세로로 계산한다(베젤만큼 약간 크게 나온다). 해상도가 없으면 null. (DEC-227)
 */
function signagePixelMm(m) {
  const d = m?.display, r = d?.resolution;
  const diagMm = d?.screenSizeCm != null ? d.screenSizeCm * 10 : d?.screenSizeInch != null ? d.screenSizeInch * 25.4 : null;
  return lcdPixelMm({ diagMm, resW: r?.width, resH: r?.height, screenH: m?.physical?.heightMm });
}
const inchOf = m => (m.model && /(\d+)/.test(m.model)) ? parseInt(m.model.match(/(\d+)/)[1], 10)
  : (m.display?.screenSizeCm != null ? Math.round(m.display.screenSizeCm / 2.54) : null);

/** 삼성 규격 인치(16:9)면 그 인치의 대표 모델, 아니면 null (DEC-270). SIZES 는 아래에서 만든다 — 부르는 때에는 이미 있다. */
const specSize = (inches, aspect) => aspect === '16:9' ? (SIZES.find(m => inchOf(m) === inches) || null) : null;
/** 사양서 해상도 → 해상도 칸의 값. 32인치만 FHD 이고 나머지는 UHD(4K)다. */
const specRes = m => m?.display?.resolution?.label === 'FHD' ? 'FHD' : '4K';

/**
 * 지금 고른 화면 — { w, h, title, kindLabel, inch, res, pixelKind, pixelMm, resLabel } (mm). 정할 수 없으면 null.
 *   pixelKind · pixelMm 은 '픽셀이 보이지 않는지' 판정에 쓴다(DEC-227 · DEC-299): LED 는 피치, LCD 는 화면 세로 ÷ 세로 해상도.
 */
function currentScreen() {
  const kind = $('#dcKind').value;
  if (kind === 'signage') {
    // 인치 하나로 정한다(DEC-270) — 삼성 규격 인치를 16:9 로 고르면 사양서의 바깥 크기를, 그 밖에는 대각 길이에서 계산한 크기를 쓴다.
    const inches = num($('#dcInches').value), s = screenFromInches(inches, $('#dcAspect').value);
    if (!s) return null;
    const resKey = RESOLUTIONS[$('#dcRes').value] ? $('#dcRes').value : '4K', rv = RESOLUTIONS[resKey];
    const m = specSize(inches, $('#dcAspect').value), r = m?.display?.resolution;
    if (m) {
      const same = specRes(m) === resKey;   // 해상도가 사양서와 같으면 사양서의 픽셀 간격을, 다르면 고른 해상도로 다시 계산한다
      return { w: m.physical.widthMm, h: m.physical.heightMm, inch: inches, kindLabel: '삼성 사이니지', spec: true,
        title: same ? `${inches}인치` : `${inches}인치 · ${resKey}`, res: same && r?.width ? `${fmt(r.width)} × ${fmt(r.height)}` : null,
        pixelKind: 'lcd', pixelMm: same ? signagePixelMm(m) : s.h / rv[1], resLabel: same ? (r?.label || resKey) : resKey };
    }
    return { ...s, inch: inches, kindLabel: '사이니지', spec: false, title: `${fmt(inches, 1)}인치 · ${$('#dcAspect').value} · ${resKey}`, res: null,
      pixelKind: 'lcd', pixelMm: s.h / rv[1], resLabel: resKey };
  }
  const w = num($('#dcLedW').value), h = num($('#dcLedH').value);
  if (!(w > 0 && h > 0)) return null;
  // 피치는 손으로 넣지 않는다 — 'LED 설계에서 구성한 화면 적용'으로 가져온 값만 쓰고, 없으면 그 판정을 하지 않는다(DEC-266)
  const led = { pixelKind: 'led', pixelMm: Number(applied?.pitch) > 0 ? Number(applied.pitch) : null, resLabel: null };
  // LED 설계에서 가져온 사이니지 비디오월은 LCD 다 — 피치 칸이 아니라 패널의 픽셀 간격으로 판정한다(DEC-227).
  const lcdWall = a => (a && a.kind === 'signage' && a.pixelMm > 0) ? { pixelKind: 'lcd', pixelMm: a.pixelMm, resLabel: a.resLabel || null } : led;
  const a = (applied && applied.w === w && applied.h === h) ? applied : null;   // 가져온 크기 그대로일 때만 이름을 보인다
  if (a) {
    return { w, h, inch: diagonalInches(w, h), kindLabel: a.kind === 'signage' ? '사이니지' : 'LED',
      title: `${a.name}(${fmt(a.cols)}×${fmt(a.rows)}) ${fmt(diagonalInches(w, h))}인치 ${fmt(w)} × ${fmt(h)} mm`, res: null, ...lcdWall(a) };   // 오너 지정 형식(DEC-246)
  }
  return { w, h, inch: diagonalInches(w, h), kindLabel: 'LED', title: `LED ${fmt(diagonalInches(w, h))}인치 ${fmt(w)} × ${fmt(h)} mm`, res: null, ...led };
}

function render() {
  drawnSig = fieldSig();
  for (const [id, kind] of [['#dcKindInch', 'signage'], ['#dcKindLed', 'led']]) {
    $(id).hidden = $('#dcKind').value !== kind;
  }
  // 규격 인치 버튼과 크기 기준 안내(DEC-270) — 어느 크기를 쓰는지 글자로 밝힌다
  { const inches = num($('#dcInches').value), m = specSize(inches, $('#dcAspect').value), s = screenFromInches(inches, $('#dcAspect').value);
    for (const b of $('#dcInchChips').querySelectorAll('[data-inch]')) {
      const on = !!m && Number(b.dataset.inch) === inches; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    }
    $('#dcInchAdvNow').textContent = `${$('#dcAspect').value} · ${$('#dcRes').value}`;   // 접어 둔 칸의 지금 값(DEC-271)
    $('#dcInchNote').textContent = m ? `삼성 사이니지 규격 크기 ${fmt(m.physical.widthMm, 1)} × ${fmt(m.physical.heightMm, 1)} mm(베젤 포함)를 씁니다.`
      : s ? `대각 길이에서 계산한 화면 크기 ${fmt(s.w, 1)} × ${fmt(s.h, 1)} mm 를 씁니다.` : ''; }
  // 피치 안내(DEC-266) — 칸 대신 글자 한 줄. 가져온 값이 있으면 그 값을, 없으면 판정하지 않는다는 사실을 적는다
  $('#dcPitchNote').textContent = Number(applied?.pitch) > 0
    ? `피치 ${applied.pitch} mm — LED 설계에서 가져온 값으로 '픽셀이 보이지 않는지'를 판정합니다(피치 × ${VIEW_RULES.ledNearLabel} m, 삼성 기준 피치 1 mm 당 ${VIEW_RULES.ledNearLabel} m).`
    : applied?.kind === 'signage' ? "LED 설계에서 가져온 사이니지 화면입니다. '픽셀이 보이지 않는지'는 패널의 픽셀 간격으로 판정합니다."
    : "피치 정보가 없어 '픽셀이 보이지 않는지'는 판정하지 않습니다. 'LED 설계에서 구성한 화면 적용'을 누르면 피치가 함께 들어옵니다.";
  const roomW = num($('#dcRoomW').value) * 1000;
  let spanIn = $('#dcSeatSpan').value.trim();
  // 좌석 배치(DEC-248) — 회의실 일자형은 테이블 양옆에 앉으므로, 좌석 폭을 비웠을 때의 자동값이 테이블 기준이다
  const near = num($('#dcNear').value) * 1000, far = num($('#dcFar').value) * 1000;
  syncVType();   // 세부 칸을 손으로 바꿔 배치 타입과 달라지면 '직접 설정'으로 보인다(DEC-319)
  const vOpt = { vRows: $('#dcVRows').value, vPerRow: $('#dcVPerRow').value, vCurve: $('#dcVCurve').value, vAux: $('#dcVAux').value,
    vAngle: $('#dcVAngle').value, vAisle: num($('#dcVAisle').value) * 1000 };   // V자형 옵션(DEC-306 · DEC-309)
  // 일자형 테이블 제한(DEC-313) — 테이블 길이(시청 범위)가 상한을 넘으면 일자형을 고를 수 없고, 골라져 있었다면 U자형으로 바꾼다
  const tooLong = near > 0 && far > near && meetingTooLong(near, far);
  const meetingOpt = $('#dcLayout').querySelector('option[value="meeting"]');
  meetingOpt.disabled = tooLong;
  // 바꿀 때 좌석 폭 입력은 비운다 — 일자형에 넣었던 폭을 U자형이 그대로 물려받지 않게 한다
  if (tooLong && $('#dcLayout').value === 'meeting') { $('#dcLayout').value = 'meetingU'; $('#dcSeatSpan').value = ''; spanIn = ''; pick = null; }
  $('#dcLayoutNote').hidden = !tooLong;
  if (tooLong) $('#dcLayoutNote').textContent = `시청 범위가 ${m2(far - near)}m 로 길어 일자형 테이블(길이 ${m2(MEETING_LIMIT.maxLen)}m 까지)은 쓰지 않습니다. U자형 · V자형 · 교육장 중에서 고르세요. 일자형에서 바꿀 때 좌석 폭은 자동값으로 되돌립니다.`;
  const layout = $('#dcLayout').value;
  // 가져온 공간 타입을 선택지 이름으로 보인다(DEC-328)
  $('#dcLayout').querySelector('option[value="led"]').textContent = ledSeats ? `LED 설계와 같게 · ${ledRoomLabel(ledSeats.type)}` : 'LED 설계와 같게 (공간 가져오기)';
  // V자형은 자동 좌석 폭을 줄 각도 · 통로 폭으로 잰다(DEC-309) — 그 밖은 지금까지와 같다
  const autoSpan = layout === 'meetingV'
    ? Math.min(layoutSeatSpan(layout, roomW), meetingVSpan({ roomW, roomD: num($('#dcRoomD').value) * 1000 || far + 500, near, far, ...vOpt }) || Infinity)
    : layoutSeatSpan(layout, roomW);
  $('#dcVOpts').hidden = layout !== 'meetingV';                // V자형 옵션(DEC-306)
  const vSpanAuto = spanIn === '';
  const spanTyped = spanIn === '' ? autoSpan : num(spanIn) * 1000;
  const seatSpan = layout === 'meeting' ? meetingSeatSpan(spanTyped) : spanTyped;   // 일자형 폭 상한(DEC-313)
  const spanCut = layout === 'meeting' && spanTyped > seatSpan;
  $('#dcSeatSpan').placeholder = `자동 ${m2(autoSpan)}`;
  $('#dcSeatSpanHint').textContent = spanCut
    ? `일자형 테이블은 좌석 폭 ${m2(MEETING_LIMIT.maxSpan)}m 까지입니다. 넣은 값 대신 ${m2(MEETING_LIMIT.maxSpan)}m 로 계산합니다. 더 넓게 앉으려면 U자형이나 V자형을 고르세요.`
    : layout === 'meeting'
    ? `좌석 폭을 비우면 테이블 ${m2(MEETING_TABLE.w)}m 양옆에 앉는 폭(최대 ${m2(MEETING_TABLE.w + 2 * MEETING_TABLE.seatGap)}m)으로 계산합니다. 방이 좁으면 양쪽 벽 여유 0.5m 씩을 뺀 값을 씁니다.`
    : layout === 'meetingU'
    ? `좌석 폭을 비우면 방 가로에서 양쪽 벽 여유 0.5m 씩을 뺀 값(최대 ${m2(MEETING_U.maxW + 2 * MEETING_TABLE.seatGap)}m)으로 계산합니다. LED 설계의 U자형과 똑같은 그림은 'LED 설계에서 공간 가져오기'로 볼 수 있습니다.`
    : layout === 'meetingV'
    ? `좌석 폭을 비우면 고른 줄 각도(한쪽 ${meetingVOpts(vOpt).angle}°)와 가운데 통로 폭으로 가장 바깥 줄의 맨 앞 의자 폭을 잽니다. 숫자를 넣으면 그 폭에 맞춰 줄 각도가 정해집니다.`
    : '좌석 폭을 비우면 방 가로에서 양쪽 벽 여유 0.5m 씩을 뺀 값으로 계산합니다.';
  const scr = currentScreen();
  const bottom = num($('#dcBottom').value);
  const res = viewChecks({
    screenW: scr?.w, screenH: scr?.h, bottom, ceiling: num($('#dcCeiling').value) * 1000,
    near, far, eye: num($('#dcEye').value) * 1000, seatSpan,
    pixelKind: scr?.pixelKind, pixelMm: scr?.pixelMm, resLabel: scr?.resLabel,
  });
  const err = $('#dcError'), list = $('#dcChecks'), score = $('#dcScore');
  $('#dcTitle').textContent = scr ? scr.title : '—';
  if (!res.ok) {
    err.hidden = false; err.textContent = res.error;
    list.innerHTML = ''; score.textContent = ''; $('#dcMetrics').innerHTML = ''; $('#dcSummary').innerHTML = '';
    $('#dcViews').hidden = true;
    return;
  }
  const nearKnown = res.values.nearLimit != null, nearLimit = nearKnown ? res.values.nearLimit : NEAR_UNKNOWN_MM;
  renderViews({ scr, roomW, near, far, bottom, seatSpan, layout, nearLimit, vOpt, vSpanAuto, ceiling: num($('#dcCeiling').value) * 1000, eye: num($('#dcEye').value) * 1000 });
  try {
    localStorage.setItem(SUMMARY_KEY, JSON.stringify({
      screen: { w: scr.w, h: scr.h, pixelKind: scr.pixelKind, pixelMm: scr.pixelMm, title: `${scr.kindLabel} ${scr.title}` }, near, far,
      eye: num($('#dcEye').value) * 1000, bottom,   // 화면 하단 높이 mm — 기술 자료 01 그림의 치수(DEC-249)
    }));
  } catch { /* 비공개 창 */ }
  err.hidden = true;
  score.textContent = `${res.total}가지 중 ${res.passed}가지 충족`;
  score.classList.toggle('ok', res.passed === res.total);
  score.classList.toggle('warn', res.passed !== res.total);
  list.innerHTML = res.checks.map(c => `<li class="dcCheck ${c.skipped ? 'skip' : c.pass ? 'ok' : 'warn'}" data-check="${c.id}">`
    + `<span class="dcPill">${c.skipped ? '판정 안 함' : c.pass ? '충족' : '확인 필요'}</span>`
    + `<span class="dcCheckTxt"><b>${esc(c.label)}</b><span>${esc(c.detail)}</span></span></li>`).join('');

  const top = res.values.top, rg = viewRanges({ screenH: scr.h, near, far, roomW, nearLimit });
  const metric = (k, v, u, hero) => `<div class="metric${hero ? ' hero' : ''}"><div class="k">${k}</div><div class="v">${v}<span class="u">${u}</span></div></div>`;
  $('#dcMetrics').innerHTML =
    metric('화면 크기', `${m2(scr.w)} × ${m2(scr.h)}`, 'm', true)
    + metric('대각', scr.inch != null ? fmt(scr.inch, 1) : '—', '인치')
    + metric('화면 위끝', m2(top), 'm')
    + metric('권장 자리', `${m2(rg.recNear)} ~ ${m2(rg.recFar)}`, 'm');
  const lines = [
    `${esc(scr.kindLabel)} ${esc(scr.title)} · 가로 ${m2(scr.w)} × 세로 ${m2(scr.h)} m${scr.res ? ` · ${esc(scr.res)}` : ''}`,
    `설치 높이: 하단 ${m2(bottom)} m · 상단 ${m2(top)} m`,
    `권장 자리: 화면에서 ${m2(rg.recNear)} ~ ${m2(rg.recFar)} m(가까운 쪽 = 화면 세로 × ${VIEW_RULES.nearHLabel}${nearKnown ? ' 와 픽셀 거리 중 먼 쪽' : ' · 피치 정보가 없어 픽셀 거리는 반영하지 않음'}) · 맨 앞 ${m2(near)} m · 맨 뒤 ${m2(far)} m`,
    `좌우 폭(편한 45° / 볼 수 있는 60°): 맨 앞 ±${m2(rg.front.comfort)} / ±${m2(rg.front.view)} m · 맨 뒤 ±${m2(rg.back.comfort)} / ±${m2(rg.back.view)} m`,
  ];
  $('#dcSummary').innerHTML = lines.map((t, i) => `<li><i>(${i + 1})</i><span>${t}</span></li>`).join('');
}

/** 도면 세 가지와 고른 자리. 그림은 display-views.js 가 만든 SVG 를 그대로 넣는다. */
function renderViews({ scr, roomW, near, far, bottom, seatSpan, layout, nearLimit, ceiling, eye, vOpt, vSpanAuto }) {
  const dIn = num($('#dcRoomD').value) * 1000, roomD = dIn > 0 ? dIn : far + 500;
  const note = $('#dcViewNote'), notes = [];
  if (!(dIn > 0)) notes.push('방 깊이가 비어 있어, 가장 먼 자리보다 0.5 m 깊은 방으로 그렸습니다.');
  else if (far > dIn) notes.push(`가장 먼 자리(${m2(far)} m)가 방 깊이(${m2(dIn)} m)보다 멉니다. 방 깊이나 시청 범위를 확인해 주세요.`);
  if (scr.w > roomW) notes.push(`화면 가로(${m2(scr.w)} m)가 방 가로(${m2(roomW)} m)보다 넓습니다.`);
  note.hidden = !notes.length; note.textContent = notes.join(' ');
  if (pick && (Math.abs(pick.x) > roomW / 2 || pick.d > roomD)) pick = null;      // 방이 줄어 자리가 밖으로 나가면 지운다
  if (layout === 'led' && !ledSeats) notes.push("가져온 좌석이 없어 일자형 회의실로 그렸습니다. 'LED 설계에서 공간 가져오기'를 누르면 LED 설계의 좌석이 그대로 들어옵니다.");
  note.hidden = !notes.length; note.textContent = notes.join(' ');
  const p = { roomW, roomD, ceiling, screenW: scr.w, screenH: scr.h, bottom, near, far, eye, seatSpan, layout, pick, nearLimit, ledSeats, ...vOpt, vSpanAuto };
  if (layout === 'meetingV') {
    const vo = meetingVOpts(p), n = seatLayout(p).chairs.length;
    $('#dcVCompare').innerHTML = vTypeCompareHtml({ ...p, seatSpanCap: layoutSeatSpan(layout, roomW) }, LARGE_CONF_LAYOUTS, V_TYPE_LABEL, $('#dcVType').value);   // DEC-322
    $('#dcVHint').textContent = `지금 그림: 의자 ${n}석${vo.perRow ? ` · 한 줄 ${vo.perRow}석` : ' · 한 줄 인원은 시청 범위 길이에 맞춰 자동'}. 가장 바깥 줄의 맨 앞 의자가 '맨 앞줄 좌석 폭'에 오고, 그 폭 안에 들어가는 추가 열까지만 그립니다.`;
  }
  $('#dcViews').hidden = false;
  $('#dcSide').innerHTML = sideViewSvg(p);
  $('#dcFront').innerHTML = frontViewSvg(p);
  $('#dcPlan').innerHTML = planViewSvg(p);
  $('#dcBdm').innerHTML = bdmTableHtml({ screenH: scr.h, roomD, near, far, roomW, seatSpan });
  renderSeat3d(p);
  const info = pick ? seatInfo({ ...pick, screenW: scr.w, screenH: scr.h, nearLimit }) : null;
  $('#dcPickClear').hidden = !info;
  if (!info) {
    $('#dcPick').innerHTML = '<b>고른 자리</b><div class="dcPickEmpty">도면에서 자리를 누르면 거리와 각도를 보여 줍니다.</div>';
    return;
  }
  const z = zoneText(info.zone), off = Math.abs(info.offset), bdm = seatBdm({ d: info.distance, screenH: scr.h });
  const where = off < 50 ? '화면 가운데 줄' : `가운데에서 ${info.offset < 0 ? '왼쪽' : '오른쪽'}으로 <b>${m2(off)} m</b>`;
  $('#dcPick').innerHTML = `<b>고른 자리</b> <span class="dcTag ${z.tone}">${esc(z.label)}</span>`
    + `<div>화면에서 <b>${m2(info.distance)} m</b> · ${where}</div>`
    + `<div>가운데 기준 각도 <b>${fmt(info.offAxis)}°</b></div>`
    + `<div>화면 가로가 차지하는 각도 <b>${fmt(info.widthAngle)}°</b></div>`
    + (bdm ? `<div>BDM <b>×${fmt(bdm.multiple, 1)}</b> · 화면 세로의 ${fmt(bdm.multiple, 1)}배 거리</div>`
      + `<div>읽히는 글자: 화면 세로의 <b>${fmt(bdm.ehPercent, 1)}%</b> 이상(%EH)</div>` : '');
}

/** 자리에서 본 모습(3D) — 3D 는 처음 그릴 때 한 번만 만든다(DEC-221). */
let seat3d = null;
let seatCtx = null;                          // 지금 3D 의 입력과 자리 — 자리 옮기기 버튼이 쓴다
let seatContent = 'sample', seatJudge = false; // 화면 콘텐츠 · 판정 표시(DEC-293) — 저장하지 않는다
/** 장표 판정 요약 한 줄 — 글자 견본이면 숨긴다 */
function renderSlideJudge(spec, p) {
  const box = $('#dcSlideJudge');
  const j = spec && seatContent !== 'sample' ? judgeSlide(slideLayout(seatContent, p.screenW / p.screenH), { d: spec.seat.d, screenW: p.screenW, screenH: p.screenH }) : null;
  box.hidden = !j;
  if (!j) { box.innerHTML = ''; return; }
  const c = j.count, total = c.ok + c.edge + c.no;
  const verdict = c.no ? `<b class="jNo">${c.no}개 ${JUDGE_LABEL.no}</b>` : c.edge ? `<b class="jEdge">${c.edge}개 ${JUDGE_LABEL.edge}</b>` : `<b class="jOk">모두 ${JUDGE_LABEL.ok}</b>`;
  const tip = j.maxNoPt != null ? ` · ${j.maxNoPt}pt 이하 글자는 이 자리에서 읽기 어렵습니다` : '';
  // 장표 비율(DEC-314) — 16:9 장표는 16:9, 와이드는 지금 화면에 맞춰 늘어난 실제 비율
  const lay = slideLayout(seatContent, p.screenW / p.screenH), ratioTxt = lay && lay.w > 1920 ? `${Math.round(lay.w / 120)}:9` : '16:9';
  box.innerHTML = `${esc(CONTENT_LABEL[seatContent])} ${ratioTxt} 장표 · 이 자리(${m2(spec.seat.d)} m)에서 글자 ${total}개 ${c.no || c.edge ? '중 ' : ''}${verdict}`
    + ` <span class="jCnt"><i class="jOk"></i>${JUDGE_LABEL.ok} ${c.ok} · <i class="jEdge"></i>${JUDGE_LABEL.edge} ${c.edge} · <i class="jNo"></i>${JUDGE_LABEL.no} ${c.no}</span>`
    + `${j.minOkPt != null ? ` · 읽히는 가장 작은 글자 ${j.minOkPt}pt` : ''}${esc(tip)}`;
}
function renderSeat3d(p) {
  const spec = seatViewSpec(p);
  if (!seat3d) seat3d = createSeatView($('#dcSeat3d'));
  seat3d.update(spec);
  seatCtx = spec ? { p, seat: spec.seat } : null;
  renderSlideJudge(spec, p);
  $('#dcMiniPlan').innerHTML = seat3d.ok ? miniPlanSvg(spec) : '';
  seat3d.onLook(drawMiniLook);
  drawMiniLook(seat3d.getLook());
  seat3d.onZoom(drawZoomNote);
  for (const b of $('#dcSeat3dCtl').querySelectorAll('[data-move],[data-preset]')) {
    b.disabled = !seatCtx || !(b.dataset.move ? seatMove(p, spec.seat, b.dataset.move) : seatPreset(p, b.dataset.preset));
  }
  if (!spec) { $('#dcSeat3dWhere').textContent = ''; return; }
  const sd = spec.seat, off = Math.abs(sd.x);
  const where = sd.picked ? `고른 자리 · 화면에서 ${m2(sd.d)} m${off < 50 ? ' · 가운데' : ` · ${sd.x < 0 ? '왼쪽' : '오른쪽'} ${m2(off)} m`}`
    : `${p.layout === 'class' ? '맨 뒷줄 가운데' : '화면에서 가장 먼 자리'}(${m2(sd.d)} m) — 상단 보기나 구석의 작은 평면도에서 자리를 누르거나 아래 버튼으로 옮기면 그 자리에서 봅니다`;
  $('#dcSeat3dWhere').innerHTML = `${esc(where)} · 눈높이 ${m2(spec.camera.y)} m${spec.floor ? `(단 ${m2(spec.floor)} m 포함)` : ''} · 화면 가로 <b>${fmt(spec.info.widthAngle)}°</b> · BDM ×${fmt(sd.d / p.screenH, 1)}`;
}

/** 작은 평면도의 '바라보는 방향' 부채꼴을 지금 시점으로 다시 그린다 — 3D 를 돌릴 때마다 불린다 (DEC-235) */
function drawMiniLook(look) {
  const svg = $('#dcMiniPlan svg'), path = svg?.querySelector('.dvMiniLook');
  if (!path || !seatCtx) return;
  path.setAttribute('d', look ? lookWedge(seatCtx.seat, look.yaw, look.hfov, Number(svg.dataset.r)) : '');
}

/** 상단 보기를 누른 점 → 방 좌표(mm). 방 밖이면 null. */
function pickFromEvent(e) {
  const svg = $('#dcPlan svg');
  if (!svg || !svg.getScreenCTM) return null;
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(svg.getScreenCTM().inverse()), ds = svg.dataset, s = Number(ds.s);
  if (!(s > 0)) return null;
  const x = (q.x - Number(ds.cx)) / s, d = (q.y - Number(ds.oy)) / s;
  if (Math.abs(x) > Number(ds.roomW) / 2 || d <= 0 || d > Number(ds.roomD)) return null;
  return { x: Math.round(x / 50) * 50, d: Math.max(50, Math.round(d / 50) * 50) };
}

function saveState() {
  try { localStorage.setItem(STATE_KEY, JSON.stringify({ ...Object.fromEntries(FIELDS.map(id => [id, $('#' + id).value])), _applied: applied })); } catch { /* 비공개 창 */ }
}
function restoreState() {
  try {
    const s = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
    if (!s || typeof s !== 'object') return;
    const a = s._applied;
    if (a && typeof a.name === 'string' && Number(a.w) > 0 && Number(a.h) > 0) {
      applied = { kind: a.kind === 'signage' ? 'signage' : 'led', name: a.name, cols: Number(a.cols) || 1, rows: Number(a.rows) || 1, w: Number(a.w), h: Number(a.h),
        pixelMm: Number(a.pixelMm) > 0 ? Number(a.pixelMm) : null, resLabel: typeof a.resLabel === 'string' ? a.resLabel : null,
        pitch: Number(a.pitch) > 0 ? Number(a.pitch) : null };
    }
    for (const id of FIELDS) {
      const el = $('#' + id);
      if (!el || typeof s[id] !== 'string') continue;
      if (id === 'dcModel') continue;                                       // 예전 선택은 아래에서 인치로 옮긴다(DEC-270)
      const v = id === 'dcKind' && s[id] === 'inch' ? 'signage' : s[id];    // 'TV · 모니터' 종류는 사이니지 인치와 합쳤다(DEC-270)
      if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === v)) continue;
      el.value = v;
    }
    // 예전에 사이니지를 모델(또는 인치 목록)로 골라 둔 저장값 — 같은 인치 · 16:9 · 사양서 해상도로 이어받는다(DEC-266 → DEC-270)
    const old = s.dcKind === 'signage' && typeof s.dcModel === 'string' && s.dcModel ? STANDALONE.find(x => x.modelCode === s.dcModel) : null;
    if (old) { $('#dcInches').value = String(inchOf(old)); $('#dcAspect').value = '16:9'; $('#dcRes').value = specRes(old); }
  } catch { /* 저장값이 깨졌으면 기본값으로 */ }
}

/** LED 설계 탭의 마지막 공간 값(가로 · 깊이 · 천장 · 하단 높이)을 가져온다. 읽기만 한다. */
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
  // 좌석 배치도 LED 설계의 용도에 맞춘다(DEC-248) — 회의실이면 테이블 모양까지, 그 밖(강의실 · 강당 등)은 교육장
  if (typeof s.roomType === 'string') $('#dcLayout').value = s.roomType === 'meeting' ? (s.roomOpts?.tableShape === 'v' ? 'meetingV' : 'meeting') : 'class';
  if (s.roomType === 'meeting' && s.roomOpts?.tableShape === 'v') {   // V자형 옵션도 이어받는다(DEC-306)
    const ro = s.roomOpts;
    $('#dcVRows').value = String(Math.min(3, Math.max(0, Math.floor(Number(ro.vRows) || 0))));
    $('#dcVPerRow').value = Number(ro.vPerRow) > 0 ? String(Math.min(16, Math.floor(Number(ro.vPerRow)))) : '';
    $('#dcVCurve').value = ro.vCurve === 'curve' ? 'curve' : 'straight';
    $('#dcVAux').value = ro.vAux === 'one' || ro.vAux === 'both' ? ro.vAux : 'none';
    $('#dcVAngle').value = ['0', '5', '10'].includes(String(ro.vAngle)) ? String(ro.vAngle) : '5';   // 줄 각도 · 통로 폭(DEC-309)
    $('#dcVAisle').value = Number(ro.vAisle) > 0 ? String(Math.min(4000, Number(ro.vAisle)) / 1000) : '';
    $('#dcVType').value = vTypeOfFields();   // 배치 타입도 세부 값으로 맞춰 보인다(DEC-319)
  }
  let hasD = Number(s.spaceD) > 0;                         // LED 설계에서 깊이를 비워 두었으면(자동) 지금 값을 그대로 둔다
  if (hasD) $('#dcRoomD').value = String(Number(s.spaceD) / 1000);
  // 회의실 계열 · 강의실이면 좌석을 LED 설계 그대로 가져온다(DEC-259) — 누른 때의 값을 보관하고, 방 깊이와 시청 범위도 실제 좌석에 맞춘다
  const snap = ledSeatSnapshot(s);
  ledSeats = snap ? ledSeatLayout(snap) : null;
  try { localStorage.setItem(LED_SEATS_KEY, JSON.stringify(ledSeats ? snap : null)); } catch { /* 비공개 창 */ }
  let seatNote = '';
  if (ledSeats) {
    const cm = v => String(Math.round(v / 10) / 100);
    $('#dcLayout').value = 'led'; pick = null;
    $('#dcRoomD').value = cm(ledSeats.roomD); hasD = true; s = { ...s, spaceD: ledSeats.roomD };
    $('#dcNear').value = cm(ledSeats.near); $('#dcFar').value = cm(ledSeats.far); $('#dcSeatSpan').value = cm(ledSeats.span);
    seatNote = ` · 공간 타입 ${ledRoomLabel(ledSeats.type)} · 좌석 ${ledSeats.chairs.length}개를 LED 설계 그대로 가져와 시청 범위를 ${cm(ledSeats.near)}~${cm(ledSeats.far)} m, 좌석 폭을 ${cm(ledSeats.span)} m 로 맞췄습니다`;
  } else if (typeof s.roomType === 'string' && s.roomType !== 'meeting') {
    seatNote = ' · LED 설계에 놓인 좌석이 없어 교육장 배치로 그립니다';
  }
  note.textContent = `가져왔습니다: 가로 ${m2(s.spaceW)} m${hasD ? ` · 깊이 ${m2(s.spaceD)} m` : ''} · 천장 ${m2(s.spaceH)} m · 하단 ${fmt(s.baseHeight || 0)} mm${seatNote}`;
  // 공간을 가져오면 LED 설계에서 구성한 화면도 함께 적용한다(DEC-236, 오너 지시 '같이 연동되게').
  //   저장된 화면이 없으면 공간만 가져오고 02 칸은 건드리지 않는다. 화면만 따로 적용하는 버튼은 그대로 있다.
  if (hasLedScreen()) { applyLedScreen(); note.textContent += ' · 구성한 화면도 함께 적용했습니다'; return; }
  saveState(); render();
}

/** 이 브라우저에 LED 설계에서 구성한 화면(크기)이 저장되어 있는가. */
function hasLedScreen() {
  try { const s = JSON.parse(localStorage.getItem(LED_SCREEN_KEY) || 'null'); return !!s && Number(s.w) > 0 && Number(s.h) > 0; } catch { return false; }
}

/** LED 설계 탭에서 지금 구성한 화면(실제 설치 크기 · 하단 높이)을 02 칸에 넣는다. LED 설계의 값은 읽기만 한다. */
function applyLedScreen() {
  const note = $('#dcApplyNote');
  let s = null;
  try { s = JSON.parse(localStorage.getItem(LED_SCREEN_KEY) || 'null'); } catch { s = null; }
  if (!s || !(Number(s.w) > 0) || !(Number(s.h) > 0)) {
    note.textContent = '이 브라우저에 LED 설계에서 구성한 화면이 없습니다. LED 설계 탭을 한 번 열어 주세요.';
    return;
  }
  // 캐비닛 크기에 소수가 있어(예: 806.4mm) 0.1mm 까지 그대로 넣는다 — 반올림해서 크기를 바꾸지 않는다.
  const w = Math.round(Number(s.w) * 10) / 10, h = Math.round(Number(s.h) * 10) / 10;
  const kind = s.kind === 'signage' ? 'signage' : 'led';
  applied = { kind, name: String(s.name || (kind === 'led' ? 'LED' : '사이니지')), cols: Number(s.cols) || 1, rows: Number(s.rows) || 1, w, h,
    pixelMm: null, resLabel: null, pitch: kind === 'led' && Number(s.pitch) > 0 ? Number(s.pitch) : null };
  // 사이니지 비디오월: 패널 한 장의 세로(= 전체 세로 ÷ 단 수)와 바깥 세로가 1mm 안으로 같은 삼성 모델을 찾아 그 픽셀 간격을 쓴다.
  //   찾지 못하면 피치 칸의 값으로 판정하고, 안내 문구로 알린다.
  let wallNote = '';
  if (kind === 'signage') {
    const panelH = Number(s.h) / applied.rows;
    const m = SIGNAGE_MODELS.find(x => x.physical?.heightMm != null && Math.abs(x.physical.heightMm - panelH) <= 1 && signagePixelMm(x));
    if (m) {
      applied.pixelMm = signagePixelMm(m); applied.resLabel = m.display.resolution.label || null;
      wallNote = ` · LCD 패널 픽셀 간격 ${fmt(applied.pixelMm, 3)} mm 로 판정합니다`;
    } else {
      wallNote = " · 패널 해상도를 찾지 못해 '픽셀이 보이지 않는지' 판정은 하지 않습니다";
    }
  }
  $('#dcKind').value = 'led';
  $('#dcLedW').value = String(w); $('#dcLedH').value = String(h);
  if (Number(s.pitch) > 0) $('#dcLedPitch').value = String(Number(s.pitch));     // 가장 가까운 자리 판정에 쓴다(DEC-227)
  if (Number(s.baseHeight) >= 0) $('#dcBottom').value = String(Math.round(Number(s.baseHeight)));
  note.textContent = `적용했습니다: ${applied.name} ${fmt(applied.cols)} × ${fmt(applied.rows)} · ${fmt(w, 1)} × ${fmt(h, 1)} mm`
    + `${Number(s.pitch) > 0 ? ` · 피치 ${s.pitch} mm` : ''} · 하단 ${fmt(s.baseHeight || 0)} mm${wallNote}`;
  saveState(); render();
}

// 사이니지는 인치만 고른다(DEC-266) — 같은 인치의 모델은 바깥 크기와 해상도가 같아 판정이 달라지지 않는다. 인치마다 목록의 첫 모델이 대표다.
//   DEC-270: 인치 목록과 'TV · 모니터' 직접 입력을 합쳤다 — 규격 인치는 버튼으로, 그 밖의 크기는 인치 칸에 직접 넣는다.
const SIZES = [...new Map([...STANDALONE].reverse().map(m => [inchOf(m), m])).values()].sort((a, b) => inchOf(a) - inchOf(b));
$('#dcInchChips').innerHTML = SIZES.map(m => `<button type="button" class="tiny" data-inch="${inchOf(m)}" aria-pressed="false">${inchOf(m)}</button>`).join('');
// 규격 버튼 — 인치를 넣고, 영상비와 해상도를 그 규격의 사양(16:9 · 32인치만 FHD)으로 맞춘다
$('#dcInchChips').addEventListener('click', e => {
  const b = e.target.closest('[data-inch]'); if (!b) return;
  const m = SIZES.find(x => inchOf(x) === Number(b.dataset.inch)); if (!m) return;
  $('#dcInches').value = b.dataset.inch; $('#dcAspect').value = '16:9'; $('#dcRes').value = specRes(m);
  saveState(); render();
});
restoreState();
// 영상비 · 해상도 칸은 접어 둔다(DEC-271). 저장값이 기본(16:9 · 그 인치의 사양 해상도 또는 4K)과 다르면 처음부터 펴서 보인다
{ const m = specSize(num($('#dcInches').value), '16:9');
  $('#dcInchAdv').open = $('#dcAspect').value !== '16:9' || $('#dcRes').value !== (m ? specRes(m) : '4K'); }
try { ledSeats = ledSeatLayout(JSON.parse(localStorage.getItem(LED_SEATS_KEY) || 'null')); } catch { ledSeats = null; }
// 좌석 배치를 바꾸면 고른 자리는 지운다 — 그 자리에 의자가 없을 수 있다(DEC-248)
$('#dcLayout').addEventListener('change', () => { pick = null; });
// V자형 배치 타입(DEC-319) — 고르면 세부 칸을 그 타입 값으로 채운다. 아래 공통 처리기보다 먼저 돌아야 한다.
$('#dcVType').addEventListener('input', () => { setVTypeFields($('#dcVType').value); pick = null; });
// 'change' 는 칸에서 포커스가 빠질 때 다시 온다. 값이 마지막으로 그린 때와 같으면 다시 그리지 않는다 —
//   숫자를 넣고 바로 상단 보기를 누르면, 누르는 사이에 도면이 새로 그려져 첫 클릭이 사라지던 문제(DEC-220).
const fieldSig = () => FIELDS.map(id => $('#' + id).value).join('|');
let drawnSig = null;
for (const id of FIELDS) {
  $('#' + id).addEventListener('input', () => { saveState(); render(); });
  $('#' + id).addEventListener('change', () => { if (fieldSig() === drawnSig) return; saveState(); render(); });
}
$('#dcImport').addEventListener('click', importFromLed);
$('#dcApplyLed').addEventListener('click', applyLedScreen);

// 단계 바로가기 — LED 설계 탭(app.js initStepNav)과 같은 규칙: 누르면 그 카드로 가고, 화면 위쪽에 가장 가까운 카드를 켠다.
(function initStepNav() {
  const nav = $('#dcStepNav'); if (!nav) return;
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
})();
// 도면 범례(DEC-328) — 처음에는 접혀 있고, 마지막에 펴거나 접은 상태를 이 브라우저가 기억한다
try { $('#dcLegendBox').open = localStorage.getItem(LEGEND_KEY) === '1'; } catch { /* 비공개 창 */ }
$('#dcLegendBox').addEventListener('toggle', () => { try { localStorage.setItem(LEGEND_KEY, $('#dcLegendBox').open ? '1' : '0'); } catch { /* 비공개 창 */ } });
$('#dcPlan').addEventListener('click', e => { const p = pickFromEvent(e); if (p) { pick = p; render(); } });
$('#dcPickClear').addEventListener('click', () => { pick = null; render(); });
$('#dcSeat3dReset').addEventListener('click', () => seat3d?.reset());
// 확대 · 축소한 동안에는 '실제 크기 아님'을 반드시 보인다 — 글자가 실제보다 크게(작게) 보이면 %EH 판단이 틀어진다 (DEC-250)
function drawZoomNote(z) {
  const off = Math.abs(z - 1) < 1e-6;
  $('#dcZoomNote').hidden = off;
  if (!off) $('#dcZoomTxt').textContent = `${z > 1 ? '확대' : '축소'} ×${fmt(z, z < 1 ? 2 : 1)} · 실제 크기 아님`;
}
$('#dcZoomReset').addEventListener('click', () => seat3d?.resetZoom());
// 작은 평면도 접고 펴기 — 좁은 화면(휴대폰)은 접힌 채로 시작한다. 고른 상태는 저장하지 않는다 (DEC-245)
function setMiniFold(off) {
  $('#dcMiniPlan').parentElement.classList.toggle('miniOff', off);
  const b = $('#dcMiniFold'); b.textContent = off ? '평면도 보기' : '평면도 접기'; b.setAttribute('aria-expanded', String(!off));
}
$('#dcMiniFold').addEventListener('click', () => setMiniFold(!$('#dcMiniPlan').parentElement.classList.contains('miniOff')));
setMiniFold(window.matchMedia?.('(max-width: 640px)').matches ?? false);
// 작은 평면도를 누르면 가장 가까운 의자로 옮겨 앉는다 — viewBox 가 mm 그대로라 SVG 좌표 = 방 좌표 (DEC-233)
$('#dcMiniPlan').addEventListener('click', e => {
  const svg = $('#dcMiniPlan svg');
  if (!svg || !seatCtx || !svg.getScreenCTM) return;
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(svg.getScreenCTM().inverse());
  const next = seatSnap(seatCtx.p, { x: q.x, d: q.y });
  if (next) { pick = next; render(); }
});
// 3D 조작 — 자리 옮기기 · 바로 가기는 '고른 자리'를 바꾼다(상단 보기 · 부채꼴에도 그대로 보인다). (DEC-232)
$('#dcSeat3dCtl').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled || !seatCtx) return;
  const { move, preset, tilt, people, screen } = b.dataset;
  const { sample, content, judge } = b.dataset;
  if (content) {                               // 화면 콘텐츠 — 글자 견본 · 보고서 · 키노트 · 대시보드 (DEC-293)
    seatContent = content;
    for (const x of $('#dcSeat3dContent').querySelectorAll('button')) { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }
    for (const g of $('#dcSeat3dCtl').querySelectorAll('[data-only="sample"]')) g.hidden = content !== 'sample';
    $('#dcSeat3dJudgeGrp').hidden = content === 'sample';
    seat3d?.setContent(content); renderSlideJudge(seatViewSpec(seatCtx.p), seatCtx.p); return;
  }
  if (judge) {                                 // 판정 표시 켬 · 끔
    seatJudge = judge === 'on';
    for (const x of $('#dcSeat3dJudge').querySelectorAll('button')) x.classList.toggle('on', x === b);
    seat3d?.setJudge(seatJudge); return;
  }
  if (tilt) { seat3d?.tilt(Number(tilt)); return; }
  if (people) {
    for (const x of $('#dcSeat3dPeople').querySelectorAll('button')) x.classList.toggle('on', x === b);
    seat3d?.setPeople(people); return;
  }
  if (screen) {                                // 화면 바탕 — 어두운 · 밝은 (DEC-239)
    for (const x of $('#dcSeat3dScreen').querySelectorAll('button')) x.classList.toggle('on', x === b);
    seat3d?.setScreen(screen); return;
  }
  if (sample) {                                // 글자 견본 — 글꼴 크기(pt) · %EH (DEC-253)
    for (const x of $('#dcSeat3dSample').querySelectorAll('button')) x.classList.toggle('on', x === b);
    seat3d?.setSample(sample); return;
  }
  const next = move ? seatMove(seatCtx.p, seatCtx.seat, move) : preset ? seatPreset(seatCtx.p, preset) : null;
  if (next) { pick = next; render(); }
});
render();
