// theory-figures.js — '기술 근거' 탭(theory.html)의 그림. (DEC-238)
// ─────────────────────────────────────────────────────────────────────────────
// 그림만 그린다(SVG 문자열). 숫자는 손으로 적지 않고 계산 모듈의 상수와 모델 자료에서 구한다 —
//   디스플레이 계산기 판정(VIEW_RULES) · BDM 기준선(BDM_GUIDES) · 삼성 실측 모델(MP012F) · 1분각 상수.
//   그래서 계산 규칙이 바뀌면 그림의 숫자도 함께 바뀐다(CLAUDE.md 규칙 1). DOM 없이 Node 에서도 돈다.
// 색은 theory.css 의 클래스(.tf…)가 styles.css 의 변수로 칠한다. 여기에는 색 값을 적지 않는다.
// ─────────────────────────────────────────────────────────────────────────────
import { MODELS } from './models.js?v=535';
import { VIEW_RULES as DC_RULES, BDM_GUIDES } from './display-calc.js?v=535';

/** 1분각으로 보이는 거리 ÷ 크기 = 1 ÷ tan(1/60°) ≈ 3,438 */
export const ARCMIN_K = 1 / Math.tan(Math.PI / 180 / 60);
/** BDM 상수 200 — 글자 높이가 거리의 200분의 1(ANSI/INFOCOMM V202.01) */
export const BDM_K = 200;
/** 사내 권장 BDM — 2.5%EH = 화면 세로 × 5 */
export const HOUSE_EH = 2.5;
/** 16:9 화면의 가로 ÷ 대각 */
const W_PER_DIAG = 16 / Math.hypot(16, 9);
/** 화면 가로가 deg 로 보이는 거리 ÷ 대각(16:9) */
export const diagFactor = deg => W_PER_DIAG / (2 * Math.tan(deg / 2 * Math.PI / 180));
/** 그림에 쓰는 시야각 기준 — THX 40° · SMPTE 30° */
export const FOV_STD = Object.freeze({ thx: 40, smpte: 30 });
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
/** 앉은 사람(옆모습) — 발끝 x, 바닥 y, 1 m 당 픽셀 s */
const sitter = (x, floor, s) => {
  const eye = floor - 1.2 * s, seat = floor - 0.45 * s;
  return `<g class="tfPerson"><circle cx="${n(x)}" cy="${n(eye)}" r="${n(0.11 * s)}"/>`
    + `<path d="M${n(x)} ${n(eye + 0.12 * s)}L${n(x)} ${n(seat)}L${n(x - 0.42 * s)} ${n(seat)}L${n(x - 0.42 * s)} ${n(floor)}"/></g>`;
};

/** 예시 LED 의 크기 · 해상도 · 대각(모델 자료에서) */
export function figLed() {
  const m = MODELS.find(x => x.id === FIG_LED.model);
  const w = m.cabW * FIG_LED.cols, h = m.cabH * FIG_LED.rows;
  return {
    model: m, w, h, diag: Math.hypot(w, h), inch: Math.hypot(w, h) / 25.4,
    resW: m.resW * FIG_LED.cols, resH: m.resH * FIG_LED.rows,
  };
}

/** 01 한 장 요약 — 옆에서 본 방 하나에 세 질문의 거리를 함께 놓는다. */
export function overviewSvg() {
  const led = figLed(), H = led.h / 1000;
  const near = led.model.pitch * DC_RULES.ledNearK;                  // 사내 기준: 피치(mm) × 3 = m
  const far = H * BDM_K * HOUSE_EH / 100;                             // 화면 세로 × 5
  const limit = H * DC_RULES.farFactor;                               // 최대 적정 거리(× 6)
  const c40 = led.diag / 1000 * diagFactor(FOV_STD.thx), c30 = led.diag / 1000 * diagFactor(FOV_STD.smpte);
  const maxM = Math.ceil(limit + 1.2), x0 = 64, W = 760, s = (W - x0 - 24) / maxM, X = m => x0 + m * s;
  const floor = 206, bottom = 0.8, Y = m => floor - m * s;
  const o = [];
  // 편한 시야각 구간(바닥 위로 옅게)
  o.push(R(X(c40), Y(2.6), (c30 - c40) * s, 2.6 * s, 'tfZoneComfort'));
  o.push(T((X(c40) + X(c30)) / 2, Y(2.6) + 15, `③ 편한 시야각 ${FOV_STD.smpte} ~ ${FOV_STD.thx}°`, 'tfLbl tfOn', 'middle'));
  o.push(T((X(c40) + X(c30)) / 2, Y(2.6) + 30, `${f1(c40)} ~ ${f1(c30)} m`, 'tfSub', 'middle'));
  // 벽 · 바닥 · 화면
  o.push(L(x0, floor, W - 16, floor, 'tfFloor'), L(x0, floor, x0, Y(3.2), 'tfWall'));
  o.push(R(x0 - 2, Y(bottom + H), 7, H * s, 'tfScreen', 2));
  o.push(T(x0 - 10, Y(bottom + H / 2) + 4, '화면', 'tfLbl', 'end'));
  // 앉은 사람: 가장 가까운 자리 · 가장 먼 자리
  o.push(sitter(X(near), floor, s), sitter(X(far), floor, s));
  // 바닥 아래 거리 띠
  const band = (a, b, cls, label) => {
    const w = (b - a) * s;
    o.push(R(X(a), floor + 8, w, 20, cls, 3));
    if (w > 70) o.push(T(X(a) + w / 2, floor + 22, label, 'tfBandTxt', 'middle'));
  };
  band(0, near, 'tfBandBad', '픽셀이 보임');
  band(near, far, 'tfBandOk', '픽셀이 보이지 않고 글자가 읽힘');
  band(far, limit, 'tfBandWarn', '× 5 ~ × 6');
  band(limit, maxM, 'tfBandOut', '큰 글씨만');
  // 기준선과 이름표
  const mark = (m, y, cls, a, b) => {
    o.push(L(X(m), Y(3.05), X(m), floor + 28, `tfMark ${cls}`));
    o.push(T(X(m) + 5, y, a, `tfLbl ${cls}`), T(X(m) + 5, y + 15, b, 'tfSub'));
  };
  mark(near, 24, 'tfOk', `② 가장 가까운 자리 ${f2(near)} m`, `피치 ${led.model.pitch} mm × ${DC_RULES.ledNearK}`);
  mark(far, 24, 'tfAcc', `① 가장 먼 자리 ${f2(far)} m`, `화면 세로 × ${BDM_K * HOUSE_EH / 100} (사내 권장)`);
  mark(limit, 62, 'tfWarn', `최대 적정 ${f2(limit)} m`, `화면 세로 × ${DC_RULES.farFactor}`);
  // 거리 눈금
  for (let m = 0; m <= maxM; m++) {
    o.push(L(X(m), floor + 30, X(m), floor + 35, 'tfTick'));
    o.push(T(X(m), floor + 48, m === maxM ? `${m} m` : String(m), 'tfAxis', 'middle'));
  }
  return svg(W, 262, '한 장 요약 그림: 가장 가까운 자리 · 편한 시야각 · 가장 먼 자리', o.join(''));
}

/** 03 BDM 거리 자 — 화면 세로를 1 로 놓고 기준선 넷을 같은 색으로 놓는다. */
export function bdmRulerSvg() {
  const g = BDM_GUIDES.map(b => ({ ...b, k: BDM_K * b.eh / 100 }));
  const maxK = Math.ceil(g[g.length - 1].k + 1), x0 = 78, W = 760, s = (W - x0 - 30) / maxK, X = k => x0 + k * s;
  const y = 96, o = [];
  // 화면 세로 1 칸(왼쪽)
  o.push(R(18, y - 46, 10, 46, 'tfScreen', 2), T(34, y - 30, '화면', 'tfSub'), T(34, y - 16, '세로 1', 'tfSub'));
  // 구간: 그 거리에서 읽히는 가장 작은 글자
  let prev = 0;
  g.forEach(b => {
    o.push(R(X(prev), y - 18, (b.k - prev) * s, 18, `tfSeg ${b.id}`, 2));
    o.push(T((X(prev) + X(b.k)) / 2, y - 5, `글자 ≥ ${b.eh}%`, 'tfSegTxt', 'middle'));
    prev = b.k;
  });
  o.push(R(X(prev), y - 18, (maxK - prev) * s, 18, 'tfSeg tfSegOff', 2));
  o.push(T((X(prev) + X(maxK)) / 2, y - 5, '더 큰 글씨', 'tfSegTxt', 'middle'));
  // 눈금 · 기준선
  o.push(L(X(0), y, X(maxK), y, 'tfFloor'));
  for (let k = 0; k <= maxK; k++) {
    o.push(L(X(k), y, X(k), y + 6, 'tfTick'));
    o.push(T(X(k), y + 20, k === 0 ? '화면' : `× ${k}`, 'tfAxis', 'middle'));
  }
  g.forEach((b, i) => {
    const ly = y + 44 + (i % 2) * 34;
    o.push(L(X(b.k), y - 26, X(b.k), ly - 12, `tfMark ${b.id}${b.key ? ' tfKey' : ''}`));
    o.push(`<circle class="tfDot ${b.id}" cx="${n(X(b.k))}" cy="${y - 26}" r="${b.key ? 6 : 4.5}"/>`);
    o.push(T(X(b.k), ly, `× ${b.k} · ${b.name}`, `tfLbl ${b.id}`, 'middle'), T(X(b.k), ly + 14, `BDM ${b.eh}%`, 'tfSub', 'middle'));
  });
  return svg(W, 196, 'BDM 거리 자: 화면 세로의 4 · 5 · 6 · 8배', o.join(''));
}

/** 03 글자 높이 비교 — 16:9 화면에 %EH 글자를 실제 비율로 놓는다. */
export function ehSampleSvg() {
  const W = 760, sw = 480, sh = 270, sx = 230, sy = 16, o = [];
  o.push(R(sx, sy, sw, sh, 'tfScreenFace', 6));
  const rows = [...BDM_GUIDES].sort((a, b) => a.eh - b.eh);
  let y = sy + 40;
  rows.forEach(b => {
    const h = sh * b.eh / 100;                      // 글자 높이(px) = 화면 세로 × %EH
    const fs = h / 0.72;                            // 대문자 높이 ≈ 글자 크기 × 0.72
    y += h * 2.2 + 14;
    o.push(`<text class="tfSample" x="${sx + 22}" y="${n(y)}" font-size="${n(fs)}">가나다라마바사 ABCDEFG 0123</text>`);
    o.push(L(sx - 12, y - h, sx - 4, y - h, `tfMark ${b.id}`), L(sx - 12, y, sx - 4, y, `tfMark ${b.id}`));
    o.push(T(sx - 20, y - h / 2 - 3, `${b.eh}% · × ${2 * b.eh}`, `tfLbl ${b.id}`, 'end'));
    o.push(T(sx - 20, y - h / 2 + 11, b.short, 'tfSub', 'end'));
  });
  o.push(T(sx + sw / 2, sy + sh + 22, '16:9 화면 · 글자 높이는 실제 비율', 'tfSub', 'middle'));
  return svg(W, sy + sh + 32, '화면 세로에서 글자가 차지하는 비율 2 · 2.5 · 3 · 4%', o.join(''));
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

/** 04 피치별 최소 시청거리 — 1분각 계산(× 3.44)과 사내 기준(× 3). */
export function pitchBarsSvg() {
  const W = 760, x0 = 92, rowH = 30, top = 30, o = [];
  const rows = FIG_PITCHES.map(p => ({ p, arc: p * ARCMIN_K / 1000, house: p * DC_RULES.ledNearK }));
  const maxM = Math.ceil(rows[rows.length - 1].arc + 1), s = (W - x0 - 70) / maxM, X = m => x0 + m * s;
  const bottom = top + rows.length * rowH;
  for (let m = 0; m <= maxM; m += 2) {
    o.push(L(X(m), top - 6, X(m), bottom, 'tfGrid'), T(X(m), bottom + 16, m === maxM ? `${m} m` : String(m), 'tfAxis', 'middle'));
  }
  rows.forEach((r, i) => {
    const y = top + i * rowH;
    o.push(T(x0 - 12, y + 16, `P${r.p}`, 'tfLbl', 'end'));
    o.push(R(X(0), y + 4, r.arc * s, 16, 'tfBar', 3));
    o.push(T(X(r.arc) + 6, y + 16, `${f1(r.arc)} m`, 'tfSub'));
    o.push(L(X(r.house), y + 1, X(r.house), y + 23, 'tfHouse'));
  });
  o.push(R(x0, 4, 14, 10, 'tfBar', 2), T(x0 + 20, 13, `1분각 계산 (피치 × ${f2(ARCMIN_K / 1000)})`, 'tfSub'));
  o.push(L(x0 + 230, 2, x0 + 230, 16, 'tfHouse'), T(x0 + 238, 13, `사내 기준 (피치 × ${DC_RULES.ledNearK}) · 디스플레이 계산기 판정`, 'tfSub'));
  return svg(W, bottom + 26, '피치별 최소 시청거리 막대그래프', o.join(''));
}

/** 05 시야각 — 위에서 본 화면과 THX 40° · SMPTE 30° 자리. */
export function fovTopSvg() {
  const W = 760, cx = 300, sy = 30, sw = 220, o = [];
  const scale = sw / W_PER_DIAG;                   // 대각 1 의 픽셀
  const d40 = diagFactor(FOV_STD.thx) * scale, d30 = diagFactor(FOV_STD.smpte) * scale;
  o.push(R(cx - sw / 2, sy - 7, sw, 7, 'tfScreen', 2), T(cx, sy - 12, '화면 (위에서 본 모습)', 'tfSub', 'middle'));
  o.push(R(cx - sw * 0.9, sy + d40, sw * 1.8, d30 - d40, 'tfZoneComfort', 4));
  const fan = (d, cls) => `<path class="${cls}" d="M${cx} ${n(sy + d)} L${n(cx - sw / 2)} ${sy} L${n(cx + sw / 2)} ${sy} Z"/>`;
  o.push(fan(d30, 'tfFan tfFan30'), fan(d40, 'tfFan tfFan40'));
  o.push(`<circle class="tfDot tfOkDot" cx="${cx}" cy="${n(sy + d40)}" r="6"/><circle class="tfDot tfAccDot" cx="${cx}" cy="${n(sy + d30)}" r="6"/>`);
  o.push(T(cx + 12, sy + d40 - 14, `THX ${FOV_STD.thx}°`, 'tfLbl tfOk'), T(cx + 12, sy + d30 + 20, `SMPTE ${FOV_STD.smpte}°`, 'tfLbl tfAcc'));
  const bx = cx + sw * 0.9 + 30;
  o.push(L(bx, sy, bx, sy + d30, 'tfDim'));
  o.push(L(bx - 5, sy + d40, bx + 5, sy + d40, 'tfDim'), L(bx - 5, sy + d30, bx + 5, sy + d30, 'tfDim'));
  o.push(T(bx + 12, sy + d40 + 4, `대각 × ${f2(diagFactor(FOV_STD.thx))} : 몰입감이 가장 큼`, 'tfLbl'));
  o.push(T(bx + 12, sy + d30 + 4, `대각 × ${f2(diagFactor(FOV_STD.smpte))} : 편안함`, 'tfLbl'));
  o.push(T(bx + 12, sy + (d40 + d30) / 2 + 4, '이 사이가 주로 앉기 좋은 자리', 'tfSub'));
  return svg(W, n(sy + d30 + 40), '시야각: 화면이 30° 와 40° 로 보이는 거리', o.join(''));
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

/** 07 캐비닛 격자 — 캐비닛 1장 해상도 × 장수 = 전체 해상도. */
export function cabinetGridSvg() {
  const led = figLed(), m = led.model, W = 880, o = [];
  const cw = 112, ch = cw * m.cabH / m.cabW, gx = 40, gy = 34;
  for (let r = 0; r < FIG_LED.rows; r++) for (let c = 0; c < FIG_LED.cols; c++) {
    o.push(R(gx + c * cw, gy + r * ch, cw, ch, 'tfCab'));
    o.push(T(gx + c * cw + cw / 2, gy + r * ch + ch / 2 + 4, `${m.resW} × ${m.resH}`, 'tfCabTxt', 'middle'));
  }
  const gw = cw * FIG_LED.cols, gh = ch * FIG_LED.rows;
  o.push(R(gx, gy, gw, gh, 'tfCabOut'));
  o.push(L(gx, gy - 14, gx + gw, gy - 14, 'tfDim'), T(gx + gw / 2, gy - 20, `${FIG_LED.cols}장 · ${c1(led.w)} mm`, 'tfSub', 'middle'));
  o.push(L(gx + gw + 14, gy, gx + gw + 14, gy + gh, 'tfDim'), T(gx + gw + 20, gy + gh / 2 + 4, `${FIG_LED.rows}장 · ${c1(led.h)} mm`, 'tfSub'));
  const ix = gx + gw + 128;
  const line = (y, a, b, cls = 'tfLbl') => { o.push(T(ix, y, a, 'tfSub'), T(ix, y + 18, b, cls)); };
  line(gy + 8, `캐비닛 1장 (${m.id} · P${m.pitch})`, `${c1(m.cabW)} × ${c1(m.cabH)} mm → ${m.resW} × ${m.resH} px`);
  line(gy + 60, '캐비닛 크기 ÷ 피치', `${c1(m.cabW)} ÷ ${m.pitch} = ${c0(m.cabW / m.pitch)} px`);
  line(gy + 112, `전체 = 1장 × ${FIG_LED.cols} × ${FIG_LED.rows}`, `${c0(led.resW)} × ${c0(led.resH)} px`, 'tfLbl tfAcc');
  line(gy + 164, '대각 = √(가로² + 세로²) ÷ 25.4', `${f1(led.inch)}인치 (${c0(led.diag)} mm)`);
  return svg(W, gy + gh + 22, `캐비닛 격자: ${m.id} ${FIG_LED.cols} × ${FIG_LED.rows}`, o.join(''));
}

/** data-fig 이름 → 그림 함수 */
export const FIGURES = Object.freeze({
  overview: overviewSvg, bdmRuler: bdmRulerSvg, ehSample: ehSampleSvg, arcmin: arcminSvg,
  pitchBars: pitchBarsSvg, fovTop: fovTopSvg, textAngle: textAngleSvg, cabinetGrid: cabinetGridSvg,
});
