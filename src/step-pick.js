// step-pick.js — 단계 표시줄(01~08)이 '지금 보고 있는 칸'으로 켤 칸 고르기(DEC-161 · DEC-230). DOM 없음.
// 계산 규칙이 아니라 화면 표시다. 칸의 화면 위치만 받아 번호를 돌려준다.
//
// 기본 규칙(DEC-161): 표시줄 바로 아래에 머리가 가장 가까운 칸. 같으면 번호가 작은 칸(먼저 온 칸).
// 미리보기 고정(DEC-230)에서는 왼쪽 칸(01 · 02)이 따로 스크롤된다. 그래서
//   · 왼쪽 칸을 움직였으면(group 'left') 01 · 02 중에서, 왼쪽 칸 윗변을 기준으로 고르고
//   · 페이지를 움직였고 왼쪽 칸이 표시줄 아래에 붙어 있으면(stuck) 03~08 중에서 고른다.
//   · 페이지 맨 위처럼 아직 붙지 않았으면 기본 규칙 그대로다(맨 위에서는 01).
/**
 * @param {{step:string, top:number, bottom:number, left?:boolean}[]} cards  칸의 화면 위치(뷰포트 기준 px)
 * @param {object} o { navBottom, viewH, split, stuck, group:'left'|'right', paneTop }
 * @returns {string|null} 켤 칸 번호
 */
export function pickStep(cards, { navBottom = 0, viewH = Infinity, split = false, stuck = false, group = 'right', paneTop = navBottom } = {}) {
  let list = cards, ref = navBottom;
  if (split && group === 'left') { list = cards.filter(c => c.left); ref = paneTop; }
  else if (split && stuck) list = cards.filter(c => !c.left);
  let best = null, bestD = Infinity;
  for (const c of list) {
    if (c.bottom < ref + 60 || c.top > viewH) continue;   // 화면에 거의 안 보이는 칸은 빼고
    const d = Math.abs(c.top - ref);
    if (d < bestD - 1) { best = c; bestD = d; }
  }
  return best ? best.step : null;
}
