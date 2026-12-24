// display-views.js — '디스플레이 계산기' 탭의 도면 세 가지(측면 · 전면 · 상단 보기). DOM 없음. (DEC-208)
// ─────────────────────────────────────────────────────────────────────────────
// 계산은 display-calc.js 를 부르기만 하고, 그 결과를 SVG 글자로 바꾼다. 화면(display-app.js)은 이 글자를
//   그대로 넣는다. 색은 여기서 정하지 않는다 — class 만 붙이고 값은 display.css 가 정한다.
//   단위: 입력은 모두 mm, 도면의 숫자는 m(소수 둘째 자리).
// ─────────────────────────────────────────────────────────────────────────────
import { VIEW_RULES, viewRanges, planCellSize, planRows, seatInfo, bdmGuides, bdmBands, bdmTicks, bdmBandGrade, bdmDistance, nearEaseMm, MEETING_TABLE, MEETING_LIMIT, PT_SAMPLES, PT_RULE, ptToEh } from './display-calc.js?v=619';

const DEG = 180 / Math.PI;
const n = v => Math.round(v * 10) / 10;                       // 좌표는 소수 한 자리
const f2 = mm => (mm / 1000).toFixed(2);                      // 치수 글자(m)
const fm = mm => String(Math.round(mm / 10) / 100);           // 폭 글자(m, 뒤의 0 은 뺀다)
const fx = v => String(Math.round(v * 10) / 10);              // 배수 글자(소수 한 자리, 뒤의 0 은 뺀다)
const txt = (x, y, s, cls = 'dvDim', anchor = 'middle') =>
  `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" class="${cls}">${s}</text>`;
const line = (x1, y1, x2, y2, cls) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" class="${cls}"/>`;
const rect = (x, y, w, h, cls, extra = '') =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, w))}" height="${n(Math.max(0, h))}" class="${cls}"${extra}/>`;
const open = (w, h, label, extra = '') =>
  `<svg class="dvSvg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" preserveAspectRatio="xMidYMid meet"${extra}>`;

/**
 * 앉은 사람의 옆모습(화면 쪽 = 왼쪽을 본다)과 의자 — 실제 치수(mm)로 그린 채운 그림이다. (DEC-236)
 *   눈은 시선이 모이는 점(ex · eyeY)이고 머리는 그 뒤에 있다. 좌판 높이 450, 무릎은 눈에서 450 앞, 등받이 위끝 920.
 *   앉은 눈높이가 낮게 들어와도 몸이 뒤집히지 않게 좌판 높이를 눈높이에 맞춰 낮춘다.
 * @param {number} ex 눈의 가로 위치(px)  @param {number} eyeY 눈의 세로 위치(px)  @param {number} floorY 바닥(px)
 * @param {number} s px/mm  @param {string} [tone] 'far' 면 맨 뒷줄(옅게)
 */
export function seated(ex, eyeY, floorY, s, tone = '') {
  const E = Math.max(700, (floorY - eyeY) / s), seat = Math.min(450, E - 560), lap = seat + 165;
  const X = mm => n(ex + mm * s), Y = mm => n(floorY - mm * s);
  const chair = `M${X(-320)} ${Y(seat)}H${X(270)}M${X(255)} ${Y(seat)}L${X(320)} ${Y(seat + 470)}`
    + `M${X(-285)} ${Y(seat)}V${Y(0)}M${X(245)} ${Y(seat)}V${Y(0)}`;
  const body = `M${X(45)} ${Y(E - 95)}L${X(-15)} ${Y(E - 195)}Q${X(-50)} ${Y(E - 420)} ${X(-10)} ${Y(lap)}`
    + `L${X(-385)} ${Y(lap - 10)}Q${X(-455)} ${Y(lap - 15)} ${X(-452)} ${Y(seat + 30)}L${X(-432)} ${Y(70)}`
    + `L${X(-570)} ${Y(45)}Q${X(-590)} ${Y(0)} ${X(-565)} ${Y(0)}H${X(-325)}V${Y(seat + 12)}H${X(200)}`
    + `Q${X(255)} ${Y(seat + 20)} ${X(245)} ${Y(seat + 150)}L${X(195)} ${Y(E - 235)}Q${X(188)} ${Y(E - 125)} ${X(120)} ${Y(E - 100)}Z`;
  const arm = `M${X(85)} ${Y(E - 215)}L${X(105)} ${Y(lap + 95)}L${X(-190)} ${Y(lap + 25)}`;
  return `<g class="dvSitter${tone ? ` ${tone}` : ''}"><path class="dvChair" d="${chair}"/><path class="dvPerson" d="${body}"/>`
    + `<path class="dvArm" d="${arm}"/>`
    + `<ellipse class="dvHead" cx="${X(78)}" cy="${Y(E + 12)}" rx="${n(Math.max(3, 92 * s))}" ry="${n(Math.max(3.4, 108 * s))}"/></g>`;
}

/** 단(계단식 객석 · 상황실) — LED 설계에서 가져온 배치일 때만 있다(DEC-328) */
const risersOf = p => (layoutOf(p) === LED_LAYOUT ? p.ledSeats.risers || [] : []);
/** 그 자리의 바닥 높이(mm). x 를 주지 않으면 그 거리에서 가장 높은 단. 단이 없으면 0. */
export function floorAt(p, d, x = null) {
  return Math.max(0, ...risersOf(p).filter(r => Math.abs(d - r.z) <= r.d / 2 + 10 && (x == null || Math.abs(x - r.x) <= r.w / 2 + 10)).map(r => r.h));
}

/**
 * 측면 보기 — 방을 옆에서 자른 모습. 화면 높이 · 눈높이 · 시선 · 올려다보는 각도.
 * @param {object} p { roomD, ceiling, screenH, bottom, near, far, eye, nearLimit } mm — nearLimit 은 가장 가까운 자리 한계(DEC-227)
 */
/**
 * 바닥 읽힘 색을 부드럽게 잇는 그라데이션(DEC-252) — 같은 단계 색(g · y · o · r) 안에서는 0.5 배 칸마다 진하기를
 *   끊어 칠하지 않고, 칸 가운데마다 그 칸의 진하기를 멈춤점(stop)으로 두어 한 장으로 잇는다. 색이 바뀌는 곳
 *   (× 4 · × 5 · × 6)만 경계가 남는다. 색 · 진하기 값은 display.css 의 .dvStop[data-b] 가 정한다.
 * @param {string} prefix  그림마다 다른 id 앞부분(측면 · 상단 보기가 한 페이지에 함께 있다)
 * @param {(d:number)=>number} toPx  거리(mm) → 그림 좌표
 * @returns {{ defs:string, fill:(grade:string)=>string }}
 */
function bdmGradients(prefix, { screenH, roomD }, horizontal, toPx) {
  const groups = [];
  for (const b of bdmBands({ screenH, roomD })) {
    const g = groups[groups.length - 1];
    if (g && g.grade === b.grade) { g.d1 = b.d1; g.bands.push(b); } else groups.push({ grade: b.grade, d0: b.d0, d1: b.d1, bands: [b] });
  }
  let defs = '';
  for (const g of groups) {
    const a = n(toPx(g.d0)), z = n(toPx(g.d1)), span = g.d1 - g.d0;
    const at = horizontal ? `x1="${a}" x2="${z}" y1="0" y2="0"` : `x1="0" x2="0" y1="${a}" y2="${z}"`;
    defs += `<linearGradient id="${prefix}-${g.grade}" gradientUnits="userSpaceOnUse" ${at}>`
      + g.bands.map(b => `<stop offset="${Math.round(((b.d0 + b.d1) / 2 - g.d0) / span * 1000) / 1000}" class="dvStop" data-b="${b.grade}${b.level}"/>`).join('')
      + '</linearGradient>';
  }
  return { defs, fill: grade => ` style="fill:url(#${prefix}-${grade});fill-opacity:1"` };
}

export function sideViewSvg(p = {}) {
  const { roomD, ceiling, screenH, bottom, near, far, eye, nearLimit } = p;
  const VW = 420, VMAX = 250, L = 62, Rm = 46, Tm = 26, B = 44;   // 왼쪽은 화면 치수(하단 높이 · 화면 세로) 자리(DEC-251)
  const top = bottom + screenH, depth = Math.max(roomD, far), hMax = Math.max(ceiling, top);
  const s = Math.min((VW - L - Rm) / depth, (VMAX - Tm - B) / hMax);
  const VH = Math.round(Tm + B + hMax * s);                    // 그림 높이는 내용만큼(넓은 방에서 빈 곳이 남지 않게)
  const ox = L + ((VW - L - Rm) - depth * s) / 2, floorY = VH - B;
  const X = d => ox + d * s, Y = h => floorY - h * s;
  const rg = viewRanges({ screenH, near, far, nearLimit });
  const o = [open(VW, VH, `측면 보기. 화면 아래 ${f2(bottom)}m, 위 ${f2(top)}m, 눈높이 ${f2(eye)}m`)];
  // 바닥 띠 색(DEC-246) — 상단 보기 바닥과 같은 규칙: 권장 범위 안은 화면 세로의 몇 배인지에 따른 읽힘 단계 색(data-b),
  //   권장 범위 밖은 한 가지 색(out). 단계 경계는 상단 보기와 같은 bdmBands 다.
  const b0 = Math.min(rg.recNear, roomD), b1 = Math.min(rg.recFar, roomD);
  const zone = (d0, d1, cls, extra = '') => { if (d1 > d0 + 1e-6) o.push(rect(X(d0), Y(ceiling), (d1 - d0) * s, ceiling * s, cls, extra)); };
  const gr = bdmGradients('dvGs', { screenH, roomD }, true, X);   // 같은 단계 안은 부드럽게(DEC-252)
  o.push(`<defs>${gr.defs}</defs>`);
  for (const b of bdmBands({ screenH, roomD })) {
    zone(b.d0, Math.min(b.d1, b0), 'dvZone out');
    zone(Math.max(b.d0, b0), Math.min(b.d1, b1), 'dvZone view', ` data-b="${b.grade}${b.level}"${gr.fill(b.grade)}`);
    zone(Math.max(b.d0, b1), b.d1, 'dvZone out');
  }
  o.push(rect(X(0), Y(ceiling), roomD * s, ceiling * s, 'dvRoom'));
  const lookUp = Math.max(0, Math.atan((top - eye) / near) * DEG);
  const fFar = floorAt(p, far), fNear = floorAt(p, near);     // 뒷줄이 올라앉은 단의 높이
  for (const r of risersOf(p)) o.push(rect(X(r.z - r.d / 2), Y(r.h), r.d * s, r.h * s, 'dvRiser'));
  for (const [d, cls, f] of [[far, 'dvSight far', fFar], [near, 'dvSight', fNear]]) {
    o.push(line(X(d), Y(eye + f), X(0) + 5, Y(top), cls), line(X(d), Y(eye + f), X(0) + 5, Y(bottom), cls));
  }
  // 한눈에 보는 거리(DEC-304) — 상단 보기와 같은 위치의 세로 점선
  const ease = nearEaseMm(screenH);
  if (ease != null && ease < roomD) {
    o.push(line(X(ease), Y(ceiling), X(ease), floorY, 'dvEase'));
    o.push(txt(X(ease) + 4, Y(ceiling) + 12, `한눈에 ×${VIEW_RULES.nearEaseLabel}`, 'dvEaseLbl', 'start'));
  }
  o.push(rect(X(0), Y(top), 5, screenH * s, 'dvScreen'));
  o.push(seated(X(far), Y(eye + fFar), Y(fFar), s, 'far'), seated(X(near), Y(eye + fNear), Y(fNear), s));
  o.push(txt(X(near) - Math.max(16, (X(near) - X(0)) * 0.3), Y(eye) - 7, `${Math.round(lookUp)}°`, 'dvAngle'));
  // 화면 치수 — 기술 자료 01 요약 그림과 같은 표기: 바닥 → 화면 하단(하단 높이), 화면 하단 → 상단(화면 세로) (DEC-251)
  const dx = X(0) - 7, tx = dx - 4, yTop = Y(top), yBot = Y(bottom);
  o.push(line(dx, floorY, dx, yBot, 'dvDimLine'), line(dx, yBot, dx, yTop, 'dvDimLine'));
  for (const y of [floorY, yBot, yTop]) o.push(line(dx - 3, y, dx + 3, y, 'dvDimLine'));
  const hy = (yTop + yBot) / 2 - 3, by = Math.max((yBot + floorY) / 2 - 3, hy + 24);
  o.push(txt(tx, hy, '화면 세로', 'dvDimSub', 'end'), txt(tx, hy + 12, f2(screenH), 'dvDim', 'end'));
  o.push(txt(tx, by, '하단 높이', 'dvDimSub', 'end'), txt(tx, by + 12, f2(bottom), 'dvDim', 'end'));
  o.push(txt(X(roomD) + 6, Y(ceiling / 2) + 4, f2(ceiling), 'dvDim', 'start'));
  o.push(line(X(0), Y(hMax) - 7, X(roomD), Y(hMax) - 7, 'dvDimLine'), txt(X(roomD / 2), Y(hMax) - 12, f2(roomD)));
  o.push(line(X(0), floorY + 8, X(near), floorY + 8, 'dvDimLine key'), txt(X(near), floorY + 20, f2(near), 'dvDim key'));
  o.push(line(X(0), floorY + 26, X(far), floorY + 26, 'dvDimLine'), txt(X(far), floorY + 38, f2(far)));
  o.push('</svg>');
  return o.join('');
}

/**
 * 앉은 사람 뒷모습(화면을 보는 쪽 뒤에서 본 모습)과 의자 — 실제 치수(mm)로 그린다. (DEC-217)
 *   머리 폭 156 · 높이 210, 어깨 폭 450(눈 아래 230), 좌판 높이 450, 등받이 높이 800. 눈 위치 = 입력한 앉은 눈높이.
 * @param {number} x 사람 가운데(px)  @param {number} eye 눈높이(mm)  @param {(h:number)=>number} Y 높이(mm) → px  @param {number} s px/mm
 */
function seatedBack(x, eye, Y, s) {
  const X = mm => x + mm * s, sh = eye - 230, seat = 450;
  const body = `M${n(X(-55))} ${n(Y(eye - 95))}V${n(Y(sh + 35))}`
    + `Q${n(X(-55))} ${n(Y(sh + 15))} ${n(X(-150))} ${n(Y(sh + 5))}`
    + `Q${n(X(-225))} ${n(Y(sh - 10))} ${n(X(-225))} ${n(Y(sh - 80))}`
    + `L${n(X(-195))} ${n(Y(seat))}H${n(X(195))}L${n(X(225))} ${n(Y(sh - 80))}`
    + `Q${n(X(225))} ${n(Y(sh - 10))} ${n(X(150))} ${n(Y(sh + 5))}`
    + `Q${n(X(55))} ${n(Y(sh + 15))} ${n(X(55))} ${n(Y(sh + 35))}V${n(Y(eye - 95))}Z`;
  const back = `M${n(X(-240))} ${n(Y(seat - 20))}V${n(Y(760))}Q${n(X(-240))} ${n(Y(800))} ${n(X(-200))} ${n(Y(800))}`
    + `H${n(X(200))}Q${n(X(240))} ${n(Y(800))} ${n(X(240))} ${n(Y(760))}V${n(Y(seat - 20))}Z`;
  const legs = `M${n(X(-220))} ${n(Y(seat - 20))}V${n(Y(0))}M${n(X(220))} ${n(Y(seat - 20))}V${n(Y(0))}`;
  return `<g class="dvViewer"><path class="dvBackBody" d="${body}"/>`
    + `<ellipse class="dvBackBody" cx="${n(x)}" cy="${n(Y(eye + 15))}" rx="${n(78 * s)}" ry="${n(105 * s)}"/>`
    + `<path class="dvBackChair" d="${back}"/><path class="dvChair" d="${legs}"/></g>`;
}

/** 전면 보기에 앉히는 사람 — 맨 앞줄 가운데 셋(간격 700mm). 방 벽(의자 반폭 240mm)을 넘는 자리는 뺀다. 그림용 값이다. */
export const VIEWER_PITCH = 700;
export function frontViewers(roomW) {
  const half = (Number(roomW) || 0) / 2;
  return [-VIEWER_PITCH, 0, VIEWER_PITCH].filter(x => Math.abs(x) + 240 <= half);
}

/**
 * 전면 보기 — 화면이 걸린 벽을 정면에서 본 모습. 화면 크기 · 눈높이 · 맨 앞줄에 앉은 사람 뒷모습(DEC-217).
 * @param {object} p { roomW, ceiling, screenW, screenH, bottom, eye } mm
 */
export function frontViewSvg(p = {}) {
  const { roomW, ceiling, screenW, screenH, bottom, eye } = p;
  const VW = 420, VMAX = 250, L = 62, Rm = 46, Tm = 32, B = 32;   // 왼쪽은 세로 치수(하단 높이 · 화면 세로) 자리(DEC-310)
  const top = bottom + screenH, wMax = Math.max(roomW, screenW), hMax = Math.max(ceiling, top);
  const s = Math.min((VW - L - Rm) / wMax, (VMAX - Tm - B) / hMax);
  const VH = Math.round(Tm + B + hMax * s);
  const cx = L + (VW - L - Rm) / 2, floorY = VH - B, Y = h => floorY - h * s;
  const x0 = cx - roomW * s / 2, x1 = cx + roomW * s / 2, sx0 = cx - screenW * s / 2, sx1 = cx + screenW * s / 2;
  const o = [open(VW, VH, `전면 보기. 화면 가로 ${f2(screenW)}m, 세로 ${f2(screenH)}m, 방 가로 ${f2(roomW)}m`)];
  o.push(rect(x0, Y(ceiling), roomW * s, ceiling * s, 'dvRoom wall'));
  o.push(rect(sx0, Y(top), screenW * s, screenH * s, 'dvScreenFace'));
  for (const vx of frontViewers(roomW)) o.push(seatedBack(cx + vx * s, eye, Y, s));
  o.push(line(x0, Y(eye), x1, Y(eye), 'dvEye'), txt(x1 - 5, Y(eye) - 5, `눈 ${f2(eye)}`, 'dvDim key', 'end'));
  o.push(line(sx0, Y(hMax) - 8, sx1, Y(hMax) - 8, 'dvDimLine'), txt(cx, Y(hMax) - 13, f2(screenW)));
  // 세로 치수 — 측면 보기와 같은 표기(DEC-310): 방 왼쪽 벽 바깥에 바닥 → 화면 하단(하단 높이), 화면 하단 → 상단(화면 세로)
  const dx = x0 - 7, tx = dx - 4, yTop = Y(top), yBot = Y(bottom);
  o.push(line(dx, floorY, dx, yBot, 'dvDimLine'), line(dx, yBot, dx, yTop, 'dvDimLine'));
  for (const y of [floorY, yBot, yTop]) o.push(line(dx - 3, y, dx + 3, y, 'dvDimLine'));
  const hy = (yTop + yBot) / 2 - 3, by = Math.max((yBot + floorY) / 2 - 3, hy + 24);
  o.push(txt(tx, hy, '화면 세로', 'dvDimSub', 'end'), txt(tx, hy + 12, f2(screenH), 'dvDim', 'end'));
  o.push(txt(tx, by, '하단 높이', 'dvDimSub', 'end'), txt(tx, by + 12, f2(bottom), 'dvDim', 'end'));
  o.push(txt(x1 + 6, Y(ceiling / 2) + 4, f2(ceiling), 'dvDim', 'start'));
  o.push(line(x0, floorY + 8, x1, floorY + 8, 'dvDimLine'), txt(cx, floorY + 22, f2(roomW)));
  o.push('</svg>');
  return o.join('');
}

/**
 * 줄 끝자리의 가로 각도와 그 구간(DEC-225). 도면의 점 · 숫자와 옆 표가 같은 값을 쓴다.
 * 구간은 바닥 색과 같은 기준이다 — 편한 자리(45° 이하) · 볼 수 있는 자리(60° 이하) · 권장 범위 밖.
 * 위쪽 '여섯 가지 기준' 판정(맨 앞줄 45° 이하)은 display-calc 의 viewChecks 가 따로 한다 — 여기서는 색과 글자만 정한다.
 * @returns {{end:number, rows:{name:string, d:number, angle:number, grade:''|'warn'|'out', label:string}[]}}
 */
export function rowEndAngles({ roomW, seatSpan, near, far } = {}) {
  const R = VIEW_RULES;
  const end = Math.min(roomW / 2, Math.max(0, seatSpan) / 2);
  if (!(end > 0)) return { end: 0, rows: [] };
  const rows = [['맨 앞줄', near], ['맨 뒷줄', far]].filter(([, d]) => d > 0).map(([name, d]) => {
    const angle = Math.atan(end / d) * DEG;
    const grade = angle <= R.comfortAngle ? '' : angle <= R.viewAngle ? 'warn' : 'out';
    return { name, d, angle, grade, label: grade === '' ? '편한 자리' : grade === 'warn' ? '볼 수 있는 자리' : '권장 범위 밖' };
  });
  return { end, rows };
}

/**
 * 상단 보기(평면도) — 위에서 본 방. 자리 구역 · 맨 앞줄/맨 뒷줄 · 끝자리 각도 · 고른 자리.
 * @param {object} p { roomW, roomD, screenW, screenH, near, far, seatSpan, pick, nearLimit } mm (pick = {x,d} 또는 null)
 * @returns {string} SVG. 뿌리 요소의 data-cx · data-oy · data-s(px/mm) 로 누른 점을 방 좌표로 바꾼다.
 */
export function planViewSvg(p = {}) {
  const { roomW, roomD, screenW, screenH, near, far, seatSpan, pick, nearLimit } = p;
  const R = VIEW_RULES, VW = 600, VMAX = 480, L = 80, Rm = 86, Tm = 30, B = 36;   // L = 읽힘 띠 + 거리 눈금(단위 m 포함) 자리(DEC-231 · DEC-236)
  const depth = Math.max(roomD, far);
  const s = Math.min((VW - L - Rm) / roomW, (VMAX - Tm - B) / depth);
  const VH = Math.round(Tm + B + depth * s);
  const cx = L + (VW - L - Rm) / 2, oy = Tm, half = roomW / 2;
  const X = x => cx + x * s, Y = d => oy + d * s;
  const cell = planCellSize(roomW, roomD), rows = planRows({ roomW, roomD, screenH, nearLimit, cell });
  const rg = viewRanges({ screenH, near, far, roomW, nearLimit });
  const o = [open(VW, VH, `상단 보기. 방 가로 ${f2(roomW)}m, 깊이 ${f2(roomD)}m. 누르면 그 자리의 거리와 각도를 보여 줍니다`,
    ` data-cx="${n(cx)}" data-oy="${n(oy)}" data-s="${s}" data-room-w="${roomW}" data-room-d="${roomD}"`)];
  // 바닥(DEC-234) — 권장 범위 안의 칸은 왼쪽 띠와 같은 읽힘 단계 색으로 칠하고(data-b), 그 가운데
  //   45 ~ 60° 의 '볼 수 있는 자리'는 빗금을 덧댄다. 단계는 자리 판정과 같이 칸 가운데 거리로 정한다.
  //   권장 범위 밖은 지금처럼 한 가지 색이다. 빗금 무늬는 이 그림 안에 정의한다(색은 display.css).
  const gr = bdmGradients('dvGp', { screenH, roomD }, false, Y);   // 같은 단계 안은 부드럽게(DEC-252)
  o.push('<defs><pattern id="dvHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
    + '<rect class="dvHatchWash" width="6" height="6"/><rect class="dvHatchLine" width="1.6" height="6"/></pattern>' + gr.defs + '</defs>');
  o.push(rect(X(-half), Y(0), roomW * s, roomD * s, 'dvFloorBack'));
  for (const r of rows) {
    const b = bdmBandGrade((r.d0 + cell / 2) / screenH), step = ` data-b="${b.grade}${b.level}"${gr.fill(b.grade)}`;
    for (const u of r.runs) {
      const box = [X(u.x0), Y(r.d0), (u.x1 - u.x0) * s, (r.d1 - r.d0) * s];
      o.push(rect(...box, `dvZone ${u.zone}`, u.zone === 'out' ? '' : step));
      if (u.zone === 'view') o.push(rect(...box, 'dvHatch', ' fill="url(#dvHatch)"'));
    }
  }
  // 격자 선 — 칸 경계마다 가는 선
  let g = '';
  const nx = Math.ceil(roomW / cell - 1e-9), left = -nx * cell / 2;
  for (let i = 1; i < nx; i++) { const x = left + i * cell; if (x > -half && x < half) g += `M${n(X(x))} ${n(Y(0))}V${n(Y(roomD))}`; }
  for (let d = cell; d < roomD; d += cell) g += `M${n(X(-half))} ${n(Y(d))}H${n(X(half))}`;
  if (g) o.push(`<path class="dvGrid" d="${g}"/>`);
  // 가운데 기준 45°(점선) · 60°(긴 점선)
  for (const [a, cls] of [[R.comfortAngle, 'dvRay'], [R.viewAngle, 'dvRay long']]) {
    const t = Math.tan(a / DEG), d = Math.min(roomD, half / t);
    o.push(line(X(0), Y(0), X(-d * t), Y(d), cls), line(X(0), Y(0), X(d * t), Y(d), cls));
  }
  o.push(rect(X(-half), Y(0), roomW * s, roomD * s, 'dvRoom plan'));
  o.push(rect(X(-screenW / 2), Y(0) - 3, screenW * s, 6, 'dvScreen', ' rx="2"'));
  // BDM 기준선(DEC-216) — 화면 세로 × 4 · 5 · 6 · 8. 방 안에 드는 선만 긋고, 이름은 선 위 왼쪽에 적는다.
  //   이름표(선 위 3~15px)가 맨 앞줄 · 맨 뒷줄의 글자(줄 위 이름 ~ 줄 아래 17px 의 끝자리 각도)와 겹치면 생략한다.
  //   오른쪽 여백의 거리 · %EH 와 옆의 수치 표에는 그대로 남는다.
  const guides = bdmGuides({ screenH, roomD }).filter(g => g.inRoom);
  const side = [];                                             // 오른쪽 여백 글자 — [y, 큰 글자, 작은 글자, class]
  for (const g of guides) {
    o.push(line(X(-half), Y(g.d), X(half), Y(g.d), `dvBdm ${g.id}${g.key ? ' key' : ''}`));   // 색은 기준마다 다르다(DEC-219)
    const crowded = [near, far].some(d => Y(g.d) > Y(d) - 14 && Y(g.d) < Y(d) + 36);
    if (!crowded) o.push(txt(X(-half) + 6, Y(g.d) - 5, `BDM ×${fx(g.factor)} ${g.short}`, `dvBdmLbl ${g.id}${g.key ? ' key' : ''}`, 'start'));
    side.push([Y(g.d), f2(g.d), `${g.eh}% EH`, `dvBdmDim ${g.id}${g.key ? ' key' : ''}`]);
  }
  // 한눈에 보는 거리(DEC-304) — 화면 세로 × 1.54 위치의 파란 점선. 판정이 아니라 참고선이다: 이보다 가까운 자리는 눈과 고개를 돌려 본다.
  //   선 위 이름은 BDM 선과 같은 규칙으로 맨 앞줄 · 맨 뒷줄 글자와 겹치면 생략하고, 오른쪽 여백의 거리는 그대로 적는다.
  const ease = nearEaseMm(screenH);
  if (ease != null && ease < roomD) {
    o.push(line(X(-half), Y(ease), X(half), Y(ease), 'dvEase'));
    const crowded = [near, far].some(d => Y(ease) > Y(d) - 14 && Y(ease) < Y(d) + 36);
    if (!crowded) o.push(txt(X(half) - 6, Y(ease) - 5, `한눈에 보는 거리 ×${R.nearEaseLabel}`, 'dvEaseLbl', 'end'));
    side.push([Y(ease), f2(ease), '한눈에 봄', 'dvEaseDim']);
  }
  // 회의실 배치 — 테이블과 의자를 바닥 위에 옅게 그린다(교육장은 지금처럼 줄만, DEC-248)
  if (layoutOf(p) !== 'class') {
    const lay = seatLayout(p);
    for (const t of lay.tables) o.push(t.round ? `<circle class="dvTable" cx="${n(X(t.x))}" cy="${n(Y(t.z))}" r="${n(t.l / 2 * s)}"/>`
      : `<polygon class="dvTable" points="${tableCorners(t).map(([x, z]) => `${n(X(x))},${n(Y(z))}`).join(' ')}"/>`);
    for (const c of lay.chairs) o.push(`<circle class="dvPlanCh" cx="${n(X(c.x))}" cy="${n(Y(c.z))}" r="${n(Math.max(3, 230 * s))}"/>`);
  }
  // 맨 앞줄 · 맨 뒷줄
  const ends = rowEndAngles({ roomW, seatSpan, near, far }), end = ends.end;
  const rowsInfo = [['맨 앞줄', near, rg.front], ['맨 뒷줄', far, rg.back]];
  for (const [name, d, w] of rowsInfo) {
    const e = ends.rows.find(r => r.name === name), a = e ? e.angle : 0, grade = e && e.grade ? ` ${e.grade}` : '';
    o.push(line(X(-half), Y(d), X(half), Y(d), 'dvRow'));
    o.push(txt(X(0), Y(d) - 6, `${name} · ±${fm(w.comfort)} / ±${fm(w.view)} m`, 'dvLabel'));
    side.push([Y(d), f2(d), `BDM ×${fx(d / screenH)}`, 'dvDim key']);
    if (end > 0) for (const sgn of [-1, 1]) {
      const px = X(sgn * end), tx = Math.max(X(-half) + 13, Math.min(X(half) - 13, px));
      o.push(`<circle class="dvSeat${grade}" cx="${n(px)}" cy="${n(Y(d))}" r="4.5"/>`);
      o.push(txt(tx, Y(d) + 17, `${Math.round(a)}°`, `dvLabel${grade}`));
    }
  }
  // 오른쪽 여백 — 거리(m)와 BDM 배수 두 줄. 위에서부터 겹치지 않게 아래로 비켜 놓는다.
  side.sort((a, b) => a[0] - b[0]);
  let low = -Infinity;
  for (const [y, big, small, cls] of side) {
    const ty = Math.max(y + 4, low + 28);
    low = ty;
    o.push(txt(X(half) + 7, ty, big, cls, 'start'), txt(X(half) + 7, ty + 13, small, 'dvDimSub', 'start'));
  }
  // 읽힘 띠(DEC-231) — 왼쪽 세로축. 화면에서 방 끝까지를 BDM 배수 0.5 단위로 나눠 좋은 쪽 → 나쁜 쪽으로 색을 바꾼다.
  //   눈금은 정수 배수(×1 · ×2 …)마다 화면에서의 거리(m)를 적고, 같은 높이에 바닥을 가로지르는 가는 점선을 긋는다.
  //   바닥 색(편한 자리 · 볼 수 있는 자리 · 권장 범위 밖)은 그대로다 — 띠는 읽힘, 바닥은 좋은 좌석을 보인다.
  const bx = X(-half) - 18, bw = 14, tx0 = bx - 4, nx0 = tx0 - 12;   // nx0 = 거리 숫자의 오른쪽 끝(그 뒤에 단위 m)
  o.push(rect(bx, Y(0), bw, roomD * s, 'dvBandBack'));
  for (const b of bdmBands({ screenH, roomD })) o.push(rect(bx, Y(b.d0), bw, (b.d1 - b.d0) * s, `dvBand ${b.grade}${b.level}`));
  o.push(rect(bx, Y(0), bw, roomD * s, 'dvBandFrame'));
  for (const t of bdmTicks({ screenH, roomD, minGap: 27 / s, endGap: 34 / s })) {
    o.push(line(bx, Y(t.d), X(half), Y(t.d), 'dvBandTick'));
    o.push(txt(nx0, Y(t.d) + 2, f2(t.d), 'dvBandDim', 'end'), txt(tx0, Y(t.d) + 2, 'm', 'dvBandUnit', 'end'), txt(tx0, Y(t.d) + 13, `×${t.multiple}`, 'dvDimSub', 'end'));
  }
  o.push(txt(nx0, Y(roomD) - 7, f2(roomD), 'dvBandDim', 'end'), txt(tx0, Y(roomD) - 7, 'm', 'dvBandUnit', 'end'), txt(tx0, Y(roomD) + 4, '방 끝', 'dvDimSub', 'end'));
  o.push(line(X(-half), Y(depth) + 10, X(half), Y(depth) + 10, 'dvDimLine'), txt(X(0), Y(depth) + 25, f2(roomW)));
  const info = pick ? seatInfo({ ...pick, screenW, screenH, nearLimit }) : null;
  if (info) {
    // 시야 부채꼴(DEC-220) — 고른 자리에서 화면 양 끝까지. 각도는 '고른 자리'의 화면 가로 각도(seatInfo)와 같은 값이다.
    const px = X(pick.x), py = Y(pick.d);
    o.push(`<path class="dvCone" d="M${n(px)} ${n(py)}L${n(X(-screenW / 2))} ${n(Y(0))}H${n(X(screenW / 2))}Z"/>`);
    o.push(line(X(0), Y(0), px, py, 'dvPickLine'));
    o.push(`<circle class="dvPick" cx="${n(px)}" cy="${n(py)}" r="6.5"/>`);
    o.push(txt(px, py - 12, `${Math.round(info.widthAngle)}°`, 'dvConeLbl'));
  }
  o.push(rect(X(-half), Y(0), roomW * s, roomD * s, 'dvHit'));
  o.push('</svg>');
  return o.join('');
}

/** 고른 자리의 구역을 사람 말로 — { tone:'ok'|'view'|'out', label }. */
export function zoneText(zone) {
  return ({
    comfort: { tone: 'ok', label: '편한 자리' },
    view: { tone: 'view', label: '볼 수 있는 자리' },
    near: { tone: 'out', label: '권장 범위 밖 · 너무 가깝습니다' },
    far: { tone: 'out', label: '권장 범위 밖 · 너무 멉니다' },
    side: { tone: 'out', label: '권장 범위 밖 · 너무 비스듬합니다' },
  })[zone] || { tone: 'out', label: '권장 범위 밖' };
}

/**
 * 상단 보기 옆의 BDM 수치 표(DEC-216) — 기준선 네 줄 + 맨 앞줄 · 맨 뒷줄. 글자(HTML)만 만든다.
 * @param {object} p { screenH, roomD, near, far } mm. roomW · seatSpan 을 주면 끝자리 각도를 함께 적는다(DEC-225).
 */
export function bdmTableHtml({ screenH, roomD, near, far, roomW, seatSpan } = {}) {
  const gs = bdmGuides({ screenH, roomD });
  if (!gs.length) return '';
  const row = (cls, a, b, c, d) => `<tr${cls ? ` class="${cls}"` : ''}><th scope="row">${a}</th><td>${b}</td><td>${c}</td><td>${d}</td></tr>`;
  const body = gs.map(g => row(`${g.id}${g.key ? ' key' : ''}${g.inRoom ? '' : ' out'}`,
    `<i class="dcBdmSw"></i>BDM ${g.eh}%`, `×${fx(g.factor)}`, `${f2(g.d)} m${g.inRoom ? '' : ' · 방 밖'}`, g.name));
  const ends = roomW > 0 ? rowEndAngles({ roomW, seatSpan, near, far }).rows : [];
  const endNote = k => {
    const e = ends.find(r => r.name === k);
    return e ? `<span class="dcEnd${e.grade ? ` ${e.grade}` : ''}">끝자리 ${Math.round(e.angle)}° · ${e.label}</span>` : '';
  };
  const seat = [['맨 앞줄', near], ['맨 뒷줄', far]].filter(([, d]) => d > 0)
    .map(([k, d]) => row('seat', k, `×${fx(d / screenH)}`, `${f2(d)} m`, `글자 ≥ 화면 세로의 ${fx(d / (screenH * 2))}%${endNote(k)}`));
  return `<table class="dcBdm"><caption>BDM 시청거리 · 화면 세로 ${f2(screenH)} m</caption>`
    + '<thead><tr><th scope="col">기준</th><th scope="col">배수</th><th scope="col">거리</th><th scope="col">뜻</th></tr></thead>'
    + `<tbody>${body.join('')}${seat.join('')}</tbody></table>`
    + `<div class="dcBdmNote">FV = 화면 세로 × 200 × %EH. %EH 는 글자 높이가 화면 세로에서 차지하는 비율입니다.</div>`;
}

// ── V자형 배치 타입 비교(DEC-322) ─────────────────────────────────────────────
//   같은 방 · 같은 화면에서 배치 타입마다 좌석 수와 맨 뒤 자리의 BDM 배수를 센다.
//   배치 타입 표(presets)는 부르는 쪽이 넘긴다(LED 설계와 같은 LARGE_CONF_LAYOUTS). 좌석 그림과 같은 seatLayout 을 쓴다.
//   ×6 을 넘는 좌석 = BDM ×6(최대 적정 시청거리)보다 먼 의자 — 추천하지 않는 자리다.
export const V_COMPARE_LIMIT = 6;
export function vTypeCompare(p = {}, presets = {}) {
  const H = Number(p.screenH);
  if (!(H > 0)) return [];
  return Object.entries(presets).map(([id, o]) => {
    const q = { ...p, layout: 'meetingV', vRows: o.vRows, vPerRow: o.vPerRow, vCurve: o.vCurve, vAux: 'none', vAngle: o.vAngle, vAisle: o.vAisle };
    // 좌석 폭을 비웠으면(자동) 타입마다 **자기** 자동 폭으로 센다 — 화면의 자동 폭과 같은 식(meetingVSpan)이다
    if (p.vSpanAuto) q.seatSpan = Math.min(Number(p.seatSpanCap) || Infinity, meetingVSpan(q) || Infinity);
    const { chairs } = seatLayout(q);
    const back = chairs.length ? Math.max(...chairs.map(c => c.z)) : 0;
    // 권장 화면 세로(DEC-323) = 맨 뒤 자리 ÷ 6 — 모든 좌석이 BDM ×6 안에 드는 가장 작은 화면 세로. 가로는 16:9 로 환산한다
    const needH = back / V_COMPARE_LIMIT;
    return { id, seats: chairs.length, back, multiple: back / H, over: chairs.filter(c => c.z / H > V_COMPARE_LIMIT).length,
      needH, needW: needH * 16 / 9, enough: H >= needH - 0.5 };
  });
}
export function vTypeCompareHtml(p, presets, labels = {}, current = '') {
  const rows = vTypeCompare(p, presets);
  if (!rows.length) return '';
  const body = rows.map(r => `<tr${r.id === current ? ' class="key"' : ''}><th scope="row">${labels[r.id] || r.id}</th>`
    + `<td>${r.seats}석</td><td>${f2(r.back)} m</td><td>×${fx(r.multiple)}</td>`
    + `<td>${r.over ? `${r.over}석` : '없음'}</td>`
    + `<td>${f2(r.needW)} × ${f2(r.needH)} m${r.enough ? ' · 지금 화면으로 충분' : ''}</td></tr>`);
  return `<table class="dcBdm"><caption>배치 타입 비교 · 화면 세로 ${f2(p.screenH)} m</caption>`
    + '<thead><tr><th scope="col">배치 타입</th><th scope="col">좌석</th><th scope="col">맨 뒤 자리</th><th scope="col">BDM</th><th scope="col">×6 넘는 좌석</th><th scope="col">권장 화면(16:9)</th></tr></thead>'
    + `<tbody>${body.join('')}</tbody></table>`
    + `<div class="dcBdmNote">같은 방 · 같은 화면 · 같은 맨 앞줄 좌석 폭에서 셉니다. BDM ×6 을 넘는 좌석은 글자가 작아 추천하지 않는 자리입니다. 권장 화면은 모든 좌석이 BDM ×6 안에 드는 가장 작은 화면(세로 = 맨 뒤 자리 ÷ 6, 가로는 16:9)입니다.</div>`;
}

// ── 고른 자리에서 본 3D(DEC-221) — 장면 설명만 만든다. 그리기는 display-3d.js(Three.js)가 한다. ─────────────
//   좌표(mm): x = 화면 가운데가 0(오른쪽 +), y = 바닥이 0(위 +), z = 화면 벽이 0(방 안쪽 +, 평면도의 d 와 같다).
//   의자 줄 · 간격은 그림용 값이다(판정 · 계산에 쓰지 않는다).
export const SEAT3D = Object.freeze({ rowPitch: 1000, seatPitch: 650 });
// 3D 의 앉은 관객 치수(mm) — 머리 폭 · 어깨 폭 · 어깨 높이(눈 − 230) · 좌판 높이는 전면 보기의 뒷모습(seatedBack)과 같다.
//   머리는 입체라서 높이 220 · 앞뒤 195 로 둔다. 눈 위치는 입력한 '앉은 눈높이'. (DEC-223)
export const VIEWER3D = Object.freeze({ headW: 156, headH: 220, headD: 195, headLift: 10, shoulderDrop: 230, shoulderW: 450, seat: 450 });
// 고른 자리(카메라)와 겹치는 의자 범위 — 그 의자와 관객은 그리지 않는다(내가 앉아 있으므로).
//   자리는 의자 사이 아무 곳이나 고를 수 있어서, 의자 한 개(가로 650 · 앞뒤 1,000 간격)보다 조금 좁게 잡는다:
//   의자 가운데를 고르면 그 의자만, 의자 사이를 고르면 둘러싼 의자들이 빠진다.
export const OWN_SEAT = Object.freeze({ x: 600, z: 700 });
/** 화면 속 글자 시험판 — 글자 높이가 화면 세로의 %EH. 큰 글자부터. 색 이름표는 BDM 기준선과 같다. */
export const EH_SAMPLES = Object.freeze([
  Object.freeze({ id: 'bdm4', eh: 4, text: '4% · 큰 글씨 전용(BDM ×8)' }),
  Object.freeze({ id: 'bdm3', eh: 3, text: '3% · 최대 적정 시청거리(BDM ×6)' }),
  Object.freeze({ id: 'bdm25', eh: 2.5, text: '2.5% · 권장 시청거리(BDM ×5)' }),
  Object.freeze({ id: 'bdm2', eh: 2, text: '2% · 최적 시청거리(BDM ×4)' }),
]);

/**
 * 3D 의자 격자 — 가로 위치(xs)와 줄 거리(zs), mm. 맨 앞줄(near)부터 1 m 간격으로 맨 뒷줄(far, 방 깊이 − 0.3 m 이하)까지,
 *   한 줄에는 좌석 폭 안에 0.65 m 간격(가운데 0). 그림 · 자리 옮기기용 값이고 판정에는 쓰지 않는다. (DEC-221 · DEC-232)
 */
export function seatGrid(p = {}) {
  const { roomW, roomD, near, far, seatSpan } = p;
  if (!(roomW > 0 && roomD > 0 && near > 0 && far >= near)) return { xs: [], zs: [] };
  const half = Math.min(roomW / 2 - 300, Math.max(0, Number(seatSpan) || 0) / 2);
  const n = Math.max(0, Math.floor(half / SEAT3D.seatPitch));
  const xs = [], zs = [];
  for (let i = -n; i <= n; i++) xs.push(i * SEAT3D.seatPitch || 0);   // -0 이 아니라 0
  for (let z = near; z <= Math.min(far, roomD - 300) + 1; z += SEAT3D.rowPitch) zs.push(z);
  return { xs, zs };
}

const nearest = (list, v) => list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), list[0]);

/** 좌석 배치 — meeting: 회의실 일자형(긴 테이블 양옆 + 끝자리) · meetingV: 회의실 V자형 · class: 교육장(화면을 보는 줄) (DEC-248) */
export const SEAT_LAYOUTS = Object.freeze(['meeting', 'meetingV', 'meetingU', 'class']);
/** 회의실 그림 값(mm) — 테이블을 따라 앉는 간격 · 끝자리와 테이블 사이 · V자 테이블 폭 · V자 맨 뒤 자리의 가로 위치 · V자 최대 각도. 판정에는 쓰지 않는다. */
export const MEETING3D = Object.freeze({ pitch: 650, endGap: 600, vTableW: 600, vApexX: 1100, vMaxDeg: 35 });
/**
 * V자형 옵션(DEC-306) — 추가 열(한쪽) · 한 줄 인원 · 줄 모양 · 바깥 보조석. 오너 도면(DSR 28층 · SR3 101호) 구조.
 *   rowGap: 줄과 줄 사이(직각, mm) · bow: 곡선 줄 가운데가 바깥으로 휘는 깊이(줄 길이 대비) · seg: 곡선 상판 조각 수 · auxGap: 바깥 의자 ~ 보조석(mm).
 *   모두 기본값(0 · 자동 · 직선 · 없음)이면 지금까지의 V자형과 같은 그림이다.
 */
export const MEETING_V_OPT = Object.freeze({ rowGap: 1800, maxRows: 3, maxPerRow: 16, bow: 0.06, seg: 4, auxGap: 900, angle: 5, maxAisle: 4000 });
/** V자형 옵션 정리 — 입력 칸 값(문자열 가능)을 안전한 값으로 */
export function meetingVOpts(p = {}) {
  const i = (v, hi) => Math.max(0, Math.min(hi, Math.floor(Number(v) || 0)));
  const ang = [0, 5, 10].includes(Number(p.vAngle)) && p.vAngle !== '' && p.vAngle != null ? Number(p.vAngle) : MEETING_V_OPT.angle;
  return { rows: i(p.vRows, MEETING_V_OPT.maxRows), perRow: i(p.vPerRow, MEETING_V_OPT.maxPerRow),
    curve: p.vCurve === 'curve', aux: p.vAux === 'one' || p.vAux === 'both' ? p.vAux : null,
    angle: ang, aisle: Math.max(0, Math.min(MEETING_V_OPT.maxAisle, Number(p.vAisle) || 0)) };   // 줄 각도 · 가운데 통로 폭(DEC-309)
}
/** V자형 꼭짓점(가장 먼 자리) 쪽 안쪽 의자 줄의 가로 위치(mm). 통로가 있으면 통로 절반 + 상판 + 의자 간격(DEC-309) */
function vApexOf(vo, X) {
  return vo.aisle > 0 ? vo.aisle / 2 + MEETING3D.vTableW + MEETING_TABLE.seatGap : Math.min(MEETING3D.vApexX, Math.max(X, 600));
}
/**
 * V자형 자동 좌석 폭(mm) — '맨 앞줄 좌석 폭'을 비웠을 때. 고른 줄 각도와 통로 폭으로 가장 바깥 줄의 맨 앞 의자 폭을 잰다.
 *   = 2 × (꼭짓점 쪽 안쪽 줄 + 시청 범위 길이 × tan 각도 + 추가 열 × 줄 간격 / cos 각도). 방 폭(양쪽 벽 여유)을 넘지 않는다. (DEC-309)
 */
export function meetingVSpan(p = {}) {
  const { roomW, roomD, near, far } = p;
  if (!(roomW > 0 && roomD > 0 && near > 0 && far >= near)) return 0;
  const vo = meetingVOpts(p), a = vo.angle * Math.PI / 180;
  const L = Math.max(near, Math.min(far, roomD - 300)) - near;
  const x = vApexOf(vo, Infinity) + L * Math.tan(a) + vo.rows * MEETING_V_OPT.rowGap / Math.cos(a);
  return Math.min(2 * x, Math.max(0, roomW - 1000));
}
/** 'LED 설계와 같게'(DEC-259) — 가져온 좌석(p.ledSeats)이 있을 때만 쓴다. 없으면 일자형 회의실로 그린다. */
export const LED_LAYOUT = 'led';
export const layoutOf = p => (p?.layout === LED_LAYOUT ? (p.ledSeats?.chairs?.length ? LED_LAYOUT : 'meeting')
  : SEAT_LAYOUTS.includes(p?.layout) ? p.layout : 'class');

/**
 * 좌석 배치 — 의자와 테이블(mm). 좌표는 seatViewSpec 과 같다(x: 화면 가운데 0 · z: 화면에서의 거리).
 *   가장 가까운 자리(near) · 가장 먼 자리(far) · 좌석 폭(seatSpan)은 입력 그대로 지킨다 — 판정이 보는 세 값과 그림이 어긋나지 않게.
 *   의자의 face 는 앉은 방향(라디안, 0 = 화면 쪽, + = 오른쪽으로 돌아앉음). 테이블은 가운데(x, z) · 폭 w · 길이 l · 긴 쪽 방향(ux, uz).
 *   그림 · 자리 옮기기용이고 판정 · 계산에는 쓰지 않는다. (DEC-248)
 * @returns {{chairs:Array<{x:number,z:number,face:number}>, tables:Array<{x:number,z:number,w:number,l:number,ux:number,uz:number}>}}
 */
export function seatLayout(p = {}) {
  const kind = layoutOf(p);
  if (kind === LED_LAYOUT) return { chairs: p.ledSeats.chairs, tables: p.ledSeats.tables || [] };   // LED 설계의 배치 그대로(DEC-259)
  if (kind === 'class') {
    const { xs, zs } = seatGrid(p), chairs = [];
    for (const z of zs) for (const x of xs) chairs.push({ x, z, face: 0 });
    return { chairs, tables: [] };
  }
  const { roomW, roomD, near, far, seatSpan } = p;
  if (!(roomW > 0 && roomD > 0 && near > 0 && far >= near)) return { chairs: [], tables: [] };
  const back = Math.max(near, Math.min(far, roomD - 300));
  const X = Math.max(0, Math.min(roomW / 2 - 300, (Number(seatSpan) || 0) / 2));
  const P = MEETING3D.pitch, chairs = [], tables = [];
  if (kind === 'meeting') {
    // 긴 테이블 하나를 화면 쪽으로 길게 — 양옆에 마주 앉고, 화면에서 가장 먼 끝에 한 자리
    const sx = Math.max(MEETING_TABLE.seatGap + 300, Math.min(X, MEETING_LIMIT.maxSpan / 2)), tw = 2 * (sx - MEETING_TABLE.seatGap);   // 일자형 폭 상한(DEC-313)
    const head = back - near >= P + MEETING3D.endGap;          // 끝자리를 둘 길이가 되는가
    const lastSide = head ? back - MEETING3D.endGap - P / 2 : back;
    const zs = []; for (let z = near; z <= lastSide + 1; z += P) zs.push(z);
    for (const z of zs) { chairs.push({ x: -sx, z, face: Math.PI / 2 }); chairs.push({ x: sx, z, face: -Math.PI / 2 }); }
    if (head) chairs.push({ x: 0, z: back, face: 0 });
    const z0 = Math.max(150, near - P / 2), z1 = head ? back - MEETING3D.endGap : zs[zs.length - 1] + P / 2;
    tables.push({ x: 0, z: (z0 + z1) / 2, w: tw, l: z1 - z0, ux: 0, uz: 1 });
    return { chairs, tables };
  }
  if (kind === 'meetingU') {
    // U자형(DEC-262) — 화면 쪽으로 열린 ㄷ 모양. 뒤쪽 가로 상판 하나와 좌우 세로 상판 둘, 모두 바깥쪽에 앉아 상판을 본다
    const tw = MEETING3D.vTableW, g = MEETING_TABLE.seatGap;
    const sx = Math.max(g + tw + 300, X);                       // 좌우 의자 줄의 가로 위치
    const zIn = back - g - tw;                                  // 뒤쪽 상판의 화면 쪽 모서리
    for (let z = near; z <= zIn - P / 2 + 1; z += P) { chairs.push({ x: -sx, z, face: Math.PI / 2 }); chairs.push({ x: sx, z, face: -Math.PI / 2 }); }
    const outer = 2 * (sx - g), nb = Math.max(1, Math.floor((outer - 400) / P + 1e-6) + 1);   // 뒤쪽 상판에 앉는 수
    for (let i = 0; i < nb; i++) chairs.push({ x: (i - (nb - 1) / 2) * P, z: back, face: 0 });
    tables.push({ x: 0, z: back - g - tw / 2, w: tw, l: outer, ux: 1, uz: 0 });
    const z0 = Math.max(150, near - P / 2);
    if (zIn - z0 > 300) for (const sgn of [-1, 1]) tables.push({ x: sgn * (sx - g - tw / 2), z: (z0 + zIn) / 2, w: tw, l: zIn - z0, ux: 0, uz: 1 });
    return { chairs, tables };
  }
  // V자형 — 테이블 두 줄이 화면 쪽으로 벌어지고, 바깥쪽에 앉아 안쪽(화면 쪽)을 본다.
  //   추가 열 · 한 줄 인원 · 곡선 · 보조석(DEC-306): 좌석 폭(seatSpan)은 **가장 바깥 줄**의 맨 앞 의자 폭으로 지킨다 — 판정이 보는 값과 그림이 어긋나지 않게.
  const vo = meetingVOpts(p), G = MEETING_V_OPT;
  const L = back - near, x0 = vApexOf(vo, X);
  let k = vo.rows, a;
  if (p.vSpanAuto) {
    // 좌석 폭을 비웠으면(DEC-309) 고른 줄 각도를 그대로 쓴다 — 방 폭에 걸려 자동 폭이 줄었으면 들어가는 줄 수까지만
    a = vo.angle * Math.PI / 180;
    while (k > 0 && x0 + L * Math.tan(a) + k * G.rowGap / Math.cos(a) > X + 1) k--;
  } else {
    while (k > 0 && X - k * G.rowGap < x0 + 300) k--;          // 좌석 폭 안에 들어가는 줄 수까지만
    // 안쪽 줄 맨 앞 의자의 가로 위치 — 줄을 직각으로 rowGap 씩 띄우면 가로로는 rowGap / cos(각도) 씩 옮겨진다
    const angOf = xi => (L > 0 ? Math.min(MEETING3D.vMaxDeg * Math.PI / 180, Math.atan2(Math.max(0, xi - x0), L)) : 0);
    let Xin = X - k * G.rowGap;
    if (k > 0) Xin = Math.max(x0, X - k * G.rowGap / Math.cos(angOf(Xin)));
    a = angOf(Xin);
  }
  const arm = L / Math.cos(a), auto = Math.floor(arm / P + 1e-6);
  const m = vo.perRow > 0 ? vo.perRow : auto + 1;             // 한 줄 의자 수(자동이면 지금까지와 같다)
  const step = m > 1 ? arm / (m - 1) : 0;                     // 맨 앞 의자는 '가장 가까운 자리', 맨 뒤 의자는 '가장 먼 자리'
  const bow = vo.curve ? G.bow * arm : 0;
  const inset = MEETING_TABLE.seatGap + MEETING3D.vTableW / 2;
  for (const sgn of [-1, 1]) {
    for (let r = 0; r <= k; r++) {
      // 이 줄 맨 앞 의자의 가로 위치(r = 0 안쪽 줄). 각도가 상한(vMaxDeg)에 걸리면 Xin 보다 안쪽이다 — 지금까지와 같다.
      const xn = x0 + L * Math.tan(a) + r * G.rowGap / Math.cos(a);
      // 줄 위의 점(의자 줄): t = 0 은 맨 앞(near), t = arm 은 맨 뒤. 곡선이면 가운데가 바깥(out)으로 b(t) 만큼 나온다.
      const ux = -sgn * Math.sin(a), uz = Math.cos(a), ox = sgn * Math.cos(a), oz = Math.sin(a);
      const b = t => (arm > 0 ? bow * 4 * (t / arm) * (1 - t / arm) : 0);
      const db = t => (arm > 0 ? bow * 4 * (1 - 2 * t / arm) / arm : 0);
      const pt = t => [sgn * xn + ux * t + ox * b(t), near + uz * t + oz * b(t)];
      const nrm = t => { const tx = ux + ox * db(t), tz = uz + oz * db(t), len = Math.hypot(tx, tz); let nx = -tz / len, nz = tx / len;
        if (nx * ox + nz * oz < 0) { nx = -nx; nz = -nz; } return [nx, nz]; };
      const face = t => { const [nx, nz] = nrm(t); return Math.atan2(-nx, nz); };   // 안쪽(−법선)을 본다
      const outer = r === k, withAux = outer && (vo.aux === 'both' || (vo.aux === 'one' && sgn === 1));
      for (let j = 0; j < m; j++) {
        const t = m > 1 ? j * step : (vo.perRow ? arm / 2 : 0), [cx, cz] = pt(t), f = face(t);
        chairs.push({ x: cx, z: cz, face: f });
        if (withAux) { const [nx, nz] = nrm(t); chairs.push({ x: cx + nx * G.auxGap, z: cz + nz * G.auxGap, face: f }); }
      }
      // 상판 — 의자 줄에서 안쪽으로 inset. 곡선이면 seg 조각으로 나눈다.
      const tp = t => { const [cx, cz] = pt(t), [nx, nz] = nrm(t); return [cx - nx * inset, cz - nz * inset]; };
      const t0 = -P / 2, t1 = arm + P / 2, nSeg = vo.curve ? G.seg : 1;
      for (let j = 0; j < nSeg; j++) {
        const A = tp(t0 + (t1 - t0) * j / nSeg), B = tp(t0 + (t1 - t0) * (j + 1) / nSeg), len = Math.hypot(B[0] - A[0], B[1] - A[1]);
        tables.push({ x: (A[0] + B[0]) / 2, z: (A[1] + B[1]) / 2, w: MEETING3D.vTableW, l: len, ux: (B[0] - A[0]) / len, uz: (B[1] - A[1]) / len });
      }
    }
  }
  return { chairs, tables };
}

// 회의실 배치의 자리 옮기기 — 그 방향에 있는 의자 가운데 '방향 거리 + 옆으로 벗어난 거리 × 2'가 가장 작은 의자
function moveInList(chairs, seat, dir) {
  const [dx, dz] = { left: [-1, 0], right: [1, 0], front: [0, -1], back: [0, 1] }[dir] || [0, 0];
  let best = null, cost = Infinity;
  for (const c of chairs) {
    const ax = c.x - seat.x, az = c.z - seat.d, along = ax * dx + az * dz, side = Math.abs(ax * dz - az * dx);
    if (along < 300) continue;
    const k = along + 2 * side;
    if (k < cost) { cost = k; best = c; }
  }
  return best ? { x: best.x, d: best.z } : null;
}

/**
 * 3D 에서 의자 한 칸 옮겨 앉기. 앞뒤로 옮기면 가로는 가장 가까운 의자에, 옆으로 옮기면 줄은 가장 가까운 줄에 맞춘다.
 * @param {object} p   seatViewSpec 과 같은 입력
 * @param {{x:number,d:number}} seat  지금 자리(mm)
 * @param {'left'|'right'|'front'|'back'} dir  front = 화면 쪽(앞줄)
 * @returns {{x:number,d:number}|null}  더 갈 곳이 없으면 null (DEC-232)
 */
export function seatMove(p, seat, dir) {
  if (layoutOf(p) !== 'class') return seat ? moveInList(seatLayout(p).chairs, seat, dir) : null;
  const { xs, zs } = seatGrid(p);
  if (!xs.length || !zs.length || !seat) return null;
  const eps = 1;
  if (dir === 'front' || dir === 'back') {
    const z = dir === 'front' ? [...zs].reverse().find(v => v < seat.d - eps) : zs.find(v => v > seat.d + eps);
    return z === undefined ? null : { x: nearest(xs, seat.x), d: z };
  }
  if (dir === 'left' || dir === 'right') {
    const x = dir === 'left' ? [...xs].reverse().find(v => v < seat.x - eps) : xs.find(v => v > seat.x + eps);
    return x === undefined ? null : { x, d: nearest(zs, seat.d) };
  }
  return null;
}

/**
 * 누른 점(mm)을 가장 가까운 의자로 맞춘다 — 작은 평면도용. 의자가 없으면 방 안으로 자른 50 mm 단위 점.
 * @returns {{x:number,d:number}|null} (DEC-233)
 */
export function seatSnap(p, pt) {
  if (!pt || !(p?.roomW > 0 && p?.roomD > 0)) return null;
  if (layoutOf(p) !== 'class') {
    const cs = seatLayout(p).chairs;
    if (cs.length) { const c = cs.reduce((m, q) => (Math.hypot(q.x - pt.x, q.z - pt.d) < Math.hypot(m.x - pt.x, m.z - pt.d) ? q : m)); return { x: c.x, d: c.z }; }
  }
  const { xs, zs } = seatGrid(p);
  if (xs.length && zs.length) return { x: nearest(xs, pt.x), d: nearest(zs, pt.d) };
  const r50 = v => Math.round(v / 50) * 50;
  return { x: r50(Math.max(-p.roomW / 2, Math.min(p.roomW / 2, pt.x))), d: Math.max(50, r50(Math.min(p.roomD, pt.d))) };
}

/**
 * 바로 가기 자리 — front: 맨 앞줄 가운데, back: 맨 뒷줄 가운데, worst: 맨 뒷줄 오른쪽 끝(화면에서 가장 멀고 비스듬한 의자).
 * @returns {{x:number,d:number}|null} (DEC-232)
 */
export function seatPreset(p, kind) {
  if (layoutOf(p) !== 'class') {
    // 회의실: front = 화면에 가장 가까운 자리 · back = 가장 먼 자리(가운데에 가까운 쪽) · worst = 화면에 가장 가까운 옆자리(가장 비스듬하다)
    const cs = seatLayout(p).chairs;
    if (!cs.length) return null;
    const by = f => cs.reduce((m, c) => (f(c, m) < 0 ? c : m));
    const c = kind === 'front' ? by((u, v) => u.z - v.z || Math.abs(u.x) - Math.abs(v.x) || u.x - v.x)
      : kind === 'back' ? by((u, v) => v.z - u.z || Math.abs(u.x) - Math.abs(v.x) || u.x - v.x)
        : kind === 'worst' ? by((u, v) => Math.atan2(Math.abs(v.x), v.z) - Math.atan2(Math.abs(u.x), u.z) || v.x - u.x) : null;
    return c ? { x: c.x, d: c.z } : null;
  }
  const { xs, zs } = seatGrid(p);
  if (!xs.length || !zs.length) return null;
  if (kind === 'front') return { x: 0, d: zs[0] };
  if (kind === 'back') return { x: 0, d: zs[zs.length - 1] };
  if (kind === 'worst') return { x: xs[xs.length - 1], d: zs[zs.length - 1] };
  return null;
}

// 의자 c 가 자리 seat 과 화면 가운데(x=0, z=0) 사이의 시선 위에 있는가
function blocksSight(seat, c) {
  if (!(seat.d > 0) || !(c.z > 0) || c.z >= seat.d - 1) return false;
  return Math.abs(c.x - seat.x * c.z / seat.d) < SIGHT_BLOCK_HALF;
}

/**
 * @param {object} p { roomW, roomD, ceiling, screenW, screenH, bottom, near, far, eye, seatSpan, pick, nearLimit } mm
 * @returns {{seat:{x:number,d:number,picked:boolean}, camera:{x,y,z}, target:{x,y,z}, room:{w,d,h},
 *   screen:{w,h,bottom}, chairs:Array<{x:number,z:number}>, samples:Array, info:object}|null}
 */
/** 시선을 가리는 앞사람의 폭(mm): 내 자리와 화면 가운데를 잇는 선에서 좌우 이 거리 안에 앉은 사람 (표시 전용, DEC-245) */
export const SIGHT_BLOCK_HALF = 330;

export function seatViewSpec(p = {}) {
  const { roomW, roomD, ceiling, screenW, screenH, bottom, near, far, eye, seatSpan, pick, nearLimit } = p;
  if (!(roomW > 0 && roomD > 0 && ceiling > 0 && screenW > 0 && screenH > 0 && near > 0 && far >= near)) return null;
  const picked = !!(pick && pick.d > 0);
  let seat = picked ? { x: pick.x, d: pick.d, picked } : { x: 0, d: Math.min(far, roomD), picked };   // 고르기 전: 맨 뒷줄 가운데
  const lay = seatLayout(p);
  if (!picked && layoutOf(p) !== 'class') {                     // 회의실: 고르기 전에는 화면에서 가장 먼 자리에 앉는다
    const bk = seatPreset(p, 'back');
    if (bk) seat = { x: bk.x, d: bk.d, picked };
  }
  const b = Math.max(0, Number(bottom) || 0), e = Math.max(0, Number(eye) || 0);
  // 회의실은 의자가 촘촘하고 비스듬해서 '내 의자'를 반지름 0.3 m 로 잡는다(교육장은 지금까지의 범위 그대로)
  const mine = c => (layoutOf(p) === 'class' ? Math.abs(c.x - seat.x) < OWN_SEAT.x && Math.abs(c.z - seat.d) < OWN_SEAT.z : Math.hypot(c.x - seat.x, c.z - seat.d) < 300);
  const chairs = lay.chairs.map(c => ({ x: c.x, z: c.z, ...(c.y ? { y: c.y } : {}), ...(c.face ? { face: c.face } : {}), own: mine(c) }));
  const risers = risersOf(p), floor = floorAt(p, seat.d, seat.x), eyeY = e + floor;
  // 단이 있으면 앞사람 머리 꼭대기가 내 눈과 화면 아래 끝을 잇는 선보다 높을 때만 가린다. 평평한 바닥은 지금까지의 규칙 그대로
  const headIn = c => !risers.length || (c.y || 0) + e + VIEWER3D.headLift + VIEWER3D.headH / 2 > b + (eyeY - b) * c.z / seat.d;
  return {
    seat, risers, floor, camera: { x: seat.x, y: eyeY, z: seat.d }, target: { x: 0, y: b + screenH / 2, z: 0 },
    room: { w: roomW, d: roomD, h: ceiling }, screen: { w: screenW, h: screenH, bottom: b },
    // block: 내 자리와 화면 사이에서 시선을 가리는 사람 — 3D 가 옅게 그린다(판정에는 쓰지 않는다, DEC-245)
    chairs, viewers: chairs.filter(c => !c.own).map(c => ({ x: c.x, z: c.z, eye: e, ...(c.y ? { y: c.y } : {}), ...(c.face ? { face: c.face } : {}), ...(blocksSight(seat, c) && headIn(c) ? { block: true } : {}) })), viewerBody: VIEWER3D,
    layout: layoutOf(p), tables: lay.tables,
    // 글자 견본 — h: 글자 높이(mm) · far: 그 크기가 읽히는 최대 거리(mm, BDM)
    samples: EH_SAMPLES.map(s => ({ ...s, h: screenH * s.eh / 100, far: bdmDistance(screenH, s.eh) })),
    // 글꼴 크기 사다리(DEC-253) — pt 마다 화면 세로 대비 글자 높이(%EH)와 읽히는 최대 거리(mm)
    ptGlyph: PT_RULE.glyph,
    ptSamples: PT_SAMPLES.map(pt => { const eh = ptToEh(pt, screenW, screenH); return { pt, eh, far: bdmDistance(screenH, eh) }; }),
    info: seatInfo({ x: seat.x, d: seat.d, screenW, screenH, nearLimit }),
  };
}

/**
 * 3D 구석의 작은 평면도 — 방 · 화면 · 의자 · 지금 자리와 화면 양 끝까지의 시야 부채꼴. 좌표는 mm 그대로(viewBox),
 *   그래서 누른 점을 SVG 좌표로 바꾸면 곧 방 좌표(x: 가운데 0, y: 화면에서 거리)다. 색은 display.css 의 클래스. (DEC-233)
 * @param {object} spec  seatViewSpec() 결과
 * @returns {string} SVG 문자열('' = 그릴 수 없음)
 */
/** 테이블의 네 모서리(mm) — 가운데 · 폭 · 길이 · 긴 쪽 방향에서 구한다. 평면도와 3D 가 함께 쓴다 (DEC-248) */
export function tableCorners(t) {
  const hx = t.ux * t.l / 2, hz = t.uz * t.l / 2, wx = t.uz * t.w / 2, wz = -t.ux * t.w / 2;
  return [[t.x - hx - wx, t.z - hz - wz], [t.x + hx - wx, t.z + hz - wz], [t.x + hx + wx, t.z + hz + wz], [t.x - hx + wx, t.z - hz + wz]];
}

export function miniPlanSvg(spec) {
  if (!spec) return '';
  const W = spec.room.w, D = spec.room.d, sw = Math.min(spec.screen.w, W), big = Math.max(W, D);
  const pad = big * 0.05, n1 = v => Math.round(v);
  const o = [];
  o.push(`<rect class="dvMiniRoom" x="${n1(-W / 2)}" y="0" width="${n1(W)}" height="${n1(D)}"/>`);
  const me = spec.seat;
  o.push(`<polygon class="dvMiniCone" points="${n1(me.x)},${n1(me.d)} ${n1(-sw / 2)},0 ${n1(sw / 2)},0"/>`);
  for (const t of spec.tables || []) o.push(t.round ? `<circle class="dvMiniTable" cx="${n1(t.x)}" cy="${n1(t.z)}" r="${n1(t.l / 2)}"/>`
    : `<polygon class="dvMiniTable" points="${tableCorners(t).map(([x, z]) => `${n1(x)},${n1(z)}`).join(' ')}"/>`);
  for (const c of spec.chairs) if (!c.own) o.push(`<rect class="dvMiniCh" x="${n1(c.x - 230)}" y="${n1(c.z - 230)}" width="460" height="460" rx="60"/>`);
  o.push(`<rect class="dvMiniScr" x="${n1(-sw / 2)}" y="${n1(-pad * 0.45)}" width="${n1(sw)}" height="${n1(pad * 0.45)}"/>`);
  // 바라보는 방향 — 3D 를 돌릴 때마다 lookWedge() 로 채운다. 방 밖으로 나간 부분은 잘라 낸다 (DEC-235)
  o.push(`<clipPath id="dvMiniClip"><rect x="${n1(-W / 2)}" y="0" width="${n1(W)}" height="${n1(D)}"/></clipPath>`);
  o.push(`<path class="dvMiniLook" clip-path="url(#dvMiniClip)" d=""/>`);
  o.push(`<circle class="dvMiniMe" cx="${n1(me.x)}" cy="${n1(me.d)}" r="${n1(big * 0.035)}"/>`);
  return `<svg class="dcMiniSvg" data-r="${n1(big * 0.3)}" viewBox="${n1(-W / 2 - pad)} ${n1(-pad)} ${n1(W + pad * 2)} ${n1(D + pad * 2)}" role="img" `
    + `aria-label="작은 평면도 — 누르면 그 자리로 옮겨 앉습니다">${o.join('')}</svg>`;
}

/**
 * 작은 평면도의 '바라보는 방향' 부채꼴 — 자리에서 반지름 r 만큼, 가로 화각 hfov 를 yaw 방향으로 편다.
 *   평면 좌표는 x 오른쪽 · y 화면에서 먼 쪽이므로 방향 θ 는 (sin θ, −cos θ). yaw 0 = 화면 쪽. (DEC-235)
 * @param {{x:number,d:number}} seat  mm
 * @param {number} yaw   라디안
 * @param {number} hfov  라디안(0 초과 π 미만)
 * @param {number} r     mm
 * @returns {string} SVG path d ('' = 그릴 수 없음)
 */
export function lookWedge(seat, yaw, hfov, r) {
  if (!seat || !Number.isFinite(yaw) || !(hfov > 0 && hfov < Math.PI) || !(r > 0)) return '';
  const pt = t => `${Math.round(seat.x + r * Math.sin(t))},${Math.round(seat.d - r * Math.cos(t))}`;
  const R = Math.round(r);
  return `M${Math.round(seat.x)},${Math.round(seat.d)} L${pt(yaw - hfov / 2)} A${R},${R} 0 0 1 ${pt(yaw + hfov / 2)} Z`;
}
