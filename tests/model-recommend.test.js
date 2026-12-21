// model-recommend.test.js — PHASE 12-a 모델 · 픽셀 피치 추천 엔진 계약(DEC-197).
//   오너 정책: K = 2.5 · ovd_m 미사용 · 역할 기준 가장 가까운 시청자 · 맞춤 하한 70% · S-Box → 캐비닛 → 맞춤 → 굵은 피치
//   · 면적 손실 30% 경고 · 강당 범위 밖 · 안전 후보 없으면 고르지 않음 · V1 요청 크기는 읽기만.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  recommendModel, nearestViewerMm, nearViewSafe, isAvailableModel, isAcceptableFit, isFitLossWarning,
  NEAR_VIEW_K, PREMIUM_NEAR_VIEW_K, FIT_FLOOR, FIT_LOSS_WARN, V2_SCOPE, V2_DEFERRED,
  STATUS, REASON, WARNING, REJECT,
} from '../src/model-recommend.js';
import { VIEW_RULES } from '../src/display-calc.js';
import { recommendLedSize, farthestViewerMm } from '../src/led-recommend.js';
import { layoutRoom } from '../src/room-presets.js';
import { frameClearanceMm } from '../src/engine.js';
import { MODELS } from '../src/models.js';
import { CAPTURE_CASES, RECOMMEND_V1_OPTIONS } from '../qa/capture-cases.js';

const SRC = readFileSync(new URL('../src/model-recommend.js', import.meta.url), 'utf8');
const APP = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const byId = id => MODELS.find(m => m.id === id);
const CLR = frameClearanceMm(byId('MP012F').series);   // V1 동결 기준값과 같은 여백(MP012F)

/** 기준 컷 하나 — 화면과 같은 길로 V1 요청 크기를 구하고 V2 를 부른다. */
function canonical(id, catalog = MODELS) {
  const c = CAPTURE_CASES.find(x => x.id === id);
  const lay = layoutRoom(c.roomType, RECOMMEND_V1_OPTIONS[id] || c.options, { W: c.widthMm, D: c.depthMm, ledBottom: c.ledBaseMm, design: c.design });
  const hall = /^hall_/.test(c.roomType);
  const far = hall ? lay.placed.firstRowZ + (lay.placed.rows - 1) * lay.placed.pitchZ : farthestViewerMm(lay);
  const v1 = recommendLedSize({ roomTypeId: c.roomType, designId: c.design,
    room: { W: c.widthMm, H: c.heightMm, D: c.depthMm, ledBottom: c.ledBaseMm }, farViewerMm: far, frameClearanceMm: CLR });
  const near = nearestViewerMm(lay, c.roomType);
  const input = { roomTypeId: c.roomType, nearestViewerMm: near, farthestViewerMm: far,
    requested: { w: v1.w, h: v1.h }, room: { W: c.widthMm, H: c.heightMm, ledBottom: c.ledBaseMm }, catalog };
  return { c, v1, near, input, r: recommendModel(input) };
}
const ids = r => r.ranked.map(x => x.modelId);
const room = { W: 14000, H: 3800, ledBottom: 1000 };
const run = (catalog, o = {}) => recommendModel({ roomTypeId: 'meeting', nearestViewerMm: 4100, requested: { w: 4200, h: 2400 }, room, catalog, ...o });
/** 실제 모델을 바탕으로 한 시험용 모델(다른 값은 그대로). */
const clone = (id, patch) => ({ ...structuredClone(byId(id)), ...patch });

// ── 정책 상수 ─────────────────────────────────────────────────────────────
test('정책 상수 — K 2.4384(삼성 1 mm = 8 ft) · 보수 기준 1분각 · 하한 70% · 경고 30% · 범위', () => {
  assert.equal(NEAR_VIEW_K, 8 * 0.3048);   // DEC-281: 2.5 → 삼성 Insights '1 mm = 8 ft'. 디스플레이 계산기와 같은 값을 쓴다
  assert.equal(NEAR_VIEW_K, VIEW_RULES.ledNearK);
  assert.match(SRC, /import \{ LED_NEAR_VIEW_K \} from '\.\/display-calc\.js/, '근거리 상수는 display-calc.js 한 곳에서 가져온다');
  assert.ok(Math.abs(PREMIUM_NEAR_VIEW_K - 3.4377) < 1e-4);
  assert.equal(FIT_FLOOR, 0.70);
  assert.equal(FIT_LOSS_WARN, 0.30);
  assert.deepEqual([...V2_SCOPE].sort(), ['classroom', 'control', 'ideation', 'meeting']);
  assert.deepEqual([...V2_DEFERRED].sort(), ['hall_l', 'hall_m', 'hall_s']);
});

// ── 기준 공간 ─────────────────────────────────────────────────────────────
test('대기업 회의실 — 유효한 추천(IF015R-M 4×4)', () => {
  const { r, near } = canonical('corporate-interior');
  assert.equal(near, 4100);
  assert.equal(r.status, STATUS.RECOMMENDED);
  const t = r.recommended;
  assert.equal(t.modelId, 'IF015RM');
  assert.deepEqual([t.cols, t.rows, Math.round(t.actualW), Math.round(t.actualH), t.resW, t.resH, t.sbox, t.cabinets], [4, 4, 3840, 2160, 2560, 1440, 1, 16]);
  assert.ok(Math.abs(t.fitEfficiency - 0.902) < 0.001);
  assert.deepEqual(ids(r), ['IF015RM', 'IE015AE', 'MM015FS']);
  assert.ok(r.reasons.includes(REASON.NEAR_VIEW_SAFE) && r.reasons.includes(REASON.BEST_FIT) && r.reasons.includes(REASON.LOW_SYSTEM_COMPLEXITY));
  assert.deepEqual(r.warnings, []);
});

test('임원 회의실 — 기하가 같으면 격(prestige) 가중 없이 같은 결과', () => {
  const a = canonical('corporate-interior').r, b = canonical('executive-interior').r;
  assert.equal(a.nearestViewerMm, b.nearestViewerMm);
  assert.deepEqual(b.requested, a.requested);
  assert.deepEqual(b.recommended, a.recommended);
  assert.deepEqual(b.ranked, a.ranked);
  assert.doesNotMatch(SRC, /executive|prestige|premiumWeight/i, '격 가중 코드가 있다');
});

test('대회의실 — 실제 크기 · 해상도 · 복잡도를 함께 돌려준다', () => {
  const { r } = canonical('largeconf-interior');
  assert.equal(r.status, STATUS.RECOMMENDED);
  assert.deepEqual(r.requested, { w: 4200, h: 2400 });
  const t = r.recommended;
  assert.equal(t.modelId, 'IF015RM');
  assert.deepEqual([t.cols, t.rows, Math.round(t.actualW), Math.round(t.actualH), t.resW, t.resH, t.sbox, t.cabinets], [4, 4, 3840, 2160, 2560, 1440, 1, 16]);
  assert.ok(Math.abs(t.fitEfficiency - 0.823) < 0.001);
  assert.deepEqual(ids(r), ['IF015RM', 'IE015AE', 'MP016F']);   // DEC-281: MP016F(1.68 × 2.4384 = 4.097 m ≤ 4.1 m)가 3순위로 들어온다
});

test('상황실 — 앞 콘솔 운영자 거리(4,050mm) 기준', () => {
  const { r, near } = canonical('control-interior');
  assert.equal(near, 4050);
  assert.equal(r.status, STATUS.RECOMMENDED);
  const t = r.recommended;
  assert.equal(t.modelId, 'MP012F');
  assert.deepEqual([t.cols, t.rows, Math.round(t.actualW), Math.round(t.actualH), t.resW, t.resH, t.sbox, t.cabinets], [5, 5, 4032, 2268, 3200, 1800, 1, 25]);
  assert.deepEqual(ids(r), ['MP012F', 'MM015FS', 'MM012FS']);
  assert.ok(!r.warnings.includes(WARNING.FIT_LOSS_WARNING), '29.4% 손실은 경고 대상이 아니다');
});

test('교육장 — 강사석이 아니라 첫 학생 줄(3,325mm) 기준', () => {
  const { r, near, c } = canonical('training-interior');
  const lay = layoutRoom(c.roomType, c.options, { W: c.widthMm, D: c.depthMm, ledBottom: c.ledBaseMm, design: c.design });
  const minAny = Math.min(...lay.items.filter(i => ['chair', 'seat', 'stool', 'lounge'].includes(i.type)).map(i => i.z));
  assert.ok(minAny < 1000, '강사석이 있어야 이 검사가 의미 있다');
  assert.equal(near, 3325);
  assert.equal(r.status, STATUS.RECOMMENDED);
  assert.equal(r.recommended.modelId, 'MM012FS');
  assert.deepEqual(ids(r), ['MM012FS', 'MM009F', 'MP012F']);
});

test('아이디에이션 — NO_SAFE_CANDIDATE(억지로 고르지 않는다)', () => {
  const { r, near } = canonical('ideation-interior');
  assert.ok(near > 1100 && near < 1200);
  assert.equal(r.status, STATUS.NO_SAFE_CANDIDATE);
  assert.equal(r.recommended, null);
  assert.deepEqual(r.ranked, []);
  assert.deepEqual(r.reasons, [REASON.NO_SAFE_CANDIDATE]);
  assert.ok(r.rejected.some(x => x.reason === REJECT.NEAR_VIEW_UNSAFE));
});

test('강당 셋 — OUT_OF_V2_INITIAL_SCOPE', () => {
  for (const id of ['hall-s-interior', 'hall-m-interior', 'hall-l-interior']) {
    const { r } = canonical(id);
    assert.equal(r.status, STATUS.OUT_OF_V2_INITIAL_SCOPE, id);
    assert.equal(r.recommended, null);
    assert.deepEqual(r.ranked, []);
    assert.deepEqual(r.reasons, [REASON.OUT_OF_SCOPE]);
  }
  for (const t of ['hall_s', 'hall_m', 'hall_l']) {
    const r = run(MODELS, { roomTypeId: t });
    assert.equal(r.status, STATUS.OUT_OF_V2_INITIAL_SCOPE, t);
    assert.deepEqual(r.reasons, [REASON.OUT_OF_SCOPE]);
  }
});

test('모르는 공간 종류는 강당과 섞지 않고 UNSUPPORTED_ROOM_TYPE', () => {
  // 오타 · 처음 보는 값 · 대소문자 다름 · 빈 값 · 문자열이 아닌 값 — 모두 '모름'으로 분명히 알린다.
  for (const t of ['meetng', 'hall', 'hall_xl', 'HALL_S', 'Meeting', 'auditorium', '', ' ', null, undefined, 0, {}, ['meeting']]) {
    const r = run(MODELS, { roomTypeId: t });
    assert.equal(r.status, STATUS.UNSUPPORTED_ROOM_TYPE, JSON.stringify(t));
    assert.deepEqual(r.reasons, [REASON.UNSUPPORTED_ROOM_TYPE]);
    assert.equal(r.recommended, null);
    assert.deepEqual(r.ranked, []);
  }
  // 입력 자체가 없으면(인자 없이 호출) 역시 모르는 공간 종류다 — 예외를 던지지 않는다.
  assert.equal(recommendModel().status, STATUS.UNSUPPORTED_ROOM_TYPE);
  assert.equal(recommendModel({}).status, STATUS.UNSUPPORTED_ROOM_TYPE);
  assert.notEqual(STATUS.UNSUPPORTED_ROOM_TYPE, STATUS.OUT_OF_V2_INITIAL_SCOPE);
});

test('후보 자격은 카탈로그 정보(onSale · 단종)로만 — 피치 범위로 정하지 않는다', () => {
  // 카탈로그의 모든 모델이 onSale 을 분명히 적어 둔다.
  for (const m of MODELS) assert.equal(typeof m.onSale, 'boolean', `${m.id} onSale`);
  // 지금 값은 오너 판매 정책(화면의 기본 목록 규칙: P0.8~1.8 · 단종 아님)과 같다.
  const minP = Number(/const MIN_PITCH = ([\d.]+);/.exec(APP)[1]), maxP = Number(/const MAX_PITCH = ([\d.]+);/.exec(APP)[1]);
  for (const m of MODELS) {
    const shownByApp = m.pitch >= minP - 1e-9 && m.pitch <= maxP + 1e-9 && m.lifecycle !== 'discontinued';
    assert.equal(m.onSale && m.lifecycle !== 'discontinued', shownByApp, `${m.id} 화면 규칙과 다르다`);
  }
  // 범위 밖 피치라도 onSale 이면 후보가 된다(P0.7 신제품 · P2.0 제품).
  const p07 = clone('MP008F', { id: 'P07NEW', pitch: 0.7, onSale: true });
  const p20 = clone('IE015AE', { id: 'P20ON', pitch: 2.0, onSale: true, lifecycle: 'new' });
  assert.equal(isAvailableModel(p07), true);
  assert.equal(isAvailableModel(p20), true);
  const r = run([p07], { nearestViewerMm: 4100 });
  assert.equal(r.status, STATUS.RECOMMENDED);
  assert.equal(r.recommended.modelId, 'P07NEW');
  assert.equal(run([p20], { nearestViewerMm: 6000 }).recommended.modelId, 'P20ON');
  // 범위 안 피치라도 onSale 이 아니면 후보가 아니다.
  const off = clone('IF015RM', { id: 'OFF15', onSale: false });
  const missing = clone('IF015RM', { id: 'NOFLAG' }); delete missing.onSale;
  for (const m of [off, missing]) {
    assert.equal(isAvailableModel(m), false, m.id);
    assert.deepEqual(run([m]).rejected, [{ modelId: m.id, reason: REJECT.NOT_AVAILABLE }]);
  }
  // 단종이면 onSale 이 잘못 true 여도 후보가 아니다.
  assert.equal(isAvailableModel(clone('IF015RM', { id: 'DISC', onSale: true, lifecycle: 'discontinued' })), false);
  // 엔진에 판매 피치 범위가 박혀 있지 않다.
  assert.doesNotMatch(SRC.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*\*[\s\S]*?\*\//g, ''), /\b(0\.8|1\.8)\b/);
});

// ── K 경계 ────────────────────────────────────────────────────────────────
test('K 경계 — 거리 · 피치 바로 통과 / 바로 실패', () => {
  // 피치 1.5 → 3,657.6mm 가 경계다(1.5 × 2.4384).
  assert.equal(nearViewSafe(3657.6, 1.5), true);
  assert.equal(nearViewSafe(3657.59, 1.5), false);
  assert.equal(nearViewSafe(4096.512, 1.68), true);    // 1.68 × 2.4384 = 4.096512 m (부동소수 꼬리 없이 경계에서 통과)
  assert.equal(nearViewSafe(4096.51, 1.68), false);
  assert.equal(nearViewSafe(4100, 1.6814), true);      // 4100 ÷ 2438.4 = 1.68143…
  assert.equal(nearViewSafe(4100, 1.6815), false);
  // 엔진을 거쳐도 같다(모델 하나짜리 카탈로그).
  const one = [byId('IF015RM')];
  assert.equal(run(one, { nearestViewerMm: 3657.6 }).status, STATUS.RECOMMENDED);
  const fail = run(one, { nearestViewerMm: 3657 });
  assert.equal(fail.status, STATUS.NO_SAFE_CANDIDATE);
  assert.deepEqual(fail.rejected, [{ modelId: 'IF015RM', reason: REJECT.NEAR_VIEW_UNSAFE }]);
  // 피치 경계(가까운 시청자 4,100mm): 1.6814 는 통과, 1.6815 는 실패.
  assert.equal(run([clone('IF015RM', { id: 'P1681', pitch: 1.6814 })]).status, STATUS.RECOMMENDED);
  assert.equal(run([clone('IF015RM', { id: 'P1681x', pitch: 1.6815 })]).status, STATUS.NO_SAFE_CANDIDATE);
  // 보수 기준(3.44)은 설명용 — 결과를 바꾸지 않고 표시만 한다.
  const r = run([byId('IF015RM')], { nearestViewerMm: 4100 });
  assert.equal(r.status, STATUS.RECOMMENDED);
  assert.equal(r.recommended.premiumNearView, false);
  assert.ok(!r.reasons.includes(REASON.PREMIUM_NEAR_VIEW));
  assert.ok(Math.abs(r.pitchBand.maxPitch - 4100 / (8 * 0.3048) / 1000) < 1e-9);   // ≈ 1.6814
  assert.ok(Math.abs(r.pitchBand.premiumMaxPitch - 4100 / PREMIUM_NEAR_VIEW_K / 1000) < 1e-9);
});

test('계약 — 모델의 ovd_m 은 추천 판단에 쓰지 않는다', () => {
  assert.doesNotMatch(SRC.replace(/^\s*\/\/.*$/gm, ''), /ovd/i, '코드에 ovd 가 있다');
  const base = canonical('corporate-interior').r;
  for (const v of [99, 0.1, null, undefined]) {
    const cat = MODELS.map(m => ({ ...m, ovd_m: v }));
    for (const id of ['corporate-interior', 'control-interior', 'training-interior', 'ideation-interior']) {
      const a = canonical(id).r, b = canonical(id, cat).r;
      assert.deepEqual(b, a, `${id} · ovd_m=${v}`);
    }
  }
  assert.ok(base.recommended);
});

// ── 순위 규칙 ──────────────────────────────────────────────────────────────
test('맞춤 하한 — 경계(70%)와 하한 미만 후보는 뒤로', () => {
  assert.equal(isAcceptableFit(0.70), true);
  assert.equal(isAcceptableFit(0.6999999), false);
  // 4000×2300: MP012F 4×4(63.6%, 캐비닛 16) < 하한 · MM012F-S 6×6(79.2%, 캐비닛 36) — 캐비닛이 많아도 하한을 넘는 쪽이 먼저.
  const r = run([byId('MP012F'), byId('MM012FS')], { requested: { w: 4000, h: 2300 } });
  assert.deepEqual(ids(r), ['MM012FS', 'MP012F']);
  assert.equal(r.ranked[1].acceptableFit, 0);
  // 하한을 넘는 후보가 하나도 없으면 고르되 경고한다.
  const low = run([byId('MP012F')], { requested: { w: 4000, h: 2300 } });
  assert.equal(low.status, STATUS.RECOMMENDED);
  assert.ok(low.warnings.includes(WARNING.FIT_BELOW_FLOOR));
  assert.ok(low.warnings.includes(WARNING.FIT_LOSS_WARNING));   // 손실 36.4%
});

test('면적 손실 경고 — 경계 30%', () => {
  assert.equal(isFitLossWarning(0.70), true);
  assert.equal(isFitLossWarning(0.7000001), false);
  assert.equal(isFitLossWarning(0.636), true);
});

test('S-Box 가 캐비닛 · 맞춤보다 먼저 — 대회의실 MP008F(S-Box 4) vs MM009F(S-Box 1)', () => {
  const r = run([byId('MP008F'), byId('MM009F')]);
  assert.deepEqual(r.ranked.map(x => [x.modelId, x.sbox]), [['MM009F', 1], ['MP008F', 4]]);
  assert.ok(r.reasons.includes(REASON.LOW_SYSTEM_COMPLEXITY));
  assert.ok(!r.reasons.includes(REASON.BEST_FIT), 'MP008F 가 더 크게 맞는다');
});

test('캐비닛 수가 맞춤보다 먼저 — 대회의실 IF015R-M(16장, 82%) vs MP012F(25장, 91%)', () => {
  const r = run([byId('MP012F'), byId('IF015RM')]);
  assert.deepEqual(ids(r), ['IF015RM', 'MP012F']);
});

test('복잡도가 같으면 맞춤 효율 — 같은 25장 · S-Box 1', () => {
  // 'AA1' 은 캐비닛이 조금 작아 효율이 낮다. id 순서였다면 AA1 이 먼저 온다.
  const small = clone('MP012F', { id: 'AA1', cabW: 780, cabH: 438.75 });
  const r = run([small, byId('MP012F')]);
  assert.equal(r.ranked[0].cabinets, r.ranked[1].cabinets);
  assert.equal(r.ranked[0].sbox, r.ranked[1].sbox);
  assert.deepEqual(ids(r), ['MP012F', 'AA1']);
});

test('마지막은 굵은 피치 — 같은 캐비닛 · 같은 효율이면 불필요하게 촘촘한 피치를 고르지 않는다', () => {
  const fine = clone('IF015RM', { id: 'AA2', pitch: 1.26 });
  const r = run([fine, byId('IF015RM')]);
  assert.deepEqual(ids(r), ['IF015RM', 'AA2']);
});

// ── 필수 조건 · 탈락 이유 ─────────────────────────────────────────────────
test('필수 조건 — 탈락 이유를 돌려준다', () => {
  // 단종 · 판매 안 함 모델은 실제 목록에서 지웠으므로(DEC-269) 같은 성질의 사본으로 확인한다.
  const old = clone('IE015AE', { id: 'OLD15', onSale: false, lifecycle: 'discontinued' });
  const p20 = clone('IE015AE', { id: 'P20OFF', pitch: 2.0, onSale: false, lifecycle: undefined });
  const r = run([old, p20, byId('MP016F'), { id: 'X' }, byId('IF015RM')], { nearestViewerMm: 4096 });
  const why = Object.fromEntries(r.rejected.map(x => [x.modelId, x.reason]));
  assert.equal(why.OLD15, REJECT.NOT_AVAILABLE);       // 단종
  assert.equal(why.P20OFF, REJECT.NOT_AVAILABLE);      // 판매 범위 밖(P2.0)
  assert.equal(why.MP016F, REJECT.NEAR_VIEW_UNSAFE);   // 1.68 × 2.4384 = 4.0965 m > 4.096 m
  assert.equal(why.X, REJECT.NOT_LED_PRODUCT);
  assert.deepEqual(ids(r), ['IF015RM']);
  // 배열이 성립하지 않음 · 벽을 넘음
  assert.equal(run([byId('IF015RM')], { requested: { w: 500, h: 300 } }).rejected[0].reason, REJECT.NO_ARRAY);
  assert.equal(run([byId('IF015RM')], { room: { W: 3800, H: 3800, ledBottom: 1000 } }).rejected[0].reason, REJECT.EXCEEDS_WALL);
  assert.equal(run([byId('IF015RM')], { room: { W: 14000, H: 3000, ledBottom: 1000 } }).rejected[0].reason, REJECT.EXCEEDS_WALL);
  assert.equal(isAvailableModel(byId('MM015F')), false);   // 재고 판매용으로 남겼지만 단종(기본 목록 밖)
  assert.equal(isAvailableModel(byId('MM012FS')), true);
});

test('가장 가까운 시청자 — 역할 기준(교육장 · 상황실은 LED 를 향한 자리만)', () => {
  const items = [{ type: 'chair', z: 300, rotY: 180 }, { type: 'chair', z: 3300, rotY: 0 }, { type: 'table', z: 100 }];
  assert.equal(nearestViewerMm({ items }, 'classroom'), 3300);
  assert.equal(nearestViewerMm({ items }, 'control'), 3300);
  assert.equal(nearestViewerMm({ items }, 'meeting'), 300);    // 테이블 앞쪽 참석자는 등지고 앉아도 사용자다
  assert.equal(nearestViewerMm({ items: [{ type: 'lounge', z: 1160, rotY: 210 }] }, 'ideation'), 1160);
  assert.equal(nearestViewerMm({ items: [{ type: 'chair', z: 2000 }] }, 'classroom'), 2000);   // 방향을 모르면 뺀다고 가정하지 않는다
  assert.equal(nearestViewerMm({ items: [] }, 'meeting'), 0);
  assert.equal(nearestViewerMm(null, 'meeting'), 0);
  const r = run(MODELS, { nearestViewerMm: 0 });
  assert.equal(r.status, STATUS.NO_SAFE_CANDIDATE);
  assert.deepEqual(r.reasons, [REASON.NO_NEAREST_VIEWER, REASON.NO_SAFE_CANDIDATE]);
});

// ── 크기 · 모델 · 저장 독립 ──────────────────────────────────────────────
test('V1 요청 크기 · 카탈로그 · 입력을 바꾸지 않는다(얼린 입력으로 호출)', () => {
  const deepFreeze = o => { Object.values(o).forEach(v => v && typeof v === 'object' && deepFreeze(v)); return Object.freeze(o); };
  for (const id of ['corporate-interior', 'control-interior', 'training-interior']) {
    const { input, v1 } = canonical(id);
    const before = JSON.stringify(input);
    const frozen = deepFreeze(structuredClone(input));
    const r = recommendModel(frozen);
    assert.equal(JSON.stringify(frozen), before);
    assert.deepEqual(r.requested, { w: v1.w, h: v1.h });
    assert.notEqual(r.requested, frozen.requested, '요청 크기 객체를 그대로 돌려주면 바깥에서 고칠 수 있다');
    // 추천 모델이 무엇이든 요청 크기는 V1 값 그대로다.
    for (const m of ['IF015RM', 'MP012F', 'MM012FS']) assert.deepEqual(recommendModel({ ...input, catalog: [byId(m)] }).requested, { w: v1.w, h: v1.h });
  }
  // 화면 상태 · 저장소 · 선택 모델에 손대지 않는다(DOM 없음 · 저장 없음).
  assert.doesNotMatch(SRC, /localStorage|sessionStorage|document\.|window\.|selectedId|ledSizeMode|ledW\s*=|ledH\s*=/);
  assert.doesNotMatch(SRC, /from '\.\/(app|config|led-recommend)\.js/);
});

// ── 결정성 ────────────────────────────────────────────────────────────────
test('결정성 — 1,000회 반복과 카탈로그 순서 섞기', () => {
  for (const id of ['corporate-interior', 'largeconf-interior', 'control-interior', 'training-interior']) {
    const { input } = canonical(id);
    const first = JSON.stringify(recommendModel(input));
    for (let i = 0; i < 1000; i++) assert.equal(JSON.stringify(recommendModel(input)), first, `${id} #${i}`);
    // 고정 씨앗으로 50가지 순서를 섞는다 — 결과(탈락 목록 순서 제외)가 같아야 한다.
    let seed = 20261116;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pick = r => JSON.stringify({ ...r, rejected: [...r.rejected].sort((a, b) => String(a.modelId).localeCompare(String(b.modelId))) });
    const ref = pick(recommendModel(input));
    for (let k = 0; k < 50; k++) {
      const cat = [...MODELS];
      for (let i = cat.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cat[i], cat[j]] = [cat[j], cat[i]]; }
      assert.equal(pick(recommendModel({ ...input, catalog: cat })), ref, `${id} 섞기 #${k}`);
    }
  }
  // 완전히 같은 두 후보(IF015R-M · IE015A-E)는 검증된 데이터가 먼저다.
  assert.deepEqual(ids(run([byId('IE015AE'), byId('IF015RM')])), ['IF015RM', 'IE015AE']);
});

// PHASE 12-a 의 'UI 없음' 계약을 PHASE 12-c 에서 의도적으로 바꿨다(DEC-200 · 오너 승인 DEC-324):
//   이제 엔진은 화면에 연결되지만, 그리는 경로는 모델 상태를 바꾸지 않는다(제안만).
test('엔진은 화면에 연결되지만 모델 상태를 바꾸지 않는다(PHASE 12-c)', () => {
  assert.match(APP, /import \{ recommendModel, nearestViewerMm \} from '\.\/model-recommend\.js/);
  const i = APP.indexOf('function renderModelRecommendation(');
  const j = APP.indexOf('function renderLedClearanceNote(');
  assert.ok(i > 0 && j > i, '추천 카드 함수가 없다');
  const path = APP.slice(APP.indexOf('let modelRecMemo'), j);
  assert.doesNotMatch(path, /selectedId\s*=[^=]/, 'selectedId 를 바꾼다');
  assert.doesNotMatch(path, /saveLastSession|localStorage/, '저장값을 바꾼다');
  assert.doesNotMatch(path, /applyRecommended|data-apply-model/, '이번 단계에 적용 기능이 있다');
});
