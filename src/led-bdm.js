// LED 설계 탭의 BDM 판정 한 줄(DEC-258) — 3D 공간 배치의 맨 뒷줄이 화면 세로의 몇 배인지와 추천 기준(× 5) · 최대 적정(× 6) 판정.
//   공식은 engine.js(bdmFarViewerM · bdmImageHeightForMm)만 쓴다. DOM 없음.
import { bdmFarViewerM, bdmImageHeightForMm } from './engine.js?v=616';

/** 추천 기준 2.5%EH(× 5) · 최대 적정 3%EH(× 6) */
export const LED_BDM_EH = Object.freeze({ rec: 2.5, max: 3 });

/**
 * @param farMm   맨 뒷줄 거리(mm, LED 벽 → 의자 중심)
 * @param screenHmm 실제 화면 세로(mm)
 * @returns {null | {ratio, farMm, grade:'rec'|'max'|'over', recFarMm, maxFarMm, needRecHmm, needMaxHmm}}
 */
export function ledBdmVerdict(farMm, screenHmm) {
  const far = Number(farMm), h = Number(screenHmm);
  if (!(far > 0) || !(h > 0)) return null;
  const recFarMm = bdmFarViewerM(h, LED_BDM_EH.rec) * 1000, maxFarMm = bdmFarViewerM(h, LED_BDM_EH.max) * 1000;
  const grade = far <= recFarMm + 0.5 ? 'rec' : far <= maxFarMm + 0.5 ? 'max' : 'over';
  return {
    ratio: far / h, farMm: far, grade, recFarMm, maxFarMm,
    needRecHmm: bdmImageHeightForMm(far, LED_BDM_EH.rec), needMaxHmm: bdmImageHeightForMm(far, LED_BDM_EH.max),
  };
}

/** 판정 한 줄 글자(쉼표 · 소수 자리는 화면 관례) */
export function ledBdmLine(v, { roomLabel = '', seats = 0 } = {}) {
  if (!v) return '';
  const m = x => (x / 1000).toFixed(2);
  const where = `3D 배치${roomLabel ? `(${roomLabel}${seats ? ` ${seats}석` : ''})` : ''}의 맨 뒷줄 ${m(v.farMm)} m = 화면 세로 × ${v.ratio.toFixed(1)}`;
  if (v.grade === 'rec') return `BDM 판정: ${where} · 추천 기준(× 5) 안입니다.`;
  if (v.grade === 'max') return `BDM 판정: ${where} · 추천 기준(× 5)보다 멀지만 최대 적정(× 6) 안입니다. 추천 기준을 맞추려면 화면 세로가 ${m(v.needRecHmm)} m 이상 필요합니다.`;
  return `⚠ BDM 판정: ${where} · 최대 적정(× 6)을 넘어 권장하지 않습니다. 화면 세로가 ${m(v.needMaxHmm)} m 이상(최대 적정) · ${m(v.needRecHmm)} m 이상(추천 기준) 필요합니다.`;
}
