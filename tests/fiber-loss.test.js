// 광 손실 예산 탭(DEC-279) — 계산 모듈과 화면 계약.
// 기준: Extron Fiber Optic Design Guide 5판 45쪽 표 1 · 46쪽 6단계 예시 · 74~76쪽 표준 표.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FIBER_GRADES, WAVELENGTHS, LOSS_RULES, TYPICAL_ATT, GUIDE_EXAMPLE,
  defaultAttenuation, lossBudget, verdictOf, linkLoss, maxLength, measuredDiff,
} from '../src/fiber-loss.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('① 원서 46쪽 예시 6단계 — 예산 9.7 · 광섬유 1.5 · 커넥터 1.5 · 접속 0.1 · 링크 3.1 · 여유 6.6 dB', () => {
  const r = linkLoss(GUIDE_EXAMPLE);
  assert.deepEqual(r.errors, []);
  assert.equal(r.budget, 9.7);
  assert.equal(r.fiber, 1.5);
  assert.equal(r.connLoss, 1.5);
  assert.equal(r.spliceLoss, 0.1);
  assert.equal(r.link, 3.1);
  assert.equal(r.margin, 6.6);
  assert.equal(r.verdict, 'pass');
  assert.equal(r.rxPower, -6.4); // 송신 −3.3 dBm − 링크 3.1 dB
  assert.equal(r.attSource, 'override'); // 예시는 케이블 사양 3.0 dB/km 를 쓴다(표준 최댓값 3.5 가 아님)
});

test('② 표준 최대 감쇠(74~76쪽)와 대표 범위(45쪽 표 1)', () => {
  for (const g of ['OM1', 'OM2', 'OM3', 'OM4', 'OM5']) {
    assert.equal(FIBER_GRADES[g].mode, 'MM', g);
    assert.equal(defaultAttenuation(g, 850), 3.5, g);
    assert.equal(defaultAttenuation(g, 1300), 1.5, g);
    assert.equal(defaultAttenuation(g, 1310), null, g); // 멀티모드에 없는 파장
  }
  assert.equal(defaultAttenuation('OS1', 1310), 1.0);
  assert.equal(defaultAttenuation('OS1', 1550), 1.0);
  assert.equal(defaultAttenuation('OS2', 1310), 0.4);
  assert.equal(defaultAttenuation('OS2', 1550), 0.4);
  assert.equal(defaultAttenuation('OS2', 850), null);
  assert.equal(FIBER_GRADES.OM1.core, 62.5);
  assert.ok(FIBER_GRADES.OM1.legacy && FIBER_GRADES.OM2.legacy && !FIBER_GRADES.OM4.legacy);
  assert.deepEqual([...WAVELENGTHS.MM], [850, 1300]);
  assert.deepEqual([...WAVELENGTHS.SM], [1310, 1550]);
  assert.deepEqual([...TYPICAL_ATT.MM[850]], [3.0, 3.5]);
  assert.deepEqual([...TYPICAL_ATT.SM[1550]], [0.2, 1.0]);
  // 표준 최댓값은 대표 범위의 위쪽 끝을 넘지 않는다(멀티모드 · OS1).
  assert.ok(TYPICAL_ATT.MM[850][1] >= defaultAttenuation('OM4', 850));
  assert.equal(LOSS_RULES.connectorPair.MM, 0.75);
  assert.equal(LOSS_RULES.connectorPair.SM, 0.5);
  assert.equal(LOSS_RULES.splice.fusion, 0.05);
  assert.equal(LOSS_RULES.splice.mechanical, 0.3);
  assert.equal(LOSS_RULES.margin, 3);
});

test('③ 판정 경계 — 3 dB 이상 합격 · 0~3 dB 여유 부족 · 0 dB 미만 불가', () => {
  assert.equal(verdictOf(3), 'pass');
  assert.equal(verdictOf(2.99), 'low');
  assert.equal(verdictOf(0), 'low');
  assert.equal(verdictOf(-0.01), 'fail');
  assert.equal(verdictOf(null), 'invalid');
  // 소수 계산이 경계에서 흔들리지 않는다: 예산 6.1 − 링크 3.1 = 정확히 3.0 → 합격.
  const r = linkLoss({ ...GUIDE_EXAMPLE, budgetMode: 'direct', budgetDb: 6.1 });
  assert.equal(r.margin, 3);
  assert.equal(r.verdict, 'pass');
  assert.equal(r.rxPower, null); // 직접 입력이면 수신 세기를 모른다
  // 같은 장비로 2 km 를 깔면(커넥터 2쌍) 링크 7.6 dB · 여유 2.1 dB → 여유 부족.
  assert.equal(linkLoss({ ...GUIDE_EXAMPLE, lengthM: 2000 }).verdict, 'low');
  assert.equal(linkLoss({ ...GUIDE_EXAMPLE, lengthM: 2000 }).margin, 2.1);
  assert.equal(linkLoss({ ...GUIDE_EXAMPLE, lengthM: 4000 }).verdict, 'fail');
});

test('④ 손실 예산 · 기계식 접속 · 싱글모드 커넥터 손실', () => {
  assert.equal(lossBudget({ txDbm: -3.3, rxDbm: -13 }), 9.7);
  assert.equal(lossBudget({ txDbm: '', rxDbm: -13 }), null);
  assert.equal(lossBudget({ budgetMode: 'direct', budgetDb: '7.4' }), 7.4);
  const r = linkLoss({ grade: 'OS2', wl: 1310, lengthM: 10000, connectors: 4, splices: 3, spliceType: 'mechanical', budgetMode: 'direct', budgetDb: 10 });
  assert.equal(r.fiber, 4);       // 0.4 dB/km × 10 km
  assert.equal(r.connLoss, 2);    // 4쌍 × 0.5 dB
  assert.equal(r.spliceLoss, 0.9); // 3곳 × 0.3 dB
  assert.equal(r.link, 6.9);
  assert.equal(r.margin, 3.1);
  assert.equal(r.verdict, 'pass');
});

test('⑤ 입력이 비거나 잘못되면 판정하지 않는다', () => {
  assert.deepEqual(linkLoss({ ...GUIDE_EXAMPLE, txDbm: '' }).errors, ['budget']);
  assert.equal(linkLoss({ ...GUIDE_EXAMPLE, txDbm: '' }).verdict, 'invalid');
  assert.ok(linkLoss({ ...GUIDE_EXAMPLE, grade: 'OS2', wl: 850 }).errors.includes('wl'));
  assert.ok(linkLoss({ ...GUIDE_EXAMPLE, grade: 'XX' }).errors.includes('grade'));
  assert.ok(linkLoss({ ...GUIDE_EXAMPLE, lengthM: -1 }).errors.includes('length'));
});

test('⑥ 경고 — 장비 최대 거리 초과 · 수신 최대 입력 초과(과입력)', () => {
  assert.deepEqual(linkLoss({ ...GUIDE_EXAMPLE, maxDistM: 400 }).warnings, ['distance']);
  assert.deepEqual(linkLoss({ ...GUIDE_EXAMPLE, maxDistM: 500 }).warnings, []);
  assert.deepEqual(linkLoss({ ...GUIDE_EXAMPLE, rxMaxDbm: -8 }).warnings, ['overload']); // 수신 −6.4 > −8
  assert.deepEqual(linkLoss({ ...GUIDE_EXAMPLE, rxMaxDbm: -6 }).warnings, []);
});

test('⑦ 최대 거리 역산 — 여유 3 dB 를 남기는 길이, 장비 최대 거리와 짧은 쪽', () => {
  // (9.7 − 3 − 1.5 − 0.1) ÷ 3.0 = 1.7 km
  assert.deepEqual(maxLength(GUIDE_EXAMPLE), { byLoss: 1700, byDevice: null, applied: 1700, limit: 'loss' });
  assert.deepEqual(maxLength({ ...GUIDE_EXAMPLE, maxDistM: 400 }), { byLoss: 1700, byDevice: 400, applied: 400, limit: 'device' });
  // OS2 1310 nm 표준 0.4 dB/km: (9.7 − 3 − 1.0 − 0.1) ÷ 0.4 = 14 km (소수 오차로 13,999 m 가 되지 않는다)
  assert.equal(maxLength({ ...GUIDE_EXAMPLE, grade: 'OS2', wl: 1310, attOverride: '' }).byLoss, 14000);
  // 커넥터 · 접속만으로 예산을 다 쓰면 0 m.
  assert.equal(maxLength({ ...GUIDE_EXAMPLE, connectors: 10 }).byLoss, 0);
  // 역산한 길이를 다시 넣으면 여유가 정확히 3 dB 다.
  assert.equal(linkLoss({ ...GUIDE_EXAMPLE, lengthM: 1700 }).margin, 3);
  assert.equal(maxLength({ ...GUIDE_EXAMPLE, txDbm: '' }).applied, null);
});

test('⑧ 측정 비교 — 차이만 낸다(판정 없음)', () => {
  assert.equal(measuredDiff(3.1, 3.6), 0.5);
  assert.equal(measuredDiff(3.1, '2.9'), -0.2);
  assert.equal(measuredDiff(3.1, ''), null);
  assert.equal(measuredDiff(null, 2), null);
});

test('⑨ 화면 계약 — 카드 넷 · 표 자리 · 계산은 모듈만 호출 · 장비 사양과 가격 없음', () => {
  const html = read('../src/fiber.html'), app = read('../src/fiber-app.js'), css = read('../src/fiber.css');
  for (const n of ['01', '02', '03', '04']) {
    assert.match(html, new RegExp(`<section class="card" data-step="${n}">`), n);
    assert.match(html, new RegExp(`data-stepgo="${n}"`), n);
  }
  for (const id of ['fbSegs', 'fbAdd', 'fbReset', 'fbMaxRows', 'fbMeasRows', 'fbGradeRows', 'fbRuleRows', 'fbStepNav']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /<link rel="stylesheet" href="\.\/site-tabs\.css\?v=\d+"\/>/);
  assert.match(html, /<a href="\.\/fiber\.html" class="on" aria-current="page">광 손실 예산<\/a>/);
  assert.match(html, /https:\/\/www\.extron\.com\/article\/fiberopticddgad/);
  // 계산 공식은 fiber-loss.js 한 곳에만 있다 — 화면 스크립트는 손실 상수를 직접 쓰지 않는다.
  assert.match(app, /from '\.\/fiber-loss\.js\?v=\d+'/);
  for (const k of ['0.75', '0.05', '3.5']) assert.ok(!app.includes(k), `fiber-app.js 에 상수 ${k}`);
  // 다른 탭의 저장값을 건드리지 않는다.
  assert.equal([...app.matchAll(/_KEY = '([^']+)'/g)].map(m => m[1]).join(), 'svtled_fiber_v1');
  // 가격 · 통화 표기가 없다.
  assert.doesNotMatch(html + app, /원\)|만원|₩|\$\d|USD|KRW|단가|가격 /);
  // 공용 부품(카드 · 묶음 제목 · 탭)은 새로 정의하지 않는다.
  for (const sel of ['.card{', '.grpTitle{', '.secHead{', '.siteTabs']) assert.ok(!css.includes(sel), sel);
});
