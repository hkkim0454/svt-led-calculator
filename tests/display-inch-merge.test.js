// display-inch-merge.test.js — 사이니지 인치 선택과 'TV · 모니터' 인치 입력을 하나로 합쳤다(DEC-270).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { screenFromInches } from '../src/display-calc.js';
import { SIGNAGE_MODELS } from '../src/signage-data.js';

const read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const app = read('display-app.js'), html = read('display.html'), css = read('display.css');

test('① 종류는 둘뿐이다 — TV · 모니터 선택지는 없앴다', () => {
  const sel = html.slice(html.indexOf('<select id="dcKind">'), html.indexOf('</select>', html.indexOf('<select id="dcKind">')));
  assert.deepEqual([...sel.matchAll(/<option value="([^"]+)"/g)].map(m => m[1]), ['signage', 'led']);
  assert.doesNotMatch(html, /TV · 모니터 \(인치 직접 입력\)/);
  assert.doesNotMatch(app, /kindLabel: 'TV · 모니터'/);
});

test('② 화면 — 인치 칸 위에 규격 버튼, 아래에 크기 기준 안내. 예전 이름(dcModel · dcKindSignage)은 숨겨서 남긴다', () => {
  assert.match(html, /<div id="dcKindSignage" hidden><input type="hidden" id="dcModel" value=""\/><\/div>/);
  assert.match(html, /<div class="dcInchChips" id="dcInchChips" role="group"/);
  assert.match(html, /<div class="hint" id="dcInchNote" role="status"><\/div>/);
  const i = html.indexOf('id="dcKindInch"');
  assert.ok(html.indexOf('id="dcInchChips"') > i && html.indexOf('id="dcInchChips"') < html.indexOf('id="dcInches"'));
  assert.ok(html.indexOf('id="dcInchNote"') > html.indexOf('id="dcRes"') && html.indexOf('id="dcInchNote"') < html.indexOf('id="dcKindLed"'));
  assert.match(app, /data-inch="\$\{inchOf\(m\)\}" aria-pressed="false">\$\{inchOf\(m\)\}<\/button>/);
  assert.match(css, /\.dcInchChips \.tiny\.on\{background:var\(--seg-on\);color:var\(--seg-on-ink\);border-color:transparent\}/);
});

test('③ 크기 기준(1안) — 삼성 규격 인치 · 16:9 는 사양서 바깥 크기, 그 밖은 대각 길이에서 계산', () => {
  assert.match(app, /const specSize = \(inches, aspect\) => aspect === '16:9' \? \(SIZES\.find\(m => inchOf\(m\) === inches\) \|\| null\) : null;/);
  assert.match(app, /return \{ w: m\.physical\.widthMm, h: m\.physical\.heightMm, inch: inches, kindLabel: '삼성 사이니지', spec: true,/);
  assert.match(app, /pixelMm: same \? signagePixelMm\(m\) : s\.h \/ rv\[1\]/);
  assert.match(app, /return \{ \.\.\.s, inch: inches, kindLabel: '사이니지', spec: false,/);
  // 두 기준의 차이가 실제로 있다 — 그래서 어느 쪽을 쓰는지 화면에 적는다
  const m65 = SIGNAGE_MODELS.find(m => m.category === 'standalone_signage' && /65/.test(m.model)), c = screenFromInches(65, '16:9');
  assert.ok(m65.physical.widthMm > c.w && m65.physical.heightMm > c.h);
  assert.match(app, /삼성 사이니지 규격 크기 \$\{fmt\(m\.physical\.widthMm, 1\)\} × \$\{fmt\(m\.physical\.heightMm, 1\)\} mm\(베젤 포함\)를 씁니다\./);
  assert.match(app, /대각 길이에서 계산한 화면 크기/);
});

test('④ 규격 버튼 — 인치와 함께 영상비 16:9 · 사양서 해상도(32인치만 FHD)를 맞춘다', () => {
  assert.match(app, /const specRes = m => m\?\.display\?\.resolution\?\.label === 'FHD' \? 'FHD' : '4K';/);
  assert.match(app, /\$\('#dcInches'\)\.value = b\.dataset\.inch; \$\('#dcAspect'\)\.value = '16:9'; \$\('#dcRes'\)\.value = specRes\(m\);/);
  const st = SIGNAGE_MODELS.filter(m => m.category === 'standalone_signage' && m.physical.widthMm != null);
  for (const m of st) assert.equal(m.display.resolution.label === 'FHD', /32/.test(m.model), m.model);
});

test('⑤ 예전 저장값 — TV · 모니터 종류와 사이니지 모델 선택을 새 종류로 옮긴다', () => {
  assert.match(app, /const v = id === 'dcKind' && s\[id\] === 'inch' \? 'signage' : s\[id\];/);
  assert.match(app, /const old = s\.dcKind === 'signage' && typeof s\.dcModel === 'string' && s\.dcModel \? STANDALONE\.find\(x => x\.modelCode === s\.dcModel\) : null;/);
  assert.match(app, /if \(old\) \{ \$\('#dcInches'\)\.value = String\(inchOf\(old\)\); \$\('#dcAspect'\)\.value = '16:9'; \$\('#dcRes'\)\.value = specRes\(old\); \}/);
  assert.match(app, /'dcKind', 'dcModel',/);   // 저장 목록의 이름은 그대로
});
