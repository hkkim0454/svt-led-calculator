// display-width-basis.test.js — 가장 가까운 자리: 최소 = 화면 세로 × 1.0, 한눈에 보는 거리(권장) = 화면 세로 × 1.54 (DEC-301).
//   DEC-299 의 표준 1.54 를 최소 1.0 과 권장 1.54 로 나눴다(오너 지정). 1.54 는 16:9 화면 가로 60° 에 해당하는 값이고,
//   그보다 가까워도 눈과 고개를 돌리면 볼 수 있으므로 '충족'이다. 세로 × 1.0 미만만 '확인 필요'다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { viewChecks, widthBasisMm, WIDTH_BASIS_ASPECT, VIEW_RULES } from '../src/display-calc.js';

const run = (w, h, near, far) => viewChecks({ screenW: w, screenH: h, bottom: 800, ceiling: 3000, near, far, eye: 1200,
  seatSpan: 4000, pixelKind: 'led', pixelMm: 1.5 });
const nearC = r => r.checks.find(c => c.id === 'near');
const within60 = (w, h, near) => 2 * Math.atan(widthBasisMm(w, h) / 2 / near) * 180 / Math.PI <= 60;    // 16:9 영역이 가로 60° 안(DEC-292)

test('① 1.54 는 16:9 화면 가로 60° 에 해당하는 값이고, 최소는 1.0 이다', () => {
  assert.equal(VIEW_RULES.nearH, 1.0); assert.equal(VIEW_RULES.nearHLabel, '1.0');
  assert.equal(VIEW_RULES.nearEaseH, 1.54);
  const exact = (16 / 9) / 2 / Math.tan(30 * Math.PI / 180);
  assert.equal(exact.toFixed(4), '1.5396');
  assert.equal(exact.toFixed(2), VIEW_RULES.nearEaseLabel);
  assert.equal(WIDTH_BASIS_ASPECT, 16 / 9);
  assert.equal(widthBasisMm(8640, 1620), 2880);            // 참고 각도(16:9 영역)를 적을 때만 쓴다
});

test('② 16:9 화면 — 한눈에 들어오는지(glance)는 가로 60° 와 같고, 판정은 세로 × 1.0 이다', () => {
  for (const near of [3000, 3320, 3330, 3340, 3660, 5000]) {
    assert.equal(nearC(run(3840, 2160, near, 12960)).glance, within60(3840, 2160, near), near);
    assert.equal(nearC(run(3840, 2160, near, 12960)).pass, true, near);
  }
  assert.equal(nearC(run(3840, 2160, 2160, 12960)).pass, true);
  assert.equal(nearC(run(3840, 2160, 2159, 12960)).pass, false);
  assert.equal(nearC(run(3840, 2160, 3660, 12960)).detail,
    '3.66m ≥ 화면 세로 2.16m × 1.0 (2.16m) · 한눈에 들어옵니다(세로 × 1.54 = 3.33m 이상) · 맨 앞자리 화면 가로 55°');
  assert.equal(nearC(run(3840, 2160, 2700, 12960)).detail,
    '2.7m ≥ 화면 세로 2.16m × 1.0 (2.16m) · 한눈에 보는 거리 3.33m(세로 × 1.54)보다 가까워 눈과 고개를 돌려 봅니다 · 맨 앞자리 화면 가로 71°');
  assert.equal(nearC(run(3840, 2160, 2000, 12960)).detail,
    '2m < 화면 세로 2.16m × 1.0 (2.16m) · 돌아봐도 보기 힘든 거리입니다 · 맨 앞자리 화면 가로 88°');
});

test('③ 가로로 긴 화면 — 세로로 재고, 화면 전체 · 16:9 영역 각도는 참고로 적는다', () => {
  for (const near of [2400, 2490, 2500, 4230]) assert.equal(nearC(run(8640, 1620, near, 9720)).glance, within60(8640, 1620, near), near);
  assert.equal(nearC(run(8640, 1620, 1620, 9720)).pass, true);
  assert.equal(nearC(run(8640, 1620, 1619, 9720)).pass, false);
  assert.equal(nearC(run(8640, 1620, 4230, 9720)).detail,
    '4.23m ≥ 화면 세로 1.62m × 1.0 (1.62m) · 한눈에 들어옵니다(세로 × 1.54 = 2.49m 이상) · 맨 앞자리 화면 가로 91° (16:9 영역 38°)');
});

test('④ 16:9 보다 좁은 화면(세로형 · 4:3)도 세로로 잰다', () => {
  // 65인치 세로형 사이니지: 가로 0.81 m · 세로 1.44 m → 최소 1.44 m · 한눈에 2.22 m
  const w = 809.4, h = 1438.9;
  assert.equal(nearC(run(w, h, 1800, 8000)).pass, true); assert.equal(nearC(run(w, h, 1800, 8000)).glance, false);
  assert.equal(nearC(run(w, h, 1400, 8000)).pass, false);
  assert.equal(nearC(run(w, h, h * 1.54, 8000)).glance, true);
  assert.equal(nearC(run(2000, 1500, 1499, 8000)).pass, false);    // 4:3 · 세로 1.5 m
  assert.equal(nearC(run(2000, 1500, 1500, 8000)).pass, true);
  assert.equal(nearC(run(2000, 1500, 2300, 8000)).glance, false); assert.equal(nearC(run(2000, 1500, 2310, 8000)).glance, true);
});

test('⑤ 화면 문구와 기술 자료에 기준이 적혀 있다', () => {
  const rd = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  assert.match(rd('display.html'), /가장 가까운 자리 ≥ 화면 세로 × 1\.0\(최소\. 이보다 가까우면 돌아봐도 보기 힘듦\) · 화면 세로 × 1\.54 이상이면 한눈에 들어옴\(권장, 16:9 화면 가로 60°\)/);
  assert.match(rd('display.html'), /픽셀이 보이지 않는 거리 ≥ LED 피치 × 2\.44/);
  assert.doesNotMatch(rd('display.html'), /가까운 자리 ≥ 화면 높이 × 1\.5 /);
  assert.match(rd('theory.html'), /화면 세로 × 16 ÷ 9/);
});
