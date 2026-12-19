// display-inch-pitch.test.js — 사이니지는 인치만 고르고, LED 피치 칸은 숨긴다(DEC-266).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { viewChecks, viewRanges, seatZone, NEAR_UNKNOWN_MM, nearLimitMm } from '../src/display-calc.js';
import { SIGNAGE_MODELS } from '../src/signage-data.js';

const read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const base = { screenW: 4032, screenH: 2268, bottom: 800, ceiling: 3200, near: 3000, far: 9000, eye: 1200, seatSpan: 4000 };

test('① 같은 인치의 사이니지는 바깥 크기와 해상도가 같다 — 인치만 골라도 판정이 달라지지 않는다', () => {
  const st = SIGNAGE_MODELS.filter(m => m.category === 'standalone_signage' && m.physical.widthMm != null && m.physical.heightMm != null);
  const inch = m => parseInt(m.model.match(/(\d+)/)[1], 10), by = new Map();
  for (const m of st) by.set(inch(m), [...(by.get(inch(m)) || []), m]);
  assert.deepEqual([...by.keys()].sort((a, b) => a - b), [32, 43, 50, 55, 65, 75, 85, 98, 115]);
  for (const [, ms] of by) for (const m of ms) {
    assert.equal(m.physical.widthMm, ms[0].physical.widthMm); assert.equal(m.physical.heightMm, ms[0].physical.heightMm);
    assert.deepEqual(m.display.resolution, ms[0].display.resolution); assert.equal(m.display.screenSizeCm, ms[0].display.screenSizeCm);
  }
});

test('② 화면 — 목록과 제목에 모델명이 없고 인치만. 예전에 저장한 모델은 같은 인치로 이어받는다', () => {
  const app = read('display-app.js'), html = read('display.html');
  assert.match(app, /\$\('#dcModel'\)\.innerHTML = SIZES\.map\(m => `<option value="\$\{esc\(m\.modelCode\)\}">\$\{inchOf\(m\)\}인치<\/option>`\)/);
  assert.match(app, /title: `\$\{inchOf\(m\)\}인치`,/);
  assert.doesNotMatch(app, /\$\{esc\(m\.model\)\} · /);
  assert.match(app, /const v = id === 'dcModel' \? \(SIZE_CODE\[s\[id\]\] \|\| s\[id\]\) : s\[id\];/);
  assert.match(html, /삼성 LCD 사이니지 \(인치 선택\)/);
  assert.match(html, /<span class="lab">크기<\/span><select id="dcModel"/);
});

test('③ LED 피치를 모르면 — 오류 없이 그 항목만 판정하지 않고, 나머지 다섯은 그대로', () => {
  const a = viewChecks({ ...base, pixelKind: 'led', pixelMm: null }), b = viewChecks({ ...base, pixelKind: 'led', pixelMm: 1.5 });
  assert.equal(a.ok, true); assert.equal(a.checks.length, 6); assert.equal(a.total, 5); assert.equal(b.total, 6);
  const n = a.checks.find(c => c.id === 'near');
  assert.equal(n.skipped, true); assert.equal(n.pass, null); assert.match(n.detail, /피치 정보가 없어 판정하지 않습니다/);
  assert.equal(a.values.nearLimit, null);
  for (const id of ['far', 'width', 'lookup', 'side', 'ceiling']) assert.deepEqual(a.checks.find(c => c.id === id), b.checks.find(c => c.id === id), id);
  assert.equal(a.passed, b.passed - (b.checks.find(c => c.id === 'near').pass ? 1 : 0));
  // 피치가 있으면 지금까지와 같은 규칙(피치 × 3 m)
  assert.equal(b.values.nearLimit, nearLimitMm({ kind: 'led', pixelMm: 1.5 })); assert.equal(b.values.nearLimit, 4500);
  // LCD 는 해상도가 없으면 여전히 오류다
  assert.match(viewChecks({ ...base, pixelKind: 'lcd', pixelMm: 0 }).error, /화면 해상도를 확인해 주세요/);
});

test('④ 도면에 넘기는 값 — 한계를 모르면 너무 가까움 구역이 생기지 않는다', () => {
  assert.equal(NEAR_UNKNOWN_MM, 1);
  assert.notEqual(seatZone({ x: 0, d: 500, screenH: 2268, nearLimit: NEAR_UNKNOWN_MM }), 'near');
  assert.ok(viewRanges({ screenH: 2268, near: 3000, far: 9000, roomW: 8000, nearLimit: NEAR_UNKNOWN_MM }));
});

test('⑤ 화면 — 피치 칸은 숨기고(이름은 유지), 가져온 값만 쓴다. 안내는 글자 한 줄', () => {
  const app = read('display-app.js'), html = read('display.html'), css = read('display.css');
  assert.equal((html.match(/id="dcLedPitch"/g) || []).length, 1);
  assert.match(html, /<label class="field" hidden><span class="lab">피치 \(mm\)<\/span><input type="number" id="dcLedPitch"/);
  assert.match(html, /<div class="hint" id="dcPitchNote" role="status"><\/div>/);
  assert.match(app, /pixelMm: Number\(applied\?\.pitch\) > 0 \? Number\(applied\.pitch\) : null/);
  assert.doesNotMatch(app, /pixelMm: num\(\$\('#dcLedPitch'\)\.value\)/);
  assert.match(app, /pitch: kind === 'led' && Number\(s\.pitch\) > 0 \? Number\(s\.pitch\) : null/);
  assert.match(app, /score\.textContent = `\$\{res\.total\}가지 중 \$\{res\.passed\}가지 충족`;/);
  assert.match(app, /c\.skipped \? '판정 안 함'/);
  assert.match(css, /\.dcCheck\.skip \.dcPill\{background:var\(--muted\);color:#fff\}/);
});
