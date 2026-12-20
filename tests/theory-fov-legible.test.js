// theory-fov-legible.test.js — 편한 시야각은 세로 기준 16:9 영역으로 잰다(DEC-294. DEC-289 의 '글자 한계 밖이면 그리지 않음'을 대체한다).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basisDistances, widthFactor, diagFactor, FOV_STD, FIGURES } from '../src/theory-figures.js';
import { widthBasisMm } from '../src/display-calc.js';

const scr = (w, h) => ({ screen: { w, h, pixelKind: 'led', pixelMm: 1.5, title: 't' }, led: { name: 'X', cols: 1, rows: 1, cabW: w, cabH: h } });
const D = (w, h) => basisDistances(scr(w, h));

test('① 16:9 화면 — 대각 × 1.2 · 1.63 과 같은 거리다(이전과 같음)', () => {
  const d = D(3225.6, 1814.4);
  assert.ok(Math.abs(d.c40 - d.diag * diagFactor(FOV_STD.thx)) < 1e-9);
  assert.ok(Math.abs(d.c30 - d.diag * diagFactor(FOV_STD.smpte)) < 1e-9);
  assert.equal(d.aspect, '169');
});

test('② 가로로 긴 화면 — 디스플레이 계산기와 같은 기준 가로(세로 × 16 ÷ 9)로 잰다', () => {
  const d = D(8640, 1620);
  assert.equal(d.aspect, 'wide');
  assert.equal(d.Wb * 1000, widthBasisMm(8640, 1620));
  assert.equal(d.c40.toFixed(2), '3.96'); assert.equal(d.c30.toFixed(2), '5.37');
  assert.equal((d.c40 / d.H).toFixed(2), '2.44'); assert.equal((d.c30 / d.H).toFixed(2), '3.32');
});

test('③ 어떤 영상비에서도 구간은 권장 시청거리(세로 × 5) 안이다 — 글자 기준과 어긋나지 않는다', () => {
  for (const [w, h] of [[2000, 1500], [3840, 2160], [5760, 1620], [8640, 1620], [11520, 1620], [20000, 1000]]) {
    const d = D(w, h);
    assert.ok(d.c30 < d.far, `${w}×${h}`);
  }
});

test('④ 16:9 보다 좁은 화면은 실제 가로로 잰다', () => {
  const d = D(2000, 1500);
  assert.equal(d.aspect, 'narrow');
  assert.ok(Math.abs(d.c40 - 2 * widthFactor(40)) < 1e-9);
});

test('⑤ 요약 그림 — 가로로 긴 화면도 구간을 그리고 기준을 적는다', () => {
  const wide = FIGURES.overview(scr(8640, 1620)), std = FIGURES.overview(scr(3225.6, 1814.4));
  assert.match(wide, /tfZoneComfort/);
  assert.match(wide, /4\.0 ~ 5\.4 m · 세로 기준 16:9/);
  assert.match(std, /tfZoneComfort/);
  assert.doesNotMatch(std, /세로 기준 16:9/);
});

test('⑥ 05 시야각 그림 — 16:9 는 대각 ×, 가로로 긴 화면은 화면 세로 × 로 적는다', () => {
  const key = Object.keys(FIGURES).find(k => /시야각: 화면이 30° 와 40°/.test(FIGURES[k](scr(3225.6, 1814.4))));
  const a = FIGURES[key](scr(3225.6, 1814.4)), b = FIGURES[key](scr(8640, 1620));
  assert.match(a, /대각 × 1\.20 = /); assert.match(a, /화면 \(위에서 본 모습\)/);
  assert.match(b, />세로 × 2\.44 = 3\.96 m/); assert.match(b, />세로 × 3\.32 = 5\.37 m/);
  assert.match(b, /화면의 16:9 영역 \(위에서 본 모습\)/);
  assert.match(a, /이 사이가 주로 앉기 좋은 자리/); assert.match(b, /이 사이가 주로 앉기 좋은 자리/);
});

test('⑦ 기술 자료 본문에 기준이 적혀 있다', () => {
  const html = readFileSync(new URL('../src/theory.html', import.meta.url), 'utf8');
  assert.match(html, /화면 세로에서 정해지는 16:9 영역으로 잽니다\(화면 세로 × 2\.4 ~ 3\.3\)/);
  assert.match(html, /화면 세로 × 2\.44 ~ 3\.32/);
  assert.doesNotMatch(html, /글자 기준을 우선/);
});
