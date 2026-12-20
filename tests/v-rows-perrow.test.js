// V자형 — 한 줄 인원 · 줄 모양(곡선) · 바깥 보조석 (DEC-306)
//   오너 도면 두 건(DSR 28층 대회의실 · SR3 101호)의 테이블 구조. LED 설계(room-presets)와 디스플레이 계산기(display-views) 양쪽.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeOptions, layoutRoom, defaultOptions, V_CURVE } from '../src/room-presets.js';
import { seatLayout, meetingVOpts } from '../src/display-views.js';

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
  assert.deepEqual(meetingVOpts({ vRows: 9, vPerRow: 99, vCurve: 'x', vAux: 'x' }), { rows: 3, perRow: 16, curve: false, aux: null });
});

test('⑦ 화면 연결 — 디스플레이 탭에 V자형 옵션 칸이 있고 저장 · LED 설계 가져오기와 이어진다', () => {
  const html = readFileSync(new URL('../src/display.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/display-app.js', import.meta.url), 'utf8');
  for (const id of ['dcVOpts', 'dcVRows', 'dcVPerRow', 'dcVCurve', 'dcVAux', 'dcVHint']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(app, /'dcVRows', 'dcVPerRow', 'dcVCurve', 'dcVAux'\]/);
  assert.match(app, /\$\('#dcVOpts'\)\.hidden = layout !== 'meetingV'/);
  assert.match(app, /ro\.vPerRow/);
});
