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

test('④ 요건 문서와 CSS 의 값이 같다 — 보조 #16233A · 포인트 = --accent · 목표 범위', () => {
  const doc = read('../docs/DESIGN.md'), css = read('../src/display.css'), base = read('../src/styles.css');
  assert.match(doc, /바탕 70 : 보조 25 : 포인트 5/);
  assert.match(doc, /`--role-secondary` `#16233A`/);
  assert.match(css, /--role-secondary:#16233A;/);
  assert.match(css, /--role-accent:var\(--accent\);/);
  assert.match(base, /--accent:#007AFF;/);
  assert.match(base, /--paper:#EEF1F6;/);
  for (const [k, [lo, hi]] of Object.entries({ 바탕: ROLE_TARGETS.base, 보조: ROLE_TARGETS.secondary, 포인트: ROLE_TARGETS.accent })) {
    assert.match(doc, new RegExp(`R\\d ${k} \\| \\d+% \\| ${lo} ~ ${hi}%`), k);
  }
});

test('⑤ 디스플레이 계산기 탭 적용 — 판정 머리 · 숫자 칸 · 바닥글은 보조색, 점수 · 주 버튼은 포인트색, 머리는 기본 모양', () => {
  const css = read('../src/display.css'), html = read('../src/display.html');
  assert.match(css, /\.dcPage \.bg-orbs\{display:none\}/);                                  // R1 배경 색 번짐 끔
  for (const sel of ['.dcPage .dcVerdictHead', '.dcPage .dcMetrics .metric', '.dcPage .dcFoot']) {
    const i = css.indexOf(sel + '{'); assert.ok(i >= 0, sel);
    assert.match(css.slice(i, css.indexOf('}', i)), /background:var\(--role-secondary\)/, sel);
  }
  assert.match(css, /\.dcPage \.dcScore\{[^}]*background:var\(--role-accent\)/);            // R3 핵심 숫자 한 곳
  assert.match(css, /\.dcPage button\.primary\{background:var\(--role-accent\);background-image:none/);   // R3 그라데이션 없음
  assert.equal([...html.matchAll(/class="[^"]*\bprimary\b[^"]*"/g)].length, 1, '주 버튼은 화면에 하나');
  // 남색 머리 띠는 오너 지시('남색 이 부분 너무 과해 기존으로 돌려줘', 2026-12-18)로 되돌렸다 — 머리 · 탭은 LED 설계 탭과 같다.
  assert.doesNotMatch(html + css, /dcMast/);
  assert.match(html, /<div class="wrap">\s*<header class="top">/);
  assert.match(html, /<\/header>\s*<!--[^>]*-->\s*<nav class="siteTabs"/);
  assert.match(html, /<div class="footnote dcFoot">/);
  // 새로 쓴 색 값은 이름표 정의 한 곳뿐이다(역할 구역 안에 다른 # 색이 없다).
  const roleCss = css.slice(css.indexOf('── 색 역할'));
  const hexes = [...roleCss.matchAll(/#[0-9A-Fa-f]{3,8}\b/g)].map(m => m[0].toUpperCase());
  assert.deepEqual([...new Set(hexes)].sort(), ['#16233A', '#FFF', '#FFFFFF'].sort());
});
