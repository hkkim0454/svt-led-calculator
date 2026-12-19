# SPEC — LED Wall Configurator

Inception 산출물. 계산 공식·데이터 스키마·엣지케이스를 코드보다 먼저 고정한다.
미확정 결정(DECISION PENDING)은 오너 승인 전까지 기본값으로 구현하되 명시한다.

## 1. 목적

사용자가 설치 공간(가로·세로 mm)만 입력하면, 등록된 LED 캐비닛 모델별로 공간을 최대한 채운 배열을 계산하고 스펙과 BOM을 산출·비교한다. 삼성 공식 configurator의 계산 결과와 수치가 일치하는 것을 정합성 기준으로 삼는다.

## 2. 데이터 스키마 (모델 1개)

| 필드 | 단위 | 필수 | 비고 |
|---|---|---|---|
| id, name, series, category | — | ● | category: `LED Indoor (The Wall)` / `Indoor` / `Outdoor` |
| pitch | mm | ● | 픽셀 피치 |
| cabW, cabH, depth | mm | ● | 캐비닛 물리 치수 |
| resW, resH | px | ○ | 없으면 `round(cab/pitch)`로 파생 |
| brightnessPeak, brightnessReduced | nit | ○ | 삼성 표기의 두 값 |
| refreshHz | Hz | ○ | |
| ovd_m | m | ○ | Optimal Viewing Distance |
| weight | kg/캐비닛 | ○ | **데이터시트 필요** (미입력 시 중량 산출 불가) |
| maxPower | W/캐비닛 | ○ | **데이터시트 필요** (미입력 시 전력·발열 산출 불가) |
| typicalPower | W/캐비닛 | ○ | 실측 평균전력. 있으면 평균전력 계산에 우선 사용, 없으면 `maxPower × 0.527` |
| maxInputW, maxInputH | px | ○ | 컨트롤러(S-Box) 1대 최대 입력 픽셀. 미입력 시 S-Box 수량 산출 불가 |
| sbox, cabinetPart | — | ○ | BOM용 부품 코드 |
| onSale | bool | ● | 현재 판매·노출 대상인가. 모델 추천(V2)의 후보 자격은 이 값과 `lifecycle` 로만 정한다(피치 범위로 정하지 않는다, DEC-198) |
| dataStatus | enum | ● | `verified`(전력까지 대조) / `derived`(치수 관측, 전력 파생·미상) / `needs-verification`(확인 필요) |

## 3. 계산 공식 (engine.js와 1:1 대응)

- 파생 해상도: `resW = resW ?? round(cabW/pitch)`, `resH` 동일
- 충진: `cols = floor((W - 2·clearance)/cabW)`, `rows = floor((H - 2·clearance)/cabH)` (fits = cols≥1 && rows≥1)
- 실제 크기(mm): `actualW = cols·cabW`, `actualH = rows·cabH`
- 면적(m²): `(actualW/1000)·(actualH/1000)`
- 대각(inch): `sqrt(actualW² + actualH²)/25.4`
- 총 해상도(px): `cols·resW × rows·resH`, 화소수 = 곱
- 총 중량(kg): `total·weight` (weight 없으면 null)
- 최대전력(W): `total·maxPower`; 평균전력 = `total·typicalPower` (없으면 `max·0.527`)
- 발열(BTU/hr): `W·3.412142`
- S-Box(컨트롤러): `ceil(resW/maxInputW) × ceil(resH/maxInputH)` (가로·세로 영역 타일), 이중화 시 ×2, 일체형(integratedController)은 0, 용량 미상은 null. 박스 최대 4K(3840×2160), CS4B·SNOWAAE 공통(SNOWAAE는 4K로 제한 운용)
- 여백(mm): `deadW = W - actualW`, 센터 정렬 시 각 변 `deadW/2`

**정합성 기준 (테스트로 고정됨):** MP012F, 6000×3400, 7×6 → 42캐비닛, 5644.8×2721.6mm, 15.362m², 246.7", 4480×2160, 386.4kg, 최대 6132W / 평균 3234W, 20916 BTU. → `tests/engine.test.js` 통과 필수.

## 4. DECISION PENDING (오너 승인 필요)

### Q1 — 세로(및 가로) 최대 충진 규칙
삼성 Fit-to-wall은 순수 floor보다 보수적으로 관측됨. 6.0×3.4m 벽 + MP012F에서 삼성은 **7×6**을 채택했으나, 세로는 7행(7·453.6=3175.2mm ≤ 3400)도 물리적으로 가능. 즉 삼성은 세로에 여유(클리어런스/구조 여백)를 둔 것으로 보임.
- **현재 기본 구현:** 순수 floor (fill 모드 → 7×7). `edgeClearanceMm` 파라미터로 보수적 충진 근사 가능.
- **결정 필요:** (A) 순수 최대 충진 유지 / (B) 삼성과 동일한 보수적 규칙(여백 상수 or 규칙) 도입.

### Q2 — 대상 범위
Flat 캐비닛형만(1차) vs Curved 포함. 현재: **Flat 전용**.

### BOM 규칙
- 스페어 캐비닛 **[확정 2026-12-19, DEC-260]**: MPF 는 삼성 고정 표(1~9대 1 · 10~25 2 · 26~36 3 · 37~49 4 · 50~64 5), 65대부터 7% 올림 — 삼성 42캐비닛 = 4 와 일치. MMF · IFR · IEA 는 5% 올림. 사용자 지정 비율이 있으면 그 값.
- 기구 키트 **[확정 2026-12-19, DEC-260]** — 삼성 configurator 실측 MP012F 240 · MM012F 160 배열과 400/400 일치(IFR · IEA 480/480 은 DEC-263)(`tests/fixtures/samsung-kits.json`). 계산은 `engine.js` `mechanicalKits()`, 자료는 `models.js` `MECH_KITS` · `POWER_GROUP`.
  - Frame Kit(MPF VG-LFF11~66SWW · MMF 11~88SWG): 키트 크기 n 을 골라 세로를 n 칸씩(가로 n 칸마다 1개) 덮고, 남은 세로 칸은 그 크기 키트 한 줄. 크기 선택은 삼성 내부 기준값으로 정해지며, 기준값(가격)은 저장하지 않고 50×50 이하 배열의 '고른 크기'만 미리 계산한 표로 둔다. 50 초과는 산출하지 않음(null).
  - Deco Kit(MPF SDW · SEW, MMF SDG · SEG): 6×6(MMF 8×8) 이하는 삼성 표, 넘는 1칸마다 연장 부품 11SEW/11SEG 1개.
  - 설치 지그: MPF CY-WJFPWP = ceil(캐비닛 ÷ 16). MMF CY-WJFNGP = S-Box 대수(이중화 제외, 영역 타일 규칙 그대로 — 삼성 160배열 일치, DEC-261).
  - 전원선 키트 VG-WR00PKIT: 110V = ceil(ceil(캐비닛 ÷ 묶음110) ÷ 6), 220V = ceil(ceil(캐비닛 ÷ 묶음220) ÷ 5). 묶음은 모델별(MPF 4/8 · MM009F 3/6 · MM012F 4/8 · MM015F 5/10).
  - IFR · IEA(IF · IFM · IE · IEE) **[확정 2026-12-19, DEC-263]** — 삼성 실측 IF015R-M · IE015A-E 각 240배열(20×12)과 480/480 일치.
    - Frame Kit(VG-LFR84 · 44 · 53 · 33 · 52FWL, 1×1 은 VG-LFR11SWL): 세로를 높이 4 · 3 · 2 · 1 띠로 나눈다. 큰 높이로 먼저 나누되 남는 칸이 다음 높이보다 작으면(0 제외) 큰 띠를 하나 덜 쓰고 남는 칸에 합친다. 띠마다 정해진 너비(높이 4 = 8 · 4, 높이 3 = 5 · 3, 높이 2 = 5, 높이 1 = 1)로 가로를 덮는다. 너비가 둘이면 큰 너비로 덮고, 남는 칸이 작은 너비 이하이면 작은 키트 1개로 마감한다(넘으면 큰 키트로 올림).
    - 설치 지그 CY-LJRNLS = S-Box 대수(이중화 제외). Deco Kit · 전원선 키트는 삼성 산출에 없다(null).
    - 예비 캐비닛은 삼성이 2.5% 올림(42대 2 · 81대 3 …)이지만, 이 도구는 5% 올림을 유지한다 **[확정 2026-12-19, 오너 결정 · DEC-264]**. 여유분을 넉넉히 두기 위한 의도된 차이다.
  - 견적: 가격표 `kits`(품번 → {cost, sell})가 있으면 06 견적에 키트 줄을 넣는다. 단가 없는 품번은 미설정(—). 전원선 키트는 제품 기본 포함이라 견적에도 07 스펙에도 넣지 않는다(DEC-265 · DEC-267). 수량 계산은 삼성 대조용으로만 남는다.
- ~~S-Box 대수~~ **[확정 2026-07-24]** 영역 타일 방식 `ceil(resW/3840) × ceil(resH/2160)`, 이중화 시 ×2. 데이터시트 확인: **SBB-CS4B = 모델코드 SBB-CS4BPGS**(동일 제품), 박스 최대 4K(3840×2160); **SBB-SNOWAAE**는 최대 8K이나 오너 결정으로 4K로 제한 운용 → 두 박스 공통 3840×2160. 삼성 검증: 42캐비닛(4480×2160) → 2대 일치. CS4B 호환 라인(MPF·IFR·IEA)에 용량 반영, 그 외(MMF 등)는 미상(null). *스페어 S-Box 규칙은 별도 미확정.*
- Jig 대수: MPF · MMF · IFR · IEA 확정(위 기구 키트 참조, MPF 42캐비닛 = 3).
- 회로 계산(110/208/230V, daisy chain): 미구현(후속).

### [확정 2026-07-23] 방향 A 채택 — 오너 승인
친구 DISPLAY FIT 비교(`docs/comparison-displayfit.md`) 후 오너가 **방향 A**(본 프로젝트 유지 + 좋은 아이디어 흡수)를 승인. 반영: (1) S-Box 산출 규칙 위와 같이 확정, (2) 데이터 신뢰도 `dataStatus` 3단계 도입, (3) 평균전력에 모델별 실측 typical 우선, (4) MP008F 검증 전력(122W/64W) 반영. **단위는 mm/meter만 사용(feet 미도입).** Q1(세로 충진)·Q2(범위)는 여전히 미확정.

## 5. 엣지케이스

- 공간이 캐비닛 1개보다 작음 → fits=false, 모든 총량 0/—
- weight/maxPower null → 중량·전력·발열은 null(가짜 숫자 금지), 기하 지표는 정상 산출
- 크기÷피치 ≠ 입력 해상도 → 정합성 경고 표시
- 매우 큰 배열(>2000캐비닛) → 미리보기 셀 렌더링 상한 적용(계산은 정확)
- manual 모드 cols/rows 0 또는 음수 → 0으로 clamp

## 6. 비기능 요구(NFR, 경량)

- 외부 런타임 의존성 0(브라우저 순수 ESM). 테스트는 Node 내장 `node:test`.
- 계산 엔진은 순수 함수(DOM/전역 상태 없음) — 테스트 가능성 최우선.
- 개인정보·자격증명 미저장. 모델 데이터는 JSON import/export로만 영속.

## 7. 비디오 프로세서 선정 (DEC-018, 오너 컨텍스트 문서 2026-09-12)

LED 산출 스펙(§3)과 사용자 요구를 받아 Analog Way / NovaStar / Colorlight 프로세서의 적합성을 판정·추천한다. **데이터는 `src/processors.js`(순수 스펙), 로직은 `engine.js`.** app.js는 계산하지 않는다.

### 7.1 데이터 스키마 (`processors.js`)
컨텍스트 문서 §9. 핵심: `inputs{maxIndependent2k,maxIndependent4k,…}`, `outputs{max2k,max4k,maxOutputBoards}`, `layers{model,…}`, `switching{…}`, `features{…}`, `control{…}`, `verification{status,sourceUrl,…}`.
- `layers.model`: `mixing_split`(Analog Way, 믹싱 vs 분할) · `per_output_card`(NovaStar, 카드당 레이어) · `global_window`(Colorlight X100 Pro, 윈도우 상한) · `screen_group`(Colorlight Universe, 전역+보드).

### 7.2 계산 규칙 (engine.js, 1:1 대응)
- `processorRequirements(config, opts)`: `required4kOutputs = ⌈resW/3840⌉×⌈resH/2160⌉`, `required2kOutputs = ⌈resW/1920⌉×⌈resH/1080⌉`. 사용자 입력(독립 입력 수·동시 레이어 수·필요 기능·운용 환경)을 요구사양으로 정규화.
- `validateProcessor(proc, req)`: 항목별 검사 → 종합 **PASS / CONDITIONAL / FAIL**. 검사 ok는 true/false/**null(사양 미확인)**.
- `validateOutputCardLayers(proc, req)`: `per_output_card`·`screen_group`에서 한 출력에 올라갈 최대 레이어(`req.maxLayersPerOutput`)를 카드/보드 용량과 비교.
- `rankProcessors(procs, req)`: 등급(권장/적합/조건부 적합/한계 구성/부적합) 매김·정렬. 동급이면 운용 환경 우선 제품군 → 4K 출력 여유 순.

### 7.3 불변 규칙
1. **독립 입력 ≠ 레이어 ≠ 윈도우 ≠ 출력** — 각각 별도 검사(문서 §4). 예: X100 Pro 7U는 윈도우 64여도 독립 4K 입력 상한은 8.
2. **True A/B가 필요하면 믹싱 레이어만 사용** — 분할 레이어로 대체 불가(문서 §12).
3. **NovaStar는 전체 레이어 합이 충분해도 특정 출력카드 한계를 넘으면 FAIL/조건부**(문서 §5.2).
4. **S-Box 이중화 ≠ 프로세서 출력 이중화** — required 출력을 자동으로 2배로 만들지 않음(문서 §13).
5. **확인되지 않은 값(null)은 임의 PASS 처리 금지** — 해당 검사는 null → 종합 CONDITIONAL, UI는 "확인 필요"(문서 §15).
6. **NovaStar 레이어 경계 걸침(cross-output) 이중 소모 — Colorlight는 아님** (이사 확인 2026-09-12, 문서 §5).
   - NovaStar H: 레이어(윈도우)가 출력카드 A·B 경계에 걸쳐 배치되면 **A·B 카드에서 각각 레이어 예산을 1개씩 소모**한다(한 레이어가 점유한 카드마다 비용을 더함: `occupiedOutputCardIds`). 따라서 실효 용량은 **배치 위치에 좌우**된다.
   - Colorlight(X100 Pro `global_window`·Universe `screen_group`): 전역 풀 방식이라 경계에 걸쳐도 **이중 소모 없음**(1회만 카운트). 여기선 독립 입력·윈도우 총량이 한계.
   - **현재 구현 상태:** 엔진은 "한 카드에 몰린 레이어" 예산(2K 환산 16)까지만 자동 검사(`outputCardUsage2kEq`). **경계 걸침 이중 소모는 레이어 배치도(어느 카드에 걸치는지) 입력이 필요**하므로 아직 자동 계산하지 않는다(→ 7.4 후속, P5-4). 기록만 반영(이사 지침: 지금은 메모).

### 7.4 미확정/후속
- NovaStar H·Colorlight의 모델별 슬롯·출력·독립입력 수는 공식 PDF 사양서 값 확인 필요(현재 null). 확보 시 `verification.status='official'`로 갱신.
- **레이어 배치도 입력(P5-4):** 각 레이어가 점유하는 출력카드 목록을 받아 NovaStar cross-output 이중 소모를 정밀 계산(위 규칙 6). Colorlight는 전역 1회 카운트. 엔진에 `perOutputCardDemand`(카드별 2K 환산 예산) 기반은 준비됨 — 배치도 UI/집계만 추가하면 됨.
- 후속: 운용 환경별 정밀 랭킹, 레이어 드래그 시뮬레이션 연동, 가격/가성비 랭킹, 견적 연동(DEC-017 로드맵).
