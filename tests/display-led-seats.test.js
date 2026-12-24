// display-led-seats.test.js — LED 설계의 좌석을 디스플레이 계산기로 그대로 가져오기(DEC-259).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ledSeatSnapshot, ledSeatLayout, LED_SEAT_TYPES } from '../src/display-led-seats.js';
import { layoutRoom, normalizeOptions, autoDepthForType, ROOM_TYPES } from '../src/room-presets.js';
import { normalizeDesign } from '../src/room-design.js';
import { seatKey, reconcileSeatEdit } from '../src/seat-edit.js';
import { seatLayout, layoutOf, seatViewSpec, seatPreset, seatMove, planViewSvg, miniPlanSvg, SEAT_LAYOUTS, LED_LAYOUT, sideViewSvg, floorAt } from '../src/display-views.js';

const read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const cfg = (roomType, roomOpts = {}, more = {}) => ({ spaceW: 8000, spaceH: 2900, spaceD: 0, baseHeight: 800, roomType, roomOpts, ...more });
const base = (type, opts, W = 8000) => layoutRoom(type, normalizeOptions(type, opts), { W, D: autoDepthForType(type, W), ledBottom: 800, design: normalizeDesign(null, type) });
const P = ls => ({ roomW: ls.roomW, roomD: ls.roomD, ceiling: 2900, screenW: 4032, screenH: 2268, bottom: 800, near: ls.near, far: ls.far, eye: 1200,
  seatSpan: ls.span, layout: 'led', nearLimit: 1500, ledSeats: ls });

test('① 회의실(일자 · V자 · U자 · 원형) — 의자 수와 위치가 LED 설계의 배치와 같다', () => {
  for (const shape of ['boat', 'rect', 'v', 'u', 'round']) {
    const ls = ledSeatLayout(cfg('meeting', { tableShape: shape }));
    const src = base('meeting', { tableShape: shape }).items;
    const chairs = src.filter(i => i.type === 'chair');
    assert.ok(ls, shape); assert.equal(ls.chairs.length, chairs.length, shape);
    chairs.forEach((c, i) => {
      assert.ok(Math.abs(ls.chairs[i].x - (c.x - 4000)) < 1e-6 && Math.abs(ls.chairs[i].z - c.z) < 1e-6, shape);
      // 앉은 방향 — rotY(도)와 같은 각
      assert.ok(Math.abs(Math.sin(ls.chairs[i].face) - Math.sin(c.rotY * Math.PI / 180)) < 1e-9, shape);
      assert.ok(Math.abs(Math.cos(ls.chairs[i].face) - Math.cos(c.rotY * Math.PI / 180)) < 1e-9, shape);
    });
    assert.equal(ls.tables.length, src.filter(i => i.type === 'table').length, shape);
    assert.equal(ls.shape, shape);
  }
});

test('② 시청 범위 — 가장 가까운 · 가장 먼 의자와 가장 바깥 의자 폭, 방 깊이는 LED 설계의 자동 깊이', () => {
  const ls = ledSeatLayout(cfg('meeting', { tableShape: 'v' }));
  assert.equal(ls.roomD, autoDepthForType('meeting', 8000));
  assert.equal(ls.near, Math.min(...ls.chairs.map(c => c.z)));
  assert.equal(ls.far, Math.max(...ls.chairs.map(c => c.z)));
  assert.equal(ls.span, 2 * Math.max(...ls.chairs.map(c => Math.abs(c.x))));
  assert.equal(ledSeatLayout(cfg('meeting', {}, { spaceD: 9000 })).roomD, 9000);   // 깊이를 넣었으면 그 값
});

test('③ 테이블 — 긴 쪽 방향과 치수를 그대로. 원형은 round 표시', () => {
  const v = ledSeatLayout(cfg('meeting', { tableShape: 'v' })), src = base('meeting', { tableShape: 'v' }).items.filter(i => i.type === 'table');
  v.tables.forEach((t, i) => {
    assert.equal(t.l, src[i].w); assert.equal(t.w, src[i].d);
    const r = src[i].rotY * Math.PI / 180;
    assert.ok(Math.abs(t.ux - Math.cos(r)) < 1e-9 && Math.abs(t.uz - Math.sin(r)) < 1e-9);
  });
  assert.equal(ledSeatLayout(cfg('meeting', { tableShape: 'round' })).tables[0].round, true);
});

test('④ 강의실 — 화면을 보는 의자와 책상만. 강사석(수강생을 보는 자리)은 뺀다', () => {
  const ls = ledSeatLayout(cfg('classroom')), src = base('classroom', {}).items;
  const facing = i => Math.cos((i.rotY || 0) * Math.PI / 180) > -0.5;
  assert.equal(ls.chairs.length, src.filter(i => i.type === 'chair' && facing(i)).length);
  assert.equal(ls.tables.length, src.filter(i => i.type === 'desk' && facing(i)).length);
  assert.ok(ls.chairs.every(c => Math.abs(c.face) < 1e-9));
});

test('⑤ LED 설계에서 지운 자리는 여기서도 빠진다. 배치가 달라진 저장값(지문 불일치)은 무시한다', () => {
  const full = ledSeatLayout(cfg('meeting', {}));
  const items = base('meeting', {}).items, first = items.find(i => i.type === 'chair');
  const sig = reconcileSeatEdit(null, items).sig;                         // LED 설계가 저장값에 적어 두는 배치 지문
  const cut = ledSeatLayout(cfg('meeting', {}, { seatEdit: { sig, removed: [seatKey(first)] } }));
  assert.equal(cut.chairs.length, full.chairs.length - 1);
  assert.ok(!cut.chairs.some(c => Math.abs(c.x - (first.x - 4000)) < 1 && Math.abs(c.z - first.z) < 1));
  const stale = ledSeatLayout(cfg('meeting', {}, { seatEdit: { sig: 'x', removed: [seatKey(first)] } }));
  assert.equal(stale.chairs.length, full.chairs.length);                 // 지문이 다르면 지우지 않는다(LED 설계와 같은 규칙)
});

test('⑥ LED 설계의 공간 타입 전부를 가져온다(DEC-328). 모르는 용도 · 빈 값은 null', () => {
  assert.deepEqual([...LED_SEAT_TYPES].sort(), ROOM_TYPES.map(t => t.id).sort());   // 공간 타입이 늘면 여기서 알린다
  assert.equal(ledSeatSnapshot(cfg('nope')), null);
  assert.equal(ledSeatLayout(null), null); assert.equal(ledSeatLayout({}), null);
});

test('⑦ 도면 · 3D — 가져온 좌석 그대로 그리고, 처음 자리는 화면에서 가장 먼 자리', () => {
  const ls = ledSeatLayout(cfg('meeting', { tableShape: 'u' })), p = P(ls);
  assert.equal(layoutOf(p), LED_LAYOUT);
  assert.deepEqual(seatLayout(p).chairs, ls.chairs);
  const spec = seatViewSpec(p);
  assert.equal(spec.chairs.length, ls.chairs.length); assert.equal(spec.tables.length, ls.tables.length);
  assert.equal(spec.seat.d, ls.far);
  assert.equal((planViewSvg(p).match(/class="dvPlanCh"/g) || []).length, ls.chairs.length);
  assert.equal((planViewSvg(p).match(/class="dvTable"/g) || []).length, ls.tables.length);
  assert.equal((miniPlanSvg(spec).match(/class="dvMiniTable"/g) || []).length, ls.tables.length);
  const front = seatPreset(p, 'front'); assert.ok(front && Math.abs(front.d - ls.near) < 1);
  assert.ok(seatMove(p, { x: spec.seat.x, d: spec.seat.d }, 'front'));
  // 원형 테이블은 원으로 그린다
  const r = ledSeatLayout(cfg('meeting', { tableShape: 'round' }));
  assert.match(planViewSvg(P(r)), /<circle class="dvTable"/);
});

test('⑧ 가져온 좌석이 없으면 일자형 회의실로 그린다. 기존 세 배치는 그대로', () => {
  assert.deepEqual(SEAT_LAYOUTS, ['meeting', 'meetingV', 'meetingU', 'class']);   // U자형 추가(DEC-262)
  assert.equal(layoutOf({ layout: 'led' }), 'meeting');
  assert.equal(layoutOf({ layout: 'led', ledSeats: { chairs: [] } }), 'meeting');
  for (const l of SEAT_LAYOUTS) assert.equal(layoutOf({ layout: l, ledSeats: { chairs: [{ x: 0, z: 1, face: 0 }] } }), l);
});

test('⑨ 앱 연결 — 선택지 · 가져오기에서 좌석과 시청 범위를 채움 · 누른 때의 값을 따로 보관', () => {
  const html = read('display.html'), app = read('display-app.js'), g3 = read('display-3d.js'), mod = read('display-led-seats.js');
  assert.match(html, /<option value="led">LED 설계와 같게/);
  assert.match(html, /<select id="dcLayout"[^>]*>\s*<option value="meeting" selected>/);     // 처음 값은 그대로 일자형
  assert.match(app, /const snap = ledSeatSnapshot\(s\);\s*ledSeats = snap \? ledSeatLayout\(snap\) : null;/);
  assert.match(app, /\$\('#dcLayout'\)\.value = 'led'; pick = null;/);
  assert.match(app, /\$\('#dcNear'\)\.value = cm\(ledSeats\.near\); \$\('#dcFar'\)\.value = cm\(ledSeats\.far\); \$\('#dcSeatSpan'\)\.value = cm\(ledSeats\.span\);/);
  assert.match(app, /localStorage\.setItem\(LED_SEATS_KEY, JSON\.stringify\(ledSeats \? snap : null\)\)/);
  assert.match(app, /LED_SEATS_KEY = 'svtdc_led_seats_v1'/);
  assert.doesNotMatch(app, /localStorage\.setItem\(LED_LAST_KEY/);                          // LED 설계의 저장값은 읽기만
  assert.match(g3, /t\.round \? new THREE\.CylinderGeometry/);
  assert.doesNotMatch(mod, /document\.|localStorage|window\./);                             // DOM 없음
  assert.match(mod, /layoutRoom\(type, opts,/);                                             // 배치는 LED 설계의 함수 그대로
});

const SEATS = ['chair', 'seat', 'stool', 'lounge'];
test('⑩ 강당 · 상황실 · 아이디에이션 — 좌석 수 · 위치 · 단 높이와 시청 범위가 LED 설계와 같다(DEC-328)', () => {
  for (const [t, W] of [['hall_s', 14000], ['hall_m', 18000], ['hall_l', 26000], ['control', 12000], ['ideation', 10000]]) {
    const want = base(t, {}, W).items.filter(i => SEATS.includes(i.type)), got = ledSeatLayout(cfg(t, {}, { spaceW: W }));
    assert.ok(want.length > 0, t); assert.equal(got.chairs.length, want.length, t);
    got.chairs.forEach((c, i) => {
      assert.ok(Math.abs(c.x + W / 2 - want[i].x) < 1e-6 && c.z === want[i].z, t);
      assert.equal(c.y || 0, want[i].y || 0, t);
      assert.equal(floorAt({ layout: 'led', ledSeats: got }, c.z, c.x), c.y || 0, `${t}: 의자 높이 = 그 자리 단 높이`);
    });
    assert.equal(got.roomD, autoDepthForType(t, W)); assert.equal(got.type, t);
    assert.equal(got.near, Math.min(...want.map(i => i.z))); assert.equal(got.far, Math.max(...want.map(i => i.z)));
  }
  const id = ledSeatLayout(cfg('ideation', {}, { spaceW: 10000 })), ct = ledSeatLayout(cfg('control', {}, { spaceW: 12000 }));
  assert.equal(id.tables.filter(t => t.round).length, 2);       // 협업 테이블은 원판
  assert.equal(ct.tables.length, 9);                             // 콘솔 8 + 뒤쪽 회의 테이블 1
});

test('⑪ 단 높이 — 측면 보기 · 3D 의 뒷줄이 올라앉고, 평평한 공간의 그림은 단이 없다(DEC-328)', () => {
  const m = ledSeatLayout(cfg('hall_m', {}, { spaceW: 18000 })), p = P(m), spec = seatViewSpec(p);
  assert.equal(spec.floor, 880); assert.equal(spec.camera.y, 1200 + 880);
  assert.equal(spec.risers.length, m.risers.length);
  assert.equal((sideViewSvg(p).match(/class="dvRiser"/g) || []).length, m.risers.length);
  assert.ok(spec.viewers.some(v => v.y === 660));
  const front = seatViewSpec({ ...p, pick: seatPreset(p, 'front') });
  assert.equal(front.camera.y, 1200);                            // 맨 앞줄은 바닥 — 올려다보는 각도 판정은 그대로
  const flat = P(ledSeatLayout(cfg('classroom')));
  assert.equal(seatViewSpec(flat).camera.y, 1200); assert.doesNotMatch(sideViewSvg(flat), /dvRiser/);
});

test('⑫ 범례 — 접이식이고 처음에는 접혀 있다. 고른 자리 · BDM 표는 밖에 있다(DEC-328)', () => {
  const html = read('display.html'), app = read('display-app.js');
  const box = html.slice(html.indexOf('id="dcLegendBox"'), html.indexOf('</details>', html.indexOf('id="dcLegendBox"')));
  assert.match(html, /<details class="dcAdv dcLegendBox" id="dcLegendBox">/);   // open 속성 없음
  assert.match(box, /<summary><span>도면 범례<\/span>/); assert.equal((box.match(/<li>/g) || []).length, 15);
  assert.doesNotMatch(box, /id="dcPick"|id="dcBdm"/);
  assert.match(app, /localStorage\.setItem\(LEGEND_KEY, \$\('#dcLegendBox'\)\.open \? '1' : '0'\)/);
});
