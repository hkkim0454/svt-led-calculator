// person-default.test.js — 03 배열 미리보기에 처음 서는 사람(DEC-237).
// 기본 인물은 '남성 · 캐주얼 정장' 실루엣(173 cm)이다. 정면 뷰와 3D 뷰가 같은 값을 쓴다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const appSrc = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');

test('① 기본 인물은 남성 · 캐주얼 정장 실루엣이다', () => {
  assert.match(appSrc, /const PERSON_DEFAULT = 'silhouette-male-01';/);
  assert.match(appSrc, /'silhouette-male-01':\s*\{ label: '남성 · 캐주얼 정장',\s*kind: 'photo', hMM: 1730,/);
  assert.ok(existsSync(new URL('../src/img/people/silhouette-male-01.png', import.meta.url)), '기본 인물 그림 파일이 있어야 한다');
});

test('② 처음 값과 되돌릴 값이 모두 기본 인물 한 곳에서 나온다', () => {
  assert.match(appSrc, /let pvPerson = PERSON_DEFAULT;/);
  assert.match(appSrc, /const person = PEOPLE\[pvPerson\] \|\| PEOPLE\[PERSON_DEFAULT\];/);
  assert.match(appSrc, /pvPerson = PEOPLE\[e\.target\.value\] \? e\.target\.value : PERSON_DEFAULT;/);
  // 인물 키를 글자로 직접 적은 곳은 목록(PEOPLE)과 기본값 선언뿐이어야 한다
  const body = appSrc.replace(/const PEOPLE = \{[\s\S]*?\n\};/, '');
  assert.equal((body.match(/'go-youn-jung_01'/g) || []).length, 0, '옛 기본 인물을 직접 적은 곳이 남아 있다');
  assert.equal((body.match(/'silhouette-male-01'/g) || []).length, 1, '기본 인물은 PERSON_DEFAULT 한 곳에서만 정한다');
});

test('③ 3D 뷰는 정면 뷰와 같은 인물을 쓰고, 앉은 뒷모습일 때만 기본 인물로 바꾼다', () => {
  assert.match(appSrc, /const person3dKey = \(\) => \(PEOPLE\[pvPerson\] && !PEOPLE\[pvPerson\]\.seated\) \? pvPerson : PERSON_DEFAULT;/);
});

test('④ 선택 목록은 그대로다 — 다른 인물도 계속 고를 수 있다', () => {
  for (const k of ['go-youn-jung_01', 'go-youn-jung_02', 'park-bo-gum_01', 'byeon-woo-seok_01', 'o-se-hun_01', 'o-se-hun_02',
    'silhouette-male-01', 'silhouette-male-02', 'silhouette-male-03',
    'silhouette-female-01', 'silhouette-female-02', 'silhouette-female-03', 'seated-back-01']) {
    assert.ok(html.includes(`<option value="${k}">`), `${k} 선택지가 있어야 한다`);
  }
  assert.match(html, /id="pvPersonSel"/);
  assert.match(html, /id="person3dSel"/);
});
