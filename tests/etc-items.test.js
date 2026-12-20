// 기타 품목(배관 · 배선 등) — 품목별 '수량 × 단가' + 비율 품목 (DEC-273)
// 숫자는 시험용 값이며 실제 단가가 아니다(가격 정보는 저장소에 두지 않는다).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { etcItemLines, computeConfig, computeQuote } from '../src/engine.js';
import { MODELS } from '../src/models.js';

const ITEMS = [
  { id: 'lan', name: 'S/FTP CAT6A Cable', spec: '10GXE02', unit: 'M', cost: 10, sell: 12, defaultQty: 150 },
  { id: 'conduit', name: 'Flexible Conduit', spec: '28㎜', unit: '10M', cost: 100, sell: 130, labor: { cost: 50, sell: 60 }, defaultQty: 0, tag: '배관' },
  { id: 'conduitEtc', name: '배관 기타자재', pct: 20, of: '배관' },
  { id: 'misc', name: '잡자재비', pct: 2, of: 'etc' },
];
const find = (r, re) => r.lines.find(l => re.test(l.label));

test('① 수량 품목 — 처음 수량(defaultQty)으로 줄을 만들고, 수량 0 이면 줄이 없다', () => {
  const r = etcItemLines(ITEMS, {});
  const lan = find(r, /CAT6A/);
  assert.equal(lan.qty, 150); assert.equal(lan.unit, 'M');
  assert.equal(lan.unitCost, 10); assert.equal(lan.unitSell, 12);
  assert.equal(find(r, /Conduit/), undefined);
  assert.equal(find(r, /배관 기타자재/), undefined);   // 배관 묶음 재료비가 0 → 줄 없음
  assert.equal(find(r, /잡자재비/).unitCost, 150 * 10 * 0.02);
});

test('② 입력한 수량이 처음 수량보다 우선 · 노무비는 단가에 더하고 laborCost 로 모은다', () => {
  const r = etcItemLines(ITEMS, { lan: 300, conduit: 3 });
  assert.equal(find(r, /CAT6A/).qty, 300);
  const c = find(r, /Conduit/);
  assert.equal(c.unitCost, 150); assert.equal(c.unitSell, 190);
  assert.equal(r.laborCost, 3 * 50);
});

test('③ 비율 품목 — 배관 기타자재 = 배관 재료비 × 20%, 잡자재비 = 기타 재료비 전체 × 2% (노무비 제외)', () => {
  const r = etcItemLines(ITEMS, { lan: 100, conduit: 3 });
  const ce = find(r, /배관 기타자재/);
  assert.equal(ce.unitCost, 300 * 0.2); assert.equal(ce.unitSell, 390 * 0.2);
  const m = find(r, /잡자재비/);
  assert.equal(m.unitCost, (1000 + 300) * 0.02);
  assert.equal(m.unitSell, (1200 + 390) * 0.02);
});

test('④ 단가가 없는 품목은 미설정(null) — 비율 기준에서는 0 으로 본다', () => {
  const r = etcItemLines([{ id: 'x', name: 'X', unit: 'EA', cost: null, sell: 5, defaultQty: 2 }, { id: 'm', name: '잡자재비', pct: 2, of: 'etc' }], {});
  assert.equal(find(r, /^X/).unitCost, null);
  assert.equal(find(r, /잡자재비/).unitCost, 0);
  assert.deepEqual(etcItemLines(undefined), { lines: [], laborCost: 0 });
});

test('⑤ 견적에 들어가고, 품목 노무비가 간접비의 노무비 기준에 더해진다', () => {
  const m = MODELS.find(x => x.id === 'MP012F');
  const cfg = computeConfig(m, 0, 0, { mode: 'manual', cols: 4, rows: 4 });
  const ind = { items: [{ name: '간접노무비', base: 'labor', pct: 10 }] };
  const q0 = computeQuote(m, cfg, { indirect: ind }, {});
  const q1 = computeQuote(m, cfg, { indirect: ind, etcItems: ITEMS }, { etcQty: { conduit: 3 } });
  assert.ok(q1.lines.some(l => /CAT6A/.test(l.label)));
  assert.equal(q1.indirect.lines[0].base - q0.indirect.lines[0].base, 3 * 50);
});

test('⑥ 화면 연결 — 07 카드에 기타 품목 칸(#etcItems)이 있고, 수량은 구성 저장 · 복원에 들어간다', () => {
  const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.match(html, /id="etcItems"/);
  assert.match(app, /etcQty: \{ \.\.\.etcQty \}/);
  assert.match(app, /computeQuote\(m, r, PRICES, \{ etc, etcQty,/);
  const ex = readFileSync(new URL('../src/prices.example.js', import.meta.url), 'utf8');
  assert.match(ex, /etcItems:/);
  assert.match(ex, /10GXE02/);
});

test('⑦ 광케이블 자동 수량 — auto: gbic 품목은 Gbic 세트 수 × 1본, 직접 넣은 수량이 우선 (DEC-274)', () => {
  const om3 = [{ id: 'om3', name: '브레이크아웃 광케이블', spec: 'OM3 2C 20M', unit: 'EA', cost: 60, sell: 90, auto: 'gbic' }];
  const a = etcItemLines(om3, {}, { gbic: 4 }).lines[0];
  assert.equal(a.qty, 4);
  assert.match(a.note, /Gbic 4세트 × 1본 자동/);
  assert.equal(etcItemLines(om3, { om3: 6 }, { gbic: 4 }).lines[0].qty, 6);
  assert.equal(etcItemLines(om3, {}, { gbic: 0 }).lines.length, 0);   // 광 전송이 아니면 줄 없음
});

test('⑧ 견적에서 Gbic 세트 수를 그대로 쓴다 — CS4B(MPF)는 줄이 생기고, CS4F(IFR-M)는 생기지 않는다', () => {
  const om3 = [{ id: 'om3', name: '브레이크아웃 광케이블', unit: 'EA', cost: 60, sell: 90, auto: 'gbic' }];
  const mp = MODELS.find(x => x.id === 'MP012F');
  const c1 = computeConfig(mp, 0, 0, { mode: 'manual', cols: 6, rows: 6 });
  assert.ok(c1.gbic > 0);
  const l = computeQuote(mp, c1, { etcItems: om3 }, {}).lines.find(x => /광케이블/.test(x.label));
  assert.equal(l.qty, c1.gbic);
  const ifr = MODELS.find(x => x.id === 'IF015RM');
  const c2 = computeConfig(ifr, 0, 0, { mode: 'manual', cols: 9, rows: 3 });
  assert.equal(computeQuote(ifr, c2, { etcItems: om3 }, {}).lines.some(x => /광케이블/.test(x.label)), false);
});

test('⑨ 적용 제품군 — series 를 적은 품목은 그 제품군 모델에서만 줄이 생긴다 (DEC-275)', () => {
  const items = [
    { id: 'lan', name: 'LAN', unit: '10M', cost: 1, sell: 2, defaultQty: 15, series: ['IFM', 'IEE'] },
    { id: 'pipe', name: 'Conduit', unit: '10M', cost: 1, sell: 2, defaultQty: 3 },
  ];
  const names = series => etcItemLines(items, {}, { series }).lines.map(l => l.label);
  assert.deepEqual(names('IFM'), ['LAN', 'Conduit']);
  assert.deepEqual(names('MP'), ['Conduit']);
  assert.deepEqual(names(undefined), ['LAN', 'Conduit']);   // 제품군을 모르면 제한하지 않는다
  const mp = MODELS.find(x => x.id === 'MP012F');
  const c = computeConfig(mp, 0, 0, { mode: 'manual', cols: 4, rows: 4 });
  assert.equal(computeQuote(mp, c, { etcItems: items }, {}).lines.some(l => l.label === 'LAN'), false);
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.match(app, /filter\(it => etcItemApplies\(it, series\)\)/);
});

test('⑩ 견적 수량 칸 — 길이 묶음 단위(10M)는 "10m × 3 (30m)" 로 표시 (DEC-285)', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const i = app.indexOf('function qtyCell(');
  assert.ok(i > 0);
  const body = app.slice(i, app.indexOf('\n}\n', i) + 2);
  const qtyCell = new Function('esc', `${body}; return qtyCell;`)(s => String(s));
  assert.equal(qtyCell(3, '10M'), '10m × 3 (30m)');
  assert.equal(qtyCell(15, '10M'), '10m × 15 (150m)');
  assert.equal(qtyCell(2, 'EA'), '2 EA');
  assert.equal(qtyCell(1, '10EA'), '10EA × 1 (10EA)');
  assert.equal(qtyCell(3, '10EA'), '10EA × 3 (30EA)');
  assert.match(app, /<td>\$\{qtyCell\(l\.qty, l\.unit\)\}<\/td>/);
});
