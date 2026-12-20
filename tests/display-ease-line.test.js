// display-ease-line.test.js — 상단 보기 · 측면 보기의 한눈에 보는 거리 선(DEC-304). 화면 세로 × 1.54 의 참고선이다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planViewSvg, sideViewSvg } from '../src/display-views.js';
import { nearEaseMm } from '../src/display-calc.js';

const base = { roomW: 8000, roomD: 11000, ceiling: 3400, screenW: 4032, screenH: 2268, bottom: 800, near: 4500, far: 9000, eye: 1200, seatSpan: 4000, nearLimit: 1 };

test('① 상단 보기 — 선과 오른쪽 여백의 거리 · 이름', () => {
  const svg = planViewSvg(base);
  assert.equal((svg.match(/class="dvEase"/g) || []).length, 1);
  assert.ok(svg.includes((nearEaseMm(2268) / 1000).toFixed(2)));      // 3.49
  assert.match(svg, /한눈에 봄/);
  assert.match(svg, /한눈에 보는 거리 ×1\.54/);
});

test('② 선 위 이름은 맨 앞줄과 겹치면 생략하고, 여백의 거리는 남긴다', () => {
  const svg = planViewSvg({ ...base, near: 3500 });
  assert.match(svg, /class="dvEase"/);
  assert.doesNotMatch(svg, /한눈에 보는 거리 ×1\.54/);
  assert.match(svg, /한눈에 봄/);
});

test('③ 방 끝보다 멀면 그리지 않는다 · 측면 보기에도 같은 선', () => {
  assert.doesNotMatch(planViewSvg({ ...base, roomD: 3000, near: 1500, far: 2800 }), /dvEase/);
  const side = sideViewSvg(base);
  assert.equal((side.match(/class="dvEase"/g) || []).length, 1);
  assert.match(side, /한눈에 ×1\.54/);
  assert.doesNotMatch(sideViewSvg({ ...base, roomD: 3000, near: 1500, far: 2800 }), /dvEase/);
});

test('④ 식은 계산 모듈에서 불러 쓰고, 색은 이름표 · 범례에 한 줄', () => {
  const rd = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  const js = rd('display-views.js');
  assert.equal((js.match(/const ease = nearEaseMm\(screenH\);/g) || []).length, 2);
  assert.doesNotMatch(js, /screenH \* 1\.54|nearEaseH\s*\*/);
  assert.match(rd('display.css'), /\.dvEase\{stroke:var\(--accent\);stroke-width:1\.4;stroke-dasharray:3 4\}/);
  assert.match(rd('display.html'), /<li><i class="ease"><\/i>파란 점선 = 한눈에 보는 거리 · 화면 세로 × 1\.54/);
});
