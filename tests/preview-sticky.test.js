// preview-sticky.test.js — 미리보기 고정: 왼쪽 입력 칸만 따로 스크롤(DEC-230, 디자인 개선 대기 목록 8번).
// 배치만 바꾼 것이라 계산은 건드리지 않는다. 여기서는 ① 단계 표시줄이 켤 칸을 고르는 규칙과
// ② 고정이 켜지는 범위(2단 배치 · LED 설계 탭 · 화면만)를 못박는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pickStep } from '../src/step-pick.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const card = (step, top, h, left = false) => ({ step, top, bottom: top + h, left });

test('① 기본 규칙(DEC-161) — 표시줄 아래에 머리가 가장 가까운 칸, 같으면 번호가 작은 칸', () => {
  const top = [card('01', 263, 1479, true), card('02', 1760, 921, true), card('03', 263, 826), card('04', 1107, 474)];
  assert.equal(pickStep(top, { navBottom: 58, viewH: 900 }), '01', '맨 위에서는 01');
  const down = [card('01', -700, 1479, true), card('02', 797, 921, true), card('03', -700, 826), card('04', 144, 474)];
  assert.equal(pickStep(down, { navBottom: 58, viewH: 900 }), '04');
  assert.equal(pickStep([card('05', 2000, 300)], { navBottom: 58, viewH: 900 }), null, '화면 밖 칸뿐이면 없음');
});

test('② 미리보기 고정 — 왼쪽 칸을 움직였으면 01 · 02 중에서, 페이지를 움직였으면 03~08 중에서 고른다', () => {
  // 왼쪽 칸이 표시줄 아래(62px)에 붙어 있고, 그 안에서 02 까지 내렸다. 오른쪽은 03 이 맨 위.
  const cards = [card('01', -1431, 1479, true), card('02', 66, 921, true), card('03', 84, 826), card('04', 928, 474)];
  const base = { navBottom: 58, viewH: 900, split: true, stuck: true, paneTop: 62 };
  assert.equal(pickStep(cards, { ...base, group: 'left' }), '02');
  assert.equal(pickStep(cards, { ...base, group: 'right' }), '03');
  // 페이지를 04 까지 내렸다 — 왼쪽 칸의 01 이 표시줄에 더 가까워도 03~08 중에서 고른다.
  const at04 = [card('01', 66, 1479, true), card('02', 1563, 921, true), card('03', -760, 826), card('04', 84, 474)];
  assert.equal(pickStep(at04, { ...base, group: 'right' }), '04');
  assert.equal(pickStep(at04, { ...base, group: 'left' }), '01');
  // 페이지 맨 위(아직 붙지 않음)에서는 기본 규칙 그대로 — 01.
  //   01 과 03 의 머리 높이가 같아야 한다(왼쪽 칸의 위 여백 4px 를 음수 바깥 여백으로 상쇄한 이유).
  const top = [card('01', 263, 1479, true), card('02', 1760, 921, true), card('03', 263, 826)];
  assert.equal(pickStep(top, { navBottom: 58, viewH: 900, split: true, stuck: false, paneTop: 259, group: 'right' }), '01');
});

test('③ 고정 범위 — 2단 배치의 LED 설계 탭 화면에서만 켜지고, 칸 폭과 인쇄는 그대로다', () => {
  const css = src('styles.css');
  const i = css.indexOf('미리보기 고정 — 왼쪽 입력 칸만 따로 스크롤');
  assert.ok(i > 0);
  const block = css.slice(i, (css.indexOf('/* ──', i + 10) + 1 || css.length + 1) - 1);
  const rules = block.slice(block.indexOf('*/') + 2).trim();
  assert.ok(rules.startsWith('@media screen and (min-width:1201px){'), '화면 · 2단 배치 조건 안에만 둔다');
  // 디스플레이 계산기 탭도 .cols 를 쓴다 — 선택자를 #stepNav 뒤로 좁혀야 그 탭이 바뀌지 않는다.
  const sels = [...rules.matchAll(/^\s*([^{}@]+)\{/gm)].map(m => m[1].trim());
  assert.ok(sels.length >= 2 && sels.every(s => s.startsWith('#stepNav ~ .cols > .col-left')), sels.join(' | '));
  assert.equal(/id="stepNav"/.test(src('display.html')), false);
  assert.match(rules, /position:sticky/); assert.match(rules, /overflow-y:auto/); assert.match(rules, /overscroll-behavior:contain/);
  assert.match(rules, /max-width:360px/, '카드 폭은 360px 그대로');
  assert.match(rules, /margin:-4px -12px 0;padding:4px 0 24px 12px/, '위 여백 4px 는 상쇄한다(01 · 03 머리 높이가 같게)');
  // 칸 폭 규칙은 그대로다(3D 화면 크기가 달라지면 동결된 그림이 바뀐다).
  assert.match(css, /\.cols\{display:grid;grid-template-columns:360px 1fr;gap:22px;align-items:start\}/);
  assert.match(css, /@media\(max-width:1200px\)\{\.cols\{grid-template-columns:1fr\}\}/);
});

test('④ 앱 연결 — 표시줄은 step-pick.js 로 고르고, 01 · 02 는 왼쪽 칸 안에서만 움직인다', () => {
  const app = src('app.js');
  assert.match(app, /import \{ pickStep \} from '\.\/step-pick\.js\?v=\d+';/);
  const a = app.indexOf('(function initStepNav() {'), nav = app.slice(a, app.indexOf('})();', a));
  assert.match(nav, /getComputedStyle\(pane\)\.position === 'sticky'/);
  assert.match(nav, /pane\.scrollTo\(\{/);
  assert.match(nav, /pane\?\.addEventListener\('scroll', moved\('left'\)/);
  assert.match(nav, /window\.addEventListener\('scroll', moved\('right'\)/);
  assert.match(nav, /pickStep\(list, \{/);
  // 누른 칸은 사용자가 다시 스크롤하기 전까지 켜 둔다 — 고정이 켜진 배치에서만(그 밖은 DEC-161 그대로).
  assert.match(nav, /const on = sp && forced \? forced : best;/);
  assert.match(nav, /if \(locked\) settle\(160\); else \{ group = g; forced = null; \}/);
  assert.match(nav, /if \(up < -1\) window\.scrollBy\(/, '맨 아래에서 왼쪽 칸 머리가 가려지면 그만큼 페이지를 올린다');
  // 마크업은 그대로다 — 단계 버튼 8개와 두 칸.
  const html = src('index.html');
  assert.equal([...html.matchAll(/data-stepgo="\d\d"/g)].length, 8);
  assert.ok(html.indexOf('id="stepNav"') < html.indexOf('<div class="cols">'));
});
