// display-width-basis.test.js — '한눈에 들어오는지' 판정은 세로 기준 16:9 영역으로 잰다(DEC-292).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { viewChecks, widthBasisMm, WIDTH_BASIS_ASPECT, VIEW_RULES } from '../src/display-calc.js';

const run = (w, h, near, far) => viewChecks({ screenW: w, screenH: h, bottom: 800, ceiling: 3000, near, far, eye: 1200,
  seatSpan: 4000, pixelKind: 'led', pixelMm: 1.5 });
const width = r => r.checks.find(c => c.id === 'width');

test('① 기준 가로 = 실제 가로와 세로 × 16 ÷ 9 중 작은 쪽', () => {
  assert.equal(WIDTH_BASIS_ASPECT, 16 / 9);
  assert.equal(widthBasisMm(3840, 2160), 3840);            // 16:9 는 그대로
  assert.equal(widthBasisMm(2000, 1500), 2000);            // 4:3 은 실제 가로
  assert.equal(widthBasisMm(8640, 1620), 2880);            // 가로로 긴 화면은 세로 × 16 ÷ 9
  assert.equal(widthBasisMm(0, 1620), null);
});

test('② 16:9 화면의 판정은 이전과 같다', () => {
  const r = run(3840, 2160, 3660, 12960);
  assert.equal(width(r).pass, true);
  assert.equal(r.values.widthAngle.toFixed(1), '55.4');
  assert.equal(r.values.widthAngle, r.values.widthAngleFull);
  assert.equal(width(r).detail, '맨 앞자리에서 화면 가로 55° (60° 이하)');
  assert.equal(width(run(3840, 2160, 3000, 12960)).pass, false);   // 65° — 한계는 그대로 판정한다
});

test('③ 가로로 긴 화면 — 16:9 영역으로 재고, 화면 전체 각도는 참고로 적는다', () => {
  const r = run(8640, 1620, 4230, 9720);
  assert.equal(width(r).pass, true);
  assert.equal(r.values.widthBasis, 2880);
  assert.equal(r.values.widthAngle.toFixed(1), '37.6');
  assert.equal(r.values.widthAngleFull.toFixed(1), '91.2');
  assert.equal(width(r).detail, '맨 앞자리에서 16:9 영역(가로 2.88m) 38° (60° 이하) · 화면 전체는 91°');
});

test('④ 가로로 긴 화면도 너무 가까우면 실패한다 — 한계 거리 = 화면 세로 × 1.54', () => {
  const lim = 1620 * WIDTH_BASIS_ASPECT / (2 * Math.tan(VIEW_RULES.maxWidthAngle / 2 * Math.PI / 180));
  assert.equal((lim / 1620).toFixed(2), '1.54');
  assert.equal(width(run(8640, 1620, Math.ceil(lim) + 1, 9720)).pass, true);
  assert.equal(width(run(8640, 1620, Math.floor(lim) - 1, 9720)).pass, false);
});

test('⑤ 화면 문구와 기술 자료에 기준이 적혀 있다', () => {
  const rd = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  assert.match(rd('display.html'), /16:9 보다 가로로 긴 화면은 세로 기준 16:9 영역으로 잼/);
  assert.match(rd('theory.html'), /화면 세로 × 16 ÷ 9/);
});
