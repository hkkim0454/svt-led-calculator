// readout-basis.test.js — 04 산출 스펙의 결론 한 줄과 값마다 근거(DEC-280).
// 계산은 engine 결과를 그대로 읽고 화면 코드에서 다시 하지 않는다. 평가 문구는 두지 않는다(오너 결정).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeConfig, bdmFarViewerM, WATT_TO_BTU, frameClearanceMm, SPARE_TIERS } from '../src/engine.js';
import { nearLimitMm, nearSizeMm } from '../src/display-calc.js';
import { MODELS } from '../src/models.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const app = src('app.js'), html = src('index.html'), css = src('styles.css');
function body(name) {
  const i = app.indexOf(`function ${name}(`); assert.ok(i >= 0);
  let depth = 0;
  for (let k = app.indexOf('{', i); k < app.length; k++) { if (app[k] === '{') depth++; else if (app[k] === '}' && --depth === 0) return app.slice(i, k + 1); }
  throw new Error('본문을 못 찾았다');
}
const fn = body('renderReadout');

test('① 마크업 — 결론 줄과 [요약 보기 | 상세 보기] 선택(DEC-283)은 격자 바로 앞에 있고, 처음에는 숨겨 둔다', () => {
  assert.match(html, /<div class="readBar"><p class="readLead" id="readLead" hidden><\/p><div class="seg readSeg" id="readViewSeg" role="group" aria-label="산출 스펙 보기 방식" hidden><button type="button" id="readSumBtn" aria-pressed="true">요약 보기<\/button><button type="button" id="readBasisBtn" aria-pressed="false">상세 보기<\/button><\/div><\/div>\n\s*<div class="readGrid" id="readout"><\/div>/);
});

test('② 요약 보기가 처음 상태이고(DEC-284), 두 버튼으로만 바뀌며 저장하지 않는다', () => {
  assert.match(app, /\nlet readBasisOn = false;\n/);
  assert.match(app, /\$\('#readBasisBtn'\)\?\.addEventListener\('click', \(\) => \{ readBasisOn = true; renderReadout\(\); \}\);/);
  assert.match(app, /\$\('#readSumBtn'\)\?\.addEventListener\('click', \(\) => \{ readBasisOn = false; renderReadout\(\); \}\);/);
  assert.equal((app.match(/readBasisOn\s*=[^=]/g) || []).length, 3, '값을 바꾸는 곳은 선언과 두 버튼뿐이다');
  assert.match(fn, /for \(const \[b, on\] of \[\[bbtn, readBasisOn\], \[sbtn, !readBasisOn\]\]\)/, '고른 쪽만 켜짐 표시');
  assert.doesNotMatch(app, /localStorage[^\n]*readBasis/);
});

test('③ 사이니지 · 모델 없음 · 배치 불가에서는 결론 줄과 근거를 두지 않는다', () => {
  assert.match(fn, /if \(svCode\) \{ renderSignageReadout\(box\); hideLead\(\);/);
  assert.match(fn, /if \(!m\) \{ hideLead\(\);/);
  assert.match(fn, /const basisOn = readBasisOn && r\.fits;/);
  assert.match(fn, /lead\.hidden = !r\.fits;/);
  assert.doesNotMatch(body('renderSignageReadout'), /readBasis|metricGrp|class="b"/);
});

test('④ 근거를 켜면 윗줄 넷 뒤에 네 구역으로 묶고, 끄면 예전 순서 그대로다', () => {
  assert.match(fn, /const GROUPS = \['화면', '전기 · 하중', '신호 · 장비', '시청 거리'\];/);
  assert.match(fn, /const shown = basisOn \? \[\.\.\.ordered\.filter\(c => c\.top\), \.\.\.GROUPS\.flatMap\(g => \[\{ grp: g \}, \.\.\.ordered\.filter\(c => !c\.top && c\.g === g\)\]\)\] : ordered;/);
  // 윗줄이 아닌 칸은 모두 네 구역 중 하나에 속한다 — 빠지는 칸이 없다.
  const cells = fn.slice(fn.indexOf('const cells = ['), fn.indexOf('const TOP_ORDER'));
  const lines = cells.split('\n').filter(l => /\{ k: /.test(l));
  assert.ok(lines.length >= 19);
  for (const l of lines) {
    if (/\btop: true \}/.test(l)) { assert.doesNotMatch(l, /\bg: '/); continue; }
    assert.match(l, /\bg: '(화면|전기 · 하중|신호 · 장비|시청 거리)'/, l.trim().slice(0, 60));
  }
  for (const l of lines) assert.match(l, /\bb: /, `근거 칸이 없다: ${l.trim().slice(0, 50)}`);
});

test('⑤ 평가 문구를 두지 않는다 — 근거 문구에 검증 · 적합 · 부합 같은 말이 없다', () => {
  const cells = fn.slice(fn.indexOf('// 값마다 근거(DEC-280)'), fn.indexOf('const TOP_ORDER'));
  const texts = [...cells.matchAll(/\bb: ([^\n]*?)(?:, (?:hero|top): true)? \},?\n/g)].map(m => m[1]).join('\n') + cells.slice(0, cells.indexOf('const cells = ['));
  const code = texts.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  assert.doesNotMatch(code, /검증|적합|부합|충족|양호|확인 필요/);
});

test('⑥ 근거는 engine 결과와 같은 값을 읽는다 — 화면 코드에서 다시 계산하지 않는다', () => {
  // 화면 코드가 근거에 쓰는 것은 모델 값 · engine 결과 · engine 상수뿐이다.
  assert.match(app, /clearanceLoss, WATT_TO_BTU, SPARE_TIERS \} from '\.\/engine\.js\?v=\d+';/);
  assert.match(app, /import \{ nearLimitMm, nearSizeMm, VIEW_RULES \} from '\.\/display-calc\.js\?v=\d+';/);   // 시청 거리(DEC-288 · DEC-300)
  assert.match(fn, /const clrMm = frameClearanceMm\(m\.series\);/);
  assert.match(fn, /`최대 소비전력 \$\{fmt\(r\.maxW\)\} W × \$\{fmt\(WATT_TO_BTU, 3\)\}`/);
  assert.match(fn, /m\.typicalPower != null \? `캐비닛당 평균 \$\{fmt\(m\.typicalPower\)\} W × \$\{fmt\(n\)\}대` : \(r\.typW != null \? `최대 소비전력 × \$\{DEFAULTS\.powerFactor\}` : ''\)/);
  // 근거에 적는 식이 engine 과 같은 결과를 내는지 — 삼성 검증 모델로 확인한다.
  const m = MODELS.find(x => x.id === 'MP012F');
  const r = computeConfig(m, 6000, 3400, { mode: 'fill' });
  assert.equal(r.actualW, m.cabW * r.cols); assert.equal(r.actualH, m.cabH * r.rows);
  assert.equal(r.maxW, m.maxPower * r.total);               // 캐비닛당 최대 × 대수
  assert.equal(r.typW, m.typicalPower * r.total);           // 캐비닛당 평균 × 대수
  assert.equal(r.weightKg, m.weight * r.total);             // 캐비닛당 무게 × 대수
  assert.equal(r.heatMaxBTU, r.maxW * WATT_TO_BTU);         // 최대 소비전력 × 3.412
  assert.equal(r.sbox, Math.ceil(r.resW / m.maxInputW) * Math.ceil(r.resH / m.maxInputH));
  assert.ok(Math.abs(r.bdm25M - r.actualH / 1000 * 5) < 1e-9);   // 세로 × 5
  assert.ok(Math.abs(r.bdm30M - r.actualH / 1000 * 6) < 1e-9);   // 세로 × 6
  assert.equal(bdmFarViewerM(1000, 2.5), 5);
  assert.equal(frameClearanceMm(m.series), 50);
});

test('⑦ 없는 값은 지어내지 않는다 — 무게 · 전력 · 입력 용량이 없으면 근거를 비운다', () => {
  assert.match(fn, /b: m\.weight != null \? `캐비닛당/);
  assert.match(fn, /b: m\.maxPower != null \? `캐비닛당 최대/);
  assert.match(fn, /const capBasis = \(m\.maxInputW != null && m\.maxInputH != null && r\.sbox > 0\)/);
  assert.match(fn, /\$\{basisOn \? `<div class="b">\$\{c\.b \? esc\(c\.b\) : '<span class="vdash">—<\/span>'\}<\/div>` : ''\}/);
});

test('⑧ 스타일 — 04 카드 안에만 걸고, 색은 이미 있는 이름표만 쓴다', () => {
  const i = css.indexOf('/* ── 04 산출 스펙 — 결론 한 줄과 값마다 근거(DEC-280)');
  assert.ok(i > 0);
  const block = css.slice(css.indexOf('*/', i) + 2);
  assert.doesNotMatch(block, /#[0-9a-fA-F]{3,8}\b|rgba?\(/, '색 값을 직접 적지 않는다');
  const sels = [...block.matchAll(/^\s*([^{}@\n]+)\{/gm)].map(m => m[1].trim());
  assert.ok(sels.length >= 8);
  for (const s of sels) assert.ok(/^\.readBar\b|^#readout\b/.test(s), `범위를 벗어난 선택자: ${s}`);
  assert.match(block, /#readout\.readTop\.readBasis \.metric\.sub\{flex:1 1 100%;display:grid;grid-template-columns:minmax\(132px,20%\) minmax\(190px,30%\) 1fr;/);
  assert.match(block, /@media print\{ \.readBar \.readSeg\{display:none\} \}/);   // DEC-283
});

test('⑨ 근거에 실제 숫자 — 대각은 인치(")로, 예비 · S-Box 예비 · 화면 값 · 최소 시청거리 근거를 적는다(DEC-288)', () => {
  assert.match(fn, /\{ k: '대각', v: fmt\(r\.diagIn, 1\), u: '"', g: '화면', b: `√\(\$\{fmt\(r\.actualW\)\}² \+ \$\{fmt\(r\.actualH\)\}²\) mm ÷ 25\.4 mm` \}/);
  assert.doesNotMatch(fn, /u: "'"/, '대각 단위에 피트 기호를 쓰지 않는다');
  // 예비 캐비닛: engine spareCount 와 같은 갈래(직접 입력 > 삼성 고정 표 > 시리즈 기본율)
  assert.match(fn, /tier = spareRateIn == null \? SPARE_TIERS\[m\.series\] : null;/);
  assert.match(fn, /tier && n < tier\.upTo \? ` · 예비 = 삼성 고정 표/);
  assert.match(fn, /b: fillBasis \+ spareBasis, top: true/);
  assert.match(fn, /· 예비 \$\{fmt\(r\.sboxSpares\)\}대\(기본 1대\)`/);
  for (const t of ['화소` }', "'전체 해상도가 16:9'", '× 9 = ${trim1(aspect * 9)}', '삼성 configurator 수량 규칙']) assert.ok(fn.includes(t), t);
  // 시청 거리(DEC-300) — 디스플레이 계산기와 같은 함수 · 같은 용어(DEC-299)
  //   최소 시청거리 = 화면 세로 × 1.0(nearSizeMm, DEC-301 — 이전 1.54 는 한눈에 보는 거리로 근거에 적는다) · 픽셀 안 보이는 거리 = 피치 × 2.44(nearLimitMm)
  assert.match(fn, /const minViewM = r\.actualH > 0 \? nearSizeMm\(r\.actualH\) \/ 1000 : null;/);
  assert.match(fn, /const nearM = m\.pitch > 0 \? nearLimitMm\(\{ kind: 'led', pixelMm: m\.pitch \}\) \/ 1000 : null;/);
  assert.match(fn, /k: '최소 시청거리', v: fmt\(minViewM, 1\)[^\n]*g: '시청 거리'[^\n]*최소\. 한눈에 보는 거리는 화면 세로 × \$\{VIEW_RULES\.nearEaseLabel\}/);
  assert.match(fn, /k: '픽셀 안 보이는 거리', v: fmt\(nearM, 1\)[^\n]*g: '시청 거리'[^\n]*삼성 Insights 피치 1 mm 당 \$\{VIEW_RULES\.ledNearLabel\} m, 화질 기준/);
  assert.doesNotMatch(fn, /k: '최소 시청거리', v: fmt\(nearM/, '피치 기준 값을 최소 시청거리로 부르지 않는다');
  { const v = computeConfig(MODELS.find(x => x.id === 'MP012F'), 6000, 3400, { mode: 'fill' });
    assert.equal(nearSizeMm(v.actualH), v.actualH * 1.0); assert.equal(nearSizeMm(0), null); }
  // 근거 식이 engine 결과와 같다 — MP012F(삼성 검증) 6 × 3.4 m
  const m = MODELS.find(x => x.id === 'MP012F');
  const r = computeConfig(m, 6000, 3400, { mode: 'fill' });
  assert.equal(r.pixels, r.resW * r.resH);
  assert.ok(Math.abs(r.diagIn - Math.hypot(r.actualW, r.actualH) / 25.4) < 1e-9);
  const tier = SPARE_TIERS[m.series];
  assert.ok(r.total < tier.upTo); assert.equal(r.spares, tier.steps.filter(([min]) => r.total >= min).pop()[1]);
  assert.equal(r.sboxSpares, 1);
  assert.ok(Math.abs(nearLimitMm({ kind: 'led', pixelMm: m.pitch }) - m.pitch * 8 * 0.3048 * 1000) < 1e-6);   // 1.26 mm → 3,072 mm
});
