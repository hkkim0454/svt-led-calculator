// 정면 뷰 — 정면 벽을 LED 와 한 평면으로 그린다(DEC-323).
//   LED 가 벽에서 translateZ 로 떠 있는 별도 3D 면이면 일부 브라우저가 천장 면을 LED 앞에 그려
//   캐비닛 1행이 가려졌다. 정면 벽(.rs3Face.front)은 transform-style:flat 이어야 한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('정면 벽은 평면(flat)으로 그린다 — 천장 면이 LED 1행을 덮지 않게(DEC-323)', () => {
  assert.match(css, /\.rs3Face\.front\{transform-style:flat\}/);
  // 공용 .rs3Face 는 그대로 preserve-3d(천장 · 바닥 · 좌우 벽의 3D 배치는 바꾸지 않는다)
  assert.match(css, /\.rs3Face\{position:absolute;transform-style:preserve-3d;/);
  // 평면 규칙이 공용 규칙보다 뒤에 있어야 덮어쓴다
  assert.ok(css.indexOf('.rs3Face.front{transform-style:flat}') > css.indexOf('.rs3Face{position:absolute;transform-style:preserve-3d;'));
});
