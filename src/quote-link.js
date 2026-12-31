// quote-link.js — 견적 앱이 새 창으로 연 이 계산기에서 구성을 돌려보내는 규칙(DEC-329). 화면 요소를 다루지 않는 순수 함수만 둔다.
//   ① 계산기 → 견적 앱  { type:'ready' }                    열렸다는 사실만 알린다(구성은 싣지 않는다).
//   ② 견적 앱 → 계산기  { type:'hello' }                    이 답을 보낸 창의 주소로만 구성을 보낸다.
//   ③ 계산기 → 견적 앱  { type:'design', id, design, quantities }  배열 · 옵션과 설계한 물량 전체. 단가 · 금액 · 구성 이름은 싣지 않는다.
//   ④ 견적 앱 → 계산기  { type:'received', id, ok, error? }
// 견적 앱의 주소는 코드에 적지 않는다 — 이 창을 연 창(window.opener)이 보낸 답에서만 알고, 아래 quoteOriginAllowed 를 지나야 받아들인다.
import { etcItemLines } from './engine.js?v=620';

export const QUOTE_APP = 'svt-led-config';   // 공유 링크 · 구성 코드와 같은 형식 이름
export const QUOTE_V = 1;
export const QUOTE_TIMEOUT_MS = 4000;   // 이 시간 안에 답이 없으면 견적 창이 없는 것으로 본다
export const QUOTE_NOTICE_MS = 8000;    // 받았다는 알림을 보여 주는 시간
export const QUOTE_LOST = '견적 창을 찾을 수 없습니다. 링크 공유로 복사해 주세요.';

export const readyMessage = () => ({ app: QUOTE_APP, v: QUOTE_V, type: 'ready' });
export const designMessage = (id, design, quantities) => ({ app: QUOTE_APP, v: QUOTE_V, type: 'design', id, design, quantities });

// 구성을 받아도 되는 곳은 여기에만 적는다. SVT ONE 의 정식 주소가 정해지면 그 호스트 이름을 이 목록에 더한다.
export const QUOTE_HOSTS = ['localhost', '127.0.0.1'];

/** 사설망 IPv4 인지 — 10.0.0.0/8 · 172.16.0.0/12 · 192.168.0.0/16. 십진수 네 칸이 아니면 이름으로 보고 거절한다. */
function isPrivateIPv4(host) {
  const parts = host.split('.');
  if (parts.length !== 4 || !parts.every(p => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255)) return false;
  const [a, b] = parts.map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

/** 이 주소의 창에 구성을 보내도 되는지. 공개된 사이트가 이 계산기를 열어 물량을 받아 가지 못하게 한다. */
export function quoteOriginAllowed(origin) {
  let url;
  try { url = new URL(origin); } catch { return false; }
  if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin) return false;   // 브라우저가 적는 주소 모양 그대로일 때만
  return QUOTE_HOSTS.includes(url.hostname) || isPrivateIPv4(url.hostname);
}

/** 이 창을 연 창이 보낸 답만 읽는다. 다른 창이거나, 허용하지 않은 주소이거나, 형식이 다르면 null. */
export function readQuoteMessage(event, opener) {
  if (!opener || event.source !== opener || !quoteOriginAllowed(event.origin)) return null;
  const d = event.data;
  if (!d || typeof d !== 'object' || d.app !== QUOTE_APP || d.v !== QUOTE_V) return null;
  if (d.type === 'hello') return { type: 'hello', origin: event.origin };
  if (d.type === 'received' && typeof d.id === 'string' && typeof d.ok === 'boolean') {
    return { type: 'received', id: d.id, ok: d.ok, error: typeof d.error === 'string' ? d.error.slice(0, 200) : '' };
  }
  return null;
}

/**
 * 견적 앱으로 보낼 구성. 배열과 수량은 computeConfig 결과(r)를 그대로 옮기고 여기서 다시 계산하지 않는다.
 * 넣을 LED 가 없으면 { error } 로 이유를 돌려준다.
 */
export function buildQuoteDesign({ model, signage = false, config, result }) {
  if (signage) return { error: '사이니지는 견적으로 보낼 수 없습니다. LED 모델을 고른 뒤 다시 누르세요.' };
  if (!model) return { error: 'LED 모델을 먼저 고르세요.' };
  if (!result || !(result.cols > 0 && result.rows > 0)) return { error: '들어가는 배열이 없습니다. 공간이나 LED 크기를 확인하세요.' };
  return {
    design: {
      v: QUOTE_V, app: QUOTE_APP, model: model.id,
      spaceW: config.spaceW, spaceH: config.spaceH, baseHeight: config.baseHeight,
      mode: config.mode, ledW: config.ledW, ledH: config.ledH,
      cols: result.cols, rows: result.rows,
      redundancy: config.redundancy, cs4b: config.cs4b, gbicFB: config.gbicFB, highWork: config.highWork,
      spareRate: config.spareRate, sboxSpare: config.sboxSpare,
      expect: { cols: result.cols, rows: result.rows, total: result.total, spares: result.spares ?? 0, sbox: result.sbox ?? null },
    },
  };
}

/**
 * 설계한 물량 전체 — 07 견적 표(engine.js computeQuote)의 줄과 같은 품목 · 수량 · 단위다. 단가 · 원가 · 금액 · 비율은 싣지 않는다.
 * 가격표가 없어도 캐비닛 · S-Box · Gbic · 설치 면적 · 기구 키트는 모두 싣는다. 07 표에서는 가격표에 칸이 있어야 보이는 줄이다.
 *   lines: { role, part, name, spec, qty, unit } — part 는 품번(없으면 ''), role 은 panel · sbox · gbic · install · frame · deco · jig · item · rate · other
 *   wiring: 배관 · 배선 품목을 이 계산기에서 정했는지(가격표의 기타 품목이 있는지). false 면 견적 앱이 제안 수량을 쓴다.
 *   processor: 05 에서 고른 장비(chosen true) 또는 자동 추천(false). 없으면 null
 */
export function buildQuoteQuantities({ model, result, highWork = false, etcItems = null, etcQty = {}, other = false, processor = null }) {
  const lines = [];
  const add = (role, part, name, qty, unit, spec = '') => { if (qty > 0) lines.push({ role, part, name, spec, qty, unit }); };
  add('panel', model.id, model.name, result.totalWithSpares, 'EA');
  if (result.sbox > 0 && result.controller) add('sbox', result.controller, 'S-BOX', result.sboxWithSpares ?? result.sbox, 'EA');
  add('gbic', '', 'Gbic 광모듈', (result.gbic ?? 0) * 2, 'EA');
  add('install', '', '설치 인건비', result.areaM2, '㎡', highWork ? '고소작업' : '');
  for (const [role, name, kits] of [['frame', '프레임 키트', result.kits?.frame], ['deco', '데코 키트', result.kits?.deco], ['jig', '설치 지그', result.kits?.jig && [result.kits.jig]]]) {
    for (const kit of kits || []) add(role, kit.part, name, kit.qty, 'EA');
  }
  // 기타 품목의 수량 규칙(직접 입력 > 자동 > 처음 수량)은 engine.js 에만 있다. 이름과 규격을 나누어 보내려고 품목마다 한 번씩 부른다.
  const items = Array.isArray(etcItems) ? etcItems.filter(Boolean) : [], ctx = { gbic: result.gbic ?? 0, series: model.series };
  for (const it of items) {
    if (it.pct != null) continue;
    const [line] = etcItemLines([it], etcQty, ctx).lines;
    if (line) add('item', '', String(it.name ?? ''), Number(line.qty.toFixed(2)), line.unit, String(it.spec ?? ''));   // 07 표처럼 소수 둘째 자리까지
  }
  const rates = etcItemLines(items, etcQty, ctx).lines.map(l => l.label);
  for (const it of items) if (it.pct != null && rates.includes(it.name)) add('rate', '', String(it.name), 1, '식');
  if (other) add('other', '', '기타 자재 (직접 입력)', 1, '식');
  return { v: QUOTE_V, wiring: items.length > 0, lines, processor };
}

/** 05 의 장비. 사용자가 고르거나 카드 수를 넣었으면 그 구성, 아니면 추천 목록의 첫 장비다. */
export function quoteProcessor({ proc = null, picked = false, build = {}, best = null }) {
  const cards = { out4k: build.out4kCards ?? null, in4k: build.in4kPorts ?? null, in2k: build.in2kPorts ?? null };
  const chosen = !!proc && (picked || Object.values(cards).some(v => v != null)), p = chosen ? proc : best;
  return p ? { chosen, maker: p.manufacturer || '', model: p.model, qty: 1, cards: chosen ? cards : null } : null;
}

/** 견적 앱이 연 주소인지 — 그때는 받은 구성을 내 목록에 저장하지 않고 화면에만 연다. */
export const openedFromQuote = (hash, opener) => !!opener && /[#&]quote=1(?:&|$)/.test(hash || '');
