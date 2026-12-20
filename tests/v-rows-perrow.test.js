// V자형 — 한 줄 인원 · 줄 모양(곡선) · 바깥 보조석 (DEC-306)
//   오너 도면 두 건(DSR 28층 대회의실 · SR3 101호)의 테이블 구조. LED 설계(room-presets)와 디스플레이 계산기(display-views) 양쪽.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeOptions, layoutRoom, defaultOptions, V_CURVE, V_ROWS, vRowAngle } from '../src/room-presets.js';
import { seatLayout, meetingVOpts, meetingVSpan } from '../src/display-views.js';

const lay = (extra, W = 11000, D = 13000) => layoutRoom('meeting', normalizeOptions('meeting', { tableShape: 'v', ...extra }), { W, D });
const chairs = r => r.items.filter(i => i.type === 'chair');
const tables = r => r.items.filter(i => i.type === 'table');

test('① 새 옵션의 기본값은 지금까지의 V자형과 같은 결과를 낸다', () => {
  const d = defaultOptions('meeting');
  assert.equal(d.vPerRow, 0); assert.equal(d.vCurve, 'straight'); assert.equal(d.vAux, 'none');
  for (const vRows of [0, 1, 2]) {
    const a = lay({ seats: 30, vRows }), b = lay({ seats: 30, vRows, vPerRow: 0, vCurve: 'straight', vAux: 'none' });
    assert.deepEqual(a, b);
  }
});

test('② 한 줄 인원 — DSR 도면처럼 12석 × 4줄 + 상석 = 49석, 축소안 7석 × 4줄 + 1 = 29석', () => {
  const r = lay({ vRows: 1, vPerRow: 12 });
  assert.equal(chairs(r).length, 49); assert.equal(r.placed.chairs, 49); assert.deepEqual(r.notes, []);
  assert.equal(chairs(lay({ vRows: 1, vPerRow: 7 })).length, 29);
  assert.equal(chairs(lay({ vPerRow: 6 })).length, 13, '추가 열 없이 V 두 줄 × 6 + 상석');
});

test('③ 한 줄 인원이 방에 안 들어가면 들어가는 만큼 놓고 알린다', () => {
  const r = lay({ vRows: 1, vPerRow: 16 }, 11000, 8000);
  assert.ok(chairs(r).length < 1 + 16 * 4);
  assert.match(r.notes.join(' '), /한 줄에 \d+석까지/);
});

test('④ 곡선 — 줄마다 상판이 조각으로 나뉘고, 의자 수는 직선과 같다', () => {
  const s = lay({ vRows: 1, vPerRow: 10 }), c = lay({ vRows: 1, vPerRow: 10, vCurve: 'curve' });
  assert.equal(tables(s).length, 4); assert.equal(tables(c).length, 4 * V_CURVE.seg);
  assert.equal(chairs(c).length, chairs(s).length);
});

test('⑤ 바깥 보조석 — 한쪽은 가장 바깥 줄 하나, 양쪽은 둘만큼 의자가 늘어난다(상판은 그대로)', () => {
  const base = lay({ vRows: 1, vPerRow: 10 }, 14000, 13000);
  const one = lay({ vRows: 1, vPerRow: 10, vAux: 'one' }, 14000, 13000), both = lay({ vRows: 1, vPerRow: 10, vAux: 'both' }, 14000, 13000);
  assert.equal(chairs(one).length, chairs(base).length + 10);
  assert.equal(chairs(both).length, chairs(base).length + 20);
  assert.equal(tables(one).length, tables(base).length);
  for (const r of [one, both]) for (const c of chairs(r)) assert.ok(c.x > 800 - 1 && c.x < 14000 - 800 + 1, '의자는 옆벽 여유 안');
});

test('⑥ 디스플레이 계산기 — 기본값은 지금까지와 같고, 한 줄 인원 · 추가 열 · 보조석이 의자 수에 반영된다', () => {
  const p = { layout: 'meetingV', roomW: 12000, roomD: 12500, near: 2500, far: 10000, seatSpan: 9000 };
  assert.deepEqual(seatLayout(p), seatLayout({ ...p, vRows: '0', vPerRow: '', vCurve: 'straight', vAux: 'none' }));
  assert.equal(seatLayout({ ...p, vRows: 1, vPerRow: 12 }).chairs.length, 48);
  assert.equal(seatLayout({ ...p, vRows: 1, vPerRow: 12, vAux: 'one' }).chairs.length, 60);
  assert.equal(seatLayout({ ...p, vRows: 1, vPerRow: 12, vCurve: 'curve' }).tables.length, 4 * 4);
  // 가장 바깥 줄의 맨 앞 의자가 좌석 폭(9 m → ±4.5 m)에 온다
  const front = seatLayout({ ...p, vRows: 1, vPerRow: 12 }).chairs.filter(c => Math.abs(c.z - p.near) < 1);
  assert.ok(Math.abs(Math.max(...front.map(c => Math.abs(c.x))) - 4500) < 5);
  assert.deepEqual(meetingVOpts({ vRows: 9, vPerRow: 99, vCurve: 'x', vAux: 'x' }), { rows: 3, perRow: 16, curve: false, aux: null, angle: 5, aisle: 0 });
});

test('⑦ 화면 연결 — 디스플레이 탭에 V자형 옵션 칸이 있고 저장 · LED 설계 가져오기와 이어진다', () => {
  const html = readFileSync(new URL('../src/display.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/display-app.js', import.meta.url), 'utf8');
  for (const id of ['dcVOpts', 'dcVRows', 'dcVPerRow', 'dcVCurve', 'dcVAux', 'dcVHint']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(app, /'dcVRows', 'dcVPerRow', 'dcVCurve', 'dcVAux', 'dcVAngle', 'dcVAisle'(, 'dcVType')?\]/);   // DEC-319: 배치 타입 칸이 뒤에 붙었다
  assert.match(app, /\$\('#dcVOpts'\)\.hidden = layout !== 'meetingV'/);
  assert.match(app, /ro\.vPerRow/);
});

// ── 줄 각도 · 가운데 통로 폭 (DEC-309) ─────────────────────────────────────────────
test('⑧ 줄 각도 — 기본 5°, 0° · 10° 선택. 각도가 작을수록 줄이 덜 벌어진다', () => {
  const d = defaultOptions('meeting');
  assert.equal(d.vAngle, '5'); assert.equal(d.vAisle, 0); assert.equal(V_ROWS.halfAngle, 5);
  assert.equal(vRowAngle({}), 5); assert.equal(vRowAngle({ vAngle: '0' }), 0); assert.equal(vRowAngle({ vAngle: '7' }), 5);
  const rot = r => tables(r).map(t => t.rotY).filter(v => v > 90).sort((a, b) => a - b)[0];
  assert.equal(rot(lay({ vRows: 1, vPerRow: 12 })), 95);
  assert.equal(rot(lay({ vRows: 1, vPerRow: 12, vAngle: '10' })), 100);
  const width = r => { const xs = chairs(r).map(c => c.x); return Math.max(...xs) - Math.min(...xs); };
  const w0 = width(lay({ vRows: 1, vPerRow: 12, vAngle: '0' })), w5 = width(lay({ vRows: 1, vPerRow: 12 })), w10 = width(lay({ vRows: 1, vPerRow: 12, vAngle: '10' }));
  assert.ok(w0 < w5 && w5 < w10, `${w0} < ${w5} < ${w10}`);
  // 0° 평행이면 줄마다 의자의 가로 위치가 모두 같다(직선)
  const right = chairs(lay({ vRows: 1, vPerRow: 12, vAngle: '0' })).filter(c => c.x > 5500);
  const xs = [...new Set(right.map(c => Math.round(c.x)))];
  assert.equal(xs.length, 2, `오른쪽 두 줄의 x = ${xs}`);
});

test('⑨ 가운데 통로 — 평택형(평행 · 통로 2 m · 한 줄 12석 · 4줄) = 48석, 상석 없음', () => {
  const r = lay({ vRows: 1, vPerRow: 12, vAngle: '0', vAisle: 2000 });
  assert.equal(r.placed.chairs, 48); assert.equal(chairs(r).length, 48);
  // 안쪽 두 상판 사이가 통로 폭만큼 떨어진다
  const inner = tables(r).map(t => t.x).sort((a, b) => Math.abs(a - 5500) - Math.abs(b - 5500)).slice(0, 2).sort((a, b) => a - b);
  assert.ok(Math.abs((inner[1] - inner[0]) - (2000 + V_ROWS.rowTw)) < 1, `안쪽 상판 중심 간격 ${inner[1] - inner[0]}`);
  // 꼭짓점 상석이 없다 — 가운데(x = 5.5 m) 의자 없음
  assert.ok(!chairs(r).some(c => Math.abs(c.x - 5500) < 1));
  assert.equal(lay({ vRows: 1, vPerRow: 12 }).placed.chairs, 49);
});

test('⑩ 디스플레이 계산기 — 자동 좌석 폭은 줄 각도 · 통로로 정해지고, 그 각도로 그린다', () => {
  const p = { layout: 'meetingV', roomW: 12000, roomD: 12500, near: 2500, far: 11000 };
  // 2.5~11 m, 추가 열 1줄, 5°: 2 × (1.1 + 8.5 × tan5° + 1.8 / cos5°) ≈ 7.3 m
  const s5 = meetingVSpan({ ...p, vRows: 1 });
  assert.ok(Math.abs(s5 - 2 * (1100 + 8500 * Math.tan(5 * Math.PI / 180) + 1800 / Math.cos(5 * Math.PI / 180))) < 1, `${s5}`);
  assert.ok(meetingVSpan({ ...p, vRows: 1, vAngle: '0' }) < s5 && s5 < meetingVSpan({ ...p, vRows: 1, vAngle: '10' }));
  assert.ok(meetingVSpan({ ...p, vRows: 3, vAngle: '10' }) <= p.roomW - 1000);     // 방 폭을 넘지 않는다
  // 자동이면 가장 바깥 줄의 맨 앞 의자가 자동 좌석 폭의 절반에 온다
  const lay5 = seatLayout({ ...p, vRows: 1, vPerRow: 12, seatSpan: s5, vSpanAuto: true });
  const front = lay5.chairs.filter(c => Math.abs(c.z - p.near) < 1);
  assert.ok(Math.abs(Math.max(...front.map(c => Math.abs(c.x))) - s5 / 2) < 5);
  // 평행 + 통로 2 m: 안쪽 줄 의자는 통로 절반 + 상판 + 의자 간격, 앞뒤 같은 가로 위치
  const sp = meetingVSpan({ ...p, vRows: 1, vAngle: '0', vAisle: 2000 });
  const par = seatLayout({ ...p, vRows: 1, vPerRow: 12, vAngle: '0', vAisle: 2000, seatSpan: sp, vSpanAuto: true });
  assert.equal(par.chairs.length, 48);
  const rightXs = [...new Set(par.chairs.filter(c => c.x > 0).map(c => Math.round(c.x)))];
  assert.equal(rightXs.length, 2, `${rightXs}`);
});

test('⑪ 화면 연결 — 두 칸이 LED 설계 옵션 · 디스플레이 탭 · 가져오기와 이어진다', () => {
  const html = readFileSync(new URL('../src/display.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/display-app.js', import.meta.url), 'utf8');
  for (const id of ['dcVAngle', 'dcVAisle']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(app, /ro\.vAngle/); assert.match(app, /ro\.vAisle/);
  assert.match(app, /meetingVSpan\(/); assert.match(app, /vSpanAuto/);
});
