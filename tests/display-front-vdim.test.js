// 전면 보기의 세로 치수 — 방 왼쪽 벽 바깥에 화면 세로와 하단 높이를 적는다(DEC-310)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frontViewSvg } from '../src/display-views.js';

const texts = svg => [...svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"[^>]*>([^<]*)<\/text>/g)].map(m => ({ x: +m[1], y: +m[2], t: m[3] }));
// 가로로 긴 LED 가 방을 거의 채우는 경우(오너 화면): 8.64 × 1.62 m, 방 9.7 m, 하단 0.8 m
const WIDE = { roomW: 9700, ceiling: 2600, screenW: 8640, screenH: 1620, bottom: 800, eye: 1200 };

test('① 화면 세로와 하단 높이를 이름과 함께 적는다', () => {
  const t = texts(frontViewSvg(WIDE)).map(x => x.t);
  for (const v of ['화면 세로', '1.62', '하단 높이', '0.80', '8.64', '9.70', '2.60', '눈 1.20']) assert.ok(t.includes(v), v);
});

test('② 세로 치수 글자는 방 왼쪽 벽 바깥에 있어 벽 선과 겹치지 않는다', () => {
  const svg = frontViewSvg(WIDE);
  const wallX = Number(svg.match(/<rect x="([\d.]+)"[^>]*class="dvRoom wall"/)[1]);
  for (const k of ['화면 세로', '1.62', '하단 높이', '0.80']) {
    const e = texts(svg).find(x => x.t === k);
    assert.ok(e.x < wallX - 6 && e.x > 30, `${k} x=${e.x} wall=${wallX}`);   // 끝 맞춤 글자의 오른쪽 끝이 벽보다 왼쪽
  }
});

test('③ 두 치수 글자는 서로 겹치지 않는다(낮은 하단 높이에서도)', () => {
  for (const bottom of [200, 800, 1500]) {
    const t = texts(frontViewSvg({ ...WIDE, bottom, ceiling: 3600 }));
    const a = t.find(x => x.t === '화면 세로'), b = t.find(x => x.t === '하단 높이');
    assert.ok(b.y - a.y >= 24, `bottom ${bottom}: ${a.y} ${b.y}`);
  }
});
