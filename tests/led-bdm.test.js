// LED 설계 탭 BDM 판정 한 줄(DEC-258) — 공식은 엔진, 판정은 led-bdm.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bdmFarViewerM, bdmImageHeightForMm } from '../src/engine.js';
import { ledBdmVerdict, ledBdmLine, LED_BDM_EH } from '../src/led-bdm.js';

const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

test('① 엔진 역산 — bdmImageHeightForMm 은 bdmFarViewerM 의 역함수', () => {
  for (const h of [1361, 1814, 2160]) for (const eh of [2, 2.5, 3]) {
    assert.ok(Math.abs(bdmImageHeightForMm(bdmFarViewerM(h, eh) * 1000, eh) - h) < 1e-9);
  }
  assert.equal(bdmImageHeightForMm(0, 2.5), 0); assert.equal(bdmImageHeightForMm(5000, 0), 0);
  assert.deepEqual({ ...LED_BDM_EH }, { rec: 2.5, max: 3 });
});

test('② 판정 — × 5 이하 추천 기준 안 · × 6 이하 최대 적정 안 · 넘으면 권장하지 않음(경계 포함)', () => {
  const H = 2160;
  assert.equal(ledBdmVerdict(H * 5, H).grade, 'rec');
  assert.equal(ledBdmVerdict(H * 5 + 10, H).grade, 'max');
  assert.equal(ledBdmVerdict(H * 6, H).grade, 'max');
  assert.equal(ledBdmVerdict(H * 6 + 10, H).grade, 'over');
  const v = ledBdmVerdict(9400, H);
  assert.ok(Math.abs(v.ratio - 9400 / H) < 1e-12);
  assert.ok(Math.abs(v.needRecHmm - 1880) < 1e-9 && Math.abs(v.needMaxHmm - 9400 / 6) < 1e-9);
  assert.equal(ledBdmVerdict(0, H), null); assert.equal(ledBdmVerdict(5000, 0), null);
});

test('③ 글자 — 배치 · 배수 · 판정, 밖이면 필요한 화면 세로', () => {
  const H = 1361;
  assert.match(ledBdmLine(ledBdmVerdict(5300, 1814), { roomLabel: '회의실', seats: 12 }), /^BDM 판정: 3D 배치\(회의실 12석\)의 맨 뒷줄 5\.30 m = 화면 세로 × 2\.9 · 추천 기준\(× 5\) 안입니다\.$/);
  assert.match(ledBdmLine(ledBdmVerdict(H * 5.5, H)), /최대 적정\(× 6\) 안입니다\. 추천 기준을 맞추려면 화면 세로가 1\.50 m 이상/);
  assert.match(ledBdmLine(ledBdmVerdict(9400, H)), /^⚠ BDM 판정: .*× 6\.9 · 최대 적정\(× 6\)을 넘어 권장하지 않습니다\. 화면 세로가 1\.57 m 이상\(최대 적정\) · 1\.88 m 이상\(추천 기준\)/);
  assert.equal(ledBdmLine(null), '');
});

test('④ LED 설계 화면 — 산출 스펙 안내 줄에 3D 배치 좌석 범위(ledSeatRange)와 실제 화면 세로로 한 줄, 밖이면 경고색', () => {
  assert.match(app, /ledBdmVerdict\(st\.far, r\.actualH\)/);
  assert.match(app, /notice \$\{v\.grade === 'over' \? 'warn' : 'info'\}" id="ledBdmLine"/);
});
