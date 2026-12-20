// display-screen.test.js — '자리에서 본 모습(3D)'의 화면 그림(DEC-239).
// 발표 장표처럼 꾸민 글자 시험판이다. 바탕은 어두운(기본) · 밝은 두 가지이고, 글자 견본의 크기 규칙은 그대로다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seatViewSpec, EH_SAMPLES } from '../src/display-views.js';
import { bdmDistance } from '../src/display-calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const g3 = read('../src/display-3d.js'), app = read('../src/display-app.js'), html = read('../src/display.html');
const P = { roomW: 8000, roomD: 7000, ceiling: 3000, eye: 1200, near: 2500, far: 5500, seatSpan: 0,
  screenW: 4032, screenH: 2268, bottom: 800, nearLimit: 0 };

test('① 견본마다 읽히는 최대 거리를 spec 이 준다 — BDM 식 그대로(화면 세로 × 200 × %EH)', () => {
  const sp = seatViewSpec(P);
  assert.ok(sp, '기준 입력으로 spec 이 나와야 한다');
  assert.equal(sp.samples.length, EH_SAMPLES.length);
  for (const s of sp.samples) {
    assert.equal(s.far, bdmDistance(P.screenH, s.eh));
    assert.ok(Math.abs(s.far - P.screenH * s.eh * 2) < 1e-6, 'BDM 배수 = %EH × 2');
    assert.ok(Math.abs(s.h - P.screenH * s.eh / 100) < 1e-9, '글자 높이 규칙은 그대로다');
  }
  // 3% → BDM ×6: 2,268 mm 화면이면 13.6 m
  assert.equal((sp.samples.find(s => s.id === 'bdm3').far / 1000).toFixed(1), '13.6');
});

test('② 3D 는 거리를 계산하지 않고 spec 값만 그린다', () => {
  assert.match(g3, /const far = s => \(Number\.isFinite\(s\.far\) \? `\$\{\(s\.far \/ 1000\)\.toFixed\(1\)\} m` : ''\);/);
  const body = g3.slice(g3.indexOf('function screenCanvas'), g3.indexOf('앉은 관객(뒷모습)'));
  assert.doesNotMatch(body, /\* 200|bdmDistance/, '화면 그림 안에서 BDM 식을 다시 쓰지 않는다');
});

test('③ 바탕은 어두운 · 밝은 두 가지이고 기본은 어두운 바탕이다', () => {
  assert.match(g3, /export const SCREEN_TONES = Object\.freeze\(Object\.keys\(SCREEN\)\);/);
  assert.match(g3, /const SCREEN = \{\n  dark: \{[^\n]*label: LABEL_DARK \},\n  light: \{[^\n]*label: LABEL \},\n\};/);
  assert.match(g3, /function screenCanvas\(spec, tone = 'dark', maxW = 2048\)/);
  assert.match(g3, /people = 'show', tone = 'dark', last = null/);
  // 글자 견본이면 바탕(tone)을 따르고, 장표(DEC-293)면 장표가 정한 바탕을 쓴다
  //   DEC-312: 글자 견본은 16:9 판(sample169Canvas)으로 그리고, 그 안에서 screenCanvas 가 바탕(tone)을 따른다
  assert.match(g3, /new THREE\.CanvasTexture\(content === 'sample' \? sample169Canvas\(spec, tone, maxTex\) : slideCanvas\(spec, content, judge, maxTex\)\)/);
  assert.match(g3, /const inner = screenCanvas\(\{ \.\.\.spec, screen: \{ \.\.\.spec\.screen, w: h \* R169 \} \}, tone,/);
  // 어두운 바탕의 이름표 색은 도면의 어두운 화면 색과 같다
  const css = read('../src/display.css');
  // DEC-308: ×5 · ×6 은 신호등형 읽힘 단계 색(--rd-y · --rd-o)을 쓴다
  for (const [k, c, v] of [['bdm2', 'bdm2', '#3FD1BE'], ['bdm25', 'rd-y', '#D9AE0A'], ['bdm3', 'rd-o', '#E8792B'], ['bdm4', 'bdm4', '#A3A8B0']]) {
    assert.match(css, new RegExp(`--${c}:${v}`)); assert.match(g3, new RegExp(`${k}: '${v}'`));
  }
});

test('④ 글자 견본의 크기 규칙은 바탕과 상관없이 같다 — 한글 "한" · 영문 "H" 의 높이 = 화면 세로 × %EH', () => {
  assert.match(g3, /const koH = glyphH\('한', 500\), enH = glyphH\('H', 500\);/);
  assert.match(g3, /const px = H \* s\.eh \/ 100, top = y;/);
  assert.match(g3, /g\.font = `500 \$\{\(px \* 100 \/ unit\)\.toFixed\(1\)\}px \$\{family\}`;/);
  assert.match(g3, /const rows = \[\.\.\.spec\.samples\]\.sort\(\(a, b\) => b\.eh - a\.eh\);/);   // 큰 글자가 위(DEC-243)
  assert.match(g3, /g\.fillText\(`BDM ×\$\{s\.eh \* 2\}`/);
});

test('⑤ 화면 모양에 맞춘다 — 가로로 긴 화면은 두 단, 가로가 좁은 화면은 오른쪽 그림을 뺀다, 그림 폭은 장치 한계 안', () => {
  assert.match(g3, /const groups = ratio > 3 \? \[rows\.slice\(0, 2\), rows\.slice\(2\)\] : \[rows\];/);
  assert.match(g3, /const visW = ratio >= 1\.5 \? Math\.min\(W \* 0\.30, 90 \* u\) : 0/);
  assert.match(g3, /const W = Math\.min\(ratio > 2\.4 \? 4096 : 2048, Math\.max\(1024, maxW\)\)/);
});

test('⑥ 화면 바탕 전환 — 조작 줄의 칸과 연결, 시점은 그대로 둔다', () => {
  assert.match(html, /<div class="seg" id="dcSeat3dScreen"><button type="button" data-screen="dark" class="on">어두운<\/button><button type="button" data-screen="light">밝은<\/button><\/div>/);
  assert.match(app, /const \{ move, preset, tilt, people, screen \} = b\.dataset;/);
  assert.match(app, /seat3d\?\.setScreen\(screen\); return;/);
  assert.match(g3, /function setScreen\(next\) \{\n    tone = SCREEN_TONES\.includes\(next\) \? next : 'dark';\n    if \(!last\) return;\n    const keep = look; update\(last\); look = keep; draw\(\);\n  \}/);
  assert.match(g3, /return \{ ok: true, update, setPeople, setScreen, tilt, getLook,/);
  assert.match(g3, /return \{ ok: false, update\(\) \{\}, reset\(\) \{\}, setPeople\(\) \{\}, setScreen\(\) \{\}, tilt\(\) \{\},/);
  // 글꼴이 늦게 도착해도 화면 그림은 본문 글꼴로 다시 그려진다
  assert.match(g3, /document\.fonts\?\.ready\.then\(\(\) => \{ if \(last\) \{ const keep = look; update\(last\); look = keep; draw\(\); \} \}\);/);
  // 관객 표시 칸은 그대로다
  assert.match(html, /id="dcSeat3dPeople"/);
});
