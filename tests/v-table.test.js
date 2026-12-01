// 회의실 V자형 테이블(오너 요청 2026-10-20, DEC-181).
//   I형 테이블 두 개가 LED 쪽으로 벌어지고, 꼭짓점 뒤 상석 1석이 화면을 본다. 나머지는 바깥쪽에만 앉는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutRoom, defaultOptions, roomType, V_TABLE } from '../src/room-presets.js';

const lay = (W, D, o, design = 'corporateMeeting') =>
  layoutRoom('meeting', { ...defaultOptions('meeting'), ...o }, { W, D, ledBottom: 1000, design });
const of = (r, t) => r.items.filter(i => i.type === t);

test('① 테이블 모양에 V자형이 있다', () => {
  const opt = roomType('meeting').options.find(o => o.key === 'tableShape');
  assert.ok(opt.choices.some(c => c.value === 'v' && c.label === 'V자형'));
});

test('② 12석 — 상석 1 + 좌우 바깥쪽 11, 두 I형 테이블이 LED 쪽으로 벌어진다', () => {
  const W = 9000, D = 9000;
  const r = lay(W, D, { tableShape: 'v', seats: 12 });
  const tables = of(r, 'table');
  assert.equal(tables.length, 2);
  assert.deepEqual(tables.map(t => t.rotY).sort(), [90 - V_TABLE.halfAngle, 90 + V_TABLE.halfAngle].sort());
  for (const t of tables) { assert.equal(t.shape, 'rect'); assert.equal(t.d, V_TABLE.tw); }
  // 오른쪽 테이블은 오른쪽, 왼쪽 테이블은 왼쪽에 — 화면 쪽(앞)으로 갈수록 벌어진다.
  const [lt, rt] = [...tables].sort((a, b) => a.x - b.x);
  assert.ok(lt.x < W / 2 && rt.x > W / 2);
  const chairs = of(r, 'chair');
  assert.equal(chairs.length, 12);
  assert.equal(r.placed.chairs, 12);
  // 상석: 가운데 축, 가장 뒤, 화면(-Z)을 본다.
  const head = chairs.filter(c => c.rotY === 0);
  assert.equal(head.length, 1);
  assert.equal(head[0].x, W / 2);
  assert.ok(chairs.every(c => c.z <= head[0].z), '상석이 가장 뒤가 아니다');
  // 나머지는 바깥쪽 — 오른쪽 의자는 왼쪽 아래(테이블)를, 왼쪽 의자는 오른쪽 아래를 본다.
  const right = chairs.filter(c => c.x > W / 2), left = chairs.filter(c => c.x < W / 2);
  assert.equal(right.length + left.length, 11);
  assert.ok(Math.abs(right.length - left.length) <= 1);
  assert.ok(right.every(c => c.rotY === 270 + V_TABLE.halfAngle), `오른쪽 의자 방향 ${right.map(c => c.rotY)}`);
  assert.ok(left.every(c => c.rotY === 90 - V_TABLE.halfAngle), `왼쪽 의자 방향 ${left.map(c => c.rotY)}`);
  // 화면을 등진 자리는 없다.
  assert.equal(chairs.filter(c => c.rotY === 180).length, 0);
});

test('③ V 안쪽은 비어 있다 — 의자는 모두 자기 테이블보다 바깥에 있다', () => {
  const W = 9000, D = 9000;
  const r = lay(W, D, { tableShape: 'v', seats: 14 });
  const [lt, rt] = of(r, 'table').sort((a, b) => a.x - b.x);
  const th = V_TABLE.halfAngle * Math.PI / 180;
  for (const c of of(r, 'chair').filter(c => c.rotY !== 0)) {
    const s = c.x > W / 2 ? 1 : -1, t = s > 0 ? rt : lt;
    const out = [s * Math.cos(th), Math.sin(th)];          // 그 테이블의 바깥쪽 방향
    const side = (c.x - t.x) * out[0] + (c.z - t.z) * out[1];
    assert.ok(side > V_TABLE.tw / 2, `의자(${c.x},${c.z})가 V 안쪽에 있다`);
  }
});

test('④ 모든 가구가 방 안 — 작은 방은 정원까지만 앉히고 알린다', () => {
  for (const [W, D] of [[6000, 5000], [8000, 7000], [12000, 10000]]) {
    const r = lay(W, D, { tableShape: 'v', seats: 60 });
    for (const it of r.items) {
      if (it.type === 'rug') continue;
      assert.ok(it.x > 0 && it.x < W && it.z > 0 && it.z < D, `${W}x${D}: ${it.type}(${it.x},${it.z}) 방 밖`);
    }
    assert.equal(of(r, 'chair').length, r.capacity);
    assert.ok(r.notes.some(t => t.includes('V자형')), `${W}x${D}: 정원 안내가 없다`);
  }
});

test('⑤ 세 회의실 디자인에서 같은 배치, 테이블 방향 옵션은 영향이 없다', () => {
  const base = lay(8000, 7000, { tableShape: 'v', seats: 10 });
  for (const d of ['corporateMeeting', 'executiveBoardroom', 'largeConference']) {
    const a = lay(8000, 7000, { tableShape: 'v', seats: 10 }, d);
    const b = lay(8000, 7000, { tableShape: 'v', seats: 10, tableDir: 'along' }, d);
    assert.deepEqual(of(a, 'table'), of(base, 'table'), d);
    assert.deepEqual(of(b, 'chair'), of(a, 'chair'), d);
  }
});

// ── V자 추가 열(오너 도면 2026-12-01) ─────────────────────────────────────────
//   V 두 줄 바깥에 같은 각도(도면처럼 10°)의 좁은 책상 줄이 양쪽 대칭으로 이어진다. 의자는 줄마다 바깥쪽에 앉는다.
import { V_ROWS, optionsForDesign, normalizeOptions } from '../src/room-presets.js';
import { readFileSync } from 'node:fs';

const TH = V_ROWS.halfAngle * Math.PI / 180;
/** 의자 c 가 테이블 t 의 중심선에서 바깥쪽(+)으로 얼마나 떨어졌는지(mm). */
const offFrom = (c, t, s) => (c.x - t.x) * s * Math.cos(TH) + (c.z - t.z) * Math.sin(TH);

test('⑥ 추가 열 0 은 지금까지의 V자형과 똑같다(옵션이 없던 저장값도 같다)', () => {
  for (const [W, D, seats] of [[9000, 9000, 12], [8000, 7000, 10], [12000, 10000, 60]]) {
    const withZero = lay(W, D, { tableShape: 'v', seats, vRows: 0 });
    const raw = layoutRoom('meeting', { tableShape: 'v', seats, rug: true, plant: true, credenza: true },
      { W, D, ledBottom: 1000, design: 'corporateMeeting' });
    const { vRows, ...noKey } = { ...defaultOptions('meeting'), tableShape: 'v', seats };
    const legacy = layoutRoom('meeting', noKey, { W, D, ledBottom: 1000, design: 'corporateMeeting' });
    assert.deepEqual(withZero.items, legacy.items, `${W}x${D}`);
    assert.ok(of(withZero, 'table').every(t => t.d === V_TABLE.tw));
    assert.ok(raw.items.length > 0);
  }
  assert.equal(defaultOptions('meeting').vRows, 0);
});

test('⑦ 한쪽 2줄 — 테이블 6개가 같은 각도 · 같은 앞뒤 범위로 평행하고, 의자는 줄마다 바깥쪽', () => {
  const W = 20000, D = 14000;
  const r = lay(W, D, { tableShape: 'v', seats: 49, vRows: 2 });
  const tables = of(r, 'table');
  assert.equal(tables.length, 6);
  for (const t of tables) { assert.equal(t.d, V_ROWS.rowTw); assert.equal(t.shape, 'rect'); }
  const right = tables.filter(t => t.x > W / 2).sort((a, b) => a.x - b.x);
  const left = tables.filter(t => t.x < W / 2).sort((a, b) => b.x - a.x);
  assert.equal(right.length, 3); assert.equal(left.length, 3);
  assert.ok(right.every(t => t.rotY === 90 + V_ROWS.halfAngle));
  assert.ok(left.every(t => t.rotY === 90 - V_ROWS.halfAngle));
  // 좌우 대칭이고, 줄은 옆으로만 옮긴 사본이라 앞뒤(z)가 모두 같다.
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs((right[i].x - W / 2) - (W / 2 - left[i].x)) < 1e-6, `줄 ${i} 대칭`);
    assert.ok(Math.abs(right[i].z - right[0].z) < 1e-6 && Math.abs(left[i].z - right[0].z) < 1e-6, `줄 ${i} 앞뒤`);
    assert.equal(right[i].w, right[0].w);
  }
  // 줄과 줄 사이 직각 거리 = rowGap.
  assert.ok(Math.abs((right[1].x - right[0].x) * Math.cos(TH) - V_ROWS.rowGap) < 1e-6);
  const chairs = of(r, 'chair');
  assert.equal(chairs.length, 49);
  assert.equal(r.placed.chairs, 49);
  const head = chairs.filter(c => c.rotY === 0);
  assert.equal(head.length, 1);
  assert.equal(head[0].x, W / 2);
  assert.ok(chairs.every(c => c.z <= head[0].z), '상석이 가장 뒤가 아니다');
  assert.equal(chairs.filter(c => c.rotY === 180).length, 0, '화면을 등진 자리');
  // 의자마다 가장 가까운 바깥쪽 줄을 찾는다 — 그 줄 바깥 모서리 + chairOff 에 있고, 다음 줄 책상과 겹치지 않는다.
  const perRow = new Map();
  for (const c of chairs.filter(c => c.rotY !== 0)) {
    const s = c.x > W / 2 ? 1 : -1, rows = s > 0 ? right : left;
    const own = rows.find(t => Math.abs(offFrom(c, t, s) - (V_ROWS.rowTw / 2 + V_ROWS.chairOff)) < 1e-6);
    assert.ok(own, `의자(${c.x.toFixed(0)},${c.z.toFixed(0)})가 어느 줄의 바깥쪽에도 없다`);
    assert.equal(c.rotY, s > 0 ? 270 + V_ROWS.halfAngle : 90 - V_ROWS.halfAngle);
    const next = rows[rows.indexOf(own) + 1];
    if (next) assert.ok(-offFrom(c, next, s) >= V_ROWS.rowTw / 2 + 300, '의자가 다음 줄 책상에 너무 붙었다');
    perRow.set(own, (perRow.get(own) || 0) + 1);
  }
  // 좌석 수는 전체 인원 — 상석을 뺀 48석을 6줄에 고르게(8석씩, 책상 한 줄 최대 6m).
  assert.equal(perRow.size, 6);
  assert.ok([...perRow.values()].every(v => v === 8), `줄별 좌석 ${[...perRow.values()]}`);
});

test('⑧ 고르게 나누고 남는 자리는 안쪽 줄부터 — 줄마다 차이는 1석 이하', () => {
  const W = 20000, D = 14000;
  const r = lay(W, D, { tableShape: 'v', seats: 30, vRows: 3 });
  assert.equal(of(r, 'table').length, 8);
  assert.equal(of(r, 'chair').length, 30);
  const tables = of(r, 'table');
  const counts = tables.map(t => {
    const s = t.x > W / 2 ? 1 : -1;
    return of(r, 'chair').filter(c => c.rotY !== 0 && (c.x > W / 2) === (s > 0)
      && Math.abs(offFrom(c, t, s) - (V_ROWS.rowTw / 2 + V_ROWS.chairOff)) < 1e-6).length;
  });
  assert.equal(counts.reduce((a, b) => a + b, 0), 29);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `줄별 ${counts}`);
  // 안쪽(V) 두 줄이 가장 많다.
  const inner = tables.map((t, i) => [Math.abs(t.x - W / 2), counts[i]]).sort((a, b) => a[0] - b[0]);
  assert.equal(inner[0][1], Math.max(...counts));
  assert.equal(inner[1][1], Math.max(...counts));
});

test('⑨ 방 폭이 모자라면 들어가는 줄까지만 놓고 알린다 — 모든 가구는 방 안', () => {
  for (const [W, D, rows, seats] of [[10000, 9000, 6, 120], [14000, 10000, 6, 120], [22000, 12000, 5, 97]]) {
    const r = lay(W, D, { tableShape: 'v', seats, vRows: rows });
    for (const it of r.items) {
      if (it.type === 'rug') continue;
      assert.ok(it.x > 0 && it.x < W && it.z > 0 && it.z < D, `${W}x${D}: ${it.type}(${it.x},${it.z}) 방 밖`);
    }
    const perSide = of(r, 'table').length / 2 - 1;
    assert.ok(perSide <= rows);
    if (perSide < rows) assert.ok(r.notes.some(t => t.includes(`한쪽 ${perSide}줄까지`)), `${W}x${D}: 줄 수 안내가 없다`);
    assert.equal(of(r, 'chair').length, Math.min(seats, r.capacity));
  }
  // 도면 규모(미디어월 8,000 · 12줄 × 8석 + 상석 = 97석)는 폭 26m 방이면 다 앉는다.
  const big = lay(26000, 13000, { tableShape: 'v', seats: 97, vRows: 5 });
  assert.equal(of(big, 'table').length, 12);
  assert.equal(of(big, 'chair').length, 97);
});

test('⑩ 추가 열 칸은 V자형일 때만 보이고, 값은 0~6 으로 다듬는다', () => {
  for (const d of ['corporateMeeting', 'executiveBoardroom', 'largeConference']) {
    assert.ok(optionsForDesign('meeting', d, { tableShape: 'v' }).some(o => o.key === 'vRows'), d);
    for (const shape of ['boat', 'rect', 'round', 'u', 'none']) {
      assert.ok(!optionsForDesign('meeting', d, { tableShape: shape }).some(o => o.key === 'vRows'), `${d} ${shape}`);
    }
  }
  assert.equal(normalizeOptions('meeting', { vRows: 99 }).vRows, 6);
  assert.equal(normalizeOptions('meeting', { vRows: -3 }).vRows, 0);
  // 다른 테이블 모양은 vRows 값과 관계없이 그대로다.
  for (const shape of ['boat', 'rect', 'round', 'u']) {
    assert.deepEqual(lay(9000, 9000, { tableShape: shape, vRows: 4 }).items, lay(9000, 9000, { tableShape: shape }).items, shape);
  }
  // 화면은 현재 옵션 값을 넘겨 V자형이 아닐 때 칸을 숨긴다.
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.match(app, /optionsForDesign\(roomTypeId, designId, roomOpts\)\.map\(/);
});
