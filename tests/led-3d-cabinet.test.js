// 3D 뷰 LED 화면 — 기술 자료 07절 · 정면 뷰와 같은 모습(DEC-325).
//   LED 는 남색 면 + 왼쪽 위 파란 빛 + 회색 캐비닛 이음선, 사이니지 · 옆 모니터는 예전 화면 그대로.
//   그리기(WebGL · 캔버스)는 브라우저 전용이라, 여기서는 색 · 이음선 자리 · 데이터 연결 · 분기를 지킨다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LED_CAB_COLORS, ledSeamFractions, GL_PALETTE } from '../src/render3d-gl.js';
import { buildGLModel } from '../src/gl-model.js';

const src = readFileSync(new URL('../src/render3d-gl.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('① LED 색은 정면 뷰(07절)와 같다 — 면 #000912 · 이음선 #737373 · 빛 rgba(0,122,255,.28)', () => {
  assert.equal(LED_CAB_COLORS.face, '#000912');
  assert.equal(LED_CAB_COLORS.seam, '#737373');
  assert.equal(LED_CAB_COLORS.glow, '0,122,255');
  assert.equal(LED_CAB_COLORS.glowAlpha, 0.28);
  // 정면 뷰 CSS 에 같은 값이 있다 — 한쪽만 바뀌면 여기서 걸린다.
  assert.ok(css.includes('#000912'));
  assert.ok(css.includes('.rs3Frame:not(.svPanel) .rs3Led{background:#737373}'));
  assert.ok(css.includes('radial-gradient(90% 90% at 35% 30%,rgba(0,122,255,.28),rgba(0,122,255,0))'));
});

test('② 캐비닛 이음선 — 바깥 테두리 없이 안쪽 선만 열 cols-1 · 행 rows-1 개, 고르게', () => {
  assert.deepEqual(ledSeamFractions(4, 4), { x: [0.25, 0.5, 0.75], y: [0.25, 0.5, 0.75] });
  assert.deepEqual(ledSeamFractions(5, 5).x.length, 4);
  assert.deepEqual(ledSeamFractions(1, 1), { x: [], y: [] });
  assert.deepEqual(ledSeamFractions(3, 2), { x: [1 / 3, 2 / 3], y: [0.5] });
  // 잘못된 값은 1장으로 본다(선 없음) — NaN 이 그림을 지우지 않게.
  for (const bad of [0, -2, NaN, null, undefined]) assert.deepEqual(ledSeamFractions(bad, bad), { x: [], y: [] });
});

test('③ buildGLModel — 사이니지 여부와 캐비닛 열 · 행을 렌더러에 넘긴다', () => {
  const base = { space: { W: 10000, H: 3500, D: 10000 }, items: [] };
  const led = { w: 3226, h: 1814, marginW: 3000, mount: 1000, cols: 4, rows: 4, depth: 49.4 };
  const a = buildGLModel({ ...base, led });
  assert.equal(a.led.signage, false);
  assert.equal(a.led.cols, 4);
  assert.equal(a.led.rows, 4);
  const b = buildGLModel({ ...base, led: { ...led, signage: true } });
  assert.equal(b.led.signage, true);
});

test('④ 렌더러 분기 — LED 는 캐비닛 화면, 사이니지 · 옆 모니터 · 사이니지 화면 묶음은 예전 화면', () => {
  // 묶음 화면(ledScreen)만 분기한다. 이미지가 있으면 이미지가 먼저다.
  assert.ok(src.includes('map: ledImg || (led.signage ? shared.screenTex(led.w / led.h)\n      : shared.ledTex(led.cols, led.rows, led.w / led.h))'));
  // 옆 모니터 · 크기가 다른 사이니지 화면(units)은 예전 화면 텍스처를 그대로 쓴다.
  const monitor = src.slice(src.indexOf("mg.name = 'sideMonitor'"), src.indexOf("screen.name = 'sideMonitorScreen'"));
  assert.ok(monitor.includes('shared.screenTex(led.w / led.h)'));
  assert.ok(!monitor.includes('ledTex('));
  const unit = src.slice(src.indexOf('for (const un of units)'), src.indexOf("us.name = 'ledUnitScreen'"));
  assert.ok(unit.includes('shared.screenTex(led.w / led.h)'));
  // 예전 화면 팔레트는 그대로다(사이니지 · 옆 모니터가 쓴다).
  assert.equal(GL_PALETTE.ledCore, '#315fa0');
  assert.equal(GL_PALETTE.ledEdge, '#0b1323');
  // 3D 에는 LED 점 무늬를 넣지 않는다(멀리서 물결무늬가 생긴다).
  const fn = src.slice(src.indexOf('function makeLedCabinetTexture'), src.indexOf('function makeGlowTexture'));
  assert.ok(!/2\.4px|dot|점 무늬를 그/.test(fn.replace('LED 점 무늬는 넣지 않는다', '')));
});

test('⑤ 앱은 사이니지일 때만 signage 를 켠다', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(app.includes('signage: !!svMode,'));
});
