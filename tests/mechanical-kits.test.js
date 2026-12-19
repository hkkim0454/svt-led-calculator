// 기구 키트(Frame Kit · Deco Kit · 설치 지그 · 전원선) · MPF 예비 캐비닛 — 삼성 LED configurator 정합성 (DEC-260).
//   tests/fixtures/samsung-kits.json = 삼성 configurator 'View quantity' 실측(MP012F 240가지 · MM012F 160가지).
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

test('② MM012F 160가지 배열 — 프레임 · 데코 · 예비(5%) · 전원선이 삼성 값과 같다, 지그는 산출하지 않는다', () => {
  const m = model('MM012F');
  assert.equal(FX.cases.MM012F.length, 160);
  for (const [c, r, frame, deco, , spare, p110, p220] of FX.cases.MM012F) {
    const k = mechanicalKits(m, c, r), at = `${c}x${r}`;
    assert.deepEqual(asMap(k.frame), frame, `${at} frame`);
    assert.deepEqual(asMap(k.deco), deco, `${at} deco`);
    assert.equal(k.jig, null, `${at} jig (MMF 지그 = S-Box 대수, 규칙 미확정)`);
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
    assert.equal(k.frameChoice.length, 50, series);
    for (const row of k.frameChoice) assert.match(row, new RegExp(`^[1-${k.frameMax}]{50}$`), series);
    assert.equal(JSON.stringify(k).match(/price/i), null, series);
  }
});

test('⑤ 확인되지 않은 경우는 null — 다른 시리즈 · 50 초과 배열 · 0 배열', () => {
  assert.equal(mechanicalKits(model('IF015R'), 4, 4), null);
  assert.equal(mechanicalKits(model('MP012F'), 0, 3), null);
  const big = mechanicalKits(model('MP012F'), 51, 3);
  assert.equal(big.frame, null);                 // 선택표 범위 밖은 프레임 키트를 산출하지 않는다
  assert.ok(big.deco.length > 0 && big.jig.qty > 0);
  assert.equal(computeConfig(model('IF015R'), 0, 0, { mode: 'manual', cols: 4, rows: 4 }).kits, null);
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
