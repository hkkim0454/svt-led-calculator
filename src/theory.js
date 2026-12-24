// theory.js — '기술 근거' 탭(theory.html). (DEC-224)
// ─────────────────────────────────────────────────────────────────────────────
// 이 페이지는 계산을 하지 않는다. 표준 · 사내 기준(1~7절, 10절)은 theory.html 에 글로 적혀 있고,
//   8 · 9절의 '이 도구가 실제로 쓰는 값'만 여기서 **계산 모듈의 상수를 그대로 읽어** 채운다.
//   그래서 계산 규칙이 바뀌면 설명 화면도 함께 바뀐다(값을 두 곳에 적지 않는다 — CLAUDE.md 규칙 1).
// theoryValues() 는 DOM 없이 Node 에서도 돈다. tests/theory-page.test.js 가 이 값을 상수와 대조한다.
// ─────────────────────────────────────────────────────────────────────────────
import {
  WATT_TO_BTU, DEFAULTS, SPARE_RATES, FRAME_CLEARANCE, POWER_DERATE, POWER_CHAIN_AMPS,
  GBIC_REGION_W, GBIC_REGION_H, IG_FHD_W, IG_FHD_H, computeConfig, powerConfig,
} from './engine.js?v=619';
import { MODELS } from './models.js?v=619';
import { RECOMMEND_PARAMS, RECOMMEND_SIDE_MARGIN, RECOMMEND_TOP_CLEAR, READABILITY_LIMIT } from './led-recommend.js?v=619';
import { AUDITORIUM_LED_MIN } from './room-presets.js?v=619';
import { LED_REQUEST_DEFAULT } from './led-request.js?v=619';
import { NEAR_VIEW_K, PREMIUM_NEAR_VIEW_K, FIT_FLOOR, FIT_LOSS_WARN } from './model-recommend.js?v=619';
import { VIEW_RULES as DC_RULES, BDM_GUIDES, diagonalInches, widthBasisMm } from './display-calc.js?v=619';
import { VIEW_RULES as SEAT_RULES, SEATED_EYE_MM } from './viewangle.js?v=619';
import { FIGURES, basisFrom, basisSources, ARCMIN_K, BDM_K, EXTRON_VW, MIN_H_EXAMPLE, FOV_STD, arcMinOf, ratioAt } from './theory-figures.js?v=619';

/** 시리즈 코드 → 화면에 쓰는 제품군 이름. */
export const SERIES_LABELS = Object.freeze({ IF: 'IFR', IFM: 'IFR-M', IE: 'IEA', MM: 'MMF', MP: 'MPF' });
/** 권장 크기 용도 코드 → 이름. */
const ROOM_LABELS = Object.freeze({ meeting: '회의실', control: '상황실', classroom: '교육장', ideation: '아이디에이션' });

/** 삼성 공식 configurator 실측(2026-07-23, MP012F · 벽 6.0 × 3.4 m · Fit to wall 7 × 6). CLAUDE.md '검증된 기준 데이터'. */
export const SAMSUNG_REFERENCE = Object.freeze({
  model: 'MP012F', wallW: 6000, wallH: 3400, cols: 7, rows: 6,
  total: 42, resW: 4480, resH: 2160, maxW: 6132, typW: 3234, btu: 20916, sbox: 2,
});

const n0 = v => Math.round(v).toLocaleString('en-US');
const pct = v => `${Math.round(v * 1000) / 10}%`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * 8 · 9절에 채울 값. 글자 값(text)과 표 본문(rows: 칸 배열의 배열)을 돌려준다.
 * @returns {{text: Record<string,string>, rows: Record<string,string[][]>, check: object}}
 */
export function theoryValues() {
  const mp = MODELS.find(m => m.id === SAMSUNG_REFERENCE.model);
  const ref = SAMSUNG_REFERENCE;
  const cfg = computeConfig(mp, ref.wallW, ref.wallH, { mode: 'manual', cols: ref.cols, rows: ref.rows });
  const pw = powerConfig(mp, cfg.total);
  const rp = RECOMMEND_PARAMS;

  const text = {
    btu: String(WATT_TO_BTU),
    powerFactor: String(DEFAULTS.powerFactor),
    derate: pct(POWER_DERATE),
    derateNum: String(POWER_DERATE),
    chainAmps: String(POWER_CHAIN_AMPS),
    sboxCap: `${n0(mp.maxInputW)} × ${n0(mp.maxInputH)}`,
    sboxCapW: n0(mp.maxInputW),
    sboxCapH: n0(mp.maxInputH),
    gbicRegion: `${n0(GBIC_REGION_W)} × ${n0(GBIC_REGION_H)}`,
    gbicW: n0(GBIC_REGION_W),
    gbicH: n0(GBIC_REGION_H),
    igFhd: `${n0(IG_FHD_W)} × ${n0(IG_FHD_H)}`,
    recSide: n0(RECOMMEND_SIDE_MARGIN),
    recTop: n0(RECOMMEND_TOP_CLEAR),
    recFloor: `${n0(LED_REQUEST_DEFAULT.w)} × ${n0(LED_REQUEST_DEFAULT.h)}`,
    hallFloor: `${n0(AUDITORIUM_LED_MIN.w)} × ${n0(AUDITORIUM_LED_MIN.h)}`,
    readability: String(READABILITY_LIMIT),
    nearK: NEAR_VIEW_K === DC_RULES.ledNearK ? DC_RULES.ledNearLabel : String(NEAR_VIEW_K),
    premiumK: PREMIUM_NEAR_VIEW_K.toFixed(2),
    fitFloor: pct(FIT_FLOOR),
    fitLoss: pct(FIT_LOSS_WARN),
    dcFar: String(DC_RULES.farFactor),
    dcArcMin: n0(DC_RULES.nearArcMin),
    dcLedNear: DC_RULES.ledNearLabel,
    dcNearH: DC_RULES.nearHLabel,
    dcNearEase: DC_RULES.nearEaseLabel,
    dcLookUp: String(DC_RULES.maxLookUp),
    dcSide: String(DC_RULES.maxSideAngle),
    dcComfort: String(DC_RULES.comfortAngle),
    dcView: String(DC_RULES.viewAngle),
    dcWall: n0(DC_RULES.wallMargin),
    seatOffWarn: String(SEAT_RULES.offAxisWarnDeg),
    seatOffBad: String(SEAT_RULES.offAxisBadDeg),
    seatSubWarn: String(SEAT_RULES.subtendWarnDeg),
    seatSubBad: String(SEAT_RULES.subtendBadDeg),
    seatEye: n0(SEATED_EYE_MM),
    mpCabW: String(mp.cabW),
    mpCabH: String(mp.cabH),
    mpPitch: String(mp.pitch),
    mpMaxW: n0(mp.maxPower),
    // 04 · 06: Extron 비디오월 가이드와 비교(DEC-268) — 비교 근거일 뿐 판정 규칙은 바꾸지 않는다
    exNearGap: String(Math.round((1 - DC_RULES.ledNearK * 1000 / ARCMIN_K) * 100)),
    exBdmArc: (Math.round(arcMinOf(1, BDM_K) * 10) / 10).toFixed(1),
    exTextMin: String(EXTRON_VW.textMin),
    exTextMax: String(EXTRON_VW.textMax),
    // 04 · 05: Extron 16~17쪽 화면 크기 기준 거리 · 시야 각도(DEC-296) — 비교 근거일 뿐 판정 규칙은 바꾸지 않는다
    hPerInch: (9 / Math.hypot(16, 9) * 0.0254).toFixed(7),
    adm4k: (ARCMIN_K / 2160).toFixed(2),
    admFhd: (ARCMIN_K / 1080).toFixed(2),
    arcLed: (ARCMIN_K / 1000).toFixed(2),
    exMinH: String(EXTRON_VW.minH),
    exPrefMinH: String(EXTRON_VW.prefMinH),
    exMaxH: String(EXTRON_VW.maxH),
    exWidthH: widthLimitH169().toFixed(2),   // 16:9 화면 가로 60° 거리 ÷ 화면 세로 = 1.54 의 근거값
    exMinHPix: (MIN_H_EXAMPLE.pitch * DC_RULES.ledNearK).toFixed(2),
    exMinH2: (MIN_H_EXAMPLE.h * EXTRON_VW.minH / 1000).toFixed(2),
  };

  const rows = {
    // 8-1 · 8-3: 제품군별 구조틀 여백 · 예비율
    thSeries: Object.keys(SERIES_LABELS).map(s => [
      SERIES_LABELS[s], `${FRAME_CLEARANCE[s]} mm`, pct(SPARE_RATES[s]),
    ]),
    // 8-8: 전원 회로 — MP012F(캐비닛 최대 146 W) 42장 기준 예시
    thPower: pw.rows.map(r => [
      r.label + (r.primary ? ' (국내 기본)' : ''),
      r.cabinetsPerCircuit == null ? '—' : `${r.cabinetsPerCircuit}장`,
      r.circuits == null ? '—' : `${r.circuits}회로`,
      r.cabinetsPerDaisyChain == null ? '—' : `${r.cabinetsPerDaisyChain}장`,
    ]),
    // 8-10: 권장 크기 V1 계수
    thRecParams: Object.keys(rp).map(k => [
      ROOM_LABELS[k] || k, `벽 폭 × ${rp[k].ratio.toFixed(2)}`, `화면 세로 × ${rp[k].bdm}`,
    ]),
    // 8-10: 디스플레이 계산기 상단 보기의 BDM 기준선(DEC-216) — 판정 기준이 아닌 보조 표시
    thBdmGuides: BDM_GUIDES.map(g => [
      g.name + (g.key ? ' · 판정 기준과 같은 선' : ''), `${g.eh}%`, `화면 세로 × ${2 * g.eh}`,
    ]),
    // 04: 가장 가까운 자리 — Extron(1분각)과 이 도구(DEC-227 · DEC-281 삼성 Insights)
    thExtronNear: [
      ['근거', '픽셀 간격이 1분각보다 작게 보이면 픽셀이 보이지 않습니다', '같은 1분각 원리'],
      ['LCD · 사이니지', `거리 = 픽셀 간격 × ${n0(ARCMIN_K)}`, `같습니다 (× ${n0(DC_RULES.nearArcMin)})`],
      ['LED', `거리(m) = 피치(mm) × ${(ARCMIN_K / 1000).toFixed(2)}`, `거리(m) = 피치(mm) × ${DC_RULES.ledNearLabel} (삼성 Insights '피치 1 mm 당 ${DC_RULES.ledNearLabel} m')`],
      ['3 m 에서 허용되는 피치', `${(3000 / ARCMIN_K).toFixed(2)} mm 이하`, `${(3 / DC_RULES.ledNearK).toFixed(2)} mm 이하`],
    ],
    // 01: 거리 기준 한 장 표(DEC-298) — 예시 화면 하나로 가까운 자리 → 먼 자리 순서. 숫자는 모두 계산 모듈 상수에서 온다
    thDistSheet: (() => {
      const X = MIN_H_EXAMPLE, E = EXTRON_VW, m = mm => `${(mm / 1000).toFixed(2)} m`;
      const rec = BDM_GUIDES.find(g => g.eh === 2.5), far = DC_RULES.farFactor;
      const wb = widthBasisMm(X.w, X.h), fov = deg => wb / 2 / Math.tan(deg / 2 * Math.PI / 180);
      return [
        ['가장 가까운 자리 (최소)', `화면 세로 × ${DC_RULES.nearHLabel}`, m(X.h * DC_RULES.nearH), '이보다 가까우면 눈과 고개를 돌려도 보기 힘듭니다'],
        ['한눈에 보는 거리 (권장)', `화면 세로 × ${DC_RULES.nearEaseLabel}`, m(X.h * DC_RULES.nearEaseH), '화면 전체가 시야에 한 번에 들어오는 거리입니다(16:9 화면 가로 60°)'],
        ['픽셀이 보이지 않는 거리 (화질)', `LED 피치(mm) × ${DC_RULES.ledNearLabel} · LCD 는 1분각`, m(X.pitch * DC_RULES.ledNearK * 1000), 'LED 소자가 하나하나 보이지 않는 거리입니다. 최소 기준과 별도로 확인합니다'],
        ['Extron 관제실 기준 (참고)', `화면 세로 × ${E.minH} (권장 × ${E.prefMinH})`, `${m(X.h * E.minH)} (권장 ${m(X.h * E.prefMinH)})`, '눈과 고개를 거의 돌리지 않는 엄격한 기준입니다'],
        ['편한 자리', `화면이 시야에서 ${FOV_STD.smpte} ~ ${FOV_STD.thx}°`, `${m(fov(FOV_STD.thx))} ~ ${m(fov(FOV_STD.smpte))}`, '화면이 시야에 알맞게 들어오는 거리입니다'],
        ['권장 먼 자리', `화면 세로 × ${2 * rec.eh}`, m(X.h * 2 * rec.eh), '일반 회의 자료의 글자가 읽히는 거리입니다(BDM 2.5%)'],
        ['최대 먼 자리', `화면 세로 × ${far}`, m(X.h * far), '큰 글씨만 읽히는 한계이며, 디스플레이 계산기가 판정에 씁니다'],
      ];
    })(),
    // 01: 출처별 비교(DEC-298) — 사내 자료(「디스플레이 산출」 · GPT 정리) · Extron · 표준과 제조사 · 이 도구를 같은 질문에 나란히
    thSourceCmp: (() => {
      const f2 = v => v.toFixed(2), a169 = 16 / 9, fovH = deg => a169 / 2 / Math.tan(deg / 2 * Math.PI / 180);
      const rec = BDM_GUIDES.find(g => g.eh === 2.5), far = DC_RULES.farFactor, pv = BDM_GUIDES.find(g => g.eh === 4), small = BDM_GUIDES.find(g => g.eh === 2);
      const adm = res => f2(ARCMIN_K / res), E = EXTRON_VW;
      return [
        ['픽셀이 보이지 않는 거리 · 4K', '1.5H', `1분각: 화면 세로 × ${adm(2160)}`, `1분각 × ${adm(2160)}`, `LCD 1분각 × ${adm(2160)}`, '같음 (사내 값은 반올림)'],
        ['픽셀이 보이지 않는 거리 · FHD', '3H', `1분각: 화면 세로 × ${adm(1080)}`, `1분각 × ${adm(1080)}`, `LCD 1분각 × ${adm(1080)}`, '같음 (사내 값은 반올림)'],
        ['픽셀이 보이지 않는 거리 · LED', '피치별로 따로 검토', `1분각: 피치(mm) × ${f2(ARCMIN_K / 1000)} m`, `삼성 Insights: 피치(mm) × ${DC_RULES.ledNearLabel} m`, `피치 × ${DC_RULES.ledNearLabel} (삼성)`, '다름 · 도구는 삼성 기준'],
        ['가장 가까운 자리 · 화면 크기', '1.5H (가정용 최소)', `${E.minH}H 절대 최소 · ${E.prefMinH}H 권장`, '(고정 배수 없음)', `판정 화면 세로 × ${DC_RULES.nearHLabel} (최소) · 한눈에 보는 거리 × ${DC_RULES.nearEaseLabel} (권장)`, '도구 최소 1.0H · 권장 1.54H · Extron 은 더 엄격'],
        ['편한 자리 · 가까운 쪽', '2.5H (가로 약 39°)', '(없음)', `THX ${FOV_STD.thx}° = 화면 세로 × ${f2(fovH(FOV_STD.thx))}`, `편한 자리 표시 × ${f2(fovH(FOV_STD.thx))}`, '같음'],
        ['편한 자리 · 먼 쪽', '3.3H (가로 약 30°)', '(없음)', `SMPTE ${FOV_STD.smpte}° = 화면 세로 × ${f2(fovH(FOV_STD.smpte))}`, `편한 자리 표시 × ${f2(fovH(FOV_STD.smpte))}`, '같음'],
        ['정밀 분석 최대', '4H (ADM 으로 표기)', `글자 ${E.textMin} ~ ${E.textMax}분각 이상`, `DISCAS BDM ${small.eh}% = × ${2 * small.eh} · ADM 은 해상도 식`, '판정 없음 (BDM 만 사용)', '값은 같고 이름이 다름'],
        ['일반 정보 최대', '6H', '(가장 먼 시청자 기준)', `DISCAS BDM 3% = × 6 · 권장 ${rec.eh}% = × ${2 * rec.eh}`, `판정 × ${far} · 권장 × ${2 * rec.eh}`, '같음'],
        ['단순 영상 최대', '8H', `최대 ${E.maxH}H`, `DISCAS ${pv.eh}% = × ${2 * pv.eh}`, '권장하지 않음 (큰 글씨 전용)', '같음 · 도구는 권장 밖'],
        ['올려다보는 각도', '(없음)', `눈 회전 위쪽 ${E.eyeUp}°`, 'THX 15°', `맨 앞자리 ${DC_RULES.maxLookUp}° 이하`, '다름 · 도구 30° 유지(오너 결정)'],
      ];
    })(),
    // 04: 화면 크기 기준 최소 거리 — 도구 표준 1.54H(DEC-299) · 픽셀 판정 · Extron 2H · 2.5H 예시(DEC-296)
    thExtronMinH: (() => {
      const X = MIN_H_EXAMPLE, E = EXTRON_VW, m = mm => `${(mm / 1000).toFixed(2)} m`, h = mm => `화면 세로 × ${(mm / X.h).toFixed(2)}`;
      const pix = X.pitch * DC_RULES.ledNearK * 1000;
      const std = X.h * DC_RULES.nearH, ease = X.h * DC_RULES.nearEaseH;
      return [
        ['가장 가까운 자리 (도구 최소)', `화면 세로 × ${DC_RULES.nearHLabel}`, `${m(std)} (${h(std)})`, '판정에 씁니다'],
        ['한눈에 보는 거리 (도구 권장)', `화면 세로 × ${DC_RULES.nearEaseLabel}`, `${m(ease)} (${h(ease)})`, '설명에 적습니다. 이보다 가까우면 눈과 고개를 돌려 봅니다'],
        ['픽셀이 보이지 않는 거리 (도구 화질 판정)', `피치 ${X.pitch} mm × ${DC_RULES.ledNearLabel}`, `${m(pix)} (${h(pix)})`, '따로 판정합니다'],
        ['Extron 절대 최소', `화면 세로 × ${E.minH}`, `${m(X.h * E.minH)} (${h(X.h * E.minH)})`, '비교 근거'],
        ['Extron 권장 최소', `화면 세로 × ${E.prefMinH}`, `${m(X.h * E.prefMinH)} (${h(X.h * E.prefMinH)})`, '비교 근거'],
      ];
    })(),
    // 05: 시야 각도 — Extron 그림 2-3 과 이 도구
    thExtronFov: [
      ['화면 가로가 시야에서 차지하는 각도', `기호를 알아보는 범위: 정면에서 좌우 5 ~ ${EXTRON_VW.symbolHalf}°`, `한눈에 보는 거리 화면 세로 × ${DC_RULES.nearEaseLabel} = 16:9 화면 가로 ${NEAR_FOV}° (좌우 ${NEAR_FOV / 2}°)`, '같습니다'],
      ['올려다보는 각도', `눈만 돌려 편하게 볼 수 있는 위쪽 한계 ${EXTRON_VW.eyeUp}° (시야 한계 ${EXTRON_VW.fieldUp}°)`, `맨 앞자리 ${DC_RULES.maxLookUp}° 이하 (THX 15° 는 참고)`, `도구가 ${DC_RULES.maxLookUp - EXTRON_VW.eyeUp}° 너그럽습니다`],
      ['넓은 방 · 옆자리가 많을 때', '비디오월을 휘게(곡면) 배치하면 옆자리의 시야각과 밝기가 좋아집니다', '평면 화면만 계산합니다', '참고'],
    ],
    // 06: 글자 가독성 — Extron 기준과 BDM
    thExtronText: (() => {
      const E = EXTRON_VW, r = am => n0(ratioAt(am)), a = am => `${(Math.round(am * 10) / 10).toFixed(1)}분`;
      return [
        ['Extron: 장시간 보기에 부족', `${E.textTooSmall}분`, `글자 높이 × ${r(E.textTooSmall)}`],
        ['Extron 권장 범위 (가장 먼 시청자)', `${E.textMin} ~ ${E.textMax}분`, `글자 높이 × ${r(E.textMin)} ~ ${r(E.textMax)}`],
        ['Extron 어림 규칙: 최대 시청 거리 15 ft(4.57 m)마다 글자 1 in(25.4 mm)', a(arcMinOf(E.ruleTextMm, E.ruleDistMm)), `글자 높이 × ${n0(E.ruleDistMm / E.ruleTextMm)}`],
        ['BDM (이 도구의 먼 자리 기준)', a(arcMinOf(1, BDM_K)), `글자 높이 × ${BDM_K}`],
      ];
    })(),
    // 8-14: 삼성 실측과 이 도구의 계산 대조
    thVerify: [
      ['캐비닛 수', `${ref.total}장`, `${cfg.total}장`],
      ['전체 해상도', `${n0(ref.resW)} × ${n0(ref.resH)}`, `${n0(cfg.resW)} × ${n0(cfg.resH)}`],
      ['최대 소비전력', `${n0(ref.maxW)} W`, `${n0(cfg.maxW)} W`],
      ['평균 소비전력', `${n0(ref.typW)} W`, `${n0(cfg.typW)} W`],
      ['최대 발열', `${n0(ref.btu)} BTU/h`, `${n0(cfg.heatMaxBTU)} BTU/h`],
      ['S-Box', `${ref.sbox}대`, `${cfg.sbox}대`],
    ],
  };

  return { text, rows, check: { cfg, pw } };
}

/** 1.54 의 근거 — 16:9 화면의 가로가 시야에서 NEAR_FOV(60°)를 차지하는 거리 ÷ 화면 세로 (DEC-296 · DEC-299) */
const NEAR_FOV = 60;
function widthLimitH169() { return (16 / 9) / 2 / Math.tan(NEAR_FOV / 2 * Math.PI / 180); }

/** 표 본문 HTML. 첫 칸은 이름 칸(td.name)이다. */
export function rowsHtml(rows) {
  return rows.map(r => `<tr>${r.map((c, i) => i === 0 ? `<td class="name">${esc(c)}</td>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
}

// ── 브라우저에서만: 값 채우기 · 단계 바로가기 ─────────────────────────────────────────────
if (typeof document !== 'undefined') {
  const { text, rows } = theoryValues();
  for (const el of document.querySelectorAll('[data-k]')) {
    const v = text[el.dataset.k];
    if (v != null) el.textContent = v;
  }
  for (const [id, r] of Object.entries(rows)) {
    const tb = document.getElementById(id);
    if (tb) tb.innerHTML = rowsHtml(r);
  }
  // 보기 방식(DEC-298) — 처음은 요약 보기. 고른 상태는 저장하지 않는다. '요약본 인쇄'는 요약 보기로 바꾼 뒤 인쇄한다.
  const thMain = document.querySelector('.thMain');
  const setView = v => {
    thMain.dataset.view = v;
    for (const b of document.querySelectorAll('#thView [data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === v));
  };
  for (const b of document.querySelectorAll('#thView [data-view]')) b.addEventListener('click', () => setView(b.dataset.view));
  document.getElementById('thPrint')?.addEventListener('click', () => { setView('sum'); window.print(); });
  // 그림 — 숫자는 theory-figures.js 가 계산 모듈 상수로 그린다(DEC-238).
  //   그림 기준(DEC-241): 디스플레이 계산기와 LED 설계 탭이 이 브라우저에 적어 둔 요약을 **읽기만** 해서 그린다.
  //   저장값이 없거나 '표준 예시'를 고르면 예시(MP012F 4 × 4)로 그린다. 표는 예시 조견표 그대로다.
  //   출처 버튼 세 개(DEC-244): LED 설계(처음 값) · 디스플레이 계산기 · 표준 예시. 좌석은 LED 설계 출처면 3D 공간 배치(DEC-256), 그 밖은 디스플레이 계산기 값이다.
  const BASIS_KEY = 'svtled_theory_basis_v1';
  const readJson = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const saved = { display: readJson('svtled_display_summary_v1'), ledScreen: readJson('svtled_last_screen_v1') };
  const avail = basisSources(saved);
  const NAMES = { led: 'LED 설계', display: '디스플레이 계산기', example: '표준 예시' };
  let pick = (() => { try { return localStorage.getItem(BASIS_KEY); } catch { return null; } })();
  if (!NAMES[pick]) pick = 'led';                                     // 옛 값('mine')이나 처음은 LED 설계
  const fmtMm = v => Math.round(v).toLocaleString('en-US');
  const drawFigures = () => {
    const src = avail[pick] ? pick : (['led', 'display'].find(k => avail[k]) || 'example');   // 고른 출처에 값이 없으면 있는 쪽으로
    const b = basisFrom({ ...saved, source: src });
    for (const fig of document.querySelectorAll('[data-fig]')) {
      const draw = FIGURES[fig.dataset.fig], body = fig.querySelector('.thFigBody');
      if (draw && body) body.innerHTML = draw(b, fig.dataset);   // 둘째 값: 그림의 선택(03 화면 콘텐츠 등, DEC-293)
    }
    const bar = document.getElementById('thBasis');
    if (!bar) return;
    for (const btn of bar.querySelectorAll('[data-basis]')) {
      const k = btn.dataset.basis, on = k === src;
      btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on));
      btn.disabled = !avail[k];
      btn.title = avail[k] ? '' : `${NAMES[k]} 탭을 이 브라우저에서 한 번 열면 고를 수 있습니다`;
    }
    const sc = b.screen, parts = [];
    const size = `${fmtMm(sc.w)} × ${fmtMm(sc.h)} mm`;
    const title = sc.title && !sc.title.includes(' mm') ? `${sc.title} · ${size}` : (sc.title || size);   // 이름에 크기가 있으면 다시 붙이지 않는다
    const inch = diagonalInches(sc.w, sc.h);                           // 대각 인치(DEC-287) — 환산은 display-calc.js 의 것을 쓴다
    const inchTxt = inch && !title.includes('인치') ? ` (대각 ${Math.round(inch)}인치)` : '';   // 이름에 인치가 있으면 다시 붙이지 않는다
    parts.push(`화면: ${NAMES[src]} · ${title}${inchTxt}`);
    if (src !== 'example') {
      const SEAT_SRC = { led: 'LED 설계 3D 배치', display: '디스플레이 계산기' };
      parts.push(b.seats ? `좌석: ${SEAT_SRC[b.seatsFrom] || '디스플레이 계산기'} · 맨 앞줄 ${(b.seats.near / 1000).toFixed(2)} m · 맨 뒷줄 ${(b.seats.far / 1000).toFixed(2)} m`
        : '좌석: LED 설계 3D 배치나 디스플레이 계산기에 좌석이 없어 표시하지 않습니다');
      parts.push(b.ledGrid ? `캐비닛 격자: ${b.led.name} ${b.led.cols} × ${b.led.rows}` : '캐비닛 격자: 이 화면은 캐비닛 구성이 없어 예시로 그립니다');
    } else if (!avail.led && !avail.display) {
      parts.push('LED 설계나 디스플레이 계산기를 이 브라우저에서 한 번 열면 그 값으로 그립니다');
    }
    document.getElementById('thBasisTxt').textContent = parts.join('  ·  ');
  };
  document.getElementById('thBasis')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-basis]');
    if (!btn || btn.disabled) return;
    pick = btn.dataset.basis;
    try { localStorage.setItem(BASIS_KEY, pick); } catch { /* 비공개 창 */ }
    drawFigures();
  });
  drawFigures();

  // 03 글자 예시의 화면 콘텐츠(DEC-293) — 글자 견본 · 보고서 · 키노트 · 대시보드. 디스플레이 계산기 04 와 같은 장표 정의를 쓴다.
  document.getElementById('thEhContent')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-content]'), fig = btn?.closest('figure');
    if (!btn || !fig) return;
    fig.dataset.content = btn.dataset.content;
    for (const b of fig.querySelectorAll('#thEhContent [data-content]')) { const on = b === btn; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    drawFigures();
  });

  // 03 글자 예시의 화면 색(DEC-290) — 검은 화면 · 흰 글씨 / 흰 화면 · 검은 글씨. figure 의 data-screen 만 바꾸고(그림은 다시 그리지 않음) 저장하지 않는다.
  document.getElementById('thEhScreen')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-screen]'), fig = btn?.closest('figure');
    if (!btn || !fig) return;
    fig.dataset.screen = btn.dataset.screen;
    for (const b of fig.querySelectorAll('#thEhScreen [data-screen]')) { const on = b === btn; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  });

  // 단계 바로가기 — LED 설계 · 디스플레이 계산기 탭과 같은 규칙: 누르면 그 카드로 가고, 화면 위쪽에 가장 가까운 카드를 켠다.
  const nav = document.getElementById('thStepNav');
  if (nav) {
    nav.addEventListener('click', e => {
      const b = e.target.closest('[data-stepgo]'); if (!b) return;
      document.querySelector(`.card[data-step="${b.dataset.stepgo}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    let raf = 0;
    const mark = () => {
      raf = 0;
      const top = nav.getBoundingClientRect().bottom;
      let best = null, bestD = Infinity;
      for (const c of document.querySelectorAll('.card[data-step]')) {
        const r = c.getBoundingClientRect();
        if (r.bottom < top + 60 || r.top > window.innerHeight) continue;
        const d = Math.abs(r.top - top);
        if (d < bestD - 1) { best = c; bestD = d; }
      }
      for (const b of nav.querySelectorAll('[data-stepgo]')) b.classList.toggle('on', b.dataset.stepgo === best?.dataset.step);
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(mark); };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    mark();
  }
}
