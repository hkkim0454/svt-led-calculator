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
