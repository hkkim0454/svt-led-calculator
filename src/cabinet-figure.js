// cabinet-figure.js — 제품 정보 팝업의 LED 캐비닛 치수 그림(DEC-331). DOM 없음.
//   가로 · 세로 · 대각(인치)과 픽셀 피치를 그린다. 값은 models.js 의 캐비닛 데이터만 쓰고, 없는 값은 그리지 않는다.
//   모든 모델을 같은 배율로 그려 캐비닛끼리 크기를 견줄 수 있다. 확대 원의 점 간격도 모델끼리 같은 배율이다.
import { diagonalInches } from './display-calc.js?v=623';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = v => Math.round(v * 100) / 100;
const mm = v => Number(v).toLocaleString('ko-KR', { maximumFractionDigits: 1 });

/** 그림 배율 — 가로 960mm 캐비닛이 300 이 된다. 더 큰 캐비닛만 칸에 맞게 줄인다. */
export const CAB_SCALE = 300 / 960;
/** 확대 원 — 반지름 52 안에 실제 화면 지름 약 13.3mm 가 들어간다(1mm = 7.8). */
export const PITCH_ZOOM = Object.freeze({ r: 52, perMm: 7.8 });

/** 한 장의 그림. wide = 확대 원을 오른쪽에, 아니면 아래에 둔다(좁은 칸에서 글자가 작아지지 않게). */
function figure(m, wide) {
  const W = Number(m.cabW), H = Number(m.cabH), pitch = Number(m.pitch);
  const k = Math.min(CAB_SCALE, 300 / W, 200 / H), w = W * k, h = H * k, x = 40, y = 40;
  const id = wide ? 'cabW' : 'cabN', R = PITCH_ZOOM.r, mk = `marker-start="url(#${id}A)" marker-end="url(#${id}A)"`;
  const cx = wide ? 455 : 100, cy = wide ? 112 : y + h + 52 + R;
  const ang = n(-Math.atan2(h, w) * 180 / Math.PI), inch = diagonalInches(W, H).toFixed(1);
  const vw = wide ? 520 : 352, vh = wide ? 252 : n(pitch > 0 ? cy + R + 10 : y + h + 44);
  const o = [`<svg viewBox="0 0 ${vw} ${vh}" class="cabFig ${wide ? 'wide' : 'narrow'}" role="img" aria-label="${esc(m.name)} 캐비닛 1장: 가로 ${mm(W)} mm, 세로 ${mm(H)} mm, 대각 ${inch}인치${pitch > 0 ? `, 피치 ${pitch} mm` : ''}">`,
    `<defs><marker id="${id}A" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="context-stroke" stroke-width="1.6"/></marker>`
    + `<linearGradient id="${id}G" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#17345f"/><stop offset="1" stop-color="#0b1526"/></linearGradient>`
    + `<clipPath id="${id}C"><circle cx="${cx}" cy="${n(cy)}" r="${R}"/></clipPath></defs>`,
    `<text x="${x}" y="24" class="cfT">${esc(m.name)} 캐비닛 1장</text>`,
    `<rect class="cfCab" x="${x}" y="${y}" width="${n(w)}" height="${n(h)}" rx="2" fill="url(#${id}G)"/>`,
    `<line class="cfDiag" x1="${x + 7}" y1="${n(y + h - 5)}" x2="${n(x + w - 7)}" y2="${y + 5}" ${mk}/>`,
    `<text class="cfT cfOn" transform="translate(${n(x + w / 2)} ${n(y + h / 2)}) rotate(${ang})" y="-8" text-anchor="middle">대각 ${inch}인치</text>`,
    `<line class="cfDim" x1="${x}" y1="${n(y + h + 14)}" x2="${n(x + w)}" y2="${n(y + h + 14)}" ${mk}/>`,
    `<text class="cfT" x="${n(x + w / 2)}" y="${n(y + h + 34)}" text-anchor="middle">가로 ${mm(W)} mm</text>`,
    `<line class="cfDim" x1="${x - 14}" y1="${y}" x2="${x - 14}" y2="${n(y + h)}" ${mk}/>`,
    `<text class="cfT" transform="translate(${x - 21} ${n(y + h / 2)}) rotate(-90)" text-anchor="middle">세로 ${mm(H)} mm</text>`];
  if (pitch > 0) {
    const s = pitch * PITCH_ZOOM.perMm, c = Math.ceil(R / s) + 1;
    let dots = '';
    for (let i = -c; i < c; i++) for (let j = -c; j < c; j++) {
      const dx = (i + 0.5) * s, dy = (j + 0.5) * s;
      if (Math.hypot(dx, dy) < R + s * 0.3) dots += `<circle cx="${n(cx + dx)}" cy="${n(cy + dy)}" r="${n(s * 0.27)}"/>`;
    }
    const from = wide ? [x + w - 14, y + 26] : [x + 16, y + h - 22], to = wide ? [cx - R + 3, cy - 18] : [cx - 20, cy - R + 4];
    o.push(`<line class="cfLead" x1="${n(from[0])}" y1="${n(from[1])}" x2="${n(to[0])}" y2="${n(to[1])}"/>`,
      `<circle class="cfZoom" cx="${cx}" cy="${n(cy)}" r="${R}"/><g class="cfDots" clip-path="url(#${id}C)">${dots}</g><circle class="cfRing" cx="${cx}" cy="${n(cy)}" r="${R}"/>`);
    const tx = wide ? cx : cx + R + 16, ty = wide ? cy + R + 20 : cy - 2, an = wide ? ' text-anchor="middle"' : '';
    o.push(`<text class="cfT cfKey" x="${tx}" y="${n(ty)}"${an}>피치 ${pitch} mm</text>`);
    if (m.resW && m.resH) o.push(`<text class="cfS" x="${tx}" y="${n(ty + 19)}"${an}>${m.resW} × ${m.resH} px</text>`);
  }
  return o.join('') + '</svg>';
}

/** 넓은 칸용과 좁은 칸용 그림을 함께 준다 — 어느 쪽을 보일지는 styles.css 의 칸 폭 조건이 정한다. */
export function cabinetFigure(m) {
  if (!(Number(m?.cabW) > 0 && Number(m?.cabH) > 0)) return '<p class="cabFigNone">캐비닛 치수 자료가 없습니다.</p>';
  return figure(m, true) + figure(m, false);
}
