// 기술 근거 그림(DEC-238) — 그림 숫자가 계산 모듈 상수 · 모델 자료 · 표의 값과 같은지, 자리와 그림이 짝이 맞는지.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FIGURES, ARCMIN_K, BDM_K, HOUSE_EH, FIG_PITCHES, FOV_STD, diagFactor, figLed,
} from '../src/theory-figures.js';
import { VIEW_RULES, BDM_GUIDES } from '../src/display-calc.js';

const html = readFileSync(new URL('../src/theory.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/theory.css', import.meta.url), 'utf8');
const src = readFileSync(new URL('../src/theory-figures.js', import.meta.url), 'utf8');

test('① 그림 여덟 장이 모두 그려지고, 숫자 자리에 NaN · undefined 가 없다', () => {
  assert.equal(Object.keys(FIGURES).length, 8);
  for (const [k, draw] of Object.entries(FIGURES)) {
    const s = draw();
    assert.match(s, /^<svg class="tfSvg" viewBox="0 0 \d+(\.\d)? \d+(\.\d)?"/, k);
    assert.doesNotMatch(s, /NaN|undefined|Infinity/, k);
  }
});

test('② 화면의 그림 자리(data-fig)와 그림 함수가 하나씩 짝이 맞는다 · 핵심 상자는 절마다 하나', () => {
  const keys = [...html.matchAll(/data-fig="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual([...keys].sort(), Object.keys(FIGURES).sort());
  assert.equal((html.match(/class="thKey"/g) || []).length, 10);
  assert.equal((html.match(/class="secHead"/g) || []).length, 10);
  assert.match(html, /<ol class="thFlow">/);
});

test('③ 한 장 요약: 가까운 자리 = 피치 × ledNearK, 먼 자리 = 화면 세로 × 5, 한계 = × farFactor', () => {
  const led = figLed(), s = FIGURES.overview();
  assert.equal(led.model.id, 'MP012F');
  assert.ok(s.includes(`${(led.model.pitch * VIEW_RULES.ledNearK).toFixed(2)} m`), '3.78 m');
  assert.ok(s.includes(`${(led.h / 1000 * BDM_K * HOUSE_EH / 100).toFixed(2)} m`), '9.07 m');
  assert.ok(s.includes(`${(led.h / 1000 * VIEW_RULES.farFactor).toFixed(2)} m`), '10.89 m');
  assert.ok(s.includes('3.78 m') && s.includes('9.07 m') && s.includes('10.89 m'));
});

test('④ BDM 거리 자: 기준선 넷 = BDM_GUIDES (× 4 · 5 · 6 · 8), 색 이름도 같은 id', () => {
  const s = FIGURES.bdmRuler();
  for (const g of BDM_GUIDES) {
    assert.ok(s.includes(`tfMark ${g.id}`), g.id);
    assert.ok(s.includes(`× ${g.eh * BDM_K / 100} · ${g.name}`), g.name);
  }
  assert.ok(s.includes('최대 적정 시청거리') && !s.includes('비추천') && !s.includes('한계'));
});

test('⑤ 피치 막대: 표(thPitchTable)의 1:1 거리 = 피치 × 3,438 ÷ 1000, 사내 선 = 피치 × ledNearK', () => {
  const s = FIGURES.pitchBars();
  for (const p of FIG_PITCHES) assert.ok(s.includes(`${(p * ARCMIN_K / 1000).toFixed(1)} m`), `P${p}`);
  assert.deepEqual(FIG_PITCHES.map(p => (p * ARCMIN_K / 1000).toFixed(1)), ['2.9', '4.3', '5.2', '5.8', '6.9', '8.6', '13.8']);
  assert.equal((s.match(/class="tfHouse"/g) || []).length, FIG_PITCHES.length + 1);   // 막대마다 하나 + 범례
});

test('⑥ 시야각: 대각 × 1.20(THX 40°) · × 1.63(SMPTE 30°), 표의 data-f 와 같다', () => {
  const s = FIGURES.fovTop();
  assert.equal(diagFactor(FOV_STD.thx).toFixed(2), '1.20');
  assert.equal(diagFactor(FOV_STD.smpte).toFixed(2), '1.63');
  assert.ok(s.includes('대각 × 1.20') && s.includes('대각 × 1.63'));
  assert.ok(html.includes('data-f="1.2"') || html.includes('data-f="1.20"'));
  assert.ok(html.includes('data-f="1.626"'));
});

test('⑦ 글자 각도 17.2분 · 1분각 상수 3,438 · 캐비닛 격자 2,560 × 1,440 · 145.7인치', () => {
  assert.equal(Math.round(ARCMIN_K), 3438);
  assert.ok(FIGURES.textAngle().includes('약 17.2분각'));
  assert.ok(FIGURES.arcmin().includes('3,438'));
  const g = FIGURES.cabinetGrid(), led = figLed();
  assert.equal(led.resW, 2560); assert.equal(led.resH, 1440);
  assert.ok(g.includes('2,560 × 1,440 px') && g.includes('145.7인치'));
  assert.equal((g.match(/class="tfCab"/g) || []).length, 16);
});

test('⑧ 그림 모듈에는 색 값이 없고, 그림 스타일은 styles.css 변수만 쓴다', () => {
  assert.doesNotMatch(src.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, ''), /#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  const figCss = css.slice(css.indexOf('DEC-238'));
  assert.doesNotMatch(figCss.replace(/\/\*[\s\S]*?\*\//g, ''), /#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  for (const id of ['bdm2', 'bdm25', 'bdm3', 'bdm4']) assert.ok(figCss.includes(`line.${id}`) || figCss.includes(`.${id}{`), id);
});
