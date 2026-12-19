// display-seat-layout.test.js — 디스플레이 계산기의 좌석 배치(DEC-248).
// 회의실 일자형(기본) · 회의실 V자형 · 교육장. 배치는 그림과 자리 옮기기용이고, 판정은 여전히 near · far · seatSpan 세 값으로 한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seatLayout, seatViewSpec, seatPreset, seatMove, seatGrid, SEAT_LAYOUTS, tableCorners, planViewSvg, miniPlanSvg } from '../src/display-views.js';
import { layoutSeatSpan, defaultSeatSpan, MEETING_TABLE, viewChecks } from '../src/display-calc.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const g3 = src('display-3d.js'), app = src('display-app.js'), html = src('display.html');
const B = { roomW: 6000, roomD: 8000, ceiling: 2700, eye: 1200, near: 2500, far: 6500, screenW: 4032, screenH: 2268, bottom: 800, nearLimit: 1500 };
const M = { ...B, layout: 'meeting', seatSpan: layoutSeatSpan('meeting', B.roomW) };
const V = { ...B, layout: 'meetingV', seatSpan: layoutSeatSpan('meetingV', B.roomW) };
const C = { ...B, layout: 'class', seatSpan: layoutSeatSpan('class', B.roomW) };

test('① 좌석 폭 자동값 — 일자형만 테이블 기준(최대 2.7 m), V자형 · 교육장은 방 가로 기준 그대로', () => {
  assert.deepEqual(SEAT_LAYOUTS, ['meeting', 'meetingV', 'meetingU', 'class']);   // U자형 추가(DEC-262)
  assert.equal(layoutSeatSpan('meeting', 6000), MEETING_TABLE.w + 2 * MEETING_TABLE.seatGap);
  assert.equal(layoutSeatSpan('meeting', 6000), 2700);
  assert.equal(layoutSeatSpan('meeting', 3000), defaultSeatSpan(3000), '좁은 방은 벽 여유 규칙이 이긴다');
  assert.equal(layoutSeatSpan('meetingV', 6000), defaultSeatSpan(6000));
  assert.equal(layoutSeatSpan('class', 6000), defaultSeatSpan(6000));
});

test('② 일자형 — 테이블 하나, 양옆에 마주 앉고 먼 끝에 한 자리. 모든 의자가 near ~ far 안이다', () => {
  const { chairs, tables } = seatLayout(M);
  assert.equal(tables.length, 1);
  const side = chairs.filter(c => c.x !== 0), end = chairs.filter(c => c.x === 0);
  assert.equal(end.length, 1); assert.equal(end[0].z, M.far); assert.equal(end[0].face, 0, '끝자리는 화면을 정면으로 본다');
  assert.ok(side.length >= 4 && side.length % 2 === 0);
  for (const c of side) { assert.equal(Math.abs(c.x), M.seatSpan / 2); assert.ok(Math.abs(Math.abs(c.face) - Math.PI / 2) < 1e-9, '옆자리는 테이블을 본다'); assert.equal(Math.sign(c.face), -Math.sign(c.x), '안쪽을 향한다'); }
  for (const c of chairs) assert.ok(c.z >= M.near - 1 && c.z <= M.far + 1);
  assert.equal(Math.min(...chairs.map(c => c.z)), M.near, '가장 가까운 의자 = 가장 가까운 자리');
  assert.equal(tables[0].w, MEETING_TABLE.w);
  for (const [x, z] of tableCorners(tables[0])) { assert.ok(Math.abs(x) <= MEETING_TABLE.w / 2 + 1e-6); assert.ok(z > 0 && z < M.far); }
});

test('③ V자형 — 테이블 둘이 화면 쪽으로 벌어지고, 의자는 바깥에 앉아 안쪽을 본다', () => {
  const { chairs, tables } = seatLayout(V);
  assert.equal(tables.length, 2);
  const zs = [...new Set(chairs.map(c => Math.round(c.z)))].sort((a, b) => a - b);
  const wAt = z => Math.max(...chairs.filter(c => Math.round(c.z) === z).map(c => Math.abs(c.x)));
  assert.ok(wAt(zs[0]) > wAt(zs[zs.length - 1]), '화면 쪽이 더 넓다');
  assert.equal(Math.round(wAt(zs[0])), V.seatSpan / 2, '맨 앞 폭 = 좌석 폭');
  assert.ok(Math.abs(zs[0] - V.near) <= 1 && Math.abs(zs[zs.length - 1] - V.far) <= 1, 'near ~ far 를 채운다');
  for (const c of chairs) { assert.equal(Math.sign(c.face), -Math.sign(c.x)); assert.ok(Math.abs(c.x) <= V.roomW / 2); }
  assert.equal(chairs.filter(c => c.x < 0).length, chairs.filter(c => c.x > 0).length, '좌우 대칭');
});

test('④ 교육장은 지금까지의 줄 배치 그대로다 — layout 을 주지 않아도 같다', () => {
  const { xs, zs } = seatGrid(C), lay = seatLayout(C);
  assert.equal(lay.tables.length, 0);
  assert.equal(lay.chairs.length, xs.length * zs.length);
  assert.ok(lay.chairs.every(c => c.face === 0));
  const { layout, ...noLayout } = C;
  assert.deepEqual(seatViewSpec(noLayout).chairs, seatViewSpec(C).chairs);
  assert.deepEqual(seatViewSpec(noLayout).seat, seatViewSpec(C).seat);
  assert.equal(seatViewSpec(C).tables.length, 0);
});

test('⑤ 처음 자리와 자리 고르기 — 회의실은 가장 먼 자리에서 시작하고, 버튼은 실제 의자로만 옮긴다', () => {
  for (const p of [M, V]) {
    const sp = seatViewSpec(p), { chairs } = seatLayout(p), on = s => chairs.some(c => Math.abs(c.x - s.x) < 1 && Math.abs(c.z - s.d) < 1);
    assert.ok(Math.abs(sp.seat.d - p.far) <= 1 && !sp.seat.picked, '처음 = 가장 먼 자리');
    assert.equal(sp.layout, p.layout);
    assert.equal(sp.chairs.filter(c => c.own).length, 1, '내 의자는 하나');
    assert.equal(sp.viewers.length, chairs.length - 1, '내 자리에는 관객이 없다');
    assert.ok(sp.viewers.every(v => typeof v.face === 'number'));
    for (const k of ['front', 'back', 'worst']) { const s = seatPreset(p, k); assert.ok(s && on(s), `${p.layout}/${k}`); }
    assert.ok(Math.abs(seatPreset(p, 'front').d - p.near) <= 1);
    let s = seatPreset(p, 'back'), n = 0;
    for (let m; (m = seatMove(p, s, 'front')) && n < 30; n++) { assert.ok(on(m)); assert.ok(m.d < s.d); s = m; }
    assert.ok(n >= 1 && Math.abs(s.d - p.near) <= 1, '앞으로 옮기면 맨 앞까지 간다');
  }
});

test('⑥ 판정은 배치 모양과 무관하다 — 같은 near · far · seatSpan 이면 결과가 같다', () => {
  const scr = { w: B.screenW, h: B.screenH };
  const run = seatSpan => JSON.stringify(viewChecks({ screenW: scr.w, screenH: scr.h, bottom: B.bottom, ceiling: B.ceiling, near: B.near, far: B.far, eye: B.eye, seatSpan, roomW: B.roomW, nearLimit: 0 }));
  assert.equal(run(2700), run(2700));
  assert.doesNotMatch(src('display-calc.js').split('export function viewChecks')[1].split('\nexport ')[0], /layout/, 'viewChecks 는 배치를 보지 않는다');
});

test('⑦ 그림 연결 — 상단 보기 · 작은 평면도 · 3D 가 테이블을 그리고, 3D 는 앉은 방향대로 돌린다', () => {
  assert.match(planViewSvg(M), /class="dvTable"/); assert.match(planViewSvg(M), /class="dvPlanCh"/);
  assert.doesNotMatch(planViewSvg(C), /dvTable|dvPlanCh/, '교육장 상단 보기는 그대로');
  assert.match(miniPlanSvg(seatViewSpec(M)), /dvMiniTable/);
  assert.doesNotMatch(miniPlanSvg(seatViewSpec(C)), /dvMiniTable/);
  assert.match(g3, /makeRotationY\(-\(p\.face \|\| 0\)\)/);
  assert.match(g3, /for \(const t of spec\.tables \|\| \[\]\)/);
  assert.match(g3, /o\.rotation\.set\(0, -f, 0\)/);
});

test('⑧ 앱 연결 — 선택 칸의 기본은 회의실 일자형이고, 저장 · 가져오기 · 자동 좌석 폭이 배치를 따른다', () => {
  assert.match(html, /<select id="dcLayout"[^>]*>\s*<option value="meeting" selected>/);
  assert.match(html, /<option value="meetingV">/); assert.match(html, /<option value="class">/);
  assert.match(app, /'dcSeatSpan', 'dcLayout'/);
  assert.match(app, /layoutSeatSpan\(layout, roomW\)/);
  assert.match(app, /s\.roomType === 'meeting' \? \(s\.roomOpts\?\.tableShape === 'v' \? 'meetingV' : 'meeting'\) : 'class'/);
  assert.match(app, /\$\('#dcLayout'\)\.addEventListener\('change', \(\) => \{ pick = null; \}\)/);
});
