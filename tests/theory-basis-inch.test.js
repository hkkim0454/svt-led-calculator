// theory-basis-inch.test.js — 기술 자료 탭 '그림 기준' 줄의 대각 인치 표기(DEC-287).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { diagonalInches } from '../src/display-calc.js';

const th = readFileSync(new URL('../src/theory.js', import.meta.url), 'utf8');

test('① 인치 환산은 display-calc.js 의 diagonalInches 를 쓴다', () => {
  assert.match(th, /import \{[^}]*\bdiagonalInches\b[^}]*\} from '\.\/display-calc\.js/);
  assert.match(th, /const inch = diagonalInches\(sc\.w, sc\.h\);/);
});

test('② 세 기준 모두에 붙고, 이름에 인치가 있으면 다시 붙이지 않는다', () => {
  assert.match(th, /const inchTxt = inch && !title\.includes\('인치'\) \? ` \(대각 \$\{Math\.round\(inch\)\}인치\)` : '';/);
  assert.match(th, /parts\.push\(`화면: \$\{NAMES\[src\]\} · \$\{title\}\$\{inchTxt\}`\);/);
});

test('③ 표준 예시 MP012F 4 × 4(3,226 × 1,814 mm)는 대각 146인치다', () => {
  assert.equal(Math.round(diagonalInches(3225.6, 1814.4)), 146);
});
