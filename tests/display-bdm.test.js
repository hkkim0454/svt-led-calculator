// 디스플레이 계산기 — 상단 보기의 BDM 기준선과 수치 표. (오너 요청 2026-12-18 '보기 판정이 이렇게 BDM 몇인지 표기되면 좋을듯해',
//   'ADM 기준치는 없어도 될거 같아 BDM 만 활용해줘', '×6 은 최대 시청거리 마지노선이라 비추천 말은 좀 그래', DEC-216)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VIEW_RULES, screenFromInches, defaultSeatSpan, BDM_GUIDES, bdmDistance, bdmGuides, seatBdm, nearLimitMm }
  from '../src/display-calc.js';
import { planViewSvg, bdmTableHtml } from '../src/display-views.js';
import { bdmFarViewerM } from '../src/engine.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const s65 = screenFromInches(65);
const NL = nearLimitMm({ kind: 'lcd', pixelMm: s65.h / 2160 });     // 65인치 4K 의 가장 가까운 자리 한계 1.29m (DEC-227)
const P = { roomW: 5100, roomD: 5000, ceiling: 2700, screenW: s65.w, screenH: s65.h, bottom: 900,
  near: 1800, far: 4500, eye: 1200, seatSpan: defaultSeatSpan(5100), pick: null, nearLimit: NL };
const texts = svg => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);

test('① BDM 기준선 넷 — 오너 자료의 %EH 2 · 2.5 · 3 · 4 = 화면 세로 × 4 · 5 · 6 · 8, LED 설계 엔진과 같은 식', () => {
  assert.deepEqual(BDM_GUIDES.map(g => g.eh), [2, 2.5, 3, 4]);
  const gs = bdmGuides({ screenH: s65.h });
  assert.deepEqual(gs.map(g => g.factor), [4, 5, 6, 8]);
  for (const g of gs) {
    assert.ok(Math.abs(g.d - bdmFarViewerM(s65.h, g.eh) * 1000) < 1e-6, `${g.id} 가 engine.js 와 다르다`);
    assert.ok(Math.abs(g.d - s65.h * g.factor) < 1e-6);
  }
  // 오너 자료 표: 65인치(세로 832mm) → 3,328 · 4,160 · 4,992 · 6,656mm
  assert.deepEqual([2, 2.5, 3, 4].map(eh => Math.round(bdmDistance(832, eh))), [3328, 4160, 4992, 6656]);
});

test('② 이름 — × 5 는 권장(추천 기준), × 6 은 최대 적정 시청거리(굵은 선 하나, DEC-240), 비추천이라는 말은 쓰지 않는다', () => {
  const by = Object.fromEntries(bdmGuides({ screenH: 1000 }).map(g => [g.id, g]));
  assert.equal(by.bdm25.name, '권장 시청거리(추천 기준)');
  assert.equal(by.bdm3.name, '최대 적정 시청거리');
  assert.equal(by.bdm4.name, '큰 글씨 전용 · 권장하지 않음', '× 6 을 넘는 배치는 권장하지 않는다(오너, DEC-240)');
  assert.deepEqual(Object.values(by).filter(g => g.key).map(g => g.id), ['bdm3']);
  assert.equal(by.bdm3.factor, VIEW_RULES.farFactor, '굵은 선은 판정 기준(가장 먼 자리 ≤ 화면 높이 × 6)과 같은 선이다');
  const src = read('../src/display-calc.js') + read('../src/display-views.js');
  assert.doesNotMatch(src, /비\s*추천/);
});

test('③ 판정 기준은 그대로이고 ADM 은 넣지 않는다', () => {
  assert.equal(VIEW_RULES.farFactor, 6);
  assert.equal(VIEW_RULES.nearArcMin, 3438); assert.equal(VIEW_RULES.ledNearK, 8 * 0.3048);    // 가까운 자리는 DEC-227 에서 픽셀 기준으로, DEC-281 에서 삼성 Insights '1 mm = 8 ft' 로 바꿨다
  const calc = read('../src/display-calc.js');
  const block = calc.slice(calc.indexOf('// ── BDM 시청거리 기준선'));
  assert.doesNotMatch(block, /3438|3,438/);
  assert.doesNotMatch(read('../src/display-views.js') + read('../src/display-app.js'), /ADM/);
});

test('④ 자리 하나 — 화면 세로의 몇 배인지, 읽히는 글자 %EH 는 BDM 식을 거꾸로 푼 값', () => {
  const b = seatBdm({ d: 1800, screenH: s65.h });
  assert.ok(Math.abs(b.multiple - 1800 / s65.h) < 1e-9);
  assert.ok(Math.abs(bdmDistance(s65.h, b.ehPercent) - 1800) < 1e-6);
  assert.ok(Math.abs(seatBdm({ d: 5000, screenH: 1000 }).ehPercent - 2.5) < 1e-9);   // × 5 = 2.5%
  assert.equal(seatBdm({ d: 0, screenH: 1000 }), null);
  assert.equal(seatBdm({ d: 1000, screenH: 0 }), null);
});

test('⑤ 상단 보기 — 방 안의 기준선만 긋고, 거리선마다 BDM 배수를 적으며, 줄 글자와 겹치는 이름표는 생략한다', () => {
  const svg = planViewSvg(P), t = texts(svg);
  assert.equal((svg.match(/class="dvBdm bdm[0-9]+( key)?"/g) || []).length, 3);   // 3.24 · 4.05 · 4.86 (6.48 은 방 밖)
  assert.equal((svg.match(/class="dvBdm bdm3 key"/g) || []).length, 1);
  assert.ok(t.includes('BDM ×4 최적') && t.includes('BDM ×5 권장'));
  assert.ok(!t.some(x => x.startsWith('BDM ×6')), '× 6 선(4.86)은 맨 뒷줄(4.50)의 끝자리 각도와 겹쳐 이름표를 생략한다');
  for (const v of ['3.24', '4.05', '4.86', '2% EH', '2.5% EH', '3% EH', '1.80', '4.50', 'BDM ×2.2', 'BDM ×5.6']) {
    assert.ok(t.includes(v), `${v} 이(가) 없다`);
  }
  assert.ok(!t.includes('6.48'));
  // 큰 방에서는 네 선이 다 들어온다
  const big = planViewSvg({ ...P, roomW: 12000, roomD: 14000, seatSpan: defaultSeatSpan(12000) });
  assert.equal((big.match(/class="dvBdm bdm[0-9]+( key)?"/g) || []).length, 4);
  // 오른쪽 여백 글자는 서로 28px 이상 떨어진다
  const ys = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="start" class="(dvBdmDim[^"]*|dvDim key)"/g)]
    .filter(m => Number(m[1]) > 400).map(m => Number(m[2])).sort((a, b) => a - b);
  assert.equal(ys.length, 5);
  for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= 27.9, `${ys[i - 1]} → ${ys[i]}`);
});

test('⑥ 수치 표 — 기준선 넷과 맨 앞줄 · 맨 뒷줄, 방 밖 표시', () => {
  const h = bdmTableHtml({ screenH: s65.h, roomD: 5000, near: 1800, far: 4500 });
  assert.equal((h.match(/<tr class="[^"]*"|<tr>/g) || []).length - 1, 6);
  assert.match(h, /<tr class="bdm3 key"><th scope="row"><i class="dcBdmSw"><\/i>BDM 3%<\/th><td>×6<\/td><td>4\.86 m<\/td><td>최대 적정 시청거리<\/td>/);
  assert.match(h, /<tr class="bdm4 out"><th scope="row"><i class="dcBdmSw"><\/i>BDM 4%<\/th><td>×8<\/td><td>6\.48 m · 방 밖<\/td>/);
  assert.match(h, /맨 앞줄<\/th><td>×2\.2<\/td><td>1\.80 m<\/td><td>글자 ≥ 화면 세로의 1\.1%/);
  assert.match(h, /맨 뒷줄<\/th><td>×5\.6<\/td><td>4\.50 m<\/td><td>글자 ≥ 화면 세로의 2\.8%/);
  assert.equal(bdmTableHtml({ screenH: 0 }), '');
  // 화면은 표를 넣을 칸과 범례를 갖는다
  const html = read('../src/display.html');
  assert.match(html, /id="dcBdm"/);
  for (const id of ['bdm2', 'bdm25', 'bdm3', 'bdm4']) assert.match(html, new RegExp(`<i class="bdm ${id}"></i>BDM ×`));
});

test('⑦ 색 구분 — DEC-255 틸 단색: ×4 진한 틸 · ×5 중간 틸 · ×6 주황(한계선) · ×8 회색, 네 색 이름표는 모두 다르다 (DEC-219)', () => {
  const css = read('../src/display.css');
  const light = css.match(/\.dcPage\{[^}]*\}/)[0];
  const want = { bdm2: '#00695C', bdm25: '#26A69A', bdm3: '#E07A00', bdm4: '#8A9097' };
  for (const [k, v] of Object.entries(want)) {
    assert.match(light, new RegExp(`--${k}:${v}`));
    assert.match(css, new RegExp(`\\.${k}\\{--bdm-c:var\\(--${k}\\)\\}`));
  }
  assert.equal(new Set(Object.values(want)).size, 4, '네 색이 모두 달라야 한다');
  assert.match(css, /prefers-color-scheme: dark[\s\S]*--bdm2:#[0-9A-F]{6};--bdm25:#[0-9A-F]{6};(?:--bdm-pale:#[0-9A-F]{6};)?--bdm3:#[0-9A-F]{6};--bdm4:#[0-9A-F]{6}/);
  const svg = planViewSvg({ ...P, roomW: 12000, roomD: 14000, seatSpan: defaultSeatSpan(12000) });
  for (const id of ['bdm2', 'bdm25', 'bdm3', 'bdm4']) {
    assert.match(svg, new RegExp(`class="dvBdm ${id}`));
    assert.match(svg, new RegExp(`class="dvBdmDim ${id}`));
  }
  // 색 값은 CSS 한 곳에서만 정한다 — 도면 모듈에는 색 값이 없다
  assert.doesNotMatch(read('../src/display-views.js').replace(/\/\/.*$/gm, ''), /#[0-9A-Fa-f]{6}/);
});
