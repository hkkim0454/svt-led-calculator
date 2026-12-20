// 기술 근거 그림(DEC-238) — 그림 숫자가 계산 모듈 상수 · 모델 자료 · 표의 값과 같은지, 자리와 그림이 짝이 맞는지.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FIGURES, ARCMIN_K, BDM_K, HOUSE_EH, FIG_PITCHES, FOV_STD, diagFactor, figLed,
} from '../src/theory-figures.js';
import { VIEW_RULES, BDM_GUIDES } from '../src/display-calc.js';

const html = readFileSync(new URL('../src/theory.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/theory.css', import.meta.url), 'utf8');
const src = readFileSync(new URL('../src/theory-figures.js', import.meta.url), 'utf8');

test('① 그림 아홉 장이 모두 그려지고, 숫자 자리에 NaN · undefined 가 없다', () => {
  assert.equal(Object.keys(FIGURES).length, 9);
  for (const [k, draw] of Object.entries(FIGURES)) {
    const s = draw();
    assert.match(s, /^<svg class="tfSvg" viewBox="0 0 \d+(\.\d)? \d+(\.\d)?"/, k);
    assert.doesNotMatch(s, /NaN|undefined|Infinity/, k);
  }
});

test('② 화면의 그림 자리(data-fig)와 그림 함수가 하나씩 짝이 맞는다 · 핵심 상자는 절마다 하나', () => {
  const keys = [...html.matchAll(/data-fig="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual([...keys].sort(), Object.keys(FIGURES).sort());
  assert.equal((html.match(/class="thKey"/g) || []).length, 10);
  assert.equal((html.match(/class="secHead"/g) || []).length, 10);
  assert.match(html, /<ol class="thFlow( thSum)?">/);   // DEC-298: 요약 보기에 보이는 항목은 thSum
});

test('③ 한 장 요약: 가까운 자리 = 피치 × ledNearK, 먼 자리 = 화면 세로 × 5, 한계 = × farFactor', () => {
  const led = figLed(), s = FIGURES.overview();
  assert.equal(led.model.id, 'MP012F');
  assert.ok(s.includes(`${(led.model.pitch * VIEW_RULES.ledNearK).toFixed(2)} m`), '3.07 m');
  assert.ok(s.includes(`${(led.h / 1000 * BDM_K * HOUSE_EH / 100).toFixed(2)} m`), '9.07 m');
  assert.ok(s.includes(`${(led.h / 1000 * VIEW_RULES.farFactor).toFixed(2)} m`), '10.89 m');
  assert.ok(s.includes('3.07 m') && s.includes('9.07 m') && s.includes('10.89 m'));
});

test('④ BDM 거리 자: 기준선 넷 = BDM_GUIDES (× 4 · 5 · 6 · 8), 색 이름도 같은 id', () => {
  const s = FIGURES.bdmRuler();
  for (const g of BDM_GUIDES) {
    assert.ok(s.includes(`tfMark ${g.id}`), g.id);
    assert.ok(s.includes(`× ${g.eh * BDM_K / 100} · ${g.name}`), g.name);
  }
  assert.ok(s.includes('최대 적정 시청거리') && !s.includes('비추천') && !s.includes('한계'));
});

test('⑤ 피치 막대: 표(thPitchTable)의 1:1 거리 = 피치 × 3,438 ÷ 1000, 추천 기준 선 = 피치 × ledNearK', () => {
  const s = FIGURES.pitchBars();
  for (const p of FIG_PITCHES) assert.ok(s.includes(`${(p * ARCMIN_K / 1000).toFixed(1)} m`), `P${p}`);
  assert.deepEqual(FIG_PITCHES.map(p => (p * ARCMIN_K / 1000).toFixed(1)), ['2.9', '4.3', '5.2', '5.8', '6.9', '8.6', '13.8']);
  assert.equal((s.match(/class="tfHouse"/g) || []).length, FIG_PITCHES.length + 1);   // 막대마다 하나 + 범례
});

test('⑥ 시야각: 대각 × 1.20(THX 40°) · × 1.63(SMPTE 30°), 표의 data-f 와 같다', () => {
  const s = FIGURES.fovTop();
  assert.equal(diagFactor(FOV_STD.thx).toFixed(2), '1.20');
  assert.equal(diagFactor(FOV_STD.smpte).toFixed(2), '1.63');
  assert.ok(s.includes('대각 × 1.20') && s.includes('대각 × 1.63'));
  assert.ok(html.includes('data-f="1.2"') || html.includes('data-f="1.20"'));
  assert.ok(html.includes('data-f="1.626"'));
});

test('⑦ 글자 각도 17.2분 · 1분각 상수 3,438 · 캐비닛 격자 2,560 × 1,440 · 145.7인치', () => {
  assert.equal(Math.round(ARCMIN_K), 3438);
  assert.ok(FIGURES.textAngle().includes('약 17.2분각'));
  const lg = FIGURES.legibilityScale();                                  // DEC-268: Extron 비교 눈금
  for (const t of ['Extron 권장 15 ~ 20분', 'BDM 17.2분 (× 200)', 'Extron 어림 규칙 19.1분', '× 344', '× 229', '× 172']) assert.ok(lg.includes(t), t);
  assert.ok(FIGURES.arcmin().includes('3,438'));
  const g = FIGURES.cabinetGrid(), led = figLed();
  assert.equal(led.resW, 2560); assert.equal(led.resH, 1440);
  assert.ok(g.includes('2,560 × 1,440 px') && g.includes('145.7인치'));
  assert.equal((g.match(/class="tfCab"/g) || []).length, 16);
});

test('⑧ 그림 모듈에는 색 값이 없고, 그림 스타일은 styles.css 변수만 쓴다', () => {
  assert.doesNotMatch(src.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, ''), /#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  const figCss = css.slice(css.indexOf('DEC-238'));
  assert.doesNotMatch(figCss.replace(/\/\*[\s\S]*?\*\//g, ''), /#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  for (const id of ['bdm2', 'bdm25', 'bdm3', 'bdm4']) assert.ok(figCss.includes(`line.${id}`) || figCss.includes(`.${id}{`), id);
});

// ── 그림 기준 = 입력값(DEC-241) ─────────────────────────────────────────────
import { basisFrom, basisDistances, exampleBasis, basisSources, SEATED_EYE_MM } from '../src/theory-figures.js';
import { nearLimitMm } from '../src/display-calc.js';

const SAVED = {
  display: { screen: { w: 2400, h: 1350, pixelKind: 'led', pixelMm: 1.5, title: 'LED 2,400 × 1,350' }, near: 2000, far: 7000, eye: 1100 },
  ledScreen: { kind: 'led', name: 'MP015F', cols: 5, rows: 5, w: 4032, h: 2268, pitch: 1.5 },
};
const MINE = basisFrom({ ...SAVED, source: 'display' });

test('⑨ 그림 기준 — 저장값이 없거나 깨지면 예시, 있으면 입력값(화면 · 좌석 · LED 구성)', () => {
  assert.deepEqual(basisFrom({}), exampleBasis());
  assert.equal(basisFrom({ display: { screen: { w: 'x', h: 0 } }, source: 'display' }).mine, false);
  assert.deepEqual(basisSources({}), { led: false, display: false, example: true });
  assert.deepEqual(basisSources(SAVED), { led: true, display: true, example: true });
  assert.equal(MINE.eye, 1100); assert.equal(exampleBasis().eye, SEATED_EYE_MM);
  assert.equal(MINE.mine, true);
  assert.deepEqual(MINE.seats, { near: 2000, far: 7000 });
  assert.equal(MINE.ledGrid, false, '디스플레이 계산기 화면이 LED 설계 화면과 다르면 캐비닛 격자는 예시');
  assert.equal(MINE.led.cols, 4);
  // 거리는 계산 모듈 그대로: 가까운 자리 = nearLimitMm, × 5 · × 6
  const D = basisDistances(MINE);
  assert.equal(D.near, nearLimitMm({ kind: 'led', pixelMm: 1.5 }) / 1000);
  assert.equal(D.far.toFixed(2), '6.75'); assert.equal(D.limit.toFixed(2), (1.35 * VIEW_RULES.farFactor).toFixed(2));
});

test('⑩ 입력값 그림 — 요약에 실제 거리 · 맨 앞줄 · 맨 뒷줄, 거리 자에 맨 뒷줄 배수, 막대에 내 화면, 격자에 실제 장수', () => {
  const ov = FIGURES.overview(MINE);
  for (const t of ['3.66 m', '6.75 m', '8.10 m', '맨 앞줄 2.00 m', '맨 뒷줄 7.00 m']) assert.ok(ov.includes(t), t);
  const ru = FIGURES.bdmRuler(MINE);
  assert.ok(ru.includes('맨 뒷줄 × 5.2 · 7.00 m') && ru.includes('BDM 2.5% · 6.75 m'));
  const pb = FIGURES.pitchBars(MINE);
  assert.ok(pb.includes('5.2 m · 내 화면') && pb.includes('tfBarMine'));
  const lcd = FIGURES.pitchBars(basisFrom({ display: { screen: { w: 1428, h: 803, pixelKind: 'lcd', pixelMm: 0.372 }, near: 1000, far: 3000 }, source: 'display' }));
  assert.ok(lcd.includes('LCD 0.37') && lcd.includes('내 화면'));
  const fv = FIGURES.fovTop(MINE);
  assert.ok(/맨 뒷줄 7\.00 m : 화면이 19\.\d° 로 보임/.test(fv), fv.match(/맨 뒷줄[^<]*/)?.[0]);
  const g = FIGURES.cabinetGrid(basisFrom({ ...SAVED, source: 'led' }));
  assert.equal((g.match(/class="tfCab"/g) || []).length, 25);
  assert.ok(g.includes('MP015F · P1.5') && g.includes('2,690 × 1,510 px'));
  assert.ok(FIGURES.ehSample(MINE).includes('권장 · 34 mm'));
  // 큰 화면 · 먼 좌석에서도 숫자 자리가 깨지지 않는다
  const big = basisFrom({ source: 'led', display: { screen: { w: 16000, h: 4500, pixelKind: 'led', pixelMm: 3.9 }, near: 12000, far: 40000 },
    ledScreen: { kind: 'led', name: 'X', cols: 40, rows: 18, w: 16000, h: 4500, pitch: 3.9 } });
  for (const [k, f] of Object.entries(FIGURES)) assert.doesNotMatch(f(big), /NaN|undefined|Infinity/, k);
});

test('⑪ 기술 자료 화면 — 그림 기준 띠 · 출처 버튼 셋, 저장값은 읽기만 한다', () => {
  assert.match(html, /<div class="thBasis" id="thBasis"/);
  assert.deepEqual([...html.matchAll(/data-basis="([a-z]+)"[^>]*>([^<]+)</g)].map(m => [m[1], m[2]]),
    [['led', 'LED 설계'], ['display', '디스플레이 계산기'], ['example', '표준 예시']]);
  const js = readFileSync(new URL('../src/theory.js', import.meta.url), 'utf8');
  assert.ok(js.includes("'svtled_display_summary_v1'") && js.includes("'svtled_last_screen_v1'"));
  const writes = [...js.matchAll(/localStorage\.setItem\(([^,]+),/g)].map(m => m[1].trim());
  assert.deepEqual(writes, ['BASIS_KEY'], '쓰는 것은 그림 기준 선택 하나뿐');
});

test('⑫ 01 요약의 앉은 사람 — 디스플레이 계산기 측면 보기와 같은 그림(seated), 맨 뒷줄은 옅게 먼저 (DEC-242)', () => {
  for (const b of [exampleBasis(), MINE]) {
    const s = FIGURES.overview(b);
    assert.equal([...s.matchAll(/<g class="dvSitter( far)?">/g)].length, 2);
    assert.ok(s.indexOf('<g class="dvSitter far">') < s.indexOf('<g class="dvSitter">'));
    for (const c of ['dvChair', 'dvPerson', 'dvArm', 'dvHead']) assert.equal([...s.matchAll(new RegExp(`class="${c}"`, 'g'))].length, 2, c);
    assert.doesNotMatch(s, /tfPerson|NaN|undefined/);
  }
  assert.match(src, /import \{ seated \} from '\.\/display-views\.js/);
  assert.match(readFileSync(new URL('../src/display-views.js', import.meta.url), 'utf8'), /export function seated\(/);
  for (const c of ['dvPerson', 'dvHead', 'dvArm', 'dvChair']) assert.ok(css.includes(`.thFig .${c}{`), c);
});

test('⑬ 출처 버튼 — LED 설계 = LED 설계 화면 · 격자, 좌석 · 눈높이는 디스플레이 계산기, 크기가 두 번 적히지 않는다 (DEC-244)', () => {
  const b = basisFrom({ ...SAVED, source: 'led' });
  assert.equal(b.source, 'led'); assert.equal(b.screen.w, 4032); assert.equal(b.screen.pixelMm, 1.5);
  assert.equal(b.screen.title, 'MP015F 5 × 5'); assert.equal(b.ledGrid, true); assert.equal(b.led.cols, 5);
  assert.deepEqual(b.seats, { near: 2000, far: 7000 }); assert.equal(b.eye, 1100);
  // 같은 화면을 디스플레이 계산기가 가져왔으면 그 출처에서도 같은 격자
  const same = basisFrom({ display: { ...SAVED.display, screen: { ...SAVED.display.screen, w: 4032, h: 2268 } }, ledScreen: SAVED.ledScreen, source: 'display' });
  assert.equal(same.ledGrid, true);
  // LED 설계의 사이니지 비디오월 — 피치가 없어 픽셀 거리 선은 없고 격자는 예시. ② 가장 가까운 자리는 화면 세로 × 1.0 이라 피치 없이도 그린다(DEC-301)
  const sv = basisFrom({ ledScreen: { kind: 'signage', name: 'VM55B', cols: 3, rows: 3, w: 3640, h: 2050, pitch: null }, source: 'led' });
  assert.equal(sv.screen.pixelMm, null); assert.equal(basisDistances(sv).near, null); assert.equal(sv.ledGrid, false);
  assert.doesNotMatch(FIGURES.overview(sv), /픽셀 안 보이는 거리|NaN/);
  assert.match(FIGURES.overview(sv), /② 가장 가까운 자리 2\.05 m/);
  // 고른 출처에 값이 없으면 예시
  assert.equal(basisFrom({ display: SAVED.display, source: 'led' }).source, 'example');
  // 01 요약: 왼쪽 위 구석에 앉은 눈높이
  assert.ok(FIGURES.overview(b).includes('앉은 눈높이 1,100 mm'));
  assert.ok(FIGURES.overview(exampleBasis()).includes('앉은 눈높이 1,200 mm'));
  // 띠 글자: 이름에 크기가 있으면 다시 붙이지 않는다
  const js = readFileSync(new URL('../src/theory.js', import.meta.url), 'utf8');
  assert.match(js, /includes\(' mm'\)/);
  assert.match(js, /if \(!NAMES\[pick\]\) pick = 'led';/);
});

test('⑭ 01 요약 화면 치수 — 하단 높이 · 화면 세로를 작게 적고, 하단 높이는 디스플레이 계산기 값(없으면 0.80 m) (DEC-249)', () => {
  const ex = FIGURES.overview();
  assert.match(ex, /하단 높이<\/text>[^]*?0\.80 m</);
  assert.match(ex, /화면 세로<\/text>[^]*?1\.81 m</);
  const led = { name: 'IF015R-M', kind: 'led', cols: 10, rows: 3, w: 8064, h: 1361, pitch: 1.5 };
  const display = { screen: { w: 8064, h: 1361, pixelKind: 'led', pixelMm: 1.5, title: 'x' }, near: 1800, far: 4500, eye: 1200, bottom: 1000 };
  const b = basisFrom({ display, ledScreen: led, source: 'led' });
  assert.equal(b.bottom, 1000);
  const svgTxt = FIGURES.overview(b);
  assert.match(svgTxt, /하단 높이<\/text>[^]*?1\.00 m</);
  assert.match(svgTxt, /화면 세로<\/text>[^]*?1\.36 m</);
  assert.equal(basisFrom({ display: { ...display, bottom: 0 }, ledScreen: led }).bottom, 0);
  assert.equal(basisFrom({ display: { ...display, bottom: undefined }, ledScreen: led }).bottom, 800);
});

test('⑮ 01 요약 이름표 — 그림 오른쪽 밖으로 나가지 않는다(가장 긴 이름표 기준 어림) (DEC-249)', () => {
  const led = { name: 'MP012F', kind: 'led', cols: 7, rows: 6, w: 5645, h: 2722, pitch: 1.26 };
  const display = { screen: { w: 5645, h: 2722, pixelKind: 'led', pixelMm: 1.26, title: 'x' }, near: 4000, far: 14000, eye: 1200, bottom: 600 };
  const svgTxt = FIGURES.overview(basisFrom({ display, ledScreen: led }));
  const m = svgTxt.match(/class="tfLbl tfWarn" x="([\d.]+)"[^>]*>최대 적정 ([\d.]+) m</);
  assert.ok(m, '최대 적정 이름표');
  // "최대 적정 16.33 m" ≈ 12px × (4 한글 + 0.6 × 8) + 12 여유 ≈ 117px
  assert.ok(+m[1] + 117 <= 760, `x=${m[1]}`);
});

test('⑪ 03 글자 예시는 실제 사이니지처럼 — 검은 베젤 · 화면 · 콘텐츠 띠, 화면 색은 검은 화면 / 흰 화면 중에서 고른다(DEC-290)', () => {
  const s = FIGURES.ehSample();
  for (const c of ['tfBezel', 'tfPanel', 'tfContentBar', 'tfGlare', 'tfSample tfOnScreen']) assert.ok(s.includes(`class="${c}"`), c);
  assert.ok(s.indexOf('class="tfBezel"') < s.indexOf('class="tfPanel"') && s.indexOf('class="tfPanel"') < s.indexOf('class="tfSample'), '베젤 → 화면 → 글자 순서');
  const html = readFileSync(new URL('../src/theory.html', import.meta.url), 'utf8');
  // DEC-293: 화면 콘텐츠 선택(글자 견본 · 보고서 · 키노트 · 대시보드)을 화면 색 선택 앞에 둔다
  assert.match(html, /<figure class="thFig( thSum)?" data-fig="ehSample" data-screen="dark" data-content="sample"><div class="seg thScreenSeg" id="thEhContent" role="group" aria-label="화면 콘텐츠">[\s\S]*?<\/div><div class="seg thScreenSeg" id="thEhScreen" role="group" aria-label="화면 색"><button type="button" data-screen="dark" class="on" aria-pressed="true">검은 화면 · 흰 글씨<\/button><button type="button" data-screen="light" aria-pressed="false">흰 화면 · 검은 글씨<\/button><\/div>/);
  const js = readFileSync(new URL('../src/theory.js', import.meta.url), 'utf8');
  assert.match(js, /fig\.dataset\.screen = btn\.dataset\.screen;/);
  assert.doesNotMatch(js, /setItem\([^)]*screen/i, '화면 색은 저장하지 않는다');
  const tcss = readFileSync(new URL('../src/theory.css', import.meta.url), 'utf8');
  assert.match(tcss, /\.thFig\[data-screen="light"\] \.tfPanel\{fill:white\}/);
  assert.match(tcss, /\.thFig\[data-screen="light"\] \.tfSample\.tfOnScreen\{fill:black\}/);
});

test('⑯ 07 캐비닛 격자는 실제 LED 월처럼 — 검은 테두리 · 어두운 화면 · 빛 · LED 점 무늬, 숫자는 그대로(DEC-291)', () => {
  const g = FIGURES.cabinetGrid();
  for (const c of ['tfLedTrim', 'tfLedFace', 'tfBezelShadow', 'url(#tfLedGlow)', 'url(#tfLedDots)']) assert.ok(g.includes(c), c);
  assert.equal((g.match(/class="tfCab"/g) || []).length, 16);
  assert.ok(g.includes('2,560 × 1,440 px') && g.includes('145.7인치') && g.includes('640 × 360'));
  assert.ok(g.indexOf('tfLedFace') < g.indexOf('class="tfCab"'), '화면을 먼저 그리고 그 위에 캐비닛 이음선');
  assert.doesNotMatch(g, /tfCabOut/);
  assert.match(css, /\.tfLedFace\{fill:color-mix\(in srgb, black 93%, var\(--accent\)\)\}/);
  // 칸 안에는 글자 없이 격자만(DEC-321) — 캐비닛 1장 해상도는 오른쪽 설명에만 있다
  assert.doesNotMatch(g, /tfCabTxt/);
  assert.equal((g.match(/640 × 360/g) || []).length, 1, '640 × 360 은 오른쪽 설명 한 번만');
  assert.doesNotMatch(css, /tfCabTxt/);
});

test('⑯-1 LED 설계 정면 뷰의 LED 는 07절과 같은 모습 — 남색 면 · 흰 LED 점 · 회색 이음선 · 왼쪽 위 빛, 사이니지는 그대로(DEC-321)', () => {
  const st = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(st, /\.rs3Grid>i\{\s*background:\s*radial-gradient\(circle at 50% 50%, rgba\(255,255,255,\.12\)[^}]*#000912;/);
  assert.match(st, /\.rs3Frame:not\(\.svPanel\) \.rs3Led\{background:#737373\}/);
  assert.match(st, /\.rs3Frame:not\(\.svPanel\) \.rs3Glow\{background:radial-gradient\(90% 90% at 35% 30%,rgba\(0,122,255,\.28\)/);
  assert.match(st, /\.rs3Frame\.noCellGrid:not\(\.svPanel\) \.rs3Grid>i\{[^}]*#000912!important\}/);
  // 사이니지의 회색 판 · 격자 OFF 검정은 예전 그대로
  assert.match(st, /\.rs3Frame\.svPanel \.rs3Grid>i\{\s*background:linear-gradient\(160deg,#2b3037,#1e2228 60%,#23272d\);/);
  assert.match(st, /\.rs3Frame\.noCellGrid \.rs3Grid>i\{background:#0a0c10!important\}/);
  // 07절 그림과 같은 색: 면 = 검정 93% + 삼성 파랑(#007AFF) · 이음선 = 검정 55% + 흰색
  const mix = (k, c) => Math.round(c * (1 - k));
  assert.equal([0, 122, 255].map(c => mix(.93, c).toString(16).padStart(2, '0')).join(''), '000912');
  assert.equal(mix(.55, 255).toString(16), '73');
});
