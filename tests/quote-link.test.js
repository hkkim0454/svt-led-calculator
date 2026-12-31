// quote-link.test.js — 견적 앱이 연 창에서 '견적에 넣기'(DEC-329).
// 구성과 물량만 보내고 단가 · 금액 · 구성 이름은 보내지 않는다. 혼자 열었을 때는 화면이 달라지지 않는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MODELS } from '../src/models.js';
import { computeConfig, computeQuote } from '../src/engine.js';
import { CONFIG_DEFAULTS } from '../src/config.js';
import { readyMessage, designMessage, readQuoteMessage, buildQuoteDesign, buildQuoteQuantities, quoteProcessor, openedFromQuote, quoteOriginAllowed, QUOTE_HOSTS, QUOTE_LOST } from '../src/quote-link.js';

const read = name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const app = read('app.js'), html = read('index.html'), link = read('quote-link.js');
const body = name => { const at = app.indexOf(`function ${name}(`); assert.ok(at >= 0, name); return app.slice(at, app.indexOf('\n}\n', at)); };
const opener = {}, origin = 'http://10.0.0.1:8080';   // 가상 사설망 주소
const reply = (data, more = {}) => readQuoteMessage({ source: opener, origin, data: { app: 'svt-led-config', v: 1, ...data }, ...more }, opener);

test('① 이 창을 연 창의 답만 읽는다', () => {
  assert.deepEqual(reply({ type: 'hello' }), { type: 'hello', origin });
  assert.equal(reply({ type: 'hello' }, { source: {} }), null);
  assert.equal(reply({ type: 'hello' }, { origin: 'null' }), null);
  assert.equal(readQuoteMessage({ source: null, origin, data: { app: 'svt-led-config', v: 1, type: 'hello' } }, null), null);
  for (const data of [{ app: 'other', type: 'hello' }, { v: 2, type: 'hello' }, { type: 'unknown' }, { type: 'received', id: 'a' }, { type: 'received', ok: true }]) assert.equal(reply(data), null);
  for (const data of [null, 'hello', 1]) assert.equal(readQuoteMessage({ source: opener, origin, data }, opener), null);
  assert.deepEqual(reply({ type: 'received', id: 'a', ok: true }), { type: 'received', id: 'a', ok: true, error: '' });
  assert.equal(reply({ type: 'received', id: 'a', ok: false, error: '가'.repeat(999) }).error.length, 200);
});

test('①-2 사설망 IPv4 와 이 컴퓨터에서 온 답만 받아들인다', () => {
  const allowed = ['http://10.0.0.1', 'https://10.255.255.255:8443', 'http://172.16.0.1', 'http://172.31.255.254:3000', 'http://192.168.0.1', 'http://192.168.255.1:8080', 'http://localhost:3000', 'http://127.0.0.1:3000'];
  const refused = ['https://example.com', 'http://192.168.1.1.example.com', 'http://10.0.0.1.example.com', 'http://localhost.example.com', 'http://127.0.0.1.example.com', 'http://192-168-1-1.example.com', 'http://192.168.example.com',
    'http://172.15.255.255', 'http://172.32.0.1', 'http://192.167.1.1', 'http://192.169.1.1', 'http://11.0.0.1', 'http://9.255.255.255', 'http://100.64.0.1', 'http://169.254.1.1', 'http://203.0.113.1', 'http://127.0.0.2', 'http://0.0.0.0', 'http://[::1]', 'http://[::ffff:192.168.1.1]',
    'http://192.168.1.256', 'http://192.168.1', 'http://3232235777', 'http://0300.0250.1.1', 'http://0xc0.0xa8.1.1', 'http://192.168.1.1@example.com', 'http://example.com/192.168.1.1', 'http://192.168.1.1/', 'http://localhost.', 'ftp://192.168.1.1', 'file://', 'null', '', null, undefined];
  for (const value of allowed) {
    assert.equal(quoteOriginAllowed(value), true, value);
    assert.deepEqual(reply({ type: 'hello' }, { origin: value }), { type: 'hello', origin: value });
  }
  for (const value of refused) {
    assert.equal(quoteOriginAllowed(value), false, String(value));
    assert.equal(reply({ type: 'hello' }, { origin: value }), null, String(value));   // 답을 받아들이지 않으므로 버튼도 보이지 않는다
    assert.equal(reply({ type: 'received', id: 'a', ok: true }, { origin: value }), null, String(value));
  }
  assert.deepEqual(QUOTE_HOSTS, ['localhost', '127.0.0.1']);   // 정식 주소를 더할 때 이 줄도 함께 고친다
});

test('② 배열과 수량은 computeConfig 결과 그대로이고 가격 · 이름은 없다', () => {
  for (const id of ['IF015RM', 'MP008F', 'IE015A']) {
    const model = MODELS.find(m => m.id === id) ?? MODELS[0];
    const config = { ...CONFIG_DEFAULTS, spaceW: 8000, spaceH: 3400, baseHeight: 800, mode: 'ledsize', ledW: 5000, ledH: 2500, redundancy: true, cs4b: false, gbicFB: false, highWork: false,
      spareRate: null, sboxSpare: 1, etcCost: 5, etcSell: 6, name: '비밀' };
    const result = computeConfig(model, 8000, 3400, { mode: 'ledsize', ledW: 5000, ledH: 2500, baseHeight: 800, redundancy: true });
    const { design } = buildQuoteDesign({ model, config, result });
    assert.deepEqual([design.cols, design.rows, design.expect.total, design.expect.spares, design.expect.sbox], [result.cols, result.rows, result.total, result.spares, result.sbox ?? null]);
    assert.deepEqual(Object.keys(design).sort(), ['app', 'baseHeight', 'cols', 'cs4b', 'expect', 'gbicFB', 'highWork', 'ledH', 'ledW', 'mode', 'model', 'redundancy', 'rows', 'sboxSpare', 'spaceH', 'spaceW', 'spareRate', 'v']);
    assert.doesNotMatch(JSON.stringify(designMessage('id', design)), /비밀|etc|cost|sell|price/i);
  }
  assert.deepEqual(readyMessage(), { app: 'svt-led-config', v: 1, type: 'ready' });
});

test('③ 보낼 LED 가 없으면 이유를 알린다', () => {
  const model = MODELS[0], result = { cols: 2, rows: 2, total: 4 };
  assert.match(buildQuoteDesign({ model, signage: true, config: {}, result }).error, /사이니지/);
  assert.match(buildQuoteDesign({ model: null, config: {}, result }).error, /모델/);
  assert.match(buildQuoteDesign({ model, config: {}, result: { cols: 0, rows: 3 } }).error, /배열/);
});

test('④ 혼자 열면 버튼이 숨어 있고, 견적 앱의 답이 온 뒤에만 보인다', () => {
  assert.match(html, /<button id="btnQuoteSend"[^>]* hidden>견적에 넣기<\/button>/);
  assert.match(html, /<div id="quoteStatus" class="quoteStatus" role="status"><\/div>/);
  assert.match(read('styles.css'), /\.quoteStatus:empty\{display:none\}/);
  const toolbar = html.slice(html.indexOf('<div class="toolbar">'), html.indexOf('</header>'));
  assert.doesNotMatch(toolbar, /quoteStatus/);   // 알림이 버튼을 밀면 두 번 누를 때 옆 버튼이 눌린다
  const setup = body('setupQuoteLink');
  assert.match(setup, /if \(!window\.opener\) return;/);
  assert.match(setup, /postMessage\(readyMessage\(\), '\*'\)/);      // 주소를 모를 때는 열렸다는 사실만 보낸다
  assert.match(setup, /event\.origin !== quoteLink\.origin/);
  const send = body('sendToQuote');
  assert.match(send, /postMessage\(designMessage\(quoteLink\.id, design, quantities\), quoteLink\.origin\)/);   // 구성은 답을 준 주소로만
  assert.doesNotMatch(send, /'\*'|computeQuote|PRICES(?!\?\.etcItems|;| &&)/);   // 가격표에서는 기타 품목의 이름 · 수량만 읽는다
  assert.match(send, /window\.opener\.closed/);
  assert.match(QUOTE_LOST, /링크 공유로 복사해 주세요/);
  // 견적 앱의 주소를 적지 않는다. 이 컴퓨터와 사설망 대역(주석)만 적혀 있다.
  assert.doesNotMatch(link, /https?:\/\//);
  assert.deepEqual([...new Set(link.match(/\d+\.\d+\.\d+\.\d+/g))].sort(), ['10.0.0.0', '127.0.0.1', '172.16.0.0', '192.168.0.0']);
});

test('⑤ 견적 앱에서 연 구성은 내 목록에 저장하지 않는다', () => {
  assert.equal(openedFromQuote('#share=abc&quote=1', opener), true);
  assert.equal(openedFromQuote('#share=abc&quote=1', null), false);   // 혼자 연 창에서는 지금처럼 저장한다
  assert.equal(openedFromQuote('#share=abc', opener), false);
  assert.equal(openedFromQuote('#share=abc&quote=10', opener), false);
  const fn = body('handleSharedLink');
  assert.ok(fn.indexOf('if (fromQuote)') < fn.indexOf('writeConfigs(list)'));
});

// 아래 가격표의 이름 · 규격 · 수량 · 숫자는 모두 지어낸 것이다. 단가가 새어 나가면 바로 보이도록 알아볼 수 있는 숫자를 쓴다.
const P = { cost: 111111111, sell: 222222222 };
const PRICES = {
  panels: Object.fromEntries(MODELS.map(m => [m.id, P])), sbox: {}, gbic: P, install: { costPerM2: 333333333, sellPerM2: 444444444, highWorkMultiplier: 2 }, kits: {},
  etcItems: [
    { id: 'itemA', name: '가상 품목 A', spec: 'TEST-A', unit: '10M', ...P, defaultQty: 11, series: ['IFM', 'IEE'] },
    { id: 'itemB', name: '가상 품목 B', spec: '가상업체 TEST-B', unit: '10EA', ...P, defaultQty: 2, series: ['IFM', 'IEE'] },
    { id: 'itemC', name: '가상 품목 C', spec: 'TEST-C', ...P, auto: 'gbic' },
    { id: 'itemD', name: '가상 품목 D', spec: 'TEST D 1', unit: '10M', ...P, labor: P, defaultQty: 4, tag: '가상 묶음' },
    { id: 'none', name: '쓰지 않는 품목', ...P, defaultQty: 0 },
    { id: 'rateA', name: '가상 비율 A', pct: 99.91, of: '가상 묶음' },
    { id: 'rateB', name: '가상 비율 B', pct: 99.92, of: 'etc' },
  ],
};
const labelOf = l => l.role === 'panel' ? `LED 패널 · ${l.name}` : l.role === 'sbox' ? `S-BOX · ${l.part}` : ['frame', 'deco', 'jig'].includes(l.role) ? `${l.name} · ${l.part}`
  : l.role === 'install' ? l.name + (l.spec ? ` · ${l.spec}` : '') : l.name + (l.spec ? ` (${l.spec})` : '');

test('⑥ 보내는 물량은 07 견적 표의 줄과 품목 · 수량 · 단위가 모두 같다', () => {
  let compared = 0;
  for (const model of MODELS) for (const [cols, rows] of [[2, 2], [4, 4], [7, 5], [12, 6]]) for (const redundancy of [false, true]) for (const cs4b of [false, true]) {
    for (const [highWork, etcQty, etc] of [[false, {}, null], [true, { itemA: 22, itemD: 0, itemC: 5 }, { cost: 0, sell: 555555555 }]]) {
      const result = computeConfig(model, 0, 0, { mode: 'manual', cols, rows, redundancy, cs4b, gbicFB: redundancy });
      const shown = computeQuote(model, result, PRICES, { etc, etcQty, highWork }).lines.map(l => [l.label, l.qty, l.unit]);
      const sent = buildQuoteQuantities({ model, result, highWork, etcItems: PRICES.etcItems, etcQty, other: !!etc });
      assert.deepEqual(sent.lines.map(l => [labelOf(l), l.qty, l.unit]), shown, `${model.id} ${cols}×${rows}`);
      assert.doesNotMatch(JSON.stringify(sent), /([1-5])\1{8}|cost|sell|price|pct|99\.9/i);
      compared += shown.length;
    }
  }
  assert.ok(compared > 1000);
});

test('⑦ 가격표가 없어도 캐비닛 · S-Box · Gbic · 설치 면적 · 키트는 빠지지 않는다', () => {
  const model = MODELS.find(m => m.id === 'MM012FS') ?? MODELS.find(m => m.series === 'MM');
  const result = computeConfig(model, 0, 0, { mode: 'manual', cols: 4, rows: 4 });
  const sent = buildQuoteQuantities({ model, result });
  assert.equal(sent.wiring, false);   // 배관 · 배선은 견적 앱의 제안 수량을 쓴다
  assert.deepEqual([...new Set(sent.lines.map(l => l.role))], ['panel', 'sbox', 'gbic', 'install', 'frame', 'deco', 'jig']);
  assert.equal(sent.processor, null);
});

test('⑧ 프로세서: 고른 장비와 카드 수를 보내고, 고르지 않았으면 추천으로 구분한다', () => {
  const proc = { manufacturer: '가상업체 1', model: 'TEST-P1' }, best = { manufacturer: '가상업체 2', model: 'TEST-P2' }, none = { out4kCards: null, in4kPorts: null, in2kPorts: null };
  assert.deepEqual(quoteProcessor({ proc, build: none, best }), { chosen: false, maker: '가상업체 2', model: 'TEST-P2', qty: 1, cards: null });
  assert.deepEqual(quoteProcessor({ proc, picked: true, build: none, best }), { chosen: true, maker: '가상업체 1', model: 'TEST-P1', qty: 1, cards: { out4k: null, in4k: null, in2k: null } });
  assert.deepEqual(quoteProcessor({ proc, build: { ...none, out4kCards: 2 }, best }).cards, { out4k: 2, in4k: null, in2k: null });
  assert.equal(quoteProcessor({ proc: null, best: null }), null);
  assert.match(app, /addEventListener\('change', \(\) => \{ vpBuildPicked = true;/);
});
