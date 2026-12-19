// display-inch-fold.test.js — 사이니지의 영상비 · 해상도 칸은 접어 둔다(DEC-271).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const app = read('display-app.js'), html = read('display.html'), css = read('display.css');

test('① 영상비 · 해상도는 접이 칸 안에 있고, 인치 칸과 규격 버튼은 밖에 있다', () => {
  const a = html.indexOf('<details class="dcAdv" id="dcInchAdv">'), z = html.indexOf('</details>', a);
  assert.ok(a > 0 && z > a);
  assert.doesNotMatch(html.slice(a, a + 60), /open/);                      // 처음에는 접혀 있다
  for (const id of ['dcAspect', 'dcRes']) assert.ok(html.indexOf(`id="${id}"`) > a && html.indexOf(`id="${id}"`) < z, id);
  for (const id of ['dcInches', 'dcInchChips']) assert.ok(html.indexOf(`id="${id}"`) < a, id);
  assert.ok(html.indexOf('id="dcInchNote"') > z && a > html.indexOf('id="dcKindInch"') && z < html.indexOf('id="dcKindLed"'));
  assert.match(html, /<summary><span>영상비 · 해상도<\/span><b id="dcInchAdvNow">16:9 · 4K<\/b><\/summary>/);
});

test('② 요약 줄에 지금 값을 적고, 저장값이 기본과 다르면 처음부터 편다', () => {
  assert.match(app, /\$\('#dcInchAdvNow'\)\.textContent = `\$\{\$\('#dcAspect'\)\.value\} · \$\{\$\('#dcRes'\)\.value\}`;/);
  assert.match(app, /\$\('#dcInchAdv'\)\.open = \$\('#dcAspect'\)\.value !== '16:9' \|\| \$\('#dcRes'\)\.value !== \(m \? specRes\(m\) : '4K'\);/);
  assert.match(css, /\.dcAdv>summary::-webkit-details-marker\{display:none\}/);
  assert.match(app, /'dcAspect', 'dcRes'/);                                 // 저장 목록은 그대로
});
