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
