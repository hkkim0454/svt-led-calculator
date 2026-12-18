// seg-selected.test.js — 둘 중 하나를 고르는 칸(.seg)의 '선택된 쪽' 표시(DEC-215, 디자인 개선 대기 목록 3번).
// 모양만 바꾼 것이라 동작은 건드리지 않는다 — 여기서는 색 이름표 · 대비 · 적용 범위를 지킨다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const tabs = readFileSync(new URL('../src/site-tabs.css', import.meta.url), 'utf8');

// 색 이름표는 밝은 화면(:root)과 어두운 화면에 한 번씩, 모두 두 번 정의된다.
function tokens(name) {
  return [...css.matchAll(new RegExp(`^\\s*--${name}:(#[0-9A-Fa-f]{6});`, 'gm'))].map(m => m[1]);
}
const lum = hex => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('선택된 쪽은 진한 바탕에 뒤집은 글자다 — 밝은 화면과 어두운 화면 모두', () => {
  const bg = tokens('seg-on');
  const ink = tokens('seg-on-ink');
  assert.deepEqual(bg, ['#1C1C1E', '#F5F5F7']);      // 밝은 화면 = 검정 계열, 어두운 화면 = 밝게 뒤집음
  assert.deepEqual(ink, ['#FFFFFF', '#1C1C1E']);
  for (let i = 0; i < 2; i++) {
    assert.ok(contrast(bg[i], ink[i]) >= 7, `글자 대비가 7:1 에 못 미친다 (${bg[i]} / ${ink[i]})`);
  }
});

test('.seg 의 선택 표시는 그 이름표만 쓴다 — 파랑(포인트 색)을 쓰지 않는다', () => {
  const rule = css.match(/^\.seg button\.on\{([^}]*)\}/m);
  assert.ok(rule, '.seg button.on 규칙이 없다');
  assert.match(rule[1], /background:var\(--seg-on\)/);
  assert.match(rule[1], /color:var\(--seg-on-ink\)/);
  assert.doesNotMatch(rule[1], /--accent|#007AFF/i);
});

test('적용 범위 — 사이트 탭과 3D 표현 방식 칸은 그대로다', () => {
  // 사이트 탭(LED 설계 / 디스플레이 계산기)은 흰 바탕 엄지를 그대로 쓴다.
  assert.deepEqual(tokens('seg-thumb'), ['#FFFFFF', '#636366']);
  assert.match(tabs, /\.siteTabs a\.on\{background:var\(--seg-thumb\);color:var\(--accent\)/);
  // 3D 뷰의 심플/실사 칸은 자기 규칙(파랑)을 뒤에 두어 .seg 규칙보다 우선한다.
  const segAt = css.indexOf('.seg button.on{');
  const modeAt = css.indexOf('.pv3dModeSeg button.on{');
  assert.ok(segAt >= 0 && modeAt > segAt);
});
