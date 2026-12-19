// display-pt-samples.test.js — '자리에서 본 모습' 화면 그림의 글꼴 크기(pt) 견본(DEC-253).
// 환산 기준: 16:9 슬라이드(세로 540pt)를 화면에 가득 띄우고, 글자 높이는 한글 한 글자(글꼴 크기의 87%)로 본다.
// 읽히는 거리는 기존 식 그대로다(FV = IH × 200 × %EH). 판정에는 쓰지 않는 표시용 값이다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PT_RULE, PT_SAMPLES, ptToEh, bdmDistance } from '../src/display-calc.js';
import { seatViewSpec } from '../src/display-views.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const g3 = src('display-3d.js'), app = src('display-app.js'), html = src('display.html');
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b}`);

test('① 환산 기준 — 16:9 · 540pt · 한글 글자 높이 87%', () => {
  assert.deepEqual({ ...PT_RULE }, { slidePt: 540, aspect: 16 / 9, glyph: 0.87 });
  assert.deepEqual([...PT_SAMPLES], [44, 32, 24, 18, 14, 10]);
});

test('② 16:9 화면 — 18pt ≈ 2.9% · 24pt ≈ 3.9% · 10pt ≈ 1.6%', () => {
  near(ptToEh(18, 4032, 2268), 2.9); near(ptToEh(24, 4032, 2268), 3.867); near(ptToEh(10, 4032, 2268), 1.611);
  near(ptToEh(24, 1600, 900), ptToEh(24, 4032, 2268), 1e-9);   // 화면 크기가 달라도 16:9 면 비율은 같다
});

test('③ 16:9 가 아닌 화면 — 가로로 길면 그대로, 세로로 길면 슬라이드가 작아져 %EH 도 줄어든다', () => {
  near(ptToEh(24, 8000, 2000), ptToEh(24, 4032, 2268), 1e-9);   // 슬라이드가 세로를 채운다
  near(ptToEh(24, 2000, 2000), ptToEh(24, 4032, 2268) * 9 / 16, 1e-9);
  assert.equal(ptToEh(24, 0, 2000), null); assert.equal(ptToEh(0, 4000, 2000), null);
});

test('④ 3D 에 넘기는 값 — pt 마다 %EH 와 읽히는 최대 거리(기존 BDM 식)', () => {
  const sp = seatViewSpec({ roomW: 6000, roomD: 8000, ceiling: 2700, eye: 1200, near: 2500, far: 6500, seatSpan: 2700, screenW: 4032, screenH: 2268, bottom: 800, nearLimit: 1500 });
  assert.deepEqual(sp.ptSamples.map(s => s.pt), [...PT_SAMPLES]);
  for (const s of sp.ptSamples) { near(s.eh, ptToEh(s.pt, 4032, 2268), 1e-9); near(s.far, bdmDistance(2268, s.eh), 1e-6); }
  near(sp.ptSamples.find(s => s.pt === 18).far / 1000, 13.2, 0.05);
  assert.equal(sp.samples.length, 4, '%EH 견본은 그대로 있다');
});

test('⑤ 화면 그림 — pt 가 기본이고 %EH 로 바꿀 수 있다. 환산은 3D 가 하지 않는다', () => {
  assert.match(g3, /export const SAMPLE_MODES = Object\.freeze\(\['pt', 'eh'\]\);/);
  assert.match(g3, /const byPt = spec\.sampleMode !== 'eh' && Array\.isArray\(spec\.ptSamples\)/);
  assert.match(g3, /spec = \{ \.\.\.spec, sampleMode: sample \};/);
  assert.match(g3, /let sample = 'pt';/);
  assert.match(g3, /function setSample\(next\) \{\n    sample = SAMPLE_MODES\.includes\(next\) \? next : 'pt';/);
  assert.match(g3, /const em = H \* s\.eh \/ 100 \* 100 \/ koH/, '한글 글자 높이가 화면 세로의 s.eh % 가 되게 그린다');
  assert.doesNotMatch(g3, /540|0\.87 \*|PT_RULE|ptToEh/, '환산 규칙은 display-calc.js 에만 있다');
  assert.match(g3, /16:9 슬라이드 전체 화면 기준/);
});

test('⑥ 조작 칸 — 글자 견본: 글꼴 크기(pt) · %EH', () => {
  assert.match(html, /<div class="seg" id="dcSeat3dSample"><button type="button" data-sample="pt" class="on"[^>]*>글꼴 크기\(pt\)<\/button><button type="button" data-sample="eh"[^>]*>%EH<\/button><\/div>/);
  assert.match(app, /seat3d\?\.setSample\(sample\); return;/);
});
