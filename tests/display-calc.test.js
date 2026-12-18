// 디스플레이 계산기(별도 탭) — 보기 판정 여섯 가지와 새 페이지의 계약. (오너 요청 2026-12-18, DEC-205)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ASPECTS, VIEW_RULES, screenFromInches, diagonalInches, defaultSeatSpan, viewChecks, viewRanges }
  from '../src/display-calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const near1 = (a, b, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
const byId = (r, id) => r.checks.find(c => c.id === id);
// 기준 예: 65인치(16:9) · 방 가로 5.1m · 천장 2.7m · 하단 0.9m · 시청 1.8~4.5m · 눈높이 1.2m.
const s65 = screenFromInches(65);
const base = { screenW: s65.w, screenH: s65.h, bottom: 900, ceiling: 2700, near: 1800, far: 4500, eye: 1200,
  seatSpan: defaultSeatSpan(5100) };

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
  assert.deepEqual(r.checks.map(c => c.id), ['far', 'near', 'width', 'lookup', 'side', 'ceiling']);
  assert.equal(r.passed, 5);
  assert.equal(byId(r, 'far').pass, true);       // 4.5m ≤ 0.81 × 6 = 4.86m
  near1(r.values.farLimit, 4856.6, 0.1);
  assert.equal(byId(r, 'near').pass, true);      // 1.8m ≥ 0.81 × 1.5 = 1.21m
  near1(r.values.nearLimit, 1214.1, 0.1);
  near1(r.values.widthAngle, 43.6, 0.1);         // 화면 가로 44°
  assert.equal(byId(r, 'width').pass, true);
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
  const at = o => viewChecks({ screenW: w, screenH: h, bottom: 0, ceiling: 3000, near: 2000, far: 6000, eye: 1200, seatSpan: 0, ...o });
  assert.equal(byId(at({ far: 6000 }), 'far').pass, true);
  assert.equal(byId(at({ far: 6001 }), 'far').pass, false);
  assert.equal(byId(at({ near: 1500 }), 'near').pass, true);
  assert.equal(byId(at({ near: 1499, far: 6000 }), 'near').pass, false);
  assert.equal(byId(at({ bottom: 2000 }), 'ceiling').pass, true);    // 위끝 3.0m = 천장
  assert.equal(byId(at({ bottom: 2001 }), 'ceiling').pass, false);
  // 가로 각도 60° 는 거리 = 가로 × (√3 / 2) 일 때다.
  assert.equal(byId(at({ near: 867 }), 'width').pass, true);
  assert.equal(byId(at({ near: 860 }), 'width').pass, false);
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
  assert.equal(viewChecks().ok, false);
});

test('⑤ 권장 자리 · 좌우 폭 — 화면 높이 × 1.5 ~ × 6, 45° / 60° 를 방 가로로 제한', () => {
  const g = viewRanges({ screenH: s65.h, near: 1800, far: 4500, roomW: 5100 });
  near1(g.recNear, 1214.1, 0.1); near1(g.recFar, 4856.6, 0.1);
  near1(g.front.comfort, 1800, 1e-6);          // 1.8 × tan45°
  near1(g.front.view, 2550, 1e-6);             // 1.8 × tan60° = 3.12 → 방 반폭 2.55
  near1(g.back.comfort, 2550, 1e-6);           // 4.5 → 방 반폭
  assert.equal(viewRanges({ screenH: 0, near: 1, far: 2 }), null);
  assert.equal(defaultSeatSpan(5100), 4100);
  assert.equal(defaultSeatSpan(600), 0);
  assert.equal(VIEW_RULES.farFactor, 6); assert.equal(VIEW_RULES.nearFactor, 1.5);
  assert.equal(VIEW_RULES.maxWidthAngle, 60); assert.equal(VIEW_RULES.maxLookUp, 30); assert.equal(VIEW_RULES.maxSideAngle, 45);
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
  assert.deepEqual(imports.sort(), ['display-3d', 'display-calc', 'display-views', 'signage-data']);   // 도면 모듈(DEC-208) · 자리 3D(DEC-221)
  // 자리 3D 는 저장소 안의 Three.js 만 불러온다 — LED 설계 탭의 3D(render3d-gl · 가구 · 공간 디자인)를 쓰지 않는다
  const d3 = read('../src/display-3d.js');
  assert.deepEqual([...d3.matchAll(/^import .* from '([^']+)';$/gm)].map(m => m[1]), ['./vendor/three/three.module.min.js']);
  assert.doesNotMatch(d3.replace(/\/\/.*$/gm, ''), /render3d|furniture|room-design|engine\.js|localStorage/);
  assert.equal([...calc.matchAll(/^import /gm)].length, 0, 'display-calc.js 는 아무것도 불러오지 않는다');
  assert.doesNotMatch(calc, /document|window|localStorage/);
  assert.match(app, /const LED_LAST_KEY = 'svtled_last_v1';/);
  assert.doesNotMatch(app, /setItem\(LED_LAST_KEY/);
  assert.equal([...app.matchAll(/localStorage\.setItem\(/g)].length, 1, '쓰는 곳은 이 탭의 상태 한 곳');
  assert.match(app, /localStorage\.setItem\(STATE_KEY,/);
  // LED 설계 화면 코드는 새 탭을 모른다.
  assert.doesNotMatch(read('../src/app.js'), /display-calc|display-app|display-views|svtled_display_v1/);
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
  assert.equal([...app.matchAll(/localStorage\.setItem\(/g)].length, 1);
  // 적용: 종류를 LED 로, 실제 설치 크기를 0.1mm 까지 그대로, 하단 높이도 함께
  const ap = app.slice(app.indexOf('function applyLedScreen()'), app.indexOf("$('#dcModel').innerHTML"));
  assert.match(ap, /\$\('#dcKind'\)\.value = 'led';/);
  assert.match(ap, /const w = Math\.round\(Number\(s\.w\) \* 10\) \/ 10, h = Math\.round\(Number\(s\.h\) \* 10\) \/ 10;/);
  assert.match(ap, /\$\('#dcBottom'\)\.value = String\(Math\.round\(Number\(s\.baseHeight\)\)\);/);
  // 가져온 이름은 크기가 그대로일 때만 보인다(손으로 고치면 'LED 가로 × 세로'로 돌아간다)
  assert.match(app, /const a = \(applied && applied\.w === w && applied\.h === h\) \? applied : null;/);
});
