// theory-figures.js — '기술 근거' 탭(theory.html)의 그림. (DEC-238)
// ─────────────────────────────────────────────────────────────────────────────
// 그림만 그린다(SVG 문자열). 숫자는 손으로 적지 않고 계산 모듈의 상수와 모델 자료에서 구한다 —
//   디스플레이 계산기 판정(VIEW_RULES) · BDM 기준선(BDM_GUIDES) · 삼성 실측 모델(MP012F) · 1분각 상수.
//   그래서 계산 규칙이 바뀌면 그림의 숫자도 함께 바뀐다(CLAUDE.md 규칙 1). DOM 없이 Node 에서도 돈다.
// 색은 theory.css 의 클래스(.tf…)가 styles.css 의 변수로 칠한다. 여기에는 색 값을 적지 않는다.
// ─────────────────────────────────────────────────────────────────────────────
import { MODELS } from './models.js?v=606';
import { VIEW_RULES as DC_RULES, BDM_GUIDES, nearLimitMm, widthBasisMm, WIDTH_BASIS_ASPECT, diagonalInches } from './display-calc.js?v=606';
import { seated } from './display-views.js?v=606';   // 앉은 사람 옆모습 — 디스플레이 계산기 측면 보기와 같은 그림(DEC-242)
import { slideLayout, judgeSlide, slideFit, PT_UNIT, CONTENT_LABEL, JUDGE_LABEL } from './screen-slides.js?v=606';   // 03 장표(DEC-293)

/** 1분각으로 보이는 거리 ÷ 크기 = 1 ÷ tan(1/60°) ≈ 3,438 */
export const ARCMIN_K = 1 / Math.tan(Math.PI / 180 / 60);
/** BDM 상수 200 — 글자 높이가 거리의 200분의 1(ANSI/INFOCOMM V202.01) */
export const BDM_K = 200;
/** 추천 기준 BDM — 2.5%EH = 화면 세로 × 5 */
export const HOUSE_EH = 2.5;
/** 16:9 화면의 가로 ÷ 대각 */
const W_PER_DIAG = 16 / Math.hypot(16, 9);
/** 화면 가로가 deg 로 보이는 거리 ÷ 대각(16:9) */
export const diagFactor = deg => W_PER_DIAG / (2 * Math.tan(deg / 2 * Math.PI / 180));
/** 화면 가로가 deg 로 보이는 거리 ÷ 화면 가로 — 영상비와 무관하다(16:9 에서는 대각 × diagFactor 와 같은 거리) */
export const widthFactor = deg => 1 / (2 * Math.tan(deg / 2 * Math.PI / 180));
/** 그림에 쓰는 시야각 기준 — THX 40° · SMPTE 30° */
export const FOV_STD = Object.freeze({ thx: 40, smpte: 30 });
/** Extron Videowall Systems Design Guide 3판(2022, Rev E) — 비교 근거로만 보인다. 판정에는 쓰지 않는다(DEC-268).
 *  픽셀: 시력 한계 1분각. 글자: 가장 먼 시청자 기준 15 ~ 20분각 권장, 10분각은 장시간 보기에 부족.
 *  어림 규칙: 최대 시청 거리 15 ft(4,572 mm)마다 글자 높이 1 in(25.4 mm). */
export const EXTRON_VW = Object.freeze({
  pixelArcMin: 1, textMin: 15, textMax: 20, textTooSmall: 10, ruleTextMm: 25.4, ruleDistMm: 4572,
  // 「Environmental Considerations & Human Factors」 16~17쪽(그림 2-3 · 2-4) — 화면 세로(H) 기준 거리와 시야 각도 (DEC-296)
  minH: 2, prefMinH: 2.5, maxH: 8, eyeUp: 25, fieldUp: 50, symbolHalf: 30,
});
/** 04절 '화면 크기 기준 최소 거리' 예시 화면 — 3,840 × 2,160 mm · P1.5 (DEC-296) */
export const MIN_H_EXAMPLE = Object.freeze({ w: 3840, h: 2160, pitch: 1.5 });
/** 크기 h 가 거리 d 에서 보이는 각도(분) */
export const arcMinOf = (h, d) => Math.atan(h / d) * 180 / Math.PI * 60;
/** am 분각으로 보이는 거리 ÷ 크기 */
export const ratioAt = am => 1 / Math.tan(am / 60 * Math.PI / 180);
/** 04절 막대그래프의 피치 — 표(thPitchTable)와 같은 순서 */
export const FIG_PITCHES = Object.freeze([0.84, 1.26, 1.5, 1.68, 2.0, 2.5, 4.0]);
/** 예시 LED — 삼성 실측 모델 MP012F 를 4 × 4 로 */
export const FIG_LED = Object.freeze({ model: 'MP012F', cols: 4, rows: 4 });

const n = v => Math.round(v * 10) / 10;
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
const f2 = v => (Math.round(v * 100) / 100).toFixed(2);
const c0 = v => Math.round(v).toLocaleString('en-US');
const c1 = v => (Math.round(v * 10) / 10).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const T = (x, y, s, cls = 'tfTxt', anchor = 'start') => `<text class="${cls}" x="${n(x)}" y="${n(y)}" text-anchor="${anchor}">${esc(s)}</text>`;
const L = (x1, y1, x2, y2, cls) => `<line class="${cls}" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"/>`;
const R = (x, y, w, h, cls, rx = 0) => `<rect class="${cls}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${rx ? ` rx="${rx}"` : ''}/>`;
const svg = (w, h, label, body) =>
  `<svg class="tfSvg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
/** 예시 LED 의 크기 · 해상도 · 대각(모델 자료에서) */
export function figLed() {
  const m = MODELS.find(x => x.id === FIG_LED.model);
  const w = m.cabW * FIG_LED.cols, h = m.cabH * FIG_LED.rows;
  return {
    model: m, w, h, diag: Math.hypot(w, h), inch: Math.hypot(w, h) / 25.4,
    resW: m.resW * FIG_LED.cols, resH: m.resH * FIG_LED.rows,
  };
}

/**
 * 그림 기준(DEC-241 · DEC-244) — 그림이 쓰는 화면 · 좌석 · 눈높이 · LED 구성.
 *   출처(source)는 'led'(LED 설계에서 구성한 화면) · 'display'(디스플레이 계산기 화면) · 'example'(MP012F 4 × 4).
 *   screen: { w, h, pixelKind: 'led' | 'lcd', pixelMm, title } mm   — pixelMm 이 없으면 픽셀이 보이지 않는 거리 선은 그리지 않는다
 *   seats:  { near, far } mm — LED 설계 출처면 3D 공간 배치의 좌석(DEC-256), 없으면 디스플레이 계산기 좌석(없으면 표시하지 않는다)
 *   seatsFrom: 'led' | 'display' | null — 좌석을 어디서 가져왔는가
 *   eye:    앉은 눈높이 mm — 디스플레이 계산기 값, 없으면 1,200
 *   bottom: 화면 하단 높이 mm — 디스플레이 계산기 값, 없으면 800(DEC-249)
 *   led:    { name, cols, rows, w, h, pitch } — 07절 격자. ledGrid=false 면 이 화면에는 캐비닛 구성이 없어 예시로 그린다
 */
export function exampleBasis() {
  const led = figLed(), m = led.model;
  return {
    source: 'example', mine: false,
    screen: { w: led.w, h: led.h, pixelKind: 'led', pixelMm: m.pitch, title: `${m.id} ${FIG_LED.cols} × ${FIG_LED.rows}` },
    seats: null, seatsFrom: null, eye: SEATED_EYE_MM, bottom: EXAMPLE_BOTTOM_MM,
    led: { name: m.id, cols: FIG_LED.cols, rows: FIG_LED.rows, w: led.w, h: led.h, pitch: m.pitch }, ledGrid: true,
  };
}
const pos = v => Number.isFinite(v) && v > 0;
/** 앉은 눈높이 기본값(mm) — 디스플레이 계산기의 기본 '앉은 눈높이 1.2 m' 와 같다 */
export const SEATED_EYE_MM = 1200;
/** LED 설계의 화면 요약을 쓸 수 있는가 */
const ledOk = l => !!l && pos(+l.w) && pos(+l.h) && pos(+l.cols) && pos(+l.rows);
/** LED 설계 요약 중 캐비닛 격자를 그릴 수 있는 LED 구성(피치가 있는 LED) */
const ledGridOf = l => (ledOk(l) && l.kind !== 'signage' && pos(+l.pitch)
  ? { name: String(l.name || 'LED'), cols: Math.round(+l.cols), rows: Math.round(+l.rows), w: +l.w, h: +l.h, pitch: +l.pitch } : null);
/** 출처마다 저장값이 있는가 — 없는 출처의 버튼은 끈다 */
export function basisSources({ display, ledScreen } = {}) {
  const d = display && display.screen;
  return { led: ledOk(ledScreen), display: !!d && pos(+d.w) && pos(+d.h), example: true };
}
/** 저장값(디스플레이 계산기 요약 · LED 설계 화면 요약)을 고른 출처의 그림 기준으로 바꾼다. 쓸 수 없으면 예시다. */
export function basisFrom({ display, ledScreen, source = 'led' } = {}) {
  const ex = exampleBasis(), ok = basisSources({ display, ledScreen });
  if (source === 'example' || !ok[source]) return ex;
  const out = { ...ex, source, mine: true };
  // 눈높이 · 하단 높이는 디스플레이 계산기 값. 좌석은 LED 설계 출처면 3D 공간 배치가 먼저다(DEC-256)
  const seatsOf = s => (s && pos(+s.near) && pos(+s.far) && +s.far >= +s.near ? { near: +s.near, far: +s.far } : null);
  if (display) {
    out.seats = seatsOf(display); out.seatsFrom = out.seats ? 'display' : null;
    if (pos(+display.eye)) out.eye = +display.eye;
    if (display.bottom != null && Number.isFinite(+display.bottom) && +display.bottom >= 0) out.bottom = +display.bottom;
  }
  const grid = ledGridOf(ledScreen);
  if (source === 'led') {
    const l = ledScreen, signage = l.kind === 'signage', ls = seatsOf(l.seats);
    if (ls) { out.seats = ls; out.seatsFrom = 'led'; }
    out.screen = { w: +l.w, h: +l.h, pixelKind: signage ? 'lcd' : 'led', pixelMm: !signage && pos(+l.pitch) ? +l.pitch : null,
      title: `${String(l.name || (signage ? '사이니지' : 'LED'))} ${Math.round(+l.cols)} × ${Math.round(+l.rows)}` };
    out.led = grid || ex.led; out.ledGrid = !!grid;
  } else {
    const d = display.screen;
    out.screen = { w: +d.w, h: +d.h, pixelKind: d.pixelKind === 'lcd' ? 'lcd' : 'led',
      pixelMm: pos(+d.pixelMm) ? +d.pixelMm : null, title: String(d.title || '') };
    // 디스플레이 계산기 화면이 LED 설계에서 가져온 그 화면일 때만 같은 캐비닛 구성을 그린다
    const same = grid && Math.abs(grid.w - out.screen.w) < 1 && Math.abs(grid.h - out.screen.h) < 1;
    out.led = same ? grid : ex.led; out.ledGrid = !!same;
  }
  return out;
}
/** 그림 기준의 거리들(m) — 가까운 자리 · 권장(× 5) · 최대 적정(× 6) · 시야각 30 ~ 40°
 *  시야각 거리는 디스플레이 계산기의 '한눈에 들어오는지' 판정과 같은 기준 가로로 잰다(DEC-294):
 *  16:9 보다 가로로 긴 화면은 세로에서 정해지는 16:9 영역(가로 = 세로 × 16 ÷ 9), 그 밖은 실제 가로.
 *  aspect: 'wide' 가로로 긴 화면 / '169' 16:9 / 'narrow' 16:9 보다 좁은 화면 — 계수 표기에만 쓴다. */
export function basisDistances(b = exampleBasis()) {
  const sc = b.screen, H = sc.h / 1000, Wm = sc.w / 1000, diag = Math.hypot(sc.w, sc.h) / 1000;
  const nl = nearLimitMm({ kind: sc.pixelKind, pixelMm: sc.pixelMm });
  const Wb = widthBasisMm(sc.w, sc.h) / 1000;
  const r = Wm / H - WIDTH_BASIS_ASPECT;
  return {
    H, W: Wm, Wb, diag, near: nl != null ? nl / 1000 : null,
    far: H * BDM_K * HOUSE_EH / 100, limit: H * DC_RULES.farFactor,
    c40: Wb * widthFactor(FOV_STD.thx), c30: Wb * widthFactor(FOV_STD.smpte),
    aspect: r > 0.02 ? 'wide' : r < -0.02 ? 'narrow' : '169',
  };
}
const tickStep = maxM => (maxM > 40 ? 5 : maxM > 16 ? 2 : 1);

/** 01 한 장 요약 — 옆에서 본 방 하나에 세 질문의 거리를 함께 놓는다. */
/** 예시 그림의 화면 하단 높이(mm) — 예전 그림과 같은 0.8 m */
export const EXAMPLE_BOTTOM_MM = 800;
/** 글자 폭 어림(px) — 한글 · 기호는 글자 크기만큼, 숫자 · 영문 · 빈칸은 그 0.6 배 */
const textW = (t, fs) => [...String(t)].reduce((w, ch) => w + (/[\x20-\x7e]/.test(ch) ? 0.6 : 1) * fs, 0);

export function overviewSvg(b = exampleBasis()) {
  const D = basisDistances(b), sc = b.screen, H = D.H, seats = b.seats;
  const near = D.near, far = D.far, limit = D.limit, c40 = D.c40, c30 = D.c30;
  const reach = Math.max(limit, seats ? seats.far / 1000 : 0, c30, near || 0);
  // x0 왼쪽은 화면 치수(하단 높이 · 화면 세로) 자리(DEC-249)
  const x0 = 118, W = 760;
  const nearSub = sc.pixelKind === 'led'
    ? `피치 ${f2(sc.pixelMm)} mm × ${DC_RULES.ledNearLabel}` : `픽셀 간격 ${f2(sc.pixelMm)} mm × ${c0(DC_RULES.nearArcMin)}`;
  const ms = [];
  // ② 가장 가까운 자리 = 화면 세로 × 최소 배수(DEC-301). 픽셀이 보이지 않는 거리는 화질 기준이라 이름을 따로 적는다
  const minNear = H * DC_RULES.nearH;
  ms.push([minNear, 'tfOk', `② 가장 가까운 자리 ${f2(minNear)} m`, `화면 세로 × ${DC_RULES.nearHLabel} (최소)`]);
  if (near != null) ms.push([near, 'tfOk', `픽셀 안 보이는 거리 ${f2(near)} m`, nearSub]);
  ms.push([far, 'tfAcc', `① 권장 시청거리 ${f2(far)} m`, `화면 세로 × ${BDM_K * HOUSE_EH / 100} (추천 기준)`]);
  ms.push([limit, 'tfWarn', `최대 적정 ${f2(limit)} m`, `화면 세로 × ${DC_RULES.farFactor}`]);
  const labW = ([, , a, bb]) => Math.max(textW(a, 12), textW(bb, 11)) + 12;
  // 이름표가 그림 오른쪽 밖으로 나가지 않을 만큼 거리 축을 늘린다
  let maxM = Math.ceil(reach + 1.2);
  const sOf = M => (W - x0 - 24) / M;
  while (ms.some(m => x0 + m[0] * sOf(maxM) + labW(m) > W - 6) && maxM < reach * 3) maxM++;
  const s = sOf(maxM), X = m => x0 + m * s;
  const bottom = (b.bottom != null && b.bottom >= 0 ? b.bottom : EXAMPLE_BOTTOM_MM) / 1000;
  const floor = 206, Y = m => floor - m * s;
  const o = [];
  // 기준선과 이름표 — 가까이 붙으면 아래 줄로 내린다. 세로선은 제 이름표 아래에서 시작해 위 줄 글자를 가로지르지 않는다
  const labels = [];
  ms.sort((p, q) => p[0] - q[0]).forEach(([m, cls, a, bb]) => {
    const x = X(m), w = labW([m, cls, a, bb]);
    // 앞서 놓은 이름표가 이 선 위치까지 뻗어 있으면 그보다 아래 줄에 놓는다
    let lv = x < 200 ? 1 : 0;                       // 왼쪽 위 구석은 눈높이 글자 자리
    for (const lb of labels) if (lb.x1 > x) lv = Math.max(lv, lb.lv + 1);
    const y = 24 + lv * 38;
    labels.push({ x0: x, x1: x + w, y1: y + 19, lv });
    o.push(L(x, y + 20, x, floor + 28, `tfMark ${cls}`));
    o.push(T(x + 5, y, a, `tfLbl ${cls}`), T(x + 5, y + 15, bb, 'tfSub'));
  });
  // 편한 시야각 구간(바닥 위로 옅게) — 위쪽은 겹치는 이름표 아래로 내린다
  let zt = Math.max(Y(2.6), 92);
  for (const lb of labels) if (lb.x1 > X(c40) && lb.x0 < X(c30)) zt = Math.max(zt, lb.y1 + 8);
  zt = Math.min(zt, floor - 40);
  o.unshift(R(X(c40), zt, (c30 - c40) * s, floor - zt, 'tfZoneComfort'));
  // 구간이 이름표보다 좁으면 이름표를 구간 한쪽 끝에 맞춰, 기준선(세로 점선)을 가로지르지 않는 쪽으로 편다
  const t1 = `③ 편한 시야각 ${FOV_STD.smpte} ~ ${FOV_STD.thx}°`;
  const t2 = `${f1(c40)} ~ ${f1(c30)} m${D.aspect === 'wide' ? ' · 세로 기준 16:9' : ''}`;
  const tw = Math.max(textW(t1, 12), textW(t2, 11));
  const narrow = (c30 - c40) * s < tw + 8;
  const hits = (a, bb) => ms.some(m => X(m[0]) > a + 1 && X(m[0]) < bb - 1);
  const toRight = !hits(X(c40) + 4, X(c40) + 4 + tw) || hits(X(c30) - 4 - tw, X(c30) - 4);
  const fx = !narrow ? (X(c40) + X(c30)) / 2 : toRight ? X(c40) + 4 : X(c30) - 4;
  const anc = !narrow ? 'middle' : toRight ? 'start' : 'end';
  o.push(T(fx, zt + 15, t1, 'tfLbl tfOn tfHalo', anc), T(fx, zt + 30, t2, 'tfSub tfHalo', anc));
  // 벽 · 바닥 · 화면(화면 높이는 실제 비율, 그림 위쪽을 넘으면 줄여 그린다)
  o.push(L(x0, floor, W - 16, floor, 'tfFloor'), L(x0, floor, x0, Math.max(Y(3.2), 20), 'tfWall'));
  const sTop = Math.max(Y(bottom + H), 20), sBot = Math.min(Y(bottom), floor - 8);
  o.push(R(x0 - 2, sTop, 7, Math.max(sBot - sTop, 6), 'tfScreen', 2));
  // 화면 치수 — 화면 왼쪽에 작게: 바닥 → 화면 하단, 화면 하단 → 상단 (DEC-248, 오너 지시)
  const dx = x0 - 12;
  o.push(L(dx, floor, dx, sBot, 'tfDim'), L(dx - 3, floor, dx + 3, floor, 'tfDim'), L(dx - 3, sBot, dx + 3, sBot, 'tfDim'));
  o.push(L(dx, sBot, dx, sTop, 'tfDim'), L(dx - 3, sTop, dx + 3, sTop, 'tfDim'));
  //   화면 크기(대각 인치)를 세로 치수 아래에 함께 적는다(DEC-315, 오너 지시) — 실제 영상 표시 영역의 대각
  const inch = diagonalInches(sc.w, sc.h);
  const hy = (sTop + sBot) / 2 - 4, by = Math.max((sBot + floor) / 2 - 4, hy + (inch ? 42 : 28));
  o.push(T(dx - 5, hy, '화면 세로', 'tfSub tfDimTxt', 'end'), T(dx - 5, hy + 13, `${f2(H)} m`, 'tfSub tfDimTxt', 'end'));
  if (inch) o.push(T(dx - 5, hy + 27, `${Math.round(inch)}인치`, 'tfSub tfDimTxt', 'end'));
  o.push(T(dx - 5, by, '하단 높이', 'tfSub tfDimTxt', 'end'), T(dx - 5, by + 13, `${f2(bottom)} m`, 'tfSub tfDimTxt', 'end'));
  // 앉은 사람: 입력값이면 실제 맨 앞줄 · 맨 뒷줄, 예시면 기준 거리
  const people = seats ? [seats.near / 1000, seats.far / 1000] : [near ?? far * 0.5, far];
  const ps = Math.min(s, 60);                       // 사람 크기(px/m) — 방이 작아도 너무 크게 그리지 않는다
  // 맨 뒷줄을 먼저(옅게) 그려 맨 앞줄이 위에 오게 한다 — 디스플레이 계산기 측면 보기와 같다
  const eyeM = (pos(b.eye) ? b.eye : SEATED_EYE_MM) / 1000;
  [[people[1], 'far'], [people[0], '']].forEach(([m, tone]) => o.push(seated(X(m), floor - eyeM * ps, floor, ps / 1000, tone)));
  o.push(T(8, 14, `앉은 눈높이 ${c0(eyeM * 1000)} mm`, 'tfSub tfEyeTag'));   // 왼쪽 위 구석에 작게(오너 지시)
  if (seats) {
    o.push(T(X(people[0]) + 0.36 * ps + 4, floor - 6, `맨 앞줄 ${f2(people[0])} m`, 'tfLbl tfSeatTxt tfHalo'));
    o.push(T(X(people[1]) + 0.36 * ps + 4, floor - 6, `맨 뒷줄 ${f2(people[1])} m`, 'tfLbl tfSeatTxt tfHalo'));
  }
  // 바닥 아래 거리 띠 — 글자가 띠보다 넓으면 짧은 글로, 그래도 넓으면 쓰지 않는다(경계선과 겹치지 않게)
  const band = (a, bb, cls, ...labelsTxt) => {
    if (!(bb > a)) return;
    const w = (bb - a) * s;
    o.push(R(X(a), floor + 8, w, 20, cls, 3));
    const t = labelsTxt.find(l => textW(l, 11) + 10 <= w);
    if (t) o.push(T(X(a) + w / 2, floor + 22, t, 'tfBandTxt', 'middle'));
  };
  const nb = near != null ? Math.min(near, far) : 0;
  band(0, nb, 'tfBandBad', '픽셀이 보임', '픽셀');
  // 읽힘 단계 색은 디스플레이 계산기와 같다(DEC-307): ×4 까지 청록 · ×4 ~ 5 노랑 · ×5 ~ 6 주황 · 밖 회색. ×4 는 BDM 최적(글자 높이 2%) 거리다
  const opt = Math.max(nb, Math.min(far, H * BDM_K * BDM_GUIDES[0].eh / 100));
  band(nb, opt, 'tfBandOk', ...(near != null ? ['픽셀이 보이지 않고 글자가 읽힘', '글자가 읽힘'] : ['글자가 읽힘']), '읽힘');
  band(opt, far, 'tfBandMid', '× 4 ~ × 5', '×4~5');
  band(far, limit, 'tfBandWarn', '× 5 ~ × 6', '×5~6');
  band(limit, maxM, 'tfBandOut', '권장하지 않음');
  // 거리 눈금
  const st = tickStep(maxM);
  for (let m = 0; m <= maxM; m += st) {
    o.push(L(X(m), floor + 30, X(m), floor + 35, 'tfTick'));
    o.push(T(X(m), floor + 48, m + st > maxM ? `${m} m` : String(m), 'tfAxis', 'middle'));
  }
  return svg(W, 262, '한 장 요약 그림: 가장 가까운 자리 · 편한 시야각 · 가장 먼 자리', o.join(''));
}

/** 03 BDM 거리 자 — 화면 세로를 1 로 놓고 기준선 넷을 같은 색으로 놓는다. 입력값이면 실제 거리와 맨 뒷줄도. */
export function bdmRulerSvg(b = exampleBasis()) {
  const g = BDM_GUIDES.map(x => ({ ...x, k: BDM_K * x.eh / 100 }));
  const H = b.screen.h / 1000;
  const maxK = Math.ceil(g[g.length - 1].k + 1), x0 = 78, W = 760, s = (W - x0 - 30) / maxK, X = k => x0 + k * s;
  const y = 104, o = [];
  o.push(R(18, y - 46, 10, 46, 'tfScreen', 2), T(34, y - 36, '화면', 'tfSub'), T(34, y - 23, '세로', 'tfSub'), T(34, y - 10, `${f2(H)} m`, 'tfSub'));
  let prev = 0;
  g.forEach(x => {
    o.push(R(X(prev), y - 18, (x.k - prev) * s, 18, `tfSeg ${x.id}`, 2));
    o.push(T((X(prev) + X(x.k)) / 2, y - 5, `글자 ≥ ${x.eh}%`, `tfSegTxt ${x.id}`, 'middle'));
    prev = x.k;
  });
  o.push(R(X(prev), y - 18, (maxK - prev) * s, 18, 'tfSeg tfSegOff', 2));
  o.push(T((X(prev) + X(maxK)) / 2, y - 5, '더 큰 글씨', 'tfSegTxt', 'middle'));
  o.push(L(X(0), y, X(maxK), y, 'tfFloor'));
  for (let k = 0; k <= maxK; k++) {
    o.push(L(X(k), y, X(k), y + 6, 'tfTick'));
    o.push(T(X(k), y + 20, k === 0 ? '화면' : `× ${k}`, 'tfAxis', 'middle'));
  }
  g.forEach((x, i) => {
    const ly = y + 44 + (i % 2) * 34;
    o.push(L(X(x.k), y - 26, X(x.k), ly - 12, `tfMark ${x.id}${x.key ? ' tfKey' : ''}`));
    o.push(`<circle class="tfDot ${x.id}" cx="${n(X(x.k))}" cy="${y - 26}" r="${x.key ? 6 : 4.5}"/>`);
    o.push(T(X(x.k), ly, `× ${x.k} · ${x.name}`, `tfLbl ${x.id}`, 'middle'), T(X(x.k), ly + 14, `BDM ${x.eh}% · ${f2(x.k * H)} m`, 'tfSub', 'middle'));
  });
  if (b.seats) {                                    // 맨 뒷줄이 자 위 어디인가
    const k = b.seats.far / b.screen.h, kx = Math.min(k, maxK), out = k > maxK;
    o.push(`<path class="tfSeat" d="M${n(X(kx))} ${y - 30} l-7 -12 h14 z"/>`);
    o.push(T(X(kx), y - 48, `맨 뒷줄 × ${f1(k)} · ${f2(b.seats.far / 1000)} m${out ? ' (자 밖)' : ''}`, 'tfLbl tfSeatTxt', kx > maxK * 0.8 ? 'end' : 'middle'));
  }
  return svg(W, 204, 'BDM 거리 자: 화면 세로의 4 · 5 · 6 · 8배', o.join(''));
}

/** 03 글자 높이 비교 — 화면에 %EH 글자를 실제 비율로 놓는다. 화면비는 그림 기준을 따른다. */
export function ehSampleSvg(b = exampleBasis(), opt = {}) {
  if (opt.content && opt.content !== 'sample' && slideLayout(opt.content)) return slideSvg(b, opt.content);
  const asp = b.screen.w / b.screen.h, sh = 270, wide = asp > 480 / 270;
  const sw = wide ? 480 : Math.max(120, sh * asp), W = 760, sx = 230, sy = 16, o = [];
  // 실제 사이니지처럼(DEC-290): 얇은 검은 베젤 · 화면 · 콘텐츠 상단 띠 · 은은한 반사. 화면 색(검은 화면 / 흰 화면)은
  // 그림 위 선택 버튼이 figure 의 data-screen 으로 바꾼다(CSS 만 바뀐다). 글자 비율은 화면(유효 영역) 기준 그대로.
  const bz = 7;
  o.push(`<defs><linearGradient id="tfEhGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="tfGlassA"/><stop offset=".55" class="tfGlassB"/><stop offset="1" class="tfGlassC"/></linearGradient></defs>`);
  o.push(`<rect class="tfBezelShadow" x="${n(sx - bz + 3)}" y="${n(sy - bz + 6)}" width="${n(sw + bz * 2)}" height="${n(sh + bz * 2)}" rx="9"/>`);
  o.push(`<rect class="tfBezel" x="${n(sx - bz)}" y="${n(sy - bz)}" width="${n(sw + bz * 2)}" height="${n(sh + bz * 2)}" rx="9"/>`);
  o.push(`<clipPath id="tfEhClip"><rect x="${sx}" y="${sy}" width="${n(sw)}" height="${sh}" rx="2"/></clipPath>`);
  o.push(`<rect class="tfPanel" x="${sx}" y="${sy}" width="${n(sw)}" height="${sh}" rx="2"/>`);
  o.push(`<rect class="tfContentBar" clip-path="url(#tfEhClip)" x="${sx}" y="${sy}" width="${n(sw)}" height="${n(sh * 0.09)}"/>`);
  o.push(`<rect class="tfGlare" clip-path="url(#tfEhClip)" x="${sx}" y="${sy}" width="${n(sw)}" height="${sh}" fill="url(#tfEhGlass)"/>`);
  const rows = [...BDM_GUIDES].sort((p, q) => p.eh - q.eh);
  let y = sy + 40;
  rows.forEach(x => {
    const h = sh * x.eh / 100;                      // 글자 높이(px) = 화면 세로 × %EH
    const fs = h / 0.72;                            // 대문자 높이 ≈ 글자 크기 × 0.72
    y += h * 2.2 + 14;
    o.push(`<text class="tfSample tfOnScreen" clip-path="url(#tfEhClip)" x="${sx + 22}" y="${n(y)}" font-size="${n(fs)}">가나다라마바사 ABCDEFG 0123</text>`);
    o.push(L(sx - 12, y - h, sx - 4, y - h, `tfMark ${x.id}`), L(sx - 12, y, sx - 4, y, `tfMark ${x.id}`));
    o.push(T(sx - 20, y - h / 2 - 3, `${x.eh}% · × ${2 * x.eh}`, `tfLbl ${x.id}`, 'end'));
    o.push(T(sx - 20, y - h / 2 + 11, `${x.short} · ${c0(b.screen.h * x.eh / 100)} mm`, 'tfSub', 'end'));
  });
  const ratio = asp >= 1 ? `${f2(asp)} : 1` : `1 : ${f2(1 / asp)}`;
  o.push(T(sx + sw / 2, sy + sh + 30, `16:9 글자 견본${wide && asp > 1.8 ? ` (화면비 ${ratio} 의 가운데 16:9 판)` : ` · 화면비 ${ratio}`} · 글자 높이는 실제 비율`, 'tfSub', 'middle'));
  return svg(W, sy + sh + 40, '화면 세로에서 글자가 차지하는 비율 2 · 2.5 · 3 · 4%', o.join(''));
}

/**
 * 03 화면 콘텐츠 — 발표 장표(DEC-293). 디스플레이 계산기 04 '자리에서 본 모습'과 같은 정의(screen-slides.js)를 SVG 로 그린다.
 *   장표는 깨끗하게만 그리고(DEC-295), 좌석 값이 있으면 가장 먼 자리에서의 판정 개수를 아래 설명 줄에 적는다.
 *   16:9 보다 가로로 긴 화면은 같은 장표를 좌우로 이어 붙인다.
 */
function slideSvg(b, kind) {
  const asp = b.screen.w / b.screen.h, lay = slideLayout(kind, asp);   // 와이드는 화면 비율만큼 늘어난다(DEC-311)
  const W = 760, sw = Math.min(700, 300 * asp), sh = sw / asp, sx = (W - sw) / 2, sy = 16, bz = 7, o = [];
  o.push(`<rect class="tfBezelShadow" x="${n(sx - bz + 3)}" y="${n(sy - bz + 6)}" width="${n(sw + bz * 2)}" height="${n(sh + bz * 2)}" rx="9"/>`);
  o.push(`<rect class="tfBezel" x="${n(sx - bz)}" y="${n(sy - bz)}" width="${n(sw + bz * 2)}" height="${n(sh + bz * 2)}" rx="9"/>`);
  o.push(`<clipPath id="tfSlClip"><rect x="${n(sx)}" y="${sy}" width="${n(sw)}" height="${n(sh)}" rx="2"/></clipPath>`);
  o.push(`<rect x="${n(sx)}" y="${sy}" width="${n(sw)}" height="${n(sh)}" rx="2" fill="${lay.bg}"/>`);
  const f = slideFit(sw, sh, lay.w), g = [], tag = lay.w > 1920 ? `${Math.round(lay.w / 120)}:9` : '16:9';
  for (const el of lay.els) {
    if (el.t === 'rect') g.push(`<rect x="${n(el.x)}" y="${n(el.y)}" width="${n(el.w)}" height="${n(el.h)}" rx="${el.r || 0}" fill="${el.fill}"/>`);
    else if (el.t === 'line') g.push(`<line x1="${n(el.x1)}" y1="${n(el.y1)}" x2="${n(el.x2)}" y2="${n(el.y2)}" stroke="${el.stroke}" stroke-width="${el.lw}"/>`);
    else g.push(`<text x="${n(el.x)}" y="${n(el.y)}" font-size="${n(el.pt * PT_UNIT)}" font-weight="${el.weight}" fill="${el.fill}" text-anchor="${el.align === 'right' ? 'end' : el.align === 'center' ? 'middle' : 'start'}">${esc(el.text)}</text>`);
  }
  const far = b.seats ? b.seats.far : null;
  const j = far ? judgeSlide(lay, { d: far, screenW: b.screen.w, screenH: b.screen.h }) : null;
  const body = g.join('');
  o.push(`<g clip-path="url(#tfSlClip)">${f.xs.map(x => `<g transform="translate(${n(sx + x)} ${n(sy + f.y)}) scale(${f.s.toFixed(4)})">${body}</g>`).join('')}</g>`);
  const cap = j
    ? `가장 먼 자리 ${f2(far / 1000)} m 기준 · ${JUDGE_LABEL.ok} ${j.count.ok} · ${JUDGE_LABEL.edge} ${j.count.edge} · ${JUDGE_LABEL.no} ${j.count.no}${j.maxNoPt != null ? ` · ${j.maxNoPt}pt 이하 주의` : ''}`
    : '좌석 값이 없어 판정은 그리지 않았습니다(디스플레이 계산기에서 좌석을 정하면 보입니다)';
  o.push(T(W / 2, sy + sh + 30, `${CONTENT_LABEL[kind]} ${tag} 장표${f.xs.length > 1 ? ' · 좌우로 반복' : ''} · ${cap}`, 'tfSub', 'middle'));
  return svg(W, sy + sh + 40, `${CONTENT_LABEL[kind]} 장표를 화면에 띄운 모습`, o.join(''));
}

/** 04 1분각 원리 — 눈과 이웃한 두 픽셀(각도는 과장). */
export function arcminSvg() {
  const W = 760, o = [], ex = 70, ey = 92, px = 640, gap = 54;
  o.push(`<ellipse class="tfEye" cx="${ex}" cy="${ey}" rx="22" ry="14"/><circle class="tfPupil" cx="${ex + 8}" cy="${ey}" r="6"/>`);
  o.push(L(ex + 14, ey, px, ey - gap / 2, 'tfRay'), L(ex + 14, ey, px, ey + gap / 2, 'tfRay'));
  o.push(`<circle class="tfPixel" cx="${px}" cy="${ey - gap / 2}" r="9"/><circle class="tfPixel" cx="${px}" cy="${ey + gap / 2}" r="9"/>`);
  o.push(`<path class="tfArc" d="M${ex + 104} ${ey - 9} A 92 92 0 0 1 ${ex + 104} ${ey + 9}"/>`);
  o.push(T(ex + 112, ey - 22, '1분각 (1/60°)', 'tfLbl tfAcc'));
  o.push(L(px + 26, ey - gap / 2, px + 26, ey + gap / 2, 'tfDim'), T(px + 34, ey + 4, '픽셀 간격 p', 'tfLbl'));
  o.push(L(ex + 14, ey + 56, px, ey + 56, 'tfDim'), T((ex + px) / 2, ey + 50, `거리 = p × ${c0(ARCMIN_K)}  (p ÷ tan 1분각)`, 'tfLbl', 'middle'));
  o.push(T((ex + px) / 2, ey + 76, '이 거리보다 멀면 두 픽셀이 한 점으로 보여 화면이 매끄럽게 보입니다. 각도는 크게 그렸습니다.', 'tfSub', 'middle'));
  return svg(W, 182, '1분각 원리: 두 픽셀이 1분각보다 작게 보이면 구별되지 않는다', o.join(''));
}

/** 04 피치별 최소 시청거리 — 1분각 계산(× 3.44)과 추천 기준(× 3). 입력값이면 내 화면 막대를 강조한다. */
export function pitchBarsSvg(b = exampleBasis()) {
  const W = 760, x0 = 92, rowH = 30, top = 30, o = [];
  const sc = b.screen, mineP = b.mine && pos(sc.pixelMm) ? sc.pixelMm : null;
  const list = FIG_PITCHES.map(p => ({ p, kind: 'led' }));
  if (mineP != null) {
    const hit = list.find(r => sc.pixelKind === 'led' && Math.abs(r.p - mineP) < 1e-6);
    if (hit) hit.mine = true; else list.push({ p: mineP, kind: sc.pixelKind, mine: true });
  }
  list.sort((p, q) => p.p - q.p);
  const rows = list.map(r => ({ ...r, arc: r.p * ARCMIN_K / 1000, house: r.kind === 'led' ? r.p * DC_RULES.ledNearK : null }));
  const maxM = Math.ceil(Math.max(...rows.map(r => r.arc)) + 1), s = (W - x0 - 120) / maxM, X = m => x0 + m * s;
  const bottom = top + rows.length * rowH;
  for (let m = 0; m <= maxM; m += 2) {
    o.push(L(X(m), top - 6, X(m), bottom, 'tfGrid'), T(X(m), bottom + 16, m + 2 > maxM ? `${m} m` : String(m), 'tfAxis', 'middle'));
  }
  rows.forEach((r, i) => {
    const y = top + i * rowH;
    const name = r.kind === 'led' ? `P${r.p}` : `LCD ${f2(r.p)}`;
    o.push(T(x0 - 12, y + 16, name, r.mine ? 'tfLbl tfAcc' : 'tfLbl', 'end'));
    o.push(R(X(0), y + 4, r.arc * s, 16, r.mine ? 'tfBar tfBarMine' : 'tfBar', 3));
    o.push(T(X(r.arc) + 6, y + 16, `${f1(r.arc)} m${r.mine ? ' · 내 화면' : ''}`, r.mine ? 'tfLbl tfAcc' : 'tfSub'));
    if (r.house != null) o.push(L(X(r.house), y + 1, X(r.house), y + 23, 'tfHouse'));
  });
  o.push(R(x0, 4, 14, 10, 'tfBar', 2), T(x0 + 20, 13, `1분각 계산 (피치 × ${f2(ARCMIN_K / 1000)})`, 'tfSub'));
  o.push(L(x0 + 230, 2, x0 + 230, 16, 'tfHouse'), T(x0 + 238, 13, `삼성 기준 (피치 × ${DC_RULES.ledNearLabel}, 1 mm 당 ${DC_RULES.ledNearLabel} m) · 계산기 판정`, 'tfSub'));
  return svg(W, bottom + 26, '피치별 최소 시청거리 막대그래프', o.join(''));
}

/** 05 시야각 — 위에서 본 화면과 THX 40° · SMPTE 30° 자리. 입력값이면 거리(m)와 맨 뒷줄도. */
export function fovTopSvg(b = exampleBasis()) {
  const D = basisDistances(b);
  const W = 760, cx = 300, sy = 30, sw = 220, o = [];
  const scale = sw / W_PER_DIAG;                   // 대각 1 의 픽셀
  const d40 = diagFactor(FOV_STD.thx) * scale, d30 = diagFactor(FOV_STD.smpte) * scale;
  o.push(R(cx - sw / 2, sy - 7, sw, 7, 'tfScreen', 2), T(cx, sy - 12, D.aspect === 'wide' ? '화면의 16:9 영역 (위에서 본 모습)' : '화면 (위에서 본 모습)', 'tfSub', 'middle'));
  o.push(R(cx - sw * 0.9, sy + d40, sw * 1.8, d30 - d40, 'tfZoneComfort', 4));
  const fan = (d, cls) => `<path class="${cls}" d="M${cx} ${n(sy + d)} L${n(cx - sw / 2)} ${sy} L${n(cx + sw / 2)} ${sy} Z"/>`;
  o.push(fan(d30, 'tfFan tfFan30'), fan(d40, 'tfFan tfFan40'));
  o.push(`<circle class="tfDot tfOkDot" cx="${cx}" cy="${n(sy + d40)}" r="6"/><circle class="tfDot tfAccDot" cx="${cx}" cy="${n(sy + d30)}" r="6"/>`);
  o.push(T(cx + 12, sy + d40 - 14, `THX ${FOV_STD.thx}°`, 'tfLbl tfOk'), T(cx + 12, sy + d30 + 20, `SMPTE ${FOV_STD.smpte}°`, 'tfLbl tfAcc'));
  const bx = cx + sw * 0.9 + 30;
  o.push(L(bx, sy, bx, sy + d30, 'tfDim'));
  o.push(L(bx - 5, sy + d40, bx + 5, sy + d40, 'tfDim'), L(bx - 5, sy + d30, bx + 5, sy + d30, 'tfDim'));
  // 계수 표기 — 16:9 는 익숙한 '대각 ×', 가로로 긴 화면은 '화면 세로 ×'(세로 기준 16:9 영역, DEC-294), 좁은 화면은 '가로 ×'
  const fac = deg => (D.aspect === 'wide' ? `세로 × ${f2(WIDTH_BASIS_ASPECT * widthFactor(deg))}`
    : D.aspect === 'narrow' ? `가로 × ${f2(widthFactor(deg))}` : `대각 × ${f2(diagFactor(deg))}`);
  o.push(T(bx + 12, sy + d40 + 4, `${fac(FOV_STD.thx)} = ${f2(D.c40)} m : 몰입감이 가장 큼`, 'tfLbl'));
  o.push(T(bx + 12, sy + d30 + 4, `${fac(FOV_STD.smpte)} = ${f2(D.c30)} m : 편안함`, 'tfLbl'));
  o.push(T(bx + 12, sy + (d40 + d30) / 2 + 4, '이 사이가 주로 앉기 좋은 자리', 'tfSub'));
  let h = sy + d30 + 40;
  if (b.seats) {                                    // 맨 뒷줄 — 그림 아래로 많이 벗어나면 아래 끝에 화살표로
    const fm = b.seats.far / 1000, fp = fm / D.Wb * sw, maxP = d30 * 1.45, inside = fp <= maxP;
    const yy = sy + Math.min(fp, maxP), ang = 2 * Math.atan(D.Wb * 1000 / 2 / b.seats.far) * 180 / Math.PI;
    o.push(L(cx - sw * 0.9, yy, cx + sw * 0.9, yy, 'tfMark tfSeatLine'));
    o.push(`<path class="tfSeat" d="M${cx} ${n(yy - (inside ? 0 : 0))} m-7 ${inside ? -6 : -12} h14 l-7 12 z"/>`);
    o.push(T(bx + 12, yy + 4, (D.aspect === 'wide' ? `맨 뒷줄 ${f2(fm)} m : 16:9 영역 ${f1(ang)}°` : `맨 뒷줄 ${f2(fm)} m : 화면이 ${f1(ang)}° 로 보임`), 'tfLbl tfSeatTxt'));
    if (!inside) o.push(T(bx + 12, yy + 20, `실제로는 ${D.aspect === '169' ? `대각의 ${f1(fm / D.diag)}` : `화면 세로의 ${f1(fm / D.H)}`}배로 더 멉니다`, 'tfSub'));
    h = Math.max(h, yy + 34);
  }
  return svg(W, n(h), '시야각: 화면이 30° 와 40° 로 보이는 거리', o.join(''));
}

/** 06 글자가 보이는 각도 — 거리가 글자 높이의 200배이면 약 17분각. */
export function textAngleSvg() {
  const W = 760, o = [], ex = 70, ey = 112, tx = 620, th = 64;
  const arcMin = Math.atan(1 / BDM_K) * 180 / Math.PI * 60;
  o.push(`<ellipse class="tfEye" cx="${ex}" cy="${ey}" rx="22" ry="14"/><circle class="tfPupil" cx="${ex + 8}" cy="${ey}" r="6"/>`);
  o.push(L(ex + 14, ey, tx, ey - th, 'tfRay'), L(ex + 14, ey, tx, ey, 'tfRay'));
  o.push(`<text class="tfGlyph" x="${tx + 6}" y="${ey}" font-size="${n(th / 0.72)}">가</text>`);
  o.push(L(tx - 8, ey - th, tx - 8, ey, 'tfDim'), T(tx - 14, ey - th / 2 + 4, '글자 높이 EH', 'tfLbl', 'end'));
  o.push(`<path class="tfArc" d="M${ex + 130} ${ey - 15} A 130 130 0 0 1 ${ex + 132} ${ey}"/>`);
  o.push(T(ex + 142, ey - 34, `약 ${f1(arcMin)}분각 = atan(1 ÷ ${BDM_K})`, 'tfLbl tfAcc'));
  o.push(L(ex + 14, ey + 30, tx, ey + 30, 'tfDim'), T((ex + tx) / 2, ey + 48, `거리 = 글자 높이 × ${BDM_K}  (BDM 의 상수 ${BDM_K})`, 'tfLbl', 'middle'));
  o.push(T((ex + tx) / 2, ey + 68, '글자가 이 각도보다 크게 보이면 읽힙니다. 각도는 크게 그렸습니다.', 'tfSub', 'middle'));
  return svg(W, ey + 80, `글자가 보이는 각도: 거리가 글자 높이의 ${BDM_K}배이면 약 ${f1(arcMin)}분각`, o.join(''));
}

/** 07 캐비닛 격자 — 캐비닛 1장 해상도 × 장수 = 전체 해상도. 입력값이면 LED 설계에서 구성한 장수 · 피치. */
export function cabinetGridSvg(b = exampleBasis()) {
  const L0 = b.led, W = 880, o = [];
  const cabW = L0.w / L0.cols, cabH = L0.h / L0.rows;
  const rw = Math.round(cabW / L0.pitch), rh = Math.round(cabH / L0.pitch);
  const resW = rw * L0.cols, resH = rh * L0.rows, diag = Math.hypot(L0.w, L0.h);
  const gx = 40, gy = 34, maxW = 448, maxH = 300;
  let cw = Math.min(112, maxW / L0.cols), ch = cw * cabH / cabW;
  if (ch * L0.rows > maxH) { ch = maxH / L0.rows; cw = ch * cabW / cabH; }
  const txt = cw >= 80 && ch >= 30;
  const gw = cw * L0.cols, gh = ch * L0.rows;
  // 실제 LED 월처럼: 검은 테두리 · 그림자 · 어두운 화면 · 은은한 빛 · LED 점 무늬 (색은 기기 색이라 테마와 무관)
  o.push('<defs><pattern id="tfLedDots" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".7" class="tfLedDot"/></pattern>'
    + '<radialGradient id="tfLedGlow" cx=".35" cy=".3" r=".9"><stop offset="0" class="tfGlowA"/><stop offset="1" class="tfGlowB"/></radialGradient></defs>');
  o.push(`<rect class="tfBezelShadow" x="${n(gx - 2)}" y="${n(gy + 3)}" width="${n(gw + 7)}" height="${n(gh + 7)}" rx="3"/>`);
  o.push(`<rect class="tfLedTrim" x="${n(gx - 4)}" y="${n(gy - 4)}" width="${n(gw + 8)}" height="${n(gh + 8)}" rx="3"/>`);
  o.push(`<rect class="tfLedFace" x="${gx}" y="${gy}" width="${n(gw)}" height="${n(gh)}"/>`);
  o.push(`<rect x="${gx}" y="${gy}" width="${n(gw)}" height="${n(gh)}" fill="url(#tfLedGlow)"/>`);
  o.push(`<rect x="${gx}" y="${gy}" width="${n(gw)}" height="${n(gh)}" fill="url(#tfLedDots)"/>`);
  for (let r = 0; r < L0.rows; r++) for (let c = 0; c < L0.cols; c++) {
    o.push(R(gx + c * cw, gy + r * ch, cw, ch, 'tfCab'));
    if (txt) o.push(T(gx + c * cw + cw / 2, gy + r * ch + ch / 2 + 4, `${rw} × ${rh}`, 'tfCabTxt', 'middle'));
  }
  o.push(L(gx, gy - 14, gx + gw, gy - 14, 'tfDim'), T(gx + gw / 2, gy - 20, `${L0.cols}장 · ${c1(L0.w)} mm`, 'tfSub', 'middle'));
  o.push(L(gx + gw + 14, gy, gx + gw + 14, gy + gh, 'tfDim'), T(gx + gw + 20, gy + gh / 2 + 4, `${L0.rows}장 · ${c1(L0.h)} mm`, 'tfSub'));
  const ix = Math.max(gx + gw + 128, 600);
  const line = (y, a, bb, cls = 'tfLbl') => { o.push(T(ix, y, a, 'tfSub'), T(ix, y + 18, bb, cls)); };
  line(gy + 8, `캐비닛 1장 (${L0.name} · P${L0.pitch})`, `${c1(cabW)} × ${c1(cabH)} mm → ${c0(rw)} × ${c0(rh)} px`);
  line(gy + 60, '캐비닛 크기 ÷ 피치', `${c1(cabW)} ÷ ${L0.pitch} = ${c0(rw)} px`);
  line(gy + 112, `전체 = 1장 × ${L0.cols} × ${L0.rows}`, `${c0(resW)} × ${c0(resH)} px`, 'tfLbl tfAcc');
  line(gy + 164, '대각 = √(가로² + 세로²) ÷ 25.4', `${f1(diag / 25.4)}인치 (${c0(diag)} mm)`);
  return svg(W, Math.max(gy + gh + 22, gy + 200), `캐비닛 격자: ${L0.name} ${L0.cols} × ${L0.rows}`, o.join(''));
}

/** 06 글자 각도 눈금 — Extron 권장 범위(15 ~ 20분)와 BDM(17.2분) · Extron 어림 규칙(19.1분)을 한 눈금에. (DEC-268) */
export function legibilityScaleSvg() {
  const W = 760, x0 = 140, x1 = 720, lo = 5, hi = 25, y = 96, o = [];
  const X = am => x0 + (am - lo) / (hi - lo) * (x1 - x0);
  const E = EXTRON_VW, bdm = arcMinOf(1, BDM_K), rule = arcMinOf(E.ruleTextMm, E.ruleDistMm);
  o.push(R(X(lo), y - 34, X(E.textTooSmall) - X(lo), 34, 'tfBandBad'));
  o.push(R(X(E.textTooSmall), y - 34, X(E.textMin) - X(E.textTooSmall), 34, 'tfBandOut'));
  o.push(R(X(E.textMin), y - 34, X(E.textMax) - X(E.textMin), 34, 'tfBandOk'));
  o.push(T((X(lo) + X(E.textTooSmall)) / 2, y - 13, '장시간 보기에 부족', 'tfBandTxt', 'middle'));
  o.push(T((X(E.textTooSmall) + X(E.textMin)) / 2, y - 13, '읽히지만 작음', 'tfBandTxt', 'middle'));
  o.push(T(X(E.textMax) + 10, y - 13, `← Extron 권장 ${E.textMin} ~ ${E.textMax}분`, 'tfBandTxt'));   // 띠 안은 세로 선이 지나가므로 띠 오른쪽에 적는다
  o.push(L(x0, y, x1, y, 'tfAxis'));
  for (let am = lo; am <= hi; am += 5) {
    o.push(L(X(am), y, X(am), y + 6, 'tfTick'));
    o.push(T(X(am), y + 20, `${am}분`, 'tfSub', 'middle'));
    o.push(T(X(am), y + 36, `× ${c0(ratioAt(am))}`, 'tfSub', 'middle'));
  }
  o.push(T(x0 - 34, y + 20, '보이는 각도', 'tfSub', 'end'), T(x0 - 34, y + 36, '거리 ÷ 글자 높이', 'tfSub', 'end'));
  o.push(L(X(bdm), y - 52, X(bdm), y, 'tfMark tfKey tfAcc'), T(X(bdm) - 6, y - 58, `BDM ${f1(bdm)}분 (× ${BDM_K})`, 'tfLbl tfAcc tfHalo', 'end'));
  o.push(L(X(rule), y - 52, X(rule), y, 'tfMark tfOk'), T(X(rule) + 6, y - 58, `Extron 어림 규칙 ${f1(rule)}분`, 'tfLbl tfOk tfHalo'));
  return svg(W, y + 48, `글자 각도 눈금: Extron 권장 ${E.textMin} ~ ${E.textMax}분, BDM ${f1(bdm)}분`, o.join(''));
}

/** data-fig 이름 → 그림 함수 */
export const FIGURES = Object.freeze({
  overview: overviewSvg, bdmRuler: bdmRulerSvg, ehSample: ehSampleSvg, arcmin: arcminSvg,
  pitchBars: pitchBarsSvg, fovTop: fovTopSvg, textAngle: textAngleSvg, cabinetGrid: cabinetGridSvg,
  legibilityScale: legibilityScaleSvg,
});
