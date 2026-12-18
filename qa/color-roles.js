// color-roles.js — 화면 색을 디자인 요건의 역할(바탕 · 보조 · 포인트 · 상태)로 나눈다. (DEC-206)
// ─────────────────────────────────────────────────────────────────────────────
// QA 전용 순수 함수다(`src/` 는 이 파일을 모른다). 기준은 docs/DESIGN.md 의 70 : 25 : 5 —
//   바탕 70%(밝은 무채색) · 보조 25%(짙은 남색 · 글자 · 회색) · 포인트 5%(파랑) · 상태색은 따로 2% 이내.
//   밝은 화면(라이트 모드) 기준이다. 브라우저 안에서도 그대로 실행할 수 있게 다른 것을 불러오지 않는다.
// ─────────────────────────────────────────────────────────────────────────────

/** 역할별 목표(%) — [아래, 위]. 값을 바꾸려면 docs/DESIGN.md 와 검사를 함께 고친다. */
export const ROLE_TARGETS = Object.freeze({
  base: Object.freeze([65, 75]),
  secondary: Object.freeze([20, 30]),
  accent: Object.freeze([3, 6]),
  status: Object.freeze([0, 2]),
});

/** RGB(0~255) 한 점 → 'base' | 'secondary' | 'accent' | 'status'. */
export function colorRole(r, g, b) {
  const R = r / 255, G = g / 255, B = b / 255;
  const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn;
  const v = mx, s = mx ? d / mx : 0;
  let h = 0;
  if (d) {
    h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  if (v < 0.5) return 'secondary';                       // 짙은 면 · 글자(남색 · 먹색 · 검정)
  if (s < 0.12) return v >= 0.86 ? 'base' : 'secondary';  // 무채색: 밝으면 바탕, 아니면 회색
  if (v >= 0.8 && s < 0.4) return 'base';                // 옅은 색 면(입력 칸 · 판정 칸의 옅은 배경)
  if (s < 0.25) return 'secondary';                      // 글자 가장자리처럼 흐린 중간 색
  if (h >= 195 && h <= 250 && s >= 0.4) return 'accent'; // 포인트 파랑
  return 'status';                                       // 초록 · 주황 · 빨강 등
}

/** RGBA 바이트 배열 → 역할별 비율(%, 소수 한 자리). */
export function tallyRoles(data) {
  const c = { base: 0, secondary: 0, accent: 0, status: 0 };
  const n = Math.floor(data.length / 4);
  for (let i = 0; i < n * 4; i += 4) c[colorRole(data[i], data[i + 1], data[i + 2])]++;
  const out = {};
  for (const k of Object.keys(c)) out[k] = n ? Math.round(1000 * c[k] / n) / 10 : 0;
  return out;
}

/** 비율이 목표 범위 안인지 — { base:true, … , ok:boolean }. */
export function judgeRoles(p) {
  const r = {};
  for (const k of Object.keys(ROLE_TARGETS)) r[k] = p[k] >= ROLE_TARGETS[k][0] && p[k] <= ROLE_TARGETS[k][1];
  r.ok = Object.values(r).every(Boolean);
  return r;
}
