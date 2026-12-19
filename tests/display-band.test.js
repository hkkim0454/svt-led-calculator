// display-band.test.js — 상단 보기 세로축의 읽힘 띠와 거리 눈금(DEC-231).
// 오너 지시: 'BDM ×1 ~ 끝까지 그라데이션이 명확하게 구분되면서 있었으면 좋겠고, 세로축에 뒤로 가는 m 수가 보였으면',
//   '좋은 자리부터 안 좋은 자리까지 그라데이션 구분이 미세하게, 시인성과 좋은 좌석 구분이 다 되었으면'.
// 띠는 표시용이다 — 판정 여섯 가지(VIEW_RULES)와 바닥의 자리 구역은 그대로여야 한다(바닥 색은 DEC-234 에서 띠와 같은 단계로 바꿨다).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bdmBands, bdmBandGrade, bdmTicks, bdmGuides, BDM_BAND_STEP, screenFromInches } from '../src/display-calc.js';
import { planViewSvg } from '../src/display-views.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const texts = svg => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
const IH = 1814;                                   // MP012F 4×4 의 화면 세로(mm) — 오너가 보낸 화면의 조건
const OWNER = { roomW: 8000, roomD: 5000, screenW: 3226, screenH: IH, near: 1800, far: 4500, seatSpan: 7000, nearLimit: 1260 * 3 };

test('① 등급 — 경계는 BDM 기준선(×4 · ×5 · ×6 · ×8)과 같고, 한 칸(×0.5)마다 단계가 하나씩 오른다', () => {
  assert.equal(BDM_BAND_STEP, 0.5);
  assert.deepEqual(bdmGuides({ screenH: IH, roomD: 99999 }).map(g => g.factor), [4, 5, 6, 8]);
  const g = m => { const b = bdmBandGrade(m); return b.grade + b.level; };
  assert.deepEqual([0, 0.5, 1, 3.5].map(g), ['g1', 'g2', 'g3', 'g8']);
  assert.deepEqual([4, 4.5, 5, 5.5].map(g), ['y1', 'y2', 'o1', 'o2']);
  assert.deepEqual([6, 6.5, 7, 7.5].map(g), ['r1', 'r2', 'r3', 'r4']);
  assert.deepEqual([8, 12.5, 40].map(g), ['x1', 'x1', 'x1']);
  assert.equal(g(3.99), 'g8'); assert.equal(g(-1), 'g1');
});

test('② 칸 — 화면에서 방 끝까지 빈틈없이 잇고, 마지막 칸은 방 끝에서 자른다', () => {
  const b = bdmBands({ screenH: IH, roomD: 5000 });
  assert.deepEqual(b.map(x => x.grade + x.level), ['g1', 'g2', 'g3', 'g4', 'g5', 'g6']);   // 5.00m = ×2.76
  assert.equal(b[0].d0, 0); assert.equal(b[5].d1, 5000); assert.equal(b[1].d0, IH / 2);
  for (let i = 1; i < b.length; i++) assert.equal(b[i].d0, b[i - 1].d1);
  // 65인치(세로 약 0.81m) · 5m 방은 ×6.2 까지 — 초록 여덟 · 주황 넷 · 빨강 하나
  const tv = bdmBands({ screenH: screenFromInches(65).h, roomD: 5000 });
  assert.deepEqual(tv.map(x => x.grade).join(''), 'ggggggggyyoor');
  assert.deepEqual(bdmBands({ screenH: 0, roomD: 5000 }), []); assert.deepEqual(bdmBands({ screenH: IH }), []);
});

test('③ 눈금 — 정수 배수마다 거리를 적고, 촘촘하면 건너뛰며, 방 끝 글자와 겹치는 눈금은 뺀다', () => {
  assert.deepEqual(bdmTicks({ screenH: IH, roomD: 5000 }).map(t => t.multiple), [1, 2]);
  assert.equal(bdmTicks({ screenH: IH, roomD: 5000 })[1].d, 2 * IH);
  assert.deepEqual(bdmTicks({ screenH: 1000, roomD: 10000, minGap: 1800 }).map(t => t.multiple), [2, 4, 6, 8]);   // 10 은 방 끝과 같다
  assert.deepEqual(bdmTicks({ screenH: 1000, roomD: 5000, endGap: 600 }).map(t => t.multiple), [1, 2, 3, 4]);
  assert.deepEqual(bdmTicks({ screenH: 1000, roomD: 4300, endGap: 600 }).map(t => t.multiple), [1, 2, 3]);       // ×4 는 방 끝 0.3m 앞
  assert.deepEqual(bdmTicks({ screenH: 0, roomD: 5000 }), []);
});

test('④ 상단 보기 — 왼쪽 축에 띠와 거리 눈금이 생기고, 바닥 구역 색과 기준선은 그대로다', () => {
  const svg = planViewSvg(OWNER), t = texts(svg);
  assert.deepEqual([...svg.matchAll(/class="dvBand ([a-z]\d)"/g)].map(m => m[1]), ['g1', 'g2', 'g3', 'g4', 'g5', 'g6']);
  assert.equal([...svg.matchAll(/class="dvBandTick"/g)].length, 2);
  for (const v of ['1.81', '×1', '3.63', '×2', '5.00', '방 끝']) assert.ok(t.includes(v), `${v} 이(가) 없다: ${t}`);
  assert.equal(t.filter(x => x === '5.00').length, 1, '방 깊이는 축 맨 아래에 한 번만 적는다');
  // 띠와 눈금 글자는 방 왼쪽 벽 바깥(왼쪽 여백)에 있다
  const cx = Number(svg.match(/data-cx="([\d.]+)"/)[1]), s = Number(svg.match(/data-s="([\d.e-]+)"/)[1]), wall = cx - 4000 * s;
  for (const m of svg.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"[^>]*class="dvBand /g)) assert.ok(Number(m[1]) + Number(m[2]) <= wall + 0.11);
  for (const m of svg.matchAll(/<text x="([\d.]+)"[^>]*class="dvBandDim"/g)) assert.ok(Number(m[1]) > 30 && Number(m[1]) < wall);
  // 바닥은 지금처럼 자리 구역(편한 자리 · 볼 수 있는 자리 · 범위 밖)을 보인다. 칸의 색 단계는 display-floor.test.js 가 본다(DEC-234)
  assert.match(svg, /class="dvZone comfort"/); assert.match(svg, /class="dvZone out"/);
  assert.equal([...svg.matchAll(/class="dvRay"/g)].length, 2);
  assert.match(svg, /class="dvHit"\/><\/svg>$/);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  // 깊은 방에서는 눈금을 건너뛰어 글자가 27px 이상 떨어진다
  const deep = planViewSvg({ ...OWNER, roomW: 10000, roomD: 14000, far: 12000, screenH: 830, screenW: 1476 });
  const ys = [...deep.matchAll(/<text x="[\d.]+" y="([\d.]+)"[^>]*class="dvBandDim"/g)].map(m => Number(m[1])).sort((a, b) => a - b);
  assert.ok(ys.length >= 5); for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= 26.9, `${ys[i - 1]} → ${ys[i]}`);
  assert.ok([...deep.matchAll(/class="dvBand x1"/g)].length > 5, '×8 밖은 회색 한 가지다');
});

test('⑤ 색 — 새 색을 만들지 않고 이미 있는 색 이름표에 농도만 준다. 범례와 좁은 화면 글자 크기도 맞춘다', () => {
  const css = src('display.css');
  const a = css.indexOf('/* 읽힘 띠(DEC-231)'), block = css.slice(a, css.indexOf('.dvBandFrame{', a));
  assert.ok(a > 0); assert.doesNotMatch(block.slice(block.indexOf('*/')), /#[0-9A-Fa-f]{3,8}\b/, '띠에 따로 정한 색 값이 있다');
  // DEC-255 틸 단색: 띠는 틸 진하기(--bdm2 · --bdm25 · --bdm-pale)와 회색(--bdm4)만 쓴다 — 노랑 · 빨강(--warn · --danger)은 빠졌다
  for (const v of ['--bdm2', '--bdm25', '--bdm-pale', '--bdm4', '--panel-solid']) assert.ok(block.includes(`var(${v})`), v);
  for (const v of ['--warn', '--danger']) assert.ok(!block.includes(`var(${v})`), v);
  for (const c of ['g1', 'g8', 'y1', 'y2', 'o1', 'o2', 'r1', 'r4', 'x1']) assert.ok(block.includes(`.dvBand.${c}`), c);
  // 초록 여덟 칸은 농도가 한 칸마다 내려간다(가까울수록 선명)
  const op = [...block.matchAll(/\.dvBand\.g(\d)\{fill-opacity:([\d.]+)\}/g)].map(m => Number(m[2]));
  assert.equal(op.length, 8); for (let i = 1; i < op.length; i++) assert.ok(op[i] < op[i - 1]);
  assert.match(css, /#dcPlan \.dvBdmDim,#dcPlan \.dvBandDim\{font-size:14px\}/);
  const html = src('display.html');
  assert.match(html, /<li><i class="band"><\/i>왼쪽 띠 = 읽힘\(BDM\)/);
  assert.match(html, /<li><i class="tick"><\/i>왼쪽 눈금 = 화면에서의 거리\(m\)와 BDM 배수/);
  assert.match(css, /\.dcLegend i\.band\{background:linear-gradient\(90deg,var\(--bdm2\)/);
});
