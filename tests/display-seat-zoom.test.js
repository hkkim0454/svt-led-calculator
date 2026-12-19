// display-seat-zoom.test.js — '자리에서 본 모습'의 확대 · 축소(DEC-250).
// LED 설계 3D 뷰와 같은 조작(휠 = 확대/축소, 두 번 누르기 = 되돌리기)을 넣되, 이 화면은 "그 자리에서 글자가 이만큼 보인다"를
// 보여 주는 곳이라 확대한 동안에는 '실제 크기 아님'을 반드시 표시한다. 판정 · 계산과는 무관하다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const g3 = src('display-3d.js'), app = src('display-app.js'), html = src('display.html'), css = src('display.css');

test('① 실제 크기(1)가 기준이다 — 범위 0.6 ~ 4, 1 근처에서는 1 에 붙는다', () => {
  assert.match(g3, /export const ZOOM = \{ min: 0\.6, max: 4, wheel: 0\.0012, snap: 0\.04 \};/);
  assert.match(g3, /zoom = 1, zoomFn = null/);
  assert.match(g3, /if \(Math\.abs\(v - 1\) < ZOOM\.snap\) v = 1;/);
  assert.match(g3, /zoom = v; camera\.zoom = v; camera\.updateProjectionMatrix\(\); draw\(\); zoomFn\?\.\(zoom\);/);
});

test('② 조작 — 휠로 확대/축소(페이지는 스크롤하지 않는다), 두 번 누르면 실제 크기, 손가락 둘로 벌리기', () => {
  assert.match(g3, /\(host\.parentElement \|\| el\)\.addEventListener\('wheel', e => \{[\s\S]*?e\.preventDefault\(\);[\s\S]*?\}, \{ passive: false \}\);/);
  assert.match(g3, /Math\.exp\(-e\.deltaY \* ZOOM\.wheel\)/);
  assert.match(g3, /el\.addEventListener\('dblclick', \(\) => \{ wheelZ = 1; setZoom\(1\); \}\);/);
  assert.match(g3, /pinch\.z \* gap\(\) \/ pinch\.d/);
  assert.match(g3, /if \(!drag \|\| pinch\) return;/, '벌리는 동안에는 고개를 돌리지 않는다');
});

test('③ 처음 시점 버튼은 확대도 되돌린다 · 3D 가 없을 때도 같은 함수가 있다', () => {
  assert.match(g3, /reset\(\) \{ look = \{ yaw: 0, pitch: 0 \}; wheelZ = 1; setZoom\(1\); draw\(\); \}/);
  assert.match(g3, /getZoom\(\) \{ return 1; \}, onZoom\(\) \{\}, resetZoom\(\) \{\}/);
});

test('④ 확대 · 축소한 동안에는 "실제 크기 아님"과 되돌리기 버튼이 보인다', () => {
  assert.match(html, /<div class="dcZoomNote" id="dcZoomNote" role="status" aria-live="polite" hidden><span id="dcZoomTxt"><\/span><button type="button" class="tiny" id="dcZoomReset">실제 크기로<\/button><\/div>/);
  assert.match(app, /seat3d\.onZoom\(drawZoomNote\);/);
  assert.match(app, /\$\('#dcZoomNote'\)\.hidden = off;/);
  assert.match(app, /\$\{z > 1 \? '확대' : '축소'\} ×\$\{fmt\(z, z < 1 \? 2 : 1\)\} · 실제 크기 아님/);
  assert.match(app, /\$\('#dcZoomReset'\)\.addEventListener\('click', \(\) => seat3d\?\.resetZoom\(\)\);/);
  assert.match(css, /\.dcZoomNote\{[^}]*border:1px solid var\(--warn\);color:var\(--warn\)/);
  assert.match(css, /\.dcZoomNote\[hidden\]\{display:none\}/);
});

test('⑤ 확대는 그림만 바꾼다 — 계산 모듈은 확대를 모른다', () => {
  assert.doesNotMatch(src('display-calc.js'), /zoom/i);
  assert.doesNotMatch(src('display-views.js'), /zoom/i);
});
