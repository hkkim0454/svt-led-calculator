// 디자인 요건(docs/DESIGN.md) — 색 역할 70 : 25 : 5 와 디스플레이 계산기 탭 적용 계약. (DEC-207)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { colorRole, tallyRoles, judgeRoles, ROLE_TARGETS } from '../qa/color-roles.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const role = h => colorRole(...hex(h));

test('① 색 이름표가 제 역할로 나뉜다 — 바탕 · 보조 · 포인트 · 상태', () => {
  for (const h of ['#EEF1F6', '#FFFFFF', '#F1F1F2', '#EDF7F1', '#FDF3E7']) assert.equal(role(h), 'base', h);          // 페이지 · 카드 · 입력 칸 · 옅은 판정 면
  for (const h of ['#16233A', '#1C1C1E', '#3A3A3C', '#6A6A6F', '#000000', '#8A919D']) assert.equal(role(h), 'secondary', h); // 남색 · 글자 · 회색
  for (const h of ['#007AFF', '#0057D8', '#80BCFF']) assert.equal(role(h), 'accent', h);                              // 파랑과 그 가장자리
  for (const h of ['#1E9E52', '#E08A20', '#D70015', '#BF5AF2']) assert.equal(role(h), 'status', h);                   // 초록 · 주황 · 빨강 · 보라
});

test('② 비율 세기와 판정 — 70 : 25 : 5 는 통과, 지금의 밝기만 한 화면은 통과하지 못한다', () => {
  const px = (h, n) => Array.from({ length: n }, () => [...hex(h), 255]).flat();
  const good = tallyRoles(Uint8ClampedArray.from([...px('#EEF1F6', 70), ...px('#16233A', 25), ...px('#007AFF', 4), ...px('#1E9E52', 1)]));
  assert.deepEqual(good, { base: 70, secondary: 25, accent: 4, status: 1 });
  assert.equal(judgeRoles(good).ok, true);
  const pale = judgeRoles({ base: 94.2, secondary: 5, accent: 0.3, status: 0.4 });
  assert.equal(pale.ok, false);
  assert.deepEqual([pale.base, pale.secondary, pale.accent, pale.status], [false, false, false, true]);
  assert.deepEqual(ROLE_TARGETS, { base: [65, 75], secondary: [20, 30], accent: [3, 6], status: [0, 2] });
  assert.deepEqual(tallyRoles(new Uint8ClampedArray(0)), { base: 0, secondary: 0, accent: 0, status: 0 });
});

test('③ 점검 규칙은 순수 함수다 — 아무것도 불러오지 않고 화면을 모른다', () => {
  const src = read('../qa/color-roles.js');
  assert.equal([...src.matchAll(/^import /gm)].length, 0);
  assert.doesNotMatch(src.replace(/\/\/.*$/gm, ''), /document|window|localStorage/);
});

test('④ 요건 문서의 값 — 보조 #16233A · 포인트 = --accent · 목표 범위. 지금은 적용한 화면이 없다(보류)', () => {
  const doc = read('../docs/DESIGN.md'), css = read('../src/display.css'), base = read('../src/styles.css');
  assert.match(doc, /바탕 70 : 보조 25 : 포인트 5/);
  assert.match(doc, /`--role-secondary` `#16233A`/);
  assert.match(base, /--accent:#007AFF;/);
  assert.match(base, /--paper:#EEF1F6;/);
  for (const [k, [lo, hi]] of Object.entries({ 바탕: ROLE_TARGETS.base, 보조: ROLE_TARGETS.secondary, 포인트: ROLE_TARGETS.accent })) {
    assert.match(doc, new RegExp(`R\\d ${k} \\| \\d+% \\| ${lo} ~ ${hi}%`), k);
  }
  // 오너 지시(2026-12-18, DEC-210)로 디스플레이 계산기의 색 역할 적용을 거두었다 — 문서에 '보류'로 적혀 있고 CSS 에 역할 이름표가 없다.
  assert.match(doc, /\*\*적용 보류\*\*/);
  assert.doesNotMatch(css + base, /--role-(secondary|accent)/);
});

test('⑤ 디스플레이 계산기 탭은 LED 설계 탭과 같은 디자인 언어를 쓴다 — 같은 부품, 따로 만든 색 면 없음', () => {
  const css = read('../src/display.css'), html = read('../src/display.html'), app = read('../src/display-app.js');
  // 남색 면 · 배경 끄기 · 주 버튼 덮어쓰기 같은 이 탭만의 겉모양이 없다
  assert.doesNotMatch(css, /16233A|dcMast|dcFoot|\.bg-orbs|button\.primary|header\.top|\.siteTabs/);
  // 따로 정한 색 값은 도면 구역 색 여섯 개(밝은 화면 셋 · 어두운 화면 셋), BDM 기준선 색 여덟 개(밝은 화면 넷 · 어두운 화면 넷,
  //   오너 지시 'BDM 4,5,6 색상을 다르게 구분을 해줘' DEC-219 로 의도적으로 더함)와 흰 글자뿐이다
  const hexes = [...css.matchAll(/#[0-9A-Fa-f]{3,8}\b/g)].map(m => m[0].toUpperCase());
  assert.deepEqual([...new Set(hexes)].sort(), ['#A9E2C0', '#D6F2E1', '#F3EBD3', '#1F6B45', '#17432F', '#4A4230', '#FFF',
    // DEC-255 틸 단색: 밝은 화면 다섯(×4 · ×5 · ×6 띠 옅은 틸 · ×6 한계선 주황 · 회색) · 어두운 화면 다섯
    '#00695C', '#26A69A', '#80CBC4', '#E07A00', '#8A9097', '#3FD1BE', '#2A9D90', '#1F6F67', '#FFA040', '#A3A8B0',
    // DEC-305 읽힘 단계 색: 노랑(×4 ~ 5) · 주황(×5 ~ 6), 밝은 화면 둘 · 어두운 화면 둘 (오너 지정 — 청록 단색은 단계가 구분되지 않음)
    '#E9B800', '#F07C1A', '#D9AE0A', '#E8792B',
    // DEC-293 장표 판정 색 셋(읽힘 · 한계 · 안 읽힘) — screen-slides.js 의 JUDGE_COLOR 와 같다
    '#22B573', '#F5B400', '#E5484D'].sort());   // #fff 는 판정 알약의 글자색
  assert.match(css, /--dv-line:var\(--ink\)/);
  // LED 설계 탭의 부품을 그대로 쓴다: 머리 · 탭 · 단계 바로가기 · 카드 머리 · 묶음 제목 · 숫자 격자 · 알약 · 바닥글
  assert.match(html, /<div class="wrap">\s*<header class="top">/);
  assert.match(html, /<\/header>\s*<!--[^>]*-->\s*<nav class="siteTabs"/);
  assert.match(html, /<nav class="stepNav" id="dcStepNav"/);
  const steps = [...html.matchAll(/data-stepgo="(\d\d)"/g)].map(m => m[1]);
  assert.deepEqual(steps, ['01', '02', '03', '04', '05']);
  assert.deepEqual([...html.matchAll(/<div class="card" data-step="(\d\d)">/g)].map(m => m[1]), steps, '카드와 단계 버튼이 짝을 이룬다');
  assert.equal([...html.matchAll(/<div class="card"/g)].length, 5);
  assert.equal([...html.matchAll(/class="secHead"/g)].length, 5, '카드마다 제목 줄 하나');
  assert.equal([...html.matchAll(/<div class="grpTitle"[^>]*><b>\d<\/b>/g)].length, 8, '묶음 제목: 입력 넷 + 도면 셋 + 자리에서 본 모습(DEC-221)');
  assert.match(html, /<div class="readGrid dcMetrics" id="dcMetrics">/);
  assert.match(html, /<span class="vpAutoPill dcScore" id="dcScore"/);
  assert.match(html, /<div class="footnote">/);
  assert.equal([...html.matchAll(/class="[^"]*\bprimary\b[^"]*"/g)].length, 1, '주 버튼은 화면에 하나');
  // 부품의 모양은 styles.css 에 있다(이 탭이 다시 정의하지 않는다)
  const base = read('../src/styles.css');
  for (const sel of ['.stepNav{', '.grpTitle{', '.readGrid{', '.metric.hero{', '.vpAutoPill{', '.secHead{', '.footnote{']) assert.ok(base.includes(sel), sel);
  for (const sel of ['.grpTitle{', '.readGrid{', '.metric{', '.vpAutoPill{', '.secHead{', '.footnote{']) assert.ok(!css.includes('\n' + sel), `display.css 가 ${sel} 를 다시 정의한다`);
  // 대표 숫자 한 칸은 LED 설계의 04 산출 스펙처럼 강조 칸이다
  assert.match(app, /metric\('화면 크기', [^\n]*, 'm', true\)/);
  assert.match(app, /score\.textContent = `\$\{res\.total\}가지 중 \$\{res\.passed\}가지 충족`;/);
});
