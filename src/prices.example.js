// prices.example.js — 가격표 "견본" 파일 (숫자는 모두 0/비움).
// ─────────────────────────────────────────────────────────────────────────────
// ※ 이 파일은 저장소에 올라갑니다(안전: 실제 단가 없음). "어떤 값을 넣으면 되는지" 안내용입니다.
// ※ 실제 단가는 이 파일을 복사해 `prices.local.js` 로 만들어 채웁니다.
//    `prices.local.js` 는 .gitignore 로 저장소·공개 웹에 절대 올라가지 않습니다(사내 전용).
//    프로그램은 `prices.local.js` 가 있으면 06 원가/견적 카드를 보여주고, 없으면 자동으로 숨깁니다.
//
// 단위: 원(KRW). cost = 우리 매입원가, sell = 고객 견적가.
// 값이 없는 항목(모델/컨트롤러)은 생략하면 됩니다 → 화면에 '—'(미설정)로 표시됩니다.
// ─────────────────────────────────────────────────────────────────────────────

export const PRICES = {
  // 1) LED 패널: 모델ID → { cost, sell } (원/EA). 수량은 '예비 포함' 총 캐비닛 수로 자동 곱셈.
  panels: {
    // 'MP012F': { cost: 0, sell: 0 },
    // 'MM015F': { cost: 0, sell: 0 },
    // ※ MM015F-S('MM015FS')는 MM015F 와 가격이 같아, 'MM015FS' 줄이 없으면 'MM015F' 단가로 산출합니다.
    //    따로 넣으려면 'MM015FS': { cost: 0, sell: 0 } 줄을 추가하면 그 값이 우선합니다.
  },

  // 2) S-BOX(컨트롤러): 컨트롤러 코드 → { cost, sell } (원/EA). 수량은 산출된 SBOX 대수로 자동.
  sbox: {
    // 'SBB-CS4BPGS': { cost: 0, sell: 0 },
    // 'SBB-SNOWAAE': { cost: 0, sell: 0 },
    // 'SBB-SNOWJMU': { cost: 0, sell: 0 },
  },

  // 3) Gbic(광모듈): { cost, sell } (원/EA). 수량은 산출된 Gbic EA(=SET×2)로 자동. 없으면 생략.
  gbic: null, // 예: { cost: 0, sell: 0 }

  // 4) 설치 인건비: { costPerM2, sellPerM2, highWorkMultiplier } (원/㎡). 면적(㎡)에 자동 곱셈.
  //    highWorkMultiplier: '고소작업' 체크 시 설치비에 곱하는 할증 배수(예: 1.4 = +40%). 현장별 편차 큼 — 필요 시 조정.
  //    bySeries: 제품군마다 단가가 다르면 제품군 코드별로 넣습니다(DEC-272). 넣은 제품군은 그 값을, 나머지는 위 공통 값을 씁니다.
  //      제품군 코드 — MPF: 'MP' · MMF/MMF-S: 'MM' · IFR-M: 'IFM' · IEA-E: 'IEE'.
  //      제품군 칸에 할증 배수를 넣지 않으면 공통 highWorkMultiplier 를 씁니다(할증이 이미 단가에 들어 있으면 1 로).
  install: null, // 예: { costPerM2: 0, sellPerM2: 0, highWorkMultiplier: 1.4,
                 //       bySeries: { MP: { costPerM2: 0, sellPerM2: 0 }, MM: { costPerM2: 0, sellPerM2: 0 },
                 //                   IFM: { costPerM2: 0, sellPerM2: 0 }, IEE: { costPerM2: 0, sellPerM2: 0 } } }

  // 5) 기구 키트: 품번 → { cost, sell } (원/EA). 수량은 삼성 configurator 규칙으로 자동 산출(07 산출 스펙 참고).
  //    이 칸이 있으면 06 견적에 키트 줄이 생기고, 단가를 넣지 않은 품번은 '—'(미설정)로 표시됩니다.
  //    전원선 키트(VG-WR00PKIT)는 제품 기본 포함이라 견적에 넣지 않습니다(단가를 넣어도 무시, DEC-267).
  kits: {
    // MPF 프레임 키트: 'VG-LFF11SWW' ~ 'VG-LFF66SWW' · 데코 키트: 'VG-LFF11SDW' ~ 'VG-LFF66SDW', 연장 'VG-LFF11SEW'
    // 'VG-LFF33SWW': { cost: 0, sell: 0 },
    // MMF 프레임 키트: 'VG-LFF11SWG' ~ 'VG-LFF88SWG' · 데코 키트: 'VG-LFF11SDG' ~ 'VG-LFF88SDG', 연장 'VG-LFF11SEG'
    // IFR · IEA 프레임 키트: 'VG-LFR84FWL' · 'VG-LFR44FWL' · 'VG-LFR53FWL' · 'VG-LFR33FWL' · 'VG-LFR52FWL' · 'VG-LFR11SWL'
    // 설치 지그: 'CY-WJFPWP'(MPF) · 'CY-WJFNGP'(MMF) · 'CY-LJRNLS'(IFR · IEA)
  },

  // 6) 기타 자재(케이블·배관 등): 자동 수량규칙이 없어 화면에서 직접 금액 입력.
  //    아래 값은 그 입력칸의 '초깃값'으로만 쓰입니다(프로젝트마다 달라 0 권장).
  etcDefault: { cost: 0, sell: 0 },

  // 6-1) 기타 품목(배관 · 배선 등, DEC-273): 07 카드에서 품목별 수량을 넣으면 '수량 × 단가'로 계산합니다.
  //    수량 품목: { id, name, spec, unit, cost, sell, labor: { cost, sell }(선택), defaultQty(처음 수량), tag(비율 기준 묶음, 선택) }
  //      단가 = 재료비(cost/sell) + 노무비(labor). 노무비는 간접비의 '노무비 기준'에도 더해집니다.
  //    series: ['IFM', 'IEE'] — 적용 제품군(DEC-275). 적은 제품군 모델에서만 07 표와 견적에 나옵니다. 비우면 모든 제품군.
  //      제품군 코드 — MPF: 'MP' · MMF/MMF-S: 'MM' · IFR-M: 'IFM' · IEA-E: 'IEE'.
  //    auto: 'gbic' — 수량을 Gbic 세트 수로 자동 산출(Gbic 1세트당 광케이블 1본, DEC-274). 07 표에 수량을 넣으면 그 값이 우선.
  //    비율 품목: { id, name, pct, of } — of: 'etc'(수량 품목 전체 재료비) 또는 tag 이름(그 묶음의 재료비)의 pct%.
  etcItems: [
    // { id: 'lan', name: 'S/FTP CAT6A Cable', spec: '10GXE02', unit: '10M', cost: 0, sell: 0, defaultQty: 15, series: ['IFM', 'IEE'] },
    // { id: 'om3_20', name: '브레이크아웃 광케이블', spec: 'OM3 2C 20M', unit: 'EA', cost: 0, sell: 0, auto: 'gbic' },
    // { id: 'conduit', name: 'Flexible Conduit', spec: '28㎜ SF-28', unit: '10M', cost: 0, sell: 0, defaultQty: 0, tag: '배관' },
    // { id: 'conduitEtc', name: '배관 기타자재', pct: 20, of: '배관' },
    // { id: 'misc', name: '잡자재비', pct: 2, of: 'etc' },
  ],

  // 7) 간접비(표준품셈): 원가 기준으로 산출해 '견적'에만 가산. base = 'labor'(노무비 대비)/
  //    'direct'(직접비 대비)/'special'(직접비+간접노무비+산업안전관리비). 요율(pct)은 연도별 조정.
  //    각 항목은 화면 체크박스로 켜고 끌 수 있으며, enabled:false 면 기본 '꺼짐'으로 시작한다.
  //    생략(null)하면 간접비 미적용. 예:
  // indirect: {
  //   items: [
  //     { name: '간접노무비', base: 'labor', pct: 4.86 },
  //     { name: '산업안전보건관리비', base: 'direct', pct: 3.11 },
  //     { name: '공과잡비', base: 'special', pct: 10.0 },
  //   ],
  // },
  indirect: null,
};
