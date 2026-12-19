// display-seat-clear.test.js — '자리에서 본 모습'에서 화면을 가리는 것 줄이기(DEC-245).
// ② 작은 평면도: 살짝 비치게 하고, 접고 펼 수 있다(좁은 화면은 접힌 채로 시작).
// ④ 앉은 관객 '보임': 내 자리와 화면 가운데 사이에서 시선을 가리는 사람만 옅게 그린다. 판정 · 계산과는 무관한 표시 규칙이다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seatViewSpec, SIGHT_BLOCK_HALF, SEAT3D } from '../src/display-views.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const g3 = src('display-3d.js'), app = src('display-app.js'), html = src('display.html'), css = src('display.css');
const P = { roomW: 8000, roomD: 7000, ceiling: 3000, eye: 1200, near: 2500, far: 5500, seatSpan: 6000,
  screenW: 4032, screenH: 2268, bottom: 800, nearLimit: 0 };

test('① 맨 뒷줄 가운데 — 같은 열의 앞사람만 block 이고, 옆 열과 내 줄은 아니다', () => {
  const sp = seatViewSpec(P), blk = sp.viewers.filter(v => v.block);
  assert.ok(blk.length >= 1, '앞줄이 있으면 가리는 사람이 있다');
  for (const v of blk) { assert.ok(v.z < sp.seat.d, '나보다 화면 쪽'); assert.ok(Math.abs(v.x) < SIGHT_BLOCK_HALF, `가운데 열: ${v.x}`); }
  assert.ok(sp.viewers.some(v => !v.block), '나머지는 그대로');
  assert.ok(sp.viewers.filter(v => Math.abs(v.z - sp.seat.d) < 1).every(v => !v.block), '같은 줄은 가리지 않는다');
  assert.ok(SIGHT_BLOCK_HALF > SEAT3D.seatPitch / 2 && SIGHT_BLOCK_HALF < SEAT3D.seatPitch, '한 열만 잡는 폭(의자 간격의 절반 ~ 한 칸)');
});

test('② 맨 앞줄에 앉으면 가리는 사람이 없다 · 옆자리에 앉으면 화면 가운데로 가는 선 위의 사람만 잡는다', () => {
  const front = seatViewSpec({ ...P, pick: { x: 0, d: P.near } });
  assert.equal(front.viewers.filter(v => v.block).length, 0);
  const sp0 = seatViewSpec(P), xs = [...new Set(sp0.chairs.map(c => c.x))].sort((a, b) => a - b);
  const side = seatViewSpec({ ...P, pick: { x: xs[0], d: P.far } });
  for (const v of side.viewers.filter(v => v.block)) {
    const onLine = side.seat.x * v.z / side.seat.d;      // 그 깊이에서 시선이 지나는 가로 위치
    assert.ok(Math.abs(v.x - onLine) < SIGHT_BLOCK_HALF);
  }
  assert.ok(side.viewers.every(v => v.block === undefined || v.block === true), 'block 은 참일 때만 붙는다');
});

test('③ 3D 는 spec 의 block 만 본다 — 보임일 때만 옅게, 반투명 · 숨김의 동작은 그대로', () => {
  assert.match(g3, /const faint = people === 'show' \? spec\.viewers\.filter\(v => v\.block\)\.sort\(\(a, b\) => dist\(a\) - dist\(b\)\) : \[\];/);
  assert.match(g3, /world\.add\(viewerMeshes\(faint, spec\.viewerBody, true\)\);/);
  assert.match(g3, /world\.add\(viewerMeshes\(list, spec\.viewerBody, people === 'ghost'\)\);/);
  assert.doesNotMatch(g3, /SIGHT_BLOCK_HALF/);          // 규칙은 display-views.js 한 곳에만
});

test('④ 작은 평면도 — 살짝 비치고(올리면 또렷), 접는 버튼이 있고, 좁은 화면은 접힌 채로 시작한다', () => {
  assert.match(css, /\.dcMiniPlan\{position:absolute;right:10px;bottom:10px;[^}]*opacity:\.8;transition:opacity \.15s\}/);
  assert.match(css, /\.dcMiniPlan:hover\{opacity:1\}/);
  assert.match(css, /\.dcSeat3dWrap\.miniOff \.dcMiniPlan\{display:none\}/);
  assert.match(css, /\.dcSeat3dWrap\.miniOff \.dcMiniFold\{right:10px\}/);
  assert.match(css, /\.dcMiniPlan:empty \+ \.dcMiniFold\{display:none\}/);      // 3D 가 없으면 버튼도 없다
  assert.match(html, /id="dcMiniPlan"[^>]*><\/div><button type="button" class="dcMiniFold" id="dcMiniFold" aria-controls="dcMiniPlan" aria-expanded="true">평면도 접기<\/button>/);   // 바로 뒤에는 확대 표시(DEC-250)가 온다 — 평면도와 버튼이 붙어 있는 것만 지킨다
  assert.match(app, /setMiniFold\(window\.matchMedia\?\.\('\(max-width: 640px\)'\)\.matches \?\? false\);/);
  assert.match(app, /b\.textContent = off \? '평면도 보기' : '평면도 접기'; b\.setAttribute\('aria-expanded', String\(!off\)\);/);
  const fn = app.slice(app.indexOf('function setMiniFold'), app.indexOf('// 작은 평면도를 누르면'));
  assert.doesNotMatch(fn, /localStorage/);              // 고른 상태는 저장하지 않는다
});
