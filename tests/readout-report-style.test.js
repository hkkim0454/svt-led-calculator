// readout-report-style.test.js — 04 산출 스펙의 상세 보기만 보고서 표 양식이다(DEC-302). 요약 보기는 그대로 둔다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const blk = css.slice(css.indexOf('상세 보기만 보고서 표 양식(DEC-302'));

test('① 규칙은 전부 상세 보기(#readout.readTop.readBasis)에만 걸린다', () => {
  assert.ok(blk.length > 200);
  const body = blk.slice(blk.indexOf('*/') + 2).replace(/\/\*[\s\S]*?\*\//g, '');
  const sels = body.split('}').map(r => r.split('{')[0].trim()).filter(x => x && !x.startsWith('@media'));
  assert.ok(sels.length >= 8);
  for (const sel of sels) for (const one of sel.split(','))
    assert.ok(one.trim().startsWith('#readout.readTop.readBasis'), one);
});

test('② 색면을 없애고 선으로 나눈다 — 색은 이름표만 쓴다', () => {
  assert.match(blk, /#readout\.readTop\.readBasis\{gap:0;background:transparent;border:0;border-radius:0;border-top:2px solid var\(--ink\);border-bottom:2px solid var\(--ink\)\}/);
  assert.match(blk, /#readout\.readTop\.readBasis \.metric\{background:transparent\}/);
  assert.match(blk, /#readout\.readTop\.readBasis \.metric\.hero \.v\{color:var\(--accent\)\}/);
  assert.match(blk, /#readout\.readTop\.readBasis \.metricGrp\{[^}]*background:transparent;border-top:2px solid var\(--ink\)\}/);
  assert.doesNotMatch(blk, /#[0-9a-fA-F]{3,6}\b|rgba?\(/);
});

test('③ 요약 보기의 규칙은 그대로다', () => {
  assert.match(css, /\.metric\.hero\{background:linear-gradient\(155deg,var\(--accent\),var\(--accent-2\)\);color:#fff\}/);
  assert.match(css, /#readout\.readTop \.metric\.sub\{flex:1 1 calc\(20% - 1px\);padding:11px 14px 12px;background:var\(--panel\)\}/);
});
