// 디스플레이 계산기 — 도면 세 가지(측면 · 전면 · 상단 보기)와 자리 구역. (오너 요청 2026-12-18 '이것처럼 되게 해줘', DEC-208)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VIEW_RULES, screenFromInches, defaultSeatSpan, viewRanges, seatZone, zoneGroup, planCellSize, planRows, seatInfo, nearLimitMm }
  from '../src/display-calc.js';
import { sideViewSvg, frontViewSvg, planViewSvg, zoneText, rowEndAngles, bdmTableHtml } from '../src/display-views.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const near1 = (a, b, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
// 기준 예(참고 화면과 같은 값): 65인치 · 방 5.1 × 5.0m · 천장 2.7m · 하단 0.9m · 시청 1.8~4.5m · 눈높이 1.2m.
const s65 = screenFromInches(65);
const NL = nearLimitMm({ kind: 'lcd', pixelMm: s65.h / 2160 });     // 65인치 4K 의 가장 가까운 자리 한계 1.29m (DEC-227)
const P = { roomW: 5100, roomD: 5000, ceiling: 2700, screenW: s65.w, screenH: s65.h, bottom: 900,
  near: 1800, far: 4500, eye: 1200, seatSpan: defaultSeatSpan(5100), pick: null, nearLimit: NL };
const texts = svg => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);

test('① 자리 구역 — 권장 거리(가까운 자리 한계 ~ 화면 높이 × 6) 안에서 45° 이내는 편한 자리, 60° 이내는 볼 수 있는 자리', () => {
  const z = (x, d) => seatZone({ x, d, screenH: s65.h, nearLimit: NL });
  assert.equal(z(0, 1800), 'comfort');
  assert.equal(z(1800, 1800), 'comfort');            // 딱 45°
  assert.equal(z(2050, 1800), 'view');               // 49° — 맨 앞줄 끝자리
  assert.equal(z(-2050, 1800), 'view');              // 좌우 대칭
  assert.equal(z(2400, 1300), 'side');               // 62°
  assert.equal(z(0, 1000), 'near');                  // 1.29m 보다 가깝다
  assert.equal(z(0, 1288), 'near'); assert.equal(z(0, 1289), 'comfort');    // 경계 = 4K 픽셀 간격 × 3,438
  assert.equal(seatZone({ x: 0, d: 1800, screenH: s65.h }), 'near');       // 한계 없이는 권장 범위로 치지 않는다
  assert.equal(z(0, 5000), 'far');                   // 4.86m 보다 멀다
  assert.equal(seatZone({ x: 0, d: 0, screenH: s65.h, nearLimit: NL }), 'near');
  assert.deepEqual(['comfort', 'view', 'near', 'far', 'side'].map(zoneGroup), ['comfort', 'view', 'out', 'out', 'out']);
  // 새 기준을 만들지 않았다 — 요약(viewRanges)과 같은 각도 · 같은 배수를 쓴다.
  const src = read('../src/display-calc.js'), fn = src.slice(src.indexOf('export function seatZone'), src.indexOf('export const zoneGroup'));
  assert.match(fn, /d < Math\.max\(nearLimit, nearSizeMm\(screenH\)\)/); assert.match(fn, /R\.farFactor/);    // DEC-299
  assert.match(fn, /R\.comfortAngle/); assert.match(fn, /R\.viewAngle/);
  assert.doesNotMatch(fn, /\b(45|60|1\.5|6)\b/);
});

test('② 평면도 칸 — 줄마다 빈틈없이 방 가로를 덮고 좌우 대칭이며, 구역 경계가 요약의 폭과 맞는다', () => {
  assert.equal(planCellSize(5100, 5000), 250);
  assert.equal(planCellSize(12000, 9000), 500);
  assert.equal(planCellSize(26000, 13000), 1000);
  const rows = planRows({ roomW: 5100, roomD: 5000, screenH: s65.h, nearLimit: NL });
  assert.equal(rows.length, 20);
  for (const r of rows) {
    assert.equal(r.runs[0].x0, -2550); assert.equal(r.runs.at(-1).x1, 2550);
    for (let i = 1; i < r.runs.length; i++) assert.equal(r.runs[i].x0, r.runs[i - 1].x1);
    assert.deepEqual(r.runs.map(u => u.zone), r.runs.map(u => u.zone).reverse(), '좌우 대칭');
    near1(r.runs[0].x0, -r.runs.at(-1).x1, 1e-9);
  }
  // 화면 바로 앞(1.29m 안쪽)과 맨 뒤(4.86m 바깥)는 전부 권장 범위 밖
  for (const j of [0, 1, 2, 3, 19]) assert.deepEqual(rows[j].runs.map(u => u.zone), ['out']);
  // 맨 앞줄(1.8m)이 지나는 줄: 가운데는 편한 자리, 양옆은 볼 수 있는 자리. 편한 폭은 요약의 ±1.8m 와 한 칸 안에서 같다.
  const front = rows.find(r => r.d0 <= 1800 && r.d1 > 1800), mid = front.runs.find(u => u.zone === 'comfort');
  assert.deepEqual(front.runs.map(u => u.zone), ['view', 'comfort', 'view']);
  near1(mid.x1, viewRanges({ screenH: s65.h, near: 1800, far: 4500, roomW: 5100, nearLimit: NL }).front.comfort, 250);
  // 맨 뒷줄(4.5m)이 지나는 줄: 방 가로 전체가 편한 자리
  assert.deepEqual(rows.find(r => r.d0 <= 4500 && r.d1 > 4500).runs.map(u => u.zone), ['comfort']);
  assert.deepEqual(planRows({ roomW: 0, roomD: 5000, screenH: 800, nearLimit: NL }), []);
  assert.deepEqual(planRows({ roomW: 5100, roomD: 5000, screenH: 800 }), []);
});

test('③ 고른 자리 — 거리 · 가운데 기준 각도 · 화면 가로가 차지하는 각도', () => {
  const c = seatInfo({ x: 0, d: 1800, screenW: s65.w, screenH: s65.h, nearLimit: NL });
  assert.equal(c.zone, 'comfort'); near1(c.offAxis, 0, 1e-9);
  near1(c.widthAngle, 43.6, 0.1);                    // 판정 '맨 앞자리 화면 가로 44°' 와 같은 값
  const s = seatInfo({ x: 800, d: 3200, screenW: s65.w, screenH: s65.h, nearLimit: NL });
  near1(s.offAxis, 14.04, 0.01); near1(s.widthAngle, 23.96, 0.01);
  assert.equal(seatInfo({ x: -800, d: 3200, screenW: s65.w, screenH: s65.h }).widthAngle.toFixed(6), s.widthAngle.toFixed(6));
  assert.equal(seatInfo({ x: 0, d: 0, screenW: 1000, screenH: 500 }), null);
  assert.equal(zoneText('comfort').label, '편한 자리');
  assert.equal(zoneText('view').label, '볼 수 있는 자리');
  for (const z of ['near', 'far', 'side']) { assert.equal(zoneText(z).tone, 'out'); assert.match(zoneText(z).label, /^권장 범위 밖 · /); }
});

test('④ 측면 보기 — 하단 높이 0.90 · 화면 세로 0.81(DEC-251, 예전 위 1.71 대신) · 천장 2.70 · 깊이 5.00 · 자리 1.80 / 4.50 · 올려다보는 각도 16°', () => {
  const svg = sideViewSvg(P), t = texts(svg);
  for (const v of ['하단 높이', '0.90', '화면 세로', '0.81', '2.70', '5.00', '1.80', '4.50', '16°']) assert.ok(t.includes(v), `측면 보기에 ${v} 가 없다: ${t}`);
  assert.equal([...svg.matchAll(/class="dvHead"/g)].length, 2, '앉은 사람 둘(맨 앞 · 맨 뒤)');
  assert.equal([...svg.matchAll(/class="dvSight/g)].length, 4, '시선 네 줄(두 자리 × 화면 위 · 아래)');
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
});

test('⑤ 전면 보기 — 화면 1.44 × 0.81 · 방 가로 5.10 · 천장 2.70 · 눈 1.20', () => {
  const svg = frontViewSvg(P), t = texts(svg);
  for (const v of ['1.44', '0.81', '5.10', '2.70', '눈 1.20']) assert.ok(t.includes(v), `전면 보기에 ${v} 가 없다: ${t}`);
  assert.match(svg, /class="dvScreenFace"/); assert.match(svg, /class="dvEye"/);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
});

test('⑥ 상단 보기 — 기준 예의 숫자: 맨 앞 ±1.8 / ±2.55 · 맨 뒤 ±2.55 / ±2.55 · 끝자리 49° · 24°', () => {
  const svg = planViewSvg(P), t = texts(svg);
  assert.ok(t.includes('맨 앞줄 · ±1.8 / ±2.55 m'), String(t));
  assert.ok(t.includes('맨 뒷줄 · ±2.55 / ±2.55 m'), String(t));
  assert.equal(t.filter(x => x === '49°').length, 2); assert.equal(t.filter(x => x === '24°').length, 2);
  // 끝자리 = 방 가로에서 양쪽 벽 여유 0.5m 를 뺀 ±2.05m(기존 규칙) → 앞줄 48.7° · 뒷줄 24.5°
  for (const v of ['1.80', '4.50', '5.00', '5.10']) assert.ok(t.includes(v), v);
  // 맨 앞줄 끝자리 49° 는 45 ~ 60° 구간이라 주황(warn), 맨 뒷줄 24° 는 45° 이하라 검정이다(구간별 색, DEC-225)
  assert.equal([...svg.matchAll(/class="dvSeat warn"/g)].length, 2);
  assert.equal([...svg.matchAll(/class="dvSeat"/g)].length, 2);
  assert.equal(VIEW_RULES.maxSideAngle, 45);
  for (const z of ['comfort', 'view', 'out']) assert.match(svg, new RegExp(`class="dvZone ${z}"`));
  assert.equal([...svg.matchAll(/class="dvRay"/g)].length, 2);          // 45° 점선 좌우
  assert.equal([...svg.matchAll(/class="dvRay long"/g)].length, 2);     // 60° 긴 점선 좌우
  // 누른 점을 방 좌표로 바꾸는 값이 그림에 들어 있다
  const m = svg.match(/data-cx="([\d.]+)" data-oy="([\d.]+)" data-s="([\d.e-]+)" data-room-w="5100" data-room-d="5000"/);
  assert.ok(m, '좌표 값이 없다'); assert.ok(Number(m[3]) > 0);
  assert.doesNotMatch(svg, /class="dvPick"/);
  assert.match(svg, /class="dvHit"\/><\/svg>$/, '누르는 면이 맨 위에 있다');
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  const picked = planViewSvg({ ...P, pick: { x: 800, d: 3200 } });
  assert.match(picked, /class="dvPick"/); assert.match(picked, /class="dvPickLine"/);
});

test('⑦ 방보다 먼 자리 · 방보다 넓은 화면 · 좌석 폭 0 에서도 그림이 깨지지 않는다', () => {
  for (const p of [{ ...P, roomD: 4000 }, { ...P, screenW: 6000, screenH: 3375 }, { ...P, seatSpan: 0 },
    { ...P, roomW: 26000, roomD: 13000, far: 12000 }, { ...P, bottom: 2200 }]) {
    for (const f of [sideViewSvg, frontViewSvg, planViewSvg]) {
      const svg = f(p);
      assert.match(svg, /^<svg class="dvSvg" viewBox="0 0 \d+ \d+"/); assert.match(svg, /<\/svg>$/);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
      assert.doesNotMatch(svg, /(width|height)="-/);
    }
  }
  assert.doesNotMatch(planViewSvg({ ...P, seatSpan: 0 }), /class="dvSeat/);
});

test('⑧ 도면 모듈은 화면을 모른다 — 계산 모듈만 불러오고, 색 값을 직접 쓰지 않는다', () => {
  const src = read('../src/display-views.js'), code = src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const imports = [...src.matchAll(/from '\.\/([a-z0-9-]+)\.js/g)].map(m => m[1]);
  assert.deepEqual(imports, ['display-calc']);
  assert.doesNotMatch(code, /document|window|localStorage/);
  assert.doesNotMatch(code, /#[0-9A-Fa-f]{3,8}\b|rgba?\(/, '색은 display.css 가 정한다');
  const ver = read('../src/index.html').match(/화면 버전 v(\d+)/)[1];
  assert.match(src, new RegExp(`from './display-calc\\.js\\?v=${ver}'`));
  assert.match(read('../src/display-app.js'), new RegExp(`from './display-views\\.js\\?v=${ver}'`));
});

test('⑨ 화면 계약 — 방 깊이 칸 · 도면 세 칸 · 고른 자리 · 구역 색 이름표', () => {
  const html = read('../src/display.html'), app = read('../src/display-app.js'), css = read('../src/display.css');
  for (const id of ['dcRoomD', 'dcViews', 'dcSide', 'dcFront', 'dcPlan', 'dcPick', 'dcPickClear', 'dcViewNote', 'dcChecks', 'dcScore']) {
    assert.equal([...html.matchAll(new RegExp(`id="${id}"`, 'g'))].length, 1, id);
  }
  assert.match(app, /const FIELDS = \['dcRoomW', 'dcRoomD',/);                       // 방 깊이도 저장 · 복원
  assert.match(app, /if \(hasD\) \$\('#dcRoomD'\)\.value = String\(Number\(s\.spaceD\) \/ 1000\);/);   // LED 설계의 깊이는 읽기만
  assert.match(app, /if \(pick && \(Math\.abs\(pick\.x\) > roomW \/ 2 \|\| pick\.d > roomD\)\) pick = null;/);
  for (const k of ['--dv-comfort', '--dv-view', '--dv-out']) assert.match(css, new RegExp(`${k}:#[0-9A-F]{6}`), k);
  assert.match(css, /--dv-line:var\(--ink\)/);                                       // 선 · 글자는 LED 설계 탭의 글자색(DEC-210)
  // 주 버튼은 여전히 하나다.
  assert.equal([...html.matchAll(/class="[^"]*\bprimary\b[^"]*"/g)].length, 1);
});

test('⑩ 전면 보기 — 맨 앞줄에 앉은 사람 뒷모습 셋, 실제 치수로 눈이 앉은 눈높이에 온다 (DEC-217)', async () => {
  const { frontViewers, VIEWER_PITCH } = await import('../src/display-views.js');
  assert.equal(VIEWER_PITCH, 700);
  assert.deepEqual(frontViewers(5100), [-700, 0, 700]);
  assert.deepEqual(frontViewers(1800), [0]);                 // 좁은 방에서는 벽을 넘는 자리를 뺀다
  assert.deepEqual(frontViewers(400), []);
  const svg = frontViewSvg(P);
  assert.equal((svg.match(/<g class="dvViewer">/g) || []).length, 3);
  const heads = [...svg.matchAll(/<ellipse class="dvBackBody" cx="([\d.]+)" cy="([\d.]+)" rx="([\d.]+)" ry="([\d.]+)"\/>/g)];
  assert.equal(heads.length, 3);
  // 머리 가운데는 눈높이 + 15mm, 반폭 78mm — 화면 크기와 같은 축척(px/mm)으로 그린다. 좌표가 소수 한 자리라 축척에 1~2% 반올림 오차가 있다
  const sc = Number(heads[0][3]) / 78;
  const eyeY = Number(svg.match(/<line x1="[\d.]+" y1="([\d.]+)"[^>]*class="dvEye"/)[1]);
  assert.ok(Math.abs((eyeY - Number(heads[1][2])) / sc - 15) < 5, '머리 가운데가 눈높이 위 15mm 가 아니다');
  assert.ok(Math.abs((Number(heads[2][1]) - Number(heads[1][1])) / sc - 700) < 25, '사람 간격이 700mm 가 아니다');
  // 눈높이를 바꾸면 사람도 함께 움직인다
  const up = frontViewSvg({ ...P, eye: 1400 });
  const y2 = Number(up.match(/<ellipse class="dvBackBody" cx="[\d.]+" cy="([\d.]+)"/)[1]);
  assert.ok(y2 < Number(heads[0][2]));
  // 사람은 화면 뒤가 아니라 앞에 그린다(눈높이 선은 그 위)
  assert.ok(svg.indexOf('dvScreenFace') < svg.indexOf('dvViewer') && svg.indexOf('dvViewer') < svg.indexOf('class="dvEye"'));
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
});

test('⑪ 상단 보기 시야 부채꼴 — 고른 자리에서 화면 양 끝까지, 각도는 고른 자리의 화면 가로 각도와 같다 (DEC-220)', () => {
  assert.doesNotMatch(planViewSvg(P), /class="dvCone"/);          // 고르기 전에는 없다
  const pick = { x: 800, d: 3200 }, svg = planViewSvg({ ...P, pick }), t = texts(svg);
  const cone = svg.match(/<path class="dvCone" d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)H([\d.]+)Z"\/>/);
  assert.ok(cone, '부채꼴이 없다');
  const dot = svg.match(/<circle class="dvPick" cx="([\d.]+)" cy="([\d.]+)"/);
  assert.equal(cone[1], dot[1]); assert.equal(cone[2], dot[2]);    // 꼭짓점 = 고른 자리
  const ds = svg.match(/data-cx="([\d.]+)" data-oy="([\d.]+)" data-s="([\d.e-]+)"/);
  const cx = Number(ds[1]), oy = Number(ds[2]), sc = Number(ds[3]);
  assert.equal(Number(cone[4]), Math.round(oy * 10) / 10);         // 화면 벽
  assert.ok(Math.abs((Number(cone[3]) - cx) / sc + P.screenW / 2) < 2 && Math.abs((Number(cone[5]) - cx) / sc - P.screenW / 2) < 2, '화면 양 끝이 아니다');
  const info = seatInfo({ ...pick, screenW: P.screenW, screenH: P.screenH, nearLimit: NL });
  assert.ok(t.includes(`${Math.round(info.widthAngle)}°`));
  assert.ok(svg.indexOf('dvCone') < svg.indexOf('class="dvPick"'), '점이 부채꼴 위에 있다');
  assert.match(svg, /class="dvHit"\/><\/svg>$/);
});

test('⑫ 숫자를 넣고 바로 도면을 누르면 첫 클릭이 살아 있다 — change 는 값이 그대로면 다시 그리지 않는다 (DEC-220)', () => {
  const app = read('../src/display-app.js');
  assert.match(app, /addEventListener\('change', \(\) => \{ if \(fieldSig\(\) === drawnSig\) return; saveState\(\); render\(\); \}\)/);
  assert.match(app, /function render\(\) \{\n  drawnSig = fieldSig\(\);/, 'render 가 그린 때의 값을 기억해야 한다');
});

test('⑬ 자리에서 본 3D 장면 — 고르기 전 맨 뒷줄 가운데, 고르면 그 자리 · 앉은 눈높이에서 화면 가운데를 본다 (DEC-221)', async () => {
  const { seatViewSpec, SEAT3D, EH_SAMPLES } = await import('../src/display-views.js');
  const sp = seatViewSpec(P);
  assert.deepEqual(sp.seat, { x: 0, d: 4500, picked: false });
  assert.deepEqual(sp.camera, { x: 0, y: 1200, z: 4500 });
  assert.deepEqual(sp.target, { x: 0, y: 900 + P.screenH / 2, z: 0 });
  assert.deepEqual(sp.screen, { w: P.screenW, h: P.screenH, bottom: 900 });
  assert.deepEqual(sp.room, { w: 5100, d: 5000, h: 2700 });
  const picked = seatViewSpec({ ...P, pick: { x: -800, d: 3200 } });
  assert.deepEqual(picked.camera, { x: -800, y: 1200, z: 3200 });
  const info = seatInfo({ x: -800, d: 3200, screenW: P.screenW, screenH: P.screenH, nearLimit: NL });
  assert.equal(picked.info.widthAngle, info.widthAngle);           // 부채꼴 · 고른 자리 칸과 같은 각도
  // 의자: 맨 앞줄부터 1m 간격, 좌석 폭(±2.05m) 안에 0.65m 간격
  assert.deepEqual([...new Set(sp.chairs.map(c => c.z))], [1800, 2800, 3800]);   // 4.8m 는 방 깊이 − 0.3m(4.7m)를 넘는다
  assert.deepEqual([...new Set(sp.chairs.map(c => c.x))].sort((a, b) => a - b), [-1950, -1300, -650, 0, 650, 1300, 1950]);
  assert.equal(SEAT3D.rowPitch, 1000); assert.equal(SEAT3D.seatPitch, 650);
  // 글자 시험판: 4 · 3 · 2.5 · 2% EH, 높이 = 화면 세로 × %EH, 색 이름표는 BDM 기준선과 같다
  assert.deepEqual(EH_SAMPLES.map(s => [s.id, s.eh]), [['bdm4', 4], ['bdm3', 3], ['bdm25', 2.5], ['bdm2', 2]]);
  for (const s of sp.samples) assert.ok(Math.abs(s.h - P.screenH * s.eh / 100) < 1e-9);
  // 그릴 수 없는 입력
  assert.equal(seatViewSpec({ ...P, screenH: 0 }), null);
  assert.equal(seatViewSpec({ ...P, near: 5000, far: 4000 }), null);
});

test('⑭ 화면 계약 — 자리 3D 칸 · 처음 시점 버튼, 3D 는 한 번만 만들고 seatViewSpec 값을 그대로 넘긴다 (DEC-221)', () => {
  const html = read('../src/display.html'), app = read('../src/display-app.js');
  for (const id of ['dcSeat3d', 'dcSeat3dWhere', 'dcSeat3dReset', 'dcSeat3dT']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(app, /if \(!seat3d\) seat3d = createSeatView\(\$\('#dcSeat3d'\)\);\n  seat3d\.update\(spec\);/);
  assert.match(app, /const spec = seatViewSpec\(p\);/);
});

test('⑮ 3D 앉은 관객 — 고른 자리와 겹치는 의자만 비우고 나머지 의자마다 눈높이에 맞춰 앉힌다 (DEC-223)', async () => {
  const { seatViewSpec, VIEWER3D, OWN_SEAT } = await import('../src/display-views.js');
  assert.deepEqual({ ...OWN_SEAT }, { x: 600, z: 700 });
  assert.deepEqual({ ...VIEWER3D }, { headW: 156, headH: 220, headD: 195, headLift: 10, shoulderDrop: 230, shoulderW: 450, seat: 450 });
  // 고르기 전(맨 뒷줄 가운데 4.5m): 의자 줄 1.8 · 2.8 · 3.8m 는 모두 0.7m 이상 앞이라 빈 의자가 없다
  const sp = seatViewSpec(P);
  assert.equal(sp.viewers.length, sp.chairs.length);
  assert.ok(sp.viewers.every(v => v.eye === 1200));
  assert.equal(sp.viewerBody, VIEWER3D);
  // 의자 가운데(0, 2.8m)를 고르면 그 의자 하나만 빈다
  const one = seatViewSpec({ ...P, pick: { x: 0, d: 2800 } });
  assert.deepEqual(one.chairs.filter(c => c.own).map(c => [c.x, c.z]), [[0, 2800]]);
  assert.equal(one.viewers.length, one.chairs.length - 1);
  // 의자 사이(325, 2.8m)를 고르면 양옆 두 의자가 빈다 — 내 몸과 겹치는 관객은 없다
  const mid = seatViewSpec({ ...P, pick: { x: 325, d: 2800 } });
  assert.deepEqual(mid.chairs.filter(c => c.own).map(c => c.x), [0, 650]);
  for (const v of mid.viewers) assert.ok(Math.abs(v.x - 325) >= 600 || Math.abs(v.z - 2800) >= 700);
  // 눈높이를 바꾸면 관객 눈도 따라간다
  assert.ok(seatViewSpec({ ...P, eye: 1100 }).viewers.every(v => v.eye === 1100));
});

test('⑯ 화면 계약 — 앉은 관객 표시 칸, 3D 는 관객 치수를 spec 으로만 받는다, 시험판은 흰 바탕 한글 · 영문 (DEC-223 · DEC-232)', () => {
  const html = read('../src/display.html'), app = read('../src/display-app.js'), g3 = read('../src/display-3d.js');
  // DEC-232 에서 켜기/끄기 칸을 보임 · 반투명 · 숨김 세 단계로 바꿨다(의도적 변경)
  assert.match(html, /<div class="seg" id="dcSeat3dPeople"><button type="button" data-people="show" class="on">보임<\/button><button type="button" data-people="ghost">반투명<\/button><button type="button" data-people="hide">숨김<\/button><\/div>/);
  assert.match(app, /seat3d\?\.setPeople\(people\)/);
  assert.match(g3, /viewerMeshes\(list, spec\.viewerBody, people === 'ghost'\)/);
  assert.match(g3, /people === 'ghost' \? \[\.\.\.spec\.viewers\]\.sort\(\(a, b\) => dist\(a\) - dist\(b\)\)/);
  assert.match(g3, /const chairs = spec\.chairs\.filter\(c => !c\.own\);/);
  assert.match(g3, /const KO = '가나다라마바사아자차카타파하', EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';/);
  // 이름표 색은 도면의 읽힘 단계 색과 같다(DEC-308: ×5 · ×6 은 신호등형 --rd-y · --rd-o)
  const css = read('../src/display.css');
  for (const [k, c, v] of [['bdm2', 'bdm2', '#00695C'], ['bdm25', 'rd-y', '#E9B800'], ['bdm3', 'rd-o', '#F07C1A'], ['bdm4', 'bdm4', '#8A9097']]) {
    assert.match(css, new RegExp(`--${c}:${v}`)); assert.match(g3, new RegExp(`${k}: '${v}'`));
  }
});

// ── 끝자리 각도의 구간별 색과 설명 (DEC-225) ─────────────────────────────────────────────
// 오너 질문 '69도 47도는 무슨 뜻이야?' — 숫자만 있고 뜻이 없었고, 맨 뒷줄은 45° 를 넘어도 색이 바뀌지 않았다.
test('⑰ 끝자리 각도 — 두 줄 모두 구간별 색(45° 이하 검정 · 60° 이하 주황 · 그 밖 빨강)이고, 기준은 VIEW_RULES 다', () => {
  // 오너 화면과 같은 값: 방 가로 10.6m · 끝자리 ±4.75m · 맨 앞줄 1.8m → 69°, 맨 뒷줄 4.5m → 47°
  const big = { roomW: 10600, seatSpan: 9500, near: 1800, far: 4500 };
  const e = rowEndAngles(big);
  assert.equal(e.end, 4750);
  assert.deepEqual(e.rows.map(r => [r.name, Math.round(r.angle), r.grade, r.label]),
    [['맨 앞줄', 69, 'out', '권장 범위 밖'], ['맨 뒷줄', 47, 'warn', '볼 수 있는 자리']]);
  // 경계 — 기준 값과 같으면 안쪽 구간이다(판정 viewChecks 의 '이하'와 같은 방향).
  const at = deg => rowEndAngles({ roomW: 99000, seatSpan: 2 * 1000 * Math.tan(deg * Math.PI / 180), near: 1000, far: 1000 }).rows[0].grade;
  assert.equal(at(VIEW_RULES.comfortAngle - 0.01), ''); assert.equal(at(VIEW_RULES.comfortAngle + 0.01), 'warn');
  assert.equal(at(VIEW_RULES.viewAngle - 0.01), 'warn'); assert.equal(at(VIEW_RULES.viewAngle + 0.01), 'out');
  assert.equal(VIEW_RULES.comfortAngle, 45); assert.equal(VIEW_RULES.viewAngle, 60);
  // 도면 — 점과 숫자가 같은 색 표식을 쓴다. 맨 뒷줄도 색이 바뀐다.
  const svg = planViewSvg({ ...P, ...big, roomD: 14000 });
  assert.equal([...svg.matchAll(/class="dvSeat out"/g)].length, 2);
  assert.equal([...svg.matchAll(/class="dvSeat warn"/g)].length, 2);
  assert.equal([...svg.matchAll(/class="dvLabel out"[^>]*>69°</g)].length, 2);
  assert.equal([...svg.matchAll(/class="dvLabel warn"[^>]*>47°</g)].length, 2);
  // 끝자리가 없으면(자리 폭 0) 점 · 숫자 · 표의 설명이 모두 없다.
  assert.deepEqual(rowEndAngles({ ...big, seatSpan: 0 }), { end: 0, rows: [] });
});

test('⑱ 끝자리 각도의 뜻 — 옆 표의 맨 앞줄 · 맨 뒷줄에 각도와 구간을 적고, 범례가 색을 풀어 준다', () => {
  const h = bdmTableHtml({ screenH: 1690, roomD: 14000, near: 1800, far: 4500, roomW: 10600, seatSpan: 9500 });
  assert.match(h, /<span class="dcEnd out">끝자리 69° · 권장 범위 밖<\/span>/);
  assert.match(h, /<span class="dcEnd warn">끝자리 47° · 볼 수 있는 자리<\/span>/);
  // 45° 이하는 색 표식 없이 '편한 자리'
  assert.match(bdmTableHtml({ screenH: s65.h, roomD: 5000, near: 3000, far: 4500, roomW: 5100, seatSpan: 2000 }),
    /<span class="dcEnd">끝자리 18° · 편한 자리<\/span>/);
  // 방 가로를 주지 않으면(옛 호출) 표는 이전 그대로다.
  assert.doesNotMatch(bdmTableHtml({ screenH: s65.h, roomD: 5000, near: 1800, far: 4500 }), /dcEnd/);
  // 화면 — 표에 방 가로와 자리 폭을 넘기고, 범례와 색 규칙이 있다.
  assert.match(read('../src/display-app.js'), /bdmTableHtml\(\{ screenH: scr\.h, roomD, near, far, roomW, seatSpan \}\)/);
  assert.match(read('../src/display.html'), /줄 끝 점과 숫자 = 끝자리의 가운데 기준 각도 · 검정 45° 이하 · 주황 45 ~ 60° · 빨강 60° 초과/);
  const css = read('../src/display.css');
  assert.match(css, /\.dvSeat\.out\{fill:var\(--vp-no\)\}/); assert.match(css, /\.dvLabel\.out\{fill:var\(--vp-no-ink\)\}/);
  assert.match(css, /\.dcEnd\.warn\{color:var\(--vp-cond-ink\)\}/); assert.match(css, /\.dcEnd\.out\{color:var\(--vp-no-ink\)\}/);
  // 위쪽 '여섯 가지 기준' 판정은 그대로다 — 맨 앞줄 45° 이하.
  assert.equal(VIEW_RULES.maxSideAngle, 45);
});

test('⑲ 3D 자리 옮기기 — 의자 한 칸씩, 끝에서는 멈춘다 · 바로 가기 세 자리 (DEC-232)', async () => {
  const { seatGrid, seatMove, seatPreset, seatViewSpec } = await import('../src/display-views.js');
  const g = seatGrid(P);
  assert.deepEqual(g.zs, [1800, 2800, 3800]);
  assert.deepEqual(g.xs, [-1950, -1300, -650, 0, 650, 1300, 1950]);
  // 3D 의자와 같은 격자다
  const sp = seatViewSpec(P);
  assert.equal(sp.chairs.length, g.xs.length * g.zs.length);
  // 고르기 전 자리(맨 뒷줄 가운데 4.5 m)에서 앞줄로 → 3.8 m 줄, 뒤로는 더 갈 곳이 없다
  assert.deepEqual(seatMove(P, sp.seat, 'front'), { x: 0, d: 3800 });
  assert.equal(seatMove(P, sp.seat, 'back'), null);
  // 의자 사이(325, 3000)에서: 앞뒤는 가까운 의자 가로에, 옆은 가까운 줄에 맞춘다
  assert.deepEqual(seatMove(P, { x: 325, d: 3000 }, 'front'), { x: 0, d: 2800 });   // 325 는 0 · 650 의 한가운데 — 먼저 찾은 0
  assert.deepEqual(seatMove(P, { x: 325, d: 3000 }, 'back'), { x: 0, d: 3800 });
  assert.deepEqual(seatMove(P, { x: 325, d: 3000 }, 'left'), { x: 0, d: 2800 });
  assert.deepEqual(seatMove(P, { x: 325, d: 3000 }, 'right'), { x: 650, d: 2800 });
  // 끝 의자에서 바깥으로는 null
  assert.equal(seatMove(P, { x: 1950, d: 1800 }, 'right'), null);
  assert.equal(seatMove(P, { x: -1950, d: 1800 }, 'left'), null);
  assert.equal(seatMove(P, { x: 0, d: 1800 }, 'front'), null);
  assert.equal(seatMove(P, { x: 0, d: 1800 }, 'up'), null);
  // 바로 가기
  assert.deepEqual(seatPreset(P, 'front'), { x: 0, d: 1800 });
  assert.deepEqual(seatPreset(P, 'back'), { x: 0, d: 3800 });
  assert.deepEqual(seatPreset(P, 'worst'), { x: 1950, d: 3800 });
  assert.equal(seatPreset(P, 'x'), null);
  // 의자가 없으면(입력 오류) 옮길 수 없다
  assert.equal(seatMove({ ...P, near: 0 }, { x: 0, d: 1000 }, 'back'), null);
  assert.equal(seatPreset({ ...P, roomW: 0 }, 'front'), null);
});

test('⑳ 화면 계약 — 3D 조작 버튼 · 터치는 좌우만(페이지 스크롤 유지) · 고개 버튼 · 반투명 관객 (DEC-232)', () => {
  const html = read('../src/display.html'), app = read('../src/display-app.js'), g3 = read('../src/display-3d.js'), css = read('../src/display.css');
  for (const v of ['left', 'front', 'back', 'right']) assert.match(html, new RegExp(`data-move="${v}"`));
  for (const v of ['front', 'back', 'worst']) assert.match(html, new RegExp(`data-preset="${v}"`));
  assert.match(html, /data-tilt="10">위 보기<\/button><button type="button" class="tiny" data-tilt="-10">아래 보기<\/button><button type="button" class="tiny" id="dcSeat3dReset">처음 시점/);
  // 자리 옮기기는 '고른 자리'를 바꾸고 다시 그린다 — 상단 보기와 같은 값
  assert.match(app, /const next = move \? seatMove\(seatCtx\.p, seatCtx\.seat, move\) : preset \? seatPreset\(seatCtx\.p, preset\) : null;\n  if \(next\) \{ pick = next; render\(\); \}/);
  assert.match(app, /b\.disabled = !seatCtx/);
  // 터치: 세로 스크롤은 브라우저에, 위아래 고개는 마우스만
  assert.match(css, /\.dcSeat3d\{[^}]*touch-action:pan-y/);
  assert.match(g3, /if \(!drag\.touch\) look\.pitch = /);
  assert.match(g3, /function tilt\(deg\) \{ look\.pitch \+= deg; clampLook\(\); draw\(\); \}/);
  assert.match(g3, /people !== 'hide'/);
  assert.match(g3, /ghost \? \{ color, transparent: true, opacity: 0\.22 \} : \{ color \}/);
  // 확대(줌)는 처음에는 넣지 않았다(글자가 실제보다 크게 보이면 %EH 판단이 틀어진다). 오너 결정(DEC-251)으로 휠 확대를 넣되,
  //   실제 크기(1)가 기준이고 화각 자체(FOV)는 바꾸지 않는다 — 확대 중 '실제 크기 아님' 표시는 display-seat-zoom.test.js 가 지킨다
  assert.match(g3, /const FOV = 50;/);
  assert.doesNotMatch(g3, /camera\.fov\s*=/);
});

test('㉑ 3D 작은 평면도 — 방 · 화면 · 빈 의자 · 지금 자리 · 시야 부채꼴, 좌표는 mm 그대로 · 누르면 가장 가까운 의자 (DEC-233)', async () => {
  const { seatViewSpec, miniPlanSvg, seatSnap } = await import('../src/display-views.js');
  const sp = seatViewSpec({ ...P, pick: { x: 650, d: 2800 } });
  const svg = miniPlanSvg(sp);
  // viewBox: 방(5,100 × 5,000)에 여백 5%(큰 변 기준 255 mm)
  assert.match(svg, /viewBox="-2805 -255 5610 5510"/);
  assert.match(svg, /<rect class="dvMiniRoom" x="-2550" y="0" width="5100" height="5000"\/>/);
  assert.match(svg, new RegExp(`<rect class="dvMiniScr" x="${Math.round(-P.screenW / 2)}" `));
  assert.match(svg, /<circle class="dvMiniMe" cx="650" cy="2800" /);
  assert.match(svg, new RegExp(`<polygon class="dvMiniCone" points="650,2800 ${Math.round(-P.screenW / 2)},0 ${Math.round(P.screenW / 2)},0"/>`));
  // 내 의자는 그리지 않는다
  assert.equal((svg.match(/class="dvMiniCh"/g) || []).length, sp.chairs.filter(c => !c.own).length);
  assert.doesNotMatch(svg, /class="dvMiniCh" x="420" y="2570"/);
  assert.equal(miniPlanSvg(null), '');
  // 누른 점 → 가장 가까운 의자
  assert.deepEqual(seatSnap(P, { x: 900, d: 3100 }), { x: 650, d: 2800 });
  assert.deepEqual(seatSnap(P, { x: -2400, d: 4900 }), { x: -1950, d: 3800 });
  // 의자가 없으면(좌석 폭 0 → 가운데 한 줄만) 가운데 의자 줄
  assert.deepEqual(seatSnap({ ...P, seatSpan: 0 }, { x: 1000, d: 2100 }), { x: 0, d: 1800 });
  assert.equal(seatSnap({ ...P, roomW: 0 }, { x: 0, d: 1000 }), null);
  assert.equal(seatSnap(P, null), null);
});

test('㉒ 화면 계약 — 작은 평면도는 3D 칸 구석에 겹치고, 누르면 고른 자리를 바꾼다 (DEC-233)', () => {
  const html = read('../src/display.html'), app = read('../src/display-app.js'), css = read('../src/display.css');
  assert.match(html, /<div class="dcSeat3dWrap"><div class="dcSeat3d" id="dcSeat3d"><\/div><div class="dcMiniPlan" id="dcMiniPlan"/);
  assert.match(css, /\.dcSeat3dWrap\{position:relative\}/);
  assert.match(css, /\.dcMiniPlan\{position:absolute;right:10px;bottom:10px;/);
  assert.match(app, /\$\('#dcMiniPlan'\)\.innerHTML = seat3d\.ok \? miniPlanSvg\(spec\) : '';/);
  assert.match(app, /const next = seatSnap\(seatCtx\.p, \{ x: q\.x, d: q\.y \}\);\n  if \(next\) \{ pick = next; render\(\); \}/);
});

test('㉓ 작은 평면도의 바라보는 방향 — 자리에서 화각만큼 편 부채꼴, 화면 쪽이 0 · 오른쪽으로 돌면 + (DEC-235)', async () => {
  const { lookWedge, miniPlanSvg, seatViewSpec } = await import('../src/display-views.js');
  const seat = { x: 0, d: 4000 }, h = Math.PI / 2;                     // 화각 90°
  // 화면 쪽(yaw 0): 왼쪽 앞 · 오른쪽 앞 45° 로 편다(y 가 작을수록 화면에 가깝다)
  assert.equal(lookWedge(seat, 0, h, 1000), 'M0,4000 L-707,3293 A1000,1000 0 0 1 707,3293 Z');
  // 오른쪽으로 90° 돌면 오른쪽 벽 쪽(+x)을 본다
  assert.equal(lookWedge(seat, Math.PI / 2, h, 1000), 'M0,4000 L707,3293 A1000,1000 0 0 1 707,4707 Z');
  // 그릴 수 없는 값
  for (const bad of [[null, 0, h, 1000], [seat, NaN, h, 1000], [seat, 0, 0, 1000], [seat, 0, Math.PI, 1000], [seat, 0, h, 0]]) assert.equal(lookWedge(...bad), '');
  // 작은 평면도에는 빈 부채꼴 자리와 반지름(큰 변의 30%)이 들어 있다
  const svg = miniPlanSvg(seatViewSpec(P));
  assert.match(svg, /<clipPath id="dvMiniClip"><rect x="-2550" y="0" width="5100" height="5000"\/><\/clipPath><path class="dvMiniLook" clip-path="url\(#dvMiniClip\)" d=""\/>/);
  assert.match(svg, /data-r="1530"/);                                    // 5,100 × 0.3
});

test('㉔ 화면 계약 — 3D 를 돌릴 때마다 작은 평면도의 방향 부채꼴이 따라 돈다 (DEC-235)', () => {
  const app = read('../src/display-app.js'), g3 = read('../src/display-3d.js'), css = read('../src/display.css');
  assert.match(g3, /renderer\.render\(scene, camera\);\n    lookFn\?\.\(getLook\(\)\);/);
  assert.match(g3, /hfov: 2 \* Math\.atan\(Math\.tan\(FOV \/ 2 \* DEG\) \* camera\.aspect \/ zoom\)/);   // 확대하면 부채꼴도 좁아진다(DEC-251)
  assert.match(app, /seat3d\.onLook\(drawMiniLook\);\n  drawMiniLook\(seat3d\.getLook\(\)\);/);
  assert.match(app, /lookWedge\(seatCtx\.seat, look\.yaw, look\.hfov, Number\(svg\.dataset\.r\)\)/);
  assert.match(css, /\.dvMiniLook\{/);
});
