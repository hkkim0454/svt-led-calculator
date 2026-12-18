// num-step.js — 숫자 칸 옆 −/+ 버튼이 넣을 다음 값(DEC-229, 디자인 개선 대기 목록 7번). DOM 없음.
// 계산 규칙이 아니라 입력 편의다 — 값을 한 칸(step) 올리거나 내려 주고, 그 뒤는 직접 입력과 같은 길로 계산된다.
// 브라우저의 stepUp()/stepDown() 을 쓰지 않는 이유: 그쪽은 min 을 기준으로 한 눈금에 값을 맞춰서
// (min 0.5 · step 0.2 이면 8 → 8.1) 사람이 기대하는 8 → 8.2 가 되지 않는다.

const decimals = v => { const s = String(v), i = s.indexOf('.'); return i < 0 ? 0 : Math.min(6, s.length - i - 1); };

/**
 * @param {string|number} value 지금 칸의 값(빈 칸이면 min 에서 시작)
 * @param {number} dir  양수 = 올림, 음수 = 내림
 * @param {{step?:number|string, min?:number, max?:number}} [o]
 * @returns {number} 다음 값(min · max 안으로 자르고, 소수 자리는 step 과 지금 값 중 긴 쪽에 맞춘다)
 */
export function steppedValue(value, dir, { step = 1, min = -Infinity, max = Infinity } = {}) {
  const s = Number(step) > 0 ? Number(step) : 1;
  const cur = parseFloat(value);
  const clamp = v => Math.min(max, Math.max(min, v));
  if (!Number.isFinite(cur)) return clamp(Number.isFinite(min) ? min : 0);
  const next = clamp(cur + (dir < 0 ? -s : s));
  return Number(next.toFixed(Math.max(decimals(s), decimals(cur))));
}
