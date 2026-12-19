// 설치 인건비 — 제품군(series)별 ㎡단가 (DEC-272)
// 가격표 install.bySeries[series] 가 있으면 그 값을 쓰고, 없으면 공통 단가를 쓴다.
// 숫자는 시험용 값이며 실제 단가가 아니다(가격 정보는 저장소에 두지 않는다).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeConfig, computeQuote, installRates } from '../src/engine.js';
import { MODELS } from '../src/models.js';

const model = id => MODELS.find(m => m.id === id);
const INSTALL = {
  costPerM2: 100, sellPerM2: 150, highWorkMultiplier: 1.2,
  bySeries: {
    IFM: { costPerM2: 300, sellPerM2: 360 },
    MP: { costPerM2: 200, sellPerM2: 240, highWorkMultiplier: 1 },
    MM: { costPerM2: 250 },
  },
};
const line = (id, opts = {}) => {
  const m = model(id);
  const cfg = computeConfig(m, 0, 0, { mode: 'manual', cols: 4, rows: 4 });
  const q = computeQuote(m, cfg, { install: INSTALL }, opts);
  return { cfg, l: q.lines.find(x => /^설치 인건비/.test(x.label)), q };
};

test('① 제품군 단가가 있으면 그 값을 쓴다 — IFR-M 은 IFM 단가', () => {
  const { cfg, l, q } = line('IF015RM');
  assert.equal(l.qty, cfg.areaM2);
  assert.equal(l.unitCost, 300);
  assert.equal(l.unitSell, 360);
  assert.equal(l.unitCost * l.qty, cfg.areaM2 * 300);
  assert.ok(q.lines.length > 0);
});

test('② 제품군 단가가 없는 제품군(IEA-E)은 공통 단가를 쓴다', () => {
  const { l } = line('IE015AE');
  assert.equal(l.unitCost, 100);
  assert.equal(l.unitSell, 150);
});

test('③ 제품군 항목의 빈 값은 공통 단가로 채우지 않는다 — MMF 견적 단가는 미설정(null)', () => {
  const { l } = line('MM012FS');
  assert.equal(l.unitCost, 250);
  assert.equal(l.unitSell, null);
});

test('④ 고소작업 할증 — 제품군 배수가 있으면 그 값, 없으면 공통 배수', () => {
  assert.equal(line('MP012F', { highWork: true }).l.unitCost, 200);          // MP 배수 1 → 할증 없음
  assert.doesNotMatch(line('MP012F', { highWork: true }).l.label, /고소작업/);
  const f = line('IF015RM', { highWork: true }).l;
  assert.equal(f.unitCost, 300 * 1.2);
  assert.match(f.label, /고소작업/);
});

test('⑤ bySeries 가 없는 기존 가격표는 예전과 똑같이 계산된다', () => {
  const m = model('IF015RM');
  const cfg = computeConfig(m, 0, 0, { mode: 'manual', cols: 4, rows: 4 });
  const q = computeQuote(m, cfg, { install: { costPerM2: 100, sellPerM2: 150 } }, {});
  const l = q.lines.find(x => /^설치 인건비/.test(x.label));
  assert.equal(l.unitCost, 100);
  assert.equal(l.unitSell, 150);
  assert.equal(installRates(null, 'MP'), null);
  assert.deepEqual(installRates({ costPerM2: 1 }, undefined), { costPerM2: 1, sellPerM2: null, highWorkMultiplier: null, series: null });
});

test('⑥ 모든 모델의 제품군 코드는 MP · MM · IFM · IEE 중 하나 — 가격표 예시 설명과 같다', () => {
  for (const m of MODELS) assert.ok(['MP', 'MM', 'IFM', 'IEE'].includes(m.series), m.id);
  const ex = readFileSync(new URL('../src/prices.example.js', import.meta.url), 'utf8');
  for (const s of ['MP', 'MM', 'IFM', 'IEE']) assert.match(ex, new RegExp(`'${s}'`));
});
