// display-width-basis.test.js — 가장 가까운 자리 = 화면 세로 × 1.54(DEC-299). 이전의 가로 60° 판정(DEC-292)을 대신한다.
//   16:9 와 가로로 긴 화면은 판정 결과가 이전과 같고, 16:9 보다 좁은 화면(4:3 · 세로형)은 더 엄격해진다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { viewChecks, widthBasisMm, WIDTH_BASIS_ASPECT, VIEW_RULES } from '../src/display-calc.js';

const run = (w, h, near, far) => viewChecks({ screenW: w, screenH: h, bottom: 800, ceiling: 3000, near, far, eye: 1200,
  seatSpan: 4000, pixelKind: 'led', pixelMm: 1.5 });
const nearC = r => r.checks.find(c => c.id === 'near');
const oldWidth = (w, h, near) => 2 * Math.atan(widthBasisMm(w, h) / 2 / near) * 180 / Math.PI <= 60;    // DEC-292 규칙(비교용)

test('① 1.54 는 16:9 화면 가로 60° 에 해당하는 값이다', () => {
  assert.equal(VIEW_RULES.nearH, 1.54);
  const exact = (16 / 9) / 2 / Math.tan(30 * Math.PI / 180);
  assert.equal(exact.toFixed(4), '1.5396');
  assert.equal(exact.toFixed(2), VIEW_RULES.nearHLabel);
  assert.equal(WIDTH_BASIS_ASPECT, 16 / 9);
  assert.equal(widthBasisMm(8640, 1620), 2880);            // 참고 각도(16:9 영역)를 적을 때만 쓴다
});

test('② 16:9 화면 — 판정 결과가 이전(가로 60°)과 같다', () => {
  for (const near of [3000, 3320, 3330, 3340, 3660, 5000]) assert.equal(nearC(run(3840, 2160, near, 12960)).pass, oldWidth(3840, 2160, near), near);
  const r = run(3840, 2160, 3660, 12960);
  assert.equal(nearC(r).detail, '3.66m ≥ 화면 세로 2.16m × 1.54 (3.33m) · 맨 앞자리 화면 가로 55°');
});

test('③ 가로로 긴 화면 — 세로로 재므로 이전과 같고, 화면 전체 · 16:9 영역 각도는 참고로 적는다', () => {
  for (const near of [2400, 2490, 2500, 4230]) assert.equal(nearC(run(8640, 1620, near, 9720)).pass, oldWidth(8640, 1620, near), near);
  const r = run(8640, 1620, 4230, 9720);
  assert.equal(nearC(r).detail, '4.23m ≥ 화면 세로 1.62m × 1.54 (2.49m) · 맨 앞자리 화면 가로 91° (16:9 영역 38°)');
});

test('④ 16:9 보다 좁은 화면(세로형 · 4:3)은 더 엄격하다 — 세로로 잰다', () => {
  // 65인치 세로형 사이니지: 가로 0.81 m · 세로 1.44 m → 2.22 m 이상
  const w = 809.4, h = 1438.9;
  assert.equal(oldWidth(w, h, 1800), true);
  assert.equal(nearC(run(w, h, 1800, 8000)).pass, false);
  assert.equal(nearC(run(w, h, h * 1.54, 8000)).pass, true);
  assert.equal(nearC(run(2000, 1500, 2300, 8000)).pass, false);    // 4:3 · 세로 1.5 m → 2.31 m
  assert.equal(nearC(run(2000, 1500, 2310, 8000)).pass, true);
});

test('⑤ 화면 문구와 기술 자료에 기준이 적혀 있다', () => {
  const rd = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  assert.match(rd('display.html'), /가장 가까운 자리 ≥ 화면 세로 × 1\.54\(표준, 16:9 화면 가로 60° 에 해당\)/);
  assert.match(rd('display.html'), /픽셀이 보이지 않는 거리 ≥ LED 피치 × 2\.44/);
  assert.doesNotMatch(rd('display.html'), /가까운 자리 ≥ 화면 높이 × 1\.5 /);
  assert.match(rd('theory.html'), /화면 세로 × 16 ÷ 9/);
});
