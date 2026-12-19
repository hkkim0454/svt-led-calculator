// display-screen-top.test.js — 스크린 그림의 자리 배치와 구분 제목의 줄바꿈(DEC-243).
// 맨 뒷줄에서는 화면 아래 절반이 앞사람 머리에 가려진다. 그래서 큰 글자(뒷줄용)와 '읽히는 거리' 그림을 위쪽에 둔다.
// 구분 제목(.grpTitle)은 설명이 길어도 제목 글자가 눌려 접히지 않고, 설명만 아랫줄로 내려간다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const g3 = src('display-3d.js'), css = src('styles.css');

test('① 글자 견본은 큰 글자가 위다 — 4% → 2% (가로로 긴 화면의 두 단도 큰 글자부터)', () => {
  assert.match(g3, /const rows = \[\.\.\.spec\.samples\]\.sort\(\(a, b\) => b\.eh - a\.eh\);/);
  assert.match(g3, /const groups = ratio > 3 \? \[rows\.slice\(0, 2\), rows\.slice\(2\)\] : \[rows\];/);
  assert.doesNotMatch(g3, /spec\.samples\]\.reverse\(\)/);
});

test('② 어두운 바탕의 거리 호는 화면 위쪽 절반에 있다 — 맨 위 호 25% · 화면 막대 56% · 설명 62% 안쪽', () => {
  const m = g3.match(/cy = ([\d.]+) \* u, maxR = Math\.min\(visW \/ 2, ([\d.]+) \* u\)/);
  assert.ok(m, '호의 중심과 반지름');
  const cy = Number(m[1]), maxR = Number(m[2]);
  assert.ok(cy - maxR >= 22, `맨 위 호가 머리말 선(21.2%) 아래: ${cy - maxR}`);
  assert.ok(cy <= 58, `화면 막대가 화면 가운데 근처: ${cy}`);
  const cap = g3.match(/'글자 크기별로 읽히는 최대 거리', cx, ([\d.]+) \* u\)/);
  assert.ok(cap && Number(cap[1]) > cy && Number(cap[1]) <= 64, '설명 글자는 호 바로 아래');
  // 호 사이 간격이 이름표 높이(2.6%)보다 넓다 — 2% 와 2.5% 호가 가장 가깝다
  assert.ok(maxR * (2.5 - 2) / 4 >= 2.6, `호 간격 ${maxR * 0.5 / 4}`);
});

test('③ 밝은 바탕의 거리 막대도 위쪽에 모은다 — 마지막 막대가 화면 세로의 66% 안쪽에서 끝난다', () => {
  const m = g3.match(/const y = \(([\d.]+) \+ i \* ([\d.]+)\) \* u;/);
  assert.ok(m, '막대 줄의 자리');
  const last = Number(m[1]) + 3 * Number(m[2]) + 2.8 + 3.6;   // 네 번째 막대의 아래 끝
  assert.ok(last <= 66, `마지막 막대 아래 끝 ${last}`);
  assert.ok(Number(m[2]) >= 2.8 + 3.6 + 1.5, '막대 줄끼리 겹치지 않는다');
});

test('④ 구분 제목은 설명이 길어도 제목이 접히지 않는다 — 줄바꿈을 허용하고 설명에 바탕 폭을 준다', () => {
  assert.match(css, /\.grpTitle\{display:flex;flex-wrap:wrap;align-items:center;gap:3px 8px;/);
  assert.match(css, /\.grpTitle span\{flex:1 1 16em;min-width:0;/);
  assert.match(css, /\.grpTitle b\{flex:none;/);                 // 동그라미 숫자는 그대로
});
