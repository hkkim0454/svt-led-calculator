// model-tiles.test.js — 02 모델 목록을 타일로 고르기(DEC-222, 디자인 개선 대기 목록 4번).
// 모양만 바꾼 것이라 선택 · 편집 · 삭제 · 순서 바꾸기 동작은 그대로다 — 여기서는
// 타일에 들어가는 내용, '관리' 모드에서만 보이는 버튼, 다른 도구가 쓰는 이름 · 속성을 지킨다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');

function body(name) {
  const i = app.indexOf(`function ${name}(`);
  assert.ok(i >= 0, `${name} 함수가 없다`);
  let depth = 0;
  for (let k = app.indexOf('{', i); k < app.length; k++) {
    if (app[k] === '{') depth++;
    else if (app[k] === '}' && --depth === 0) return app.slice(i, k + 1);
  }
  throw new Error(`${name} 본문을 못 찾았다`);
}

test('타일에는 피치 · 라인 · 모델명 · 캐비닛 크기가 들어간다', () => {
  const fn = body('renderModelList');
  assert.match(fn, /<div class="mpitch">P\$\{fmtPitch\(m\.pitch\)\}<span class="mline">\$\{esc\(lineLabel\(m\.series\)\)\}<\/span><\/div>/);
  assert.match(fn, /<span class="mtxt">\$\{esc\(m\.name\)\}<\/span>/);
  assert.match(fn, /<div class="msize">\$\{fmtDim\(m\.cabW\)\}×\$\{fmtDim\(m\.cabH\)\}mm<\/div>/);
  // 치수는 값 그대로, 끝자리 0만 줄인다(960.0 → 960, 337.5 는 그대로).
  assert.match(app, /const fmtDim = n => \(n != null && isFinite\(n\)\) \? n\.toLocaleString\('ko-KR', \{ maximumFractionDigits: 1 \}\) : '—';/);
  // 이름이 잘려도 전체 이름을 볼 수 있다.
  assert.match(fn, /row\.title = `\$\{m\.name\} — 클릭하여 이 모델 적용`;/);
});

test('다른 도구가 쓰는 이름 · 속성은 그대로다 — modelRow · data-id · data-act 다섯 가지', () => {
  const fn = body('renderModelList');
  assert.match(fn, /row\.dataset\.id = m\.id;/);
  assert.match(fn, /row\.className = 'modelRow' \+/);
  for (const act of ['up', 'down', 'info', 'edit', 'del']) {
    assert.match(fn, new RegExp(`data-act="${act}" data-id="\\$\\{m\\.id\\}"`), `data-act="${act}" 가 사라졌다`);
  }
  // 줄 목록(관리 모드)이 쓰는 한 줄 요약도 그대로 둔다.
  assert.match(fn, /<div class="mmeta">\$\{esc\(lineLabel\(m\.series\)\)\} · \$\{fmt\(m\.cabW,1\)\}×\$\{fmt\(m\.cabH,1\)\}mm · P\$\{fmtPitch\(m\.pitch\)\}<\/div>/);
});

test("'관리'는 화면을 보는 방식일 뿐이다 — 버튼이 있고, 저장하지 않는다", () => {
  assert.match(html, /<button class="tiny ghost" id="btnManageModels" type="button" aria-pressed="false"/);
  assert.match(app, /^let modelManage = false;$/m);
  assert.match(body('renderModelList'), /el\.classList\.toggle\('manage', modelManage\);/);
  assert.match(app, /\$\('#btnManageModels'\)\?\.addEventListener\('click', \(\) => \{ modelManage = !modelManage; syncManageButton\(\); renderModelList\(\); \}\);/);
  // 상태 변수는 선언 · 목록 그리기 · 버튼 처리에서만 쓴다(구성 저장 · 공유 링크 · localStorage 로 나가지 않는다).
  const uses = app.split('\n').filter(l => l.includes('modelManage'));
  assert.equal(uses.length, 6, `modelManage 를 쓰는 줄 수가 달라졌다:\n${uses.join('\n')}`);
  assert.ok(uses.every(l => !/localStorage|JSON\.stringify|data\.|cfg\./.test(l)));
});

test('타일 모드에서는 관리 버튼을 숨기고, 관리 모드에서는 타일 전용 칸을 숨긴다', () => {
  assert.match(css, /^#modelList \.mpitch,#modelList \.msize\{display:none\}$/m);
  assert.match(css, /^#modelList:not\(\.manage\)\{display:grid;grid-template-columns:repeat\(auto-fill,minmax\(138px,1fr\)\);gap:9px\}$/m);
  assert.match(css, /^#modelList:not\(\.manage\) \.mvcol,#modelList:not\(\.manage\) \.acts,#modelList:not\(\.manage\) \.mmeta\{display:none\}$/m);
  assert.match(css, /^#modelList:not\(\.manage\) \.mpitch\{display:block;/m);
  assert.match(css, /^#modelList:not\(\.manage\) \.msize\{display:block;/m);
  // 타일 규칙은 전부 #modelList 에 한정한다 — '기존 모델 추가' 창의 목록(.loadRow)에는 닿지 않는다.
  const head = css.indexOf('02 모델 목록 — 타일로 고르기');
  const from = css.indexOf('*/', head) + 2, next = css.indexOf('/* ──', from);   // 설명 주석 다음부터, 다음 구역 머리 전까지만 본다
  const block = css.slice(from, next < 0 ? undefined : next);
  const selectors = [...block.matchAll(/^([^{}\n/]+)\{/gm)].map(m => m[1]);
  assert.ok(selectors.length >= 12);
  for (const s of selectors) {
    assert.ok(s.split(',').every(p => /^#(modelList|btnManageModels)\b/.test(p.trim())), `범위를 벗어난 선택자: ${s}`);
  }
  assert.doesNotMatch(block, /loadRow|loadList/);
});
