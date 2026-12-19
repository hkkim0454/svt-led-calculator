// LED 설계 3D 배치의 좌석 범위 → 기술 자료 그림의 맨 앞줄 · 맨 뒷줄(DEC-256).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { viewerRangeMm, farthestViewerMm } from '../src/led-recommend.js';
import { layoutRoom, defaultOptions } from '../src/room-presets.js';
import { basisFrom } from '../src/theory-figures.js';

const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const LED = { kind: 'led', name: 'MP012F', cols: 10, rows: 3, w: 8064, h: 1361, pitch: 1.26 };
const DISPLAY = { screen: { w: 3226, h: 1814, pixelKind: 'led', pixelMm: 1.26, title: 'x' }, near: 1800, far: 4500, eye: 1100 };

test('① viewerRangeMm — 시청 자리(의자 · 좌석 · 스툴 · 라운지)의 가장 가까운 · 가장 먼 깊이, 없으면 null', () => {
  assert.equal(viewerRangeMm(null), null);
  assert.equal(viewerRangeMm({ items: [{ type: 'table', z: 3000 }] }), null);
  const v = viewerRangeMm({ items: [{ type: 'chair', z: 4200 }, { type: 'seat', z: 2100 }, { type: 'table', z: 9000 }, { type: 'stool', z: 3000 }] });
  assert.deepEqual(v, { near: 2100, far: 4200, count: 3 });
});

test('② 실제 배치(용도 아홉 가지 중 회의실 · 강의실 · 강당) — 맨 뒷줄은 기존 가장 먼 시청자 계산과 같다', () => {
  for (const t of ['meeting', 'classroom', 'hall_s', 'hall_m', 'control']) {
    const lay = layoutRoom(t, defaultOptions(t), { W: 9000, D: 12000, ledBottom: 900 });
    const v = viewerRangeMm(lay);
    assert.ok(v && v.count > 0, t);
    assert.equal(v.far, farthestViewerMm(lay), t);
    assert.ok(v.near > 0 && v.near <= v.far && v.far < 12000, t);
  }
});

test('③ 기술 자료 — LED 설계 출처면 3D 배치 좌석이 먼저, 디스플레이 계산기 출처는 그 탭 좌석, 눈높이는 계속 디스플레이 계산기', () => {
  const led = basisFrom({ display: DISPLAY, ledScreen: { ...LED, seats: { near: 2400, far: 7600 } }, source: 'led' });
  assert.deepEqual(led.seats, { near: 2400, far: 7600 }); assert.equal(led.seatsFrom, 'led'); assert.equal(led.eye, 1100);
  const disp = basisFrom({ display: DISPLAY, ledScreen: { ...LED, seats: { near: 2400, far: 7600 } }, source: 'display' });
  assert.deepEqual(disp.seats, { near: 1800, far: 4500 }); assert.equal(disp.seatsFrom, 'display');
  // LED 설계에 좌석이 없거나 잘못되면 예전처럼 디스플레이 계산기 좌석
  for (const seats of [undefined, null, { near: 0, far: 3000 }, { near: 5000, far: 3000 }]) {
    const b = basisFrom({ display: DISPLAY, ledScreen: { ...LED, seats }, source: 'led' });
    assert.deepEqual(b.seats, { near: 1800, far: 4500 }); assert.equal(b.seatsFrom, 'display');
  }
  const none = basisFrom({ ledScreen: LED, source: 'led' });
  assert.equal(none.seats, null); assert.equal(none.seatsFrom, null);
});

test('④ LED 설계는 화면 요약에 좌석 범위를 적는다 — 3D 에서 지운 의자는 빼고, 3D 배치가 바뀌면 다시 적는다', () => {
  assert.match(app, /seats: ledSeatRange\(\)/);
  assert.match(app, /removeSeats\(lay\.items, reconcileSeatEdit\(seatEdit, lay\.items\)\.removed\)/);
  assert.match(app, /seatEdit = reconcileSeatEdit\(seatEdit, lay\.items\);\n  saveLastScreen\(\);/);
});
