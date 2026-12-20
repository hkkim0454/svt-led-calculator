// 기술 자료 탭의 거리 단계 색은 디스플레이 계산기의 신호등형과 같다(DEC-307)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { overviewSvg, bdmRulerSvg } from '../src/theory-figures.js';

const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const css = read('../src/theory.css');
const dcss = read('../src/display.css');

test('① 노랑 · 주황 색 값은 두 탭이 같다(밝은 · 어두운 화면)', () => {
  const rd = c => [...c.matchAll(/--rd-(y|o):(#[0-9A-Fa-f]{6})/g)].map(m => `${m[1]}=${m[2].toUpperCase()}`);
  assert.deepEqual(rd(css), rd(dcss));
  assert.deepEqual(rd(css), ['y=#E9B800', 'o=#F07C1A', 'y=#D9AE0A', 'o=#E8792B']);
});

test('② BDM 눈금 막대는 ×4 청록 · ×4~5 노랑 · ×5~6 주황이다', () => {
  assert.match(css, /rect\.tfSeg\.bdm25\{fill:var\(--rd-y\)\}/);
  assert.match(css, /rect\.tfSeg\.bdm3\{fill:var\(--rd-o\)\}/);
  assert.match(css, /rect\.bdm2\{fill:var\(--bdm2\)\}/);
  const svg = bdmRulerSvg();
  for (const id of ['bdm2', 'bdm25', 'bdm3']) assert.ok(svg.includes(`tfSeg ${id}`), id);
});

test('③ 요약 그림의 거리 띠는 청록 · 노랑 · 주황 · 회색 네 단계다', () => {
  assert.match(css, /\.tfBandOk\{fill:var\(--bdm2\)/);
  assert.match(css, /\.tfBandMid\{fill:var\(--rd-y\)/);
  assert.match(css, /\.tfBandWarn\{fill:var\(--rd-o\)/);
  assert.match(css, /\.tfBandOut\{fill:var\(--bdm4\)/);
  const svg = overviewSvg();
  const i = k => svg.indexOf(`class="${k}"`);
  assert.ok(i('tfBandOk') > 0 && i('tfBandMid') > i('tfBandOk') && i('tfBandWarn') > i('tfBandMid') && i('tfBandOut') > i('tfBandWarn'));
  assert.doesNotMatch(svg, /NaN/);
});
