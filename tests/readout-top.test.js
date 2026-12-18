// readout-top.test.js — 04 산출 스펙의 '핵심 값 넷을 윗줄에 크게' 배치(DEC-214, 디자인 개선 대기 목록 1번).
// 화면 배치만 바꾼 것이라 계산 값은 건드리지 않는다 — 여기서는 순서 · 표식 · 적용 범위를 지킨다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

function body(name) {
  const i = app.indexOf(`function ${name}(`);
  assert.ok(i >= 0, `${name} 함수가 없다`);
  let depth = 0;
  for (let k = app.indexOf('{', i); k < app.length; k++) {
    if (app[k] === '{') depth++;
    else if (app[k] === '}' && --depth === 0) return app.slice(i, k + 1);
  }
  throw new Error(`${name} 본문을 못 찾았다`);
}

test('핵심 값은 넷이고, 윗줄 순서는 크기 → 해상도 → 캐비닛 배열 → 최대 소비전력이다', () => {
  const fn = body('renderReadout');
  assert.match(fn, /const TOP_ORDER = \['실제 모듈 크기', '전체 해상도', '캐비닛 배열', '최대 소비전력'\];/);
  // top 표식이 붙은 칸이 정확히 그 넷이다(이름이 바뀌면 TOP_ORDER 가 못 찾으므로 함께 묶어 둔다).
  const tops = [...fn.matchAll(/\{ k: '([^']+)',[^\n]*\btop: true \}/g)].map(m => m[1]).sort();
  assert.deepEqual(tops, ['실제 모듈 크기', '전체 해상도', '최대 소비전력', '캐비닛 배열'].sort());
  // 나머지는 원래 순서 그대로 뒤에 둔다.
  assert.match(fn, /const ordered = \[\.\.\.TOP_ORDER\.map\(k => cells\.find\(c => c\.k === k\)\), \.\.\.cells\.filter\(c => !c\.top\)\];/);
  assert.match(fn, /class="metric \$\{c\.top \? 'top' : 'sub'\}\$\{c\.hero \? ' hero' : ''\}"/);
  // 숫자는 .n 으로 감싸 한 줄로 유지하고 단위는 .u 로 둔다.
  assert.match(fn, /<div class="v"><span class="n">\$\{c\.v\}<\/span><span class="u">\$\{c\.u \|\| ''\}<\/span><\/div>/);
});

test('LED 스펙에만 건다 — 사이니지 스펙과 디스플레이 계산기의 숫자 격자는 그대로다', () => {
  const fn = body('renderReadout');
  // 사이니지로 빠지기 전에 표식을 정한다(사이니지에서는 꺼진다).
  const iTop = fn.indexOf("box.classList.toggle('readTop', !svCode);");
  const iSv = fn.indexOf('if (svCode) { renderSignageReadout(box);');
  assert.ok(iTop >= 0 && iSv > iTop, 'readTop 표식은 사이니지 분기보다 먼저, svCode 가 없을 때만 켠다');
  assert.doesNotMatch(body('renderSignageReadout'), /readTop|metric \$\{c\.top/);
  // 스타일은 전부 #readout.readTop 아래에만 있다 — 공용 .readGrid · .metric 규칙은 바꾸지 않았다.
  const rules = css.split('\n').filter(l => /\.metric\.(top|sub)\b|\.readTop\b/.test(l));
  assert.ok(rules.length >= 8, '배치 규칙이 있어야 한다');
  for (const l of rules) assert.ok(l.includes('#readout.readTop'), `범위를 벗어난 규칙: ${l.trim()}`);
  assert.match(css, /\n\.readGrid\{display:grid;grid-template-columns:repeat\(4,1fr\);/);
  assert.match(css, /\n\.metric\{background:var\(--panel-solid\);padding:15px\}/);
});

test('배치 규칙 — 윗줄 4칸 · 아래 5칸, 좁은 구간은 2칸씩, 빈칸이 남지 않는 줄바꿈 배치', () => {
  assert.match(css, /#readout\.readTop\{display:flex;flex-wrap:wrap\}/);
  assert.match(css, /#readout\.readTop \.metric\.top\{flex:1 1 calc\(25% - 1px\);/);
  assert.match(css, /#readout\.readTop \.metric\.sub\{flex:1 1 calc\(20% - 1px\);[^}]*background:var\(--panel\)\}/);
  assert.match(css, /#readout\.readTop \.metric \.v \.n\{white-space:nowrap\}/);
  // 2단 배치에서 오른쪽 칸이 가장 좁은 구간(1201~1340px)과 900px 이하는 윗줄을 2칸 × 2줄로 둔다.
  assert.match(css, /@media\(min-width:1201px\) and \(max-width:1340px\)\{#readout\.readTop \.metric\.top\{flex-basis:calc\(50% - 1px\)\}\}/);
  assert.match(css, /@media\(max-width:900px\)\{\n  #readout\.readTop \.metric\.top\{flex-basis:calc\(50% - 1px\)\}/);
  // 색을 새로 만들지 않았다 — 작은 칸 바탕은 이미 있는 이름표(--panel)다.
  const block = css.slice(css.indexOf('/* 04 산출 스펙(LED)'), css.indexOf('@media(max-width:680px){\n  #readout.readTop'));
  assert.doesNotMatch(block, /#[0-9a-fA-F]{3,8}\b|rgba?\(/, '이 구역에 색 값을 직접 적지 않는다');
});
