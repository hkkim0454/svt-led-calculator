// 디스플레이 계산기(별도 탭) — 보기 판정 여섯 가지와 새 페이지의 계약. (오너 요청 2026-12-18, DEC-205)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ASPECTS, VIEW_RULES, RESOLUTIONS, screenFromInches, diagonalInches, defaultSeatSpan, viewChecks, viewRanges,
  nearLimitMm, lcdPixelMm } from '../src/display-calc.js';
import { SIGNAGE_MODELS } from '../src/signage-data.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const near1 = (a, b, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
const byId = (r, id) => r.checks.find(c => c.id === id);
// 기준 예: 65인치(16:9) 4K · 방 가로 5.1m · 천장 2.7m · 하단 0.9m · 시청 1.8~4.5m · 눈높이 1.2m.
const s65 = screenFromInches(65);
const base = { screenW: s65.w, screenH: s65.h, bottom: 900, ceiling: 2700, near: 1800, far: 4500, eye: 1200,
  seatSpan: defaultSeatSpan(5100), pixelKind: 'lcd', pixelMm: s65.h / 2160, resLabel: '4K' };

test('① 인치 → 화면 크기는 순수 기하 — 65인치 16:9 = 1,439 × 809 mm, 영상비 네 가지', () => {
  near1(s65.w, 1439.0, 0.1); near1(s65.h, 809.4, 0.1);
  near1(diagonalInches(s65.w, s65.h), 65, 1e-9);
  assert.deepEqual(Object.keys(ASPECTS), ['16:9', '21:9', '4:3', '32:9']);
  const u = screenFromInches(49, '32:9');
  near1(u.w / u.h, 32 / 9, 1e-9);
  assert.equal(screenFromInches(0), null);
  assert.equal(diagonalInches(0, 100), null);
});

test('② 기준 예 — 여섯 가지 가운데 옆자리 각도만 확인 필요(49°), 나머지 충족', () => {
  const r = viewChecks(base);
  assert.equal(r.ok, true);
  assert.deepEqual(r.checks.map(c => c.id), ['far', 'near', 'pixel', 'lookup', 'side', 'ceiling']);    // DEC-299: 가장 가까운 자리(1.54H) · 픽셀 분리
  assert.equal(r.passed, 5);
  assert.equal(byId(r, 'far').pass, true);       // 4.5m ≤ 0.81 × 6 = 4.86m
  near1(r.values.farLimit, 4856.6, 0.1);
  assert.equal(byId(r, 'pixel').pass, true);     // 1.8m ≥ 4K 픽셀 0.375mm × 3,438 = 1.29m (DEC-227)
  near1(r.values.nearLimit, 1288.3, 0.1);
  assert.equal(byId(r, 'pixel').label, '픽셀이 보이지 않는지');
  assert.match(byId(r, 'pixel').detail, /1\.8m ≥ 4K 픽셀 간격 0\.375mm × 3,438\(1분각\) \(1\.29m\)/);
  near1(r.values.widthAngle, 43.6, 0.1);         // 화면 가로 44° (참고값)
  assert.equal(byId(r, 'near').pass, true);      // 1.8m ≥ 화면 세로 0.81m × 1.0 = 0.81m (최소, DEC-301)
  near1(r.values.nearSize, s65.h * 1.0, 1e-9); near1(r.values.nearEase, s65.h * 1.54, 1e-9);   // 한눈에 보는 거리(권장)
  assert.equal(byId(r, 'near').glance, true);    // 1.8m ≥ 1.25m — 한눈에 들어온다
  assert.equal(byId(r, 'near').label, '가장 가까운 자리');
  assert.match(byId(r, 'near').detail, /^1\.8m ≥ 화면 세로 0\.81m × 1\.0 \(0\.81m\) · 한눈에 들어옵니다\(세로 × 1\.54 = 1\.25m 이상\) · 맨 앞자리 화면 가로 44°$/);
  near1(r.values.lookUp, 15.8, 0.1);             // 위끝 1.71m, 눈 1.2m, 1.8m 앞
  assert.equal(byId(r, 'lookup').pass, true);
  near1(r.values.sideAngle, 48.7, 0.1);          // 좌석 폭 4.1m 의 끝자리
  assert.equal(byId(r, 'side').pass, false);
  assert.equal(byId(r, 'ceiling').pass, true);
  assert.match(byId(r, 'far').detail, /4\.5m ≤ 화면 높이 0\.81m × 6배\(4\.86m\)/);
  assert.match(byId(r, 'side').detail, /49° \(45° 이하 권장\)/);
});

test('③ 경계 — 기준과 꼭 같으면 충족, 조금 넘으면 확인 필요', () => {
  const h = 1000, w = 1000;
  // 가까운 자리 경계는 LED 피치 0.5mm → 0.5 × 2.4384 = 1.2192m 로 잰다(DEC-281, 삼성 Insights '1 mm = 8 ft').
  const at = o => viewChecks({ screenW: w, screenH: h, bottom: 0, ceiling: 3000, near: 2000, far: 6000, eye: 1200, seatSpan: 0,
    pixelKind: 'led', pixelMm: 0.5, ...o });
  assert.equal(byId(at({ far: 6000 }), 'far').pass, true);
  assert.equal(byId(at({ far: 6001 }), 'far').pass, false);
  assert.equal(byId(at({ near: 1219.2 }), 'pixel').pass, true);
  assert.equal(byId(at({ near: 1219.1, far: 6000 }), 'pixel').pass, false);
  assert.match(byId(at({ near: 1219.1 }), 'pixel').detail, /1\.22m < 피치 0\.5mm × 2\.44 \(1\.22m\)/);
  // LED P1.26 은 3,072.384mm 에서 꼭 충족한다(부동소수 꼬리로 떨어지지 않는다).
  assert.equal(byId(at({ near: 3072.384, pixelMm: 1.26 }), 'pixel').pass, true);
  assert.equal(byId(at({ near: 3072.383, pixelMm: 1.26 }), 'pixel').pass, false);
  // LCD 는 픽셀 간격 × 3,438 — 0.5mm 면 1,719mm.
  assert.equal(byId(at({ near: 1719, pixelKind: 'lcd' }), 'pixel').pass, true);
  assert.equal(byId(at({ near: 1718, pixelKind: 'lcd' }), 'pixel').pass, false);
  assert.equal(byId(at({ bottom: 2000 }), 'ceiling').pass, true);    // 위끝 3.0m = 천장
  assert.equal(byId(at({ bottom: 2001 }), 'ceiling').pass, false);
  // 가장 가까운 자리의 최소는 화면 세로 × 1.0 — 세로 1,000mm 면 1,000mm 에서 꼭 충족한다(DEC-301, 이전 표준 1.54 를 최소 1.0 · 권장 1.54 로 나눔). 정사각 화면도 세로로만 잰다.
  assert.equal(byId(at({ near: 1000 }), 'near').pass, true);
  assert.equal(byId(at({ near: 999.9 }), 'near').pass, false);
  // 한눈에 보는 거리(권장)는 화면 세로 × 1.54 — 그보다 가까우면 충족이지만 '눈과 고개를 돌려 봅니다'라고 적는다
  assert.equal(byId(at({ near: 1540 }), 'near').glance, true);
  assert.equal(byId(at({ near: 1539.9 }), 'near').glance, false); assert.equal(byId(at({ near: 1539.9 }), 'near').pass, true);
  assert.match(byId(at({ near: 1200 }), 'near').detail, /한눈에 보는 거리 1\.54m\(세로 × 1\.54\)보다 가까워 눈과 고개를 돌려 봅니다/);
  assert.match(byId(at({ near: 900 }), 'near').detail, /돌아봐도 보기 힘든 거리입니다/);
  // 옆자리 45° 는 좌석 반폭 = 거리 일 때다.
  assert.equal(byId(at({ seatSpan: 4000 }), 'side').pass, true);
  assert.equal(byId(at({ seatSpan: 4010 }), 'side').pass, false);
  // 올려다보는 각도 30°: 위끝 − 눈 = 거리 × tan30°.
  assert.equal(byId(at({ bottom: 1350, near: 2000 }), 'lookup').pass, true);    // (2350 − 1200) / 2000 → 29.9°
  assert.equal(byId(at({ bottom: 1360, near: 2000 }), 'lookup').pass, false);   // 30.1°
  // 화면 위끝이 눈높이 아래면 0°.
  const low = at({ bottom: 0, eye: 1200 });
  assert.equal(low.values.lookUp, 0);
  assert.match(byId(low, 'lookup').detail, /눈높이\(1\.2m\)보다 낮습니다/);
});

test('④ 잘못된 입력은 판정하지 않고 이유를 알린다', () => {
  assert.match(viewChecks({ ...base, screenW: 0 }).error, /화면 크기/);
  assert.match(viewChecks({ ...base, near: 0 }).error, /시청 범위/);
  assert.match(viewChecks({ ...base, near: 5000, far: 4000 }).error, /가까운 자리가 먼 자리보다/);
  assert.match(viewChecks({ ...base, ceiling: 0 }).error, /천장 높이/);
  // LED 피치를 모르면 오류가 아니라 그 항목만 판정하지 않는다(DEC-266 — 피치 칸을 없애고 LED 설계에서만 가져온다)
  { const r = viewChecks({ ...base, pixelKind: 'led', pixelMm: 0 }); assert.equal(r.ok, true); assert.equal(r.total, 5);
    assert.equal(r.checks.find(c => c.id === 'pixel').skipped, true); assert.equal(r.values.nearLimit, null);
    assert.equal(r.checks.find(c => c.id === 'near').skipped, undefined); }    // 화면 크기 기준은 피치가 없어도 판정한다
  assert.match(viewChecks({ ...base, pixelMm: null }).error, /화면 해상도를 확인해 주세요/);
  assert.equal(viewChecks().ok, false);
});

test('⑤ 권장 자리 · 좌우 폭 — 가까운 자리 한계 ~ 화면 높이 × 6, 45° / 60° 를 방 가로로 제한', () => {
  const nearLimit = nearLimitMm({ kind: 'lcd', pixelMm: s65.h / 2160 });
  const g = viewRanges({ screenH: s65.h, near: 1800, far: 4500, roomW: 5100, nearLimit });
  near1(g.recNear, 1288.3, 0.1); near1(g.recFar, 4856.6, 0.1);
  assert.equal(viewRanges({ screenH: s65.h, near: 1800, far: 4500 }), null);    // 가까운 자리 한계 없이는 범위를 정하지 않는다
  near1(g.front.comfort, 1800, 1e-6);          // 1.8 × tan45°
  near1(g.front.view, 2550, 1e-6);             // 1.8 × tan60° = 3.12 → 방 반폭 2.55
  near1(g.back.comfort, 2550, 1e-6);           // 4.5 → 방 반폭
  assert.equal(viewRanges({ screenH: 0, near: 1, far: 2 }), null);
  assert.equal(defaultSeatSpan(5100), 4100);
  assert.equal(defaultSeatSpan(600), 0);
  assert.equal(VIEW_RULES.farFactor, 6); assert.equal(VIEW_RULES.nearArcMin, 3438); assert.equal(VIEW_RULES.ledNearK, 8 * 0.3048); assert.equal(VIEW_RULES.ledNearLabel, '2.44');
  assert.equal(VIEW_RULES.nearFactor, undefined);    // 옛 이름(DEC-227 에서 없앤 × 1.5)은 쓰지 않는다
  assert.equal(VIEW_RULES.nearH, 1.0); assert.equal(VIEW_RULES.nearHLabel, '1.0');    // 최소(DEC-301)
  assert.equal(VIEW_RULES.nearEaseH, 1.54); assert.equal(VIEW_RULES.nearEaseLabel, '1.54');    // 한눈에 보는 거리 — 권장(DEC-299 의 표준값)
  assert.equal(VIEW_RULES.maxWidthAngle, undefined);   // 가로 60° 판정은 1.54H 로 바뀌었다
  assert.equal(VIEW_RULES.maxLookUp, 30); assert.equal(VIEW_RULES.maxSideAngle, 45);
  // 권장 자리의 가까운 쪽 = 최소(1.0H)와 픽셀 거리 중 먼 쪽(DEC-301)
  near1(viewRanges({ screenH: 2000, near: 4000, far: 9000, nearLimit: 1000 }).recNear, 2000, 1e-9);
  near1(viewRanges({ screenH: 2000, near: 4000, far: 9000, nearLimit: 3657.6 }).recNear, 3657.6, 1e-9);
});

test('⑥ 탭 — 두 페이지 모두 [LED 설계] [디스플레이 계산기], 지금 페이지에 표시', () => {
  const index = read('../src/index.html'), disp = read('../src/display.html');
  for (const html of [index, disp]) {
    assert.match(html, /<nav class="siteTabs" aria-label="도구 선택">/);
    assert.match(html, /<link rel="stylesheet" href="\.\/site-tabs\.css\?v=\d+"\/>/);
  }
  assert.match(index, /<a href="\.\/index\.html" class="on" aria-current="page">LED 설계<\/a>\s*<a href="\.\/display\.html">디스플레이 계산기<\/a>/);
  assert.match(disp, /<a href="\.\/index\.html">LED 설계<\/a>\s*<a href="\.\/display\.html" class="on" aria-current="page">디스플레이 계산기<\/a>/);
  // 탭 줄은 단계 표시줄 앞에 있다(LED 설계 화면의 다른 구조는 그대로).
  assert.ok(index.indexOf('class="siteTabs"') < index.indexOf('id="stepNav"'));
});

test('⑦ 새 페이지 — 화면 버전이 LED 설계와 같고, 스크립트가 쓰는 칸이 모두 있다', () => {
  const index = read('../src/index.html'), disp = read('../src/display.html'), app = read('../src/display-app.js');
  const ver = index.match(/화면 버전 v(\d+)/)[1];
  assert.match(disp, new RegExp(`화면 버전 v${ver}<`));
  assert.match(disp, new RegExp(`<script type="module" src="\\./display-app\\.js\\?v=${ver}"></script>`));
  assert.match(app, new RegExp(`from './display-calc\\.js\\?v=${ver}'`));
  const ids = new Set([...app.matchAll(/\$\('#([A-Za-z0-9_]+)'\)/g)].map(m => m[1]));
  for (const id of app.match(/const FIELDS = \[([^\]]+)\]/)[1].match(/'([^']+)'/g).map(s => s.slice(1, -1))) ids.add(id);
  assert.ok(ids.size >= 20, `칸 수 ${ids.size}`);
  for (const id of ids) assert.ok(disp.includes(`id="${id}"`), `display.html 에 #${id} 가 없다`);
});

test('⑧ 따로 돈다 — LED 설계 코드를 불러오지 않고, LED 설계의 저장값은 읽기만 한다', () => {
  const app = read('../src/display-app.js'), calc = read('../src/display-calc.js');
  const imports = [...app.matchAll(/from '\.\/([a-z0-9-]+)\.js/g)].map(m => m[1]);
  // 도면 모듈(DEC-208) · 자리 3D(DEC-221) · LED 설계 좌석 가져오기(DEC-259 — 좌석 '배치 계산'만 같은 함수를 쓴다. 3D · 화면 코드는 여전히 불러오지 않는다)
  // 장표 콘텐츠(DEC-293, screen-slides — 기술 자료 탭과 같은 장표 정의) 도 이 탭의 모듈이다
  assert.deepEqual(imports.sort(), ['display-3d', 'display-calc', 'display-led-seats', 'display-views', 'screen-slides', 'signage-data']);
  // 자리 3D 는 저장소 안의 Three.js 만 불러온다 — LED 설계 탭의 3D(render3d-gl · 가구 · 공간 디자인)를 쓰지 않는다
  const d3 = read('../src/display-3d.js');
  assert.deepEqual([...d3.matchAll(/^import .* from '([^']+)';$/gm)].map(m => m[1].replace(/\?v=\d+$/, '')), ['./vendor/three/three.module.min.js', './screen-slides.js']);
  assert.doesNotMatch(d3.replace(/\/\/.*$/gm, ''), /render3d|furniture|room-design|engine\.js|localStorage/);
  assert.equal([...calc.matchAll(/^import /gm)].length, 0, 'display-calc.js 는 아무것도 불러오지 않는다');
  assert.doesNotMatch(calc, /document|window|localStorage/);
  assert.match(app, /const LED_LAST_KEY = 'svtled_last_v1';/);
  assert.doesNotMatch(app, /setItem\(LED_LAST_KEY/);
  // 쓰는 곳은 이 탭의 상태와, 기술 근거 탭이 그림에 쓰는 이 탭의 화면 · 좌석 요약 두 곳이다(DEC-241). LED 설계의 키에는 쓰지 않는다.
  assert.equal([...app.matchAll(/localStorage\.setItem\(/g)].length, 4, '쓰는 곳은 이 탭의 상태 · 요약 · 가져온 좌석(DEC-259) · 범례 펼침(DEC-328) 네 곳');
  assert.match(app, /localStorage\.setItem\(LED_SEATS_KEY,/);
  assert.match(app, /localStorage\.setItem\(STATE_KEY,/);
  assert.match(app, /localStorage\.setItem\(SUMMARY_KEY,/);
  assert.match(app, /const SUMMARY_KEY = 'svtled_display_summary_v1'/);
  // LED 설계 화면 코드는 새 탭의 화면 코드 · 저장값을 모른다. 예외: 순수 계산 모듈 display-calc 의
  // LED 최소 시청거리(nearLimitMm · VIEW_RULES)만 읽는다 — 04 산출 스펙 '최소 시청거리'(DEC-288).
  const ledApp = read('../src/app.js');
  assert.doesNotMatch(ledApp, /display-app|display-views|svtled_display_v1/);
  assert.deepEqual([...ledApp.matchAll(/^import \{([^}]*)\} from '\.\/display-calc\.js/gm)].map(m => m[1].trim()), ['nearLimitMm, nearSizeMm, VIEW_RULES']);
});

test('⑨ LED 설계에서 구성한 화면 적용 — LED 설계가 적어 둔 요약을 읽기만 하고, 크기는 화면에 보이는 계산 그대로다 (DEC-211)', () => {
  const app = read('../src/display-app.js'), led = read('../src/app.js'), html = read('../src/display.html');
  // 화면: 02 카드에 버튼과 안내 줄이 있고, 주 버튼은 여전히 하나다
  for (const id of ['dcApplyLed', 'dcApplyNote']) assert.equal([...html.matchAll(new RegExp(`id="${id}"`, 'g'))].length, 1, id);
  assert.match(html, /<button type="button" class="tiny" id="dcApplyLed">LED 설계에서 구성한 화면 적용<\/button>/);
  assert.ok(html.indexOf('id="dcApplyLed"') > html.indexOf('data-step="02"') && html.indexOf('id="dcApplyLed"') < html.indexOf('id="dcKind"'));
  // LED 설계 쪽: 요약은 화면에 보이는 값과 같은 계산에서 온다(새 공식 없음) — computeConfig 의 actualW/H, 사이니지는 computeSvFit
  const fn = led.slice(led.indexOf('function lastScreenSummary()'), led.indexOf('function saveLastScreen()'));
  assert.match(fn, /const r = computeConfig\(m, spaceWmm\(\), spaceHmm\(\), opts\(\)\);/);
  assert.match(fn, /w: r\.actualW, h: r\.actualH/);
  assert.match(fn, /const f = computeSvFit\(\);/);
  assert.doesNotMatch(fn, /cabW|cabH|\* *m\.pitch|Math\.(floor|ceil)/, '요약에서 크기를 다시 계산하지 않는다');
  assert.match(led, /function renderReadout\(\) \{\n  saveLastScreen\(\);/, '산출 스펙을 그릴 때마다 요약을 새로 적는다');
  // 디스플레이 계산기 쪽: 그 키를 읽기만 한다. 쓰는 곳은 여전히 이 탭의 상태 한 곳이다
  assert.match(app, /const LED_SCREEN_KEY = 'svtled_last_screen_v1';/);
  assert.match(led, /const LAST_SCREEN_KEY = 'svtled_last_screen_v1';/);
  assert.doesNotMatch(app, /setItem\(LED_SCREEN_KEY|removeItem\(/);
  assert.equal([...app.matchAll(/localStorage\.setItem\(/g)].length, 4);   // 이 탭의 상태 · 요약(DEC-241) · 가져온 좌석(DEC-259) · 범례 펼침(DEC-328)
  // 적용: 종류를 LED 로, 실제 설치 크기를 0.1mm 까지 그대로, 하단 높이도 함께
  const ap = app.slice(app.indexOf('function applyLedScreen()'), app.indexOf("$('#dcModel').innerHTML"));
  assert.match(ap, /\$\('#dcKind'\)\.value = 'led';/);
  assert.match(ap, /const w = Math\.round\(Number\(s\.w\) \* 10\) \/ 10, h = Math\.round\(Number\(s\.h\) \* 10\) \/ 10;/);
  assert.match(ap, /\$\('#dcBottom'\)\.value = String\(Math\.round\(Number\(s\.baseHeight\)\)\);/);
  // 가져온 이름은 크기가 그대로일 때만 보인다(손으로 고치면 'LED 가로 × 세로'로 돌아간다)
  assert.match(app, /const a = \(applied && applied\.w === w && applied\.h === h\) \? applied : null;/);
});

test('⑨ 가장 가까운 자리 = 픽셀이 보이지 않는 거리 — LED 피치 × 2.4384(삼성 1 mm = 8 ft), LCD 픽셀 간격 × 3,438(1분각) (DEC-227 · DEC-281)', () => {
  // 3,438 은 1 ÷ tan(1′) 이다.
  near1(1 / Math.tan(Math.PI / 180 / 60), VIEW_RULES.nearArcMin, 0.5);
  // LED: 피치(mm) × 8 ft = 피치 × 2.4384 m — 삼성 Insights 경험칙(DEC-281).
  assert.equal(nearLimitMm({ kind: 'led', pixelMm: 1 }), 2438.4);
  assert.equal(nearLimitMm({ kind: 'led', pixelMm: 1.26 }), 3072.384);
  assert.equal(nearLimitMm({ kind: 'led', pixelMm: 0.84 }), 2048.256);
  assert.equal(nearLimitMm({ kind: 'led', pixelMm: 2.5 }), 6096);
  // LCD: 4K 는 화면 세로 × 1.59, FHD 는 × 3.18 (기술 근거 탭 04절).
  const h = s65.h;
  near1(nearLimitMm({ kind: 'lcd', pixelMm: h / RESOLUTIONS['4K'][1] }) / h, 1.59, 0.005);
  near1(nearLimitMm({ kind: 'lcd', pixelMm: h / RESOLUTIONS.FHD[1] }) / h, 3.18, 0.005);
  near1(nearLimitMm({ kind: 'lcd', pixelMm: h / RESOLUTIONS.FHD[1] }), 2576.7, 0.1);   // TV 65인치 FHD 2.58m
  assert.deepEqual(Object.keys(RESOLUTIONS), ['FHD', '4K', '8K']);
  assert.equal(nearLimitMm({ kind: 'led', pixelMm: 0 }), null);
  // 사이니지: 바깥 크기가 아니라 대각 · 화면비로 구한 유효 화면 세로 ÷ 세로 해상도.
  const px = code => {
    const m = SIGNAGE_MODELS.find(x => x.model === code), r = m.display.resolution;
    return lcdPixelMm({ diagMm: m.display.screenSizeCm * 10, resW: r.width, resH: r.height, screenH: m.physical.heightMm });
  };
  near1(nearLimitMm({ kind: 'lcd', pixelMm: px('QM65C') }), 1271.9, 0.1);   // 4K 65인치 1.27m
  near1(nearLimitMm({ kind: 'lcd', pixelMm: px('QM32C') }), 1250.1, 0.1);   // FHD 32인치 1.25m
  // 대각이 없으면 화면 세로를 그대로, 해상도가 없으면 null.
  assert.equal(lcdPixelMm({ resH: 1000, screenH: 500 }), 0.5);
  assert.equal(lcdPixelMm({ diagMm: 1000, resW: 0, resH: 0, screenH: 500 }), null);
});

test('⑩ 화면 — TV 해상도 · LED 피치 칸이 판정에 들어가고, 가져온 LED 의 피치도 칸에 넣는다 (DEC-227)', () => {
  const html = read('../src/display.html'), app = read('../src/display-app.js');
  assert.match(html, /<select id="dcRes"><option value="FHD">FHD \(세로 1080\)<\/option><option value="4K" selected>4K \(세로 2160\)<\/option><option value="8K">8K \(세로 4320\)<\/option><\/select>/);
  assert.match(html, /<label class="field" hidden><span class="lab">피치 \(mm\)<\/span><input type="number" id="dcLedPitch" value=""/);   // 칸은 숨긴다(DEC-266)
  assert.ok(html.indexOf('id="dcRes"') > html.indexOf('id="dcKindInch"') && html.indexOf('id="dcRes"') < html.indexOf('id="dcKindLed"'));
  assert.ok(html.indexOf('id="dcLedPitch"') > html.indexOf('id="dcKindLed"'));
  assert.match(app, /'dcRes'/); assert.match(app, /'dcLedPitch'/);
  assert.match(app, /pixelKind: scr\?\.pixelKind, pixelMm: scr\?\.pixelMm/);
  assert.match(app, /\$\('#dcLedPitch'\)\.value = String\(Number\(s\.pitch\)\)/);
});
