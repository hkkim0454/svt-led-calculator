// display-led-seats.js — LED 설계 탭의 좌석 배치를 디스플레이 계산기 좌표로 옮긴다(DEC-259). DOM 없음.
//
// 배치를 새로 계산하지 않는다 — LED 설계가 쓰는 room-presets.layoutRoom() 을 **그대로** 부르고 좌표만 바꾼다.
//   그래서 두 탭의 좌석 그림이 어긋날 수 없다. room-presets.js 와 LED 설계 탭의 코드는 읽기만 한다.
//   좌표: LED 설계는 방 왼쪽 모서리가 x 0, 이 탭은 화면 가운데가 x 0. z(화면에서의 거리)는 같다.
//   앉은 방향: LED 설계의 rotY(도, 0 = 화면 쪽)를 그대로 라디안으로 바꾼 것이 이 탭의 face 다.
import { layoutRoom, normalizeOptions, autoDepthForType } from './room-presets.js?v=613';
// 대회의실 배치 타입(DEC-318)을 디스플레이 계산기 V자형에도 같은 표로 쓴다(DEC-319) — 값은 room-presets 한 곳에만 있다.
export { LARGE_CONF_LAYOUTS, largeConfLayout } from './room-presets.js?v=613';
import { normalizeDesign } from './room-design.js?v=613';
import { removeSeats, reconcileSeatEdit } from './seat-edit.js?v=613';

/** 좌석을 그대로 가져올 수 있는 용도 — 회의실 계열과 강의실. 강당(단차) · 상황실(콘솔) · 아이디에이션은 아직 아니다. */
export const LED_SEAT_TYPES = Object.freeze(['meeting', 'classroom']);

/** 가져올 때 보관할 값만 추린다 — LED 설계의 저장값에서 좌석 배치에 쓰는 것만. 가져올 수 없는 용도면 null. */
export function ledSeatSnapshot(cfg) {
  if (!cfg || !(Number(cfg.spaceW) > 0) || !LED_SEAT_TYPES.includes(cfg.roomType)) return null;
  const removed = Array.isArray(cfg.seatEdit?.removed) ? cfg.seatEdit.removed.filter(k => typeof k === 'string') : [];
  return { spaceW: Number(cfg.spaceW), spaceD: Number(cfg.spaceD) > 0 ? Number(cfg.spaceD) : 0, baseHeight: Math.max(0, Number(cfg.baseHeight) || 0),
    roomType: cfg.roomType, roomOpts: cfg.roomOpts && typeof cfg.roomOpts === 'object' ? { ...cfg.roomOpts } : {},
    roomDesign: typeof cfg.roomDesign === 'string' ? cfg.roomDesign : null,
    seatEdit: { sig: typeof cfg.seatEdit?.sig === 'string' ? cfg.seatEdit.sig : null, removed } };
}

/**
 * LED 설계의 좌석 배치 → 이 탭의 의자 · 테이블(mm).
 * @param {object} snap  ledSeatSnapshot() 이 준 값
 * @returns {null | { chairs:{x,z,face}[], tables:{x,z,w,l,ux,uz,round?}[], roomW, roomD, near, far, span, type, shape }}
 *   near · far = 화면에서 가장 가까운 · 가장 먼 의자까지의 거리, span = 가장 바깥 의자 사이의 가로 폭(가운데 기준 대칭)
 */
export function ledSeatLayout(snap) {
  const s = ledSeatSnapshot(snap);
  if (!s) return null;
  const type = s.roomType, W = s.spaceW, D = s.spaceD || autoDepthForType(type, W);
  const opts = normalizeOptions(type, s.roomOpts);
  const lay = layoutRoom(type, opts, { W, D, ledBottom: s.baseHeight, design: normalizeDesign(s.roomDesign, type) });
  const items = removeSeats(lay.items, reconcileSeatEdit(s.seatEdit, lay.items).removed);   // LED 설계에서 지운 자리는 여기서도 뺀다
  const chairs = [], tables = [];
  for (const it of items) {
    const rad = (it.rotY || 0) * Math.PI / 180, away = Math.cos(rad) < -0.5;   // away = 화면을 등지고 앉음
    if (it.type === 'chair' || it.type === 'seat') {
      if (type !== 'meeting' && away) continue;                // 강의실의 강사석(수강생을 봄)은 시청 자리가 아니다. 회의실은 등진 자리도 좌석이다
      let face = rad; while (face > Math.PI) face -= 2 * Math.PI;
      chairs.push({ x: it.x - W / 2, z: it.z, face });
    } else if (it.type === 'table' || (it.type === 'desk' && !away)) {
      // 물건의 가로(w)가 긴 쪽이다. 렌더러가 -rotY 로 돌리므로 긴 쪽 방향은 (cos, sin)
      tables.push({ x: it.x - W / 2, z: it.z, w: it.d, l: it.w, ux: Math.cos(rad), uz: Math.sin(rad), ...(it.shape === 'round' ? { round: true } : {}) });
    }
  }
  if (!chairs.length) return null;
  const zs = chairs.map(c => c.z), xs = chairs.map(c => Math.abs(c.x));
  return { chairs, tables, roomW: W, roomD: D, near: Math.min(...zs), far: Math.max(...zs), span: 2 * Math.max(...xs),
    type, shape: type === 'meeting' ? opts.tableShape : null };
}
