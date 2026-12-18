// signal-flow.js — '신호 흐름 한눈에' 구역(DEC-226, 디자인 개선 대기 목록 5번). DOM 없음.
// **계산하지 않는다.** engine.js 의 computeConfig 결과(r)와 05 프로세서 추천 결과를 네 칸으로 옮겨 적기만 한다.
// 장비 이름을 지어내지 않는다 — 미디어 서버 데이터가 없으므로 첫 칸은 '영상 소스'이고,
// 조건에 맞는 프로세서가 없거나 S-Box 데이터가 없으면 그 사실을 그대로 적는다.

const n = v => Number(v).toLocaleString('en-US');

/**
 * 네 칸(소스 → 처리 → 구동 → LED)과 그 사이 화살표 세 개에 적을 글자.
 * @param {object} p
 * @param {object} p.r           computeConfig 결과
 * @param {string} p.modelName   LED 모델 이름
 * @param {boolean} [p.integrated] 통합 컨트롤러 모델(별도 S-Box 없음)
 * @param {object} [p.req]       processorRequirements 결과(05 의 입력 · 필요 4K 출력)
 * @param {string|null} [p.top]  05 추천 목록 맨 위 장비 이름. 없으면 null
 * @returns {null | {nodes:{key:string, step:string, title:string, sub:string, tone:string}[], links:string[]}}
 */
export function signalFlowModel({ r, modelName, integrated = false, req, top = null } = {}) {
  if (!r || !r.fits || !(r.resW > 0) || !(r.resH > 0)) return null;
  const in4k = req?.independent4kInputs ?? 0, in2k = req?.independent2kInputs ?? 0;
  const out4k = req?.required4kOutputs ?? null;

  let sbox;
  if (integrated) sbox = { title: '통합 컨트롤러', sub: '별도 S-Box 없음', tone: '' };
  else if (r.sbox == null) sbox = { title: 'S-Box —', sub: '입력 용량 데이터 없음', tone: 'warn' };
  else sbox = {
    title: `S-Box ×${n(r.sbox)}`,
    sub: [r.controller, r.sbox > 0 ? `예비 ${n(r.sboxSpares ?? 0)}대` : null, r.redundancy ? '이중화' : null].filter(Boolean).join(' · '),
    tone: 'key',
  };

  const cab = `캐비닛 ${n(r.total ?? r.cols * r.rows)}장`;
  const gbic = r.gbic != null ? `광지빅 ${n(r.gbic)} SET${r.gbicFB ? ' (광 이중화)' : ''} · ` : '';

  return {
    nodes: [
      { key: 'src', step: '① 소스', title: '영상 소스', sub: `4K 입력 ${n(in4k)}개 · 2K 입력 ${n(in2k)}개`, tone: '' },
      { key: 'proc', step: '② 처리', title: top || '프로세서', sub: top ? '05 추천 장비' : '조건에 맞는 장비 없음', tone: top ? '' : 'warn' },
      { key: 'sbox', step: '③ 구동', ...sbox },
      { key: 'led', step: '④ LED', title: `${modelName} ${r.cols}×${r.rows}`, sub: `${n(r.resW)} × ${n(r.resH)} px`, tone: '' },
    ],
    links: ['영상 입력', out4k != null ? `4K 출력 ${n(out4k)}개` : '4K 출력 —', gbic + cab],
  };
}

/** 위 결과를 화면 조각으로. esc 는 글자 이스케이프 함수(app.js 의 것을 넘긴다). */
export function signalFlowHtml(model, esc = s => String(s)) {
  if (!model) return '';
  const node = x => `<div class="sfNode${x.tone ? ` ${x.tone}` : ''}" data-sf="${x.key}">`
    + `<span class="sfStep">${esc(x.step)}</span><b class="sfTitle">${esc(x.title)}</b><span class="sfSub">${esc(x.sub)}</span></div>`;
  const link = t => `<div class="sfLink" aria-hidden="true"><span class="sfLinkLab">${esc(t)}</span><i class="sfLine"></i></div>`;
  return model.nodes.map((x, i) => node(x) + (i < model.links.length ? link(model.links[i]) : '')).join('');
}
