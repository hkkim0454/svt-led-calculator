// toolbar-stepper.test.js — 상단 버튼 정리 · 벽 크기 증감 버튼(DEC-229, 디자인 개선 대기 목록 7번).
// 버튼의 id 와 동작은 그대로 두고 자리만 옮겼다. 증감 버튼은 값을 한 칸 올리고 내릴 뿐 계산하지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { steppedValue } from '../src/num-step.js';

const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

test('증감 버튼의 다음 값 — 지금 값에서 step 만큼, min · max 안에서, 소수 오차 없이', () => {
  const wall = { step: 0.2, min: 0.5 };
  assert.equal(steppedValue('8', 1, wall), 8.2);          // 브라우저 stepUp() 은 8.1 이 된다(min 기준 눈금) — 그래서 직접 계산한다
  assert.equal(steppedValue('8', -1, wall), 7.8);
  assert.equal(steppedValue('3.4', 1, wall), 3.6);
  assert.equal(steppedValue('0.1', 1, { step: 0.2 }), 0.3);   // 0.1 + 0.2 = 0.30000000000000004 가 되지 않는다
  assert.equal(steppedValue('8.25', 1, wall), 8.45);       // 사람이 넣은 소수 자리는 지킨다
  assert.equal(steppedValue('0.6', -1, wall), 0.5);        // min 아래로 내려가지 않는다
  assert.equal(steppedValue('0.5', -1, wall), 0.5);
  assert.equal(steppedValue('9.9', 1, { step: 0.2, max: 10 }), 10);
  assert.equal(steppedValue('', 1, wall), 0.5);            // 빈 칸이면 min 에서 시작한다
  assert.equal(steppedValue('abc', -1, {}), 0);
  assert.equal(steppedValue('5', 1, { step: '' }), 6);     // step 이 없으면 1
  assert.equal(steppedValue('5', 1, { step: undefined, min: undefined, max: undefined }), 6);
});

test('상단 버튼 — 구성 저장만 강조하고, 넷은 더보기 메뉴 안에 있다(id 는 그대로)', () => {
  const tb = html.slice(html.indexOf('<div class="toolbar">'), html.indexOf('</header>'));
  assert.match(tb, /<button class="primary" id="btnConfigSave">구성 저장<\/button>/);
  assert.equal((tb.match(/class="primary"/g) || []).length, 1);
  const menu = tb.slice(tb.indexOf('id="tbMoreMenu"'), tb.indexOf('<span class="tbBreak"'));
  const outside = tb.slice(0, tb.indexOf('id="tbMore"'));
  for (const id of ['btnConfigSave', 'btnConfigLoad', 'btnShareLink']) assert.ok(outside.includes(`id="${id}"`), `${id} 는 밖에 있어야 한다`);
  for (const id of ['btnSharedLib', 'btnCases', 'btnConfigReset']) {
    assert.ok(menu.includes(`id="${id}"`), `${id} 는 더보기 안에 있어야 한다`);
    assert.equal((html.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1);
  }
  assert.match(menu, /onclick="window\.print\(\)">인쇄 \/ PDF</);
  assert.match(tb, /id="btnMore" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="tbMoreMenu"/);
  // 전역 [hidden]{display:none!important} 때문에 hidden 속성으로 여닫지 않는다 — 휴대폰에서 버튼 넷이 사라진다
  assert.doesNotMatch(tb, /id="tbMoreMenu"[^>]*hidden/);
  assert.match(tb, /id="currentCfgTag"/);
});

test('더보기 메뉴 — 열고 닫는 길과 휴대폰 배치', () => {
  const fn = app.slice(app.indexOf('(function setupMoreMenu() {'), app.indexOf('})();', app.indexOf('(function setupMoreMenu() {')));
  assert.match(fn, /menu\.classList\.toggle\('open', open\)/);
  assert.match(fn, /setAttribute\('aria-expanded', String\(open\)\)/);
  assert.match(fn, /e\.key === 'Escape' && isOpen\(\)/);                 // Esc 로 닫고 버튼으로 초점을 돌린다
  assert.match(fn, /!e\.target\.closest\('#tbMore'\)/);                   // 바깥을 누르면 닫는다
  assert.match(fn, /menu\.addEventListener\('click', e => \{ if \(e\.target\.closest\('button'\)\) set\(false\); \}\)/);   // 항목을 고르면 닫는다
  assert.match(css, /^\.tbMoreMenu\{[^}]*display:none;/m);
  assert.match(css, /^\.tbMoreMenu\.open\{display:flex\}$/m);
  assert.match(css, /^header\.top\.menuOpen\{position:relative;z-index:50\}$/m);   // 열린 동안만 단계 표시줄(z 40) 위로
  // 720px 이하: 버튼 줄이 가로로 넘기는 한 줄이라 메뉴가 잘린다 → 이전처럼 모두 한 줄에 편다
  const mob = css.slice(css.lastIndexOf('@media (max-width:720px){', css.indexOf('.numStep{')), css.indexOf('.numStep{'));
  assert.match(mob, /\.tbMore\{display:contents\}/);
  assert.match(mob, /#btnMore\{display:none\}/);
  assert.match(mob, /\.tbMoreMenu,\.tbMoreMenu\.open\{display:contents\}/);
});

test('벽 크기 증감 버튼 — 칸의 id · step · min 은 그대로, 버튼은 그 칸을 가리킨다', () => {
  for (const [id, val] of [['spaceW', '8'], ['spaceH', '3.4']]) {
    const m = html.match(new RegExp(`<span class="numStep">(.*?)</span></label>`, 'gs')).find(x => x.includes(`id="${id}"`));
    assert.ok(m, `${id} 가 증감 칸 안에 없다`);
    assert.match(m, new RegExp(`<input type="number" id="${id}" value="${val.replace('.', '\\.')}" min="0\\.5" step="0\\.2"/>`));
    assert.match(m, new RegExp(`data-nstep="-1" data-for="${id}" aria-label="[^"]+ 줄이기">−</button><input`));
    assert.match(m, new RegExp(`<span class="nsUnit" aria-hidden="true">m</span><button type="button" class="nsBtn" data-nstep="1" data-for="${id}" aria-label="[^"]+ 늘리기">\\+</button>`));
  }
  assert.equal((html.match(/class="numStep"/g) || []).length, 2);         // 벽 크기 두 칸만(LED 크기 · 권장 상자는 건드리지 않는다)
  // 버튼은 값을 바꾸고 'input' 을 알릴 뿐이다 — 계산은 직접 입력과 같은 길로 간다
  const h = app.slice(app.indexOf("const t = e.target.closest('[data-nstep]')"), app.indexOf('(function setupMoreMenu() {'));
  assert.match(h, /el\.value = steppedValue\(el\.value, Number\(t\.dataset\.nstep\), \{ step: lim\(el\.step\), min: lim\(el\.min\), max: lim\(el\.max\) \}\)/);
  assert.match(h, /el\.dispatchEvent\(new Event\('input', \{ bubbles: true \}\)\)/);
  assert.doesNotMatch(h, /computeConfig|renderAll/);
  // 칸의 기본 폭이 두 칸 배치를 밀어내지 않게 폭 0 에서 늘린다
  assert.match(css, /^\.numStep input\[type=number\]\{flex:1 1 0;min-width:0;width:0;/m);
});
