// display-floor.test.js — 상단 보기 바닥의 읽힘 색과 빗금(DEC-234).
// 오너 지시: '바닥에도 미세한 단계를 넣는 시안을 보여줘' → 시안 둘(초록 농도 · 띠와 같은 색 + 빗금) → '바닥 색을 시안 2로 진행해줘'.
// 색만 바꾼다 — 어느 칸이 편한 자리 · 볼 수 있는 자리 · 권장 범위 밖인지(planRows)와 판정 여섯 가지는 그대로여야 한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bdmBandGrade, planRows, planCellSize, screenFromInches, VIEW_RULES } from '../src/display-calc.js';
import { planViewSvg, sideViewSvg } from '../src/display-views.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const s65 = screenFromInches(65);
const ROOM = { roomW: 6000, roomD: 5000, screenW: s65.w, screenH: s65.h, near: 1800, far: 4500, seatSpan: 5000, nearLimit: 1300 };
const zones = svg => [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" class="dvZone (\w+)"( data-b="(\w+)"(?: style="[^"]*")?)?\/>/g)]   // style = 단계 그라데이션(DEC-252)
  .map(m => ({ x: m[1], y: m[2], w: m[3], h: m[4], zone: m[5], step: m[7] || '' }));

test('① 칸의 색 단계 — 권장 범위 안의 칸은 칸 가운데 거리의 읽힘 단계(왼쪽 띠와 같은 규칙)를 받고, 범위 밖은 받지 않는다', () => {
  const svg = planViewSvg(ROOM), got = zones(svg);
  const cell = planCellSize(ROOM.roomW, ROOM.roomD), rows = planRows({ ...ROOM, cell });
  const want = [];
  for (const r of rows) {
    const b = bdmBandGrade((r.d0 + cell / 2) / ROOM.screenH);
    for (const u of r.runs) want.push({ zone: u.zone, step: u.zone === 'out' ? '' : `${b.grade}${b.level}` });
  }
  assert.equal(got.length, want.length);
  assert.deepEqual(got.map(g => [g.zone, g.step]), want.map(w => [w.zone, w.step]));   // 구역은 planRows 그대로, 단계만 더한다
  // 65인치 · 깊이 5m — 초록에서 주황까지 단계가 이어진다. 권장 범위는 ×6 까지라 빨강 · 회색은 바닥에 나오지 않는다
  const steps = [...new Set(got.filter(g => g.step).map(g => g.step))];
  assert.ok(steps.length >= 6, steps.join(' '));
  for (const k of ['g8', 'y1', 'o2']) assert.ok(steps.includes(k), `${k} 이(가) 없다: ${steps}`);
  assert.ok(steps.every(k => /^[gyo]\d$/.test(k)), steps.join(' '));
  assert.equal(VIEW_RULES.farFactor, 6);
  for (const z of ['comfort', 'view', 'out']) assert.ok(got.some(g => g.zone === z), z);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
});

test('② 빗금 — 볼 수 있는 자리(45 ~ 60°) 칸마다 같은 자리에 빗금을 덧댄다. 편한 자리와 범위 밖에는 없다', () => {
  const svg = planViewSvg(ROOM), got = zones(svg);
  const hatch = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" class="dvHatch" fill="url\(#dvHatch\)"\/>/g)].map(m => m.slice(1, 5).join(','));
  const view = got.filter(g => g.zone === 'view').map(g => [g.x, g.y, g.w, g.h].join(','));
  assert.ok(view.length > 0); assert.deepEqual(hatch, view);
  assert.equal([...svg.matchAll(/<pattern id="dvHatch"/g)].length, 1);
  assert.match(svg, /<pattern id="dvHatch"[^>]*patternUnits="userSpaceOnUse"[^>]*><rect class="dvHatchWash"[^>]*\/><rect class="dvHatchLine"[^>]*\/><\/pattern>/);
  // 빗금 칸도 색 단계를 그대로 받는다 — 거리는 색으로, 각도는 무늬로 나눠 보인다
  assert.ok(got.filter(g => g.zone === 'view').every(g => g.step));
  // 화면이 커서 볼 수 있는 자리가 없는 방에서는 빗금도 없다
  const big = planViewSvg({ roomW: 8000, roomD: 5000, screenW: 3226, screenH: 1814, near: 1800, far: 4500, seatSpan: 7000, nearLimit: 3780 });
  assert.equal(zones(big).filter(g => g.zone === 'view').length, [...big.matchAll(/class="dvHatch"/g)].length);
});

test('③ 그리는 순서 — 바탕을 먼저 깔고 칸을 칠한다. 누르는 면(dvHit)은 맨 위에 그대로 있다. 측면 보기는 같은 단계 색 띠를 쓴다(DEC-246)', () => {
  const svg = planViewSvg(ROOM);
  const back = svg.indexOf('class="dvFloorBack"'), zone = svg.indexOf('class="dvZone '), grid = svg.indexOf('class="dvGrid"');
  assert.ok(back > 0 && back < zone && zone < grid);
  assert.equal([...svg.matchAll(/class="dvFloorBack"/g)].length, 1);
  assert.match(svg, /class="dvHit"\/><\/svg>$/);
  assert.match(svg, /data-cx="[\d.]+" data-oy="[\d.]+" data-s="[\d.e-]+" data-room-w="6000" data-room-d="5000"/);
  const side = sideViewSvg({ roomD: 5000, ceiling: 2700, screenH: s65.h, bottom: 1000, near: 1800, far: 4500, eye: 1200, nearLimit: 1300 });
  assert.match(side, /class="dvZone view" data-b="g\d"/);
  assert.doesNotMatch(side, /dvHatch|dvFloorBack/);
});

test('④ 색 — 새 색을 만들지 않고 띠와 같은 색 이름표를 쓴다. 바닥은 띠보다 옅고, 범례가 색 칸과 빗금 칸을 설명한다', () => {
  const css = src('display.css');
  const a = css.indexOf('/* 바닥 읽힘 색(DEC-234)'), block = css.slice(a, css.indexOf('.dvGrid{', a));
  assert.ok(a > 0); assert.doesNotMatch(block.slice(block.indexOf('*/')), /#[0-9A-Fa-f]{3,8}\b/, '바닥에 따로 정한 색 값이 있다');
  for (const v of ['--bdm2', '--rd-y', '--rd-o', '--bdm4', '--panel-solid']) assert.ok(block.includes(`var(${v})`), v);   // DEC-305 신호등형(DEC-255 대체)
  assert.ok(a > css.indexOf('.dvZone.view{fill:var(--dv-view)}'), '단계 색은 구역 색 뒤에 와야 이긴다');
  const floor = Object.fromEntries([...block.matchAll(/\.dvZone\[data-b="(\w+)"\]\{fill-opacity:([\d.]+)\}/g)].map(m => [m[1], Number(m[2])]));
  const band = Object.fromEntries([...css.matchAll(/\.dvBand\.(\w+)\{fill-opacity:([\d.]+)\}/g)].map(m => [m[1], Number(m[2])]));
  const order = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8', 'y1', 'y2', 'o1', 'o2'];
  for (const k of order) { assert.ok(floor[k] > 0, k); assert.ok(floor[k] < band[k], `${k}: 바닥 ${floor[k]} 은 띠 ${band[k]} 보다 옅어야 한다`); }
  for (let i = 1; i < 8; i++) assert.ok(floor[order[i]] < floor[order[i - 1]], order[i]);        // 초록은 멀수록 옅다
  for (let i = 10; i < 12; i++) assert.ok(floor[order[i]] < floor[order[i - 1]], order[i]);      // DEC-255: 틸은 멀수록 옅다
  assert.match(block, /\.dvHatch\{pointer-events:none\}/);
  const html = src('display.html');
  assert.match(html, /<li><i class="c"><\/i>색 칸 = 편한 자리 · 권장 거리 안, 가운데 기준 45° 이내 · 색은 왼쪽 띠와 같은 읽힘 단계/);
  assert.match(html, /<li><i class="v"><\/i>빗금 칸 = 볼 수 있는 자리 · 권장 거리 안, 45 ~ 60°/);
  assert.match(html, /<li><i class="o"><\/i>권장 범위 밖/);
  assert.doesNotMatch(css, /color-mix\(/);
});

test('⑤ 측면 보기 색 띠(DEC-246) — 상단 보기와 같은 bdmBands 경계 · 권장 범위 안만 단계 색, 밖은 out, 방 깊이를 빈틈없이 덮는다', () => {
  const p = { roomD: 8000, ceiling: 2700, screenH: s65.h, bottom: 1000, near: 1800, far: 6000, eye: 1200, nearLimit: 1300 };
  const side = sideViewSvg(p);
  const zs = [...side.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="[\d.]+" class="dvZone (view|out)"(?: data-b="([a-z]\d)"(?: style="[^"]*")?)?\/>/g)]
    .map(m => ({ x: +m[1], w: +m[2], cls: m[3], b: m[4] }));
  assert.ok(zs.length >= 6);
  for (const z of zs) assert.equal(z.cls === 'view', !!z.b);
  const grades = new Set(zs.filter(z => z.b).map(z => z.b[0]));
  for (const g of ['g', 'y', 'o']) assert.ok(grades.has(g), g);      // 8 m 방, 65인치: × 4 · × 5 · × 6 단계가 모두 보인다
  zs.sort((a, b) => a.x - b.x);
  for (let i = 1; i < zs.length; i++) assert.ok(Math.abs(zs[i].x - (zs[i - 1].x + zs[i - 1].w)) < 0.2, '띠 사이에 빈틈이 없다');
  assert.doesNotMatch(side, /NaN|undefined/);
});

test('⑥ 03 제목 — LED 설계 화면은 "모델(가로×세로) N인치 W × H mm", LED 직접 입력은 "LED N인치 W × H mm" (DEC-246)', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../src/display-app.js', import.meta.url), 'utf8');
  assert.match(src, /`\$\{a\.name\}\(\$\{fmt\(a\.cols\)\}×\$\{fmt\(a\.rows\)\}\) \$\{fmt\(diagonalInches\(w, h\)\)\}인치 \$\{fmt\(w\)\} × \$\{fmt\(h\)\} mm`/);
  assert.match(src, /`LED \$\{fmt\(diagonalInches\(w, h\)\)\}인치 \$\{fmt\(w\)\} × \$\{fmt\(h\)\} mm`/);
});

test('⑦ 단계 그라데이션(DEC-252) — 같은 단계 색 안은 한 장의 그라데이션으로 잇고(칸 가운데마다 멈춤점), 색이 바뀌는 곳만 경계가 남는다', () => {
  const plan = planViewSvg(ROOM);
  const side = sideViewSvg({ roomD: 8000, ceiling: 2700, screenH: s65.h, bottom: 1000, near: 1800, far: 6000, eye: 1200, nearLimit: 1300 });
  for (const [svg, pre] of [[plan, 'dvGp'], [side, 'dvGs']]) {
    const grads = [...svg.matchAll(/<linearGradient id="(\w+)-([a-z])" gradientUnits="userSpaceOnUse"[^>]*>(.*?)<\/linearGradient>/g)];
    assert.ok(grads.length >= 3, pre);
    for (const g of grads) {
      assert.equal(g[1], pre);
      const stops = [...g[3].matchAll(/<stop offset="([\d.]+)" class="dvStop" data-b="([a-z])(\d)"\/>/g)];
      assert.ok(stops.length >= 1);
      for (const st of stops) assert.equal(st[2], g[2], '멈춤점은 그 단계 색만');
      for (let i = 1; i < stops.length; i++) assert.ok(+stops[i][1] > +stops[i - 1][1], '멈춤점은 앞에서 뒤로');
    }
    // 단계 칸은 모두 자기 단계 그라데이션으로 칠하고, CSS 칸 진하기(fill-opacity)는 쓰지 않는다
    const cells = [...svg.matchAll(/class="dvZone (?:comfort|view)" data-b="([a-z])\d" style="fill:url\(#(\w+)-([a-z])\);fill-opacity:1"/g)];
    assert.ok(cells.length > 0, pre);
    for (const c of cells) { assert.equal(c[2], pre); assert.equal(c[3], c[1]); }
  }
  // 멈춤점 색 · 진하기는 칸 색과 같은 값(CSS)
  const css = src('display.css');
  const fillOp = Object.fromEntries([...css.matchAll(/\.dvZone\[data-b="(\w+)"\]\{fill-opacity:([\d.]+)\}/g)].map(m => [m[1], m[2]]));
  const stopOp = Object.fromEntries([...css.matchAll(/\.dvStop\[data-b="(\w+)"\]\{stop-opacity:([\d.]+)\}/g)].map(m => [m[1], m[2]]));
  assert.deepEqual(stopOp, fillOp);
  for (const v of ['--bdm2', '--rd-y', '--rd-o', '--bdm4']) assert.match(css, new RegExp(`\\.dvStop\\[data-b[^{]*\\]\\{stop-color:var\\(${v}\\)`));   // DEC-255
});
