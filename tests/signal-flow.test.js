// signal-flow.test.js — '신호 흐름 한눈에' 구역(DEC-226, 디자인 개선 대기 목록 5번).
// 이 구역은 계산하지 않는다 — computeConfig 결과와 05 추천 결과를 네 칸으로 옮겨 적는다.
// 그래서 여기서는 ① 적는 글자가 engine 값과 같은지, ② 없는 데이터를 지어내지 않는지, ③ 05 와 같은 조건을 쓰는지를 고정한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeConfig } from '../src/engine.js';
import { MODELS } from '../src/models.js';
import { processorRequirements } from '../src/processor-limits.js';
import { signalFlowModel, signalFlowHtml } from '../src/signal-flow.js';

const appSrc = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const modSrc = readFileSync(new URL('../src/signal-flow.js', import.meta.url), 'utf8');
const mp = MODELS.find(m => m.id === 'MP012F');
const cfg = (o = {}) => computeConfig(mp, 6000, 3400, { mode: 'manual', cols: 7, rows: 6, ...o });   // 삼성 기준 구성(tests/engine.test.js 와 같은 입력)

test('신호 흐름 — 네 칸과 화살표 세 개가 engine 값 그대로다(MP012F 6×3.4m = 7×6)', () => {
  const r = cfg();
  const req = processorRequirements(r, { independent4kInputs: 2, independent2kInputs: 3 });
  const f = signalFlowModel({ r, modelName: mp.name, req, top: 'Colorlight · X100 Pro 4U' });
  assert.deepEqual(f.nodes.map(n => n.key), ['src', 'proc', 'sbox', 'led']);
  assert.equal(f.links.length, 3);
  const [src, proc, sbox, led] = f.nodes;
  assert.equal(src.title, '영상 소스');                         // 미디어 서버 데이터가 없으므로 장비 이름을 쓰지 않는다
  assert.equal(src.sub, '4K 입력 2개 · 2K 입력 3개');
  assert.equal(proc.title, 'Colorlight · X100 Pro 4U');
  assert.equal(proc.sub, '05 추천 장비');
  assert.equal(sbox.title, `S-Box ×${r.sbox}`);                // 삼성 기준: 42캐비닛 → S-Box 2대
  assert.equal(r.sbox, 2);
  assert.ok(sbox.sub.includes(r.controller) && sbox.sub.includes(`예비 ${r.sboxSpares}대`));
  assert.equal(sbox.tone, 'key');
  assert.equal(led.title, `${mp.name} 7×6`);
  assert.equal(led.sub, '4,480 × 2,160 px');
  assert.equal(f.links[1], `4K 출력 ${req.required4kOutputs}개`);
  assert.ok(f.links[2].endsWith('캐비닛 42장'));
});

test('신호 흐름 — 이중화 · 광지빅 · 직접 넣은 4K 출력 수를 그대로 적는다', () => {
  const r = cfg({ redundancy: true, sboxSpares: 2 });
  const f = signalFlowModel({ r, modelName: mp.name, req: processorRequirements(r, { required4kOutputs: 5 }), top: 'A · B' });
  assert.equal(f.nodes[2].title, `S-Box ×${r.sbox}`);
  assert.ok(f.nodes[2].sub.endsWith('예비 2대 · 이중화'));
  assert.equal(f.links[1], '4K 출력 5개');
  // 광지빅: engine 이 낸 SET 수가 있을 때만 적고, 없으면 적지 않는다
  const withG = signalFlowModel({ r: { ...r, gbic: 3, gbicFB: true }, modelName: 'X', top: null });
  assert.equal(withG.links[2], '광지빅 3 SET (광 이중화) · 캐비닛 42장');
  const noG = signalFlowModel({ r: { ...r, gbic: null }, modelName: 'X', top: null });
  assert.equal(noG.links[2], '캐비닛 42장');
});

test('신호 흐름 — 없는 것은 지어내지 않는다(추천 없음 · S-Box 데이터 없음 · 통합 컨트롤러 · 배열 없음)', () => {
  const r = cfg();
  const none = signalFlowModel({ r, modelName: mp.name, req: processorRequirements(r), top: null });
  assert.deepEqual([none.nodes[1].title, none.nodes[1].sub, none.nodes[1].tone], ['프로세서', '조건에 맞는 장비 없음', 'warn']);
  const noData = signalFlowModel({ r: { ...r, sbox: null }, modelName: mp.name, top: 'A · B' });
  assert.deepEqual([noData.nodes[2].title, noData.nodes[2].sub, noData.nodes[2].tone], ['S-Box —', '입력 용량 데이터 없음', 'warn']);
  const integ = signalFlowModel({ r: { ...r, sbox: 0 }, modelName: mp.name, integrated: true, top: 'A · B' });
  assert.deepEqual([integ.nodes[2].title, integ.nodes[2].sub], ['통합 컨트롤러', '별도 S-Box 없음']);
  assert.equal(signalFlowModel({ r: { ...r, fits: false }, modelName: mp.name }), null);
  assert.equal(signalFlowModel({ r: null }), null);
  assert.equal(signalFlowHtml(null), '');
  assert.doesNotMatch(modSrc, /미디어 서버'|title: '미디어/);   // 첫 칸에 장비 이름을 넣지 않는다
});

test('신호 흐름 — 화면 조각: 네 칸 · 화살표 셋 · 글자는 이스케이프한다', () => {
  const r = cfg();
  const out = signalFlowHtml(signalFlowModel({ r, modelName: 'A<b>', top: 'X & Y' }), s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'));
  assert.equal((out.match(/class="sfNode/g) || []).length, 4);
  assert.equal((out.match(/class="sfLink"/g) || []).length, 3);
  assert.deepEqual([...out.matchAll(/data-sf="(\w+)"/g)].map(m => m[1]), ['src', 'proc', 'sbox', 'led']);
  assert.ok(out.includes('A&lt;b>') && out.includes('X &amp; Y'));
  assert.ok(out.includes('class="sfNode key"'));
});

test('신호 흐름 — 앱 연결: 05 와 같은 조건 · 같은 순서를 쓰고, 08 안의 옛 흐름 줄은 없다', () => {
  // 구역은 07 과 08 사이에 있고 번호 칸(data-step)이 아니다 — 01 ~ 08 번호는 그대로다
  const iSig = html.indexOf('id="sigFlow"'), i07 = html.indexOf('data-step="07"'), i08 = html.indexOf('data-step="08"');
  assert.ok(i07 < iSig && iSig < i08);
  assert.match(html, /<div class="card sigFlowCard" id="sigFlow" hidden>/);
  assert.match(html, /id="sigFlowRow"/);
  assert.equal((html.match(/data-step="\d\d"/g) || []).length, 8);
  // 05 목록과 흐름 그림이 같은 함수로 조건과 순서를 만든다
  assert.match(appSrc, /function vpCurrentReq\(r\)/);
  assert.match(appSrc, /function vpVisibleRanked\(ranked\)/);
  const rs = appSrc.slice(appSrc.indexOf('function renderSignalFlow()'), appSrc.indexOf('function renderProcessors()'));
  assert.match(rs, /vpCurrentReq\(r\)/);
  assert.match(rs, /vpVisibleRanked\(rankProcessors\(PROCESSORS, req\)\)\.find\(x => x\.label !== '부적합'\)/);
  assert.match(rs, /svCode \? null/);                          // 사이니지에서는 숨긴다
  assert.match(rs, /host\.hidden = !model/);
  const rp = appSrc.slice(appSrc.indexOf('function renderProcessors()'), appSrc.indexOf('function renderDataFlow()'));
  assert.match(rp, /renderSignalFlow\(\);/);                    // 05 입력만 바뀌어도 함께 다시 그린다
  assert.match(rp, /const req = vpCurrentReq\(r\);/);
  assert.match(rp, /const visible = vpVisibleRanked\(ranked\);/);
  // 08 안에 있던 한 줄 흐름과, 05 조건을 무시하던 이름 찾기는 없앴다
  assert.doesNotMatch(appSrc, /dfTopProcessorName/);
  assert.doesNotMatch(appSrc, /class="dfFlow"/);
  // 모양: 숨김 · 좁은 폭에서 세로 쌓기
  assert.match(css, /#sigFlow\[hidden\]\{display:none\}/);
  assert.match(css, /@container \(max-width:700px\)\{\s*\.sfRow\{flex-direction:column\}/);
});
