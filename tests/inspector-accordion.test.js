// inspector-accordion.test.js — 3D 뷰 설정 메뉴 접이식(DEC-327).
// 메뉴가 3D 그림보다 길어지지 않아야 설정을 바꾸면서 그림을 함께 볼 수 있다. 화면 배치만 다룬다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const app = src('app.js'), css = src('styles.css');
const fnBody = name => app.slice(app.indexOf(`function ${name}(`), app.indexOf('\n}\n', app.indexOf(`function ${name}(`)));

test('네 구역이 모두 접이식이고, 처음에는 공간 설정이 열려 있다', () => {
  const body = fnBody('buildInspector');
  const keys = [...body.matchAll(/inspectorSection\('(\w+)', '([^']+)'\)/g)].map(m => [m[1], m[2]]);
  assert.deepEqual(keys, [['space', '공간 설정'], ['seats', '좌석 설정'], ['elements', '설치 요소'], ['view', '표현 · 시점']]);
  assert.match(body, /box\.append\(s1, s2, s3, s4\);\s*openInspectorSection\('space'\)/);
});

test('한 번에 하나만 펼치고, 열린 제목을 다시 누르면 접는다', () => {
  assert.match(fnBody('inspectorSection'), /createElement\('button'\)/);
  assert.match(fnBody('inspectorSection'), /openInspectorSection\(sec\.classList\.contains\('open'\) \? null : key\)/);
  const open = fnBody('openInspectorSection');
  assert.match(open, /const on = sec\.dataset\.sec === key/);
  assert.match(open, /setAttribute\('aria-expanded', String\(on\)\)/);
  assert.match(open, /\.hidden = !on/);
  assert.doesNotMatch(open, /scrollIntoView/);   // 페이지가 움직이면 그림이 화면 밖으로 나간다
});

test('3D 에서 의자를 고르면 좌석 설정이 열린다(선택 삭제 버튼이 보이게)', () => {
  assert.match(fnBody('onSeatPick'), /if \(next\.size\) openInspectorSection\('seats'\)/);
});

test('메뉴 높이는 3D 그림을 넘지 않는다 — 캔버스 높이 규칙은 그대로', () => {
  assert.match(css, /@media\(min-width:821px\)\{[^@]*\.pv3dInspector\{contain:size;/);
  assert.match(css, /@media\(max-width:820px\)\{[^@]*\.pv3dSec\.open \.pv3dRow\{max-height:26vh;overflow-y:auto\}/);
  assert.match(css, /^#cv3d\{display:block;width:100%;height:clamp\(360px,44vw,640px\)\}$/m);
});
