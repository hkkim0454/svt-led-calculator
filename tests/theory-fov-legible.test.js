// theory-fov-legible.test.js — 편한 시야각 구간은 글자 기준을 우선한다(DEC-289).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basisDistances, widthFactor, diagFactor, FOV_STD, FIGURES } from '../src/theory-figures.js';

const scr = (w, h) => ({ screen: { w, h, pixelKind: 'led', pixelMm: 1.5, title: 't' }, led: { name: 'X', cols: 1, rows: 1, cabW: w, cabH: h } });
const D = (w, h) => basisDistances(scr(w, h));

test('① 시야각 거리는 화면 가로로 잰다 — 16:9 에서는 대각 × 1.2 · 1.63 과 같다', () => {
  const d = D(3225.6, 1814.4);
  assert.ok(Math.abs(d.c40 - d.diag * diagFactor(FOV_STD.thx)) < 1e-9);
  assert.ok(Math.abs(d.c30 - d.diag * diagFactor(FOV_STD.smpte)) < 1e-9);
  assert.equal(widthFactor(40).toFixed(2), '1.37');
  assert.equal(widthFactor(30).toFixed(2), '1.87');
  assert.equal(d.wide, false);
});

test('② 16:9 화면은 구간 전체가 최대 적정 거리 안이다', () => {
  assert.equal(D(3225.6, 1814.4).fov, 'in');
  assert.equal(D(3840, 2160).fov, 'in');
});

test('③ 가로로 긴 화면 — 일부만 안이면 part, 전부 밖이면 out', () => {
  const p = D(5760, 1620), o = D(8640, 1620);
  assert.equal(p.fov, 'part'); assert.ok(p.c40 < p.limit && p.c30 > p.limit);
  assert.equal(o.fov, 'out'); assert.ok(o.c40 >= o.limit);
  assert.equal(o.limit.toFixed(2), '9.72');
  assert.equal(o.wide, true);
});

test('④ 요약 그림 — out 이면 편한 자리 구간을 그리지 않고 이유를 적는다', () => {
  const out = FIGURES.overview(scr(8640, 1620)), inn = FIGURES.overview(scr(3225.6, 1814.4));
  assert.doesNotMatch(out, /tfZoneComfort/);
  assert.match(out, /최대 적정 9\.72 m 보다 멉니다\. 가로로 긴 화면이므로 글자 기준\(①\)을 따릅니다\./);
  assert.match(inn, /tfZoneComfort/);
  assert.doesNotMatch(inn, /tfFovNote/);
});

test('⑤ 요약 그림 — part 이면 최대 적정 거리까지만 그린다', () => {
  const part = FIGURES.overview(scr(5760, 1620));
  assert.match(part, /tfZoneComfort/);
  assert.match(part, /7\.9 ~ 9\.7 m \(글자 한계까지\)/);
});

test('⑥ 05 시야각 그림 — 16:9 는 대각 ×, 그 밖은 화면 가로 × 로 적고 글자 기준을 알린다', () => {
  const key = Object.keys(FIGURES).find(k => /시야각: 화면이 30° 와 40°/.test(FIGURES[k](scr(3225.6, 1814.4))));
  const a = FIGURES[key](scr(3225.6, 1814.4)), b = FIGURES[key](scr(8640, 1620));
  assert.match(a, /대각 × 1\.20 = /); assert.match(a, /이 사이가 주로 앉기 좋은 자리/);
  assert.match(b, /가로 × 1\.37 = 11\.87 m/); assert.match(b, /최대 적정 9\.72 m 밖: 글자 기준 우선/);
  assert.doesNotMatch(b, /tfZoneComfort/); assert.match(a, /tfZoneComfort/);
});

test('⑦ 기술 자료 본문에 예외 설명이 있다', () => {
  const html = readFileSync(new URL('../src/theory.html', import.meta.url), 'utf8');
  assert.match(html, /그때는 글자 기준인 ①을 따릅니다/);
  assert.match(html, /화면 가로 × 1\.37 ~ 1\.87/);
});
