// 광 손실 예산(Optical Loss Budget) 계산 모듈 — DEC-279.
// DOM 없음. 브라우저 · Node 공용 ESM. '광 손실 예산' 탭(fiber.html)의 모든 공식은 여기에만 둔다.
//
// 근거: Extron Fiber Optic Design Guide 5판
//   · 45쪽 표 1 「Typical Losses in a Fiber Optic System」(대표 손실 범위 · 커넥터 · 접속 손실)
//   · 46쪽 6단계 계산 예시(손실 예산 → 광섬유 → 커넥터 → 접속 → 링크 손실 → 여유)와 권장 여유 3 dB
//   · 74~76쪽 표준 표(OM1~OM5 · OS1 · OS2 최대 감쇠)
// 장비 사양(송신 출력 · 수신 감도 · 최대 거리)과 가격은 여기에 두지 않는다. 사용자가 데이터시트 값을 넣는다.

// 광섬유 등급별 최대 감쇠(dB/km) — 표준 최댓값(보수적). 실제 케이블 데이터시트 값이 있으면 행마다 덮어쓴다.
// 멀티모드 표 머리글은 '850 / 1310 nm' 이지만, 멀티모드 장파장은 관례대로 1300 nm 로 부른다(45쪽 표 1 은 '1300 / 1310 nm').
export const FIBER_GRADES = Object.freeze({
  OM3: Object.freeze({ mode: 'MM', core: 50,   legacy: false, att: Object.freeze({ 850: 3.5, 1300: 1.5 }) }),
  OM4: Object.freeze({ mode: 'MM', core: 50,   legacy: false, att: Object.freeze({ 850: 3.5, 1300: 1.5 }) }),
  OM5: Object.freeze({ mode: 'MM', core: 50,   legacy: false, att: Object.freeze({ 850: 3.5, 1300: 1.5 }) }),
  OS2: Object.freeze({ mode: 'SM', core: 9,    legacy: false, att: Object.freeze({ 1310: 0.4, 1550: 0.4 }) }),
  OS1: Object.freeze({ mode: 'SM', core: 9,    legacy: false, att: Object.freeze({ 1310: 1.0, 1550: 1.0 }) }),
  OM1: Object.freeze({ mode: 'MM', core: 62.5, legacy: true,  att: Object.freeze({ 850: 3.5, 1300: 1.5 }) }),
  OM2: Object.freeze({ mode: 'MM', core: 50,   legacy: true,  att: Object.freeze({ 850: 3.5, 1300: 1.5 }) }),
});

// 모드별로 고를 수 있는 파장(nm). 첫 값이 기본값이다.
export const WAVELENGTHS = Object.freeze({ MM: Object.freeze([850, 1300]), SM: Object.freeze([1310, 1550]) });

// 46쪽 계산 규칙.
export const LOSS_RULES = Object.freeze({
  connectorPair: Object.freeze({ MM: 0.75, SM: 0.5 }), // 커넥터 한 쌍(맞물린 한 곳)당 dB
  splice: Object.freeze({ fusion: 0.05, mechanical: 0.3 }), // 접속 한 곳당 dB
  margin: 3, // 권장 여유 dB
});

// 45쪽 표 1 — 대표 감쇠 범위(dB/km). 판정에는 쓰지 않고 '기본값과 근거' 카드에 보여 주기만 한다.
export const TYPICAL_ATT = Object.freeze({
  MM: Object.freeze({ 850: Object.freeze([3.0, 3.5]), 1300: Object.freeze([1.0, 1.5]) }),
  SM: Object.freeze({ 1310: Object.freeze([0.5, 1.0]), 1550: Object.freeze([0.2, 1.0]) }),
});

// 46쪽 예시 — 첫 행의 기본값. 결과가 손실 예산 9.7 · 링크 손실 3.1 · 여유 6.6 dB 로 나와야 한다.
export const GUIDE_EXAMPLE = Object.freeze({
  name: '원서 예시 · OM4 500 m',
  grade: 'OM4', wl: 850, lengthM: 500, connectors: 2, splices: 2, spliceType: 'fusion',
  budgetMode: 'power', txDbm: -3.3, rxDbm: -13.0, budgetDb: null,
  attOverride: 3.0, maxDistM: null, rxMaxDbm: null,
});

const num = v => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v))) ? null : Number(v);
// 0.01 dB 단위로 맞춘다 — 9.7 − 3.1 같은 소수 계산이 경계(3 dB · 0 dB)에서 흔들리지 않게 한다.
export const round2 = v => Math.round(v * 100) / 100;

export function gradeMode(grade) { return FIBER_GRADES[grade]?.mode ?? null; }

// 등급 · 파장의 기본 감쇠(dB/km). 그 등급에 없는 파장이면 null.
export function defaultAttenuation(grade, wl) {
  const g = FIBER_GRADES[grade];
  if (!g) return null;
  const v = g.att[Number(wl)];
  return v === undefined ? null : v;
}

// 손실 예산(dB) — 송신 출력 − 수신 감도, 또는 직접 넣은 값.
export function lossBudget({ budgetMode = 'power', txDbm, rxDbm, budgetDb } = {}) {
  if (budgetMode === 'direct') { const b = num(budgetDb); return b === null ? null : round2(b); }
  const tx = num(txDbm), rx = num(rxDbm);
  return (tx === null || rx === null) ? null : round2(tx - rx);
}

// 여유(dB) → 판정. pass: 3 dB 이상 · low: 0 이상 3 미만 · fail: 0 미만.
export function verdictOf(margin, need = LOSS_RULES.margin) {
  if (margin === null || !Number.isFinite(margin)) return 'invalid';
  if (margin >= need) return 'pass';
  if (margin >= 0) return 'low';
  return 'fail';
}

// 한 구간의 6단계 계산.
export function linkLoss(seg = {}) {
  const mode = gradeMode(seg.grade);
  const wl = Number(seg.wl);
  const override = num(seg.attOverride);
  const att = override !== null ? override : defaultAttenuation(seg.grade, wl);
  const lengthM = num(seg.lengthM);
  const connectors = num(seg.connectors) ?? 0;
  const splices = num(seg.splices) ?? 0;
  const spliceType = seg.spliceType === 'mechanical' ? 'mechanical' : 'fusion';
  const budget = lossBudget(seg);
  const errors = [];
  if (!mode) errors.push('grade');
  if (mode && !WAVELENGTHS[mode].includes(wl)) errors.push('wl');
  if (att === null || att < 0) errors.push('att');
  if (lengthM === null || lengthM < 0) errors.push('length');
  if (connectors < 0 || splices < 0) errors.push('count');
  if (budget === null) errors.push('budget');

  const out = { mode, wl, att, attSource: override !== null ? 'override' : 'standard', lengthM, connectors, splices, spliceType,
    budget, fiber: null, connLoss: null, spliceLoss: null, link: null, margin: null, verdict: 'invalid',
    rxPower: null, warnings: [], errors };
  if (errors.length) return out;

  out.fiber = round2(att * lengthM / 1000);
  out.connLoss = round2(connectors * LOSS_RULES.connectorPair[mode]);
  out.spliceLoss = round2(splices * LOSS_RULES.splice[spliceType]);
  out.link = round2(out.fiber + out.connLoss + out.spliceLoss);
  out.margin = round2(budget - out.link);
  out.verdict = verdictOf(out.margin);

  const maxDist = num(seg.maxDistM);
  if (maxDist !== null && lengthM > maxDist) out.warnings.push('distance');
  if ((seg.budgetMode ?? 'power') === 'power') {
    out.rxPower = round2(num(seg.txDbm) - out.link);
    const rxMax = num(seg.rxMaxDbm);
    if (rxMax !== null && out.rxPower > rxMax) out.warnings.push('overload');
  }
  return out;
}

// 최대 거리 역산(m) — 커넥터 · 접속 손실을 빼고 남은 예산에서 여유 3 dB 를 남기는 광섬유 길이.
// 장비 최대 거리가 있으면 둘 중 짧은 쪽이 적용 거리다.
export function maxLength(seg = {}, need = LOSS_RULES.margin) {
  const r = linkLoss({ ...seg, lengthM: 0 });
  if (r.errors.length) return { byLoss: null, byDevice: num(seg.maxDistM), applied: null, limit: null };
  const left = r.budget - need - r.connLoss - r.spliceLoss;
  const byLoss = r.att > 0 ? Math.max(0, Math.floor(left / r.att * 1000 + 1e-6)) : (left >= 0 ? Infinity : 0);
  const byDevice = num(seg.maxDistM);
  let applied = byLoss, limit = 'loss';
  if (byDevice !== null && byDevice < byLoss) { applied = byDevice; limit = 'device'; }
  return { byLoss, byDevice, applied, limit };
}

// 측정 비교 — 광 파워 미터로 잰 링크 손실 − 계산 링크 손실(dB). 원서에 판정 기준이 없어 차이만 낸다.
export function measuredDiff(calcLink, measured) {
  const m = num(measured);
  if (m === null || calcLink === null || !Number.isFinite(calcLink)) return null;
  return round2(m - calcLink);
}
