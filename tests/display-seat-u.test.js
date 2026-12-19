// display-seat-u.test.js — 좌석 배치 '회의실 · U자형 테이블'(DEC-262).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seatLayout, seatViewSpec, seatPreset, seatMove, planViewSvg, miniPlanSvg, tableCorners, SEAT_LAYOUTS, MEETING3D } from '../src/display-views.js';
import { layoutSeatSpan, defaultSeatSpan, MEETING_TABLE, MEETING_U, viewChecks } from '../src/display-calc.js';

const read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const B = { roomW: 8000, roomD: 7000, ceiling: 2900, screenW: 4032, screenH: 2268, bottom: 800, near: 2500, far: 6000, eye: 1200, nearLimit: 1500 };
const U = { ...B, layout: 'meetingU', seatSpan: layoutSeatSpan('meetingU', B.roomW) };

test('① 좌석 폭 자동값 — 방 가로 기준이되 U자 상판 4.5 m + 양쪽 의자(5.4 m)를 넘지 않는다', () => {
  assert.equal(MEETING_U.maxW, 4500);
  assert.equal(layoutSeatSpan('meetingU', 8000), 5400);
  assert.equal(layoutSeatSpan('meetingU', 5000), defaultSeatSpan(5000));     // 좁은 방은 벽 여유 규칙이 이긴다
  assert.equal(layoutSeatSpan('meeting', 6000), 2700);                       // 일자형은 그대로
  assert.equal(layoutSeatSpan('class', 8000), defaultSeatSpan(8000));
});

test('② 배치 — 좌우 줄은 가장 가까운 자리부터, 뒤쪽 줄은 가장 먼 자리에. 화면을 등진 자리는 없다', () => {
  const { chairs, tables } = seatLayout(U), sx = U.seatSpan / 2;
  const side = chairs.filter(c => Math.abs(c.face) > 1), rear = chairs.filter(c => c.face === 0);
  assert.equal(side.length + rear.length, chairs.length);
  assert.ok(side.length >= 4 && side.length % 2 === 0);
  assert.equal(Math.min(...chairs.map(c => c.z)), U.near);
  assert.equal(Math.max(...chairs.map(c => c.z)), U.far);
  assert.ok(rear.every(c => c.z === U.far) && rear.length >= 3);
  assert.ok(side.every(c => Math.abs(Math.abs(c.x) - sx) < 1e-6));
  // 왼쪽 자리는 오른쪽(안쪽)을, 오른쪽 자리는 왼쪽을 본다
  assert.ok(side.every(c => Math.sign(Math.sin(c.face)) === -Math.sign(c.x)));
  assert.ok(chairs.every(c => Math.cos(c.face) > -0.5));
  // 좌우 대칭
  for (const c of chairs) assert.ok(chairs.some(d => Math.abs(d.x + c.x) < 1e-6 && d.z === c.z));
  assert.equal(tables.length, 3);
});

test('③ 상판 — 뒤쪽 가로 하나와 좌우 세로 둘이 이어지고, 의자와 겹치지 않는다', () => {
  const { chairs, tables } = seatLayout(U), [rearT, left, right] = tables, g = MEETING_TABLE.seatGap, tw = MEETING3D.vTableW;
  assert.equal(rearT.l, U.seatSpan - 2 * g); assert.equal(rearT.w, tw);
  assert.equal(rearT.z, U.far - g - tw / 2);
  assert.ok(Math.abs(left.x + right.x) < 1e-6 && left.l === right.l);
  assert.ok(Math.abs(left.z + left.l / 2 - (rearT.z - tw / 2)) < 1e-6, '세로 상판이 뒤쪽 상판에 닿는다');
  for (const t of tables) {
    const xs = tableCorners(t).map(q => q[0]), zs = tableCorners(t).map(q => q[1]);
    for (const c of chairs) assert.ok(!(c.x > Math.min(...xs) + 1 && c.x < Math.max(...xs) - 1 && c.z > Math.min(...zs) + 1 && c.z < Math.max(...zs) - 1));
  }
});

test('④ 얕은 방 — 좌우에 앉을 길이가 없으면 뒤쪽 줄만 남고 좌석이 0이 되지 않는다', () => {
  const { chairs, tables } = seatLayout({ ...U, near: 2500, far: 2800 });
  assert.ok(chairs.length >= 3 && chairs.every(c => c.face === 0));
  assert.ok(tables.length >= 1);
});

test('⑤ 도면 · 3D 값 · 자리 고르기 — 처음 자리는 화면에서 가장 먼 줄, 판정은 배치와 무관', () => {
  const spec = seatViewSpec(U), lay = seatLayout(U);
  assert.equal(spec.layout, 'meetingU'); assert.equal(spec.seat.d, U.far);
  assert.equal(spec.tables.length, 3); assert.equal(spec.chairs.length, lay.chairs.length);
  assert.equal((planViewSvg(U).match(/class="dvTable"/g) || []).length, 3);
  assert.equal((planViewSvg(U).match(/class="dvPlanCh"/g) || []).length, lay.chairs.length);
  assert.equal((miniPlanSvg(spec).match(/class="dvMiniTable"/g) || []).length, 3);
  const front = seatPreset(U, 'front'); assert.ok(front && front.d === U.near);
  assert.ok(seatMove(U, { x: spec.seat.x, d: spec.seat.d }, 'front'));
  // 판정 함수는 배치를 입력으로 받지 않는다 — 가장 가까운 · 먼 자리와 좌석 폭만 본다
  assert.doesNotMatch(String(viewChecks), /layout/);
});

test('⑥ 화면 연결 — 선택지와 안내 문구. 처음 값은 그대로 일자형, 가져오기 동작도 그대로', () => {
  const html = read('display.html'), app = read('display-app.js'), th = read('theory.html');
  assert.deepEqual(SEAT_LAYOUTS, ['meeting', 'meetingV', 'meetingU', 'class']);
  assert.match(html, /<option value="meetingU">회의실 · U자형 테이블<\/option>/);
  assert.match(html, /<select id="dcLayout"[^>]*>\s*<option value="meeting" selected>/);
  assert.match(app, /layout === 'meetingU'\s*\? `좌석 폭을 비우면/);
  assert.match(app, /s\.roomType === 'meeting' \? \(s\.roomOpts\?\.tableShape === 'v' \? 'meetingV' : 'meeting'\) : 'class'/);
  assert.match(th, /회의실 U자형이면 U자 상판 폭 4\.5 m 에 양쪽 의자를 더한 5\.4 m/);
});
