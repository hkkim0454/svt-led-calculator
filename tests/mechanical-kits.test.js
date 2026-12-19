// 기구 키트(Frame Kit · Deco Kit · 설치 지그 · 전원선) · MPF 예비 캐비닛 — 삼성 LED configurator 정합성 (DEC-260).
//   tests/fixtures/samsung-kits.json = 삼성 configurator 'View quantity' 실측(MP012F 240가지 · MM012F 160가지 ·
//   IF015R-M · IE015A-E 각 240가지, DEC-263).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mechanicalKits, spareCount, bom, computeConfig } from '../src/engine.js';
import { MODELS, MECH_KITS, POWER_GROUP } from '../src/models.js';

const FX = JSON.parse(readFileSync(new URL('./fixtures/samsung-kits.json', import.meta.url), 'utf8'));
const model = id => MODELS.find(m => m.id === id);
const asMap = list => Object.fromEntries((list || []).map(x => [x.part, x.qty]));

test('① MP012F 240가지 배열 — 프레임 · 데코 · 지그 · 예비 · 전원선이 삼성 값과 모두 같다', () => {
  const m = model('MP012F');
  assert.equal(FX.cases.MP012F.length, 240);
  for (const [c, r, frame, deco, jig, spare, p110, p220] of FX.cases.MP012F) {
    const k = mechanicalKits(m, c, r), at = `${c}x${r}`;
    assert.deepEqual(asMap(k.frame), frame, `${at} frame`);
    assert.deepEqual(asMap(k.deco), deco, `${at} deco`);
    assert.equal(k.jig.qty, jig, `${at} jig`);
    assert.equal(spareCount(m.series, c * r), spare, `${at} spare`);
    assert.equal(k.powerCord.qty110, p110, `${at} 110V`);
    assert.equal(k.powerCord.qty220, p220, `${at} 220V`);
  }
});

test('② MM012F 160가지 배열 — 프레임 · 데코 · 지그(= S-Box 대수) · 예비(5%) · 전원선이 삼성 값과 같다', () => {
  // 표본은 MM012F 로 모았다. MM012F 는 판매 안 함으로 삭제했으므로(DEC-269) 같은 시리즈 · 같은 캐비닛 해상도의 MM012F-S 로 대조한다.
  const m = model('MM012FS');
  assert.equal(FX.cases.MM012F.length, 160);
  for (const [c, r, frame, deco, jig, spare, p110, p220] of FX.cases.MM012F) {
    const k = mechanicalKits(m, c, r), at = `${c}x${r}`;
    assert.deepEqual(asMap(k.frame), frame, `${at} frame`);
    assert.deepEqual(asMap(k.deco), deco, `${at} deco`);
    assert.deepEqual(k.jig, { part: 'CY-WJFNGP', qty: jig }, `${at} jig (= S-Box 대수, DEC-261)`);
    assert.equal(spareCount(m.series, c * r), spare, `${at} spare`);
    assert.equal(k.powerCord.qty110, p110, `${at} 110V`);
    assert.equal(k.powerCord.qty220, p220, `${at} 220V`);
  }
});

test('③ 삼성 기준 배열 MP012F 7×6 — 33SWW 6 · 지그 3 · 예비 4(삼성 표)', () => {
  const r = computeConfig(model('MP012F'), 6000, 3400, { mode: 'manual', cols: 7, rows: 6 });
  assert.deepEqual(r.kits.frame, [{ part: 'VG-LFF33SWW', qty: 6 }]);
  assert.deepEqual(r.kits.jig, { part: 'CY-WJFPWP', qty: 3 });
  assert.equal(r.spares, 4);
  const b = bom(model('MP012F'), 42, { cols: 7, rows: 6 });
  assert.equal(b.jitQty, 3);
  assert.equal(b.totalCabinets, 46);
});

test('④ 가격 값은 저장소에 없다 — 선택표는 크기 숫자(1~최대)만 담은 50×50 표', () => {
  for (const [series, k] of Object.entries(MECH_KITS)) {
    assert.equal(JSON.stringify(k).match(/price|"cost"|"sell"/i), null, series);
    if (k.frameRule === 'bands') continue;          // IFR · IEA 는 표 없이 띠 규칙(DEC-263)
    assert.equal(k.frameChoice.length, 50, series);
    for (const row of k.frameChoice) assert.match(row, new RegExp(`^[1-${k.frameMax}]{50}$`), series);
    assert.equal(JSON.stringify(k).match(/price/i), null, series);
  }
});

test('⑤ 확인되지 않은 경우는 null — 다른 시리즈 · 50 초과 배열 · 0 배열', () => {
  assert.equal(mechanicalKits({ ...model('MP012F'), series: 'XX' }, 4, 4), null);   // 규칙이 없는 시리즈
  assert.equal(mechanicalKits(model('MP012F'), 0, 3), null);
  const big = mechanicalKits(model('MP012F'), 51, 3);
  assert.equal(big.frame, null);                 // 선택표 범위 밖은 프레임 키트를 산출하지 않는다
  assert.ok(big.deco.length > 0 && big.jig.qty > 0);
  assert.equal(computeConfig({ ...model('MP012F'), series: 'XX' }, 0, 0, { mode: 'manual', cols: 4, rows: 4 }).kits, null);
});

test('⑥ MPF 예비 캐비닛 — 64대까지 삼성 표, 65대부터 7% 올림, 사용자 비율이 있으면 그 값', () => {
  const s = n => spareCount('MP', n);
  assert.deepEqual([1, 9, 10, 25, 26, 36, 37, 49, 50, 64].map(s), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  assert.deepEqual([65, 72, 100, 144].map(s), [5, 6, 7, 11]);
  assert.equal(spareCount('MP', 42, { spareRate: 0.05 }), 3);
  assert.equal(spareCount('MM', 42), 3);       // MMF 는 5% 그대로
});

test('⑦ 전원선 묶음 표는 판매 · 등록된 MPF · MMF 모델을 모두 덮는다', () => {
  for (const m of MODELS.filter(x => x.series === 'MP' || x.series === 'MM')) assert.ok(POWER_GROUP[m.id], m.id);
});

test('⑧ 견적 — 가격표에 kits 칸이 있으면 키트 줄이 생기고, 단가 없는 품번은 미설정(—)으로 남는다 (DEC-261)', async () => {
  const { computeQuote } = await import('../src/engine.js');
  const m = model('MP012F');
  const r = computeConfig(m, 6000, 3400, { mode: 'manual', cols: 7, rows: 6 });
  const base = { panels: { MP012F: { cost: 1, sell: 2 } }, sbox: {} };
  // 옛 가격표(kits 없음): 키트 줄 없음
  assert.equal(computeQuote(m, r, base).lines.some(l => /키트|지그/.test(l.label)), false);
  // kits 칸 + 프레임 단가만: 프레임은 금액, 데코 · 지그는 미설정, 전원선은 단가가 없으니 줄 없음
  const q = computeQuote(m, r, { ...base, kits: { 'VG-LFF33SWW': { cost: 100, sell: 150 } } });
  const f = q.lines.find(l => l.label === '프레임 키트 · VG-LFF33SWW');
  assert.deepEqual([f.qty, f.cost, f.sell], [6, 600, 900]);
  assert.equal(q.lines.find(l => l.label === '설치 지그 · CY-WJFPWP').unitCost, null);
  assert.ok(q.lines.some(l => l.label.startsWith('데코 키트')));
  assert.equal(q.lines.some(l => l.label.startsWith('전원선')), false);
  assert.equal(q.incomplete, true);
  // 전원선 키트는 제품 기본 포함 — 단가를 넣어도 견적 줄을 만들지 않는다 (DEC-267)
  const q2 = computeQuote(m, r, { ...base, kits: { 'VG-WR00PKIT': { cost: 10, sell: 20 } } });
  assert.equal(q2.lines.some(l => l.label.startsWith('전원선')), false);
});

for (const id of ['IF015RM', 'IE015AE']) {
  test(`⑨ ${id} 240가지 배열 — 프레임 키트 · 지그(CY-LJRNLS = S-Box 대수)가 삼성 값과 같고, 데코 · 전원선 키트는 없다 (DEC-263)`, () => {
    const m = model(id);
    assert.equal(FX.cases[id].length, 240);
    for (const [c, r, frame, , jig] of FX.cases[id]) {
      const k = mechanicalKits(m, c, r), at = `${c}x${r}`;
      assert.deepEqual(asMap(k.frame), frame, `${at} frame`);
      assert.deepEqual(k.jig, { part: 'CY-LJRNLS', qty: jig }, `${at} jig`);
      assert.equal(k.deco, null, `${at} deco`);
      assert.equal(k.powerCord, null, `${at} power`);
    }
  });
}

test('⑩ IFR · IEA 네 시리즈(IF · IFM · IE · IEE)가 같은 띠 규칙을 쓴다 — 4×4 = 44FWL 1 · 10×6 = 84FWL 1 · 52FWL 2 … (DEC-263)', () => {
  for (const s of ['IF', 'IFM', 'IE', 'IEE']) assert.equal(MECH_KITS[s].frameRule, 'bands', s);
  for (const id of ['IF015RM', 'IE015AE']) {
    assert.deepEqual(asMap(mechanicalKits(model(id), 4, 4).frame), { 'VG-LFR44FWL': 1 }, id);
  }
  // 1×1 만 SWL, 나머지는 FWL
  assert.deepEqual(asMap(mechanicalKits(model('IF015RM'), 1, 1).frame), { 'VG-LFR11SWL': 1 });
  const k = computeConfig(model('IF015RM'), 0, 0, { mode: 'manual', cols: 7, rows: 5 }).kits;
  assert.ok(k && k.frame.length > 0 && k.deco === null && k.jig.part === 'CY-LJRNLS');
});

test('⑪ IFR · IEA 견적 — 데코 · 전원선 줄 없이 프레임 키트 · 지그 줄만 생긴다 (DEC-263)', async () => {
  const { computeQuote } = await import('../src/engine.js');
  const cfg = computeConfig(model('IF015RM'), 0, 0, { mode: 'manual', cols: 4, rows: 4 });
  const q = computeQuote(model('IF015RM'), cfg, { kits: { 'VG-LFR44FWL': { cost: 10, sell: 20 } } }, {});
  const names = q.lines.map(l => l.label);
  assert.ok(names.some(n => /프레임 키트 · VG-LFR44FWL/.test(n)), names.join('|'));
  assert.ok(names.some(n => /설치 지그 · CY-LJRNLS/.test(n)));
  assert.ok(!names.some(n => /데코 키트|전원선 키트/.test(n)));
});

test('⑫ 07 산출 스펙에는 전원선 키트 줄이 없다 — 수량 계산은 견적용으로 engine 에 남는다 (DEC-265)', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /k: '전원선 키트'/);
  assert.ok(mechanicalKits(model('MP012F'), 7, 6).powerCord.qty220 > 0);
});

test('⑫ 견적 키트 줄에 "삼성 규칙" 표기를 붙이지 않는다 (DEC-277)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/engine.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /kit\('[^']+', [^)]*'삼성 규칙'\)/);
});
