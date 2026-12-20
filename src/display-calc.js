// display-calc.js — '디스플레이 계산기' 탭의 순수 계산. DOM 없음. (DEC-205)
// ─────────────────────────────────────────────────────────────────────────────
// LED 설계(engine.js)와 **별개**다 — 캐비닛 배열 · 스펙 · 추천을 계산하지 않고, 이미 정해진
//   화면 크기와 시청 자리를 받아 '잘 보이는 구성인지'만 판정한다. 단위는 모두 mm · 도(°).
//   기준(화면 높이 배수 · 시야각)은 업계에서 널리 쓰는 경험 기준이며 제품 보증 값이 아니다.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * LED 최소 시청거리 배수(m / 피치 mm) — 삼성 Insights 경험칙 '피치 1 mm 당 시청거리 8 ft'(DEC-281).
 *   거리(m) = 피치(mm) × 8 × 0.3048 = 피치(mm) × 2.4384. 이보다 가까우면 LED 소자가 하나하나 보이기 시작한다.
 *   디스플레이 계산기(가장 가까운 자리 판정)와 LED 모델 추천(model-recommend.js 근거리 안전)이 함께 쓰는 단일 값이다.
 *   1분각 계산값(× 3.44)은 품질 참고값으로만 따로 둔다(model-recommend.js PREMIUM_NEAR_VIEW_K).
 */
export const LED_NEAR_VIEW_K = 8 * 0.3048;
/** 화면 · 문서에 적는 배수 표기(소수 둘째 자리). */
export const LED_NEAR_VIEW_LABEL = '2.44';

/** 영상비 목록 — [가로, 세로]. */
export const ASPECTS = Object.freeze({
  '16:9': Object.freeze([16, 9]),
  '21:9': Object.freeze([21, 9]),
  '4:3': Object.freeze([4, 3]),
  '32:9': Object.freeze([32, 9]),
});

/** 판정 기준. 값을 바꾸려면 검사(tests/display-calc.test.js)와 근거(docs/audit.md)를 함께 고친다. */
export const VIEW_RULES = Object.freeze({
  farFactor: 6,        // 가장 먼 자리 ≤ 화면 높이 × 6
  nearArcMin: 3438,    // LCD(TV · 모니터 · 사이니지): 가장 가까운 자리 ≥ 픽셀 간격(mm) × 3,438 — 1분각, 1 ÷ tan(1′) (DEC-227)
  ledNearK: LED_NEAR_VIEW_K,          // LED: 가장 가까운 자리(m) ≥ 피치(mm) × 2.4384 — 삼성 Insights '1 mm = 8 ft' (DEC-281)
  ledNearLabel: LED_NEAR_VIEW_LABEL,  // 화면 표기 '2.44'
  nearH: 1.0,          // 가장 가까운 자리 ≥ 화면 세로 × 1.0 — 최소(DEC-301, 오너 지정). 이보다 가까우면 고개를 돌려도 보기 힘들다(16:9 화면 가로 약 83°)
  nearHLabel: '1.0',   // 화면 표기
  nearEaseH: 1.54,     // 한눈에 보는 거리(권장) = 화면 세로 × 1.54 — 16:9 화면 가로 60°(1.5396). 최소와 이 값 사이는 눈과 고개를 돌려서 본다(DEC-299 → DEC-301)
  nearEaseLabel: '1.54',
  maxLookUp: 30,       // 맨 앞자리에서 화면 위끝을 올려다보는 각도(°) 상한
  maxSideAngle: 45,    // 맨 앞줄 끝자리의 가로 각도(°) 권장 상한
  comfortAngle: 45,    // 편한 자리 범위(화면 가운데 기준 좌우 각도)
  viewAngle: 60,       // 볼 수 있는 범위(화면 가운데 기준 좌우 각도)
  wallMargin: 500,     // 좌석 폭 자동값 = 방 가로 − 양쪽 벽 여유(각 500mm)
});

/**
 * 화면 가로의 기준 영상비(DEC-292, 오너 지정). DEC-299 부터 판정은 화면 세로 × 1.54 로 하고, 이 값은 판정 문구에
 *   '16:9 영역 각도'를 참고로 적을 때만 쓴다.
 *   콘텐츠가 얼마나 크게 보이는지는 화면 세로가 정하므로, 16:9 보다 가로로 긴 화면은 화면 전체 가로가 아니라
 *   세로에서 정해지는 16:9 영역(가로 = 세로 × 16 ÷ 9)으로 잰다. 16:9 이하인 화면은 실제 가로 그대로다.
 */
export const WIDTH_BASIS_ASPECT = 16 / 9;
/** 판정에 쓰는 화면 가로(mm) — 실제 가로와 '세로 × 16 ÷ 9' 중 작은 쪽. */
export function widthBasisMm(screenW, screenH) {
  return (pos(screenW) && pos(screenH)) ? Math.min(screenW, screenH * WIDTH_BASIS_ASPECT) : null;
}

/**
 * 가장 가까운 자리(mm) = 화면 세로 × 1.54 — 표준(DEC-299). 디스플레이 계산기 판정 · 권장 자리 · 좌석 구역과
 *   LED 설계 04 산출 스펙의 '최소 시청거리'(DEC-300)가 모두 이 함수를 쓴다.
 */
export function nearSizeMm(screenH) {
  return pos(screenH) ? screenH * VIEW_RULES.nearH : null;
}
/** 한눈에 보는 거리(mm) = 화면 세로 × 1.54 — 권장. 판정은 nearSizeMm(최소)으로 한다(DEC-301). */
export function nearEaseMm(screenH) {
  return pos(screenH) ? screenH * VIEW_RULES.nearEaseH : null;
}

/** TV · 모니터 해상도 목록 — [가로, 세로]. 사이니지는 모델 자료의 해상도를 쓴다. */
export const RESOLUTIONS = Object.freeze({
  FHD: Object.freeze([1920, 1080]),
  '4K': Object.freeze([3840, 2160]),
  '8K': Object.freeze([7680, 4320]),
});

const DEG = 180 / Math.PI;
const pos = v => Number.isFinite(v) && v > 0;

/**
 * LCD 픽셀 간격(mm) = 유효 화면 세로 ÷ 세로 해상도 (DEC-227).
 *   유효 화면 세로는 대각(diagMm)과 해상도의 화면비로 구한다 — 사이니지의 바깥 크기에는 베젤이 들어 있어서다.
 *   대각이 없으면 screenH(화면 세로)를 그대로 쓴다. 해상도가 없으면 null.
 */
export function lcdPixelMm({ diagMm, resW, resH, screenH } = {}) {
  if (!pos(resH)) return null;
  const activeH = (pos(diagMm) && pos(resW)) ? diagMm * resH / Math.hypot(resW, resH) : screenH;
  return pos(activeH) ? activeH / resH : null;
}

/**
 * 가장 가까운 자리 한계(mm) — 픽셀이 보이지 않는 거리 (DEC-227 · DEC-281).
 *   LED  : 피치(mm) × 2.4384(1 mm = 8 ft) = 거리(m) → pixelMm × ledNearK × 1000
 *   LCD  : 픽셀 간격(mm) × 3,438(1분각)          → 4K 는 화면 세로 × 1.59, FHD 는 × 3.18 과 같다
 * @param {{kind:'led'|'lcd', pixelMm:number}} p  pixelMm = LED 피치 또는 LCD 픽셀 간격(화면 세로 ÷ 세로 해상도)
 * @returns {number|null}
 */
/** 가까운 자리 한계를 모를 때(LED 피치 없음) 도면에 넘기는 값(mm) — '너무 가까움' 구역이 생기지 않는다. 판정에는 쓰지 않는다(DEC-266) */
export const NEAR_UNKNOWN_MM = 1;
export function nearLimitMm({ kind, pixelMm } = {}) {
  if (!pos(pixelMm)) return null;
  const mm = kind === 'led' ? pixelMm * VIEW_RULES.ledNearK * 1000 : pixelMm * VIEW_RULES.nearArcMin;
  return Math.round(mm * 1e6) / 1e6;     // 부동소수 꼬리를 지운다(예: 1.26 × 3000 = 3780.0000000000005) — 경계값 입력이 떨어지지 않게
}

/** 대각 인치 + 영상비 → 화면 가로 · 세로(mm). 순수 기하다(제품 스펙을 지어내지 않는다). */
export function screenFromInches(inches, aspect = '16:9') {
  const a = ASPECTS[aspect] || ASPECTS['16:9'];
  if (!pos(inches)) return null;
  const diag = inches * 25.4, k = Math.hypot(a[0], a[1]);
  return { w: diag * a[0] / k, h: diag * a[1] / k };
}

/** 화면 가로 · 세로(mm) → 대각 인치. */
export function diagonalInches(w, h) {
  return (pos(w) && pos(h)) ? Math.hypot(w, h) / 25.4 : null;
}

/** 좌석 폭 자동값(mm) — 방 가로에서 양쪽 벽 여유를 뺀다. */
export function defaultSeatSpan(roomW) {
  return Math.max(0, (Number(roomW) || 0) - 2 * VIEW_RULES.wallMargin);
}

/** 회의실 일자형 테이블의 그림 기준(mm) — 테이블 폭 1.8 m, 의자 가운데는 테이블 가장자리에서 0.45 m (DEC-248) */
export const MEETING_TABLE = Object.freeze({ w: 1800, seatGap: 450 });
/**
 * 회의실 일자형 테이블의 제한(DEC-313, 오너 지정) — 일자형은 좁은 공간에서만 쓴다.
 *   maxSpan: 좌석 폭 상한 = 테이블 폭 + 양쪽 의자(2.7 m). 직접 넣은 값도 이보다 넓게 쓰지 않는다.
 *   maxLen : 테이블 길이(가장 먼 자리 − 가장 가까운 자리) 상한 4.8 m. 넘으면 일자형을 쓰지 않고 U자형으로 바꾼다.
 */
export const MEETING_LIMIT = Object.freeze({ maxSpan: MEETING_TABLE.w + 2 * MEETING_TABLE.seatGap, maxLen: 4800 });
/** 시청 범위가 일자형 테이블로 감당할 길이를 넘는가 */
export function meetingTooLong(near, far) {
  return Number(far) - Number(near) > MEETING_LIMIT.maxLen;
}
/** 일자형에서 실제로 쓰는 좌석 폭(mm) — 상한을 넘는 입력은 상한으로 자른다 */
export function meetingSeatSpan(span) {
  return Math.min(Number(span) || 0, MEETING_LIMIT.maxSpan);
}
/** 회의실 U자형(DEC-262) — 상판 바깥 폭의 상한(mm). LED 설계 탭의 U자 상판 기본 상한(4.5 m)과 같은 값이다. */
export const MEETING_U = Object.freeze({ maxW: 4500 });

/**
 * 좌석 배치에 따른 좌석 폭 자동값(mm). 회의실 일자형은 긴 테이블 양옆에 앉으므로 '테이블 폭 + 양쪽 의자'(2.7 m)를 넘지 않는다.
 *   V자형 · 교육장은 방 가로 기준 그대로다. 좌석 폭을 직접 넣으면 이 값은 쓰지 않는다. (DEC-248)
 */
export function layoutSeatSpan(layout, roomW) {
  const base = defaultSeatSpan(roomW);
  if (layout === 'meetingU') return Math.min(base, MEETING_U.maxW + 2 * MEETING_TABLE.seatGap);   // U자 상판 바깥 폭 상한 + 양쪽 의자(DEC-262)
  return layout === 'meeting' ? Math.min(base, MEETING_TABLE.w + 2 * MEETING_TABLE.seatGap) : base;
}

const m2 = mm => (mm / 1000).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
const deg = v => String(Math.round(v));
const mmTxt = v => v.toLocaleString('ko-KR', { maximumFractionDigits: 3 });

/**
 * 보기 판정 여섯 가지.
 *   '가장 가까운 자리'(near)는 화면 크기 기준 — 화면 세로 × 1.54 (DEC-299). 모든 화면에 같다.
 *   '픽셀이 보이지 않는지'(pixel)는 화질 기준 — LED 피치 × 2.44 / LCD 1분각. 두 개념은 따로 판정한다.
 * @param {object} p  { screenW, screenH, bottom, ceiling, near, far, eye, seatSpan, pixelKind, pixelMm, resLabel } — 길이는 모두 mm
 *   screenW·screenH 화면 가로 · 세로 / bottom 바닥~화면 아래 / ceiling 천장 높이
 *   near·far 화면에서 가장 가까운 · 먼 자리까지 / eye 앉은 눈높이 / seatSpan 맨 앞줄 좌석 전체 폭
 *   pixelKind 'led' | 'lcd' / pixelMm LED 피치 또는 LCD 픽셀 간격 / resLabel 판정 문구에 붙이는 해상도 이름(LCD, 선택)
 * @returns {{ok:boolean, error?:string, checks?:Array, passed?:number, values?:object}}
 */
export function viewChecks(p = {}) {
  const { screenW, screenH, bottom, ceiling, near, far, eye, seatSpan } = p;
  if (!pos(screenW) || !pos(screenH)) return { ok: false, error: '화면 크기를 확인해 주세요.' };
  if (!pos(near) || !pos(far)) return { ok: false, error: '시청 범위(가까운 자리 · 먼 자리)를 입력해 주세요.' };
  if (near > far) return { ok: false, error: '가까운 자리가 먼 자리보다 멀게 입력되어 있습니다.' };
  if (!pos(ceiling)) return { ok: false, error: '천장 높이를 입력해 주세요.' };
  const led = p.pixelKind === 'led', px = Number(p.pixelMm);
  // LED 피치를 모르면(크기만 직접 넣은 경우) 오류가 아니라 '가장 가까운 자리' 한 항목만 판정하지 않는다(DEC-266) — 없는 값을 지어내지 않는다
  const noPitch = led && !pos(px);
  if (!pos(px) && !noPitch) return { ok: false, error: '화면 해상도를 확인해 주세요.' };
  const R = VIEW_RULES;
  const b = Math.max(0, Number(bottom) || 0), e = Math.max(0, Number(eye) || 0);
  const span = Math.max(0, Number(seatSpan) || 0);
  const top = b + screenH;
  const nearSize = nearSizeMm(screenH), nearEase = nearEaseMm(screenH);
  // 세 단계(DEC-301): 최소 미만 = 돌아봐도 보기 힘듦(확인 필요) / 최소 ~ 한눈 거리 = 눈과 고개를 돌려 봄(충족) / 한눈 거리 이상 = 한눈에 봄(충족)
  const nearOk = near >= nearSize - 1e-6, nearGlance = near >= nearEase - 1e-6;
  const farLimit = screenH * R.farFactor, nearLimit = noPitch ? null : nearLimitMm({ kind: led ? 'led' : 'lcd', pixelMm: px });
  const nearBasis = led ? `피치 ${mmTxt(px)}mm × ${R.ledNearLabel}`
    : `${p.resLabel ? `${p.resLabel} ` : ''}픽셀 간격 ${mmTxt(px)}mm × ${R.nearArcMin.toLocaleString('ko-KR')}(1분각)`;
  // 가로로 긴 화면은 세로 기준 16:9 영역으로 잰다(DEC-292). 화면 전체 각도는 참고로만 적는다.
  const basisW = widthBasisMm(screenW, screenH), wide = screenW > basisW + 0.5;
  const widthAngle = 2 * Math.atan(basisW / 2 / near) * DEG;
  const widthAngleFull = 2 * Math.atan(screenW / 2 / near) * DEG;
  const lookUp = Math.max(0, Math.atan((top - e) / near) * DEG);
  const sideAngle = Math.atan(span / 2 / near) * DEG;
  const checks = [
    { id: 'far', label: '가장 먼 자리에서 읽히는지', pass: far <= farLimit,
      detail: `${m2(far)}m ${far <= farLimit ? '≤' : '>'} 화면 높이 ${m2(screenH)}m × ${R.farFactor}배(${m2(farLimit)}m)` },
    { id: 'near', label: '가장 가까운 자리', pass: nearOk, glance: nearGlance,
      detail: `${m2(near)}m ${nearOk ? '≥' : '<'} 화면 세로 ${m2(screenH)}m × ${R.nearHLabel} (${m2(nearSize)}m)`
        + (nearOk ? (nearGlance ? ` · 한눈에 들어옵니다(세로 × ${R.nearEaseLabel} = ${m2(nearEase)}m 이상)`
          : ` · 한눈에 보는 거리 ${m2(nearEase)}m(세로 × ${R.nearEaseLabel})보다 가까워 눈과 고개를 돌려 봅니다`)
          : ' · 돌아봐도 보기 힘든 거리입니다')
        + ` · 맨 앞자리 화면 가로 ${deg(widthAngleFull)}°${wide ? ` (16:9 영역 ${deg(widthAngle)}°)` : ''}` },
    noPitch ? { id: 'pixel', label: '픽셀이 보이지 않는지', pass: null, skipped: true,
      detail: "LED 피치 정보가 없어 판정하지 않습니다. 'LED 설계에서 구성한 화면 적용'을 누르면 피치가 함께 들어옵니다" }
    : { id: 'pixel', label: '픽셀이 보이지 않는지', pass: near >= nearLimit,
      detail: `${m2(near)}m ${near >= nearLimit ? '≥' : '<'} ${nearBasis} (${m2(nearLimit)}m)` },
    { id: 'lookup', label: '올려다보는 각도', pass: lookUp <= R.maxLookUp,
      detail: top <= e ? `화면 위끝(${m2(top)}m)이 눈높이(${m2(e)}m)보다 낮습니다`
        : `맨 앞자리에서 화면 위끝까지 ${deg(lookUp)}° (${R.maxLookUp}° 이하 권장)` },
    { id: 'side', label: '옆자리 가로 각도', pass: sideAngle <= R.maxSideAngle,
      detail: `맨 앞줄 끝자리에서 ${deg(sideAngle)}° (${R.maxSideAngle}° 이하 권장)` },
    { id: 'ceiling', label: '천장 높이', pass: top <= ceiling,
      detail: top <= ceiling ? `화면 위끝 ${m2(top)}m / 천장 ${m2(ceiling)}m`
        : `화면 위끝 ${m2(top)}m 이(가) 천장 ${m2(ceiling)}m 보다 높습니다` },
  ];
  return {
    ok: true, checks, passed: checks.filter(c => c.pass).length, total: checks.filter(c => !c.skipped).length,
    values: { top, farLimit, nearLimit, nearSize, nearEase, widthAngle, widthAngleFull, widthBasis: basisW, lookUp, sideAngle },
  };
}

/**
 * 결과 요약에 쓰는 값 — 권장 자리 범위와 좌우 폭(편한 45° / 볼 수 있는 60°, 방 가로로 제한).
 *   권장 자리의 가까운 쪽 = 화면 세로 × 1.54 와 픽셀 거리 가운데 먼 쪽(DEC-299).
 * @param {object} p { screenH, near, far, roomW, nearLimit } mm — nearLimit 은 nearLimitMm() 의 값
 */
export function viewRanges({ screenH, near, far, roomW, nearLimit } = {}) {
  if (!pos(screenH) || !pos(near) || !pos(far) || !pos(nearLimit)) return null;
  const R = VIEW_RULES, half = pos(roomW) ? roomW / 2 : Infinity;
  const at = (d, a) => Math.min(half, d * Math.tan(a / DEG));
  return {
    recNear: Math.max(nearLimit, nearSizeMm(screenH)), recFar: screenH * R.farFactor,
    front: { comfort: at(near, R.comfortAngle), view: at(near, R.viewAngle) },
    back: { comfort: at(far, R.comfortAngle), view: at(far, R.viewAngle) },
  };
}

// ── 도면(측면 · 전면 · 상단 보기)에 쓰는 자리 계산 (DEC-208) ─────────────────────────────────
// 새 기준을 만들지 않는다 — 위의 VIEW_RULES(권장 거리 · 편한 45° · 볼 수 있는 60°)를 자리 하나에 적용할 뿐이다.

/**
 * 자리 하나의 구역. x = 화면 가운데에서 옆으로(mm, 부호 무관), d = 화면 벽에서 떨어진 거리(mm),
 *   nearLimit = 픽셀이 보이지 않는 거리(mm, nearLimitMm() 의 값). 너무 가까움의 경계는 이 값과
 *   화면 세로 × 1.54 가운데 먼 쪽이다(DEC-299).
 * @returns {'comfort'|'view'|'near'|'far'|'side'}
 *   comfort 편한 자리(권장 거리 안 · 45° 이내) / view 볼 수 있는 자리(권장 거리 안 · 60° 이내)
 *   near 너무 가까움 / far 너무 멂 / side 너무 비스듬함 — 뒤의 셋은 '권장 범위 밖'이다.
 */
export function seatZone({ x, d, screenH, nearLimit } = {}) {
  const R = VIEW_RULES;
  if (!pos(screenH) || !pos(d) || !pos(nearLimit)) return 'near';
  if (d < Math.max(nearLimit, nearSizeMm(screenH))) return 'near';
  if (d > screenH * R.farFactor) return 'far';
  const a = Math.atan(Math.abs(Number(x) || 0) / d) * DEG;
  return a <= R.comfortAngle ? 'comfort' : a <= R.viewAngle ? 'view' : 'side';
}

/** 도면에 칠하는 묶음 — comfort · view · out(권장 범위 밖). */
export const zoneGroup = z => (z === 'comfort' || z === 'view') ? z : 'out';

/** 평면도 격자 한 칸의 크기(mm) — 방이 커도 칸 수가 maxCells 를 넘지 않는 가장 작은 값. */
export function planCellSize(roomW, roomD, maxCells = 40) {
  const big = Math.max(Number(roomW) || 0, Number(roomD) || 0);
  for (const c of [250, 500, 1000, 2000, 2500, 5000]) if (big / c <= maxCells) return c;
  return 10000;
}

/**
 * 평면도 칸 — 방을 격자로 나누고, 줄마다 같은 구역이 이어지는 구간으로 묶는다(칸 가운데로 판정).
 * 좌표: x 는 화면 가운데가 0(왼쪽 −, 오른쪽 +), d 는 화면 벽이 0.
 * @returns {Array<{d0:number,d1:number,runs:Array<{x0:number,x1:number,zone:'comfort'|'view'|'out'}>}>}
 */
export function planRows({ roomW, roomD, screenH, nearLimit, cell } = {}) {
  if (!pos(roomW) || !pos(roomD) || !pos(screenH) || !pos(nearLimit)) return [];
  const c = pos(cell) ? cell : planCellSize(roomW, roomD);
  const half = roomW / 2, nx = Math.ceil(roomW / c - 1e-9), ny = Math.ceil(roomD / c - 1e-9);
  const left = -nx * c / 2, rows = [];
  for (let j = 0; j < ny; j++) {
    const runs = [];
    for (let i = 0; i < nx; i++) {
      const zone = zoneGroup(seatZone({ x: left + (i + 0.5) * c, d: (j + 0.5) * c, screenH, nearLimit }));
      const x0 = Math.max(-half, left + i * c), x1 = Math.min(half, left + (i + 1) * c);
      const last = runs[runs.length - 1];
      if (last && last.zone === zone) last.x1 = x1; else runs.push({ x0, x1, zone });
    }
    rows.push({ d0: j * c, d1: Math.min(roomD, (j + 1) * c), runs });
  }
  return rows;
}

/**
 * 고른 자리 하나의 값 — 구역 · 가운데 기준 각도 · 그 자리에서 화면 가로가 차지하는 각도.
 * @param {object} p { x, d, screenW, screenH, nearLimit } mm
 */
export function seatInfo({ x, d, screenW, screenH, nearLimit } = {}) {
  if (!pos(d) || !pos(screenW) || !pos(screenH)) return null;
  const sx = Number(x) || 0, zone = seatZone({ x: sx, d, screenH, nearLimit });
  return {
    zone, group: zoneGroup(zone), distance: d, offset: sx,
    offAxis: Math.atan(Math.abs(sx) / d) * DEG,
    widthAngle: (Math.atan((sx + screenW / 2) / d) - Math.atan((sx - screenW / 2) / d)) * DEG,
  };
}

// ── BDM 시청거리 기준선 — 오너 자료 「디스플레이 산출」 'ADM,BDM공식' 시트의 BDM 표 (DEC-216) ───────────────
// **판정 기준이 아니다.** 위의 판정 여섯 가지(VIEW_RULES)는 그대로 두고, 상단 보기에 기준선과 수치를 보여 주기만 한다.
//   BDM: FV = IH × 200 × %EH   (engine.js 의 bdmFarViewerM 과 같은 식 — 검사가 두 값을 대조한다)
//   IH 는 화면 세로(mm), FV 는 그 %EH 글자가 읽히는 가장 먼 거리(mm). ADM 은 오너 지시로 넣지 않는다.

/** 기준선 목록(%EH). key 는 판정 기준 '가장 먼 자리 ≤ 화면 높이 × 6' 과 같은 선이다. */
export const BDM_GUIDES = Object.freeze([
  Object.freeze({ id: 'bdm2', eh: 2, name: '최적 시청거리', short: '최적' }),
  Object.freeze({ id: 'bdm25', eh: 2.5, name: '권장 시청거리(추천 기준)', short: '권장' }),
  Object.freeze({ id: 'bdm3', eh: 3, name: '최대 적정 시청거리', short: '최대 적정', key: true }),
  Object.freeze({ id: 'bdm4', eh: 4, name: '큰 글씨 전용 · 권장하지 않음', short: '큰 글씨 전용' }),
]);

/** BDM 식 — 화면 세로(mm)와 %EH → 가장 먼 거리(mm). */
export const bdmDistance = (screenH, eh) => screenH * 200 * eh / 100;

/**
 * 화면 세로(mm)에 맞춘 BDM 기준선 — 가까운 순서. factor = 화면 세로의 몇 배, inRoom = 방 깊이(roomD) 안인지.
 * @returns {Array<{id,eh,name,short,key,factor,d,inRoom}>}
 */
export function bdmGuides({ screenH, roomD } = {}) {
  if (!pos(screenH)) return [];
  const lim = pos(roomD) ? roomD : Infinity;
  return BDM_GUIDES.map(g => {
    const d = bdmDistance(screenH, g.eh);
    return { ...g, key: !!g.key, factor: 2 * g.eh, d, inRoom: d <= lim };
  });
}

// ── 읽힘 띠(DEC-231) — 상단 보기 세로축에 붙이는 BDM 구간 띠 ─────────────────────────────────────────
// **판정 기준이 아니다.** 화면에서 방 끝까지를 BDM 배수 0.5 단위로 잘게 나눠, 읽힘이 좋은 쪽에서 나쁜 쪽으로
// 색을 한 단계씩 바꿔 보이기 위한 표시용 구간이다. 등급 경계는 위 BDM 기준선(×4 · ×5 · ×6 · ×8)과 같다.
//   g = ×4 까지(최적 — 가까울수록 작은 글자도 읽힌다) · y = ×5 까지(권장) · o = ×6 까지(최대 적정)
//   r = ×8 까지(큰 글씨만) · x = 그 밖.  level 은 등급 안에서 몇 번째 칸인지(1부터, 멀수록 커진다).
export const BDM_BAND_STEP = 0.5;
const BAND_GRADES = Object.freeze([['g', 0], ['y', 4], ['o', 5], ['r', 6], ['x', 8]]);   // [등급, 시작 배수]

/** 배수(화면 세로의 몇 배) → { grade, level }. x 등급은 칸을 나누지 않는다(level 1). */
export function bdmBandGrade(multiple) {
  const m = Math.max(0, Number(multiple) || 0);
  let i = BAND_GRADES.length - 1;
  while (i > 0 && m < BAND_GRADES[i][1] - 1e-9) i--;
  const [grade, from] = BAND_GRADES[i];
  return { grade, level: grade === 'x' ? 1 : Math.floor((m - from) / BDM_BAND_STEP + 1e-9) + 1 };
}

/**
 * 읽힘 띠의 칸들 — 화면(0)에서 방 끝(roomD)까지, 가까운 순서. 마지막 칸은 방 끝에서 자른다.
 * @returns {Array<{m0:number, m1:number, d0:number, d1:number, grade:string, level:number}>} m = 배수, d = 거리(mm)
 */
export function bdmBands({ screenH, roomD } = {}) {
  if (!pos(screenH) || !pos(roomD)) return [];
  const out = [], end = roomD / screenH;
  for (let k = 0; k * BDM_BAND_STEP < end - 1e-9; k++) {
    const m0 = k * BDM_BAND_STEP, m1 = Math.min(end, m0 + BDM_BAND_STEP);
    out.push({ m0, m1, d0: m0 * screenH, d1: m1 * screenH, ...bdmBandGrade(m0) });
  }
  return out;
}

/**
 * 세로축 눈금 — 방 안에 드는 정수 배수(×1 · ×2 …)와 그 거리(mm). minGap(mm)보다 촘촘하면 건너뛰어(stride) 적는다.
 * 방 끝에서 endGap(mm) 안쪽인 눈금은 '방 끝' 글자와 겹치므로 뺀다.
 * @returns {Array<{multiple:number, d:number}>}
 */
export function bdmTicks({ screenH, roomD, minGap = 0, endGap = 0 } = {}) {
  if (!pos(screenH) || !pos(roomD)) return [];
  const stride = Math.max(1, Math.ceil((minGap - 1e-9) / screenH)), out = [];
  for (let k = stride; k * screenH <= roomD - Math.max(endGap, 1); k += stride) out.push({ multiple: k, d: k * screenH });
  return out;
}

/**
 * 자리 하나의 BDM 값 — 화면 세로의 몇 배인지(multiple)와, 그 자리에서 읽히려면 글자가 화면 세로의 몇 %(EH) 이상이어야
 * 하는지(ehPercent). BDM 식을 거꾸로 푼 것이다(%EH = FV ÷ (IH × 200) × 100).
 */
export function seatBdm({ d, screenH } = {}) {
  if (!pos(d) || !pos(screenH)) return null;
  return { multiple: d / screenH, ehPercent: d / (screenH * 200) * 100 };
}

/**
 * 글꼴 크기(pt)를 화면 세로 대비 글자 높이(%EH)로 바꾸는 기준 (DEC-253).
 *   - 16:9 슬라이드(세로 540pt = 19.05cm, 파워포인트 와이드 기본)를 화면에 가득 띄운다고 본다.
 *     화면이 16:9 보다 가로로 길면 슬라이드는 세로를 채우고, 세로로 길면 가로를 채운다.
 *   - 글자 높이는 한글 한 글자의 높이로 본다: 글꼴 크기의 87%(본문 고딕체 실측, 오너 결정 '한글 글자 높이 기준').
 *   영문 대문자는 이보다 낮아(약 71%) 같은 pt 라도 덜 읽힌다 — 그 차이는 이 환산에 넣지 않는다.
 */
export const PT_RULE = Object.freeze({ slidePt: 540, aspect: 16 / 9, glyph: 0.87 });
/** 화면에 보일 글꼴 크기 사다리(pt) — 제목부터 각주까지 흔히 쓰는 크기 */
export const PT_SAMPLES = Object.freeze([44, 32, 24, 18, 14, 10]);

/** 글꼴 크기 pt → 화면 세로 대비 글자 높이(%EH). 화면 크기가 없으면 null. */
//   aspect: 장표의 가로 ÷ 세로(기본 16:9). 32:9 와이드 장표(DEC-297)는 장표 세로가 화면 세로보다 작아질 수 있어 따로 넘긴다.
export function ptToEh(pt, screenW, screenH, aspect = PT_RULE.aspect) {
  if (!(pt > 0) || !(screenW > 0) || !(screenH > 0) || !(aspect > 0)) return null;
  const slideH = Math.min(screenH, screenW / aspect);
  return pt / PT_RULE.slidePt * PT_RULE.glyph * slideH / screenH * 100;
}

/**
 * 장표 글자 하나의 가독성 판정 (DEC-293) — 앉은 자리에서 그 pt 글자가 읽히는가.
 *   한계 거리(far) = BDM 식(화면 세로 × 200 × %EH). 자리 거리 d 가
 *   far × LEGIBLE_MARGIN 이하 → 'ok'(읽힘) · far 이하 → 'edge'(한계, 여유 10% 미만) · far 초과 → 'no'(안 읽힘).
 */
export const LEGIBLE_MARGIN = 0.9;
export function textLegibility({ d, pt, screenW, screenH, aspect } = {}) {
  const eh = ptToEh(pt, screenW, screenH, aspect);
  if (eh == null || !(d > 0)) return null;
  const far = bdmDistance(screenH, eh);
  return { pt, eh, far, grade: d <= far * LEGIBLE_MARGIN ? 'ok' : d <= far ? 'edge' : 'no' };
}
