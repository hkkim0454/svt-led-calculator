// display-3d.js — '디스플레이 계산기' 탭의 '자리에서 본 모습(3D)'. (DEC-221)
// ─────────────────────────────────────────────────────────────────────────────
// 그리기만 한다. 카메라 · 의자 · 화면 · 글자 시험판(견본 높이 · 읽히는 거리)의 값은 display-views.js 의 seatViewSpec() 이 정하고,
//   여기서는 그 값을 Three.js 로 옮길 뿐이다. LED 설계 탭의 3D(render3d-gl.js)와 공간 디자인은 쓰지 않는다 —
//   저장소에 들어 있는 Three.js(src/vendor/three)만 불러온다. 단위: spec 은 mm, Three.js 장면은 m.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from './vendor/three/three.module.min.js';
import { slideLayout, judgeSlide, textBox, slideFit, PT_UNIT, CONTENT_KINDS, JUDGE_COLOR } from './screen-slides.js?v=619';

const M = mm => mm / 1000;
const DEG = Math.PI / 180;
const FOV = 50;                                  // 세로 화각(°). 16:9 창에서 가로 약 80°
// 확대 · 축소(DEC-250) — 1 이 실제 크기다. 1 이 아니면 글자가 실제와 다르게 보이므로 앱이 '실제 크기 아님'을 반드시 표시한다
export const ZOOM = { min: 0.6, max: 4, wheel: 0.0012, snap: 0.04 };
const LOOK = { yaw: 90, pitch: 55, step: 0.25 }; // 둘러보기 한계(°)와 끌기 감도(°/px)
// 장면 색 — 3D 그림 전용(도면 색은 display.css).
const COLOR = { bg: 0xe9ecef, floor: 0xcfc9bf, wall: 0xe4e7eb, front: 0xd9dde2, ceil: 0xd8dbe0,
  frame: 0x15181d, chair: 0x8fb3a0, viewer: 0x6f7782, hair: 0x3c3a39, table: 0xb9a58a, tableBase: 0x5a5f66, riser: 0xbfb8ac };
// 이름표 색 — 도면의 읽힘 단계 색(신호등형, DEC-308)과 같다: ×4 청록(--bdm2) · ×5 노랑(--rd-y) · ×6 주황(--rd-o) · ×8 회색(--bdm4)
const LABEL = { bdm2: '#00695C', bdm25: '#E9B800', bdm3: '#F07C1A', bdm4: '#8A9097' };
// 어두운 바탕용 이름표 색 — display.css 의 어두운 화면 값과 같다
const LABEL_DARK = { bdm2: '#3FD1BE', bdm25: '#D9AE0A', bdm3: '#E8792B', bdm4: '#A3A8B0' };
// 화면 그림의 바탕 두 가지(DEC-239) — 'dark' 어두운 무대(기본) · 'light' 밝은 보고서
const SCREEN = {
  dark: { ink: '#F3F5F8', sub: 'rgba(255,255,255,.62)', hair: 'rgba(255,255,255,.16)', accent: '#4C97FF', chipInk: '#0B0E14', label: LABEL_DARK },
  light: { ink: '#1C2026', sub: '#5E6672', hair: 'rgba(20,24,30,.14)', accent: '#1F4FD8', chipInk: '#FFFFFF', label: LABEL },
};
export const SCREEN_TONES = Object.freeze(Object.keys(SCREEN));
// 글자 견본 두 가지(DEC-253) — 'pt' 글꼴 크기 사다리(기본) · 'eh' 화면 세로 대비 글자 높이(%EH)
export const SAMPLE_MODES = Object.freeze(['pt', 'eh']);

// 글자 견본에 쓰는 글자
const KO = '가나다라마바사아자차카타파하', EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/**
 * 화면에 띄울 그림을 그린 캔버스 — 발표 장표처럼 꾸민 글자 시험판. (DEC-221 · DEC-223 · DEC-239)
 *   글자 견본: 크기별로 한글 · 영문 두 줄, 작은 글자에서 큰 글자 순서. 한글은 '한' 의 실제 높이, 영문은 대문자 'H' 의
 *     높이가 화면 세로의 %EH 가 되게 맞춘다. 이 규칙은 바탕과 상관없이 같다.
 *   이름표: BDM 기준선과 같은 색으로 '%EH' 와 'BDM ×배수' 를 적는다.
 *   오른쪽 그림: 글자 크기별로 읽히는 최대 거리(spec.samples[].far, mm) — 어두운 바탕은 호(弧), 밝은 바탕은 막대.
 *     가로가 좁은 화면(가로 ÷ 세로 < 1.5)에서는 그리지 않는다.
 *   가로로 긴 화면(가로 ÷ 세로 > 3)은 견본을 두 단으로 나눈다. 값은 모두 spec 에서 받고 여기서 계산하지 않는다.
 * @param {object} spec  seatViewSpec() 의 결과
 * @param {'dark'|'light'} tone  바탕
 * @param {number} maxW  그래픽 장치가 받는 가장 큰 그림 폭(px)
 */
function screenCanvas(spec, tone = 'dark', maxW = 2048) {
  const byPt = spec.sampleMode !== 'eh' && Array.isArray(spec.ptSamples) && spec.ptSamples.length > 0;
  const T = SCREEN[tone] || SCREEN.dark, dark = T === SCREEN.dark;
  const { w, h } = spec.screen, ratio = w / h;
  const W = Math.min(ratio > 2.4 ? 4096 : 2048, Math.max(1024, maxW)), H = Math.max(256, Math.min(4096, Math.round(W * h / w)));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const u = H / 100, t = Math.min(u, W / 150);     // u: 세로 자리(화면 세로의 1%) · t: 머리말 · 이름표의 글자 단위
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const font = (weight, size) => { g.font = `${weight} ${size.toFixed(1)}px ${family}`; };
  const hair = (x, y, len) => { g.fillStyle = T.hair; g.fillRect(x, y, len, Math.max(1, 0.1 * t)); };
  const pad = Math.min(W * 0.045, 9 * u);
  const visW = ratio >= 1.5 ? Math.min(W * 0.30, 90 * u) : 0, visX = W - pad - visW;
  const far = s => (Number.isFinite(s.far) ? `${(s.far / 1000).toFixed(1)} m` : '');
  // 바탕
  if (dark) {
    const lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, '#090B10'); lg.addColorStop(1, '#141A27'); g.fillStyle = lg; g.fillRect(0, 0, W, H);
  } else {
    g.fillStyle = '#F5F6F8'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(20,24,30,.045)';
    for (let i = 1; i < 12; i++) g.fillRect(pad + (W - 2 * pad) * i / 12, 0, Math.max(1, 0.08 * t), H);
    g.fillStyle = T.accent; g.fillRect(pad, 5.2 * u, 5.5 * t, 0.8 * t);
  }
  // 머리말
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  font(700, 2.1 * t); g.fillStyle = T.accent; g.fillText('LEGIBILITY CHECK  ·  글자 크기 시험', pad, 10.4 * u);
  const title = '글자 크기별 가독성', sub = byPt ? '16:9 슬라이드 전체 화면 기준 · 글꼴 크기(pt)와 읽히는 최대 거리' : '화면 세로 대비 글자 높이(%EH)와 BDM 배수';
  font(700, 5.4 * t); g.fillStyle = T.ink; g.fillText(title, pad, 17.6 * u);
  const tw = g.measureText(title).width;
  font(500, 2.3 * t);
  if (pad + tw + 3 * t + g.measureText(sub).width <= W - pad) { g.fillStyle = T.sub; g.fillText(sub, pad + tw + 3 * t, 17.6 * u); }
  hair(pad, 21.2 * u, W - 2 * pad);
  // 글자 견본
  const glyphH = (ch, weight) => {                 // font-size 100px 일 때 글자 높이(px)
    g.font = `${weight} 100px ${family}`;
    const m = g.measureText(ch);
    return (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || 72;
  };
  const koH = glyphH('한', 500), enH = glyphH('H', 500);
  const rows = [...spec.samples].sort((a, b) => b.eh - a.eh);   // 4% → 2% — 큰 글자가 위(뒷줄에서 앞사람 머리에 덜 가려진다, DEC-243)
  const groups = ratio > 3 ? [rows.slice(0, 2), rows.slice(2)] : [rows];
  const areaR = visW ? visX - 5 * u : W - pad, gap = 5 * t;
  const colW = (areaR - pad - gap * (groups.length - 1)) / groups.length;
  if (byPt) {
    // 글꼴 크기 사다리 — 한글 글자 높이가 화면 세로의 s.eh % 가 되게 그린다(pt → %EH 환산은 display-calc.js 가 한다)
    const x0 = pad, left = pad + 27 * t, right = areaR;
    const hs = spec.ptSamples.map(s => Math.max(H * s.eh / 100 * 100 / koH * 1.5, 6.6 * t));
    const room = 87 * u - 24.6 * u, total = hs.reduce((a, b) => a + b, 0), lead = Math.max(0, Math.min(2.2 * t, (room - total) / hs.length));
    let y = 24.6 * u;
    spec.ptSamples.forEach((s, i) => {
      const em = H * s.eh / 100 * 100 / koH, rowH = hs[i] + lead, mid = y + rowH / 2;
      g.font = `500 ${em.toFixed(1)}px ${family}`; g.fillStyle = T.ink; g.textAlign = 'left';
      let text = '가나다라마바사 ABCDEFG abcdefg 0123';
      while (text.length > 4 && g.measureText(text).width > right - left) text = text.slice(0, -1);
      g.fillText(text.trimEnd(), left, mid + em * 0.36);
      g.fillStyle = T.accent; g.beginPath(); g.roundRect(x0, mid - 2.3 * t, 10.4 * t, 4.6 * t, 2.3 * t); g.fill();
      font(800, 2.7 * t); g.fillStyle = T.chipInk; g.textAlign = 'center'; g.fillText(`${s.pt}pt`, x0 + 5.2 * t, mid + 0.98 * t);
      g.textAlign = 'left'; font(800, 2.3 * t); g.fillStyle = T.ink; g.fillText(`${far(s)} 까지`, x0 + 11.6 * t, mid - 0.2 * t);
      font(600, 1.9 * t); g.fillStyle = T.sub; g.fillText(`%EH ${s.eh.toFixed(1)}%`, x0 + 11.6 * t, mid + 2.3 * t);
      y += rowH;
    });
  } else groups.forEach((group, j) => {
    const x0 = pad + j * (colW + gap), left = x0 + 19 * t, right = x0 + colW;
    let y = (groups.length > 1 ? 33 : 26.5) * u;
    group.forEach((s, i) => {
      const px = H * s.eh / 100, top = y;
      const line = (text, unit) => {               // 칸 폭을 넘으면 글자 수를 줄인다(크기는 그대로)
        g.font = `500 ${(px * 100 / unit).toFixed(1)}px ${family}`;
        let x = text; while (x.length > 4 && g.measureText(x).width > right - left) x = x.slice(0, -1);
        return x;
      };
      g.fillStyle = T.ink;
      y += px; g.fillText(line(KO, koH), left, y);
      y += px * 0.7; const en = line(EN, enH); y += px; g.fillText(en, left, y);
      // 이름표 — 두 줄 가운데 높이에
      const mid = (top + y) / 2, color = T.label[s.id] || T.sub;
      g.fillStyle = color; g.beginPath(); g.roundRect(x0, mid - 1.9 * t, 7.6 * t, 3.8 * t, 1.9 * t); g.fill();
      font(800, 2.3 * t); g.fillStyle = T.chipInk; g.textAlign = 'center'; g.fillText(`${s.eh}%`, x0 + 3.8 * t, mid + 0.82 * t);
      g.textAlign = 'left'; font(600, 1.75 * t); g.fillStyle = T.sub; g.fillText(`BDM ×${s.eh * 2}`, x0 + 8.8 * t, mid + 0.62 * t);
      y += px * 1.3;
      if (!dark && i < group.length - 1) hair(x0, y - px * 0.72, colW);
    });
  });
  // 오른쪽 그림 — 글자 크기별로 읽히는 최대 거리
  if (visW && dark) {                              // 화면을 가운데 둔 거리 호
    // 그림은 화면 위쪽 절반에 둔다 — 뒷줄에서는 화면 아래쪽이 앞사람 머리에 가려지기 때문이다(DEC-243)
    const cx = visX + visW / 2, cy = 56 * u, maxR = Math.min(visW / 2, 31 * u), top = Math.max(...rows.map(s => s.eh));
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, maxR * 1.25);
    glow.addColorStop(0, 'rgba(76,151,255,.34)'); glow.addColorStop(1, 'rgba(76,151,255,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.lineCap = 'round'; g.textAlign = 'center';
    for (const s of rows) {
      const r = maxR * s.eh / top, color = T.label[s.id] || T.sub;
      g.strokeStyle = color; g.lineWidth = 0.55 * u; g.setLineDash(s.eh === top ? [1.2 * u, 1.4 * u] : []);
      g.beginPath(); g.arc(cx, cy, r, Math.PI + 0.42, 2 * Math.PI - 0.42); g.stroke(); g.setLineDash([]);
      font(700, 1.9 * u); const text = `×${s.eh * 2}  ${far(s)}`, textW = g.measureText(text).width;
      g.fillStyle = '#0D1119'; g.fillRect(cx - textW / 2 - 0.8 * u, cy - r - 1.3 * u, textW + 1.6 * u, 2.6 * u);
      g.fillStyle = color; g.fillText(text, cx, cy - r + 0.7 * u);
    }
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.roundRect(cx - maxR * 0.22, cy - 0.5 * u, maxR * 0.44, u, 0.5 * u); g.fill();
    font(600, 1.9 * u); g.fillStyle = T.sub; g.fillText('글자 크기별로 읽히는 최대 거리', cx, 61.6 * u);
    g.textAlign = 'left';
  } else if (visW) {                               // 거리 막대
    const top = Math.max(...rows.map(s => s.eh));
    font(700, 2.2 * u); g.fillStyle = T.ink; g.fillText('읽히는 최대 거리', visX, 27.8 * u);
    rows.forEach((s, i) => {
      const y = (32 + i * 8.6) * u;
      font(700, 2.0 * u); g.fillStyle = T.sub; g.fillText(`${s.eh}% · BDM ×${s.eh * 2}`, visX, y + 1.4 * u);
      g.fillStyle = 'rgba(20,24,30,.07)'; g.fillRect(visX, y + 2.8 * u, visW, 3.6 * u);
      g.fillStyle = T.label[s.id] || T.sub; g.fillRect(visX, y + 2.8 * u, visW * s.eh / top, 3.6 * u);
      font(800, 2.4 * u); g.fillStyle = T.ink; g.textAlign = 'right'; g.fillText(far(s), visX + visW, y + 1.5 * u); g.textAlign = 'left';
    });
  }
  // 꼬리말
  hair(pad, 90 * u, W - 2 * pad);
  font(600, 1.8 * t); g.fillStyle = T.sub; g.fillText(byPt ? `FV = IH × 200 × %EH  ·  한글 글자 높이 = 글꼴 크기 × ${spec.ptGlyph}` : 'FV = IH × 200 × %EH', pad, 94.6 * u);
  g.textAlign = 'right'; g.fillText(`화면 ${(w / 1000).toFixed(2)} × ${(h / 1000).toFixed(2)} m`, W - pad, 94.6 * u); g.textAlign = 'left';
  return c;
}

/**
 * 16:9 글자 견본(DEC-312) — 16:9 보다 가로로 긴 화면은 견본을 화면 세로에 맞춘 16:9 판으로 가운데에 그리고,
 *   양옆은 견본 바탕색으로 채운다(장표처럼 화면 비율로 늘이지 않는다). 글자 높이는 화면 세로 기준(%EH)이라 그대로다.
 *   16:9 이하 화면은 지금까지처럼 화면 전체에 그린다.
 */
function sample169Canvas(spec, tone, maxW) {
  const { w, h } = spec.screen, R169 = 16 / 9;
  if (!(w / h > R169 + 0.01)) return screenCanvas(spec, tone, maxW);
  const inner = screenCanvas({ ...spec, screen: { ...spec.screen, w: h * R169 } }, tone, Math.min(2048, maxW));
  const H = inner.height, W = Math.min(Math.max(1024, maxW), Math.round(H * w / h));
  const Hs = Math.round(W * h / w), c = document.createElement('canvas'); c.width = W; c.height = Hs;
  const g = c.getContext('2d');
  if ((SCREEN[tone] || SCREEN.dark) === SCREEN.dark) {
    const lg = g.createLinearGradient(0, 0, 0, Hs); lg.addColorStop(0, '#090B10'); lg.addColorStop(1, '#141A27'); g.fillStyle = lg;
  } else g.fillStyle = '#F5F6F8';
  g.fillRect(0, 0, W, Hs);
  const iw = Hs * R169;
  g.drawImage(inner, (W - iw) / 2, 0, iw, Hs);
  return c;
}

/**
 * 발표 장표(보고서 · 키노트 · 대시보드)를 화면 크기에 맞춰 그린 캔버스 (DEC-293).
 *   장표 구성은 screen-slides.js 가 정하고(기술 자료 탭 그림과 같은 정의), 16:9 장표를 화면에 가득 띄운다
 *   (가로로 긴 화면은 세로를 채우고 남는 양옆은 장표 바탕색). 판정 표시가 켜져 있으면 글자마다
 *   지금 자리에서의 판정(읽힘 · 한계 · 안 읽힘)을 색 테두리와 pt 꼬리표로 보인다.
 * @param {object} spec   seatViewSpec() 결과(screen · seat)
 * @param {string} kind   'report' | 'keynote' | 'dashboard'
 * @param {boolean} showJudge
 * @param {number} maxW
 */
function slideCanvas(spec, kind, showJudge, maxW = 2048) {
  const { w, h } = spec.screen, ratio = w / h;
  const lay = slideLayout(kind, ratio);             // 와이드는 화면 비율만큼 늘어난다(DEC-311)
  const W = Math.min(ratio > 2.4 ? 4096 : 2048, Math.max(1024, maxW)), H = Math.max(256, Math.min(4096, Math.round(W * h / w)));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  g.fillStyle = lay.bg; g.fillRect(0, 0, W, H);
  const f = slideFit(W, H, lay.w), j = showJudge ? judgeSlide(lay, { d: spec.seat.d, screenW: w, screenH: h }) : null;
  for (const tx0 of f.xs) {                        // 16:9 보다 가로로 긴 화면은 같은 장표를 좌우로 이어 붙인다(DEC-295)
  g.save(); g.translate(tx0, f.y); g.scale(f.s, f.s);
  for (const el of lay.els) {
    if (el.t === 'rect') {
      g.fillStyle = el.fill; g.beginPath();
      if (el.r) g.roundRect(el.x, el.y, el.w, el.h, el.r); else g.rect(el.x, el.y, el.w, el.h);
      g.fill();
    } else if (el.t === 'line') {
      g.strokeStyle = el.stroke; g.lineWidth = el.lw; g.beginPath(); g.moveTo(el.x1, el.y1); g.lineTo(el.x2, el.y2); g.stroke();
    } else {
      g.font = `${el.weight} ${(el.pt * PT_UNIT).toFixed(1)}px ${family}`; g.fillStyle = el.fill;
      g.textAlign = el.align === 'right' ? 'right' : el.align === 'center' ? 'center' : 'left'; g.textBaseline = 'alphabetic';
      g.fillText(el.text, el.x, el.y);
    }
  }
  if (j) {
    g.textAlign = 'left';
    for (const m of j.marks) {
      const b = textBox(lay.els[m.i]), col = JUDGE_COLOR[m.grade];
      g.strokeStyle = col; g.lineWidth = 4; g.setLineDash(m.grade === 'ok' ? [] : [12, 8]);
      g.beginPath(); g.roundRect(b.x - 8, b.y - 6, b.w + 16, b.h + 12, 6); g.stroke(); g.setLineDash([]);
      const tag = `${m.pt}pt`; g.font = `800 22px ${family}`;
      const tw = g.measureText(tag).width + 14, tx = b.x - 8, ty = b.y - 34;
      g.fillStyle = col; g.beginPath(); g.roundRect(tx, ty, tw, 26, 5); g.fill();
      g.fillStyle = m.grade === 'edge' ? '#1C2026' : '#FFFFFF'; g.fillText(tag, tx + 7, ty + 20);
    }
  }
  g.restore();
  }
  return c;
}

/**
 * 앉은 관객(뒷모습). 치수는 spec.viewerBody(display-views.js 의 VIEWER3D, mm)를 따른다.
 * 몸통은 어깨 · 목 · 허리를 한 번에 잇는 옆선(단면 반지름)을 돌려 만든 매끈한 한 덩어리이고(LatheGeometry),
 *   앞뒤로 눌러 납작하게 한다. 머리 · 팔 · 다리를 더한다. 사람은 화면(−z) 쪽을 보고 의자 위에 앉는다.
 * 같은 모양을 여러 번 쓰므로 부위마다 InstancedMesh 하나로 그린다. (DEC-223)
 */
function viewerMeshes(viewers, v, ghost = false) {
  const g = new THREE.Group();
  const eye = viewers[0].eye, seat = M(v.seat), sh = M(eye - v.shoulderDrop), half = M(v.shoulderW) / 2;
  const T = Math.max(0.12, sh - seat);                       // 좌판에서 어깨까지
  const chin = M(eye + v.headLift - v.headH / 2) + 0.02;
  // 몸통 옆선: [반지름, 높이] — 엉덩이 → 허리 → 가슴 → 어깨 → 승모근 → 목
  const prof = [[0, seat], [0.17, seat], [0.185, seat + 0.1 * T], [0.165, seat + 0.45 * T], [0.185, seat + 0.75 * T],
    [half - 0.02, sh - 0.07], [half, sh - 0.035], [half - 0.025, sh - 0.005], [half - 0.07, sh + 0.012],
    [0.11, sh + 0.04], [0.062, sh + 0.07], [0.055, Math.max(sh + 0.08, chin)], [0, Math.max(sh + 0.08, chin)]];
  const body = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 32);
  // 반투명(ghost): 앞사람 뒤에 가려진 글자도 보이게 한다. 깊이는 그대로 써서 겹친 사람은 가장 앞 면만 옅게 보인다
  //   (깊이를 끄면 같은 줄의 머리가 겹겹이 쌓여 짙은 동심원처럼 보였다).
  const look3 = color => new THREE.MeshLambertMaterial(ghost ? { color, transparent: true, opacity: 0.22 } : { color });
  const cloth = look3(COLOR.viewer), hair = look3(COLOR.hair);
  const parts = [
    { geo: body, mat: cloth, place: (o, p) => { o.scale.set(1, 1, 0.58); o.position.set(M(p.x), 0, M(p.z) + 0.07); } },
    { geo: new THREE.SphereGeometry(0.5, 28, 20), mat: hair, place: (o, p) => {   // 머리: 뒤에서 보면 머리카락
      o.scale.set(M(v.headW), M(v.headH), M(v.headD)); o.position.set(M(p.x), M(eye + v.headLift), M(p.z) + 0.04);
    } },
  ];
  // 팔(위팔): 어깨에서 팔꿈치까지 몸 옆으로 내린다 · 다리: 허벅지는 화면 쪽으로, 정강이는 바닥으로
  const limb = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14);
  for (const side of [-1, 1]) {
    parts.push({ geo: limb(0.048, Math.max(0.05, Math.min(0.26, T * 0.55))), mat: cloth, place: (o, p) => {
      o.rotation.set(-0.25, 0, side * 0.08); o.position.set(M(p.x) + side * (half - 0.03), sh - 0.05 - Math.min(0.17, T * 0.32), M(p.z) + 0.03);
    } });
    parts.push({ geo: limb(0.07, 0.36), mat: cloth, place: (o, p) => {
      o.rotation.set(Math.PI / 2, 0, 0); o.position.set(M(p.x) + side * 0.1, seat + 0.08, M(p.z) - 0.16);
    } });
    parts.push({ geo: limb(0.05, Math.max(0.05, seat - 0.06)), mat: cloth, place: (o, p) => {
      o.position.set(M(p.x) + side * 0.1, seat / 2 + 0.02, M(p.z) - 0.37);
    } });
  }
  const o = new THREE.Object3D(), turn = new THREE.Matrix4(), ORIGIN = { x: 0, z: 0 };
  for (const { geo, mat, place } of parts) {
    const mesh = new THREE.InstancedMesh(geo, mat, viewers.length);
    // 부위를 원점에서 만든 뒤, 사람마다 앉은 방향(face)으로 돌려 자리로 옮긴다 — face 0 은 화면 쪽(DEC-248)
    viewers.forEach((p, i) => {
      o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, ORIGIN); o.updateMatrix();
      turn.makeRotationY(-(p.face || 0)).setPosition(M(p.x), M(p.y || 0), M(p.z)); mesh.setMatrixAt(i, turn.multiply(o.matrix));
    });
    g.add(mesh);
  }
  return g;
}

function disposeTree(obj) {
  obj.traverse(o => {
    o.geometry?.dispose();
    for (const mat of [].concat(o.material || [])) { mat.map?.dispose(); mat.dispose(); }
  });
}

/**
 * 3D 보기를 만든다. WebGL 을 쓸 수 없으면 host 에 안내 글을 넣고 ok:false 를 돌려준다.
 * @param {HTMLElement} host  캔버스를 넣을 칸
 * @returns {{ok:boolean, update:(spec:object)=>void, reset:()=>void, setPeople:(mode:string)=>void, setScreen:(tone:string)=>void, tilt:(deg:number)=>void,
 *   getLook:()=>({yaw:number,hfov:number}|null), onLook:(fn:Function)=>void}}
 */
export function createSeatView(host) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  } catch {
    host.innerHTML = '<div class="dcSeat3dNo">이 브라우저에서는 3D 를 그릴 수 없습니다(WebGL 꺼짐).</div>';
    return { ok: false, update() {}, reset() {}, setPeople() {}, setScreen() {}, tilt() {}, getLook() { return null; }, onLook() {}, getZoom() { return 1; }, onZoom() {}, resetZoom() {}, setSample() {}, setContent() {}, setJudge() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(COLOR.bg);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.1); sun.position.set(2, 5, 6); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.05, 200);
  const world = new THREE.Group(); scene.add(world);
  let base = null, look = { yaw: 0, pitch: 0 }, people = 'show', tone = 'dark', last = null, lookFn = null, zoom = 1, zoomFn = null;
  let sample = 'pt';                                // 글자 견본 — 'pt' 글꼴 크기(기본) · 'eh' %EH (DEC-253)
  let content = 'sample', judge = false;            // 화면 콘텐츠 — 글자 견본(기본) · 보고서 · 키노트 · 대시보드, 판정 표시(DEC-293)
  // 지금 바라보는 방향(평면) — yaw: 화면 쪽(−z)이 0, 오른쪽(+x)으로 돌면 +(라디안) · hfov: 가로 화각(라디안). (DEC-235)
  const getLook = () => (base ? { yaw: base.yaw + look.yaw * DEG, hfov: 2 * Math.atan(Math.tan(FOV / 2 * DEG) * camera.aspect / zoom) } : null);

  const draw = () => {
    if (!base) return;
    const yaw = base.yaw + look.yaw * DEG, pitch = base.pitch + look.pitch * DEG;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(camera.position.clone().add(dir));
    renderer.render(scene, camera);
    lookFn?.(getLook());
  };
  const size = () => {
    const w = host.clientWidth || 640, h = Math.round(Math.min(560, w * 9 / 16));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h; camera.updateProjectionMatrix(); draw();
  };
  new ResizeObserver(size).observe(host);

  // 끌어서 둘러보기 — 고개를 돌리는 만큼만(좌우 ±90°, 위아래 ±55°).
  //   손가락(터치)으로는 좌우만 돌린다: 위아래로 밀면 브라우저가 페이지를 스크롤한다(CSS touch-action: pan-y).
  //   위아래 고개는 '위 보기 · 아래 보기' 버튼(tilt)으로 돌린다. 마우스는 지금처럼 모든 방향. (DEC-232)
  let drag = null;
  const el = renderer.domElement;
  const clampLook = () => {
    look.yaw = Math.max(-LOOK.yaw, Math.min(LOOK.yaw, look.yaw));
    look.pitch = Math.max(-LOOK.pitch, Math.min(LOOK.pitch, look.pitch));
  };
  el.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', ...look };
    if (!drag.touch) el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (!drag || pinch) return;
    look.yaw = drag.yaw - (e.clientX - drag.x) * LOOK.step * (drag.touch ? 1.4 : 1);
    if (!drag.touch) look.pitch = drag.pitch + (e.clientY - drag.y) * LOOK.step;
    clampLook(); draw();
  });
  const end = () => { drag = null; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);

  // 확대 · 축소 — LED 설계 3D 뷰와 같은 조작: 휠 = 확대/축소, 두 번 누르기 = 실제 크기로 (DEC-250)
  //   화각만 좁히고 넓힌다(camera.zoom). 자리 · 눈높이는 그대로다. 1 근처에서는 1 에 붙여 '실제 크기'로 돌아오기 쉽게 한다.
  function setZoom(z) {
    let v = Math.max(ZOOM.min, Math.min(ZOOM.max, Number(z) || 1));
    if (Math.abs(v - 1) < ZOOM.snap) v = 1;
    if (v === zoom) return;
    zoom = v; camera.zoom = v; camera.updateProjectionMatrix(); draw(); zoomFn?.(zoom);
  }
  let wheelZ = 1;                                   // 붙이기 전의 값 — 휠을 조금씩 굴려도 1 근처를 빠져나갈 수 있게 따로 쌓는다
  //   휠은 3D 칸을 감싼 상자에서 받는다 — 위에 겹친 작은 평면도 · 확대 표시 위에서 굴려도 페이지가 내려가지 않게 한다
  (host.parentElement || el).addEventListener('wheel', e => {
    if (!base) return;
    e.preventDefault();
    wheelZ = Math.max(ZOOM.min, Math.min(ZOOM.max, wheelZ * Math.exp(-e.deltaY * ZOOM.wheel)));
    setZoom(wheelZ);
  }, { passive: false });
  el.addEventListener('dblclick', () => { wheelZ = 1; setZoom(1); });
  // 손가락 둘 벌리기(핀치) — 두 손가락 사이 거리의 비율만큼 확대한다
  const touches = new Map(); let pinch = null;
  const gap = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  el.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) { pinch = { d: gap(), z: zoom }; drag = null; } });
  el.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size === 2 && pinch.d > 0) { wheelZ = Math.max(ZOOM.min, Math.min(ZOOM.max, pinch.z * gap() / pinch.d)); setZoom(wheelZ); }
  });
  const lift = e => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; };
  el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);

  function update(spec) {
    last = spec;
    disposeTree(world); world.clear();
    if (!spec) { base = null; return; }
    const { room, screen } = spec, W = M(room.w), D = M(room.d), H = M(room.h);
    const plane = (w, h, color, side = THREE.FrontSide) =>
      new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ color, side }));
    const floor = plane(W, D, COLOR.floor); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, D / 2);
    // 천장은 위에서 오는 빛을 받지 않아 어둡게 나오므로 빛과 상관없는 재질로 칠한다
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: COLOR.ceil }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, D / 2);
    const front = plane(W, H, COLOR.front); front.position.set(0, H / 2, 0);
    const back = plane(W, H, COLOR.wall); back.rotation.y = Math.PI; back.position.set(0, H / 2, D);
    const left = plane(D, H, COLOR.wall); left.rotation.y = Math.PI / 2; left.position.set(-W / 2, H / 2, D / 2);
    const right = plane(D, H, COLOR.wall); right.rotation.y = -Math.PI / 2; right.position.set(W / 2, H / 2, D / 2);
    world.add(floor, ceil, front, back, left, right);
    // 화면 — 테두리 + 화면 그림(빛을 받지 않는 재질: 실제 화면처럼 스스로 밝다)
    const sw = M(screen.w), sh = M(screen.h), sy = M(screen.bottom) + sh / 2;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.03, sh + 0.03, 0.05), new THREE.MeshLambertMaterial({ color: COLOR.frame }));
    frame.position.set(0, sy, 0.025);
    spec = { ...spec, sampleMode: sample };       // 화면 그림에 글자 견본 종류를 알린다(DEC-253)
    const maxTex = renderer.capabilities.maxTextureSize;
    const tex = new THREE.CanvasTexture(content === 'sample' ? sample169Canvas(spec, tone, maxTex) : slideCanvas(spec, content, judge, maxTex));
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.set(0, sy, 0.052);
    world.add(frame, face);
    // 단 — 계단식 객석 · 상황실(DEC-328). 뒤로 갈수록 높은 상자가 겹쳐 계단이 된다
    for (const r of spec.risers || []) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(M(r.w), M(r.h), M(r.d)), new THREE.MeshLambertMaterial({ color: COLOR.riser }));
      box.position.set(M(r.x), M(r.h) / 2, M(r.z)); world.add(box);
    }
    // 의자 — 고른 자리의 의자는 빼고(그 자리에 앉아 있으므로), 좌판 + 등받이
    const chairs = spec.chairs.filter(c => !c.own);
    if (chairs.length) {
      const mat = new THREE.MeshLambertMaterial({ color: COLOR.chair, transparent: true, opacity: 0.88 });
      const seatM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.05, 0.46), mat, chairs.length);
      const backM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.42, 0.04), mat, chairs.length);
      const o = new THREE.Object3D();
      chairs.forEach((c, i) => {
        const f = c.face || 0;                               // 앉은 방향 — 등받이는 그 반대쪽(DEC-248)
        o.rotation.set(0, -f, 0);
        o.position.set(M(c.x), M(c.y || 0) + 0.45, M(c.z)); o.updateMatrix(); seatM.setMatrixAt(i, o.matrix);
        o.position.set(M(c.x) - 0.21 * Math.sin(f), M(c.y || 0) + 0.68, M(c.z) + 0.21 * Math.cos(f)); o.updateMatrix(); backM.setMatrixAt(i, o.matrix);
      });
      world.add(seatM, backM);
    }
    // 회의실 테이블 — 상판과 받침(DEC-248). 긴 쪽 방향(ux, uz)으로 돌려 놓는다
    for (const t of spec.tables || []) {
      const mat = new THREE.MeshLambertMaterial({ color: COLOR.table }), yaw = Math.atan2(t.ux, t.uz);
      // 원형 테이블(LED 설계에서 가져온 배치, DEC-259)은 원판으로 그린다
      const top = new THREE.Mesh(t.round ? new THREE.CylinderGeometry(M(t.l) / 2, M(t.l) / 2, 0.04, 40) : new THREE.BoxGeometry(M(t.w), 0.04, M(t.l)), mat);
      top.position.set(M(t.x), M(t.y || 0) + 0.72, M(t.z)); top.rotation.y = yaw;
      const base = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.12, M(t.w) * 0.3), 0.7, Math.max(0.12, M(t.l) - 0.9)), new THREE.MeshLambertMaterial({ color: COLOR.tableBase }));
      base.position.set(M(t.x), M(t.y || 0) + 0.35, M(t.z)); base.rotation.y = yaw;
      world.add(top, base);
    }
    if (people !== 'hide' && spec.viewers?.length) {
      // 반투명일 때는 카메라에서 가까운 사람부터 그린다 — 깊이 검사로 뒤사람이 겹쳐 쌓이지 않는다
      const cam = spec.camera, dist = v => Math.hypot(v.x - cam.x, v.z - cam.z);
      const list = people === 'ghost' ? [...spec.viewers].sort((a, b) => dist(a) - dist(b)) : spec.viewers;
      // '보임'일 때도 시선을 가리는 앞사람(spec 의 block)만은 옅게 그린다 — 가려진다는 사실과 화면 내용이 함께 보인다(DEC-245)
      const faint = people === 'show' ? spec.viewers.filter(v => v.block).sort((a, b) => dist(a) - dist(b)) : [];
      if (faint.length) {
        const solid = spec.viewers.filter(v => !v.block);
        if (solid.length) world.add(viewerMeshes(solid, spec.viewerBody, false));
        world.add(viewerMeshes(faint, spec.viewerBody, true));
      } else
      world.add(viewerMeshes(list, spec.viewerBody, people === 'ghost'));
    }
    // 카메라 — 고른 자리의 앉은 눈높이에서 화면 가운데를 본다
    const cp = spec.camera, tg = spec.target;
    camera.position.set(M(cp.x), M(cp.y), M(cp.z));
    const dx = M(tg.x - cp.x), dy = M(tg.y - cp.y), dz = M(tg.z - cp.z);
    base = { yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
    size();
  }

  // 앉은 관객 표시 — 'show' 보임 · 'ghost' 반투명 · 'hide' 숨김. 시점(둘러본 방향)은 그대로 두고 장면만 다시 만든다
  function setPeople(mode) {
    people = ['show', 'ghost', 'hide'].includes(mode) ? mode : 'show';
    if (!last) return;
    const keep = look; update(last); look = keep; draw();
  }

  // 글자 견본 — 'pt' 글꼴 크기 · 'eh' %EH. 시점은 그대로 두고 화면 그림만 다시 만든다 (DEC-253)
  function setSample(next) {
    sample = SAMPLE_MODES.includes(next) ? next : 'pt';
    if (!last) return;
    const keep = look; update(last); look = keep; draw();
  }

  // 화면 콘텐츠 — 'sample' 글자 견본 · 'report' · 'keynote' · 'dashboard' 장표, 판정 표시 켬/끔 (DEC-293)
  function setContent(next) {
    content = CONTENT_KINDS.includes(next) ? next : 'sample';
    if (!last) return;
    const keep = look; update(last); look = keep; draw();
  }
  function setJudge(on) {
    judge = !!on;
    if (!last || content === 'sample') return;
    const keep = look; update(last); look = keep; draw();
  }

  // 화면 바탕 — 'dark' 어두운 · 'light' 밝은. 시점은 그대로 두고 장면만 다시 만든다 (DEC-239)
  function setScreen(next) {
    tone = SCREEN_TONES.includes(next) ? next : 'dark';
    if (!last) return;
    const keep = look; update(last); look = keep; draw();
  }

  // 글꼴이 늦게 도착하면 화면 그림의 글자가 대체 글꼴로 그려진 채 남는다 — 글꼴이 준비되면 한 번 다시 그린다 (DEC-239)
  document.fonts?.ready.then(() => { if (last) { const keep = look; update(last); look = keep; draw(); } });

  // 고개를 위아래로 deg 만큼 돌린다(버튼용). 한계 ±55° 안에서만.
  function tilt(deg) { look.pitch += deg; clampLook(); draw(); }

  return { ok: true, update, setPeople, setScreen, tilt, getLook, onLook(fn) { lookFn = fn; }, reset() { look = { yaw: 0, pitch: 0 }; wheelZ = 1; setZoom(1); draw(); },
    getZoom: () => zoom, onZoom(fn) { zoomFn = fn; }, resetZoom() { wheelZ = 1; setZoom(1); }, setSample, setContent, setJudge };
}
