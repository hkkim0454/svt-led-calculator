// display-near-min.test.js — 가장 가까운 자리 세 단계(DEC-301, 오너 지정)
//   ① 화면 세로 × 1.54 이상: 한눈에 들어온다(충족)  ② × 1.0 ~ 1.54: 눈과 고개를 돌려 본다(충족, 설명에 적음)
//   ③ × 1.0 미만: 돌아봐도 보기 힘들다(확인 필요)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewChecks, viewRanges, nearSizeMm, nearEaseMm, VIEW_RULES } from '../src/display-calc.js';
import { FIGURES, exampleBasis, basisDistances } from '../src/theory-figures.js';

const at = near => viewChecks({ screenW: 3840, screenH: 2160, bottom: 800, ceiling: 3400, near, far: 9000, eye: 1200,
  seatSpan: 3000, pixelKind: 'led', pixelMm: 1.2 }).checks.find(c => c.id === 'near');

test('① 세 단계 — 한눈에 봄 · 돌려서 봄 · 보기 힘듦', () => {
  assert.deepEqual([at(3400).pass, at(3400).glance], [true, true]);
  assert.deepEqual([at(2500).pass, at(2500).glance], [true, false]);
  assert.deepEqual([at(2000).pass, at(2000).glance], [false, false]);
  assert.match(at(3400).detail, /한눈에 들어옵니다/);
  assert.match(at(2500).detail, /눈과 고개를 돌려 봅니다/);
  assert.match(at(2000).detail, /돌아봐도 보기 힘든 거리입니다/);
});

test('② 최소와 권장 함수 — 화면 세로 × 1.0 · × 1.54, 세로가 없으면 null', () => {
  assert.equal(nearSizeMm(2160), 2160); assert.equal(nearEaseMm(2160), 2160 * 1.54);
  assert.equal(nearSizeMm(0), null); assert.equal(nearEaseMm(0), null);
  assert.ok(VIEW_RULES.nearH < VIEW_RULES.nearEaseH);
  // 권장 자리의 가까운 쪽 경계는 최소(1.0H)와 픽셀 거리 중 먼 쪽이다
  assert.equal(viewRanges({ screenH: 2160, near: 3000, far: 9000, nearLimit: 1 }).recNear, 2160);
  assert.equal(viewRanges({ screenH: 2160, near: 3000, far: 9000, nearLimit: 2926 }).recNear, 2926);
});

test('③ 기술 자료 요약 그림 — ② 가장 가까운 자리는 화면 세로 × 1.0, 픽셀 거리는 이름을 따로 적는다', () => {
  const b = exampleBasis(), D = basisDistances(b), svg = FIGURES.overview(b);
  assert.ok(svg.includes(`② 가장 가까운 자리 ${(D.H * 1.0).toFixed(2)} m`));
  assert.match(svg, /화면 세로 × 1\.0 \(최소\)/);
  assert.match(svg, /픽셀 안 보이는 거리 \d+\.\d\d m/);
  assert.doesNotMatch(svg, /NaN|undefined/);
});
