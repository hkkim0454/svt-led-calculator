// 대회의실 기본 배치 — 곡선 4줄 테이블 (DEC-317, 오너 요청 2026-12-20)
//   디자인을 **고르는 순간에만** 기본 배치를 넣고, 다른 여덟 디자인은 옵션을 하나도 건드리지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeOptions, layoutRoom, designOptionDefaults, DESIGN_OPTION_DEFAULTS } from '../src/room-presets.js';
import { ROOM_DESIGNS } from '../src/room-design.js';
import { CAPTURE_CASES, RECOMMEND_V1_OPTIONS } from '../qa/capture-cases.js';

const appSrc = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

test('① 대회의실 기본 배치는 곡선 4줄(V · 추가 열 1 · 곡선 · 한 줄 12석 · 5° · 통로 0)', () => {
  assert.deepEqual({ ...designOptionDefaults('largeConference') },
    { lcLayout: 'curve4', tableShape: 'v', vRows: 1, vCurve: 'curve', vPerRow: 12, vAngle: '5', vAisle: 0 });
});

test('② 다른 여덟 디자인은 기본 배치를 넣지 않는다', () => {
  assert.deepEqual(Object.keys(DESIGN_OPTION_DEFAULTS), ['largeConference']);
  for (const id of Object.keys(ROOM_DESIGNS)) if (id !== 'largeConference') assert.deepEqual(designOptionDefaults(id), {}, id);
});

test('③ 기본 배치에는 개인 모니터 · 프롬프터가 없고 테이블 4줄과 상석이 있다', () => {
  const o = normalizeOptions('meeting', { ...designOptionDefaults('largeConference'), design: 'largeConference' });
  const L = layoutRoom('meeting', o, { W: 14000, D: 14000, design: 'largeConference' });
  const types = (L.items || L).map(it => it.type);
  assert.ok(!types.includes('monitor') && !types.includes('prompter'), '모니터 · 프롬프터가 없다');
  assert.ok(types.filter(t => t === 'table').length > 4, '줄마다 테이블이 놓인다');
  assert.ok(types.filter(t => t === 'chair').length >= 40, '4줄 다자회의 좌석');
});

test('④ 디자인을 고를 때만 넣는다(같은 디자인을 다시 고르면 사람이 바꾼 값을 지킨다)', () => {
  assert.match(appSrc, /function applyDesignDefaults\(prevDesign\) \{\n  if \(designId === prevDesign\) return;/);
  assert.match(appSrc, /addEventListener\('change', \(\) => \{\n  const prevDesign = designId;\n  designId = normalizeDesign\(\$\('#roomDesign'\)\.value, roomTypeId\);\n  applyDesignDefaults\(prevDesign\);/);
});

test('⑤ 기준 촬영 대회의실 2컷은 새 기본 배치로 찍고, Recommendation V1 기준값은 그때의 기준 방으로 잰다', () => {
  for (const id of ['largeconf-interior', 'largeconf-top']) {
    const c = CAPTURE_CASES.find(x => x.id === id);
    for (const [k, v] of Object.entries(designOptionDefaults('largeConference'))) assert.equal(c.options[k], v, `${id} ${k}`);
  }
  assert.equal(RECOMMEND_V1_OPTIONS['largeconf-interior'].tableShape, 'boat');
});

// ── 배치 타입 선택칸 (DEC-318) ──────────────────────────────────────────────
import { LARGE_CONF_LAYOUTS, largeConfLayout, optionsForDesign } from '../src/room-presets.js';

test('⑥ 배치 타입 셋: 곡선 4줄 · 평행 4줄 · 곡선 2줄 — 좌석 수', () => {
  assert.deepEqual(Object.keys(LARGE_CONF_LAYOUTS), ['curve4', 'parallel4', 'curve2']);
  const seats = id => {
    const o = normalizeOptions('meeting', { ...largeConfLayout(id), design: 'largeConference' });
    return (layoutRoom('meeting', o, { W: 14000, D: 14000, design: 'largeConference' }).items).filter(i => i.type === 'chair').length;
  };
  assert.equal(seats('parallel4'), 48, '평행 4줄 = 12 × 4, 상석 없음');
  assert.equal(seats('curve2'), 25, '곡선 2줄 = 12 × 2 + 상석 1');
  assert.ok(seats('curve4') > seats('curve2'));
  assert.deepEqual(largeConfLayout('nope'), {});
});

test('⑦ 배치 타입 칸은 대회의실에만 보이고, 고르면 세부 값을 한 번에 넣는다', () => {
  const has = d => optionsForDesign('meeting', d, normalizeOptions('meeting', {})).some(o => o.key === 'lcLayout');
  assert.ok(has('largeConference'));
  assert.ok(!has('corporateMeeting') && !has('executiveBoardroom'));
  assert.match(appSrc, /el\.dataset\.ropt === 'lcLayout' \? largeConfLayout\(raw\) : \{\}/);
});

// ── 디스플레이 계산기 V자형 배치 타입 (DEC-319) ─────────────────────────────────
test('⑧ 디스플레이 계산기 V자형에도 같은 배치 타입 표를 쓴다(값은 room-presets 한 곳)', async () => {
  const seats = await import('../src/display-led-seats.js');
  assert.deepEqual(seats.LARGE_CONF_LAYOUTS, LARGE_CONF_LAYOUTS, '같은 표를 다시 내보낸다');
  const html = readFileSync(new URL('../src/display.html', import.meta.url), 'utf8');
  const dapp = readFileSync(new URL('../src/display-app.js', import.meta.url), 'utf8');
  assert.match(html, /<select id="dcVType"[^>]*><option value="" selected>직접 설정<\/option><option value="curve4">곡선 4줄<\/option><option value="parallel4">평행 4줄<\/option><option value="curve2">곡선 2줄<\/option><\/select>/);
  assert.match(dapp, /'dcVType'\];/, '저장한다');
  assert.match(dapp, /\$\('#dcVType'\)\.addEventListener\('input', \(\) => \{ setVTypeFields\(\$\('#dcVType'\)\.value\)/);
  assert.match(dapp, /\$\('#dcVType'\)\.value = vTypeOfFields\(\);/, 'LED 설계에서 가져올 때 타입도 맞춘다');
  assert.match(dapp, /syncVType\(\);/, '세부 칸을 바꾸면 직접 설정으로 돌아간다');
  assert.doesNotMatch(dapp, /room-presets/, '디스플레이 앱은 room-presets 를 직접 가져오지 않는다');
});

// ── 배치 타입 비교표 (DEC-322) ───────────────────────────────────────────────
test('⑨ 배치 타입 비교 — 좌석 수 · 맨 뒤 BDM · ×6 넘는 좌석을 같은 seatLayout 으로 센다', async () => {
  const { vTypeCompare, vTypeCompareHtml, seatLayout, meetingVSpan, V_COMPARE_LIMIT } = await import('../src/display-views.js');
  const p = { roomW: 14000, roomD: 14000, near: 2500, far: 12000, seatSpan: 7000, screenH: 1800, vSpanAuto: true };
  const rows = vTypeCompare(p, LARGE_CONF_LAYOUTS);
  assert.deepEqual(rows.map(r => r.id), ['curve4', 'parallel4', 'curve2']);
  for (const r of rows) {
    const o = LARGE_CONF_LAYOUTS[r.id];
    const q = { ...p, layout: 'meetingV', ...o, vAux: 'none' };
    const n = seatLayout({ ...q, seatSpan: meetingVSpan(q) }).chairs.length;
    assert.equal(r.seats, n, `${r.id} 좌석 수는 그림과 같다`);
    assert.ok(Math.abs(r.multiple - r.back / 1800) < 1e-9);
    assert.ok(r.over >= 0 && r.over <= r.seats);
  }
  assert.ok(rows[0].seats > rows[2].seats, '곡선 4줄이 곡선 2줄보다 많다');
  assert.equal(V_COMPARE_LIMIT, 6);
  assert.deepEqual(vTypeCompare({ ...p, screenH: 0 }, LARGE_CONF_LAYOUTS), []);
  const html = vTypeCompareHtml(p, LARGE_CONF_LAYOUTS, { curve4: '곡선 4줄' }, 'curve4');
  assert.match(html, /<tr class="key"><th scope="row">곡선 4줄<\/th>/, '지금 고른 타입을 굵게');
  const dapp = readFileSync(new URL('../src/display-app.js', import.meta.url), 'utf8');
  assert.match(dapp, /\$\('#dcVCompare'\)\.innerHTML = vTypeCompareHtml\(\{ \.\.\.p, seatSpanCap: layoutSeatSpan\(layout, roomW\) \}, LARGE_CONF_LAYOUTS, V_TYPE_LABEL, \$\('#dcVType'\)\.value\)/);
});

// ── 뒤쪽 보조 테이블 (DEC-322) ───────────────────────────────────────────────
import { V_REAR, defaultOptions } from '../src/room-presets.js';
const rearLay = (lay, vRear, W = 14000, D = 14000) =>
  layoutRoom('meeting', normalizeOptions('meeting', { ...largeConfLayout(lay), vRear, design: 'largeConference' }), { W, D, design: 'largeConference' });

test('⑩ 뒤쪽 보조 테이블 — 기본은 끔, 켜면 줄 뒤에 4인용 둘 + 1인석(의자 9 · 테이블 3)', () => {
  assert.equal(defaultOptions('meeting').vRear, false);
  for (const lay of ['curve4', 'parallel4', 'curve2']) {
    const off = rearLay(lay, false), on = rearLay(lay, true);
    const t = L => L.items.filter(i => i.type === 'table').length;
    assert.equal(t(on) - t(off), 3, `${lay} 테이블 3개 추가`);
    const back = Math.max(...off.items.filter(i => i.type === 'chair').map(c => c.z));
    const rear = on.items.filter(i => i.type === 'chair' && i.z > Math.max(...on.items.filter(x => x.type === 'table' && x.w !== V_REAR.tw && x.w !== V_REAR.singleW).map(x => x.z)) + 1500);
    assert.ok(rear.length >= 9, `${lay} 뒤쪽 의자 9석`);
    assert.ok(on.items.every(i => i.type !== 'chair' || i.z <= 14000 - 800 + 1), `${lay} 벽 안쪽`);
    assert.ok(back > 0);
  }
});

test('⑪ 방 폭이 모자라면 보조 테이블을 놓지 않고, 줄도 줄이지 않는다', () => {
  const off = rearLay('curve4', false, 8000, 8000), on = rearLay('curve4', true, 8000, 8000);
  assert.equal(on.items.filter(i => i.type === 'chair').length, off.items.filter(i => i.type === 'chair').length);
  assert.ok(on.notes.some(n => /뒤쪽 보조 테이블을 놓을 자리가 없습니다/.test(n)));
});

// ── 비교표 권장 화면 크기 (DEC-323) ───────────────────────────────────────────
test('⑫ 권장 화면 = 맨 뒤 자리 ÷ 6(세로) · 16:9 가로, 충분하면 표시한다', async () => {
  const { vTypeCompare, vTypeCompareHtml } = await import('../src/display-views.js');
  const p = { roomW: 14000, roomD: 14000, near: 2500, far: 12000, seatSpan: 7000, screenH: 1800, vSpanAuto: true };
  for (const r of vTypeCompare(p, LARGE_CONF_LAYOUTS)) {
    assert.ok(Math.abs(r.needH - r.back / 6) < 1e-9);
    assert.ok(Math.abs(r.needW - r.needH * 16 / 9) < 1e-9);
    assert.equal(r.enough, 1800 >= r.needH - 0.5);
    assert.equal(r.over === 0, r.enough, `${r.id}: ×6 넘는 좌석이 없으면 = 지금 화면으로 충분`);
  }
  const big = vTypeCompare({ ...p, screenH: 2000 }, LARGE_CONF_LAYOUTS);
  assert.ok(big.every(r => r.enough && r.over === 0), '세로 2.0 m 면 맨 뒤 12 m 까지 충분');
  assert.match(vTypeCompareHtml({ ...p, screenH: 2000 }, LARGE_CONF_LAYOUTS), /<th scope="col">권장 화면\(16:9\)<\/th>[\s\S]*3\.56 × 2\.00 m · 지금 화면으로 충분/);
});
