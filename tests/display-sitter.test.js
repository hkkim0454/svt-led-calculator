// display-sitter.test.js — 측면 보기의 앉은 사람 옆모습과 기술 근거 탭의 동그라미 숫자 색(DEC-236).
// 오너 지시: 참고 그림과 함께 '이거처럼 사람 나오게 해줘', '기술근거에 동그라미 안에 숫자 모두 흰색으로 해줘'.
// 그림만 바꾼다 — 눈의 위치(시선이 모이는 점) · 올려다보는 각도 · 치수 글자는 그대로여야 한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { screenFromInches } from '../src/display-calc.js';
import { sideViewSvg } from '../src/display-views.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const s65 = screenFromInches(65);
const SIDE = { roomD: 5000, ceiling: 2700, screenH: s65.h, bottom: 900, near: 1800, far: 4500, eye: 1200, nearLimit: 1300 };
const nums = d => [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map(m => Number(m[0]));

test('① 앉은 사람 — 맨 앞줄과 맨 뒷줄에 한 명씩, 채운 몸 · 머리 · 팔 · 의자로 그린다. 맨 뒷줄만 옅게(far) 표시한다', () => {
  const svg = sideViewSvg(SIDE);
  assert.equal([...svg.matchAll(/<g class="dvSitter( far)?">/g)].length, 2);
  assert.equal([...svg.matchAll(/<g class="dvSitter far">/g)].length, 1);
  for (const c of ['dvChair', 'dvPerson', 'dvArm', 'dvHead']) assert.equal([...svg.matchAll(new RegExp(`class="${c}"`, 'g'))].length, 2, c);
  assert.ok(svg.indexOf('<g class="dvSitter far">') < svg.indexOf('<g class="dvSitter">'), '맨 뒷줄을 먼저 그려 맨 앞줄이 위에 온다');
  assert.match(svg, /<path class="dvPerson" d="M[^"]+Z"\/>/);          // 닫힌 도형(채움)
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
});

test('② 자리 — 머리는 시선이 모이는 눈 바로 뒤에 있고, 몸은 바닥과 눈 사이에 든다. 눈높이를 낮게 넣어도 뒤집히지 않는다', () => {
  for (const eye of [1200, 900, 700, 500, 1500]) {
    const svg = sideViewSvg({ ...SIDE, eye });
    const sight = [...svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)"[^>]*class="dvSight"\/>/g)][0];   // 맨 앞줄 시선의 시작 = 눈
    const ex = Number(sight[1]), ey = Number(sight[2]);
    const g = svg.slice(svg.indexOf('<g class="dvSitter">'));
    const head = g.match(/<ellipse class="dvHead" cx="([\d.]+)" cy="([\d.]+)" rx="([\d.]+)" ry="([\d.]+)"\/>/).slice(1).map(Number);
    assert.ok(head[0] > ex && head[0] - head[2] <= ex + 0.6, `눈높이 ${eye}: 눈이 얼굴 앞쪽에 있어야 한다`);
    if (eye >= 700) assert.ok(Math.abs(head[1] - ey) <= head[3], `눈높이 ${eye}: 눈이 머리 높이 안에 있어야 한다`);
    const ys = nums(g.match(/<path class="dvPerson" d="([^"]+)"/)[1]).filter((_, i) => i % 2 === 1);
    const floor = Math.max(...ys);
    assert.ok(ys.every(y => y <= floor + 0.01 && y >= head[1] - head[3] - 0.5), `눈높이 ${eye}: 몸이 머리 위로 나갔다`);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  }
});

test('③ 바뀌지 않은 것 — 치수 글자와 올려다보는 각도, 시선 네 줄, 권장 거리 띠는 그대로다', () => {
  const svg = sideViewSvg(SIDE), t = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
  for (const v of ['5.00', '2.70', '0.90', '1.80', '4.50', '16°']) assert.ok(t.includes(v), `${v}: ${t}`);
  assert.equal([...svg.matchAll(/class="dvSight"/g)].length, 2); assert.equal([...svg.matchAll(/class="dvSight far"/g)].length, 2);
  assert.match(svg, /class="dvZone view"/);
});

test('④ 색 — 사람은 이미 있는 색 이름표로 칠한다. 기술 근거 탭의 구분 제목 동그라미 숫자는 흰색이다', () => {
  const css = src('display.css');
  const a = css.indexOf('/* 측면 보기의 앉은 사람(DEC-236)'), block = css.slice(a, css.indexOf('.dvBackBody{', a));
  assert.ok(a > 0); assert.doesNotMatch(block.slice(block.indexOf('*/')), /#[0-9A-Fa-f]{3,8}\b/);
  assert.match(block, /\.dvPerson\{fill:var\(--dv-line\)/);
  assert.match(block, /\.dvSitter\.far \.dvPerson\{fill:var\(--muted\)/);
  assert.match(block, /\.dvSitter\.far \.dvHead\{fill:var\(--muted\)\}/);
  // 기술 근거 탭의 굵은 글씨 색 규칙이 구분 제목의 동그라미 숫자까지 덮으면 안 된다(공용 부품의 흰 글자가 보여야 한다)
  const th = src('theory.css');
  assert.match(th, /\.thPage :not\(\.grpTitle\) > b\{color:var\(--ink\)\}/);
  assert.doesNotMatch(th, /\.thPage b\{/);
  assert.match(src('styles.css'), /\.grpTitle b\{[^}]*background:var\(--accent\);color:#fff/);
  assert.ok((src('theory.html').match(/<div class="grpTitle"><b>\d+<\/b>/g) || []).length >= 20);
});

test('⑤ 연동 — 01 의 공간 가져오기는 저장된 화면이 있으면 02 의 화면 적용까지 함께 한다. 없으면 공간만 가져온다', () => {
  const app = src('display-app.js');
  const imp = app.slice(app.indexOf('function importFromLed()'), app.indexOf('function hasLedScreen()'));
  assert.match(imp, /if \(hasLedScreen\(\)\) \{ applyLedScreen\(\); note\.textContent \+= ' · 구성한 화면도 함께 적용했습니다'; return; \}/);
  assert.ok(imp.indexOf("$('#dcRoomW').value") < imp.indexOf('applyLedScreen()'), '공간 값을 먼저 넣고 화면을 적용한다');
  assert.match(app, /function hasLedScreen\(\) \{\s*try \{ const s = JSON\.parse\(localStorage\.getItem\(LED_SCREEN_KEY\)/);
  // 화면만 따로 적용하는 버튼과 그 동작은 그대로다
  assert.match(app, /\$\('#dcApplyLed'\)\.addEventListener\('click', applyLedScreen\);/);
  assert.match(src('display.html'), /id="dcImport">LED 설계에서 공간 가져오기<\/button>/);
  assert.match(src('display.html'), /id="dcApplyLed">LED 설계에서 구성한 화면 적용<\/button>/);
});
