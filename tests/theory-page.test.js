// theory-page.test.js — '기술 근거' 탭(theory.html · theory.js) 계약. (DEC-224)
//   ① 세 페이지의 맨 위 탭 · 화면 버전 ② 코드 값이 계산 모듈 상수와 같음 ③ 표의 숫자를 공식으로 다시 계산
//   ④ 삼성 실측 대조 ⑤ 가격 · 고객 정보 없음 ⑥ 단계 바로가기와 카드 짝 ⑦ 폭(LED 설계와 같음, DEC-247)
//   ⑧ Extron 비디오월 가이드 비교 근거(DEC-268)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { theoryValues, rowsHtml, SAMSUNG_REFERENCE, SERIES_LABELS } from '../src/theory.js';
import { WATT_TO_BTU, DEFAULTS, SPARE_RATES, FRAME_CLEARANCE, POWER_DERATE, POWER_CHAIN_AMPS } from '../src/engine.js';
import { RECOMMEND_PARAMS, READABILITY_LIMIT } from '../src/led-recommend.js';
import { NEAR_VIEW_K, PREMIUM_NEAR_VIEW_K } from '../src/model-recommend.js';
import { VIEW_RULES as DC, BDM_GUIDES } from '../src/display-calc.js';
import { VIEW_RULES as SEAT, SEATED_EYE_MM } from '../src/viewangle.js';
import { MODELS } from '../src/models.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const html = read('../src/theory.html');
const num = s => Number(String(s).replace(/[^0-9.]/g, ''));
/** id 가 붙은 표의 tbody 행 → 칸 글자 배열. */
function tableRows(id) {
  const t = html.match(new RegExp(`<table id="${id}">([\\s\\S]*?)</table>`));
  assert.ok(t, id);
  const body = t[1].split('<tbody>')[1];
  return [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(r =>
    [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1].replace(/<[^>]+>/g, '').trim()));
}

test('① 네 페이지 모두 맨 위 탭이 [LED 설계] [디스플레이 계산기] [광 손실 예산] [기술 자료] 순서이고(DEC-242: 옛 이름 기술 근거 · DEC-279: 광 손실 예산), 화면 버전이 같다', () => {
  const pages = { 'index.html': 'LED 설계', 'display.html': '디스플레이 계산기', 'fiber.html': '광 손실 예산', 'theory.html': '기술 자료' };
  const ver = read('../src/index.html').match(/화면 버전 v(\d+)/)[1];
  for (const [file, current] of Object.entries(pages)) {
    const src = read('../src/' + file);
    const nav = src.match(/<nav class="siteTabs" aria-label="도구 선택">([\s\S]*?)<\/nav>/);
    assert.ok(nav, file);
    const links = [...nav[1].matchAll(/<a href="\.\/([a-z]+\.html)"([^>]*)>([^<]+)<\/a>/g)];
    assert.deepEqual(links.map(l => [l[1], l[3]]),
      [['index.html', 'LED 설계'], ['display.html', '디스플레이 계산기'], ['fiber.html', '광 손실 예산'], ['theory.html', '기술 자료']], file);
    const on = links.filter(l => /class="on" aria-current="page"/.test(l[2]));
    assert.equal(on.length, 1, file);
    assert.equal(on[0][3], current, file);
    assert.match(src, new RegExp(`화면 버전 v${ver}<`), file);
  }
  for (const ref of html.matchAll(/\.(?:css|js)\?v=(\d+)/g)) assert.equal(ref[1], ver, ref[0]);
  assert.match(read('../src/theory.js'), new RegExp(`engine\\.js\\?v=${ver}'`));
});

test('② 코드 값 — 화면에 채우는 숫자가 계산 모듈의 상수 그대로다', () => {
  const { text, rows } = theoryValues();
  assert.equal(text.btu, String(WATT_TO_BTU));
  assert.equal(text.powerFactor, String(DEFAULTS.powerFactor));
  assert.equal(text.derateNum, String(POWER_DERATE));
  assert.equal(text.chainAmps, String(POWER_CHAIN_AMPS));
  assert.equal(text.readability, String(READABILITY_LIMIT));
  assert.equal(text.nearK, DC.ledNearLabel); assert.equal(NEAR_VIEW_K, DC.ledNearK);   // 두 탭이 같은 값(DEC-281)
  assert.equal(text.premiumK, PREMIUM_NEAR_VIEW_K.toFixed(2));
  assert.equal(text.premiumK, '3.44');
  assert.equal(text.dcFar, String(DC.farFactor));
  assert.equal(text.dcArcMin, '3,438'); assert.equal(text.dcLedNear, DC.ledNearLabel);   // 가까운 자리 = 삼성 Insights 1 mm = 8 ft(DEC-281)
  assert.equal(text.dcNear, undefined);
  for (const [k, v] of Object.entries(text)) assert.ok(v != null && !/undefined|NaN/.test(v), `${k} = ${v}`);
  assert.equal(text.dcNearH, DC.nearHLabel); assert.equal(text.dcNearH, '1.0');    // 최소(DEC-301)
  assert.equal(text.dcNearEase, DC.nearEaseLabel); assert.equal(text.dcNearEase, '1.54');    // 한눈에 보는 거리 — 권장
  assert.equal(text.seatOffBad, String(SEAT.offAxisBadDeg));
  assert.equal(text.seatEye, String(SEATED_EYE_MM));
  // 제품군 표: 시리즈마다 한 줄, 여백 · 예비율이 상수와 같다
  assert.deepEqual(rows.thSeries.map(r => r[0]), Object.values(SERIES_LABELS));
  for (const [i, s] of Object.keys(SERIES_LABELS).entries()) {
    assert.equal(num(rows.thSeries[i][1]), FRAME_CLEARANCE[s], s);
    assert.equal(num(rows.thSeries[i][2]) / 100, SPARE_RATES[s], s);
  }
  assert.equal(rows.thRecParams.length, Object.keys(RECOMMEND_PARAMS).length);
  assert.deepEqual(rows.thBdmGuides.map(r => num(r[1])), BDM_GUIDES.map(g => g.eh));
  assert.deepEqual(rows.thBdmGuides.map(r => num(r[2])), BDM_GUIDES.map(g => g.eh * 2));
  assert.equal(rows.thBdmGuides.filter(r => /판정 기준과 같은 선/.test(r[0])).length, 1);
  // HTML 의 data-k 는 모두 값이 있고, 표 자리(tbody id)도 모두 있다
  const keys = new Set([...html.matchAll(/data-k="([a-zA-Z0-9]+)"/g)].map(m => m[1]));
  assert.ok(keys.size >= 30);
  for (const k of keys) assert.ok(text[k] != null && text[k] !== '', `data-k="${k}" 값 없음`);
  for (const id of Object.keys(rows)) assert.match(html, new RegExp(`<tbody id="${id}"></tbody>`), id);
  // 표 본문은 글자를 이스케이프한다
  assert.equal(rowsHtml([['<a>', 'b&c']]), '<tr><td class="name">&lt;a&gt;</td><td>b&amp;c</td></tr>');
});

test('③-1 피치 표의 삼성 Optimal Viewing Distance — 빈칸 없음 · 같은 피치 모델의 ovd_m 과 같다(DEC-320)', () => {
  const pitch = tableRows('thPitchTable');
  for (const r of pitch) {
    const p = num(r[0]);
    assert.ok(!/자료에 없음/.test(r[5]), `P${p}: ${r[5]}`);
    const ovd = num(r[5]);
    // 삼성 설계 도구는 1분각 거리(피치 × 3.438)를 0.1 m 단위로 올려 보인다(P2.0 은 7 m 로 표기)
    const arc = p * 3.438;
    assert.ok(ovd >= arc - 0.001 && ovd - arc < 0.15, `P${p}: ${ovd} m vs 1분각 ${arc.toFixed(2)} m`);
    for (const m of MODELS.filter(x => Math.abs(x.pitch - p) < 1e-9 && x.ovd_m != null)) {
      assert.equal(m.ovd_m, ovd, `${m.name} ovd_m ${m.ovd_m} ≠ 표 ${ovd}`);
    }
  }
});

test('③ 표의 숫자 — 공식으로 다시 계산한 값과 같다', () => {
  const arcmin = Math.PI / 180 / 60;
  assert.equal(Math.round(1 / Math.tan(arcmin)), 3438);
  assert.equal(Math.round(Math.atan(1 / 200) / arcmin), 17, 'BDM 200 → 약 17분각');
  // 피치 × 3.44 · PPI = 25.4 ÷ 피치 · 콘텐츠 1/2 · 1/3 은 거리 × 2 · × 3
  const pitch = tableRows('thPitchTable');
  assert.equal(pitch.length, 7);
  for (const r of pitch) {
    const p = num(r[0]), k = 1 / Math.tan(arcmin) / 1000;
    assert.ok(Math.abs(25.4 / p - num(r[1])) <= 0.006, `P${p} PPI: ${r[1]}`);
    [1, 2, 3].forEach((m, i) => assert.ok(Math.abs(p * k * m - num(r[2 + i])) <= 0.051, `P${p} × ${m}: ${r[2 + i]}`));
  }
  // BDM · ADM 조견표: 화면 세로 × 4 · 5 · 6 · 3,438/1,080 · 3,438/2,160
  const f = [4, 5, 6, 3438 / 1080, 3438 / 2160];
  const bdm = tableRows('thBdmTable');
  assert.equal(bdm.length, 12);
  for (const r of bdm) {
    const ih = num(r[1]) / 1000;
    f.forEach((k, i) => assert.ok(Math.abs(ih * k - num(r[2 + i])) <= 0.006, `${r[0]} 칸 ${i}: ${r[2 + i]}`));
  }
  // 시야각 표: 각 줄의 계수(data-f)가 그 각도의 기하와 맞고, 칸 값 = 대각 × 계수
  //   16:9 화면에서 가로 각도 θ 로 보이는 거리 = (대각 × 16/√337 ÷ 2) ÷ tan(θ/2)
  const byAngle = deg => 8 / Math.hypot(16, 9) / Math.tan(deg / 2 * Math.PI / 180);
  const fovRows = [...html.match(/<table id="thFovTable">[\s\S]*?<\/table>/)[0].matchAll(/<tr data-f="([\d.]+)"><td class="name">[^<]*?(\d+)°/g)]
    .map(m => [Number(m[1]), Number(m[2])]);
  assert.deepEqual(fovRows.map(r => r[1]), [40, 28, 30]);
  for (const [k, a] of fovRows) assert.ok(Math.abs(byAngle(a) - k) <= 0.005, `${a}°: 계수 ${k} (${byAngle(a).toFixed(3)})`);
  const fov = tableRows('thFovTable');
  const inches = [32, 43, 50, 55, 65, 75, 85, 98, 115];
  fovRows.forEach(([k], j) => inches.forEach((inch, i) => {
    assert.ok(Math.abs(inch * 0.0254 * k - num(fov[j][1 + i])) <= 0.006, `${k} × ${inch}": ${fov[j][1 + i]}`);
  }));
  // 115인치 예: 유효 화면 2,546 × 1,432 mm · 4K 피치 0.663 mm · 대각 × 0.78 / 1.17 / 1.2 / 1.56
  const d115 = 115 * 25.4, w115 = d115 * 16 / Math.hypot(16, 9);
  assert.equal(Math.round(w115), 2546);
  assert.equal(Math.round(d115 * 9 / Math.hypot(16, 9)), 1432);
  assert.equal((w115 / 3840).toFixed(3), '0.663');
  assert.ok(Math.abs(w115 / 3840 / Math.tan(arcmin) / 1000 - 2.28) < 0.01, '4K 픽셀 거리 2.28 m');
  assert.ok(Math.abs(d115 / 1000 * 1.17 - 3.42) < 0.01);
  // 필요한 PPI = 25.4 × 3,438 / 거리(mm)
  const ppi = tableRows('thPpiTable')[0].slice(1).map(num);
  const dist = [1.5, 3, 4.5, 5, 6, 9, 12, 15, 18, 30];
  assert.equal(ppi.length, dist.length);
  dist.forEach((d, i) => {
    const v = 25.4 / Math.tan(arcmin) / (d * 1000);
    assert.ok(Math.abs(v - ppi[i]) <= 0.051, `${d} m: ${ppi[i]} (${v.toFixed(2)})`);
  });
  // 가독성: 25 mm 글자
  assert.equal(Math.round(Math.atan(25 / 4500) / arcmin * 10) / 10, 19.1);
  assert.equal(Math.round(Math.atan(25 / 9000) / arcmin * 10) / 10, 9.5);
});

test('④ 삼성 공식 configurator 대조 — MP012F 7 × 6 을 지금 엔진으로 다시 계산하면 삼성 값과 같다', () => {
  const { rows, check } = theoryValues();
  const ref = SAMSUNG_REFERENCE, c = check.cfg;
  assert.equal(c.total, ref.total);
  assert.equal(c.resW, ref.resW);
  assert.equal(c.resH, ref.resH);
  assert.equal(c.maxW, ref.maxW);
  assert.ok(Math.abs(c.typW - ref.typW) < 8);
  assert.ok(Math.abs(c.heatMaxBTU - ref.btu) / ref.btu < 0.001, '발열 차이 0.1% 미만');
  assert.equal(c.sbox, ref.sbox);
  assert.equal(rows.thVerify.length, 6);
  // 전원 표는 국내 기본(230V 20A)이 맨 앞이다
  assert.match(rows.thPower[0][0], /^230V 20A \(국내 기본\)$/);
  assert.match(html, /발열은 0\.03% 차이가 납니다/);
  assert.equal(Math.round(Math.abs(c.heatMaxBTU - ref.btu) / ref.btu * 10000) / 100, 0.03);
});

test('⑤ 공개 화면 — 사내 자료의 가격과 고객 · 현장 이름을 싣지 않는다', () => {
  const all = html + read('../src/theory.js') + read('../src/theory.css');
  for (const bad of ['만원', '설계가', 'VAT', '단가', 'SDR', '로비']) assert.ok(!all.includes(bad), bad);
  assert.match(html, /가격 정보와 고객 · 현장 이름은 이 화면에 싣지 않습니다/);
  // 출처를 확인하지 못한 값은 기준으로 싣지 않는다: THX 36°(대각 × 1.34) · 16K ÷ 84.375 는 '쓰지 않음' 맥락에서만
  assert.doesNotMatch(html, /36°|× 1\.34/);
  assert.match(html, /SMPTE 의 직접 권고 문서는 확인되지 않습니다/);
  assert.match(html, /'16K 기준 인치 ÷ 84\.375' 식의 근거를 확인하지 못했습니다/);
});

test('⑥ 단계 바로가기 열 개와 카드 열 개가 짝을 이루고, 공용 부품을 쓴다', () => {
  const steps = [...html.matchAll(/data-stepgo="(\d\d)"/g)].map(m => m[1]);
  assert.deepEqual(steps, ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']);
  assert.deepEqual([...html.matchAll(/<section class="card" data-step="(\d\d)">/g)].map(m => m[1]), steps);
  assert.equal([...html.matchAll(/class="secHead"/g)].length, 10, '카드마다 제목 줄 하나');
  assert.match(html, /<div class="wrap">\s*<header class="top">/);
  assert.match(html, /<nav class="stepNav" id="thStepNav"/);
  assert.match(html, /<div class="footnote">/);
  const css = read('../src/theory.css');
  // 공용 부품을 다시 정의하지 않고, 화면 색 값을 새로 만들지 않는다(인쇄용 #ccc 만 있다)
  for (const sel of ['.grpTitle{', '.card{', '.secHead{', '.footnote{', '.siteTabs']) assert.ok(!css.includes(sel), sel);
  // 예외: BDM 기준 색 넷(밝은 · 어두운 화면)은 디스플레이 계산기와 같은 값으로 선언한다(DEC-254)
  const bdmDecl = c => [...c.matchAll(/--bdm(2|25|-pale|3|4):(#[0-9A-Fa-f]{6})/g)].map(m => `${m[1]}=${m[2].toUpperCase()}`);
  const dcss = read('../src/display.css');
  assert.deepEqual(bdmDecl(css), bdmDecl(dcss)); assert.equal(bdmDecl(css).length, 10);   // DEC-255: 옅은 틸(--bdm-pale) 포함
  const bdmHex = new Set(bdmDecl(css).map(x => x.split('=')[1]));
  // 예외: 읽힘 단계 색 둘(노랑 · 주황, 밝은 · 어두운 화면)도 디스플레이 계산기와 같은 값으로 선언한다(DEC-307)
  const rdDecl = c => [...c.matchAll(/--rd-(y|o):(#[0-9A-Fa-f]{6})/g)].map(m => `${m[1]}=${m[2].toUpperCase()}`);
  assert.deepEqual(rdDecl(css), rdDecl(dcss)); assert.equal(rdDecl(css).length, 4);
  rdDecl(css).forEach(x => bdmHex.add(x.split('=')[1]));
  assert.deepEqual([...new Set([...css.matchAll(/#[0-9A-Fa-f]{3,8}\b/g)].map(m => m[0]))].filter(h => !bdmHex.has(h.toUpperCase())), ['#ccc']);
  // 이 페이지에는 입력 칸이 없다(읽기 전용)
  assert.doesNotMatch(html, /<input|<select|<textarea/);
});

test('⑦ 폭은 LED 설계 화면과 같다 — 본문 · 단계 바로가기는 .wrap 을 다 쓰고, 그림은 1,060px 에서 멈추며, 긴 글은 72em 으로 제한한다 (DEC-247)', () => {
  const css = readFileSync(new URL('../src/theory.css', import.meta.url), 'utf8');
  const rule = sel => (css.match(new RegExp(`(^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\{([^}]*)\\}`)) || [])[2] || '';
  assert.match(rule('.thMain'), /display:flex/);
  assert.doesNotMatch(rule('.thMain'), /max-width/);
  assert.doesNotMatch(rule('.thPage .stepNav'), /max-width/);
  assert.match(rule('.tfSvg'), /max-width:1060px/);
  assert.match(rule('.tfSvg'), /margin:0 auto/);
  assert.match(rule('.thLead,.thNote,.thList'), /max-width:72em/);
  // 같은 .wrap 안에 둔다 — LED 설계(index.html)와 같은 바깥 틀
  const html = readFileSync(new URL('../src/theory.html', import.meta.url), 'utf8');
  assert.match(html, /<div class="wrap">/);
});

test('⑧ Extron 비디오월 가이드 비교(DEC-268) — 숫자를 공식으로 다시 계산하면 같고, 판정 규칙은 그대로이며, 출처 링크가 있다', () => {
  const { text, rows } = theoryValues();
  const arcmin = Math.PI / 180 / 60, k = 1 / Math.tan(arcmin);
  // 04: 3 m 에서 1분각 피치 0.87 mm (가이드는 0.9 mm 로 반올림) · 이 도구 LED 기준은 삼성 Insights 피치 × 2.4384(DEC-281)
  assert.equal(DC.ledNearK, 8 * 0.3048);
  assert.equal(DC.nearArcMin, 3438);
  const near = Object.fromEntries(rows.thExtronNear.map(r => [r[0], r.slice(1)]));
  assert.equal(near['3 m 에서 허용되는 피치'][0], `${(3000 / k).toFixed(2)} mm 이하`);
  assert.equal(near['3 m 에서 허용되는 피치'][0], '0.87 mm 이하');
  assert.equal(near['3 m 에서 허용되는 피치'][1], `${(3 / DC.ledNearK).toFixed(2)} mm 이하`);
  assert.equal(near['3 m 에서 허용되는 피치'][1], '1.23 mm 이하');
  assert.match(near.LED[0], /× 3\.44$/);
  assert.equal(text.exNearGap, String(Math.round((1 - DC.ledNearK / (k / 1000)) * 100)));
  assert.equal(text.exNearGap, '29');
  // 06: 10분 → × 344, 15 ~ 20분 → × 229 ~ 172, 1 in / 15 ft → 19.1분 · × 180, BDM 200 → 17.2분
  const flat = rows.thExtronText.map(r => r.join(' | ')).join('\n');
  for (const t of ['10분 | 글자 높이 × 344', '15 ~ 20분 | 글자 높이 × 229 ~ 172', '19.1분 | 글자 높이 × 180', '17.2분 | 글자 높이 × 200']) assert.ok(flat.includes(t), t);
  assert.equal(Math.round(Math.atan(25.4 / 4572) / arcmin * 10) / 10, 19.1);
  assert.equal(text.exBdmArc, '17.2');
  // 화면: 표 자리 · 그림 자리 · 출처
  for (const id of ['thExtronNear', 'thExtronText']) assert.match(html, new RegExp(`<tbody id="${id}"></tbody>`));
  assert.match(html, /data-fig="legibilityScale"/);
  assert.match(html, /href="https:\/\/www\.extron\.com\/article\/videowallsysdg"/);
  assert.match(html, /Videowall Systems Design Guide<\/i> 3판\(2022, Rev E\)/);
});

test('⑨ Extron 16~17쪽 화면 크기 기준 거리 · 시야 각도(DEC-296) — 공식으로 다시 계산하면 같고, 도구 최소는 1.0H · 권장은 1.54H(DEC-301)', () => {
  const { text, rows } = theoryValues();
  // 판정 규칙: 가장 가까운 자리 화면 세로 × 1.0(최소) · 한눈에 보는 거리 × 1.54(권장, DEC-301) · 올려다보기 30° · 픽셀 LED 피치 × 2.4384
  assert.equal(DC.nearH, 1.0); assert.equal(DC.nearEaseH, 1.54); assert.equal(DC.maxLookUp, 30); assert.equal(DC.ledNearK, 8 * 0.3048);
  // 04: 3,840 × 2,160 · P1.5 → 최소 2.16 m(1.0H) · 한눈에 3.33 m(1.54H) · 픽셀 3.66 m · 2H 4.32 m · 2.5H 5.40 m
  const flat = rows.thExtronMinH.map(r => r.join(' | ')).join('\n');
  for (const t of ['3.66 m (화면 세로 × 1.69)', '가장 가까운 자리 (도구 최소) | 화면 세로 × 1.0 | 2.16 m (화면 세로 × 1.00)', '한눈에 보는 거리 (도구 권장) | 화면 세로 × 1.54 | 3.33 m (화면 세로 × 1.54)', '화면 세로 × 2 | 4.32 m (화면 세로 × 2.00)', '화면 세로 × 2.5 | 5.40 m (화면 세로 × 2.50)']) assert.ok(flat.includes(t), t);
  assert.equal(text.exWidthH, ((16 / 9) / 2 / Math.tan(Math.PI / 6)).toFixed(2));
  assert.equal(text.exWidthH, '1.54');
  assert.equal(text.exMinHPix, '3.66'); assert.equal(text.exMinH2, '4.32');
  assert.equal(text.exMinH, '2'); assert.equal(text.exPrefMinH, '2.5'); assert.equal(text.exMaxH, '8');
  // 05: 기호 인식 좌우 30° = 가로 60° · 눈 회전 위쪽 25° 대비 도구 30°
  const fov = rows.thExtronFov.map(r => r.join(' | ')).join('\n');
  for (const t of ['좌우 5 ~ 30°', '한눈에 보는 거리 화면 세로 × 1.54 = 16:9 화면 가로 60° (좌우 30°) | 같습니다', '위쪽 한계 25° (시야 한계 50°)', '도구가 5° 너그럽습니다']) assert.ok(fov.includes(t), t);
  // 화면: 표 자리 · 03 × 8 행 · 09 행 · 출처
  for (const id of ['thExtronMinH', 'thExtronFov']) assert.match(html, new RegExp(`<tbody id="${id}"></tbody>`));
  assert.match(html, /Extron 비디오월 가이드의 최대 거리 <span data-k="exMaxH">8<\/span>H/);
  assert.match(html, /<td class="name">화면 크기 기준 최소 거리<\/td>/);
  assert.match(html, /Environmental Considerations &amp; Human Factors」\(16~17쪽/);
  assert.match(html, /ISO 11064-1:2000/);
});

test('⑩ 요약 보기 · 거리 기준 한 장 표 · 출처별 비교 · 요약본 인쇄(DEC-298) — 처음은 요약, 숫자는 계산 모듈 상수로 다시 계산하면 같다', () => {
  const { text, rows } = theoryValues();
  // 처음 화면은 요약 보기, 전환 버튼 · 인쇄 버튼이 있다(저장하지 않음)
  assert.match(html, /<main class="thMain" data-view="sum">/);
  assert.match(html, /<div class="seg thViewSeg" id="thView" role="group" aria-label="기술 자료 보기 방식"><button type="button" data-view="sum" aria-pressed="true">요약 보기<\/button><button type="button" data-view="full" aria-pressed="false">전체 보기<\/button><\/div>/);
  assert.match(html, /<button type="button" class="ghost tiny" id="thPrint">요약본 인쇄<\/button>/);
  const js = read('../src/theory.js');
  assert.match(js, /setView\('sum'\); window\.print\(\)/);
  assert.doesNotMatch(js.slice(js.indexOf('// 보기 방식(DEC-298)')), /localStorage\.setItem\([^)]*view/i);
  // 요약 보기 CSS: 절마다 제목 · 머리말 · 핵심 · .thSum 만 보인다. 인쇄는 01 전체 + 03 ~ 07 핵심
  const css = read('../src/theory.css');
  assert.match(css, /\.thMain\[data-view="sum"\] section\.card > :not\(h2\):not\(\.secHead\):not\(\.thKey\):not\(\.thSum\)\{display:none\}/);
  assert.match(css, /@page\{size:A4;margin:10mm\}/);
  for (const step of ['01', '03', '04', '05', '06', '07']) assert.ok(new RegExp(`data-step="${step}">[\\s\\S]*?class="[^"]*thSum`).test(html), step);
  // 01-A 거리 기준 한 장 표: 3,840 × 2,160 · P1.5 → 최소 2.16 · 한눈에 3.33 · 픽셀 3.66 · Extron 4.32(5.40) · 5.28 ~ 7.17 · 10.80 · 12.96 m
  const sheet = rows.thDistSheet.map(r => r.join(' | ')).join('\n');
  assert.equal(rows.thDistSheet[0][0], '가장 가까운 자리 (최소)'); assert.equal(rows.thDistSheet[1][0], '한눈에 보는 거리 (권장)'); assert.equal(rows.thDistSheet[2][0], '픽셀이 보이지 않는 거리 (화질)');
  for (const t of ['화면 세로 × 1.0 | 2.16 m |', '화면 세로 × 1.54 | 3.33 m |', '| 3.66 m |', '| 4.32 m (권장 5.40 m) |', '| 5.28 m ~ 7.17 m |', '화면 세로 × 5 | 10.80 m', '화면 세로 × 6 | 12.96 m']) assert.ok(sheet.includes(t), t);
  assert.equal((1920 / Math.tan(20 * Math.PI / 180) / 1000).toFixed(2), '5.28');
  // 01-B 출처별 비교: 1분각 4K 1.59 · FHD 3.18, THX 40° 2.44 · SMPTE 30° 3.32, 4H = DISCAS BDM 2%
  const cmp = rows.thSourceCmp.map(r => r.join(' | ')).join('\n');
  assert.equal(rows.thSourceCmp.length, 10);
  for (const t of ['1.5H | 1분각: 화면 세로 × 1.59', '3H | 1분각: 화면 세로 × 3.18', 'THX 40° = 화면 세로 × 2.44', 'SMPTE 30° = 화면 세로 × 3.32', 'DISCAS BDM 2% = × 4', '값은 같고 이름이 다름', '8H | 최대 8H', '삼성 Insights: 피치(mm) × 2.44 m']) assert.ok(cmp.includes(t), t);
  assert.equal(text.adm4k, '1.59'); assert.equal(text.admFhd, '3.18'); assert.equal(text.arcLed, '3.44');
  // 01-C 계산식: 16:9 화면 세로(m) = 대각(인치) × 0.0124526
  assert.equal(text.hPerInch, '0.0124526');
  assert.match(html, /<tbody id="thDistSheet"><\/tbody>/); assert.match(html, /<tbody id="thSourceCmp"><\/tbody>/);
  assert.match(html, /설계 적용 원칙<span>일곱 가지<\/span>/);
});

test('⑪ 가장 가까운 자리(최소 화면 세로 × 1.0 · 한눈에 × 1.54)와 픽셀이 보이지 않는 거리를 나눠 적는다(DEC-299 · DEC-301)', () => {
  assert.doesNotMatch(html, /data-k="dcWidth"/);
  assert.match(html, /<small>② 가장 가까운 자리 \(최소\)<\/small><b>화면 세로 × <span data-k="dcNearH">1\.0<\/span><\/b><span>한눈에 보려면 × <span data-k="dcNearEase">1\.54<\/span><\/span>/);
  assert.match(html, /<small>픽셀이 보이지 않는 거리 \(LED\)<\/small>/);
  assert.match(html, /<td class="name">가장 가까운 자리<\/td><td>가까운 자리 ≥ 화면 세로 × N/);
  assert.match(html, /<td class="name">픽셀이 보이지 않는지<\/td>/);
  assert.doesNotMatch(html, /피치\(mm\) × 2\.44 = 최소 시청거리/);
  assert.doesNotMatch(html, /'가장 가까운 자리' 판정과 LED 설계의 모델 추천/);
  const js = read('../src/theory.js');
  assert.doesNotMatch(js, /maxWidthAngle/);
});

test('한 장 요약 그림 — 화면 세로 아래에 대각 인치를 적는다 (DEC-315)', async () => {
  const { overviewSvg, exampleBasis } = await import('../src/theory-figures.js');
  const b = exampleBasis(), inch = Math.round(Math.hypot(b.screen.w, b.screen.h) / 25.4);
  assert.ok(overviewSvg(b).includes(`>${inch}인치<`), `${inch}인치`);
});
