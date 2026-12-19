// models.js — LED cabinet model library.
// Source: Samsung official configurator (display-configurator.biz.samsung.com), observed 2026-07-23.
//   pitch, cabinet dimensions (W x H x depth), peak/reduced brightness, refresh, OVD  = OBSERVED
//   resolution                                                                        = OBSERVED / derived (size / pitch)
//   weight, maxPower, typicalPower (per cabinet)                                       = DATASHEET REQUIRED unless verified
//   maxInputW/H = controller (SBOX) max input pixels; used for SBOX count.
// Fill weight/power from official datasheets before using for quotes.
//
// onSale: 현재 판매 · 노출 대상인가(모델 추천의 후보 자격, PHASE 12-a 보강 DEC-198).
//   지금 값은 오너 판매 정책(2026-07-24: P0.8~P1.8 만 판매)과 단종 표시(2026-09-29)를 그대로 옮긴 것이다.
//   새 제품(P0.7 · P2.0 등)이 들어오면 추천 엔진을 고치지 않고 이 값만 정하면 된다.
//
// dataStatus:
//   'verified'           = cabinet + power figures cross-checked against the Samsung tool
//   'derived'            = dimensions observed; power/weight derived or missing (needs datasheet)
//   'needs-verification' = values still uncertain, confirm before use
//
// SBOX capacity note: all supported controllers (SBB-SNOWAAE / SBB-SNOWJMU / SBB-CS4B(=CS4BPGS))
//   cap at 3840x2160 (4K). Confirmed by Samsung's own output (MP012F 42 cabinets = 4480x2160 -> 2 SBOX).
//   Default controller per line: MPF=SBB-SNOWAAE(또는 CS4B), IFR/IEA=SBB-SNOWJMU(필요시 CS4B), MMF=SBB-CS4BPGS.
//   maxInputW/H null이면 SBOX는 "—"로 표시(가짜 수치 금지).

export const MODELS = [
  // ---- The Wall — LED Indoor (MP series, cabinet 806.4 x 453.6) ----
  { id: 'MP008F', name: 'MP008F', category: 'LED Indoor (The Wall)', series: 'MP', onSale: true,
    pitch: 0.84, cabW: 806.4, cabH: 453.6, depth: 49.4, resW: 960, resH: 540,
    brightnessPeak: 1800, brightnessReduced: 1000, refreshHz: 3840, ovd_m: 2.9,
    weight: 9.2, maxPower: 122, typicalPower: 64, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-CS4BPGS', cabinetPart: 'LH008MPFAAA', dataStatus: 'verified' }, // MPF 컨트롤러 CS4BPGS(CS4B 광지빅) — 이사 지침/삼성 검증. SNOWAAE도 가능

  { id: 'MP012F', name: 'MP012F', category: 'LED Indoor (The Wall)', series: 'MP', onSale: true,
    pitch: 1.26, cabW: 806.4, cabH: 453.6, depth: 49.4, resW: 640, resH: 360,
    brightnessPeak: 1800, brightnessReduced: 1000, refreshHz: 3840, ovd_m: 4.4,
    weight: 9.2, maxPower: 146, typicalPower: 77, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-CS4BPGS', cabinetPart: 'LH012MPFAAA', dataStatus: 'verified' }, // MPF 컨트롤러 CS4BPGS(CS4B 광지빅) — 삼성 공식 검증 S-Box=CS4BPGS

  // CONFIRMED via Samsung US MPF datasheet (LH016MPFAAA), 2026-07-24.
  { id: 'MP016F', name: 'MP016F', category: 'LED Indoor (The Wall)', series: 'MP', onSale: true,
    pitch: 1.68, cabW: 806.4, cabH: 453.6, depth: 49.4, resW: 480, resH: 270,
    brightnessPeak: 1600, brightnessReduced: 1200, refreshHz: 3840, ovd_m: 5.8,
    weight: 9.2, maxPower: 161, typicalPower: 68, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-CS4BPGS', cabinetPart: 'LH016MPFAAA', dataStatus: 'verified' }, // MPF 컨트롤러 CS4BPGS(CS4B 광지빅) — 이사 지침

  // (The Wall IW series removed 2026-07-24 — discontinued, superseded by MPF.)

  // ---- IF series (indoor flat, cabinet 960 x 540) — IFR. 기본 컨트롤러 SBB-SNOWJMU(주 설계), 필요시 SBB-CS4B ----
  // IF015R CONFIRMED via full Samsung datasheet: 11.8kg, max 360W (694 W/m²), typ 117W (226 W/m²),
  // brightness 1600/800 (peak/max). IF025R power from summary sheet; weight/typ pending its full sheet.
  { id: 'IF015R', name: 'IF015R', category: 'Indoor', series: 'IF', onSale: false,
    pitch: 1.5, cabW: 960, cabH: 540, depth: 79.5, resW: 640, resH: 360,
    brightnessPeak: 1600, brightnessReduced: 800, refreshHz: 3840, ovd_m: 5.2,
    weight: 11.8, maxPower: 360, typicalPower: 117, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-SNOWJMU', cabinetPart: 'LH015IFRCLS', dataStatus: 'verified',
    lifecycle: 'discontinued' }, // IFR 기본 컨트롤러 SNOWJMU (필요시 CS4B). 단종 — 후속은 IF015R-M(오너 2026-09-29). 기본 목록에서 숨김, '+ 기존 모델 추가'로 불러올 수 있음
  // IF020R 전력·부품번호: IFR 브로셔(2022) 기준(최대 260W/평균 87W). 무게는 null 유지 —
  //   IFR 브로셔가 전 모델을 12.4kg로 일괄표기(IF015R 실측 11.8과 불일치)라 신뢰 낮음, 실측 확보 시 입력.
  { id: 'IF020R', name: 'IF020R', category: 'Indoor', series: 'IF', onSale: false,
    pitch: 2.0, cabW: 960, cabH: 540, depth: 79.5, resW: 480, resH: 270,
    brightnessPeak: 1600, brightnessReduced: 1000, refreshHz: 3840, ovd_m: 7.0,
    weight: null, maxPower: 260, typicalPower: 87, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-SNOWJMU', cabinetPart: 'LH020IFRCLS', dataStatus: 'derived' },
  { id: 'IF025R', name: 'IF025R', category: 'Indoor', series: 'IF', onSale: false,
    pitch: 2.5, cabW: 960, cabH: 540, depth: 79.5, resW: 384, resH: 216,
    brightnessPeak: 2000, brightnessReduced: 1000, refreshHz: 3240, ovd_m: 8.6,
    weight: 12.4, maxPower: 260, typicalPower: 87, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-SNOWJMU', cabinetPart: 'LH025IFRCLS', dataStatus: 'verified' }, // verified vs Samsung export 10x5: 620kg/50, 13000W, typ 4350W
  // IF040R 전력·부품번호: IFR 브로셔 기준(최대 260W/평균 87W). 무게 null 유지(위 IF020R 주석과 동일 사유).
  { id: 'IF040R', name: 'IF040R', category: 'Indoor', series: 'IF', onSale: false,
    pitch: 4.0, cabW: 960, cabH: 540, depth: 79.5, resW: 240, resH: 135,
    brightnessPeak: 1500, brightnessReduced: 900, refreshHz: 3840, ovd_m: 13.8,
    weight: null, maxPower: 260, typicalPower: 87, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-SNOWJMU', cabinetPart: 'LH040IFRCLS', dataStatus: 'derived' },

  // ---- IFR-M series (IFR 후속, 신규 운영) — MIP1010 다이오드로 저전력·고휘도·광시야각(170°). ----
  //   기본 컨트롤러 SBB-CS4FPGS(CS4F, 동선 전송 → Gbic 불필요). '광전송으로 설계' 선택 시 SBB-CS4B(Gbic 자동).
  //   삼성 IFR-M 스펙시트(2026) 기준.
  { id: 'IF015RM', name: 'IF015R-M', category: 'Indoor', series: 'IFM', onSale: true,
    pitch: 1.5, cabW: 960, cabH: 540, depth: 79.5, resW: 640, resH: 360,
    brightnessPeak: 1700, brightnessReduced: 1000, refreshHz: 3840, ovd_m: 5.2,
    weight: 11.8, maxPower: 190, typicalPower: 105, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-CS4FPGS', cabinetPart: 'LH015IFRILS', dataStatus: 'verified', lifecycle: 'new' }, // 190W/105W, 1700/1000nit, MIP1010. 기본 CS4F(동선)/광선택시 CS4B (기존 IFR 대비 저전력·고휘도)

  // ---- IE series (indoor, cabinet 960 x 540) — IEA. 기본 컨트롤러 SBB-SNOWJMU(주 설계), 필요시 SBB-CS4B ----
  // IE015A CONFIRMED via full Samsung datasheet: 11.8kg, max 190W (367 W/m²), typ 105W (203 W/m²), 1000/500 nit.
  { id: 'IE015A', name: 'IE015A', category: 'Indoor', series: 'IE', onSale: false,
    pitch: 1.5, cabW: 960, cabH: 540, depth: 79.5, resW: 640, resH: 360,
    brightnessPeak: 1000, brightnessReduced: 500, refreshHz: 3840, ovd_m: 5.2,
    weight: 11.8, maxPower: 190, typicalPower: 105, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-SNOWJMU', cabinetPart: 'LH015IEACLS', dataStatus: 'verified',
    lifecycle: 'discontinued' }, // 단종(통합 LED 사양서 2026-09-29) — 후속은 IE015A-E. 기본 목록에서 숨김, '+ 기존 모델 추가'로 불러올 수 있음
  // IE020A: 삼성 IEA 브로셔(2022) 실측 — 무게 12.4, 최대 190W/평균 105W, 1000/500 nit.
  { id: 'IE020A', name: 'IE020A', category: 'Indoor', series: 'IE', onSale: false,
    pitch: 2.0, cabW: 960, cabH: 540, depth: 79.5, resW: 480, resH: 270,
    brightnessPeak: 1000, brightnessReduced: 500, refreshHz: 3840, ovd_m: 7.0,
    weight: 12.4, maxPower: 190, typicalPower: 105, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-SNOWJMU', cabinetPart: 'LH020IEACLS', dataStatus: 'verified' },
  { id: 'IE025A', name: 'IE025A', category: 'Indoor', series: 'IE', onSale: false,
    pitch: 2.5, cabW: 960, cabH: 540, depth: 79.5, resW: 384, resH: 216,
    brightnessPeak: 1000, brightnessReduced: 500, refreshHz: 3840, ovd_m: 8.6,
    weight: 10.8, maxPower: 180, typicalPower: 60, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-SNOWJMU', cabinetPart: 'LH025IEACLS', dataStatus: 'verified' }, // verified vs Samsung export 10x10: 1080kg/100, 18000W, typ 6000W
  // IE040A: 삼성 IEA 브로셔 실측 — 무게 10.8, 최대 180W/평균 60W, 800/500 nit.
  { id: 'IE040A', name: 'IE040A', category: 'Indoor', series: 'IE', onSale: false,
    pitch: 4.0, cabW: 960, cabH: 540, depth: 79.5, resW: 240, resH: 135,
    brightnessPeak: 800, brightnessReduced: 500, refreshHz: 3840, ovd_m: 13.8,
    weight: 10.8, maxPower: 180, typicalPower: 60, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-SNOWJMU', cabinetPart: 'LH040IEACLS', dataStatus: 'verified' },

  // ---- IEA-E series (IEA 후속, cabinet 960 x 540) — 기본 컨트롤러 SBB-CS4FPGS(CS4F, 동선 전송). ----
  //   삼성 IEA-E 사양시트(2026-09-10, "Before finalizing spec"=잠정). IEA 대비 평균전력↑(127W)·명암비/HDR10+ 개선.
  //   밝기 Peak는 확정 전(-)→null, 상시(Max) 600nit. Visual Refresh N/A. 확정 시 dataStatus 'verified'로 갱신.
  //   2026-09-29 통합 LED 사양서(IEA/IFR/MMF/MPF/S-Box 시트, '신규 운영') 반영: IE015A-E 무게 11.8→12.4kg,
  //   IE020A-E 신규. 삼성 configurator 대조 전이므로 'derived' 유지. ovd_m은 같은 피치 IEA 값.
  { id: 'IE015AE', name: 'IE015A-E', category: 'Indoor', series: 'IEE', onSale: true,
    pitch: 1.5, cabW: 960, cabH: 540, depth: 79.5, resW: 640, resH: 360,
    brightnessPeak: null, brightnessReduced: 600, refreshHz: 3840, ovd_m: 5.2,
    weight: 12.4, maxPower: 190, typicalPower: 127, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-CS4FPGS', cabinetPart: 'LH015IEAELS', dataStatus: 'derived', lifecycle: 'new' }, // IEA-E. 367/244 W/m². CS4F 동선 컨트롤러
  { id: 'IE020AE', name: 'IE020A-E', category: 'Indoor', series: 'IEE', onSale: false,
    pitch: 2.0, cabW: 960, cabH: 540, depth: 79.5, resW: 480, resH: 270,
    brightnessPeak: null, brightnessReduced: 600, refreshHz: 3840, ovd_m: 7.0,
    weight: 12.4, maxPower: 177, typicalPower: 118, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-CS4FPGS', cabinetPart: 'LH020IEAELS', dataStatus: 'derived', lifecycle: 'new' }, // IEA-E. 341/228 W/m², SMD 1515 GOB. CS4F 동선 컨트롤러

  // ---- MM series (MMF, cabinet 600 x 337.5) ----
  // MM009F/012F/015F CONFIRMED via Samsung configurator export (2026-07-24) — 밝기 최대 600 nit.
  //   무게 5.1kg/캐비닛 공통. 최대전력/평균전력(W/캐비닛): 009F 85.8/55, 012F 92.8/41.5, 015F 94.6/37.
  //   MM009F 전력: 삼성 configurator export는 94.6/37W였으나, 오너 결정(2026-09-29, DEC-152)으로
  //   통합 LED 사양서 값 85.8/55W(423.5/271.5 W/m²)를 기준으로 쓴다. configurator와 달라 'derived'.
  { id: 'MM009F', name: 'MM009F', category: 'Indoor', series: 'MM', onSale: true,
    pitch: 0.9375, cabW: 600, cabH: 337.5, depth: 49.8, resW: 640, resH: 360,
    brightnessPeak: 600, brightnessReduced: null, refreshHz: 3840, ovd_m: 3.2,
    weight: 5.1, maxPower: 85.8, typicalPower: 55, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-CS4BPGS', cabinetPart: 'LH009MMFRGS', dataStatus: 'derived' }, // 사양서 기준. (참고: configurator export 12x6 = 6811.2W / typ 2664W)
  { id: 'MM012F', name: 'MM012F', category: 'Indoor', series: 'MM', onSale: false,
    pitch: 1.25, cabW: 600, cabH: 337.5, depth: 49.8, resW: 480, resH: 270,
    brightnessPeak: 600, brightnessReduced: null, refreshHz: 3840, ovd_m: 4.3,
    weight: 5.1, maxPower: 92.8, typicalPower: 41.5, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-CS4BPGS', cabinetPart: 'LH012MMFRGS', dataStatus: 'verified',
    lifecycle: 'discontinued' }, // export 8x8: 326.4kg/64, 5939.2W, typ 2656W. 단종(통합 LED 사양서) — 후속은 MM012F-S. 기본 목록에서 숨김

  // CONFIRMED via Samsung datasheet QZ-MM015F (The Wall M / MMF), controller CS4B.
  { id: 'MM015F', name: 'MM015F', category: 'Indoor', series: 'MM', onSale: false,
    pitch: 1.5625, cabW: 600, cabH: 337.5, depth: 49.8, resW: 384, resH: 216,
    brightnessPeak: 600, brightnessReduced: null, refreshHz: 3840, ovd_m: 5.4,
    weight: 5.1, maxPower: 94.6, typicalPower: 37, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-CS4BPGS', cabinetPart: 'LH015MMFRGS', dataStatus: 'verified',
    lifecycle: 'discontinued' }, // cross-checked vs Samsung export (10x10). 단종(통합 LED 사양서) — 후속은 MM015F-S. 기본 목록에서 숨김

  // ---- MMF-S (MMF 후속, cabinet 600 x 337.5 x 49.5) — MMF 라인(series 'MM')에 포함, 컨트롤러 CS4B(광). ----
  //   2026-09-29 통합 LED 사양서 MMF 시트 '신규 운영'. 밝기 800/600nit(Peak/Max), Visual Refresh 7,680Hz.
  //   같은 시트의 MM009F 전력이 configurator 검증값과 달라 이 시트는 미검증 → 'derived'. ovd_m은 같은 피치 MMF 값.
  { id: 'MM012FS', name: 'MM012F-S', category: 'Indoor', series: 'MM', onSale: true,
    pitch: 1.25, cabW: 600, cabH: 337.5, depth: 49.5, resW: 480, resH: 270,
    brightnessPeak: 800, brightnessReduced: 600, refreshHz: 3840, ovd_m: 4.3,
    weight: 5.2, maxPower: 89, typicalPower: 59, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-CS4BPGS', cabinetPart: 'LH012MMFYGS', dataStatus: 'derived', lifecycle: 'new' }, // 439/291 W/m²
  { id: 'MM015FS', name: 'MM015F-S', category: 'Indoor', series: 'MM', onSale: true,
    pitch: 1.5625, cabW: 600, cabH: 337.5, depth: 49.5, resW: 384, resH: 216,
    brightnessPeak: 800, brightnessReduced: 600, refreshHz: 3840, ovd_m: 5.4,
    weight: 5.2, maxPower: 83, typicalPower: 55, maxInputW: 3840, maxInputH: 2160,
    sbox: 'SBB-CS4BPGS', cabinetPart: 'LH015MMFYGS', dataStatus: 'derived', lifecycle: 'new' }, // 408/271 W/m²

  // (Outdoor IB series removed 2026-07-24 — discontinued by Samsung.)
];

// ---- 기구 키트(Frame Kit · Deco Kit · 설치 지그 · 전원선) — 삼성 LED configurator 규칙 (DEC-260, 2026-12-19) ----
//   삼성 configurator 의 'View quantity' 결과를 MP012F 240가지 · MM012F 160가지 배열로 수집해 규칙을 확인했다
//   (tests/fixtures/samsung-kits.json, 400/400 일치). 계산은 engine.js 의 mechanicalKits() 한 곳에서만 한다.
//   frameChoice: 프레임 키트 '크기(N×N)' 선택표. 행 = 세로 캐비닛 수(1~50), 글자 = 가로 캐비닛 수(1~50).
//     삼성은 키트마다 내부 기준값으로 가장 싼 조합을 고른다. 그 기준값(가격)은 저장소에 넣지 않고,
//     같은 결과가 나오는 '고른 크기'만 미리 계산해 둔다(오너 결정 2026-12-19). 50을 넘는 배열은 산출하지 않는다(null).
//   decoTable[가로][세로]: decoStd×decoStd 이하 배열의 데코 키트 조합([크기, 개수], 'E' = 연장 부품).
//     그보다 큰 배열은 decoStd 로 자른 칸의 조합에 넘는 1칸마다 연장 부품 1개를 더한다.
//   jig: 설치 지그 품번과 수량 규칙(perCabinets = 캐비닛 몇 대당 1개 · perSbox = S-Box 대수와 같음).
//   전원선 키트 VG-WR00PKIT: 전원 묶음 6개(110V) · 5개(220V)당 1개. 묶음 하나의 캐비닛 수는 모델별 powerGroup.
// IFR · IEA(IF · IFM · IE · IEE 시리즈) 프레임 키트 — 삼성 configurator 규칙(DEC-263, 삼성 480배열 일치).
//   세로를 높이 4 · 3 · 2 · 1 띠로 나누고(bands 의 순서), 띠마다 정해진 너비의 키트로 가로를 덮는다.
//   너비가 둘이면 큰 너비로 덮고 남는 칸이 작은 너비 이하이면 작은 키트 1개로 마감한다.
//   품번은 VG-LFR{너비}{높이}FWL, 1×1 만 VG-LFR11SWL. 데코 키트 · 전원선 키트는 삼성 산출에 없다(null).
//   설치 지그 CY-LJRNLS 는 S-Box 대수와 같다.
const BAND_KITS = Object.freeze({
  frameRule: 'bands',
  bands: [[4, [8, 4]], [3, [5, 3]], [2, [5]], [1, [1]]],
  frameMax: 50,
  decoTable: null,
  jig: { part: 'CY-LJRNLS', perSbox: true },
});

export const MECH_KITS = Object.freeze({
  MP: {
    frameSuffix: 'SWW', frameMax: 6,
    frameChoice: [
      '11111111111111111111111111111111111111111111111111',
      '22222222222222222222222222222222222222222222222222',
      '23333333333333333333333333333333333333333333333333',
      '22444444444444444444444444444444444444444444444444',
      '23555355555555555555555555555555555555555555555555',
      '22366636666666666666666666666666666666666666666666',
      '24455644554455545555454454455544555455555555554455',
      '22445644546644546644446654445544545644546644546655',
      '23356655656655556655666656656655655655556655566655',
      '22555655556655565655556655565555555655555555555655',
      '23466654666666666666666666666666666666666666666666',
      '22346666666666666666666666666666666666666666666666',
      '22555656555555555555555555555555555555555555555555',
      '22355656656666556655656656656655655656656655655655',
      '22355655655655555555655655655555555555655655555555',
      '22444646666666666666666666666666666666666666666666',
      '22356666666666666666666666666666666666666666666666',
      '22346666666666666666666666666666666666666666666666',
      '22455655555656555555555555555555555555555555555555',
      '22345656555656555655565655565555565556555556555555',
      '22345666666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22346666666666666666666666666666666666666666666666',
      '22346666666666666666666666666666666666666666666666',
      '22355555555555555555555555555555555555555555555555',
      '22345666666666666666666666666666666666666666666666',
      '22345665666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22356655665666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22355666665666666666666666666666666666666666666666',
      '22346666666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22355666666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22346666666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22345665666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22355656666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22345666666666666666666666666666666666666666666666',
      '22355666656666666666666666666666666666666666666666',
      '22345656666666666666666666666666666666666666666666',
    ],
    decoStd: 6, decoSuffix: 'SDW', decoExt: 'VG-LFF11SEW',
    decoTable: {
      1: { 1: [[1, 1]], 2: [[1, 1], ['E', 1]], 3: [[1, 1], [3, 1]], 4: [[1, 1], [4, 1]], 5: [[1, 1], [5, 1]], 6: [[1, 1], [6, 1]] },
      2: { 1: [[1, 1], ['E', 1]], 2: [[2, 1]], 3: [[2, 1], ['E', 1]], 4: [[4, 1]], 5: [[5, 1]], 6: [[5, 1], ['E', 1]] },
      3: { 1: [[3, 1], [1, 1]], 2: [[2, 1], ['E', 1]], 3: [[3, 1]], 4: [[3, 1], ['E', 1]], 5: [[3, 1], ['E', 2]], 6: [[5, 1], ['E', 1]] },
      4: { 1: [[4, 1], [1, 1]], 2: [[2, 1], ['E', 2]], 3: [[3, 1], ['E', 1]], 4: [[4, 1]], 5: [[4, 1], ['E', 1]], 6: [[4, 1], ['E', 2]] },
      5: { 1: [[5, 1], [1, 1]], 2: [[5, 1], [2, 1]], 3: [[3, 1], ['E', 2]], 4: [[4, 1], ['E', 1]], 5: [[5, 1]], 6: [[5, 1], ['E', 1]] },
      6: { 1: [[6, 1], [1, 1]], 2: [[6, 1], [2, 1]], 3: [[6, 1], [3, 1]], 4: [[4, 1], ['E', 2]], 5: [[5, 1], ['E', 1]], 6: [[6, 1]] },
    },
    jig: { part: 'CY-WJFPWP', perCabinets: 16 },
  },
  MM: {
    frameSuffix: 'SWG', frameMax: 8,
    frameChoice: [
      '11111111111111111111111111111111111111111111111111',
      '22222222222222222222222222222222222222222222222222',
      '23333333333333333333333333333333333333333333333333',
      '22444444444444444444444444444444444444444444444444',
      '23555355555555555555555555555555555555555555555555',
      '22366636666666666666666666666666666666666666666666',
      '24457774777777777777777777777777777777777777777777',
      '22445888548888888888888888888888888888888888888888',
      '23356675656677566655766657676655655655556655566655',
      '22555758556677585655756655565555755655557755555675',
      '23466878667777886677788867776688666688887766688876',
      '22346688666677686677666676676688677666686666666676',
      '22547788577788887788788887778888777788887788877778',
      '22357778777777887777788877778878777877887777788877',
      '23355685655688686688888888888888888888888888888888',
      '22444688688888888888888888888888888888888888888888',
      '23366778678677687666766666676676677677667766666676',
      '22346676666666666666666666666676667666666666666666',
      '22457678778877887888788878887788777877887788788878',
      '22345788778877887888788888887788777877887788788878',
      '23346678787877877788777877777788777877787788778878',
      '22345676768866888888888888888888888888888888888888',
      '23346886768888888888888888888888888888888888888888',
      '22346688688888888888888888888888888888888888888888',
      '22355578787587777777777878777777777777777777777777',
      '22345678787887788877877878778788887887787777878878',
      '22345688787887888888877888778788887888887788878878',
      '22345678677787787878778877778778787887887778877878',
      '22356678688888888888888888888888888888888888888888',
      '22345668688887888868888888888888888888888888888888',
      '22345688888888888888888888888888888888888888888888',
      '22345678888888888888888888888888888888888888888888',
      '22345678888877787878787777777878777777777777787777',
      '22345668888888887888788888887888787888887788787878',
      '22345778887877788878788878877888887878788878888878',
      '22346668686868888888888888888888888888888888888888',
      '22345678888888888888888888888888888888888888888888',
      '22345678888888888888888888888888888888888888888888',
      '22345677687888788888888888888888888888888888888888',
      '22345688888888888888888888888888888888888888888888',
      '22346778667767788788777877877777777778777777777777',
      '22345678778877787788777887877878887778788777787877',
      '22345678888888888888888888888888888888888888888888',
      '22345678888888888888888888888888888888888888888888',
      '22345678888888888888888888888888888888888888888888',
      '22345678888888888888888888888888888888888888888888',
      '22345688778888788888888888888888888888888888888888',
      '22345688888888888888888888888888888888888888888888',
      '22345677777777777777777777777777777777777777777777',
      '22345678888888888888888888888888888888888888888888',
    ],
    decoStd: 8, decoSuffix: 'SDG', decoExt: 'VG-LFF11SEG',
    decoTable: {
      1: { 1: [[1, 1]], 2: [[1, 1], ['E', 1]], 3: [[1, 1], [3, 1]], 4: [[1, 1], [4, 1]], 5: [[1, 1], [4, 1], ['E', 1]], 6: [[1, 1], [6, 1]], 7: [[1, 1], [7, 1]], 8: [[1, 1], [8, 1]] },
      2: { 1: [[1, 1], ['E', 1]], 2: [[2, 1]], 3: [[2, 1], ['E', 1]], 4: [[2, 1], ['E', 2]], 5: [[5, 1]], 6: [[5, 1], ['E', 1]], 7: [[2, 1], [7, 1]], 8: [[2, 1], [8, 1]] },
      3: { 1: [[3, 1], [1, 1]], 2: [[2, 1], ['E', 1]], 3: [[3, 1]], 4: [[3, 1], ['E', 1]], 5: [[3, 1], ['E', 2]], 6: [[6, 1]], 7: [[7, 1]], 8: [[7, 1], ['E', 1]] },
      4: { 1: [[4, 1], [1, 1]], 2: [[2, 1], ['E', 2]], 3: [[3, 1], ['E', 1]], 4: [[4, 1]], 5: [[4, 1], ['E', 1]], 6: [[4, 1], ['E', 2]], 7: [[7, 1], ['E', 1]], 8: [[8, 1]] },
      5: { 1: [[4, 1], [1, 1], ['E', 1]], 2: [[2, 1], ['E', 3]], 3: [[3, 1], ['E', 2]], 4: [[4, 1], ['E', 1]], 5: [[5, 1]], 6: [[5, 1], ['E', 1]], 7: [[5, 1], ['E', 2]], 8: [[8, 1], ['E', 1]] },
      6: { 1: [[6, 1], [1, 1]], 2: [[6, 1], [2, 1]], 3: [[3, 1], ['E', 3]], 4: [[4, 1], ['E', 2]], 5: [[5, 1], ['E', 1]], 6: [[6, 1]], 7: [[6, 1], ['E', 1]], 8: [[6, 1], ['E', 2]] },
      7: { 1: [[7, 1], [1, 1]], 2: [[7, 1], [2, 1]], 3: [[7, 1], [3, 1]], 4: [[4, 1], ['E', 3]], 5: [[5, 1], ['E', 2]], 6: [[6, 1], ['E', 1]], 7: [[7, 1]], 8: [[7, 1], ['E', 1]] },
      8: { 1: [[8, 1], [1, 1]], 2: [[8, 1], [2, 1]], 3: [[8, 1], [3, 1]], 4: [[4, 1], ['E', 4]], 5: [[5, 1], ['E', 3]], 6: [[8, 1]], 7: [[7, 1], ['E', 1]], 8: [[8, 1]] },
    },
    jig: { part: 'CY-WJFNGP', perSbox: true },   // MMF 지그 = S-Box 대수(DEC-261)
  },
  IF: BAND_KITS, IFM: BAND_KITS, IE: BAND_KITS, IEE: BAND_KITS,
});

// 전원선 키트 묶음(캐비닛 수) — 삼성 configurator 모델별 값(110V · 220V).
export const POWER_GROUP = Object.freeze({
  MP008F: { v110: 4, v220: 8 }, MP012F: { v110: 4, v220: 8 }, MP016F: { v110: 4, v220: 8 },
  MM009F: { v110: 3, v220: 6 }, MM012F: { v110: 4, v220: 8 }, MM015F: { v110: 5, v220: 10 },
  MM012FS: { v110: 4, v220: 8 }, MM015FS: { v110: 5, v220: 10 },
});
