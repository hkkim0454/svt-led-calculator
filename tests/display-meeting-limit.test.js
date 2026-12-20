// 회의실 일자형 테이블은 좁은 공간에서만 쓴다(DEC-313)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MEETING_LIMIT, MEETING_TABLE, meetingTooLong, meetingSeatSpan, layoutSeatSpan } from '../src/display-calc.js';
import { seatLayout } from '../src/display-views.js';

const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');

test('① 상한 값 — 좌석 폭 2.7 m(테이블 1.8 m + 양쪽 의자) · 테이블 길이 4.8 m', () => {
  assert.equal(MEETING_LIMIT.maxSpan, MEETING_TABLE.w + 2 * MEETING_TABLE.seatGap);
  assert.equal(MEETING_LIMIT.maxSpan, 2700);
  assert.equal(MEETING_LIMIT.maxLen, 4800);
  assert.equal(layoutSeatSpan('meeting', 13000), MEETING_LIMIT.maxSpan);     // 자동값은 원래부터 상한과 같다
});

test('② 좌석 폭 — 상한을 넘는 입력은 상한으로 자르고, 작은 값은 그대로 둔다', () => {
  assert.equal(meetingSeatSpan(10290), 2700);
  assert.equal(meetingSeatSpan(2700), 2700);
  assert.equal(meetingSeatSpan(2100), 2100);
});

test('③ 테이블 길이 — 시청 범위가 4.8 m 를 넘으면 일자형을 쓰지 않는다', () => {
  assert.equal(meetingTooLong(4440, 10040), true);            // 오너 화면: 5.6 m
  assert.equal(meetingTooLong(2000, 6800), false);            // 딱 4.8 m 는 된다
  assert.equal(meetingTooLong(2000, 6801), true);
  assert.equal(meetingTooLong(2500, 5500), false);
});

test('④ 그림 — 좌석 폭 10.29 m 를 넘겨도 일자형 의자는 가운데에서 1.35 m 를 넘지 않는다', () => {
  const lay = seatLayout({ layout: 'meeting', roomW: 13000, roomD: 8000, near: 2500, far: 6000, seatSpan: 10290 });
  assert.ok(lay.chairs.length > 4);
  assert.ok(Math.max(...lay.chairs.map(c => Math.abs(c.x))) <= MEETING_LIMIT.maxSpan / 2 + 1);
  const t = lay.tables[0];
  assert.ok((t.w ?? t.width ?? MEETING_TABLE.w) <= MEETING_TABLE.w + 1);
});

test('⑤ 화면 — 일자형을 비활성으로 두고 U자형으로 바꾸며, 이유와 폭 상한을 글로 알린다', () => {
  const app = read('../src/display-app.js'), html = read('../src/display.html'), th = read('../src/theory.html');
  assert.match(html, /<div class="hint" id="dcLayoutNote" hidden><\/div>/);
  assert.match(app, /meetingOpt\.disabled = tooLong;/);
  // 바꿀 때 좌석 폭 입력도 비운다(일자형의 폭을 U자형이 물려받지 않게)
  assert.match(app, /if \(tooLong && \$\('#dcLayout'\)\.value === 'meeting'\) \{ \$\('#dcLayout'\)\.value = 'meetingU'; \$\('#dcSeatSpan'\)\.value = ''; spanIn = ''; pick = null; \}/);
  assert.match(app, /const seatSpan = layout === 'meeting' \? meetingSeatSpan\(spanTyped\) : spanTyped;/);
  assert.match(app, /일자형 테이블은 좌석 폭 \$\{m2\(MEETING_LIMIT\.maxSpan\)\}m 까지입니다/);
  assert.match(th, /좌석 폭을 직접 넣어도 2\.7 m 를 넘지 않고, 시청 범위\(가장 먼 자리 − 가장 가까운 자리\)가 4\.8 m 를 넘으면 U자형으로 바꿉니다/);
});
