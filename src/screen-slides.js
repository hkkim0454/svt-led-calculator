// 화면 콘텐츠 — 발표 장표 세 가지(보고서 · 키노트 · 대시보드)의 구성과 가독성 판정 (DEC-293). DOM 없음.
// 디스플레이 계산기 04 '자리에서 본 모습'(3D, display-3d.js 가 캔버스로 그림)과 기술 자료 탭 03절 그림
// (theory-figures.js 가 SVG 로 그림)이 같은 정의를 읽는다. 그래서 두 화면의 콘텐츠가 늘 같다.
//
// 좌표: 16:9 장표 1920 × 1080. 장표 세로 1080 = 540pt(파워포인트 와이드 기본, PT_RULE.slidePt)이므로 1pt = 2 단위.
// 글자의 y 는 글자 바닥선(baseline)이다. 장표 안 문구는 모두 예시이고 실제 고객 · 가격 정보는 넣지 않는다.
import { textLegibility, PT_RULE } from './display-calc.js?v=609';

export const SLIDE_W = 1920, SLIDE_H = 1080, PT_UNIT = SLIDE_H / PT_RULE.slidePt;
/** 화면 콘텐츠 종류 — 'sample' 은 글자 견본(기존 그림), 나머지는 발표 장표 */
export const CONTENT_KINDS = Object.freeze(['sample', 'report', 'keynote', 'dashboard', 'wide']);
export const SLIDE_KINDS = Object.freeze(['report', 'keynote', 'dashboard', 'wide']);
/** 장표 비율 — 선택 버튼 · 설명에 함께 적는다(DEC-314). 와이드는 32:9 이상에서 화면 비율만큼 늘어난다(DEC-311) */
export const CONTENT_RATIO = Object.freeze({ sample: '16:9', report: '16:9', keynote: '16:9', dashboard: '16:9', wide: '32:9 이상' });
export const CONTENT_LABEL = Object.freeze({ sample: '16:9 글자 견본', report: '보고서', keynote: '키노트', dashboard: '대시보드', wide: '와이드' });
/** 와이드 장표(DEC-297) — 32:9 = 3840 × 1080 단위. 세로는 다른 장표와 같아(1pt = 2 단위) 글자 크기 규칙이 같다 */
export const WIDE_W = 3840;
/** 쓰임새 — 화면에 고를 때 보이는 짧은 설명 */
export const CONTENT_USE = Object.freeze({
  sample: '16:9 판 · 글자 크기별 한계 거리',
  report: '회의 보고 · 표와 각주처럼 작은 글자',
  keynote: '발표 · 큰 숫자와 한 줄 메시지',
  dashboard: '상황실 · 작은 수치와 축 글자',
  wide: '가로로 긴 화면 · 화면 비율만큼 늘어나는 운영 상황판',
});
/** 판정 색 — 읽힘 · 한계 · 안 읽힘 */
export const JUDGE_COLOR = Object.freeze({ ok: '#22B573', edge: '#F5B400', no: '#E5484D' });
export const JUDGE_LABEL = Object.freeze({ ok: '읽힘', edge: '한계', no: '안 읽힘' });

const R = (x, y, w, h, fill, r = 0) => ({ t: 'rect', x, y, w, h, fill, r });
const Ln = (x1, y1, x2, y2, stroke, lw = 2) => ({ t: 'line', x1, y1, x2, y2, stroke, lw });
const Tx = (x, y, pt, text, fill, weight = 500, align = 'left') => ({ t: 'text', x, y, pt, text, fill, weight, align });

function report() {
  const ink = '#1C2026', sub = '#5E6672', acc = '#1F4FD8', hair = '#D9DDE3', o = [];
  for (let i = 1; i < 12; i++) o.push(R(96 + 1728 * i / 12, 0, 1, 1080, 'rgba(20,24,30,.035)'));   // 12칸 격자
  o.push(R(96, 70, 64, 6, acc));
  o.push(Tx(96, 120, 12, 'BUSINESS REVIEW  ·  02', acc, 700));
  o.push(Tx(96, 204, 36, '2026 상반기 운영 성과 요약', ink, 700));
  o.push(Tx(96, 258, 18, '주요 지표는 목표 대비 104% 를 달성했습니다', sub, 500));
  o.push(Ln(96, 296, 1824, 296, hair, 2));
  o.push(Tx(96, 352, 14, '핵심 성과', acc, 700));
  ['• 신규 설치 현장 24곳, 전년 대비 +18%', '• 평균 설치 기간 6.2일 → 5.1일', '• 고객 만족도 4.6 / 5.0'].forEach((s, i) => o.push(Tx(96, 420 + i * 70, 20, s, ink, 500)));
  // 표
  const cols = [1010, 1290, 1480, 1824];
  o.push(R(1000, 322, 824, 52, '#EEF2FB'));
  ['구분', '목표', '실적', '달성률'].forEach((s, i) => o.push(Tx(cols[i], 358, 14, s, acc, 700, i === 3 ? 'right' : 'left')));
  [['설치 현장', '20곳', '24곳', '120%'], ['설치 기간', '5.5일', '5.1일', '108%'], ['고객 만족도', '4.5', '4.6', '102%']].forEach((r, j) => {
    const y = 432 + j * 66;
    r.forEach((s, i) => o.push(Tx(cols[i], y, 14, s, i === 3 ? acc : ink, i === 3 ? 700 : 500, i === 3 ? 'right' : 'left')));
    o.push(Ln(1000, y + 22, 1824, y + 22, hair, 1.5));
  });
  // 핵심 숫자 띠
  o.push(R(96, 690, 1728, 220, '#F3F5F9', 8));
  [['24곳', '신규 설치 현장'], ['5.1일', '평균 설치 기간'], ['4.6', '고객 만족도']].forEach(([v, l], i) => {
    const x = 150 + i * 576;
    o.push(Tx(x, 800, 32, v, acc, 800), Tx(x, 856, 12, l, sub, 600));
  });
  o.push(Tx(96, 1004, 10, '주: 2026년 6월 30일 기준 사내 집계 · 예시 자료', sub, 500));
  o.push(Tx(1824, 1004, 10, '16:9 장표 · 02', sub, 600, 'right'));   // 비율 표기(DEC-314)
  return { bg: '#FFFFFF', els: o };
}

function keynote() {
  const sub = '#9AA3B2', acc = '#3D7BFF', o = [];
  o.push(Tx(160, 230, 14, '2026 MID-YEAR', acc, 700));
  o.push(Tx(150, 560, 150, '104%', '#FFFFFF', 800));
  o.push(R(160, 612, 120, 6, acc));
  o.push(Tx(160, 716, 40, '목표를 넘어선 상반기', '#FFFFFF', 700));
  o.push(Tx(160, 788, 18, '설치 현장 24곳 · 평균 설치 기간 5.1일 · 만족도 4.6', sub, 500));
  o.push(Tx(160, 996, 12, '운영 리뷰 · 예시 자료', sub, 500));
  o.push(Tx(1760, 996, 12, '16:9 장표 · 03', sub, 600, 'right'));   // 비율 표기(DEC-314)
  return { bg: '#050608', els: o };
}

function dashboard() {
  const ink = '#E8EDF5', sub = '#8A95A8', acc = '#3FD0FF', panel = '#1A2030', good = '#3DDC97', warn = '#FFB020', o = [];
  o.push(Tx(72, 100, 24, '통합 관제 현황', ink, 700));
  o.push(Tx(1848, 100, 14, '16:9 장표 · 2026-06-30 14:30 기준', sub, 500, 'right'));   // 비율 표기(DEC-314)
  [['가동 화면', '128 / 130', '정상 98.5%', good], ['평균 휘도', '812 nit', '목표 800 nit', sub], ['온도 경고', '3건', '1건 증가', warn], ['신호 끊김', '0건', '최근 24시간', good]].forEach(([l, v, d, c], i) => {
    const x = 72 + i * 450;
    o.push(R(x, 140, 426, 210, panel, 12), R(x, 140, 6, 210, c, 3));
    o.push(Tx(x + 34, 194, 12, l, sub, 600), Tx(x + 34, 284, 40, v, ink, 700), Tx(x + 34, 326, 12, d, c, 600));
  });
  // 막대 그래프
  o.push(R(72, 380, 1100, 640, panel, 12));
  o.push(Tx(108, 436, 16, '시간대별 콘텐츠 송출(건)', ink, 700));
  const vals = [12, 18, 26, 34, 29, 38, 31, 22], base = 930, top = 500, maxV = 40;
  for (let k = 0; k <= 4; k++) {
    const y = base - (base - top) * k / 4;
    o.push(Ln(150, y, 1136, y, 'rgba(255,255,255,.08)', 1.5), Tx(138, y + 7, 10, String(maxV * k / 4), sub, 500, 'right'));
  }
  vals.forEach((v, i) => {
    const x = 190 + i * 118, h = (base - top) * v / maxV;
    o.push(R(x, base - h, 64, h, i === 5 ? acc : 'rgba(63,208,255,.45)', 4));
    o.push(Tx(x + 32, 972, 10, `${String(6 + i * 2).padStart(2, '0')}시`, sub, 500, 'center'));
  });
  // 알림 목록
  o.push(R(1196, 380, 652, 640, panel, 12));
  o.push(Tx(1232, 436, 16, '최근 알림', ink, 700));
  [['14:12', 'B-3 캐비닛 온도 46℃', warn], ['13:58', 'S-Box 2 신호 재연결', good], ['13:20', '밝기 자동 조정 820 → 800', acc], ['12:47', '예약 콘텐츠 교체 완료', good], ['11:05', 'C-1 모듈 점검 예약', sub]].forEach(([t, s, c], i) => {
    const y = 512 + i * 96;
    o.push(R(1232, y - 14, 12, 12, c, 6), Tx(1262, y, 14, t, sub, 600), Tx(1360, y, 14, s, ink, 500));
    if (i < 4) o.push(Ln(1232, y + 40, 1812, y + 40, 'rgba(255,255,255,.07)', 1.5));
  });
  return { bg: '#10141B', els: o };
}

// 와이드 장표는 화면 비율만큼 가로로 늘어난다(DEC-311) — 32:9 보다 긴 화면(예: 48:9)에서도 같은 장표를 이어 붙이지 않고
//   한 장으로 꽉 채운다. 왼쪽 기둥과 오른쪽 알림은 폭이 그대로이고, 가운데(KPI 칸 · 추이 그래프)가 늘어난다.
//   w = 3840(32:9)이면 DEC-297 의 장표와 좌표가 하나도 다르지 않다.
const WIDE_KPI = [['평균 휘도', '812 nit', '목표 800 nit', 'sub'], ['소비전력', '18.4 kW', '전일 대비 −3%', 'good'], ['송출 콘텐츠', '1,284건', '오늘 누적', 'sub'],
  ['평균 온도', '38℃', '1곳 주의', 'warn'], ['신호 끊김', '0건', '최근 24시간', 'good'], ['가동 화면', '128대', '전체 130대', 'good'],
  ['예약 콘텐츠', '36건', '오늘 남음', 'sub'], ['점검 예정', '2곳', '이번 주', 'warn'], ['네트워크 지연', '12 ms', '평균', 'good'], ['밝기 자동 조정', '−2%', '오후 기준', 'sub']];
function wide(w = WIDE_W) {
  const ink = '#E8EDF5', sub = '#8A95A8', acc = '#3FD0FF', panel = '#151B27', good = '#3DDC97', warn = '#FFB020', o = [];
  const C = { sub, good, warn };
  const ratio = `${Math.round(w / (SLIDE_H / 9))}:9`;
  const rx = w - 1040, cx0 = 760, cw = rx - 40 - cx0;   // 오른쪽 알림 상자 x · 가운데 영역 시작 · 폭(32:9 = 2000)
  // 왼쪽 기둥 — 제목 · 전체 가동률 · 현장별 상태
  o.push(R(72, 72, 64, 6, acc));
  o.push(Tx(72, 124, 12, `OPERATIONS WALL  ·  ${ratio}`, acc, 700));
  o.push(Tx(72, 196, 32, '통합 운영 상황판', ink, 700));
  o.push(Tx(72, 244, 14, '전 현장 실시간 · 2026-06-30 14:30 기준', sub, 500));
  o.push(R(72, 280, 640, 330, panel, 14), R(72, 280, 6, 330, good, 3));
  o.push(Tx(112, 342, 14, '전체 가동률', sub, 600), Tx(108, 488, 72, '98.5%', good, 800));
  o.push(Tx(112, 546, 16, '128 / 130 화면 정상', ink, 600), Tx(112, 586, 12, '목표 97% 이상', sub, 500));
  o.push(R(72, 640, 640, 370, panel, 14));
  o.push(Tx(112, 698, 16, '현장별 상태', ink, 700));
  [['본사 로비', '정상', good], ['교육장 A', '정상', good], ['상황실', '온도 주의', warn], ['물류센터', '점검 예약', sub]].forEach(([nm, st, c], i) => {
    const y = 766 + i * 66;
    o.push(R(112, y - 14, 14, 14, c, 7), Tx(146, y, 14, nm, ink, 500), Tx(672, y, 14, st, c, 700, 'right'));
    if (i < 3) o.push(Ln(112, y + 30, 672, y + 30, 'rgba(255,255,255,.07)', 1.5));
  });
  // 가운데 — KPI 칸(폭 380 이상, 들어가는 만큼 최대 10칸) · 24시간 추이
  const nK = Math.max(5, Math.min(WIDE_KPI.length, Math.floor((cw + 25) / 405))), kw = (cw - 25 * (nK - 1)) / nK;
  WIDE_KPI.slice(0, nK).forEach(([l, v, dl, ck], i) => {
    const x = cx0 + i * (kw + 25), c = C[ck];
    o.push(R(x, 140, kw, 210, panel, 14), R(x, 140, kw, 5, c, 2));
    o.push(Tx(x + 32, 196, 12, l, sub, 600), Tx(x + 32, 286, 40, v, ink, 700), Tx(x + 32, 328, 12, dl, c, 600));
  });
  o.push(R(cx0, 380, cw, 630, panel, 14));
  o.push(Tx(800, 438, 16, '24시간 소비전력 추이(kW)', ink, 700));
  const lg = cx0 + cw - 380;
  o.push(R(lg, 418, 22, 6, acc, 3), Tx(lg + 34, 428, 12, '오늘', sub, 600), R(lg + 130, 418, 22, 6, 'rgba(255,255,255,.35)', 3), Tx(lg + 164, 428, 12, '어제', sub, 600));
  const x0 = 880, x1 = cx0 + cw - 60, yb = 930, yt = 500, maxV = 25;
  for (let k = 0; k <= 5; k++) {
    const y = yb - (yb - yt) * k / 5;
    o.push(Ln(x0, y, x1, y, 'rgba(255,255,255,.07)', 1.5), Tx(x0 - 16, y + 7, 10, String(maxV * k / 5), sub, 500, 'right'));
  }
  const today = [9, 8, 8, 7, 7, 8, 11, 14, 17, 19, 20, 21, 20, 21, 22, 21, 20, 19, 18, 17, 15, 13, 11, 10];
  const yest = [10, 9, 9, 8, 8, 9, 12, 15, 18, 20, 21, 22, 22, 22, 23, 22, 21, 20, 19, 18, 16, 14, 12, 11];
  const X = i => x0 + (x1 - x0) * i / 23, Y = v => yb - (yb - yt) * v / maxV;
  for (let i = 1; i < 24; i++) {
    o.push(Ln(X(i - 1), Y(yest[i - 1]), X(i), Y(yest[i]), 'rgba(255,255,255,.28)', 3));
    o.push(Ln(X(i - 1), Y(today[i - 1]), X(i), Y(today[i]), acc, 5));
  }
  o.push(R(X(14) - 9, Y(today[14]) - 9, 18, 18, acc, 9));
  o.push(R(X(14) - 70, Y(today[14]) - 74, 140, 44, '#0B0F16', 8), Tx(X(14), Y(today[14]) - 42, 14, '22.0 kW', ink, 700, 'center'));
  for (let i = 0; i < 24; i += 3) o.push(Tx(X(i), 972, 10, `${String(i).padStart(2, '0')}시`, sub, 500, 'center'));
  // 오른쪽 — 최근 알림
  o.push(R(rx, 140, 968, 870, panel, 14));
  o.push(Tx(rx + 40, 198, 16, '최근 알림', ink, 700), Tx(rx + 928, 198, 12, '전체 보기', acc, 600, 'right'));
  [['14:12', '상황실 B-3 캐비닛 온도 46℃', warn], ['13:58', '교육장 A S-Box 2 신호 재연결', good], ['13:20', '본사 로비 밝기 자동 조정 820 → 800', acc], ['12:47', '물류센터 예약 콘텐츠 교체 완료', good], ['11:05', '물류센터 C-1 모듈 점검 예약', sub], ['10:32', '교육장 A 전원 순차 투입 완료', good], ['09:15', '본사 로비 오전 일정 송출 시작', acc]].forEach(([t, msg, c], i) => {
    const y = 280 + i * 104;
    o.push(R(rx + 40, y - 15, 14, 14, c, 7), Tx(rx + 74, y, 14, t, sub, 600), Tx(rx + 180, y, 14, msg, ink, 500));
    if (i < 6) o.push(Ln(rx + 40, y + 44, rx + 928, y + 44, 'rgba(255,255,255,.07)', 1.5));
  });
  o.push(Tx(72, 1052, 10, '운영 상황판 · 예시 자료', sub, 500), Tx(w - 72, 1052, 10, `${ratio} 와이드 장표`, sub, 500, 'right'));
  return { bg: '#0B0F16', els: o, w };
}

const BUILD = { report, keynote, dashboard, wide };
/** 장표 구성 — { bg, els: [{t:'rect'|'line'|'text', ...}], w: 장표 가로(단위, 16:9 = 1920 · 32:9 = 3840) }. 모르는 종류면 null. */
//   aspect: 화면 가로 ÷ 세로. 와이드 장표만 쓴다 — 32:9 보다 긴 화면이면 그 비율로 늘어나 한 장으로 꽉 찬다(DEC-311).
//   상한 WIDE_MAX(12:1)보다 긴 화면은 그 장표를 좌우로 이어 붙인다. 다른 장표는 16:9 그대로다.
export const WIDE_MAX = SLIDE_H * 12;
export function slideLayout(kind, aspect) {
  if (!BUILD[kind]) return null;
  const ww = kind === 'wide' && Number(aspect) > 0 ? Math.min(WIDE_MAX, Math.max(WIDE_W, Math.round(SLIDE_H * Number(aspect)))) : WIDE_W;
  const l = kind === 'wide' ? wide(ww) : BUILD[kind]();
  return { w: SLIDE_W, ...l };
}

/**
 * 장표를 화면(가로 ÷ 세로 = aspect)에 띄운 SVG 문자열 — LED 설계 03 미리보기용(DEC-311). DOM 없음.
 *   채우는 규칙은 slideFit 과 같다(16:9 장표는 세로를 채우고 가로로 긴 화면은 좌우로 이어 붙인다 · 와이드는 늘어난다).
 * @param {string} kind
 * @param {number} aspect
 * @param {number} [height=1080]  SVG 세로(px)
 * @returns {string|null}
 */
export function slideSvgMarkup(kind, aspect, height = 1080) {
  const lay = slideLayout(kind, aspect);
  if (!lay || !(aspect > 0)) return null;
  const H = height, W = Math.round(H * aspect), f = slideFit(W, H, lay.w);
  const e = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const q = v => Math.round(v * 100) / 100;
  const body = lay.els.map(el => el.t === 'rect'
    ? `<rect x="${q(el.x)}" y="${q(el.y)}" width="${q(el.w)}" height="${q(el.h)}" rx="${el.r || 0}" fill="${el.fill}"/>`
    : el.t === 'line'
    ? `<line x1="${q(el.x1)}" y1="${q(el.y1)}" x2="${q(el.x2)}" y2="${q(el.y2)}" stroke="${el.stroke}" stroke-width="${el.lw}"/>`
    : `<text x="${q(el.x)}" y="${q(el.y)}" font-size="${q(el.pt * PT_UNIT)}" font-weight="${el.weight}" fill="${el.fill}" text-anchor="${el.align === 'right' ? 'end' : el.align === 'center' ? 'middle' : 'start'}">${e(el.text)}</text>`).join('');
  const tiles = f.xs.map(x => `<g transform="translate(${q(x)} ${q(f.y)}) scale(${f.s.toFixed(5)})">${body}</g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="'Pretendard','Noto Sans KR','Malgun Gothic','Apple SD Gothic Neo',sans-serif">`
    + `<rect width="${W}" height="${H}" fill="${lay.bg}"/>${tiles}</svg>`;
}

/** 글자 상자 어림(장표 단위) — 한글 1em · 그 밖 0.58em · 빈칸 0.3em. 캔버스 · SVG 가 같은 값으로 판정 테두리를 그린다. */
export function textBox(el) {
  const em = el.pt * PT_UNIT;
  let w = 0;
  for (const ch of el.text) w += ch === ' ' ? 0.3 : /[\u3131-\uD79D]/.test(ch) ? 1 : 0.58;
  w *= em * (el.weight >= 700 ? 1.03 : 1);
  const x = el.align === 'right' ? el.x - w : el.align === 'center' ? el.x - w / 2 : el.x;
  return { x, y: el.y - em * 0.86, w, h: em * 1.08 };
}

/**
 * 장표의 글자마다 지금 자리에서 읽히는지 판정한다.
 * @param {object} layout  slideLayout() 결과
 * @param {{d:number, screenW:number, screenH:number}} p  자리 거리와 화면 크기(mm)
 * @returns {{marks:Array<{i:number, grade:string, pt:number, far:number}>, count:{ok:number,edge:number,no:number}, minOkPt:number|null, maxNoPt:number|null}|null}
 */
export function judgeSlide(layout, { d, screenW, screenH } = {}) {
  if (!layout) return null;
  const marks = [], count = { ok: 0, edge: 0, no: 0 };
  const memo = new Map();
  layout.els.forEach((el, i) => {
    if (el.t !== 'text') return;
    if (!memo.has(el.pt)) memo.set(el.pt, textLegibility({ d, pt: el.pt, screenW, screenH, aspect: (layout.w || SLIDE_W) / SLIDE_H }));
    const j = memo.get(el.pt);
    if (!j) return;
    marks.push({ i, grade: j.grade, pt: el.pt, far: j.far });
    count[j.grade]++;
  });
  if (!marks.length) return null;
  const okPts = marks.filter(m => m.grade === 'ok').map(m => m.pt), noPts = marks.filter(m => m.grade !== 'ok').map(m => m.pt);
  return { marks, count, minOkPt: okPts.length ? Math.min(...okPts) : null, maxNoPt: noPts.length ? Math.max(...noPts) : null };
}

/**
 * 16:9 장표가 화면(가로 × 세로)에 들어가는 자리 — ptToEh 와 같은 규칙(가로로 긴 화면은 세로를 채운다).
 *   xs: 장표를 놓을 가로 위치들(DEC-295). 16:9 보다 가로로 긴 화면은 같은 장표를 가운데에 두고 좌우로 이어 붙여
 *   화면을 채운다(양 끝은 잘린다). 16:9 이하면 가운데 한 장뿐이다.
 */
//   slideW: 장표 가로(단위). 32:9 와이드 장표는 3840 — 32:9 보다 좁은 화면에서는 가로를 채우고 위아래가 남는다(DEC-297).
export function slideFit(w, h, slideW = SLIDE_W) {
  const s = Math.min(h / SLIDE_H, w / slideW), tw = slideW * s, x = (w - tw) / 2, xs = [x];
  for (let k = 1; x - k * tw > -tw + 1e-6; k++) xs.push(x - k * tw, x + k * tw);
  xs.sort((a, b) => a - b);
  return { s, x, y: (h - SLIDE_H * s) / 2, xs };
}
