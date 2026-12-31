// app.js — UI controller. Pure calculation lives in engine.js; data in models.js.
import { computeConfig, computeQuote, etcItemAutoQty, etcItemApplies, cabinetResolution, DEFAULTS, spareRateForSeries, frameClearanceMm, ledPlacement, arrayRequirement, clearanceLoss, WATT_TO_BTU, SPARE_TIERS } from './engine.js?v=620';
import { nearLimitMm, nearSizeMm, VIEW_RULES } from './display-calc.js?v=620';
import { MODELS } from './models.js?v=620';
import { PROCESSORS } from './processor-data.js?v=276';
import { processorRequirements, inputsCapacity, outputCapacity, outputCapacity2k } from './processor-limits.js?v=276';
import { rankProcessors, validateBuild } from './processor-validator.js?v=276';
import { CONFIG_DEFAULTS, normalizeConfig, makeRecord, normalizeRecords, exportBundle, parseImport, mergeRecords, slimShareRecord, unslimShareRecord } from './config.js?v=620';
// ② LED 크기의 자동/직접 상태 규칙(PHASE 11-a). 순수 함수만 있다.
import { autoLedRequest, restoreLedSizeMode, ledFitProblem } from './led-request.js?v=620';
import { ledBdmVerdict, ledBdmLine } from './led-bdm.js?v=620';
import { recommendLedSize, farthestViewerMm, viewerRangeMm, recommendationUiState } from './led-recommend.js?v=620';
// LED 모델 · 픽셀 피치 추천(V2, PHASE 12-a 엔진 · 12-c 화면). 제안만 한다 — 선택 모델 · ② 칸 · 상태를 바꾸지 않는다.
import { recommendModel, nearestViewerMm } from './model-recommend.js?v=620';
import { modelRecommendationView, MODEL_REC_STATE } from './model-recommend-view.js?v=620';
import { listShared, uploadShared, deleteShared, listCases, addCases, deleteCase, updateCase } from './share-remote.js?v=276';
import { parseCasesText, normalizeDate } from './cases.js?v=276';
import { SIGNAGE_MODELS } from './signage-data.js?v=276';
import { docsFor, docViewUrl, ledSpecRows, DATA_STATUS_TEXT, isLockedDoc, DOC_LIBRARY, SIGNAGE_DOCS, DOC_KIND_LABEL } from './product-docs.js?v=620';
import { unlockBytes, WrongPasswordError } from './doc-lock.js?v=620';
// 3D(아이소메트릭) 미리보기 — 좌표·가구 배치·그리기. 계산(배열·스펙)은 engine.js 그대로 쓴다.
import { CUBE_VIEWS, DEFAULT_CUBE_VIEW, cubeView } from './scene3d.js?v=620';
import { ROOM_TYPES, DEFAULT_ROOM_TYPE, roomType, defaultOptions, normalizeOptions, autoDepthForType, layoutRoom, personSpot, optionsForDesign, auditoriumLedSize, designOptionDefaults, largeConfLayout,
} from './room-presets.js?v=620';
import { createViewerGL } from './render3d-gl.js?v=620';
import { buildGLModel, CAMERA_PRESETS, cameraPreset, defaultWalls, featureWallSide,
  COLUMN_DEFAULT, MAX_COLUMNS, columnLedConflicts } from './gl-model.js?v=620';
import { annotateSeatViews, GRADE_LABELS } from './viewangle.js?v=620';
import { normalizeDesign, designsFor } from './room-design.js?v=620';
import { FOV_RANGE, clampFov, EYE3D, clampEyeMm } from './gl-model.js?v=620';
import { seatKey, isSeatItem, removeSeats, reconcileSeatEdit, removedSeatCount } from './seat-edit.js?v=620';
import { sideMonitorLayout, normalizeInches, frontMonitorBoxes } from './monitors.js?v=620';
import { ledImageFit } from './led-image.js?v=620';
import { RENDER_MODES, DEFAULT_RENDER_MODE } from './render-mode.js?v=620';
import { signalFlowModel, signalFlowHtml } from './signal-flow.js?v=620';
import { steppedValue } from './num-step.js?v=620';
import { pickStep } from './step-pick.js?v=620';
import { readyMessage, designMessage, readQuoteMessage, buildQuoteDesign, buildQuoteQuantities, quoteProcessor, openedFromQuote, QUOTE_LOST, QUOTE_TIMEOUT_MS, QUOTE_NOTICE_MS } from './quote-link.js?v=620';   // 견적에 넣기(DEC-329)
import { slideSvgMarkup } from './screen-slides.js?v=620';   // 03 화면 콘텐츠(DEC-311)

// 가격표 출처(우선순위): ① 이 브라우저 저장값(localStorage, '가격표 불러오기'로 저장) →
//   ② prices.local.js(사내 로컬 실행 시). 가격은 저장소·공개웹에 없으며, 브라우저에만 저장된다.
//   공개 방문자는 저장값이 없어 06에 가격이 뜨지 않는다.
const PRICES_KEY = 'svtled_prices_v1';
let PRICES = null;
function readStoredPrices() { try { const s = localStorage.getItem(PRICES_KEY); return s ? JSON.parse(s) : null; } catch { return null; } }
PRICES = readStoredPrices();
if (!PRICES) { try { PRICES = (await import('./prices.local.js?v=182')).PRICES; } catch { PRICES = null; } }

// 사용자가 고른 가격표 파일(prices.local.js 등)을 읽어 브라우저에 저장한다. 파일은 업로드되지 않고 로컬에서만 처리.
async function importPriceFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    let prices = null;
    const trimmed = text.trim();
    if (trimmed.startsWith('{')) {
      prices = JSON.parse(trimmed);                    // 순수 JSON도 허용
    } else {
      const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
      try { prices = (await import(/* @vite-ignore */ url)).PRICES; } finally { URL.revokeObjectURL(url); }
    }
    if (!prices || typeof prices !== 'object' || !prices.panels) throw new Error('가격표 형식이 아닙니다(PRICES.panels 없음).');
    PRICES = prices;
    indirectDisabled = null;   // 새 가격표의 기본 on/off로 재초기화
    localStorage.setItem(PRICES_KEY, JSON.stringify(prices));
    renderAll();
    alert('가격표를 불러왔습니다. 이 브라우저에 저장되어 다음에 열 때도 자동으로 표시됩니다.');
  } catch (e) {
    alert('가격표 파일을 읽지 못했습니다.\nprices.local.js 파일이 맞는지 확인하세요.\n\n(' + e.message + ')');
  }
}
function clearStoredPrices() {
  if (!confirm('이 브라우저에 저장된 가격표를 삭제할까요? (파일 원본은 그대로 남습니다)')) return;
  localStorage.removeItem(PRICES_KEY); PRICES = null; indirectDisabled = null; renderAll();
}

// 간접비 항목 on/off 상태(화면 체크박스). null = 가격표 기준(enabled:false)으로 초기화 필요.
let indirectDisabled = null;
// 간접비 상세 펼침 상태(기본 닫힘). 재렌더 시에도 유지.
let indirectOpen = false;
// 기타 품목(배관 · 배선 등) 수량 — 품목 id → 수량. 비어 있으면 가격표의 defaultQty(DEC-273).
let etcQty = {};
function ensureIndirectDefaults() {
  if (indirectDisabled) return;
  indirectDisabled = new Set((PRICES?.indirect?.items || []).filter(i => i.enabled === false).map(i => i.name));
}

// Sales lines shown by default. Marketing name (label) -> internal series code.
const LINE_NAMES = { MP: 'MPF', MM: 'MMF', IF: 'IFR', IFM: 'IFR-M', IE: 'IEA', IEE: 'IEA-E' };
// 기본 노출 라인 + 기본 표시 순서 (IFR → IFR-M → IEA → IEA-E → MMF → MPF).
const SALES_LINES = ['IF', 'IFM', 'IE', 'IEE', 'MM', 'MP'];

// 기본 모델 목록: 라인을 SALES_LINES 순서로 배치한다. 같은 라인 내부(피치 순)와
// 사용자 커스텀 정렬(▲▼)·JSON 불러오기 순서는 stable sort 로 그대로 보존된다.
const lineRank = s => { const i = SALES_LINES.indexOf(s); return i < 0 ? SALES_LINES.length : i; };
const defaultModels = () => structuredClone(MODELS).sort((a, b) => lineRank(a.series) - lineRank(b.series));

// 앞으로 기본 선택 모델 = IFR-M(IF015R-M). 목록에 없으면 첫 모델로 대체.
const DEFAULT_MODEL_ID = 'IF015RM';
const pickDefaultId = list => (list.find(m => m.id === DEFAULT_MODEL_ID)?.id) ?? list[0]?.id ?? null;

let models = defaultModels();
let selectedId = pickDefaultId(models);
// 02 모델 목록의 '관리' 모드(DEC-222). 끄면 타일, 켜면 ▲▼ · 편집 · 삭제가 있는 줄 목록이다.
// 화면을 보는 방식일 뿐이라 저장하지 않는다 — 새로 열면 늘 타일로 시작한다.
let modelManage = false;
let mode = 'ledsize';  // 기본 = 자동 채움(LED 설치 크기, 비우면 벽면). 'manual' = 배열 직접 지정.
let editingId = null;
let signalMode = 'off'; // 'off' | 'fhd' | 'uhd' — signal-region overlay on the preview
// 사용자가 직접 선택한 CS4B 여부(비-MMF 모델용). MMF는 항상 CS4B 필수이므로 체크박스를 강제한다.
let userCS4B = false;
// 예비율 입력칸 자동 표시: 모델·공간에 맞는 예비 비율(%)을 자동 기입한다.
//   spareEdited=false → 자동(엔진은 시리즈 규칙 사용, 칸은 환산 %를 표시).
//   spareEdited=true  → 사용자가 직접 입력한 %가 우선.
let spareEdited = false;
let spareModelId = null;   // 모델 전환 감지(전환 시 자동 모드로 복귀)
// 삼성 판매 정책(2026-07-24): 앞으로 P0.8~P1.8 제품만 판매. 이 범위 밖은 기본 화면에서 숨김.
const MIN_PITCH = 0.8;
const MAX_PITCH = 1.8;
const pitchOk = m => m.pitch >= MIN_PITCH - 1e-9 && m.pitch <= MAX_PITCH + 1e-9;
// 화면 노출 대상: 판매범위(P0.8~1.8) 안이면서 단종이 아닌 모델, 또는 사용자가 라이브러리에서 불러온/직접 추가한 모델(_show).
//   단종(lifecycle 'discontinued')은 기본 목록에서 숨기고 '+ 기존 모델 추가'에서 불러올 수 있게 둔다(오너 2026-09-29).
const shown = m => (pitchOk(m) && m.lifecycle !== 'discontinued') || m._show === true;
let visibleLines = new Set(SALES_LINES);

const $ = s => document.querySelector(s);
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
// 벽면 크기 입력(#spaceW/#spaceH)은 m 단위로 받는다. 내부 계산·저장·공유는 모두 mm이므로 읽을 때 ×1000 환산.
//   (반대로 화면에 되쓸 때는 c.spaceW/1000 — applyConfig 참조.)
const spaceWmm = () => num($('#spaceW').value) * 1000;
const spaceHmm = () => num($('#spaceH').value) * 1000;
// 공간 깊이(앞뒤)는 3D 뷰에서만 쓴다. 비워두면 0 → 공간 타입별 자동값(autoDepthForType).
const spaceDmm = () => num($('#spaceD')?.value) * 1000;
const fmt = (n, d = 0) => (isFinite(n) && n != null) ? n.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
// 피치 표기: 최대 소수 2자리, 끝자리 0은 생략 (1.5→"1.5", 1.25→"1.25", 1.5625→"1.56").
const fmtPitch = p => (p != null && isFinite(p)) ? p.toLocaleString('ko-KR', { maximumFractionDigits: 2 }) : '—';
// mm → m 표기: 최대 소수 3자리, 끝자리 0은 생략 (3840→"3.84", 4000→"4").
const fmtMeters = mm => (isFinite(mm) ? (mm / 1000).toLocaleString('ko-KR', { maximumFractionDigits: 3 }) : '—');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uid = () => 'm' + Math.random().toString(36).slice(2, 8);

// Data-reliability badge (3 levels): verified / derived / needs-verification.
function statusBadge(m) {
  if (m.dataStatus === 'verified') return '<span class="chk">✓ 검증</span>';
  if (m.dataStatus === 'needs-verification') return '<span class="todo">확인 필요</span>';
  return '<span class="derived">파생</span>';
}
// 신규 운영 모델(lifecycle 'new', 통합 LED 사양서 기준) 표시 — 오너 선택 A안(2026-09-29).
const newBadge = m => m.lifecycle === 'new' ? '<span class="newTag">NEW</span>' : '';

function sboxText(v) { return v == null ? '—' : (v === 0 ? '내장' : fmt(v)); }

const lineLabel = s => LINE_NAMES[s] ?? (s || '기타');
// 모델명을 여러 표기로 인식한다: 제품코드(MM015F), 라인+코드(MMF015), 시리즈+코드(MM015) 등.
//   설치 사례에 사용자가 다양하게 적어도 실제 모델을 찾아내기 위함(대소문자·공백·기호 무시).
const normName = s => String(s ?? '').toUpperCase().replace(/[\s._\-]/g, '');
function findModelByName(raw) {
  const q0 = String(raw ?? '').trim(); if (!q0) return null;
  const q = normName(q0);
  const digits = m => (String(m.name).match(/\d+/) || [''])[0];
  // 1) 별칭 정확 일치: 제품코드(MM015F)·id·라인+코드(MMF015)·시리즈+코드(MM015)
  let m = models.find(mm => [mm.name, mm.id, lineLabel(mm.series) + digits(mm), mm.series + digits(mm)]
    .map(normName).includes(q));
  if (m) return m;
  // 2) 라인 + 피치 표기(예: "MMF P1.5", "IFR 1.5"): 라인 일치 후보 중 피치가 가장 가까운 모델.
  const pm = /(\d+(?:\.\d+)?)/.exec(q0);
  const letters = q.replace(/[^A-Z]/g, '').replace(/P$/, '');   // 숫자 제거→라인힌트, 끝의 P 제거
  if (pm && letters) {
    const pitch = parseFloat(pm[1]);
    const lineOk = mm => normName(lineLabel(mm.series)) === letters || normName(mm.series) === letters;
    let best = null, bd = Infinity;
    for (const mm of models) if (lineOk(mm)) { const d = Math.abs(mm.pitch - pitch); if (d < bd) { bd = d; best = mm; } }
    if (best && bd <= 0.2) return best;
  }
  return null;
}
function familiesInOrder() { const seen = []; for (const m of models) if (shown(m) && !seen.includes(m.series)) seen.push(m.series); return seen; }
const visibleModels = () => models.filter(m => visibleLines.has(m.series) && shown(m));
function ensureSelectionVisible() {
  const vis = visibleModels();
  if (!vis.some(m => m.id === selectedId)) selectedId = vis[0]?.id ?? null;
}

function renderFilters() {
  const el = $('#lineFilter'); if (!el) return;
  el.innerHTML = familiesInOrder().map(s => {
    const on = visibleLines.has(s);
    const n = models.filter(m => m.series === s && shown(m)).length;
    return `<label class="lineChip${on ? ' on' : ''}"><input type="checkbox" data-line="${esc(s)}"${on ? ' checked' : ''}/>${esc(lineLabel(s))}<span class="cnt">${n}</span></label>`;
  }).join('');
}

// 예비율(%) → 소수 비율. 자동 모드(미편집)면 null 반환 → 엔진이 시리즈 기본율 사용
// (IFR·IEA·MMF 5%, MPF 7%). 사용자가 직접 입력하면 그 비율이 우선.
function spareRateOpt() {
  if (!spareEdited) return null;
  const el = $('#spareRate');
  if (!el || el.value === '') return null;
  return Math.max(0, num(el.value)) / 100;
}

// 시리즈 기본 예비율(%). 칸에 자동 표시용. IFR·IEA·MMF 5% · MPF 7%.
function effectiveSparePct(m) {
  return +(spareRateForSeries(m.series) * 100).toFixed(2);
}

// 예비율 칸을 시리즈 기본율로 자동 채운다. 모델이 바뀌면 자동 모드로 복귀.
function syncSpareRate() {
  const el = $('#spareRate'); if (!el) return;
  const m = models.find(x => x.id === selectedId); if (!m) return;
  if (selectedId !== spareModelId) { spareEdited = false; spareModelId = selectedId; }
  if (!spareEdited) { el.value = String(effectiveSparePct(m)); el.placeholder = ''; }
}

// 선택 모델이 MMF면 CS4B 체크박스를 강제 체크+비활성(필수), 그 외에는 사용자 선택값을 따른다.
function syncCS4B() {
  const m = models.find(x => x.id === selectedId);
  const isMMF = m && m.series === 'MM';
  const cb = $('#useCS4B'); if (!cb) return;
  cb.checked = isMMF ? true : userCS4B;
  cb.disabled = !!isMMF;
  cb.closest('.checkline')?.classList.toggle('locked', !!isMMF);
}

// 예비 SBOX 수량(대). 빈칸이면 기본 1대, 값을 넣으면 그 수(0 이상 정수).
function sboxSparesOpt() {
  const el = $('#sboxSpare');
  if (!el || el.value === '') return 1;
  return Math.max(0, Math.floor(num(el.value)));
}

function opts() {
  const redundancy = $('#redundancy')?.checked ?? false;
  const cs4b = $('#useCS4B')?.checked ?? false;
  const gbicFB = $('#gbicFB')?.checked ?? false;
  const spareRate = spareRateOpt();
  const sboxSpares = sboxSparesOpt();
  const baseHeight = num($('#baseHeight')?.value);   // 바닥에서 LED 아래까지(mm)
  const common = { redundancy, cs4b, gbicFB, spareRate, sboxSpares, baseHeight };
  // 배열 직접 지정: 입력칸엔 요청값을 그대로 두되(확장 안내용), 계산·미리보기는 공간에 들어가는 최대치로 제한.
  if (mode === 'manual') { const f = ledManualFit(); return { mode: 'manual', cols: f ? f.cols : num($('#manCols').value), rows: f ? f.rows : num($('#manRows').value), ...common }; }
  // 자동 채움: ② LED 설치 크기(비우면 벽면 = 세로는 하단 높이 위)에 캐비닛을 채운다.
  const lw = num($('#ledW')?.value) || spaceWmm();
  const lh = num($('#ledH')?.value) || Math.max(0, spaceHmm() - baseHeight);
  return { mode: 'ledsize', ledW: lw, ledH: lh, ...common };
}

// ── 제품 정보 팝업(ⓘ) — 스펙 · 이미지 · 카탈로그·자료 · 출처 (오너 요청 2026-10-03, DEC-159) ──
//   스펙 수치는 models.js, 자료(PDF·공식 페이지·사진)는 product-docs.js 가 단일 출처다.
//   '지금 구성에서'는 engine.computeConfig 를 지금 입력으로 그대로 부른 값이다(새 공식 없음).
//   index.html 마크업을 건드리지 않게 동적으로 만든다(포트·이미지 팝업과 같은 방식).
const PD_TABS = [['spec', '스펙'], ['image', '이미지'], ['docs', '카탈로그 · 자료'], ['source', '출처']];
function cabinetSketch(m) {
  // 사진이 없을 때 — 캐비닛 가로·세로 비율대로 그린 그림(치수만 쓴다, 모양을 지어내지 않는다).
  const W = Number(m.cabW) || 16, H = Number(m.cabH) || 9, k = Math.min(240 / W, 150 / H);
  const w = W * k, h = H * k, x = (320 - w) / 2, y = (200 - h) / 2;
  return `<svg viewBox="0 0 320 220" class="pdSketch" role="img" aria-label="캐비닛 비율 그림">
    <rect x="${x + 10}" y="${y + 8}" width="${w}" height="${h}" rx="3" fill="#9aa5b6"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="url(#pdG)"/>
    <defs><linearGradient id="pdG" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#14254a"/><stop offset=".6" stop-color="#1f4c9c"/><stop offset="1" stop-color="#3e83e6"/></linearGradient></defs>
    <text x="${x + w / 2}" y="${y + h + 30}" text-anchor="middle" class="pdDim">${fmt(m.cabW, 1)} × ${fmt(m.cabH, 1)} mm</text></svg>`;
}
function pdDocList(d) {
  const docs = [['catalog', '제품가이드', d.catalog], ['datasheet', '데이터시트', d.datasheet], ['proposal', '제안서', d.proposal]]
    .filter(x => x[2]).map(([k, t, doc]) => [k, isLockedDoc(doc) ? `${t} 🔒` : t, doc]);
  return docs;
}

// ── 잠긴 자료(제품가이드 · 제안서) — 비밀번호를 넣은 브라우저 안에서만 풀어 보여 준다 (오너 지시 2026-10-04, DEC-163 · DEC-164) ──
//   파일은 암호화되어 있어(doc-lock.js) 주소를 알아도 읽을 수 없다. 비밀번호는 **이 페이지의 메모리에만** 두고
//   어디에도 저장하지 않는다 — 새로 고치거나 탭을 닫으면 다시 넣어야 한다.
let docPassword = null;
const docBlobUrls = new Map();     // 잠긴 파일 주소 → 풀어 둔 blob: 주소
/** 이 자료를 지금 열 수 있는 주소(쪽 포함). 잠겨 있고 아직 못 풀었으면 null. */
function docHref(d) {
  if (!d) return null;
  if (!isLockedDoc(d)) return docViewUrl(d);
  const u = docBlobUrls.get(d.file); if (!u) return null;
  const page = Math.max(1, Math.round(Number(d.page) || 1));
  return page > 1 ? `${u}#page=${page}` : u;
}
/** 내려받기 주소 — 잠긴 자료는 풀어 둔 PDF(blob:)를 내려받는다. */
const docDownloadHref = d => (!d ? null : isLockedDoc(d) ? (docBlobUrls.get(d.file) || null) : d.file);
const docDownloadName = d => (d && isLockedDoc(d) ? `${d.title || 'document'}.pdf` : '');
/** 잠긴 자료를 비밀번호로 푼다. 맞으면 그 비밀번호를 이 페이지 메모리에 기억해 다른 제안서도 바로 연다. */
async function unlockDoc(d, pw) {
  if (docBlobUrls.has(d.file)) return true;
  const res = await fetch(d.file);
  if (!res.ok) throw new Error(`자료를 불러오지 못했습니다 (${res.status})`);
  const plain = await unlockBytes(new Uint8Array(await res.arrayBuffer()), pw);
  docBlobUrls.set(d.file, URL.createObjectURL(new Blob([plain], { type: 'application/pdf' })));
  docPassword = pw;
  return true;
}
/** 잠금 화면(비밀번호 입력) — 제품 정보 팝업과 자료실이 같이 쓴다. */
function docLockForm(d, msg = '') {
  return `<form class="pdLock" data-doclock="${esc(d.file)}" autocomplete="off">
    <div class="pdLockIcon" aria-hidden="true">🔒</div>
    <p><b>${esc(d.title || '자료')}</b><br>삼성 제품가이드와 제안서는 비밀번호를 넣어야 열립니다.</p>
    <div class="pdLockRow"><input type="password" name="pw" placeholder="비밀번호" aria-label="자료 비밀번호" autocomplete="current-password" required>
      <button type="submit" class="pdBtn pri">열기</button></div>
    <div class="pdLockMsg" role="status">${esc(msg)}</div></form>`;
}
/** 화면 안의 잠금 화면 제출을 처리한다. 성공하면 rerender() 로 다시 그린다. */
function bindDocLock(root, rerender) {
  root.addEventListener('submit', async e => {
    const f = e.target.closest('form[data-doclock]'); if (!f) return;
    e.preventDefault();
    const d = [...DOC_LIBRARY.map(x => x.doc), ...Object.values(SIGNAGE_DOCS).map(x => x.manual),
      ...models.map(m => docsFor(m.id).proposal)].find(x => x && x.file === f.dataset.doclock);
    const msg = f.querySelector('.pdLockMsg'), btn = f.querySelector('button[type=submit]');
    if (!d) return;
    btn.disabled = true; msg.textContent = '여는 중…';
    try { await unlockDoc(d, f.elements.pw.value); rerender(); }
    catch (err) { msg.textContent = err instanceof WrongPasswordError ? '비밀번호가 맞지 않습니다.' : String(err.message || err); btn.disabled = false; f.elements.pw.select(); }
  });
}
/** 이미 비밀번호를 넣었다면 아직 안 푼 제안서를 조용히 풀고 다시 그린다. */
function autoUnlock(d, rerender) {
  if (!d || !isLockedDoc(d) || !docPassword || docBlobUrls.has(d.file)) return false;
  unlockDoc(d, docPassword).then(rerender, () => {});
  return true;
}
/** 자료 보기 영역 — 잠기지 않은 자료는 바로, 잠긴 자료는 풀었으면 보여 주고 아니면 잠금 화면. */
function docViewerHtml(d, label, rerender) {
  const href = docHref(d);
  if (!href) {
    if (autoUnlock(d, rerender)) return `<div class="pdEmpty"><p>자료를 여는 중…</p></div>`;
    return docLockForm(d);
  }
  return `<iframe class="pdFrame" src="${esc(href)}" title="${esc(label)}"></iframe>`;
}
function renderProductInfo(el, m, tab, docKey) {
  const d = docsFor(m.id);
  const docs = pdDocList(d);
  const cur = docs.find(x => x[0] === docKey) || docs[0] || null;
  el.dataset.doc = cur ? cur[0] : '';
  const st = DATA_STATUS_TEXT[m.dataStatus] || DATA_STATUS_TEXT['needs-verification'];
  const S = ledSpecRows(m);
  let body = '';
  if (tab === 'spec') {
    const r = computeConfig(m, spaceWmm(), spaceHmm(), opts());
    const now = r && r.total > 0
      ? `<div class="pdNow"><b>지금 구성에서</b> ${r.cols} × ${r.rows} = ${fmt(r.total)}장 (+ 예비 ${fmt(r.spares)}) · ${fmt(r.actualW / 1000, 3)} × ${fmt(r.actualH / 1000, 3)} m · ${fmt(r.resW)} × ${fmt(r.resH)} px`
        + `${r.maxW != null ? ` · 최대 ${fmt(r.maxW / 1000, 2)} kW` : ''}${r.sbox > 0 ? ` · S-Box ${fmt(r.sbox)}대 (+ 예비 ${fmt(r.sboxSpares)})` : ''}</div>` : '';
    body = `<div class="pdGrid"><div class="pdVisual">${d.images[0] ? `<img src="${esc(d.images[0].file)}" alt="${esc(m.name)} ${esc(d.images[0].label || '')}"/>` : cabinetSketch(m)}</div>
      <div><div class="pdKpi">${S.kpi.map(x => `<div><small>${esc(x.k)}</small><b>${esc(x.v)}</b></div>`).join('')}</div>
      <table class="pdTbl">${S.rows.map(x => `<tr><td>${esc(x.k)}</td><td>${esc(x.v)}</td></tr>`).join('')}</table>${now}</div></div>`;
  } else if (tab === 'image') {
    body = d.images.length
      ? `<div class="pdGallery">${d.images.map(im => `<figure><img src="${esc(im.file)}" alt="${esc(m.name)} ${esc(im.label || '')}"/><figcaption>${esc(im.label || '')}</figcaption></figure>`).join('')}</div>`
      : `<div class="pdEmpty">${cabinetSketch(m)}<p>아직 등록된 제품 사진이 없습니다. 지금은 캐비닛 치수 비율로 그린 그림을 보여 줍니다.</p></div>`;
  } else if (tab === 'docs') {
    body = cur
      ? `<div class="pdViewer"><div class="pdDocTabs">${docs.map(x => `<button type="button" class="tiny${x === cur ? ' on' : ''}" data-pddoc="${x[0]}">${esc(x[1])}</button>`).join('')}
          <span class="pdDocMeta">${esc(cur[2].title || cur[1])}${cur[2].edition ? ` · ${esc(cur[2].edition)}` : ''} · PDF</span></div>
          ${docViewerHtml(cur[2], `${m.name} ${cur[1]}`, () => renderProductInfo(el, m, 'docs', cur[0]))}
          ${cur[2].notice ? `<div class="pdNotice">※ ${esc(cur[2].notice)}</div>` : ''}</div>`
      : `<div class="pdEmpty"><p>아직 등록된 카탈로그·데이터시트가 없습니다.${d.officialUrl ? ' 아래 \'공식 페이지\'에서 제조사 자료를 볼 수 있습니다.' : ''}</p></div>`;
  } else {
    body = `<div class="pdSource"><p><b>${esc(st.label)}</b> — ${esc(st.text)}</p>
      <p>스펙 수치는 계산에 쓰는 모델 데이터와 같은 값입니다. 값이 없는 항목은 지어내지 않고 — 로 표시합니다.</p>
      ${d.officialUrl ? `<p>공식 페이지: <a href="${esc(d.officialUrl)}" target="_blank" rel="noopener">${esc(d.officialUrl)}</a></p>` : ''}</div>`;
  }
  const dlDoc = (tab === 'docs' && cur) ? cur : docs[0] || null;
  const btn = (on, html) => on ? html : html.replace('<a ', '<a aria-disabled="true" tabindex="-1" ').replace('class="pdBtn', 'class="pdBtn off');
  el.innerHTML = `<div class="pdCard" role="dialog" aria-modal="true" aria-label="${esc(m.name)} 제품 정보">
    <div class="pdHead"><div><span class="pdChip">${esc(lineLabel(m.series))}</span><span class="pdChip mute">${esc(m.category || '')}</span>
      <h3>${esc(m.name)} ${statusBadge(m)}${newBadge(m)}</h3>
      <div class="pdSub">${m.cabinetPart ? `부품 코드 ${esc(m.cabinetPart)}` : ''}${m.sbox ? ` · 컨트롤러 ${esc(m.sbox)}` : ''}</div></div>
      <button type="button" class="ppClose" data-pdclose aria-label="닫기">✕</button></div>
    <div class="pdTabs">${PD_TABS.map(([k, t]) => `<button type="button" class="pdTab${k === tab ? ' on' : ''}" data-pdtab="${k}">${t}</button>`).join('')}</div>
    <div class="pdBody">${body}</div>
    <div class="pdFoot"><div class="pdMeta">${docs.length ? docs.map(x => `${isLockedDoc(x[2]) ? '🔒' : '📄'} ${esc(x[2].title || x[1])}${x[2].edition ? ` · ${esc(x[2].edition)}` : ''}`).join('<br>') : '등록된 카탈로그 없음'}</div>
      <button type="button" class="pdBtn ghost" data-doclib>📚 제품 자료실</button>
      ${m.id !== selectedId ? `<button type="button" class="pdBtn" data-pdapply>이 모델로 계산</button>` : ''}
      ${btn(!!d.officialUrl, `<a class="pdBtn ghost" href="${esc(d.officialUrl || '#')}" target="_blank" rel="noopener">공식 페이지 ↗</a>`)}
      ${btn(!!docDownloadHref(dlDoc?.[2]), `<a class="pdBtn" href="${esc(docDownloadHref(dlDoc?.[2]) || '#')}" download="${esc(docDownloadName(dlDoc?.[2]))}">⬇ ${dlDoc ? esc(dlDoc[1]) : '카탈로그'} 다운로드</a>`)}
      ${tab === 'docs' && cur
        ? btn(!!docHref(cur[2]), `<a class="pdBtn" href="${esc(docHref(cur[2]) || '#')}" target="_blank" rel="noopener">새 창에서 열기 ↗</a>`)
        : `<button type="button" class="pdBtn pri${docs.length ? '' : ' off'}" data-pdtab="docs"${docs.length ? '' : ' disabled'}>카탈로그 바로 보기</button>`}
    </div></div>`;
}
function openProductInfo(id, tab = 'spec') {
  const m = models.find(x => x.id === id); if (!m) return;
  let el = $('#prodInfoPop');
  if (!el) {
    el = document.createElement('div'); el.id = 'prodInfoPop'; el.hidden = true; document.body.appendChild(el);
    el.addEventListener('click', e => {
      if (e.target === el || e.target.closest('[data-pdclose]')) { el.hidden = true; return; }
      if (e.target.closest('a[aria-disabled="true"]')) { e.preventDefault(); return; }
      const cur = models.find(x => x.id === el.dataset.mid); if (!cur) { el.hidden = true; return; }
      const t = e.target.closest('[data-pdtab]');
      if (t && !t.disabled) { renderProductInfo(el, cur, t.dataset.pdtab); return; }
      const dk = e.target.closest('[data-pddoc]');
      if (dk) { renderProductInfo(el, cur, 'docs', dk.dataset.pddoc); return; }
      if (e.target.closest('[data-pdapply]')) { el.hidden = true; selectedId = cur.id; svCode = null; renderAll(); syncSignageCard(); }
      if (e.target.closest('[data-doclib]')) { el.hidden = true; openDocLibrary(); }
    });
    bindDocLock(el, () => { const cur = models.find(x => x.id === el.dataset.mid); if (cur && !el.hidden) renderProductInfo(el, cur, 'docs', el.dataset.doc); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden) el.hidden = true; });
  }
  el.dataset.mid = id;
  renderProductInfo(el, m, tab);
  el.hidden = false;
}

// ── 제품 자료실 — 올린 자료 전부(LED · LCD 제품가이드 · 제안서). 전부 비밀번호로 연다 (DEC-163 · DEC-164) ──
//   LCD 사이니지 제품가이드는 아직 모델별 팝업(2단계)이 없어 여기서 연다. 사이니지를 고른 상태면 그 모델이 실린 쪽부터 연다.
function renderDocLibrary(el, file) {
  const groups = ['LED', 'LCD'];
  const sel = DOC_LIBRARY.find(x => x.doc.file === file) || null;
  const svDoc = svCode && SIGNAGE_DOCS[svCode] ? SIGNAGE_DOCS[svCode].manual : null;
  const view = sel ? (svDoc && svDoc.file === sel.doc.file ? svDoc : sel.doc) : null;   // 고른 사이니지 모델의 쪽
  const row = x => `<button type="button" class="pdLibRow${sel === x ? ' on' : ''}" data-doclibopen="${esc(x.doc.file)}">
      <span class="pdLibIco" aria-hidden="true">${isLockedDoc(x.doc) ? '🔒' : '📄'}</span>
      <span class="pdLibTxt"><b>${esc(x.doc.title)}</b><small>${esc(x.for)} · ${x.doc.pages}쪽 · ${esc(DOC_KIND_LABEL[x.doc.kind] || '자료')}${isLockedDoc(x.doc) ? '(비밀번호)' : ''}</small></span></button>`;
  const body = view
    ? `<div class="pdViewer"><div class="pdDocTabs"><button type="button" class="tiny" data-doclibopen="">← 목록</button>
        <span class="pdDocMeta">${esc(view.title)}${view.page > 1 ? ` · ${view.page}쪽부터` : ''} · PDF</span></div>
        ${docViewerHtml(view, view.title, () => renderDocLibrary(el, file))}
        ${view.notice ? `<div class="pdNotice">※ ${esc(view.notice)}</div>` : ''}</div>`
    : groups.map(g => `<h4 class="pdLibGroup">${g === 'LED' ? 'LED 사이니지' : 'LCD 사이니지'}</h4>
        <div class="pdLibList">${DOC_LIBRARY.filter(x => x.group === g).map(row).join('')}</div>`).join('')
      + `<p class="pdNotice">🔒 비밀번호를 한 번 넣으면 이 탭을 닫거나 새로 고칠 때까지 다시 묻지 않습니다. 비밀번호는 어디에도 저장하지 않습니다.</p>`;
  const dl = view ? docDownloadHref(view) : null;
  el.dataset.file = file || '';
  el.innerHTML = `<div class="pdCard" role="dialog" aria-modal="true" aria-label="제품 자료실">
    <div class="pdHead"><div><span class="pdChip">자료</span><h3>제품 자료실</h3>
      <div class="pdSub">삼성 LED · LCD 사이니지 제품가이드와 제안서</div></div>
      <button type="button" class="ppClose" data-pdclose aria-label="닫기">✕</button></div>
    <div class="pdBody">${body}</div>
    ${view ? `<div class="pdFoot"><div class="pdMeta">${isLockedDoc(view) ? '🔒' : '📄'} ${esc(DOC_KIND_LABEL[view.kind] || '자료')}</div>
      <a class="pdBtn${dl ? '' : ' off'}" href="${esc(dl || '#')}" download="${esc(docDownloadName(view))}"${dl ? '' : ' aria-disabled="true" tabindex="-1"'}>⬇ 다운로드</a>
      <a class="pdBtn${docHref(view) ? '' : ' off'}" href="${esc(docHref(view) || '#')}" target="_blank" rel="noopener"${docHref(view) ? '' : ' aria-disabled="true" tabindex="-1"'}>새 창에서 열기 ↗</a></div>` : ''}
  </div>`;
}
function openDocLibrary(file = null) {
  let el = $('#docLibPop');
  if (!el) {
    el = document.createElement('div'); el.id = 'docLibPop'; el.hidden = true; document.body.appendChild(el);
    el.addEventListener('click', e => {
      if (e.target === el || e.target.closest('[data-pdclose]')) { el.hidden = true; return; }
      if (e.target.closest('a[aria-disabled="true"]')) { e.preventDefault(); return; }
      const o = e.target.closest('[data-doclibopen]');
      if (o) renderDocLibrary(el, o.dataset.doclibopen || null);
    });
    bindDocLock(el, () => { if (!el.hidden) renderDocLibrary(el, el.dataset.file || null); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden) el.hidden = true; });
  }
  renderDocLibrary(el, file);
  el.hidden = false;
}
/** 사이니지 칸에 '자료' 버튼을 붙인다(마크업은 건드리지 않는다). 고른 모델이 있으면 그 제품가이드의 해당 쪽을 연다. */
function mountSignageDocsButton() {
  const anchor = $('#svPickVideoWall'); if (!anchor || $('#svDocsBtn')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'svDocsBtn'; b.className = 'tiny ghost'; b.textContent = '📄 자료';
  b.title = 'LCD 사이니지 제품가이드 · 제안서';
  b.addEventListener('click', () => openDocLibrary(svCode && SIGNAGE_DOCS[svCode] ? SIGNAGE_DOCS[svCode].manual.file : null));
  anchor.after(b);
}

// 타일에 쓰는 캐비닛 치수 — 끝자리 0은 생략한다(960.0 → "960", 337.5 는 그대로).
const fmtDim = n => (n != null && isFinite(n)) ? n.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) : '—';

function renderModelList() {
  const el = $('#modelList'); el.innerHTML = '';
  el.classList.toggle('manage', modelManage);
  const vis = visibleModels();
  if (vis.length === 0) { el.innerHTML = '<div class="previewEmpty">표시할 라인이 없습니다. 위에서 제품 라인을 선택하세요.</div>'; return; }
  vis.forEach((m, i) => {
    const row = document.createElement('div');
    row.dataset.id = m.id;
    row.className = 'modelRow' + ((!svCode && m.id === selectedId) ? ' sel' : '');   // 사이니지 모드면 LED 선택 하이라이트 해제
    row.title = `${m.name} — 클릭하여 이 모델 적용`;
    row.innerHTML = `
      <div class="mvcol">
        <button class="tiny ghost mv" data-act="up" data-id="${m.id}" title="위로"${i === 0 ? ' disabled' : ''}>▲</button>
        <button class="tiny ghost mv" data-act="down" data-id="${m.id}" title="아래로"${i === vis.length - 1 ? ' disabled' : ''}>▼</button>
      </div>
      <div class="minfo">
        <div class="mpitch">P${fmtPitch(m.pitch)}<span class="mline">${esc(lineLabel(m.series))}</span></div>
        <div class="mname"><span class="mtxt">${esc(m.name)}</span> ${statusBadge(m)}${newBadge(m)}<button type="button" class="infoBtn" data-act="info" data-id="${m.id}" title="제품 정보 · 카탈로그" aria-label="${esc(m.name)} 제품 정보">i</button></div>
        <div class="mmeta">${esc(lineLabel(m.series))} · ${fmt(m.cabW,1)}×${fmt(m.cabH,1)}mm · P${fmtPitch(m.pitch)}</div>
        <div class="msize">${fmtDim(m.cabW)}×${fmtDim(m.cabH)}mm</div>
      </div>
      <div class="acts">
        <button class="tiny ghost" data-act="edit" data-id="${m.id}">편집</button>
        <button class="tiny ghost danger" data-act="del" data-id="${m.id}">삭제</button>
      </div>`;
    el.appendChild(row);
  });
}

// Reorder within the visible list; reflected in the master models[] array.
// Order persists via 데이터 저장/불러오기(JSON) — consistent with the rest of the library.
function moveModel(id, dir) {
  const vis = visibleModels();
  const vi = vis.findIndex(m => m.id === id), tj = vi + dir;
  if (vi < 0 || tj < 0 || tj >= vis.length) return;
  const a = models.indexOf(vis[vi]), b = models.indexOf(vis[tj]);
  [models[a], models[b]] = [models[b], models[a]];
  renderAll();
}

// 03 미리보기 표시 토글(사람/눈높이선/바닥 그리드/치수). 기본 전부 켜짐.
const pvShow = { person: true, eye: true, grid: true, dims: true, cellgrid: true, handle: true };

// ── 3D(아이소메트릭) 뷰 상태 ────────────────────────────────────────────────
//   pvView   : '2d' = 기존 정면 뷰, '3d' = 큐브 시점 아이소메트릭 뷰
//   roomTypeId/roomOpts : 공간 타입(회의실·강의실·강당·상황실)과 그 옵션(테이블 모양·좌석 수 등)
//   pv3dShow : 3D 뷰 전용 표시 토글
let pvView = '2d';
let roomTypeId = DEFAULT_ROOM_TYPE;
let roomOpts = defaultOptions(DEFAULT_ROOM_TYPE);
// 공간 디자인(대기업 회의실·임원 회의실·대회의실). **이 변수 하나가 유일한 출처다**(오너 지침 §3) —
//   배치·가구·마감·조명·화각이 전부 여기서 갈라진다. 렌더러가 화면 값을 직접 읽지 않는다.
//   값이 없거나 그 용도에 없는 디자인이면 normalizeDesign()이 **그 용도의 기본 디자인**으로 떨어뜨린다.
let designId = normalizeDesign(undefined, DEFAULT_ROOM_TYPE);
let cubeViewId = DEFAULT_CUBE_VIEW;   // (구 Canvas 뷰의 시점 id — 구성 저장 호환용으로만 남긴다)
// 3D 미리보기를 열 때의 기본 시점. 눈높이 '실내'는 위아래 회전 한계에 붙어 있어
//   위로 기울이기가 막힌다(오너 요청 2026-09-22). '정면'은 위·아래 양방향으로 조작되므로
//   미리보기 시작 시점만 정면으로 연다. 공용 기본값(DEFAULT_PRESET)·리셋·다른 공간은 그대로 둔다.
const PREVIEW_DEFAULT_PRESET = 'front';
let presetId = PREVIEW_DEFAULT_PRESET;   // 3D 카메라 시점 프리셋
let customViews = [];                 // 사용자가 저장한 시점(구성과 함께 저장된다)
let viewEditMode = false;             // 시점 편집 모드 — 켜면 '+'(저장)와 '×'(삭제)가 보인다
// 시점 옵션 — 화각(도)과 평면도 원근 여부. 3D 뷰 전용이라 구성 저장에는 넣지 않는다.
// eye = 정면·좌우 코너의 카메라 눈높이(mm). 기본은 앉은 눈높이(오너 2026-10-20). null = 시점마다 정한 높이.
let view3dOpts = { fov: FOV_RANGE.default, topPerspective: true, eye: CONFIG_DEFAULTS.eye3d };
// 표현 방식 — '심플'(평평한 다이어그램)과 '실사'(그림자·재질) 중 하나. 형상·치수는 같다.
let render3dMode = DEFAULT_RENDER_MODE;
const pv3dShow = {
  person: true, dims: true, grid: true, accentWall: true, ceiling: false, viewAngle: false,
  seats: true, desks: true,   // 좌석 · 책상(테이블) 그림 표시 — 끄면 그림에서만 뺀다(오너 2026-10-01)
  // 벽 4면을 각각 켜고 끈다. 기본은 LED 벽 + 그 공간의 포인트 벽 2면(대부분 오른쪽, 상황실은 왼쪽) —
  //   카메라 쪽 벽이 없어야 방 안이 들여다보인다(컷어웨이). 기본값은 gl-model.defaultWalls 한 곳에서 정한다.
  walls: defaultWalls(designId),
};
// 디자인이 바뀌어 기본 옆벽 쪽이 달라질 때만 벽 토글을 그 기본값으로 되돌린다
//   (같은 쪽이면 사용자가 눌러 둔 벽을 그대로 둔다).
// 그 디자인의 기본 배치(대회의실 = 곡선 4줄)를 **고르는 순간에만** 옵션에 넣는다(DEC-317).
function applyDesignDefaults(prevDesign) {
  if (designId === prevDesign) return;
  roomOpts = normalizeOptions(roomTypeId, { ...roomOpts, ...designOptionDefaults(designId) });
}
function syncWallsToDesign(prevDesign, force = false) {
  if (!force && featureWallSide(prevDesign) === featureWallSide(designId)) return;
  pv3dShow.walls = defaultWalls(designId);
  for (const b of document.querySelectorAll('button[data-t3dwall]')) b.classList.toggle('on', !!pv3dShow.walls[b.dataset.t3dwall]);
}
// 벽에 붙은 기둥 목록 [{ wall, pos, w, d }](mm). 구성과 함께 저장한다(현장 조건이므로).
let columns3d = [];
// 벽 두께(mm) — 3D 패널이 만들어지기 전에 불러온 구성 값도 여기 담아 둔다.
const wallThk3d = {};
// LED 가로 위치 — 앞벽 가운데에서 몇 mm(+ = 오른쪽). 구성과 함께 저장한다. 자리 계산은 engine.ledPlacement.
let ledOffsetX = CONFIG_DEFAULTS.ledOffsetX;
// 3D 에서 지운 의자(오너 요청 2026-10-19). sig = 그때의 의자 배치 지문 — 배치가 새로 만들어지면 기록을 버린다.
//   구성과 함께 저장한다. 고르기(seatSel)는 화면 상태라 저장하지 않는다.
let seatEdit = { sig: null, removed: [] };
let seatSel = new Set();
let seatItemsByKey = new Map();   // 지금 그려진 의자(열쇠 → 항목) — 고리 위치와 고르기 판정에 쓴다
// 마지막으로 그린 LED 가로 범위(mm) — 새 기둥을 LED 옆에 세울 때만 쓴다.
let lastLedBox = null;
let viewer3d = null;   // createViewerGL() 인스턴스(3D 뷰를 처음 열 때 만든다)
let gl3dFailed = false;   // WebGL을 쓸 수 없는 환경인지(한 번 실패하면 다시 시도하지 않는다)
// 사람(스케일 기준 인물): 실사 사진(연예인, 실제 키) + 의상형 실루엣(남/여, 회색 PNG).
//   hMM=키(mm, 실제 인물 키). 모두 photo=내장 이미지(img/people/<file>). 커스텀 업로드 시 그 항목만 대체(세션 한정).
//   같은 인물의 다른 의상은 별도 항목이되 personId 공유, variantId로 구분(이사 지침 2026-09-15).
//   이미지는 인물 실제 영역(머리~발끝)으로 크롭된 투명 PNG → 키 스케일링이 실제 신장과 일치, 발끝=무대 바닥.
//   실루엣도 회색/투명 원본 그대로 사용(재색칠·추가 opacity 금지). 남 173 / 여 160cm 기준.
const PEOPLE = {
  // ── 실사 인물 ──
  'go-youn-jung_01':   { label: '고윤정 · 연두 가디건',   kind: 'photo', hMM: 1630, personId: 'go-youn-jung',   variantId: '01', file: 'go-youn-jung_01.png' },
  'go-youn-jung_02':   { label: '고윤정 · 반팔/치마',     kind: 'photo', hMM: 1630, personId: 'go-youn-jung',   variantId: '02', file: 'go-youn-jung_02.png' },
  'park-bo-gum_01':    { label: '박보검 · 베이지 재킷',   kind: 'photo', hMM: 1820, personId: 'park-bo-gum',    variantId: '01', file: 'park-bo-gum_01.png' },
  'byeon-woo-seok_01': { label: '변우석 · 화이트 턱시도', kind: 'photo', hMM: 1890, personId: 'byeon-woo-seok', variantId: '01', file: 'byeon-woo-seok_01.png' },
  'o-se-hun_01':       { label: '오세훈 · 아이보리 니트', kind: 'photo', hMM: 1830, personId: 'o-se-hun',       variantId: '01', file: 'o-se-hun_01.png' },
  'o-se-hun_02':       { label: '오세훈 · 회색 정장',     kind: 'photo', hMM: 1830, personId: 'o-se-hun',       variantId: '02', file: 'o-se-hun_02.png' },
  // ── 의상형 실루엣(남 173 / 여 160cm) ──
  'silhouette-male-01':   { label: '남성 · 캐주얼 정장',   kind: 'photo', hMM: 1730, personId: 'silhouette-male',   variantId: '01', file: 'silhouette-male-01.png' },
  'silhouette-male-02':   { label: '남성 · 캐주얼',        kind: 'photo', hMM: 1730, personId: 'silhouette-male',   variantId: '02', file: 'silhouette-male-02.png' },
  'silhouette-male-03':   { label: '남성 · 비즈니스 정장', kind: 'photo', hMM: 1730, personId: 'silhouette-male',   variantId: '03', file: 'silhouette-male-03.png' },
  'silhouette-female-01': { label: '여성 · 가디건',        kind: 'photo', hMM: 1600, personId: 'silhouette-female', variantId: '01', file: 'silhouette-female-01.png' },
  'silhouette-female-02': { label: '여성 · 캐주얼',        kind: 'photo', hMM: 1600, personId: 'silhouette-female', variantId: '02', file: 'silhouette-female-02.png' },
  'silhouette-female-03': { label: '여성 · 비즈니스 정장', kind: 'photo', hMM: 1600, personId: 'silhouette-female', variantId: '03', file: 'silhouette-female-03.png' },
  // ── 앉은 뒷모습(DEC-218) — 화면을 바라보는 관객. 눈높이 1.2 m · 머리 꼭대기 1.32 m(hMM)까지 의자 포함.
  //   정면 뷰 전용: LED 가운데 앞에 앉힌다. 3D 뷰는 서 있는 판으로 세우므로 목록에서 빼고 기본 인물을 쓴다.
  //   반투명은 이미지 자체에 들어 있다(화면에서 opacity 를 더하지 않는다 — 위 실루엣 규칙과 같음).
  'seated-back-01':       { label: '앉은 뒷모습 · 눈높이 1.2 m', kind: 'photo', hMM: 1320, personId: 'seated-back', variantId: '01', file: 'seated-back-01.png', seated: true },
};
// 기본 인물 — 처음 열었을 때 정면 뷰와 3D 뷰에 서는 사람(DEC-237: 남성 · 캐주얼 정장, 173 cm 실루엣).
//   앉은 뒷모습은 3D 에 세우지 않으므로 3D 뷰에서는 이 기본 인물로 바꾼다(정면 뷰 선택값은 그대로 둔다).
const PERSON_DEFAULT = 'silhouette-male-01';
const person3dKey = () => (PEOPLE[pvPerson] && !PEOPLE[pvPerson].seated) ? pvPerson : PERSON_DEFAULT;
let pvPerson = PERSON_DEFAULT;     // 현재 선택 인물 키(PEOPLE의 키). 저장하지 않으므로 새로 열면 기본 인물이다.
const pvPersonImg = {};            // 커스텀 업로드(키=인물키) dataURL. 있으면 내장 이미지 대신 사용(세션 한정).
// 내장 이미지 경로. photo 항목은 file 필드 사용. 이미지 로드 실패는 콘솔에 파일명 명시(조용한 대체 금지).
const personBuiltinSrc = p => `img/people/${(PEOPLE[p] && PEOPLE[p].file) || p + '.png'}`;
let pvImage = null;    // LED 화면에 넣을 이미지(data URL). 세션 한정(구성 저장엔 미포함).
// LED 화면 콘텐츠(DEC-311) — 'none' 이면 지금처럼 파란 빛. 장표는 디스플레이 계산기 · 기술 자료와 같은 정의(screen-slides.js)를
//   LED 실제 크기 비율로 그린 SVG 다. 직접 넣은 이미지(pvImage)가 있으면 그것이 먼저다. 세션 한정.
let pvContent = 'none';
const pvContentCache = new Map();
function pvContentSrc(aspect) {
  if (pvContent === 'none' || !(aspect > 0)) return null;
  const key = `${pvContent}@${aspect.toFixed(4)}`;
  if (!pvContentCache.has(key)) {
    const svg = slideSvgMarkup(pvContent, aspect, 1080);
    if (pvContentCache.size > 24) pvContentCache.clear();
    pvContentCache.set(key, svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : null);
  }
  return pvContentCache.get(key);
}
// 인쇄용 정면 뷰 이미지(아래 '정면 뷰 PNG 저장' 절 참조). gen 은 화면이 다시 그려질 때마다 1씩 늘어,
//   이전 화면으로 만든 캡처가 늦게 끝나도 버리게 한다.
const pvPrint = { gen: 0, timer: 0, url: '' };
let pvImgAspect = null; // 이미지 가로/세로 비(로드 시 계산).
let pvImgMode = 'width'; // 'width'=가로 고정(가로 꽉·상하 이동) / 'height'=세로 고정(세로 꽉·좌우 이동).
let pvImgPanY = 0.5;    // 세로 넘침 시 크롭 위치(0=위, 1=아래) — 가로 고정 모드.
let pvImgPanX = 0.5;    // 가로 넘침 시 크롭 위치(0=좌, 1=우) — 세로 고정 모드.
let pvLedGeom = null;   // 최근 렌더 LED 로컬 px {mode, lw, lh, iw, ih, range} — 드래그 팬 계산용.
let pvHeightDrag = null; // ↕ 손잡이 드래그용 {pxPerMm, maxBaseMM} — renderPreview가 매번 갱신.
let svCode = null;      // 03 미리보기에 표시할 사이니지 modelCode(있으면 LED 대신 사이니지 방을 그림). null=LED.
let svPortrait = false; // 단독형 사이니지 세로(90° 회전) 설치 여부(이사 요청 2026-09-15). 비디오월엔 미적용.
let syncSignageCard = () => {};   // 10 사이니지 카드 재렌더(setupSignage에서 실제 함수로 대입).
// 현재 03 미리보기에 비디오월이 선택돼 있는지(패널 격자 필수 판정 등에 사용).
function vwSelected() {
  if (!svCode) return false;
  const m = SIGNAGE_MODELS.find(x => x.modelCode === svCode);
  return !!m && m.category === 'video_wall';
}
// 단독형 사이니지 대수(나란히, 1~4대) — 오너 요청 2026-12-17('115인치 2대, LED 없이 모니터만').
//   가로로 나란히 놓고, 화면 사이는 **좌우 5mm** 띄운다(오너 지시 2026-12-17 '모니터 좌우간 5mm 띄울거야').
//   비디오월에는 쓰지 않는다(비디오월은 지금처럼 맞붙인다).
const SV_COUNT_MAX = 4;
const SV_STANDALONE_GAP_MM = 5;
function svStandaloneCount() {
  return Math.max(1, Math.min(SV_COUNT_MAX, Math.floor(num($('#svCount')?.value) || 1)));
}
// 단독형 여러 대의 **양 끝 화면 모델**(오너 요청 2026-12-18 '[98" | 115" | 98"]'). 빈 값 = 가운데와 같음.
//   2대 이상일 때만 쓴다 — 2대면 두 대가 곧 왼쪽 끝 · 오른쪽 끝이다.
function svEndModels() {
  const pick = id => {
    const v = $(id)?.value || '';
    return v ? (SIGNAGE_MODELS.find(x => x.modelCode === v && x.category === 'standalone_signage') || null) : null;
  };
  return { left: pick('#svLeftModel'), right: pick('#svRightModel') };
}
/** 화면 구성 글자 — 'QM98C 2대 + QH115FX 1대'(왼쪽부터 처음 나온 순서). */
function svComposition(units) {
  const cnt = new Map();
  for (const u of units || []) cnt.set(u.m.model || u.m.modelCode, (cnt.get(u.m.model || u.m.modelCode) || 0) + 1);
  return [...cnt].map(([k, v]) => `${k} ${v}대`).join(' + ');
}
/** 모델명에서 인치(QH115FX → 115). 없으면 화면 cm → 인치. 표시 전용. */
function svInchOf(m) {
  if (m.model && /(\d+)/.test(m.model)) return parseInt(m.model.match(/(\d+)/)[1], 10);
  return m.display?.screenSizeCm != null ? Math.round(m.display.screenSizeCm / 2.54) : null;
}
// 화면 사이 이음선(베젤 격자)을 늘 보여야 하는가 — 비디오월이거나, 단독형을 2대 이상 나란히 놓았을 때.
function svSeamsRequired() {
  if (vwSelected()) return true;
  const f = svCode ? computeSvFit() : null;
  return !!f && !f.isVW && f.N > 1;
}

// 배열을 공간 밖으로 넓혀 확장할 때 확보할 좌우 여백(각 변, mm). 이사 요청 2026-09-14: 좌우 500~600mm 고정.
const EXPAND_SIDE_MARGIN_MM = 500;
const LED_EXPAND_BOTTOM_MM = 800;   // LED 배열 직접 지정 확장 시 하단(바닥~디스플레이) 높이 = 800mm 고정(이사 요청 2026-09-15, 기존 500)
const LED_EXPAND_TOP_MM = 100;      // 상단(디스플레이 위~공간 위) 여백

// 사이니지 배치 계산(공용): 요청 장수(reqN×reqM)를 공간 안에 들어가는 최대치(N×M)로 자동 제한하고,
//   요청대로 두려면 필요한 공간(needW×needH mm, 좌우 여백 고정·화면 하단 높이 유지)을 함께 돌려준다.
//   renderPreview(3D 배치)와 사이니지 요약(안내·확장 버튼)이 같은 값을 쓰도록 한 곳에서 계산한다.
function computeSvFit() {
  const m = svCode ? SIGNAGE_MODELS.find(x => x.modelCode === svCode) : null;
  if (!m) return null;
  const isVW = m.category === 'video_wall';
  // 세로 설치(svPortrait): 패널 가로·세로를 맞바꿔 90° 회전 표시(이사 요청 2026-09-15).
  //   단독형·비디오월 모두 적용(비디오월은 각 패널이 세로로 회전, 배열 N×M은 그대로).
  const portrait = svPortrait;
  const pw = portrait ? m.physical.heightMm : m.physical.widthMm;
  const ph = portrait ? m.physical.widthMm : m.physical.heightMm;
  const bh = Math.max(0, num($('#baseHeight')?.value));
  const reqN = isVW ? Math.max(1, Math.min(30, Math.floor(num($('#svCols')?.value) || 1))) : svStandaloneCount();
  const reqM = isVW ? Math.max(1, Math.min(30, Math.floor(num($('#svRows')?.value) || 1))) : 1;
  if (pw == null || ph == null) return { m, isVW, pw: null, ph: null, reqN, reqM, N: reqN, M: reqM, over: false };
  const sW = spaceWmm(), sH = spaceHmm();
  // 단독형 여러 대는 화면 사이를 gap 만큼 띄운다 — N대 폭 = N × pw + (N − 1) × gap.
  const gap = isVW ? 0 : SV_STANDALONE_GAP_MM;
  const maxN = Math.floor((sW + gap) / (pw + gap)), maxM = Math.floor(Math.max(0, sH - bh) / ph);
  // 단독형도 대수(reqN)만큼 가로로 나란히 놓는다 — 1대면 지금까지와 같다(언제나 1장 표시, 넘침 판정 없음).
  const N = Math.min(reqN, Math.max(1, maxN));   // 최소 1장은 표시(패널이 공간보다 커도)
  const M = isVW ? Math.min(reqM, Math.max(1, maxM)) : 1;
  const over = isVW ? (N < reqN || M < reqM || maxN < 1 || maxM < 1)   // 패널 1장도 안 들어가는 경우 포함
    : (reqN > 1 && (N < reqN || maxN < 1));                            // 단독형 여러 대: 벽 폭이 모자랄 때만
  let needW = reqN * pw + (reqN - 1) * gap + 2 * EXPAND_SIDE_MARGIN_MM;   // 좌우 여백 고정
  let needH = bh + reqM * ph;                              // 화면 하단 높이(bh)는 그대로 유지, 위로만 확장
  if (isVW) return { m, isVW, pw, ph, gap, reqN, reqM, N, M, maxN, maxM, over, needW, needH, bh };
  // ── 단독형: 화면 하나하나(units). 양 끝을 다른 모델로 고를 수 있다(DEC-204) ──
  //   고르지 않았으면 모든 화면이 같은 모델이라 위 셈(N · over · needW · needH)과 결과가 같다.
  const ends = svEndModels();
  const sizeOf = um => {
    const w = portrait ? um.physical.heightMm : um.physical.widthMm;
    const h = portrait ? um.physical.widthMm : um.physical.heightMm;
    return (w == null || h == null) ? null : { w, h };
  };
  const modelsFor = n => Array.from({ length: n }, (_, i) =>
    (n >= 2 && i === 0 && ends.left) ? ends.left : (n >= 2 && i === n - 1 && ends.right) ? ends.right : m);
  const rowOf = n => {
    const ms = modelsFor(n), sz = ms.map(sizeOf);
    if (sz.some(z => !z)) return null;
    const w = sz.reduce((a, z) => a + z.w, 0) + (n - 1) * gap, h = Math.max(...sz.map(z => z.h));
    return { ms, sz, w, h };
  };
  if (!ends.left && !ends.right) {
    const row = rowOf(N);
    return { m, isVW, pw, ph, gap, reqN, reqM, N, M, maxN, maxM, over, needW, needH, bh,
      units: unitsOf(row), totalW: row.w, totalH: row.h, mixed: false };
  }
  // 양 끝이 다르면 대수마다 폭이 달라진다 — 벽에 들어가는 가장 많은 대수(최소 1대)를 고른다.
  const reqRow = rowOf(reqN);
  if (!reqRow) return { m, isVW, pw: null, ph: null, reqN, reqM, N: reqN, M: 1, over: false };
  let n = reqN;
  while (n > 1 && rowOf(n).w > sW) n--;
  const row = rowOf(n);
  needW = reqRow.w + 2 * EXPAND_SIDE_MARGIN_MM;
  needH = bh + reqRow.h;
  const units = unitsOf(row);
  const mixed = units.some(u => u.w !== pw || u.h !== ph);
  return { m, isVW, pw, ph, gap, reqN, reqM, N: n, M: 1, maxN, maxM,
    over: reqN > 1 && (n < reqN || rowOf(1).w > sW), needW, needH, bh,
    units, totalW: row.w, totalH: row.h, mixed };
  // 화면마다 자리(mm) — x 는 묶음 왼쪽 끝에서, y 는 묶음 아래 끝에서. 세로는 **가운데 높이 맞춤**(오너 선택).
  function unitsOf(rw) {
    let x = 0;
    return rw.ms.map((um, i) => {
      const u = { m: um, x, w: rw.sz[i].w, h: rw.sz[i].h, y: (rw.h - rw.sz[i].h) / 2, inch: svInchOf(um) };
      x += rw.sz[i].w + gap;
      return u;
    });
  }
}

// LED '배열 직접 지정' 계산(공용): 요청 열·행을 공간에 들어가는 최대치로 제한하고, 요청대로 두려면
//   필요한 공간(needW×needH mm)을 함께 돌려준다. opts()·clampManualArray()·확장 안내가 공유.
function ledManualFit() {
  if (mode !== 'manual') return null;
  const m = models.find(x => x.id === selectedId);
  if (!m) return null;
  const bh = Math.max(0, num($('#baseHeight')?.value));
  const fit = computeConfig(m, spaceWmm(), spaceHmm(), { mode: 'fill', baseHeight: bh });
  const maxC = fit.cols || 0, maxR = fit.rows || 0;
  const reqC = Math.max(0, Math.floor(num($('#manCols')?.value) || 0));
  const reqR = Math.max(0, Math.floor(num($('#manRows')?.value) || 0));
  const cols = maxC > 0 ? Math.min(reqC, maxC) : reqC;
  const rows = maxR > 0 ? Math.min(reqR, maxR) : reqR;
  const over = (maxC > 0 && reqC > maxC) || (maxR > 0 && reqR > maxR);
  // 확장 시 여백(이사 요청 2026-09-14): 좌우 각 500 · 하단 500 · 상단 100.
  //   하단 여백은 '디스플레이 하단 높이'(newBase)로 설정하고, 세로 공간 = 하단 500 + 배열 + 상단 100.
  //   미리보기는 LED를 하단 높이에 맞춰 배치(centered=가로만)하므로 이 값이 그대로 500/100 여백이 된다.
  const needW = reqC * m.cabW + 2 * EXPAND_SIDE_MARGIN_MM;                  // 좌우 여백 각 500
  const needH = LED_EXPAND_BOTTOM_MM + reqR * m.cabH + LED_EXPAND_TOP_MM;  // 하단 500 + 배열 + 상단 100
  const newBase = LED_EXPAND_BOTTOM_MM;                                    // 디스플레이 하단 높이 = 500
  const req = arrayRequirement(m, spaceWmm(), spaceHmm(), reqC, reqR, { baseHeight: bh });   // 안 들어갈 때 이유 표시용
  return { m, reqC, reqR, maxC, maxR, cols, rows, over, needW, needH, bh, newBase, req };
}

// 확장 버튼: 공간확정 여부를 물어(confirm) 승인하면 01 설치 공간(가로·세로)을 필요한 크기로 바꾼다.
//   0.1 m 단위로 올림. 화면 하단 높이는 건드리지 않는다.
// 공간 확대 확인 — 세련된 모달 팝업(네이티브 confirm 대체, 이사 요청 2026-09-14). LED 배열 직접 지정·비디오월 공통.
function expandSpaceTo(needW, needH, opts = {}) {
  const wM = Math.ceil(needW / 100) / 10, hM = Math.ceil(needH / 100) / 10;   // mm → m, 0.1 m 올림
  const baseMm = opts.baseHeightMm;   // 지정 시 '디스플레이 하단 높이'도 함께 설정(LED 배열 직접 지정)
  const note = opts.note || `좌우 여백 각 ${EXPAND_SIDE_MARGIN_MM}mm 확보 · 화면 하단 높이 유지`;
  let el = document.querySelector('#expandPop');
  if (!el) {
    el = document.createElement('div'); el.id = 'expandPop'; el.hidden = true; document.body.appendChild(el);
    el.addEventListener('click', e => {
      if (e.target === el || e.target.closest('[data-xpclose]')) { el.hidden = true; return; }
      if (e.target.closest('[data-xpok]')) {
        const wEl = $('#spaceW'), hEl = $('#spaceH'), bEl = $('#baseHeight');
        if (wEl) wEl.value = el.dataset.w; if (hEl) hEl.value = el.dataset.h;
        if (bEl && el.dataset.base !== '') bEl.value = el.dataset.base;   // 하단 높이 자동 설정(있을 때만)
        el.hidden = true; setLedMax(); renderAll(); syncSignageCard();
      }
    });
  }
  el.dataset.w = wM.toFixed(1); el.dataset.h = hM.toFixed(1);
  el.dataset.base = (baseMm != null) ? String(Math.round(baseMm)) : '';
  el.innerHTML = `<div class="xpCard" role="dialog" aria-modal="true" aria-label="공간 확대">
      <div class="xpIcon" aria-hidden="true">⤢</div>
      <div class="xpTitle">설치 공간을 넓힐까요?</div>
      <div class="xpBody">요청하신 배열이 현재 공간을 넘어섭니다.<br>설치 공간을 <b>가로 ${wM.toFixed(1)} m × 세로 ${hM.toFixed(1)} m</b> 로 넓혀<br>배열을 그대로 배치합니다.</div>
      <div class="xpNote">${note}</div>
      <div class="xpBtns"><button type="button" class="xpBtn ghost" data-xpclose>취소</button><button type="button" class="xpBtn primary" data-xpok>공간 넓히고 확장</button></div>
    </div>`;
  el.hidden = false;
}

// 미리보기를 CSS 3D 1점 투시로 그린다(원근감 스펙 2026-09-12). 치수 값·계산은 engine 결과 그대로 쓰고
//   위치만 3D 화면에 맞춰 투영한다. 벽 크기·모델·배열이 바뀌어도 동적으로 맞는다(고정 좌표 없음).
// 지금 미리보기에 그릴 대상(모델 또는 사이니지)과 배열 결과를 구한다.
//   정면 뷰(renderPreview)와 3D 뷰(renderPreview3D)가 똑같은 값을 쓰도록 한 곳에서만 계산한다.
//   반환: { m, r, svMode, svSizeInfo, name, error }  — error가 있으면 그릴 수 없는 상태.
// 미리보기(정면 뷰·3D 뷰)가 쓸 LED 결과. 가운데 정렬로 구한 뒤 **LED 가로 위치**만 반영한다.
//   r.marginW 는 '벽 왼쪽 ~ LED 왼쪽'(두 뷰·보조 모니터·사람·기둥이 모두 이 값을 본다), r.marginR 은 오른쪽 여백.
//   가운데(0)이면 r 을 그대로 돌려준다 — 기본 화면이 한 픽셀도 바뀌지 않게.
function resolvePreviewTarget() {
  const t = resolvePreviewTargetCentered();
  if (!t.r) { syncLedPosCtl(null); return t; }
  const p = ledPlacement(spaceWmm(), t.r.actualW, ledOffsetX);
  syncLedPosCtl(p);
  if (p.offset === 0) return { ...t, r: { ...t.r, marginR: t.r.marginW } };
  return { ...t, r: { ...t.r, marginW: p.left, marginR: p.right } };
}
function resolvePreviewTargetCentered() {
  const sW = spaceWmm(), sH = spaceHmm();
  // 사이니지가 선택돼 있으면(svCode) LED 대신 3D 방 안에 사이니지를 그린다.
  //   합성 r(캐비닛 배열과 같은 형태의 벽 정보)을 만들어 기존 렌더를 그대로 재사용한다.
  //   단독형=1×1, 비디오월=가로 N×세로 M(패널). 이미지 넣기·검은 테두리 등 LED 기능이 그대로 적용된다.
  const svf = svCode ? computeSvFit() : null;
  const svm = svf ? svf.m : null;
  if (svm) {
    const isVW = svf.isVW;
    const N = svf.N, M = svf.M;   // 공간에 들어가는 최대치로 제한된 장수(초과분은 잘림 — 이사 요청)
    const pw = svf.pw, ph = svf.ph;
    // 인치 표기: 비디오월은 개별 화면 인치(데이터), 단독형은 모델명(예 QM55C→55)에서, 없으면 cm→inch 환산(표시 전용).
    let inch = null;
    if (isVW) inch = svm.display.screenSizeInch;
    else if (svm.model && /(\d+)/.test(svm.model)) inch = parseInt(svm.model.match(/(\d+)/)[1], 10);
    else if (svm.display.screenSizeCm != null) inch = Math.round(svm.display.screenSizeCm / 2.54);
    // 비디오월 전체(N×M 배열) 대각 인치 — 우상단 라벨에 '개별"(전체")'로 병기(이사 요청 2026-09-14).
    const totInch = (isVW && pw != null && ph != null) ? Math.round(Math.sqrt((N * pw) ** 2 + (M * ph) ** 2) / 25.4) : null;
    const nm = svm.model || ('삼성 ' + svm.display.screenSizeInch + '형');
    const name = isVW ? `${nm} · 비디오월 ${N}×${M}` : `${nm} · 단독형${N > 1 ? ` ${N}대` : ''}`;
    if (pw == null || ph == null) return { name, error: '이 사이니지는 외형(mm) 데이터가 없어 미리보기를 표시할 수 없습니다.' };
    const gap = svf.gap || 0;                               // 단독형 여러 대: 화면 사이 간격(mm)
    const totalW = svf.totalW ?? (N * pw + (N - 1) * gap), totalH = svf.totalH ?? (M * ph);
    // 3D 에 넘길 화면 사이 자리(LED 왼쪽 끝 기준 mm) — 간격의 가운데. 같은 모델 여러 대일 때만
    //   (크기가 섞이면 3D 가 화면을 하나씩 그리므로 이음선이 따로 필요 없다).
    const mixed = !!svf.mixed;
    const seams = (!isVW && N > 1 && !mixed) ? Array.from({ length: N - 1 }, (_, i) => (pw + gap) * (i + 1) - gap / 2) : [];
    const units = (!isVW && svf.units) ? svf.units.map(u => ({ x: u.x, y: u.y, w: u.w, h: u.h, inch: u.inch })) : null;
    const nameMixed = mixed ? `단독형 ${N}대 (${svComposition(svf.units)})` : null;
    return {
      m: null, svMode: true, name: nameMixed || name,
      svSizeInfo: { isVW, inch, N, M, totInch, gap, seams, pw, units, mixed },
      r: {
        fits: true, total: N * M, cols: N, rows: M,
        actualW: totalW, actualH: totalH, marginW: Math.max(0, (sW - totalW) / 2),
        resW: isVW ? 1920 * N : (svf.units ? svf.units.reduce((a, u) => a + (u.m.display.resolution.width || 0), 0)
          : (svm.display.resolution.width || 0) * N),
        resH: isVW ? 1080 * M : (svf.units ? Math.max(...svf.units.map(u => u.m.display.resolution.height || 0))
          : (svm.display.resolution.height || 0)),
      },
    };
  }
  const m = models.find(x => x.id === selectedId);
  if (!m) return { name: '—', error: '모델을 선택하세요' };
  const r = computeConfig(m, sW, sH, opts());
  if (!r.fits) return { m, name: m.name, error: '이 공간에는 캐비닛이 들어가지 않습니다.' };
  return { m, r, svMode: false, svSizeInfo: null, name: m.name };
}

// LED 옆 보조 모니터 — 회의실 옵션에서 고른 위치·인치로 남은 벽 자리에 건다.
//   크기는 '대각 인치 → 16:9' 순수 기하다(제품 스펙을 지어내지 않는다).
//   **정면 뷰와 3D 뷰가 이 호출 하나를 같이 쓴다** — 두 뷰의 위치·크기가 mm 까지 같다.
//   그 옵션이 없는 용도(회의실 밖)는 roomOpts 에 값이 없으므로 언제나 'none' 이다.
function sideMonitorsFor(r, mount, sW) {
  return sideMonitorLayout({
    roomW: sW, ledX: r.marginW, ledW: r.actualW, ledCY: mount + r.actualH / 2,
    side: roomOpts.sideMonitor || 'none', inches: normalizeInches(roomOpts.sideMonitorIn),
  });
}

// 정면 뷰 도구 줄의 'LED 옆 모니터' 칸 — 3D '공간 설정'과 **같은 값(roomOpts)** 을 쓴다.
//   어느 쪽에서 바꿔도 다른 쪽에 그대로 반영된다. 칸 이름·선택지는 옵션 표(room-presets)에서 읽고,
//   그 옵션이 없는 용도(회의실 밖)와 3D 뷰에서는 숨긴다(오너 결정 2026-10-19).
// 숫자 칸 + 추천 목록 — 숫자를 직접 쳐 넣을 수도 있고, 칸을 누르면 바로 아래에 추천 값 단추가
//   펼쳐져 눌러 고를 수도 있다(오너 요청 2026-10-20, LED 옆 모니터 인치). 추천이 없으면 숫자 칸만 낸다.
//   단추를 누르면 칸에 값을 넣고 input·change 를 보낸다 — 직접 쳐 넣을 때와 **같은 처리 길**을 탄다.
function suggestInputHTML(o, attr, value = null, cls = '') {
  const input = `<input${cls ? ` class="${cls}"` : ''} type="number" ${attr}="${o.key}" min="${o.min}" max="${o.max}" step="1"`
    + `${value != null ? ` value="${value}"` : ''} autocomplete="off"/>`;
  return (o.suggest || []).length ? `<span class="sugWrap" data-sugs="${o.suggest.join(',')}">${input}</span>` : input;
}
// 목록은 **페이지 맨 바깥의 팝업 하나**(#sugPop)로 띄운다. 카드의 반투명 효과(backdrop-filter)는
//   안쪽 요소의 화면 기준 위치(fixed)를 카드 기준으로 바꿔 버리고, 3D 설정 패널은 넘침을 자른다 —
//   그 안에 두면 목록이 엉뚱한 곳에 뜨거나 잘린다. 칸 바로 아래에 띄우고, 아래가 모자라면 위로 펼친다.
let sugOpen = null;   // 지금 목록을 펼친 칸(.sugWrap)
function sugPop() {
  let pop = document.getElementById('sugPop');
  if (!pop) {
    pop = document.createElement('div');
    pop.id = 'sugPop'; pop.className = 'sugList'; pop.hidden = true;
    document.body.appendChild(pop);
  }
  return pop;
}
function openSuggest(wrap) {
  const pop = sugPop();
  sugOpen = wrap && wrap.dataset.sugs ? wrap : null;
  pop.hidden = !sugOpen;
  if (!sugOpen) return;
  const v = String(wrap.querySelector('input')?.value ?? '');
  pop.innerHTML = wrap.dataset.sugs.split(',').map(n =>
    `<button type="button" class="sugChip${n === v ? ' on' : ''}" data-sug="${n}">${n}"</button>`).join('');
  placeSuggest();
}
function placeSuggest() {
  if (!sugOpen) return;
  if (!sugOpen.isConnected) { openSuggest(null); return; }
  const pop = sugPop();
  const w = sugOpen.getBoundingClientRect(), r = pop.getBoundingClientRect();
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const below = w.bottom + 4, above = w.top - r.height - 4;
  pop.style.top = `${(below + r.height > vh - 8 && above > 8) ? above : below}px`;
  pop.style.left = `${Math.max(8, Math.min(w.left, vw - r.width - 8))}px`;
}
window.addEventListener('scroll', placeSuggest, true);   // 화면이 움직이면 칸을 따라 다시 맞춘다
window.addEventListener('resize', placeSuggest);
document.addEventListener('focusin', e => {
  const wrap = e.target.closest?.('.sugWrap');
  if (wrap) openSuggest(wrap);
  else if (!e.target.closest?.('#sugPop')) openSuggest(null);
});
document.addEventListener('mousedown', e => { if (!e.target.closest?.('.sugWrap, #sugPop')) openSuggest(null); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') openSuggest(null); });
document.addEventListener('click', e => {
  const inp = e.target.closest?.('.sugWrap input');
  if (inp) { openSuggest(inp.closest('.sugWrap')); return; }
  const chip = e.target.closest?.('#sugPop .sugChip'); if (!chip || !sugOpen) return;
  const el = sugOpen.querySelector('input');
  el.value = chip.dataset.sug;
  openSuggest(null);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
});

const FRONT_MON_KEYS = Object.freeze(['sideMonitor', 'sideMonitorIn']);
function syncFrontMonitorCtl() {
  const box = $('#pvMonCtl'); if (!box) return;
  const opts = optionsForDesign(roomTypeId, designId).filter(o => FRONT_MON_KEYS.includes(o.key));
  box.hidden = pvView === '3d' || !opts.length;
  if (box.hidden) return;
  const sig = opts.map(o => o.key).join(',');
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig;
    box.innerHTML = opts.map(o => {
      if (o.type === 'number') {
        return `<label class="pvMonField"><span>${esc(o.label)}</span>${suggestInputHTML(o, 'data-fmon', null, 'pvSel')}</label>`;
      }
      const choices = o.choices.map(c => `<option value="${c.value}">${esc(c.label)}</option>`).join('');
      return `<label class="pvMonField"><span>${esc(o.label)}</span><select class="pvSel" data-fmon="${o.key}">${choices}</select></label>`;
    }).join('');
  }
  for (const el of box.querySelectorAll('[data-fmon]')) {
    if (el === document.activeElement && el.tagName === 'INPUT') continue;   // 입력 중인 숫자 칸은 건드리지 않는다
    el.value = String(roomOpts[el.dataset.fmon]);
  }
}
// 정면 뷰 안내 줄 — 자리가 모자라 걸지 못한 모니터를 알린다. 3D 에서는 3D 안내 줄이 같은 문구를 보인다.
function syncFrontMonitorNote(notes = []) {
  const bar = $('#pvMonNote'); if (!bar) return;
  const show = pvView !== '3d' && notes.length > 0;
  bar.hidden = !show;
  bar.textContent = show ? notes.join(' · ') : '';
}

function renderPreview() {
  invalidatePrintShot();   // 화면이 바뀌면 인쇄용 캡처를 버리고 잠시 뒤 다시 만든다
  // 권장 크기 줄도 함께 새로 고친다 — 깊이·용도 옵션·디자인만 바꾸면 renderAll 없이 이 함수만 돈다(PHASE 11-c).
  renderLedRecommendation();
  renderLedClearanceNote();
  renderModelRecommendation();   // 02 'LED 모델 추천'(V2) — 같은 이유로 여기서 함께 새로 고친다(PHASE 12-c)
  syncFrontMonitorCtl();
  // 3D 뷰가 켜져 있으면 캔버스 렌더러가 대신 그린다(정면 뷰 로직은 그대로 둔다).
  if (pvView === '3d') { syncFrontMonitorNote(); return renderPreview3D(); }
  const stage = $('#stage');
  const sW = spaceWmm(), sH = spaceHmm();
  const t = resolvePreviewTarget();
  $('#pvModelName').textContent = t.name;
  if (t.error) { syncFrontMonitorNote(); stage.innerHTML = `<div class="previewEmpty">${esc(t.error)}</div>`; return; }
  const { m, r, svMode, svSizeInfo } = t;

  const mmL = v => fmt(Math.round(v)) + 'mm';
  const mL = v => fmt(Math.round(v) / 1000, v % 1000 === 0 ? 0 : 3) + ' m';   // m 표기(3.500 m)
  const person = PEOPLE[pvPerson] || PEOPLE[PERSON_DEFAULT];
  const personHMM = person.hMM;   // 선택 인물 키(mm)
  const baseH = num($('#baseHeight').value);
  const mount = Math.min(Math.max(0, baseH), Math.max(0, sH - r.actualH));   // 바닥에서 LED 아래까지(mm)
  const topGapMM = Math.max(0, Math.round(sH - mount - r.actualH));          // LED 위 남는 높이(mm)

  // ── 가상 캔버스(고정 좌표계) + 실크기 맞춤 스케일 (v2 보완) ────────────────────────
  const CW = 1000, CH = 470;
  const fit = (stage.clientWidth || CW) / CW;   // stage 실폭에 맞춰 통째 축소(먼저 계산 — 라벨 좌표에 곱함)
  const depthMM = Math.min(Math.max(Math.round(sW * 0.85), 4500), 12000);   // 방 깊이(가정)
  const camMM = Math.max(depthMM + 2000, sW * 0.9, 6000);   // 카메라 거리(폭도 반영, v2 2-2)
  const fFront = camMM / (2 * camMM - depthMM);             // 방 앞면 투영배율(P=ZW, camMM 반영)
  const S = Math.min((CW * 0.99) / (sW * fFront), (CH * 0.97) / (sH * fFront));   // px per mm
  const px = mm => mm * S;
  const SWp = px(sW), SHp = px(sH), Dp = px(depthMM);
  // 카메라 눈높이: 기본 1.6 m이되, 방이 높으면(≥3.2 m) 방 높이의 절반까지 올려 천장/바닥이 균형 있게
  //   보이도록(이사 요청: 천장이 너무 많이 보이던 문제). ※ 눈높이 기준선(1.6/1.2 m 표시)은 별개로 유지.
  const camEyeMM = Math.min(sH * 0.9, Math.max(1600, sH * 0.5));
  const vEye = SHp - px(camEyeMM);
  const ZW = px(camMM), P = ZW;
  const CX = CW / 2, CY = CH / 2;
  // 씬 좌표(u,v,d) → 캔버스 px. 오버레이는 스케일 캔버스 '안'에 두어 3D와 항상 같은 좌표계(정렬 보장).
  //   라벨이 캔버스 축소에 줄지 않도록 글자만 CSS에서 1/fit로 역보정(v2 1-1 B안 — fit 타이밍에 안 흔들림).
  const proj = (u, v, d = 0) => { const f = P / (P + ZW - d); return { x: CX + (u - SWp / 2) * f, y: CY + (v - vEye) * f }; };

  // LED 월(정면벽 로컬 좌표, px)
  const Lx = px(r.marginW), Ly = px(topGapMM), Lw = px(r.actualW), Lh = px(r.actualH);
  const rowHp = Lh / Math.max(1, r.rows), colWp = Lw / Math.max(1, r.cols);
  const cellPx = Math.min(colWp, rowHp);
  const gap = Math.max(1, cellPx * 0.02);                   // 배열 많을 때 gap이 셀을 잡아먹지 않게(v2 2-3)

  // 사람: 벽에서 3.5 m, 캐비닛(LED) 왼쪽 모서리에서 항상 500 mm 왼쪽에 배치(이사 요청). LED를 가리지 않게.
  //   앉은 뒷모습(DEC-218)만은 화면을 보는 관객이라 LED 가운데 앞에 앉힌다 — 머리와 화면 하단의 관계를 보는 용도.
  const personD = Math.min(px(3500), Dp * 0.45);
  const personX = person.seated ? Lx + Lw / 2
    : Math.max(px(150), Lx - px(500));                      // LED 왼쪽 모서리(Lx)에서 500 mm 왼쪽(최소 벽에서 0.15 m)
  const personFf = P / (P + ZW - personD);                  // 사람 깊이 투영배율(3D 자동 축소)

  // ── 줌인(이사 요청: 20% 이상 크게) + 라벨 화면 안 clamp 준비 ─────────────────
  //   방+오버레이가 모두 rs3Canvas 안이라, 캔버스에 zoom(scale)+이동만 주면 정렬이 유지된다.
  const personLbl = proj(personX, SHp, personD);
  const topDimGap = px(300);                      // 캐비닛 위 300mm(우측 세로선 +300mm과 균형, 이사 요청 2026-09-13)
  const topDimV = Ly - topDimGap;                 // 상단 가로 치수선 높이
  const dFront = Dp;                               // 벽 치수선을 방 '맨 앞 모서리'(가로=앞 바닥, 세로=앞 좌측)에(이사 요청). 라벨은 clamp로 화면 안 유지.
  const yTopC = Math.min(proj(0, 0, Dp).y, proj(Lx, topDimV, 0).y) - 8;   // 콘텐츠 세로 범위(캔버스 좌표)
  const yBotC = Math.max(proj(0, SHp, Dp).y, personLbl.y + 20) + 8;
  const contentH = Math.max(1, yBotC - yTopC);
  // 전체 뷰 약 30% 확대(이사 요청: 20% 이상 크게)하되, 초광폭 LED(예: 가로 50m)는 좌우가 프레임 밖으로
  //   잘리지 않게 ZOOM을 자동 축소해 전부 보이게 한다(이사 요청 2026-09-16). LED 평면(d=0) 좌우 끝이
  //   프레임(CW) 안에 들어오는 최대 배율로 캡 — 정상 비율 벽은 1.30 그대로 유지된다.
  const fLed = P / (P + ZW);                                          // LED 평면(d=0) 투영배율(≈0.5)
  const ledHalfX = Math.max(Math.abs((Lx - SWp / 2) * fLed), Math.abs((Lx + Lw - SWp / 2) * fLed), 1);
  const ZOOM = Math.max(0.5, Math.min(1.30, (CW * 0.98) / (2 * ledHalfX)));   // LED 폭이 프레임에 다 들어오게
  const effFit = fit * ZOOM;                      // 화면 실제 배율(라벨 폰트는 --fit=effFit로 고정 보정)
  const tx = (CW * fit) / 2 - CX * effFit;        // 방 중앙을 프레임 가로 중앙에
  const frameH = Math.round(Math.min(CH * fit, contentH * effFit));
  const ty = frameH / 2 - ((yTopC + yBotC) / 2) * effFit;   // 콘텐츠 세로 중심을 프레임 중앙에
  const canvasT = `translate(${tx}px, ${ty}px) scale(${effFit})`;
  // 프레임(화면) 안에 해당하는 캔버스 좌표 범위 → 치수 라벨이 밖으로 안 나가게 clamp.
  const frameW = CW * fit;
  const visL = (0 - tx) / effFit, visR = (frameW - tx) / effFit;
  const visT = (0 - ty) / effFit, visB = (frameH - ty) / effFit;
  //   여백은 '화면 px' 기준(effFit로 환산) — 줌·기기에 상관없이 라벨 pill이 프레임 밖으로 안 나가게.
  const clx = x => { const p = 26 / effFit; return Math.max(visL + p, Math.min(visR - p, x)); };
  const cly = y => { const p = 18 / effFit; return Math.max(visT + p, Math.min(visB - p, y)); };
  // 벽 세로(높이) 치수선: 방 전체 높이가 화면에 다 들어오도록 깊이 배율(fH)을 잡아 위·아래 끝(눈금)이 보이게(이사 요청).
  //   f(깊이)가 클수록 세로 span이 커짐 → 위·아래가 화면 안에 들어오는 최대 f를 선택(단, 0.5~fFront).
  const padH = 40 / effFit;   // 아래 여유를 키워 바닥(가로 치수선)을 조금 뒤로(위로) 당김(이사 요청)
  const fH = Math.max(0.5, Math.min(fFront, (CY - visT - padH) / vEye, (visB - padH - CY) / (SHp - vEye)));
  // 벽공간 치수선(가로·세로)을 방 좌측 모서리(u=0)에 붙여 천장·바닥 모서리선·벽면과 만나게(이사 요청).
  //   u=0이면 위·아래 끝이 좌측 천장·바닥 모서리선 위에 정확히 놓임.
  //   깊이(fWall): 세로가 화면에 들어오고(fH) 좌·우 코너가 화면 안(가로)에 오도록 제한.
  const fWallFit = (CX - visL - 20 / effFit) / Math.max(1, SWp / 2);   // 좌·우 코너를 화면 안(가장자리 20px 여유)에
  const fWall = Math.max(0.5, Math.min(fH, fWallFit));
  const dWall = P + ZW - P / fWall;
  // 사람을 '벽 공간 치수선(dWall)'보다 30cm 안쪽(뒤)에 세워 앞으로 튀어나오지 않게(이사 요청: 눈높이가 어색).
  //   → 벽과 치수선 사이에 위치. 눈높이선·라벨·사람 모두 이 깊이(personDeff)를 공유해 정렬 유지.
  // 사람을 LED(벽)에서 100mm 앞에 세우되, 화면 픽셀 기준 최소 48px 앞을 보장(작은 공간에서 px(100)이
  //   LED translateZ(10px)에 근접해 사람이 LED에 가려 잘리던 문제 해결 — 이사 요청 2026-09-15. 항상 최전면).
  const personDeff = Math.max(px(100), 48);
  const personFoot = proj(personX, SHp, personDeff);

  let cells = ''; for (let i = 0; i < Math.min(r.total, 2000); i++) cells += '<i></i>';

  // 신호 오버레이(FHD/UHD) — LED 좌상단 기준 실제 신호 크기(px). 정면벽 자식.
  let sigHTML = '';
  if (signalMode !== 'off' && r.resW > 0 && r.resH > 0) {
    const sig = [];
    if (signalMode === 'fhd' || signalMode === 'both') sig.push({ bw: 1920, bh: 1080, label: 'FHD', cls: 'fhd' });
    if (signalMode === 'uhd' || signalMode === 'both') sig.push({ bw: 3840, bh: 2160, label: 'UHD', cls: 'uhd' });
    for (const g of sig) {
      const nC = Math.ceil(r.resW / g.bw), nR = Math.ceil(r.resH / g.bh);
      const twP = (g.bw / r.resW) * Lw, thP = (g.bh / r.resH) * Lh;
      for (let rr = 0; rr < nR; rr++) for (let cc = 0; cc < nC; cc++) {
        const tag = (cc === 0 && rr === 0) ? `<span class="rs3SigTag">${g.label}</span>` : '';
        sigHTML += `<div class="rs3Sig ${g.cls}" style="left:${Lx + cc * twP}px;top:${Ly + rr * thP}px;width:${twP}px;height:${thP}px">${tag}</div>`;
      }
    }
  }

  // LED 옆 보조 모니터(정면벽 자식) — 3D 와 같은 계산(sideMonitorsFor)을 벽 좌표로만 바꿔 그린다.
  //   자리가 모자라 걸지 못한 쪽은 안내 줄(#pvMonNote)로 알린다(3D 의 안내와 같은 문구).
  const sm = sideMonitorsFor(r, mount, sW);
  const monHTML = frontMonitorBoxes(sm.monitors, sH).map(b => {
    const bz = Math.max(1, px(b.bezel));
    return `<div class="rs3Mon" data-side="${b.side}" style="left:${px(b.left)}px;top:${px(b.top)}px;width:${px(b.w)}px;height:${px(b.h)}px">`
      + `<div class="rs3MonScr" style="inset:${bz}px"><div class="rs3Glow"></div></div>`
      + `<span class="rs3MonIn" style="font-size:${Math.max(7, px(b.w) * 0.08)}px">${b.inches}"</span></div>`;
  }).join('');
  syncFrontMonitorNote(sm.notes);

  // 캐비닛 번호(2D 오버레이) — 열=맨 윗줄 칸, 행=맨 왼쪽 칸. 둘 다 칸의 '가운데'에 정렬(이사 요청).
  const dNum = Math.min(px(20), Dp * 0.02);
  let numHTML = '';
  // 단독형 사이니지(단일 패널)는 '1' 같은 갯수 번호를 표시하지 않는다(이사 요청 2026-09-14). LED·비디오월은 유지.
  if (!(svMode && svSizeInfo && !svSizeInfo.isVW)) {
    const c0 = proj(Lx + colWp * 0.5, Ly + rowHp * 0.5, dNum), c1 = proj(Lx + colWp * 1.5, Ly + rowHp * 0.5, dNum);
    const spCol = Math.abs(c1.x - c0.x), stepC = spCol >= 22 ? 1 : Math.max(1, Math.ceil(22 / Math.max(1, spCol)));
    for (let c = 0; c < r.cols; c++) {
      if (stepC > 1 && c % stepC !== 0 && c !== r.cols - 1) continue;
      const p = proj(Lx + colWp * (c + 0.5), Ly + rowHp * 0.5, dNum);   // 윗줄 칸 가운데
      numHTML += `<span class="rs3Num col" style="left:${p.x}px;top:${p.y}px">${c + 1}</span>`;
    }
    // 행 번호: 맨 왼쪽 칸 가운데. 단, 첫 행(ri=0)은 좌상단에서 열 번호 '1'과 겹쳐 '1 1'로 보이므로 생략.
    //   → 좌상단 '1' 하나가 가로·세로 1을 겸함(왼쪽은 1,2,3,4로 읽힘). (이사 요청)
    const rowU = Lx + colWp * 0.5;
    const r0 = proj(rowU, Ly + rowHp * 0.5, dNum), r1 = proj(rowU, Ly + rowHp * 1.5, dNum);
    const spRow = Math.abs(r1.y - r0.y), stepR = spRow >= 22 ? 1 : Math.max(1, Math.ceil(22 / Math.max(1, spRow)));
    for (let ri = 1; ri < r.rows; ri++) {
      if (stepR > 1 && ri % stepR !== 0 && ri !== r.rows - 1) continue;
      const p = proj(rowU, Ly + rowHp * (ri + 0.5), dNum);
      numHTML += `<span class="rs3Num col" style="left:${p.x}px;top:${p.y}px">${ri + 1}</span>`;
    }
  }

  // 눈높이선: 사람 눈높이(1.6/1.2 m)를 사람 깊이(personDeff) 기준 '수평 점선'으로 그림.
  //   사람이 좌측이라 라벨은 사람과 안 겹치게 반대편(오른쪽 끝)에 우측 정렬로 배치.(이사 요청)
  let eyeLines = '';
  for (const g of [{ mm: 1600, t: '눈높이(서) 1.6 m' }, { mm: 1200, t: '눈높이(앉) 1.2 m' }]) {
    if (g.mm > sH) continue;
    const v = SHp - px(g.mm);
    const eyeY = proj(personX, v, personDeff).y;                     // 눈높이 화면 y(수평선, 사람 깊이=personDeff)
    const xL = Math.max(visL + 6, proj(0, v, personDeff).x);         // 왼쪽 끝(왼쪽 벽 부근, 화면 안)
    const xR = Math.min(visR - 6, proj(SWp, v, personDeff).x);       // 오른쪽 끝(오른쪽 벽 부근, 화면 안)
    eyeLines += `<div class="rs3Eye" style="left:${xL}px;top:${eyeY}px;width:${Math.max(0, xR - xL)}px"></div>`
      + `<span class="rs3EyeLbl r" style="left:${xR}px;top:${cly(eyeY)}px">${g.t}</span>`;
  }

  // 방 모서리(구조 edge)를 2D 오버레이 선으로. 깊이 4모서리 + 뒷벽 둘레 4변.
  const edgeSeg = (u1, v1, d1, u2, v2, d2) => {
    const a = proj(u1, v1, d1), b = proj(u2, v2, d2);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
    const ew = (0.4 / effFit).toFixed(3);   // 화면상 0.4px 고정(아주 가늘게, 캔버스가 effFit로 확대되므로 역보정)
    return `<div class="rs3Edge" style="left:${a.x}px;top:${a.y}px;width:${len}px;border-top-width:${ew}px;transform:rotate(${ang}deg)"></div>`;
  };
  const roomEdges =
    edgeSeg(0, 0, 0, 0, 0, Dp) + edgeSeg(SWp, 0, 0, SWp, 0, Dp)
    + edgeSeg(0, SHp, 0, 0, SHp, Dp) + edgeSeg(SWp, SHp, 0, SWp, SHp, Dp)
    + edgeSeg(0, 0, 0, SWp, 0, 0) + edgeSeg(0, SHp, 0, SWp, SHp, 0)
    + edgeSeg(0, 0, 0, 0, SHp, 0) + edgeSeg(SWp, 0, 0, SWp, SHp, 0);

  const gridMM = 1200;   // 바닥 그리드 간격(이사 요청 2026-09-13: 600 타일의 2배 = 1200mm)

  // ── 바닥 그리드: CSS 텍스처 대신 2D 투영선으로 직접(원근 아티팩트 제거, 이사 요청 2026-09-13) ──
  //   바닥면(v=SHp)에 600mm 간격 선. 앞쪽으로 선이 프레임 밖(visB)으로 나가면 중단(과도한 몰림 방지).
  //   먼 쪽(뒷벽=작은 d)은 흐리게, 앞쪽은 진하게.
  let floorGrid = '';
  {
    const gp = px(gridMM);
    const gseg = (u1, d1, u2, d2, op) => {
      const a = proj(u1, SHp, d1), b = proj(u2, SHp, d2);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      const w = (0.5 / effFit).toFixed(3);
      return `<div class="rs3GridLn" style="left:${a.x}px;top:${a.y}px;width:${len}px;border-top-width:${w}px;opacity:${op.toFixed(2)};transform:rotate(${ang}deg)"></div>`;
    };
    let dEnd = 0;
    const ds = [];
    for (let d = 0; d <= Dp + 0.5; d += gp) {
      ds.push(d); dEnd = d;
      if (proj(0, SHp, d).y > visB) break;   // 앞쪽(프레임 아래)으로 나가면 중단
    }
    dEnd = Math.min(dEnd, Dp);
    for (const d of ds) {                     // 가로선(폭 방향): 먼 쪽 흐림
      if (d > dEnd + 0.5) continue;
      floorGrid += gseg(0, d, SWp, d, 0.12 + 0.5 * (d / (dEnd || 1)));
    }
    for (let u = 0; u <= SWp + 0.5; u += gp) { // 세로선(깊이 방향)
      const uu = Math.min(u, SWp);
      floorGrid += gseg(uu, 0, uu, dEnd, 0.28);
    }
  }

  // ── 2D 치수 오버레이 ──
  const dims = [];
  const dlw = (0.49 / effFit).toFixed(3);   // 치수선 두께 화면상 0.49px(0.7→30% 더 축소, 이사 요청 2026-09-13)
  //   치수선은 그대로 두고, 라벨(글자)만 화면(프레임) 안으로 clamp → 줌해도 글자가 안 잘림.
  const hDim = (u1, u2, v, d, label, cls = '') => {
    const a = proj(u1, v, d), b = proj(u2, v, d);
    const x = Math.min(a.x, b.x), w = Math.abs(b.x - a.x);
    dims.push(`<div class="rs3Dln h" style="left:${x}px;top:${a.y}px;width:${w}px;border-top-width:${dlw}px"></div>`
      + `<div class="rs3Dlbl ${cls}" style="left:${clx((a.x + b.x) / 2)}px;top:${cly(a.y)}px">${label}</div>`);
  };
  const vDim = (u, v1, v2, d, label, cls = '') => {
    const a = proj(u, v1, d), b = proj(u, v2, d);
    const y = Math.min(a.y, b.y), h = Math.abs(b.y - a.y);
    dims.push(`<div class="rs3Dln v" style="left:${a.x}px;top:${y}px;height:${h}px;border-left-width:${dlw}px"></div>`
      + `<div class="rs3Dlbl vlbl ${cls}" style="left:${clx(a.x)}px;top:${cly((a.y + b.y) / 2)}px">${label}</div>`);
  };
  const pt = (u, v, d, label, cls = '') => { const p = proj(u, v, d); dims.push(`<div class="rs3Dlbl ${cls}" style="left:${clx(p.x)}px;top:${cly(p.y)}px">${label}</div>`); };

  // 상단 가로 치수선(LED 가로) + 좌우 여백 — 같은 좌우 선상(topDimV)에 한 줄로(이사 요청).
  hDim(Lx, Lx + Lw, topDimV, 0, mmL(r.actualW), 'key');
  // 세로 치수선은 LED 오른쪽 300mm 에 둔다. LED 를 오른쪽 벽에 붙여 그 자리가 벽 밖이면 왼쪽으로 옮긴다
  //   (가운데 정렬일 때는 marginR === marginW 라 언제나 오른쪽 — 예전 화면 그대로).
  const vDimU = (r.marginR !== r.marginW && r.marginR < 400) ? Lx - px(300) : Lx + Lw + px(300);
  vDim(vDimU, Ly, Ly + Lh, 0, mmL(r.actualH), 'key');
  if (mount > 0) {
    if (topGapMM > 40) vDim(vDimU, 0, Ly, 0, mmL(topGapMM), 'sub');
    vDim(vDimU, Ly + Lh, SHp, 0, mmL(mount), 'sub');
  }
  // 좌·우 여백은 따로 잰다 — LED 를 옆으로 옮기면 두 값이 달라진다(가운데면 같은 값).
  if (r.marginW > 40) hDim(0, Lx, topDimV, 0, mmL(r.marginW), 'sub');            // 좌 여백(벽 왼쪽~LED 왼쪽) — mm(벽공간만 m, 나머지 mm)
  if (r.marginR > 40) hDim(Lx + Lw, SWp, topDimV, 0, mmL(r.marginR), 'sub');     // 우 여백(LED 오른쪽~벽 오른쪽) — mm
  // 벽 크기(가로·세로): 방 좌측 모서리(u=0)에서 시작 → 세로선은 좌측 천장·바닥 모서리선과,
  //   가로선은 바닥 좌·우 모서리선과 만나고, 좌하단에서 L자로 코너가 맞물림(이사 요청).
  hDim(0, SWp, SHp, dWall, mL(sW), 'sub');
  vDim(0, 0, SHp, dWall, mL(sH), 'sub');
  // 캐비닛 수 라벨은 LED만. 사이니지는 중앙 '장' 표기 대신 우상단 인치 라벨(아래 svSizeHTML)로 표시(이사 요청 2026-09-14).
  //   위치: 중앙 → '왼쪽 하단' 안쪽(넓은 벽에서 중앙이 화면을 가리지 않게, 이사 요청 2026-09-14). 좌하단 앵커.
  if (!svMode) {
    // 완성된 디스플레이(LED) 우측하단 모서리 **바로 아래**. translate(-100%,0)로 우상단 앵커 → 라벨은 앵커 왼쪽·아래로 그려짐.
    //   LED 오른쪽 끝에 라벨 오른쪽 끝을 맞추고, 벽 밖으로 나가지 않게 앵커를 프레임 안쪽으로 clamp(오너 요청 2026-10-20).
    //   정면벽 좌표를 **원근 변환(proj)** 해서 앵커를 잡는다 — 다른 치수 라벨과 같은 좌표계다.
    //   예전에는 변환 없이 벽 좌표를 그대로 써서, 벽이 넓을수록 라벨이 LED 오른쪽 밖으로 밀려났다(오너 지적 2026-10-20).
    const cnr = proj(Lx + Lw, Ly + Lh, 0);
    const bx = Math.min(clx(cnr.x), visR - 34 / effFit);
    const by = Math.min(cly(cnr.y) + 6 / effFit, visB - 22 / effFit);
    //   앞에 모델명을 붙여 어떤 제품의 배열인지 캡처만 보고도 알 수 있게 한다(오너 요청 2026-10-16).
    dims.push(`<div class="rs3Dlbl count br" style="left:${bx}px;top:${by}px">${esc(m.name)} ${r.cols} × ${r.rows} = ${r.total} 캐비닛</div>`);
  }

  const faceStyle = `left:0;top:0;width:${SWp}px;height:${SHp}px`;
  const sceneT = `translate3d(${-SWp / 2}px, ${-vEye}px, ${-ZW}px)`;
  // 사이니지(단독형·비디오월)는 LED 캐비닛(픽셀 매트릭스)이 아니라 예전 LED 디자인의 '그라데이션 블록'으로 그린다(이사 요청 2026-09-14).
  // 비디오월은 패널 사이 베젤(격자)이 물리적 필수 → '패널 격자'를 꺼도 항상 표시(noCellGrid 미적용, 이사 요청 2026-09-15).
  // 단독형을 여러 대 나란히 놓아도 화면 사이 이음선은 물리적으로 있다 → 비디오월과 같이 늘 표시.
  const vwActive = svMode && !!(svSizeInfo && (svSizeInfo.isVW || svSizeInfo.N > 1));
  const cls = [pvShow.person ? '' : 'noPerson', pvShow.eye ? '' : 'noEye', pvShow.grid ? '' : 'noGrid', pvShow.dims ? '' : 'noDims', (pvShow.cellgrid || vwActive) ? '' : 'noCellGrid', svMode ? 'svPanel' : ''].filter(Boolean).join(' ');
  // 깊이 단서(mm 환산, v2 2-3): AO 1.5 m, 바닥 글로우 4 m, LED 글로우 0.6/0.1 m.
  // 검은 테두리(베젤) + 그 뒤로 퍼지는 파란 네온 글로우(유지). ※ 인라인이라 CSS보다 우선.
  const ledGlow = `box-shadow:0 0 0 2px #050608,0 0 ${px(600)}px ${px(100)}px rgba(47,127,246,.35),0 24px 40px -18px rgba(10,20,60,.5)`;
  // LED 화면 내용: 이미지가 있으면 (가로 고정)가로 꽉·상하 이동 / (세로 고정)세로 꽉·좌우 이동. 넘침=크롭/모자람=검정.
  //   LED 격자 ON이면 이미지 위에 캐비닛 격자선 오버레이. 이미지 없으면 파란 글로우.
  let ledExtra;
  if (pvImage) {
    // 맞춤 규칙은 led-image.js 한 곳에만 있다 — 3D 뷰도 같은 함수를 쓴다.
    const { iw, ih, left, top, range } = ledImageFit({
      ledW: Lw, ledH: Lh, imgAspect: pvImgAspect,
      mode: pvImgMode, panX: pvImgPanX, panY: pvImgPanY,
    });
    pvLedGeom = { mode: pvImgMode, lw: Lw, lh: Lh, iw, ih, range };
    const ov = pvShow.cellgrid
      ? `<div class="rs3LedGridOv" style="background-size:${(Lw / r.cols).toFixed(2)}px ${(Lh / r.rows).toFixed(2)}px"></div>` : '';
    ledExtra = `<img class="rs3LedImg" src="${pvImage}" draggable="false" style="width:${iw.toFixed(1)}px;height:${ih.toFixed(1)}px;left:${left.toFixed(1)}px;top:${top.toFixed(1)}px"/>${ov}`;
  } else if (pvContentSrc(r.actualW / r.actualH)) {
    // 화면 콘텐츠(DEC-311) — LED 비율로 그린 장표라 LED 를 꼭 맞게 채운다(끌어 옮기기 없음)
    pvLedGeom = null;
    const ov = pvShow.cellgrid
      ? `<div class="rs3LedGridOv" style="background-size:${(Lw / r.cols).toFixed(2)}px ${(Lh / r.rows).toFixed(2)}px"></div>` : '';
    ledExtra = `<img class="rs3LedImg rs3LedContent" src="${pvContentSrc(r.actualW / r.actualH)}" draggable="false" style="width:${Lw.toFixed(1)}px;height:${Lh.toFixed(1)}px;left:0;top:0"/>${ov}`;
  } else {
    pvLedGeom = null;
    ledExtra = '<div class="rs3Glow"></div>';
  }

  // ↕ 손잡이(디스플레이를 위아래로 드래그해 하단 높이 조정). 화면 픽셀→mm 환산값과 상한을 저장.
  //   proj의 정면벽(d=0) 세로 배율 = 0.5, 화면 px = 캔버스 px × effFit → 화면 px/mm = 0.5 × S × effFit.
  pvHeightDrag = { pxPerMm: 0.5 * S * effFit, maxBaseMM: Math.max(0, Math.round(sH - r.actualH)) };
  // ↕ 손잡이는 우측 벽면 끝(공간 오른쪽 가장자리) 디스플레이 세로 중앙에 배치(이사 요청 2026-09-14).
  const hcp = proj(SWp, Ly + Lh / 2, 0);
  const heightHandleHTML = pvShow.handle
    ? `<button type="button" class="rs3HeightHandle" data-hhandle title="위아래로 끌어 하단 높이 조정" style="left:${clx(hcp.x)}px;top:${cly(hcp.y)}px">↕</button>`
    : '';   // '↕ 이동' 토글 끄면 손잡이 숨김(캡처 시 깔끔 — 치수는 그대로, 이사 요청 2026-09-14)

  // 사이니지 우상단 인치 라벨(흰색, 폰트 크기는 패널 가로에 비례). 비디오월은 배열·장수도 작게 함께 표기(제안).
  let svSizeHTML = '';
  if (svSizeInfo && svSizeInfo.inch != null) {
    // 인치 라벨 크기는 '개별 패널' 폭 기준(비디오월도 단독형과 동일 크기). 배열·장수 표기는 제거(이사 요청 2026-09-14).
    const perPanelW = Lw / Math.max(1, svSizeInfo.N);   // 단독형 여러 대도 한 대 폭 기준
    const pad = perPanelW * 0.03, fs = Math.max(9, perPanelW * 0.06);
    // 비디오월 다판(N×M>1)이면 '개별"(전체")' 병기, 단독형·1판은 개별 인치만.
    const label = (svSizeInfo.isVW && svSizeInfo.totInch != null && svSizeInfo.N * svSizeInfo.M > 1)
      ? `${svSizeInfo.inch}"(${svSizeInfo.totInch}")`
      : `${svSizeInfo.inch}"`;
    if (svSizeInfo.mixed && svSizeInfo.units) {
      // 양 끝이 다른 모델 — 인치 표기는 아래에서 화면 상자마다 붙인다(DEC-204).
      svSizeHTML = '';
    } else if (!svSizeInfo.isVW && svSizeInfo.N > 1 && svSizeInfo.units) {
      // 단독형 여러 대 — **화면마다** 자기 오른쪽 위에 인치를 붙인다(오너 요청 2026-12-18 '모니터마다 115인치 표기').
      //   i 번째 화면의 오른쪽 끝 = 그 화면의 x + 폭(mm). LED 상자 폭(Lw px) 비율로 옮긴다.
      const pxPerMm = Lw / Math.max(1, r.actualW);
      svSizeHTML = svSizeInfo.units.map((u, i) => {
        const right = Lw - (u.x + u.w) * pxPerMm + pad;
        return `<div class="rs3SvSize" data-unit="${i + 1}" style="right:${right.toFixed(2)}px;top:${pad}px;font-size:${fs}px">${label}</div>`;
      }).join('');
    } else {
      svSizeHTML = `<div class="rs3SvSize" style="right:${pad}px;top:${pad}px;font-size:${fs}px">${label}</div>`;
    }
  }

  // 양 끝이 다른 모델인 사이니지(DEC-204) — 묶음 상자는 비우고, 화면을 실제 크기 · 자리대로 하나씩 그린다.
  //   세로는 가운데 높이 맞춤(units[].y). 크기가 섞이면 '이미지 넣기'는 그리지 않는다(요약 줄에 안내).
  let mixedSv = null;
  if (svSizeInfo && svSizeInfo.mixed && svSizeInfo.units) {
    const kx = Lw / Math.max(1, r.actualW), ky = Lh / Math.max(1, r.actualH);
    mixedSv = {
      boxStyle: 'background:transparent;box-shadow:none;overflow:visible',
      inner: svSizeInfo.units.map((u, i) => {
        const w = u.w * kx, h = u.h * ky, pad = w * 0.03, fs = Math.max(9, w * 0.06);
        return `<div class="rs3SvUnit" data-unit="${i + 1}" style="position:absolute;left:${(u.x * kx).toFixed(2)}px;`
          + `top:${((r.actualH - u.y - u.h) * ky).toFixed(2)}px;width:${w.toFixed(2)}px;height:${h.toFixed(2)}px;`
          + `background:#14161a;border-radius:2px;overflow:hidden;${ledGlow}"><div class="rs3Glow"></div>`
          + (u.inch != null ? `<div class="rs3SvSize" style="right:${pad}px;top:${pad}px;font-size:${fs}px">${u.inch}"</div>` : '')
          + `</div>`;
      }).join(''),
    };
  }

  stage.innerHTML = `<div class="rs3Frame ${cls}" style="height:${frameH}px;--fit:${effFit}">
    <div class="rs3Canvas" style="width:${CW}px;height:${CH}px;transform:${canvasT};">
      <div class="rs3Persp" style="perspective:${P}px;perspective-origin:50% 50%">
        <div class="rs3Scene" style="transform:${sceneT}">
          <div class="rs3Face ceil" style="left:0;top:0;width:${SWp}px;height:${Dp}px"></div>
          <div class="rs3Face floor" style="left:0;top:${SHp}px;width:${SWp}px;height:${Dp}px">
            <div class="rs3Ao" style="height:${px(1500)}px"></div>
            <div class="rs3FloorGlow" style="left:${Lx}px;width:${Lw}px;height:${px(4000)}px"></div>
          </div>
          <div class="rs3Face wallL" style="left:0;top:0;width:${Dp}px;height:${SHp}px"></div>
          <div class="rs3Face wallR" style="left:${SWp}px;top:0;width:${Dp}px;height:${SHp}px"></div>
          <div class="rs3Face front" style="${faceStyle}">
            <div class="rs3Led" style="left:${Lx}px;top:${Ly}px;width:${Lw}px;height:${Lh}px;${mixedSv ? mixedSv.boxStyle : ledGlow}">
              ${mixedSv ? mixedSv.inner : `<div class="rs3Grid" style="grid-template-columns:repeat(${r.cols},1fr);grid-template-rows:repeat(${r.rows},1fr);gap:${gap}px;padding:${gap}px">${cells}</div>
              ${ledExtra}
              ${svSizeHTML}`}
            </div>
            ${sigHTML}
            ${monHTML}
          </div>
          <div class="rs3Person ${pvPerson}" style="left:${personX}px;top:${SHp - px(personHMM)}px;height:${px(personHMM)}px;transform:translate(-50%,0) translateZ(${personDeff}px)">${pvPersonImg[pvPerson] ? `<img class="rs3PersonImg" src="${pvPersonImg[pvPerson]}" alt="사람" draggable="false"/>` : `<img class="rs3PersonImg" src="${personBuiltinSrc(pvPerson)}" alt="${esc(person.label || '사람')}" draggable="false" onerror="console.error('[사람 이미지 누락] '+this.src+' — 파일이 없어 표시 실패');this.style.outline='2px dashed #E5484D'"/>`}</div>
        </div>
      </div>
      <div class="rs3GridLayer">${floorGrid}</div>
      <div class="rs3EdgeLayer">${roomEdges}</div>
      <div class="rs3EyeLayer">${eyeLines}</div>
      <div class="rs3Overlay">
        ${dims.join('')}
        ${numHTML}
        ${heightHandleHTML}
        ${person.seated ? '' /* 앉은 뒷모습은 LED 가운데라 발밑 이름표가 방 가로 치수와 겹친다 — 눈높이(앉) 선 이름표로 대신한다 */
          : `<div class="rs3Dlbl person" style="left:${clx(personFoot.x)}px;top:${cly(personFoot.y + 14)}px;transform:translate(-50%,-50%)">키 ${+(personHMM / 10).toFixed(1)} cm</div>`}
      </div>
    </div>
  </div>`;
}

// ── 3D(아이소메트릭) 미리보기 ───────────────────────────────────────────────
// 방을 '컷어웨이'(카메라 쪽 벽을 잘라낸 모형)로 그리고, 공간 타입에 맞는 가구를 놓는다.
// LED 크기·배열·여백은 정면 뷰와 같은 engine 결과(resolvePreviewTarget)를 그대로 쓴다.

// 화면에 넣은 이미지(dataURL)를 캔버스에 그릴 수 있는 Image 객체로 바꿔 캐시한다.
let pv3dImg = null, pv3dImgSrc = null;
function led3dImage() {
  if (!pvImage) { pv3dImg = null; pv3dImgSrc = null; return null; }
  if (pv3dImgSrc !== pvImage) {
    pv3dImgSrc = pvImage;
    pv3dImg = new Image();
    pv3dImg.onload = () => { if (pvView === '3d') renderPreview3D(); };   // 다 읽히면 다시 그리기
    pv3dImg.src = pvImage;
  }
  return pv3dImg;
}

// 3D 뷰의 화면 콘텐츠 그림(DEC-311) — 장표 SVG 를 이미지로 읽어 둔다. 다 읽히면 다시 그린다.
let pv3dContentImg = null, pv3dContentSrc = null;
function led3dContentImage(aspect) {
  const src = pvContentSrc(aspect);
  if (!src) { pv3dContentImg = null; pv3dContentSrc = null; return null; }
  if (pv3dContentSrc !== src) {
    pv3dContentSrc = src;
    pv3dContentImg = new Image();
    pv3dContentImg.onload = () => { if (pvView === '3d') renderPreview3D(); };
    pv3dContentImg.src = src;
  }
  return pv3dContentImg;
}

// 3D 뷰에 세울 사람 이미지. 정면 뷰와 같은 인물(pvPerson)을 쓰고, 직접 올린 사진이 있으면 그것을 쓴다.
let pv3dPersonImg = null, pv3dPersonSrc = null;
function person3dImage() {
  const key = person3dKey();
  const src = pvPersonImg[key] || personBuiltinSrc(key);
  if (pv3dPersonSrc !== src) {
    pv3dPersonSrc = src;
    pv3dPersonImg = new Image();
    pv3dPersonImg.onload = () => { if (pvView === '3d') renderPreview3D(); };   // 다 읽히면 다시 그리기
    pv3dPersonImg.onerror = () => console.error('[사람 이미지 누락] ' + src);
    pv3dPersonImg.src = src;
  }
  return pv3dPersonImg;
}

function renderPreview3D() {
  const host = $('#stage3d'), canvas = $('#cv3d'), stage = $('#stage');
  if (!host || !canvas) return;
  const t = resolvePreviewTarget();
  $('#pvModelName').textContent = t.name;
  if (t.error) {   // 그릴 수 없으면 정면 뷰와 같은 안내 문구를 보여준다
    host.hidden = true; stage.hidden = false;
    stage.innerHTML = `<div class="previewEmpty">${esc(t.error)}</div>`;
    return;
  }
  stage.hidden = true; host.hidden = false;
  const { m, r, svMode, svSizeInfo } = t;

  const sW = spaceWmm(), sH = spaceHmm();
  const D = spaceDmm() || autoDepthForType(roomTypeId, sW);          // 깊이 입력이 없으면 타입별 자동
  const baseH = num($('#baseHeight').value);
  const mount = Math.min(Math.max(0, baseH), Math.max(0, sH - r.actualH));   // 바닥 ~ LED 아래
  // 공간 디자인 — 아직 고르는 화면이 없으므로 용도별 기본값을 쓴다(PHASE 2-a, §24).
  //   회의실 → corporateMeeting · 상황실 → controlRoom · 나머지 → null(디자인 없음)
  //   배치와 렌더가 **같은 값**을 봐야 한다(PHASE 4-b) — 대회의실 U자 테이블 상한이 여기서 갈린다.
  const lay = layoutRoom(roomTypeId, roomOpts, { W: sW, D, ledBottom: mount, design: designId,
    ledW: r.actualW });   // 강당 무대가 LED 화면보다 좁아지지 않게 하는 데만 쓴다(PHASE 9-c)

  // 3D 뷰어는 처음 열 때 한 번만 만든다. WebGL을 못 쓰는 환경이면 정면 뷰 안내로 되돌린다.
  if (!viewer3d && !gl3dFailed) {
    viewer3d = createViewerGL(canvas, {
      onError: e => { gl3dFailed = true; console.error('[3D] WebGL 초기화 실패 —', e); },
      onPick: onSeatPick,
    });
    if (!viewer3d) gl3dFailed = true;
    // 시점 옵션(화각·평면도 원근)을 뷰어에 알려 준다 — 첫 배치 전에 걸어 둬야 첫 화면부터 반영된다.
    viewer3d?.setViewOptions(view3dOpts, { animate: false });
    // 첫 화면을 '정면'으로 연다(오너 요청 2026-09-22). 아직 모델이 없으면 뷰어는 이 값을
    //   기억만 하고, 첫 setModel 때 이 시점으로 그린다. 사용자가 시점을 고르면 그 값이 우선한다.
    viewer3d?.setPreset(PREVIEW_DEFAULT_PRESET, { animate: false });
    // 자동 검증(헤드리스 브라우저)에서 카메라 상태를 읽기 위한 손잡이.
    //   읽기 전용 정보만 노출한다 — 화면 동작에는 영향이 없다.
    if (viewer3d) window.__svtViewer3d = viewer3d;
  }
  if (!viewer3d) {
    host.hidden = true; stage.hidden = false;
    stage.innerHTML = '<div class="previewEmpty">이 브라우저에서는 3D 뷰(WebGL)를 쓸 수 없습니다. 정면 뷰를 이용해 주세요.</div>';
    return;
  }

  // 시야각 시뮬레이션 — 켜져 있으면 좌석마다 'LED가 제대로 보이는지'를 판정해 꼬리표를 단다.
  //   좌표·개수는 건드리지 않는다(새 배열에 grade만 더한다). 계산은 viewangle.js에 있다.
  // 지운 의자는 그림에서만 뺀다(배치는 그대로). 배치가 새로 만들어졌으면 기록을 비운다.
  seatEdit = reconcileSeatEdit(seatEdit, lay.items);
  saveLastScreen();   // 공간 타입 · 좌석 수 · 지운 의자가 바뀌면 기술 자료가 읽는 좌석 범위도 새로 적는다(DEC-256)
  const removedN = removedSeatCount(lay.items, seatEdit.removed);
  let items = removeSeats(lay.items, seatEdit.removed), viewSummary = null;
  if (pv3dShow.viewAngle) {
    const ann = annotateSeatViews(items, {
      cx: r.marginW + r.actualW / 2, cy: mount + r.actualH / 2,
      w: r.actualW, h: r.actualH,
    }, {
      seatTypes: ['seat', 'chair'],
      // 최적 시청 거리는 모델이 가진 실제 스펙(ovd_m)만 쓴다 — 없으면 거리 판정을 생략한다.
      ovdMm: (m && Number(m.ovd_m)) ? m.ovd_m * 1000 : null,
    });
    items = ann.items; viewSummary = ann.summary;
  }

  // LED 옆 보조 모니터 — 정면 뷰와 같은 함수(sideMonitorsFor)로 정한다.
  const sm = sideMonitorsFor(r, mount, sW);

  lastLedBox = { x: r.marginW, w: r.actualW, roomW: sW };
  // 앞벽 기둥이 LED 화면 가로 범위와 겹치면 알려 준다(기둥이 화면 앞을 가린다).
  const colHit = columnLedConflicts(columns3d, { W: sW, D }, { x: r.marginW, w: r.actualW });
  // 계산 결과를 '읽기만' 해서 넘긴다 — 크기·배열·하단 높이 모두 engine / room-presets 값 그대로.
  viewer3d.setModel(buildGLModel({
    space: { W: sW, H: sH, D, wallThk: num($('#wallThk')?.value),
      wallThkFront: num($('#wallThkFront')?.value ?? CONFIG_DEFAULTS.wallThkFront), columns: columns3d },
    led: {
      w: r.actualW, h: r.actualH, marginW: r.marginW, mount,
      cols: r.cols, rows: r.rows, depth: (m && m.depth) || 60,
      // 사이니지이면 3D 화면에 캐비닛 이음선을 그리지 않는다(DEC-326).
      signage: !!svMode,
      // 단독형 사이니지를 여러 대 붙였으면 화면 사이 이음선 자리(mm)를 넘긴다(DEC-202). 그 밖에는 빈 목록.
      seams: (svMode && svSizeInfo && svSizeInfo.seams) ? svSizeInfo.seams : [],
      // 양 끝이 다른 모델이면 화면마다 자리 · 크기(mm, 묶음 왼쪽 아래 기준)를 넘긴다(DEC-204). 그 밖에는 빈 목록.
      units: (svMode && svSizeInfo && svSizeInfo.mixed && svSizeInfo.units)
        ? svSizeInfo.units.map(un => ({ x: un.x, y: un.y, w: un.w, h: un.h })) : [],
    },
    items,
    // LED 화면 이미지 — 정면 뷰에서 넣은 그림을 3D에서도 그대로 쓴다(같은 맞춤·같은 위치).
    ledImage: (() => {
      const img = led3dImage() || led3dContentImage(r.actualW / r.actualH);   // 직접 넣은 이미지가 먼저, 없으면 화면 콘텐츠(DEC-311)
      if (!img || !img.complete || !img.naturalWidth) return null;
      if (!pvImage) return { img, mode: 'width', panX: 0.5, panY: 0.5, aspect: r.actualW / r.actualH, src: img.src };
      return { img, mode: pvImgMode, panX: pvImgPanX, panY: pvImgPanY,
        aspect: pvImgAspect || (img.naturalWidth / img.naturalHeight), src: pvImage };
    })(),
    show: { ...pv3dShow },
    roomType: roomTypeId,   // 바닥 마감(카펫/비닐)을 공간 타입에서 고른다
    design: designId,       // 위에서 정한 값을 그대로 — 배치와 렌더가 갈라지지 않게 한다
    sideMonitors: sm.monitors,
    renderMode: render3dMode,
    person: personFor3D(r, mount, sW, D, items),
  }));
  // 고를 수 있는 의자 목록을 새로 만들고, 사라진 의자는 고르기에서 뺀다.
  seatItemsByKey = new Map(pv3dShow.seats === false ? [] : items.filter(isSeatItem).map(it => [seatKey(it), it]));
  syncSeatSelection();

  // 배치 결과 안내 — 실제 놓인 좌석 수와, 방이 좁아 줄였을 때의 알림.
  //   좌석 수는 room-presets가 낸 값을 그대로 보여준다(여기서 새로 세지 않는다).
  syncSizeProxy();
  const note = $('#room3dNote');
  if (note) {
    const seats = (lay.placed.seats ?? lay.placed.chairs ?? lay.placed.consoles ?? 0) - removedN;
    const rowInfo = (lay.placed.rows && lay.placed.perRow)
      ? `${lay.placed.perRow}석 × ${lay.placed.rows}줄` : '';
    // 시야각 요약 — 등급별 좌석 수와 실제로 잰 값(거리·이탈각·화면 점유각).
    let vs = '';
    if (viewSummary && viewSummary.total) {
      const S = viewSummary;
      vs = `시야각 ${GRADE_LABELS.good} ${S.good} · ${GRADE_LABELS.warn} ${S.warn} · ${GRADE_LABELS.poor} ${S.poor}`
        + ` (거리 ${(S.minDist / 1000).toFixed(1)}~${(S.maxDist / 1000).toFixed(1)}m ·`
        + ` 최대 이탈 ${Math.round(S.maxOffAxis)}° · 최소 화면 점유 ${S.minSubtend.toFixed(1)}°)`;
    }
    note.textContent = [
      seats ? `배치 ${seats}석${rowInfo ? ` (${rowInfo})` : ''}${removedN ? ` · ${removedN}석 삭제` : ''}` : '',
      vs,
      ...lay.notes,
      ...sm.notes,
      colHit.length ? `기둥 ${colHit.join('·')}이(가) LED 화면 앞을 가립니다` : '',
      '끌기=회전 · 휠=확대 · ‘맞춤’=시점 복귀 · 의자 클릭=선택',
    ].filter(Boolean).join(' · ');
  }
}

// 시점 프리셋 선택칸을 채운다(기존 '시점' 선택칸을 그대로 쓴다 — 새 UI를 만들지 않는다).
function syncPresetSel() {
  const sel = $('#cubeView'); if (!sel) return;
  const want = CAMERA_PRESETS.map(p => p.id).join(',');
  if (sel.dataset.filled !== want) {
    sel.innerHTML = CAMERA_PRESETS.map(p => `<option value="${p.id}">${esc(p.label)}</option>`).join('');
    sel.dataset.filled = want;
  }
  if (viewer3d) presetId = viewer3d.getPreset();
  sel.value = presetId;
  syncPresetButtons();
}

// 아직 동작하지 않는 3D 조작 버튼은 숨긴다.
//   (마크업은 그대로 두고 표시만 끈다 — 기능이 붙으면 이 함수에서 한 줄씩 지우면 된다.)
//   STEP 2에서 시점 선택칸과 ◀ ▶ 는 되살렸다. 남은 것은 사람·치수·격자·포인트 벽·PNG.
// ── 3D 작업 영역 — 왼쪽 설정 패널 ───────────────────────────────────────────
// 패널 안의 컨트롤은 **새로 만들지 않고 pv3dBar 의 것을 옮겨 담는다**(appendChild는
// 노드를 '이동'시킨다). 그래서 상태도, 이벤트 연결도 그대로 유지된다 — 중복 상태가 없다.
// 3D 뷰를 떠날 때 원래 자리로 되돌린다.
let inspectorBuilt = false;

// 접이식 — 제목을 누르면 그 구역만 펼친다(DEC-327). 메뉴가 3D 그림보다 길어지면
//   아래쪽 설정을 바꿀 때 그림이 화면 밖으로 나가므로 한 번에 하나만 연다.
function inspectorSection(key, title) {
  const sec = document.createElement('div');
  sec.className = 'pv3dSec';
  sec.dataset.sec = key;
  const h = document.createElement('button');
  h.type = 'button';
  h.className = 'pv3dSecTitle';
  h.textContent = title;
  h.setAttribute('aria-expanded', 'false');
  h.setAttribute('aria-controls', `pv3dSec-${key}`);
  h.addEventListener('click', () => openInspectorSection(sec.classList.contains('open') ? null : key));
  sec.appendChild(h);
  const row = document.createElement('div');
  row.className = 'pv3dRow';
  row.id = `pv3dSec-${key}`;
  row.hidden = true;
  sec.appendChild(row);
  sec.body = row;
  return sec;
}
// key 구역만 펼치고 나머지는 접는다. null 이면 모두 접는다. 화면 상태라 저장하지 않는다.
function openInspectorSection(key) {
  const box = $('#pv3dInspector'); if (!box) return;
  for (const sec of box.querySelectorAll('.pv3dSec')) {
    const on = sec.dataset.sec === key;
    sec.classList.toggle('open', on);
    sec.querySelector('.pv3dSecTitle').setAttribute('aria-expanded', String(on));
    sec.querySelector('.pv3dRow').hidden = !on;
  }
  box.scrollTop = 0;   // 메뉴 안쪽만 맨 위로 — 페이지 스크롤은 움직이지 않는다
}

// 공간 크기 W × H × D — 01 카드의 입력칸을 그대로 쓰되, 패널에서도 고칠 수 있게
//   '대리 입력칸'을 둔다. 값은 언제나 01 카드가 원본이다(여기 따로 저장하지 않는다).
function buildSizeProxy() {
  const box = document.createElement('div');
  box.className = 'pv3dSize';
  for (const [id, label] of [['spaceW', 'W (m)'], ['spaceH', 'H (m)'], ['spaceD', 'D (m)']]) {
    const lab = document.createElement('label');
    const t = document.createElement('span'); t.textContent = label;
    const inp = document.createElement('input');
    inp.type = 'number'; inp.step = '0.1'; inp.min = '0';
    inp.dataset.proxy = id;
    if (id === 'spaceD') inp.placeholder = '자동';
    inp.addEventListener('input', () => {
      const src = $('#' + id); if (!src) return;
      src.value = inp.value;                                   // 원본에 그대로 옮긴다
      src.dispatchEvent(new Event('input', { bubbles: true })); // 원래 핸들러가 계산을 돌린다
    });
    lab.append(t, inp);
    box.appendChild(lab);
  }
  return box;
}

// 벽 4면 켜고 끄기 — 어느 벽을 보여줄지 직접 고른다.
//   (카메라 쪽 벽까지 켜면 방 안이 안 보이므로 기본은 2면만 켜 둔다)
function buildWallToggles() {
  const box = document.createElement('div');
  box.className = 'pv3dWalls';
  const lab = document.createElement('span');
  lab.className = 'pv3dWallsLab';
  lab.textContent = '벽면';
  box.appendChild(lab);
  for (const [key, text, title] of [
    ['front', '앞', 'LED가 붙은 벽'],
    ['back', '뒤', '반대편 벽'],
    ['left', '좌', '왼쪽 벽'],
    ['right', '우', '오른쪽 벽'],
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pvTog pv3dWallBtn' + (pv3dShow.walls[key] ? ' on' : '');
    b.dataset.t3dwall = key;
    b.title = title;
    b.textContent = text;
    box.appendChild(b);
  }
  return box;
}

// ── 3D 의자 고르기·지우기(오너 요청 2026-10-19) ──
//   의자(객석·스툴·라운지 포함)만 고른다. 클릭 = 하나만, Shift(또는 Ctrl)+클릭 = 더하기/빼기,
//   빈 곳 클릭 = 고르기 해제. Delete 키나 '선택 삭제'로 지우고 '삭제 되돌리기'로 모두 살린다.
function onSeatPick(item, { shift } = {}) {
  const k = item && isSeatItem(item) ? seatKey(item) : null;
  if (!k || !seatItemsByKey.has(k)) { if (!shift && seatSel.size) { seatSel = new Set(); syncSeatSelection(); } return; }
  const next = shift ? new Set(seatSel) : new Set();
  if (seatSel.has(k) && (shift || seatSel.size === 1)) next.delete(k); else next.add(k);
  seatSel = next;
  if (next.size) openInspectorSection('seats');   // 고른 의자를 지우는 버튼이 접혀 있지 않게
  syncSeatSelection();
}
function syncSeatSelection() {
  seatSel = new Set([...seatSel].filter(k => seatItemsByKey.has(k)));
  viewer3d?.setSelection([...seatSel].map(k => seatItemsByKey.get(k)));
  const info = $('#seatSelInfo');
  if (info) info.textContent = seatSel.size ? `${seatSel.size}개 선택` : '3D 에서 의자를 누르세요';
  const del = $('[data-seatact="del"]'), back = $('[data-seatact="restore"]');
  if (del) del.disabled = !seatSel.size;
  if (back) { back.disabled = !seatEdit.removed.length; back.textContent = seatEdit.removed.length ? `삭제 되돌리기 (${seatEdit.removed.length})` : '삭제 되돌리기'; }
}
function deleteSelectedSeats() {
  if (!seatSel.size) return;
  seatEdit = { ...seatEdit, removed: [...new Set([...seatEdit.removed, ...seatSel])] };
  seatSel = new Set();
  renderPreview(); saveLastSession();
}
function restoreSeats() {
  if (!seatEdit.removed.length) return;
  seatEdit = { ...seatEdit, removed: [] };
  renderPreview(); saveLastSession();
}
function buildSeatEditBar() {
  const box = document.createElement('div');
  box.className = 'pv3dSeatEdit';
  box.innerHTML = `<div class="pv3dWalls"><span class="pv3dWallsLab">의자</span><span id="seatSelInfo" class="pv3dSeatInfo"></span></div>
    <div class="pv3dSeatBtns">
      <button type="button" class="tiny ghost danger" data-seatact="del" disabled title="고른 의자를 지웁니다(Delete 키)">선택 삭제</button>
      <button type="button" class="tiny ghost" data-seatact="restore" disabled title="지운 의자를 모두 되살립니다">삭제 되돌리기</button>
    </div>
    <div class="pv3dColsHint">의자를 누르면 고릅니다. Shift+클릭으로 여러 개를 고르고 Delete 키로 지웁니다. 방 크기나 좌석 수를 바꾸면 지운 기록이 비워집니다</div>`;
  box.addEventListener('click', e => {
    const a = e.target.closest('button[data-seatact]')?.dataset.seatact;
    if (a === 'del') deleteSelectedSeats();
    else if (a === 'restore') restoreSeats();
  });
  return box;
}
// Delete·Backspace — 3D 뷰에서 의자를 골라 둔 동안만. 입력칸에 쓰는 중이면 건드리지 않는다.
window.addEventListener('keydown', e => {
  if ((e.key !== 'Delete' && e.key !== 'Backspace') || pvView !== '3d' || !seatSel.size) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  e.preventDefault();
  deleteSelectedSeats();
});

// LED 가로 위치 — 앞벽 위에서 LED 를 좌우로 옮긴다(오너 요청 2026-10-19). 높이는 '디스플레이 하단 높이'가 정한다.
//   버튼은 빠른 선택(왼쪽 벽에 붙임·가운데·오른쪽 벽에 붙임), 칸은 가운데에서 옮길 거리(mm, + = 오른쪽)다.
//   가구는 방 가운데에 그대로 둔다(오너 선택). 계산 결과는 바뀌지 않고 위치만 바뀐다.
function buildLedPosField() {
  const wrap = document.createDocumentFragment();
  const box = document.createElement('div');
  box.className = 'pv3dWalls pv3dLedPos';
  box.innerHTML = '<span class="pv3dWallsLab">LED 위치</span>'
    + [['left', '왼쪽', 'LED 를 왼쪽 벽에 붙입니다'], ['center', '가운데', 'LED 를 앞벽 가운데에 둡니다'],
       ['right', '오른쪽', 'LED 를 오른쪽 벽에 붙입니다']]
      .map(([k, t, title]) => `<button type="button" class="pvTog pv3dWallBtn" data-ledpos="${k}" title="${title}">${t}</button>`).join('');
  box.addEventListener('click', e => {
    const b = e.target.closest('button[data-ledpos]'); if (!b) return;
    const t = resolvePreviewTargetCentered();
    const max = t.r ? ledPlacement(spaceWmm(), t.r.actualW, 0).maxOffset : 0;
    ledOffsetX = b.dataset.ledpos === 'left' ? -max : b.dataset.ledpos === 'right' ? max : 0;
    renderPreview(); saveLastSession();
  });
  const lab = document.createElement('label');
  lab.className = 'pv3dField';
  lab.title = '앞벽 가운데에서 LED 를 옮길 거리(mm). + 는 오른쪽, - 는 왼쪽입니다. 벽 밖으로는 나가지 않습니다';
  const t = document.createElement('span'); t.textContent = 'LED 가로 이동 (mm)';
  const inp = document.createElement('input');
  inp.type = 'number'; inp.id = 'ledOffsetX'; inp.step = '50';
  inp.value = String(Math.round(ledOffsetX));
  inp.addEventListener('input', () => { ledOffsetX = num(inp.value); renderPreview(); });
  // 다 넣고 나면 벽 안에 들어가는 값으로 맞춰 둔다(칸에 보이는 값 = 실제 위치).
  inp.addEventListener('change', () => {
    const c = resolvePreviewTargetCentered();
    if (c.r) ledOffsetX = ledPlacement(spaceWmm(), c.r.actualW, ledOffsetX).offset;
    renderPreview(); saveLastSession();
  });
  lab.append(t, inp);
  wrap.append(box, lab);
  return wrap;
}
// 칸과 버튼을 실제 위치에 맞춘다. 입력 중인 칸은 건드리지 않는다.
function syncLedPosCtl(p) {
  const inp = $('#ledOffsetX');
  if (inp && document.activeElement !== inp) inp.value = String(Math.round(p ? p.offset : ledOffsetX));
  const on = !p ? '' : (p.maxOffset > 0 && p.offset <= -p.maxOffset + 0.5) ? 'left'
    : (p.maxOffset > 0 && p.offset >= p.maxOffset - 0.5) ? 'right' : p.offset === 0 ? 'center' : '';
  for (const b of document.querySelectorAll('button[data-ledpos]')) b.classList.toggle('on', b.dataset.ledpos === on);
}

// 벽 두께(mm) — 3D 뷰 전용 표시 설정. 방 안쪽 치수(W×H×D)는 건드리지 않는다.
//   앞벽(LED 벽)과 옆벽(좌·우·뒤)을 따로 받는다(오너 2026-10-02). 둘 다 기본 100mm.
function buildWallThkField() {
  const wrap = document.createDocumentFragment();
  for (const [id, label, key] of [['wallThkFront', '앞벽 두께 (mm)', 'wallThkFront'], ['wallThk', '옆벽 두께 (mm)', 'wallThk']]) {
    const lab = document.createElement('label');
    lab.className = 'pv3dField';
    const t = document.createElement('span'); t.textContent = label;
    const inp = document.createElement('input');
    inp.type = 'number'; inp.id = id; inp.min = '0'; inp.max = '600'; inp.step = '10';
    // 3D 패널은 처음 열 때 만들어진다 — 그 전에 불러온 구성 값(wallThk3d)이 있으면 그 값으로 시작한다.
    inp.value = String(wallThk3d[key] ?? CONFIG_DEFAULTS[key]);
    inp.title = '벽은 방 바깥쪽으로 두꺼워집니다 — 안쪽 공간 크기는 그대로입니다. 방 안으로 튀어나온 모양은 아래 \'기둥\'으로 넣습니다';
    inp.addEventListener('input', () => { wallThk3d[key] = num(inp.value); renderPreview(); });
    inp.addEventListener('change', () => saveLastSession());
    lab.append(t, inp);
    wrap.appendChild(lab);
  }
  return wrap;
}

// 기둥 — 벽에 붙어 방 안쪽으로 튀어나온 사각 기둥(바닥~천장). 3D 그림 전용, 구성과 함께 저장한다.
//   자리·크기 정리는 gl-model.columnBoxes 가 한다. 여기서는 입력만 받는다.
const COLUMN_WALL_LABELS = [['front', '앞'], ['left', '좌'], ['right', '우'], ['back', '뒤']];   // 벽면 버튼과 같은 이름
function buildColumnEditor() {
  const box = document.createElement('div');
  box.className = 'pv3dCols';
  box.id = 'pv3dCols';
  renderColumnEditor(box);
  return box;
}
function renderColumnEditor(box = $('#pv3dCols')) {
  if (!box) return;
  const rows = columns3d.map((c, i) => `
    <div class="pv3dColRow" data-col="${i}">
      <div class="pv3dColHead"><span>기둥 ${i + 1}</span>
        <button type="button" class="tiny ghost danger" data-colact="del" data-col="${i}" title="이 기둥 삭제">삭제</button></div>
      <label class="pv3dField"><span>벽</span><select data-colkey="wall" data-col="${i}">${
        COLUMN_WALL_LABELS.map(([v, t]) => `<option value="${v}"${c.wall === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="pv3dField" title="앞·뒤 벽은 왼쪽 벽에서, 좌·우 벽은 LED 벽에서 기둥 중심까지의 거리"><span>위치</span><input type="number" min="0" step="50" data-colkey="pos" data-col="${i}" value="${Math.round(c.pos)}"/></label>
      <label class="pv3dField" title="벽을 따라 잰 기둥 가로(mm)"><span>가로</span><input type="number" min="100" step="50" data-colkey="w" data-col="${i}" value="${c.w}"/></label>
      <label class="pv3dField" title="벽에서 방 안쪽으로 튀어나온 깊이(mm)"><span>깊이</span><input type="number" min="50" step="50" data-colkey="d" data-col="${i}" value="${c.d}"/></label>
    </div>`).join('');
  box.innerHTML = `<div class="pv3dColsHead"><span class="pv3dWallsLab">기둥</span>
      <button type="button" class="tiny ghost" data-colact="add"${columns3d.length >= MAX_COLUMNS ? ' disabled' : ''}
        title="LED 옆에 600×600mm 기둥을 세웁니다 — 위치·크기는 아래 칸에서 고칩니다">+ 기둥 추가</button></div>${rows}
    <div class="pv3dColsHint">위치: 앞·뒤 벽은 왼쪽 벽에서, 좌·우 벽은 LED 벽에서 기둥 중심까지(mm)</div>`;
}
// 새 기둥의 첫 자리 — LED 왼쪽 옆(100mm 띄움), 이미 있으면 오른쪽 옆. 자리가 없으면 벽 가운데.
function nextColumnPos() {
  const L = lastLedBox, w = COLUMN_DEFAULT.w;
  if (!L) return spaceWmm() / 2;
  const left = L.x - 100 - w / 2, right = L.x + L.w + 100 + w / 2;
  const used = columns3d.filter(c => c.wall === 'front').map(c => c.pos);
  const free = p => p >= w / 2 && p <= L.roomW - w / 2 && !used.some(u => Math.abs(u - p) < w);
  return [left, right].find(free) ?? L.roomW / 2;
}
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-colact]'); if (!b) return;
  if (b.dataset.colact === 'add' && columns3d.length < MAX_COLUMNS) {
    columns3d.push({ wall: 'front', pos: Math.round(nextColumnPos()), w: COLUMN_DEFAULT.w, d: COLUMN_DEFAULT.d });
  } else if (b.dataset.colact === 'del') {
    columns3d.splice(Number(b.dataset.col), 1);
  } else return;
  renderColumnEditor(); renderPreview(); saveLastSession();
});
// 숫자는 입력하는 동안 바로 그린다(목록은 다시 만들지 않는다 — 입력 중 포커스 유지).
document.addEventListener('input', e => {
  const el = e.target.closest('[data-colkey]'); if (!el) return;
  const c = columns3d[Number(el.dataset.col)]; if (!c) return;
  c[el.dataset.colkey] = el.dataset.colkey === 'wall' ? el.value : num(el.value);
  renderPreview();
});
document.addEventListener('change', e => { if (e.target.closest('[data-colkey]')) saveLastSession(); });

// 시점 옵션 — 화각 슬라이더 + 평면도 원근 토글.
//   화각을 바꾸면 각 시점이 정해 둔 화각에 같은 비율이 곱해진다(시점끼리의 성격 차이는 유지).
function buildViewOptionFields() {
  const wrap = document.createDocumentFragment();

  const lab = document.createElement('label');
  lab.className = 'pv3dField pv3dFov';
  const t = document.createElement('span');
  t.textContent = `화각 ${view3dOpts.fov}°`;
  const inp = document.createElement('input');
  inp.type = 'range'; inp.id = 'view3dFov';
  inp.min = String(FOV_RANGE.min); inp.max = String(FOV_RANGE.max); inp.step = String(FOV_RANGE.step);
  inp.value = String(view3dOpts.fov);
  inp.title = '좁을수록 망원(원근이 약해 도면처럼) · 넓을수록 광각(공간이 넓어 보임)';
  inp.addEventListener('input', () => {
    view3dOpts.fov = clampFov(inp.value);
    t.textContent = `화각 ${view3dOpts.fov}°`;
    viewer3d?.setViewOptions(view3dOpts, { animate: false });
  });
  lab.append(t, inp);
  wrap.appendChild(lab);

  // 표현 방식 — 심플 / 실사. 형상·치수·계산은 어느 쪽에서도 같고 빛과 재질만 달라진다.
  const seg = document.createElement('div');
  seg.className = 'seg pv3dModeSeg';
  seg.id = 'render3dMode';
  for (const m of Object.values(RENDER_MODES)) {
    const mb = document.createElement('button');
    mb.type = 'button';
    mb.dataset.rmode = m.id;
    mb.textContent = m.label;
    mb.className = render3dMode === m.id ? 'on' : '';
    mb.title = m.id === 'simple'
      ? '그림자와 재질 무늬를 끈 평평한 그림 — 배치 검토·흑백 인쇄·느린 기기에 좋습니다'
      : '접촉 그림자와 재질 무늬가 들어간 건축 시각화 느낌';
    mb.addEventListener('click', () => {
      if (render3dMode === m.id) return;
      render3dMode = m.id;
      for (const o of seg.querySelectorAll('button')) o.classList.toggle('on', o.dataset.rmode === m.id);
      renderPreview();
    });
    seg.appendChild(mb);
  }
  wrap.appendChild(seg);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pvTog' + (view3dOpts.topPerspective ? ' on' : '');
  btn.id = 'view3dTopPersp';
  btn.title = '평면도를 원근이 있는 3D로 봅니다. 끄면 폭을 그대로 비교할 수 있는 정사투영(도면)입니다';
  btn.innerHTML = '<span class="dot"></span>평면도 원근';
  btn.addEventListener('click', () => {
    view3dOpts.topPerspective = !view3dOpts.topPerspective;
    btn.classList.toggle('on', view3dOpts.topPerspective);
    viewer3d?.setViewOptions(view3dOpts);
  });
  wrap.appendChild(btn);
  wrap.append(...buildEyeField());
  return wrap;
}

// 눈높이 — 정면·좌측 코너·우측 코너 시점의 카메라 높이(오너 요청 2026-10-20).
//   기본은 의자에 앉았을 때의 눈높이 1.2 m. '자동'은 시점마다 정해 둔 높이(예전 그림)다.
function buildEyeField() {
  const box = document.createElement('div');
  box.className = 'pv3dWalls pv3dEye';
  box.innerHTML = '<span class="pv3dWallsLab">눈높이</span>'
    + [[String(EYE3D.seated), '앉음', '의자에 앉았을 때의 눈높이(1.2 m)'], [String(EYE3D.standing), '서서', '서서 볼 때의 눈높이(1.6 m)'],
       ['auto', '자동', '시점마다 정해 둔 높이(예전 시점)']]
      .map(([v, t, title]) => `<button type="button" class="pvTog pv3dWallBtn" data-eye3d="${v}" title="${title}">${t}</button>`).join('');
  const lab = document.createElement('label');
  lab.className = 'pv3dField';
  lab.title = '정면·좌측 코너·우측 코너 시점의 카메라 높이(바닥에서 mm). 비우면 시점마다 정해 둔 높이입니다';
  const t = document.createElement('span'); t.textContent = '눈높이 (mm)';
  const inp = document.createElement('input');
  inp.type = 'number'; inp.id = 'eye3d'; inp.step = '50'; inp.min = String(EYE3D.min); inp.max = String(EYE3D.max);
  inp.placeholder = '자동';
  const apply = v => {
    view3dOpts.eye = clampEyeMm(v);
    syncEyeField();
    viewer3d?.setViewOptions({ eye: view3dOpts.eye });
    saveLastSession();
  };
  box.addEventListener('click', e => {
    const b = e.target.closest('button[data-eye3d]'); if (!b) return;
    apply(b.dataset.eye3d === 'auto' ? null : b.dataset.eye3d);
  });
  inp.addEventListener('change', () => apply(inp.value));
  lab.append(t, inp);
  return [box, lab];
}
function syncEyeField() {
  const inp = $('#eye3d');
  if (inp && document.activeElement !== inp) inp.value = view3dOpts.eye == null ? '' : String(view3dOpts.eye);
  const on = view3dOpts.eye == null ? 'auto' : String(view3dOpts.eye);
  for (const b of document.querySelectorAll('button[data-eye3d]')) b.classList.toggle('on', b.dataset.eye3d === on);
}

// 대리 입력칸을 원본 값에 맞춘다(01 카드에서 바꿨을 때 따라오도록).
function syncSizeProxy() {
  for (const inp of document.querySelectorAll('.pv3dSize input[data-proxy]')) {
    const src = $('#' + inp.dataset.proxy);
    if (src && document.activeElement !== inp) inp.value = src.value;
  }
}

function buildInspector() {
  const box = $('#pv3dInspector'); if (!box || inspectorBuilt) return;
  const bar = $('#pv3dBar');
  const presetBar = $('#pv3dPresetBar'), tools = $('#pv3dTools');

  // [공간 설정] 공간 타입 + 공간 크기
  const s1 = inspectorSection('space', '공간 설정');
  const typeField = $('#roomType')?.closest('.pv3dField');
  if (typeField) s1.body.appendChild(typeField);     // 이동(복제 아님)
  const designField = $('#roomDesignField');
  if (designField) s1.body.appendChild(designField);
  s1.body.appendChild(buildSizeProxy());
  s1.body.appendChild(buildWallThkField());
  s1.body.appendChild(buildLedPosField());

  // [좌석 설정] 타입별 옵션(줄 수·줄당 좌석·통로 등) — renderRoomOptions가 채우는 그릇
  const s2 = inspectorSection('seats', '좌석 설정');
  const opts = $('#roomOpts');
  if (opts) s2.body.appendChild(opts);
  s2.body.appendChild(buildSeatEditBar());

  // [설치 요소] 무대는 좌석 옵션 안에 있으므로 renderRoomOptions가 옮겨 준다.
  const s3 = inspectorSection('elements', '설치 요소');
  s3.id = 'pv3dElements';
  s3.body.appendChild(buildWallToggles());
  s3.body.appendChild(buildColumnEditor());
  for (const sel of ['[data-t3d="person"]', '#person3dSel', '[data-t3d="dims"]',
                     '[data-t3d="grid"]', '[data-t3d="accentWall"]', '[data-t3d="ceiling"]',
                     '[data-t3d="viewAngle"]', '[data-t3d="seats"]', '[data-t3d="desks"]']) {
    const el = bar?.querySelector(sel);
    if (el) s3.body.appendChild(el);
  }

  // [시점] 화각 · 평면도 원근
  const s4 = inspectorSection('view', '표현 · 시점');
  s4.body.appendChild(buildViewOptionFields());
  syncEyeField();

  // 좁은 화면에서 패널을 접었다 펴는 버튼(넓은 화면에서는 CSS가 숨긴다).
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'pv3dPanelToggle';
  toggle.textContent = '공간·좌석 설정';
  toggle.addEventListener('click', () => {
    $('#stage3d')?.classList.toggle('pv3dOpenPanel');
    viewer3d?.resize();   // 패널 높이가 바뀌면 캔버스 크기도 다시 잡는다
  });
  box.appendChild(toggle);

  box.append(s1, s2, s3, s4);
  openInspectorSection('space');

  // 시점 프리셋 — 캔버스 아래 가운데. 기존 선택칸(#cubeView)은 숨기고 값만 공유한다.
  if (presetBar) {
    renderPresetBar();
    presetBar.addEventListener('click', e => {
      // 편집 토글 — 켜면 '＋'(현재 화면 저장)와 저장한 시점의 '×'(삭제)가 보인다
      if (e.target.closest('[data-viewedit]')) {
        viewEditMode = !viewEditMode;
        renderPresetBar();
        return;
      }
      // ＋ — 지금 보이는 화면을 그대로 저장
      if (e.target.closest('[data-viewadd]')) { saveCurrentView(); return; }
      // × — 저장한 시점 삭제
      const del = e.target.closest('[data-viewdel]');
      if (del) {
        customViews = customViews.filter(v => v.id !== del.dataset.viewdel);
        if (presetId === del.dataset.viewdel) presetId = PREVIEW_DEFAULT_PRESET;
        renderPresetBar(); saveLastSession();
        return;
      }
      const btn = e.target.closest('button[data-preset]'); if (!btn) return;
      const id = btn.dataset.preset;
      const saved = customViews.find(v => v.id === id);
      if (saved) { presetId = id; viewer3d?.applyPose(saved); renderPresetBar(); }
      else { presetId = cameraPreset(id).id; viewer3d?.setPreset(presetId); syncPresetSel(); }
    });
  }
  // 보조 도구 — 캔버스 오른쪽 위
  if (tools) for (const id of ['#btn3dReset', '#btn3dPng']) {
    const el = bar?.querySelector(id);
    if (el) tools.appendChild(el);
  }
  // '초기화'는 기본 시점(실내)으로 돌아가는 버튼 — '맞춤'(지금 시점 재정렬)과 역할이 다르다.
  if (tools && !$('#btn3dHome')) {
    const home = document.createElement('button');
    home.type = 'button'; home.id = 'btn3dHome'; home.className = 'tiny ghost';
    home.title = '기본 시점(실내)으로 돌아가기';
    home.textContent = '초기화';
    home.addEventListener('click', () => { viewer3d?.resetView(); syncPresetSel(); });
    tools.insertBefore(home, tools.firstChild);
  }

  // 배치 안내(좌석 수·자동 축소)는 패널 맨 아래에
  const note = $('#room3dNote');
  if (note) box.appendChild(note);

  inspectorBuilt = true;
}

// 시점 막대를 다시 그린다 — 기본 6종 + 저장한 시점 + 편집 토글(+ 추가/삭제).
function renderPresetBar() {
  const bar = $('#pv3dPresetBar'); if (!bar) return;
  const esc2 = t => esc(String(t));
  let html = CAMERA_PRESETS
    .map(p => `<button type="button" data-preset="${p.id}">${esc2(p.label)}</button>`).join('');
  if (customViews.length) {
    html += '<span class="pv3dPresetSep"></span>';
    html += customViews.map(v => `<button type="button" class="saved" data-preset="${esc2(v.id)}">`
      + `${esc2(v.label)}`
      + (viewEditMode ? `<i class="pv3dDel" data-viewdel="${esc2(v.id)}" title="이 시점 삭제">×</i>` : '')
      + '</button>').join('');
  }
  html += '<span class="pv3dPresetSep"></span>';
  html += `<button type="button" class="pv3dEdit${viewEditMode ? ' on' : ''}" data-viewedit`
    + ' title="시점 저장/삭제 켜기">시점 저장</button>';
  if (viewEditMode) {
    html += '<button type="button" class="pv3dAdd" data-viewadd title="지금 보이는 화면을 시점으로 저장">＋</button>';
  }
  bar.innerHTML = html;
  syncPresetButtons();
}

// 지금 보이는 화면을 그대로 시점으로 저장한다(구성과 함께 저장되어 다음에도 남는다).
function saveCurrentView() {
  const pose = viewer3d?.getPose();
  if (!pose) { alert('먼저 3D 뷰를 표시한 뒤 저장하세요.'); return; }
  if (customViews.length >= 24) { alert('저장한 시점은 최대 24개까지입니다. 하나 지우고 다시 저장하세요.'); return; }
  const base = `${roomType(roomTypeId).label} 시점`;
  let n = customViews.length + 1;
  while (customViews.some(v => v.label === `${base} ${n}`)) n++;
  const id = 'cv' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  customViews.push({ id, label: `${base} ${n}`, ...pose });
  presetId = id;
  renderPresetBar();
  saveLastSession();
}

// 프리셋 버튼의 선택 표시를 현재 시점에 맞춘다.
function syncPresetButtons() {
  for (const b of document.querySelectorAll('#pv3dPresetBar button[data-preset]')) {
    b.classList.toggle('on', b.dataset.preset === presetId);
  }
}

function applyStagedUi() {
  const show = (el, on) => { if (el) el.hidden = !on; };
  buildInspector();
  // 3D에서는 위쪽 가로 막대를 쓰지 않는다 — 컨트롤은 전부 왼쪽 패널·캔버스 위로 옮겨 갔다.
  //   안내 문구(#room3dNote)만 막대에 남겨 보여 준다.
  show($('#pv3dBar'), false);
  show($('[data-t3d="person"]'), true);     // 사람 — STEP 6
  show($('#person3dSel'), true);
  show($('#btn3dPng'), true);              // PNG 저장 — FINAL STEP
  syncPerson3dSel();
  syncSizeProxy();
  renderPresetBar();
}

// 3D에 세울 사람 — 정면 뷰와 같은 인물·같은 키를 쓴다(pvPerson · PEOPLE).
//   자리는 room-presets 의 personSpot 이 정한다(LED 옆 빈 곳). 여기서 새로 정하지 않는다.
function personFor3D(r, mount, sW, D, items) {
  if (!pv3dShow.person) return null;
  const who = PEOPLE[person3dKey()];
  const spot = personSpot({ W: sW, D }, { x: r.marginW, w: r.actualW, h: r.actualH, y: mount }, items, designId);
  return { x: spot.x, z: spot.z, heightMm: who.hMM, img: person3dImage() };
}

// 공간 타입 선택 + 그 타입의 옵션 입력칸을 그린다(타입마다 옵션이 다르므로 매번 새로 만든다).
/**
 * 공간 디자인 선택칸을 채운다.
 *   **고를 것이 둘 이상일 때만 보여 준다** — 하나뿐이면 '선택'이 아니라 안내 문구일 뿐이고,
 *   아직 디자인이 붙지 않은 용도(강의실·강당·아이디에이션)는 목록 자체가 비어 있다.
 *   지금 이 규칙이 실제로 뜻하는 것은 '**회의실에만** 나온다'이다(상황실은 디자인이 1종).
 *   용도 이름을 코드에 박지 않았으므로, 나중에 상황실 디자인이 2종이 되면 저절로 따라온다.
 */
function renderRoomDesigns() {
  const sel = $('#roomDesign'); const field = $('#roomDesignField');
  if (!sel || !field) return;
  const list = designsFor(roomTypeId);
  const show = list.length > 1;
  field.hidden = !show;
  if (!show) { sel.innerHTML = ''; return; }
  sel.innerHTML = list.map(d => `<option value="${esc(d.id)}">${esc(d.label)}</option>`).join('');
  sel.value = designId;
}

function renderRoomOptions() {
  const sel = $('#roomType'); if (!sel) return;
  if (!sel.options.length) sel.innerHTML = ROOM_TYPES.map(t => `<option value="${t.id}">${esc(t.label)}</option>`).join('');
  sel.value = roomTypeId;
  const box = $('#roomOpts'); if (!box) return;
  // 옵션 중에는 **특정 공간 디자인에서만** 쓰는 것이 있다(대회의실 테이블 방향).
  //   그 디자인이 아니면 화면에 내보내지 않는다 — 눌러도 적용되지 않는 칸을 보여 주지 않는다.
  //   **다른 옵션 값에 따라** 보이는 것도 있다(V자 추가 열은 테이블 모양이 V자형일 때만) — 현재 값을 넘긴다.
  box.innerHTML = optionsForDesign(roomTypeId, designId, roomOpts).map(o => {
    const v = roomOpts[o.key];
    if (o.type === 'toggle') {
      return `<button type="button" class="pvTog${v ? ' on' : ''}" data-ropt="${o.key}"><span class="dot"></span>${esc(o.label)}</button>`;
    }
    if (o.type === 'number') {
      // suggest 가 있으면 **고정 목록이 아니라 추천 목록**을 띄운다.
      //   직접 타이핑한 값도 그대로 쓰이고, 추천은 자주 쓰는 규격을 빨리 고르라고 두는 것이다.
      return `<label class="pv3dField"><span>${esc(o.label)}</span>${suggestInputHTML(o, 'data-ropt', v)}</label>`;
    }
    const opts = o.choices.map(c => `<option value="${c.value}"${c.value === v ? ' selected' : ''}>${esc(c.label)}</option>`).join('');
    return `<label class="pv3dField"><span>${esc(o.label)}</span><select data-ropt="${o.key}">${opts}</select></label>`;
  }).join('');
}

// 3D 뷰의 인물 선택 상자를 채운다(정면 뷰의 목록·선택값을 그대로 공유).
function syncPerson3dSel() {
  const sel = $('#person3dSel'); if (!sel) return;
  if (!sel.options.length) {
    sel.innerHTML = Object.entries(PEOPLE).filter(([, v]) => !v.seated)
      .map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
  }
  sel.value = person3dKey();
  sel.disabled = !pv3dShow.person;
}


// 정면 뷰 ↔ 3D 뷰 전환. 2D 전용 컨트롤(신호·사람 토글)은 3D에서 숨긴다.
function setPreviewView(v) {
  pvView = (v === '3d') ? '3d' : '2d';
  $('#pvViewMode')?.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.view === pvView));
  const is3d = pvView === '3d';
  if ($('#pv3dBar')) $('#pv3dBar').hidden = !is3d;
  // 3D에서도 'Fullscreen'은 쓸 수 있어야 한다 — 막대는 남기고 2D 전용 버튼만 숨긴다.
  if ($('#pvToggles')) {
    $('#pvToggles').hidden = false;
    for (const el of $('#pvToggles').children) {
      const keep = el.dataset.act === 'zoom';   // Fullscreen 버튼
      el.hidden = is3d && !keep;
    }
  }
  if ($('#signalMode')) $('#signalMode').hidden = is3d;
  if (!is3d && $('#stage3d')) { $('#stage3d').hidden = true; $('#stage').hidden = false; }
  if (is3d) { renderRoomDesigns(); renderRoomOptions(); applyStagedUi(); syncPresetSel(); }
  renderPreview();
}

$('#pvViewMode')?.addEventListener('click', e => {
  const b = e.target.closest('button[data-view]'); if (!b) return;
  setPreviewView(b.dataset.view);
});

$('#person3dSel')?.addEventListener('change', () => {
  pvPerson = $('#person3dSel').value;   // 정면 뷰와 같은 값을 쓰므로 양쪽에 함께 반영된다
  syncPvToggles();
  renderPreview();
});

// ── LED 설치 크기 '자동' (PHASE 9-c) · 자동/직접 상태 (PHASE 11-a) ─────────────────
// 강당은 방이 깊을수록 뒷자리가 멀어지는데, ② 칸의 기본값(4,000×2,300)은 방 크기를 보지
//   않는다. 그래서 대강당에서 화면이 벽의 점처럼 보였다(실내 시점 점유 1.55%).
//   **사람이 ② 칸에 숫자를 넣기 전까지만** 공간 타입·크기에 맞는 값을 제안한다.
//   제안하는 것은 '얼마나 큰 화면을 세울지'라는 요청값뿐이고, 캐비닛 수·전력 같은 산출은
//   늘 하던 대로 그 요청값을 채우는 계산으로 나온다(지어낸 수치가 아니다).
// 상태 규칙은 led-request.js 에 있다 — 'auto'(손대지 않음) / 'manual'(사람이 넣음).
//   상태는 구성과 함께 저장된다(PHASE 11-a). 예전에는 저장되지 않아 새로 고칠 때마다 'manual' 로
//   떨어졌고, 그래서 두 번째 방문부터 강당 자동 크기가 돌지 않았다(PHASE 11-0 P1-①).
let ledSizeAuto = true;

/**
 * LED 크기 판단에 쓰는 배치 정보 — 마지막 줄 위치(강당)와 가장 먼 시청 자리(권장 크기).
 *   배치 계산은 가볍지 않으므로 입력이 같으면 직전 결과를 그대로 쓴다(PHASE 11-c).
 *   배치에 넘기는 값은 예전 autoLedTarget 과 같다(LED 폭은 넘기지 않는다).
 */
let ledLayoutMemo = { key: '', info: null };
function ledLayoutInfo() {
  const sW = spaceWmm(), sH = spaceHmm();
  const D = spaceDmm() || autoDepthForType(roomTypeId, sW);
  const baseH = num($('#baseHeight')?.value);
  const key = JSON.stringify([roomTypeId, designId, roomOpts, sW, D, baseH]);
  if (ledLayoutMemo.key !== key) {
    const lay = layoutRoom(roomTypeId, roomOpts, { W: sW, D, ledBottom: baseH, design: designId });
    const lastRowZ = Number(lay?.placed?.firstRowZ) > 0
      ? lay.placed.firstRowZ + (lay.placed.rows - 1) * lay.placed.pitchZ : 0;
    ledLayoutMemo = { key, info: { lastRowZ, farViewerMm: farthestViewerMm(lay), lay } };
  }
  return { sW, sH, D, baseH, ...ledLayoutMemo.info };
}

/** 'auto' 상태라면 지금 방에서 ② 칸에 있어야 할 값. 강당이면 권장값, 그 밖이면 제품 기본값. */
function autoLedTarget() {
  // 마지막 줄 위치는 배치 계산이 안다 — 화면 높이 기준(가장 먼 좌석 ÷ 6)에 그 값을 쓴다.
  const { sW, sH, D, baseH, lastRowZ } = ledLayoutInfo();
  const size = auditoriumLedSize(roomTypeId, { W: sW, H: sH, D, ledBottom: baseH, lastRowZ });
  // 강당이 아니면 제품 기본값이다 — 강당 권장값을 다른 용도로 끌고 가지 않는다(P1-②).
  return autoLedRequest(size);
}

/**
 * 지금 방의 **권장 크기**(PHASE 11-c). 제안일 뿐이고 ② 칸을 바꾸지 않는다.
 *   강당은 기존 강당 규칙(마지막 줄 기준)을, 그 밖은 Recommendation V1 을 쓴다.
 */
function currentLedRecommendation() {
  const { sW, sH, D, baseH, lastRowZ, farViewerMm } = ledLayoutInfo();
  const m = models.find(x => x.id === selectedId);
  const isHall = /^hall_/.test(roomTypeId);
  return recommendLedSize({ roomTypeId, designId, room: { W: sW, H: sH, D, ledBottom: baseH },
    farViewerMm: isHall ? lastRowZ : farViewerMm,
    frameClearanceMm: m ? frameClearanceMm(m.series) : undefined });
}

/** 'auto' 상태면 ② 칸을 지금 방에 맞춘다. 값을 바꿨으면 true. 'manual' 이면 손대지 않는다. */
function applyAutoLedSize() {
  if (!ledSizeAuto) return false;
  const wEl = $('#ledW'), hEl = $('#ledH');
  if (!wEl || !hEl) return false;
  const size = autoLedTarget();
  if (num(wEl.value) === size.w && num(hEl.value) === size.h) return false;
  wEl.value = size.w; hEl.value = size.h;
  return true;
}

/**
 * ② 칸을 다시 '자동'으로 돌린다 — '자동으로 되돌리기' 버튼(PHASE 11-d)이 부른다.
 *   상태를 'auto' 로 바꾸고, 지금 방의 자동값(권장 크기가 아니다)으로 칸을 채운 뒤 다시 그리고 저장한다.
 */
function resetLedSizeToAuto() {
  ledSizeAuto = true;
  applyAutoLedSize();
  setLedMax();
  renderAll();
}

$('#roomType')?.addEventListener('change', () => {
  roomTypeId = roomType($('#roomType').value).id;
  roomOpts = defaultOptions(roomTypeId);   // 타입이 바뀌면 그 타입의 기본 옵션으로
  // 디자인도 그 용도의 것으로 다시 정한다 — 회의실 디자인이 강당에 따라붙으면 안 된다.
  const prevDesign = designId;
  designId = normalizeDesign(designId, roomTypeId);
  syncWallsToDesign(prevDesign);
  applyAutoLedSize();                      // 'auto' 면 그 용도의 값으로(강당은 권장값, 그 밖은 기본값)
  // 'manual' 값은 용도를 바꿔도 줄이지 않는다 — 벽을 넘으면 경고만 한다(PHASE 11-a).
  setLedMax();
  renderRoomDesigns(); renderRoomOptions(); renderAll();
});

// 공간 디자인 — 고른 값을 상태에 넣고, 그 디자인에서만 쓰는 옵션(대회의실 테이블 방향)을 다시 그린다.
$('#roomDesign')?.addEventListener('change', () => {
  const prevDesign = designId;
  designId = normalizeDesign($('#roomDesign').value, roomTypeId);
  applyDesignDefaults(prevDesign); syncWallsToDesign(prevDesign);
  renderRoomDesigns(); renderRoomOptions(); renderPreview(); saveLastSession();
});

// 옵션 — 토글은 클릭, 숫자·선택은 input. 숫자 입력 중에는 다시 그리지 않아야(포커스 유지) 하므로
//   목록 재생성(renderRoomOptions)은 change 때만 한다.
$('#roomOpts')?.addEventListener('click', e => {
  const b = e.target.closest('button[data-ropt]'); if (!b) return;
  roomOpts = normalizeOptions(roomTypeId, { ...roomOpts, [b.dataset.ropt]: !roomOpts[b.dataset.ropt] });
  b.classList.toggle('on', !!roomOpts[b.dataset.ropt]);
  saveLastSession();
  renderPreview();
});
$('#roomOpts')?.addEventListener('input', e => {
  const el = e.target.closest('input[data-ropt],select[data-ropt]'); if (!el) return;
  const raw = el.tagName === 'INPUT' ? num(el.value) : el.value;
  // 대회의실 배치 타입(DEC-318) — 고른 타입의 세부 값을 한 번에 넣는다.
  const preset = el.dataset.ropt === 'lcLayout' ? largeConfLayout(raw) : {};
  roomOpts = normalizeOptions(roomTypeId, { ...roomOpts, [el.dataset.ropt]: raw, ...preset });
  renderPreview(); saveLastSession();
});
$('#roomOpts')?.addEventListener('change', () => renderRoomOptions());
// 정면 뷰 도구 줄의 'LED 옆 모니터' 칸 — 3D 옵션 칸과 같은 길로 roomOpts 를 고친다.
$('#pvMonCtl')?.addEventListener('input', e => {
  const el = e.target.closest('[data-fmon]'); if (!el) return;
  const raw = el.tagName === 'INPUT' ? num(el.value) : el.value;
  roomOpts = normalizeOptions(roomTypeId, { ...roomOpts, [el.dataset.fmon]: raw });
  renderPreview(); saveLastSession();
});
// 숫자 칸은 입력을 마치면 다듬은 값(범위 안의 정수)으로 다시 보인다.
$('#pvMonCtl')?.addEventListener('change', e => {
  const el = e.target.closest('input[data-fmon]'); if (!el) return;
  el.value = String(roomOpts[el.dataset.fmon]);
});

// 벽면 4개 토글.
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-t3dwall]'); if (!b) return;
  const k = b.dataset.t3dwall;
  pv3dShow.walls[k] = !pv3dShow.walls[k];
  b.classList.toggle('on', pv3dShow.walls[k]);
  renderPreview();
});

// 3D 표시 토글(사람·치수·바닥 격자·포인트 벽).
//   버튼은 왼쪽 패널로 '옮겨' 가므로(STEP 5) 특정 부모에 위임하면 끊긴다.
//   문서 전체에 걸어 두면 어디로 옮겨도 계속 동작한다.
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-t3d]'); if (!b) return;
  const k = b.dataset.t3d;
  pv3dShow[k] = !pv3dShow[k];
  b.classList.toggle('on', pv3dShow[k]);
  // 사람만 저장한다(PHASE 6-a). 나머지 토글(치수·격자·포인트 벽·천장·시야각)은 화면 보조선이라
  //   저장하지 않는다 — 그 방침은 그대로 두고, **그림 자체를 바꾸는 사람만** 기억한다.
  if (k === 'person') { syncPerson3dSel(); saveLastSession(); }
  renderPreview();
});

// 큐브 시점 — 좌우 한 칸씩 돌리거나 목록에서 고른다(자유 회전은 없음).
// 시점 프리셋 — 목록에서 고르거나 ◀ ▶ 로 한 칸씩 돈다. '맞춤'은 지금 프리셋 자리로 되돌린다.
//   (PNG 저장은 다음 단계에서 붙인다.)
$('#btn3dRotL')?.addEventListener('click', () => { viewer3d?.stepPreset(-1); syncPresetSel(); });
$('#btn3dRotR')?.addEventListener('click', () => { viewer3d?.stepPreset(1); syncPresetSel(); });
$('#cubeView')?.addEventListener('change', () => {
  presetId = cameraPreset($('#cubeView').value).id;
  viewer3d?.setPreset(presetId);
});
$('#btn3dReset')?.addEventListener('click', () => viewer3d?.fitView());
$('#btn3dPng')?.addEventListener('click', () => {
  const url = viewer3d?.toPNG(3);   // 제안서·인쇄용 3배 해상도
  if (!url) { alert('먼저 3D 뷰를 표시한 뒤 저장하세요.'); return; }
  // 큰 PNG는 data URL 대신 Blob으로 내보낸다 — 파일 이름이 확실히 적용되고 메모리도 덜 쓴다.
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const blobUrl = URL.createObjectURL(new Blob([buf], { type: 'image/png' }));
  const a = document.createElement('a');
  const name = ($('#pvModelName')?.textContent || 'LED').trim().replace(/[^\w가-힣.-]+/g, '_');
  a.href = blobUrl;
  a.download = `3D_${name}_${roomType(roomTypeId).label}_${cameraPreset(presetId).label}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
});

// 하단 높이(바닥에서 LED 아래까지)를 입력하면 세로 구성(바닥 여백·LED 세로·위 남는 높이)을 표시.
//   위 남는 높이 = 세로 공간 − 하단 높이 − LED 세로. 음수면(공간 초과) 경고를 빨간색으로 보여준다.
function updateVSplit(r, sH) {
  const el = $('#vSplitInfo'); if (!el) return;
  const baseH = num($('#baseHeight').value);
  if (!(baseH > 0)) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  const mm = v => fmt(Math.round(v)) + 'mm';
  const ledH = (r && r.fits) ? (r.actualH || 0) : 0;
  if (!ledH) {   // 하단 높이가 너무 높아 남는 세로 공간에 캐비닛이 한 줄도 안 들어감
    el.style.color = 'var(--danger)';
    el.innerHTML = `⚠️ 하단 높이(${mm(baseH)})가 너무 높아 이 세로 공간에 LED가 들어가지 않습니다.`;
    return;
  }
  const top = sH - baseH - ledH;
  if (top < -1) {   // 수동 배열에서 행 수를 크게 지정한 경우(자동 채움에선 발생하지 않음)
    el.style.color = 'var(--danger)';
    el.innerHTML = `⚠️ 바닥 여백(${mm(baseH)}) + LED 세로(${mm(ledH)})가 세로 공간(${mm(sH)})을 <b>${mm(-top)}</b> 넘습니다. 행 수나 하단 높이를 줄이세요.`;
  } else {
    el.style.color = '';
    el.innerHTML = `바닥 여백 <b>${mm(baseH)}</b> · LED 세로 <b>${mm(ledH)}</b> · 위 남는 높이 <b>${mm(top)}</b> <span style="opacity:.7">(자동 채움 시 행 수 자동 조정)</span>`;
  }
}
// 사이니지(단독형·비디오월) 산출 스펙 — svCode가 있으면 04 칸을 LED 대신 사이니지 스펙으로 채운다.
//   표시 전용(계산·정합성 무관). 확인 안 된 값은 '—'. 비디오월은 배열(N×M) 합산 값도 함께 보여준다.
function renderSignageReadout(box) {
  const m = SIGNAGE_MODELS.find(x => x.modelCode === svCode);
  if (!m) { box.innerHTML = ''; return; }
  const f = computeSvFit();                       // 공간에 맞춘 N×M
  const isVW = m.category === 'video_wall';
  const N = f ? f.N : 1, M = f ? f.M : 1, panels = N * M;
  const d = m.display, p = m.physical, io = m.io;
  const nz = v => (v == null ? '—' : v);          // 0은 유효값(그대로), null만 '—'
  // 화면 크기 인치: 비디오월=개별 화면 인치(데이터), 단독형=모델명(QH115FX→115)에서, 없으면 cm→inch 환산.
  let svInch = null;
  if (isVW) svInch = d.screenSizeInch;
  else if (m.model && /(\d+)/.test(m.model)) svInch = parseInt(m.model.match(/(\d+)/)[1], 10);
  else if (d.screenSizeCm != null) svInch = Math.round(d.screenSizeCm / 2.54);
  const sizeLabel = isVW
    ? (svInch != null ? `${svInch}"` : '—')
    : (svInch != null ? `${svInch}"${d.screenSizeCm != null ? ` (${d.screenSizeCm}cm)` : ''}` : (d.screenSizeCm != null ? `${d.screenSizeCm} cm` : '—'));
  const resLabel = (d.resolution?.width != null) ? `${d.resolution.label || ''} ${fmt(d.resolution.width)}×${fmt(d.resolution.height)}`.trim() : '—';
  // 입출력 단자: 커넥터별 칩으로 정리(정신없던 한 줄 나열 대신). In/Out 중 확인된 값만, 미확인 커넥터는 생략.
  const ioPair = (inV, outV) => { const a = []; if (inV != null) a.push(`In ${inV}`); if (outV != null) a.push(`Out ${outV}`); return a.join(' · '); };
  const ioChips = [];
  if (io.hdmiIn != null || io.hdmiOut != null) ioChips.push(['HDMI', ioPair(io.hdmiIn, io.hdmiOut)]);
  if (io.displayPortIn != null || io.displayPortOut != null) ioChips.push(['DP', ioPair(io.displayPortIn, io.displayPortOut)]);
  if (io.dviIn != null) ioChips.push(['DVI', `In ${io.dviIn}`]);
  if (io.usb != null) ioChips.push(['USB', String(io.usb)]);
  if (io.rs232In != null || io.rs232Out != null) ioChips.push(['RS232', ioPair(io.rs232In, io.rs232Out)]);
  if (io.rj45 != null) ioChips.push(['LAN(RJ45)', String(io.rj45)]);
  const ioHTML = ioChips.length
    ? `<div class="metric ioFull"><div class="k">입출력 단자</div><div class="ioRow">${ioChips.map(([k, v]) => `<span class="ioChip"><b>${k}</b>${v ? ' ' + esc(v) : ''}</span>`).join('')}</div></div>`
    : `<div class="metric ioFull"><div class="k">입출력 단자</div><div class="v">—</div></div>`;
  const cells = [];
  if (isVW) {
    const totW = (p.widthMm != null) ? p.widthMm * N : null;
    const totH = (p.heightMm != null) ? p.heightMm * M : null;
    const totKg = (p.weightKg != null) ? p.weightKg * panels : null;
    cells.push(
      { k: '구성', v: `비디오월 ${N} × ${M}`, u: `= ${panels}장`, hero: true },
      { k: '개별 화면', v: sizeLabel, u: '' },
      { k: '개별 해상도', v: resLabel, u: 'px' },
      { k: '전체 해상도', v: (d.resolution?.width != null) ? `${fmt(d.resolution.width * N)} × ${fmt(d.resolution.height * M)}` : '—', u: 'px' },
      { k: '전체 크기', v: (totW != null) ? `${fmt(totW)} × ${fmt(totH)}` : '—', u: 'mm' },
      { k: '개별 패널(가로x세로x깊이)', v: (p.widthMm != null) ? `${fmt(p.widthMm)}×${fmt(p.heightMm)}×${nz(p.depthMm)}` : '—', u: 'mm' },
      { k: '총 중량', v: (totKg != null) ? fmt(totKg, 1) : '—', u: 'kg' },
      { k: '베젤(Bezel-to-Bezel)', v: nz(m.videoWall?.bezelMm), u: 'mm' },
    );
  } else {
    // 단독형 여러 대(나란히, 붙여서) — 구성 · 전체 크기 · 총 무게를 먼저 보인다. 1대면 지금까지와 같다.
    if (N > 1 && f.mixed && f.units) {
      // 양 끝이 다른 모델(DEC-204) — 화면마다 실제 값을 더한다. 하나라도 모르면 '—'(가짜 값 금지).
      const sum = get => f.units.every(u => get(u.m) != null) ? f.units.reduce((a, u) => a + get(u.m), 0) : null;
      const kg = sum(x => x.physical.weightKg), w = sum(x => x.power?.typicalW);
      cells.push(
        { k: '구성', v: `단독형 ${N}대`, u: `${esc(svComposition(f.units))} · 간격 ${f.gap}mm`, hero: true },
        { k: '배치(왼쪽부터)', v: f.units.map(u => `${u.inch != null ? u.inch + '"' : esc(u.m.model)}`).join(' | '), u: '가운데 높이 맞춤' },
        { k: '전체 크기', v: `${fmt(f.totalW)} × ${fmt(f.totalH)}`, u: 'mm' },
        { k: '총 무게', v: kg != null ? fmt(kg, 1) : '—', u: 'kg' },
        { k: '총 소비전력(On)', v: w != null ? fmt(w) : '—', u: 'W' },
      );
    } else if (N > 1) {
      cells.push(
        { k: '구성', v: `단독형 ${N}대`, u: `나란히 · 간격 ${f.gap}mm`, hero: true },
        { k: '전체 크기', v: (p.widthMm != null) ? `${fmt(p.widthMm * N + (N - 1) * f.gap)} × ${fmt(p.heightMm)}` : '—', u: 'mm' },
        { k: '총 무게', v: (p.weightKg != null) ? fmt(p.weightKg * N, 1) : '—', u: 'kg' },
        { k: '총 소비전력(On)', v: (m.power?.typicalW != null) ? fmt(m.power.typicalW * N) : '—', u: 'W' },
      );
    }
    cells.push(
      { k: N > 1 ? (f.mixed ? '가운데 모델(1대)' : '모델(1대)') : '모델', v: esc(m.model || m.modelCode), u: '', hero: N === 1 },
      { k: '화면 크기', v: sizeLabel, u: '' },
      { k: '해상도', v: resLabel, u: 'px' },
      { k: '외형(가로x세로x깊이)', v: (p.widthMm != null) ? `${fmt(p.widthMm)}×${fmt(p.heightMm)}×${nz(p.depthMm)}` : '—', u: 'mm' },
      { k: '무게', v: nz(p.weightKg == null ? null : fmt(p.weightKg, 1)), u: 'kg' },
      { k: 'VESA', v: nz(p.vesaMm), u: '' },
    );
  }
  // 소비전력: typical=공식 On Mode. maxW 있으면 표기, 없으면 Sleep 전력 병기.
  const pw = m.power || {};
  const powerVal = (pw.maxW != null)
    ? `${nz(pw.typicalW)} / ${pw.maxW}`
    : (pw.sleepW != null ? `${nz(pw.typicalW)} / ${pw.sleepW}` : `${nz(pw.typicalW)}`);
  const powerUnit = (pw.maxW != null) ? 'W (On/최대)' : (pw.sleepW != null ? 'W (On/Sleep)' : 'W (On)');
  cells.push(
    { k: '밝기', v: nz(d.brightnessNit), u: 'nit' },
    { k: '명암비', v: nz(d.contrastRatio), u: '' },
    { k: '응답속도', v: nz(d.responseTimeMs), u: 'ms' },
    { k: '소비전력', v: powerVal, u: powerUnit },
  );
  // 핵심 추가 항목 — 확인된 값만 표시(없으면 칸 생략).
  const wireless = [m.features?.wifi ? 'Wi-Fi' : null, m.features?.bluetooth ? 'BT' : null, m.features?.ir ? 'IR' : null].filter(Boolean).join(' · ');
  const addIf = (k, v, u) => { if (v != null && v !== '') cells.push({ k, v, u: u || '' }); };
  addIf('패널', d.panelType, '');
  addIf('베젤', p.bezelMm, 'mm');
  if (isVW) addIf('개별 베젤', m.videoWall?.individualBezelMm, 'mm');   // 비디오월: 패널 한 대 테두리
  addIf('SoC/OS', m.features?.soc, '');
  // 콘텐츠 플랫폼: MagicINFO/VXT 지원(둘 다면 둘 다). 둘 다 '미지원(false)' 확인 시 안내.
  const mi = m.features?.magicInfo, vx = m.features?.vxt;
  const platform = (mi === false && vx === false)
    ? '미지원 (외장 셋탑박스 필요)'
    : [mi ? 'MagicINFO' : null, vx ? 'VXT' : null].filter(Boolean).join(' · ');
  addIf('콘텐츠 플랫폼', platform, '');
  addIf('사용시간', m.operation?.ratedUsage, '');
  addIf('무선/제어', wireless, '');
  cells.push({ k: '모델코드', v: esc(m.modelCode), u: '' });
  // 출처(있으면): 사양 근거 URL을 클릭 링크로.
  const srcs = Array.isArray(m.sourceUrls) ? m.sourceUrls.filter(Boolean) : [];
  const srcHTML = srcs.length
    ? `<div class="metric ioFull"><div class="k">출처</div><div class="srcRow">${srcs.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">공식자료 ${i + 1}</a>`).join('')}</div></div>`
    : '';
  box.innerHTML = cells.map(c => `<div class="metric${c.hero ? ' hero' : ''}"><div class="k">${c.k}</div><div class="v">${c.v}<span class="u">${c.u || ''}</span></div></div>`).join('') + ioHTML + srcHTML;
}

// 04 산출 스펙의 보기 방식(DEC-283): '요약 보기' = 타일, '상세 보기' = 근거 줄(DEC-280). 처음에는 요약 보기로 연다(DEC-284). 저장하지 않는다(새로 열면 다시 켜짐).
let readBasisOn = false;
function renderReadout() {
  saveLastScreen();
  const box = $('#readout'), nt = $('#notices'); nt.innerHTML = '';
  box.classList.toggle('svSpec', !!svCode);   // 사이니지 스펙만 글자 20% 축소(이사 요청 2026-09-14)
  box.classList.toggle('readTop', !svCode);   // LED 스펙은 핵심 값 4개를 윗줄에 크게(DEC-214). 사이니지 스펙은 기존 격자 그대로
  const lead = $('#readLead'), rseg = $('#readViewSeg'), bbtn = $('#readBasisBtn'), sbtn = $('#readSumBtn');
  const hideLead = () => { if (lead) { lead.hidden = true; lead.textContent = ''; } if (rseg) rseg.hidden = true; box.classList.remove('readBasis'); };
  if (svCode) { renderSignageReadout(box); hideLead(); const vs = $('#vSplitInfo'); if (vs) vs.hidden = true; return; }
  const m = models.find(x => x.id === selectedId);
  if (!m) { hideLead(); box.innerHTML = ''; const vs = $('#vSplitInfo'); if (vs) vs.hidden = true; return; }
  const sW = spaceWmm(), sH = spaceHmm();
  const o = opts();
  const r = computeConfig(m, sW, sH, o);
  updateVSplit(r, sH);
  // 화면(Screen) 배열은 항상 표시: 자동 채움·LED 크기 지정 모드에선 계산된 열·행을 입력칸에 반영한다.
  if (mode !== 'manual') { const mc = $('#manCols'), mr = $('#manRows'); if (mc) mc.value = r.cols || 0; if (mr) mr.value = r.rows || 0; }
  const aspect = r.actualH > 0 ? r.actualW / r.actualH : 0;
  // 소수 1자리까지 표기하되 .0이면 정수로(예: 32.0→"32", 21.33→"21.3"). 화면비 x:9·가로 N개에 사용.
  const trim1 = n => (isFinite(n) ? n.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) : '—');
  // 소수 3자리까지 표기하되 뒤의 0은 생략(예: 3.840→"3.84", 4.000→"4"). 실제 모듈 크기(m)에 사용.
  const trim3 = n => (isFinite(n) ? n.toLocaleString('ko-KR', { maximumFractionDigits: 3 }) : '—');
  // Signal-region counts (matches the FHD/UHD preview overlay) — always show both.
  const hasRes = r.resW > 0 && r.resH > 0;
  const fhd = hasRes ? { c: Math.ceil(r.resW / 1920), r: Math.ceil(r.resH / 1080) } : null;
  const uhd = hasRes ? { c: Math.ceil(r.resW / 3840), r: Math.ceil(r.resH / 2160) } : null;
  // 값마다 근거(DEC-280) — b 는 '이 값이 어떻게 나왔는가'를 글로만 적는다. 계산은 engine 결과를 그대로 읽고 여기서 다시 하지 않는다.
  //   평가 문구(검증 · 적합 등)는 두지 않는다(오너 결정). 근거를 읽을 수 없으면 b 를 비운다 — 지어내지 않는다.
  //   g 는 근거를 켰을 때 묶는 구역: 화면 · 전기 · 하중 · 신호 · 장비 · 시청 거리.
  const cabRes = cabinetResolution(m), n = r.total;
  const arr = `${r.cols}열 × ${r.rows}행`, hM = trim3(r.actualH / 1000);
  const clrMm = frameClearanceMm(m.series);
  const fillBasis = o.mode === 'manual' ? '배열 직접 지정'
    : `요청 ${fmt(o.ledW)} × ${fmt(o.ledH)} mm 안에서 구조틀 여백 각 변 ${fmt(clrMm)} mm 를 빼고 채움`;
  // 예비 캐비닛 근거(DEC-288) — engine spareCount 와 같은 갈래: 직접 입력 비율 > 삼성 고정 표 > 시리즈 기본율.
  const spareRateIn = spareRateOpt(), tier = spareRateIn == null ? SPARE_TIERS[m.series] : null;
  const spareBasis = !(r.spares > 0) ? ''
    : tier && n < tier.upTo ? ` · 예비 = 삼성 고정 표(${fmt(n)}대 → ${fmt(r.spares)}대)`
    : ` · 예비 = ${fmt(n)}대 × ${trim1((spareRateIn ?? spareRateForSeries(m.series)) * 100)}% 올림 = ${fmt(r.spares)}대`;
  const capBasis = (m.maxInputW != null && m.maxInputH != null && r.sbox > 0)
    ? `전체 해상도 ÷ 한 대 최대 입력 ${fmt(m.maxInputW)} × ${fmt(m.maxInputH)} px, 가로 · 세로 각각 올림${r.redundancy ? ' · 이중화 × 2' : ''} · 예비 ${fmt(r.sboxSpares)}대(기본 1대)` : '';
  // 시청 거리(DEC-300) — 디스플레이 계산기와 같은 함수 · 같은 용어(DEC-299).
  //   최소 시청거리 = 화면 세로 × 1.54(표준) · 픽셀 안 보이는 거리 = 피치 × 2.44(삼성 Insights 1 mm = 8 ft, DEC-281).
  const minViewM = r.actualH > 0 ? nearSizeMm(r.actualH) / 1000 : null;
  const nearM = m.pitch > 0 ? nearLimitMm({ kind: 'led', pixelMm: m.pitch }) / 1000 : null;
  const wM = trim3(r.actualW / 1000);
  const cells = [
    { k: '실제 모듈 크기', v: `${trim3(r.actualW / 1000)} × ${trim3(r.actualH / 1000)}`, u: 'm', b: `캐비닛 ${trim1(m.cabW)} × ${trim1(m.cabH)} mm × ${arr}`, hero: true, top: true },
    { k: '대각', v: fmt(r.diagIn, 1), u: '"', g: '화면', b: `√(${fmt(r.actualW)}² + ${fmt(r.actualH)}²) mm ÷ 25.4 mm` },
    { k: '캐비닛 배열', v: `${r.cols} × ${r.rows}`, u: `= ${r.total} + 예비 ${r.spares} = ${r.totalWithSpares}`, b: fillBasis + spareBasis, top: true },
    { k: '전체 해상도', v: `${fmt(r.resW)} × ${fmt(r.resH)}`, u: 'px', b: `캐비닛 ${fmt(cabRes.resW)} × ${fmt(cabRes.resH)} px × ${arr}`, top: true },
    { k: '16:9 최대 해상도', v: `${fmt(r.res169W)} × ${fmt(r.res169H)}`, u: `px (${fmt(r.diag169In, 1)}")`, g: '화면', b: r.is169 ? '전체 해상도가 16:9' : r.res169H === r.resH ? `세로 ${fmt(r.resH)} px 기준 16:9 → ${fmt(r.res169W)} × ${fmt(r.res169H)} px` : `가로 ${fmt(r.resW)} px 기준 16:9 → ${fmt(r.res169W)} × ${fmt(r.res169H)} px` },
    ...(fhd ? [{ k: 'FHD 신호 영역', v: `${fhd.c} × ${fhd.r}`, u: `= ${fhd.c * fhd.r}개`, g: '신호 · 장비', b: '전체 해상도 ÷ 1,920 × 1,080 px, 가로 · 세로 각각 올림' }] : []),
    ...(uhd ? [{ k: 'UHD 신호 영역', v: `${uhd.c} × ${uhd.r}`, u: `= ${uhd.c * uhd.r}개`, g: '신호 · 장비', b: '전체 해상도 ÷ 3,840 × 2,160 px, 가로 · 세로 각각 올림' }] : []),
    { k: '밝기 (최대)', v: fmt(r.brightnessMax), u: 'nit', g: '화면', b: r.brightnessMax != null ? '모델 사양값' : '' },
    { k: '총 중량', v: fmt(r.weightKg, 1), u: 'kg', g: '전기 · 하중', b: m.weight != null ? `캐비닛당 ${fmt(m.weight, 1)} kg × ${fmt(n)}대` : '' },
    { k: '최대 소비전력', v: fmt(r.maxW == null ? NaN : r.maxW / 1000, 2), u: 'kW', b: m.maxPower != null ? `캐비닛당 최대 ${fmt(m.maxPower)} W × ${fmt(n)}대` : '', top: true },
    { k: '평균 소비전력', v: fmt(r.typW == null ? NaN : r.typW / 1000, 2), u: 'kW', g: '전기 · 하중', b: m.typicalPower != null ? `캐비닛당 평균 ${fmt(m.typicalPower)} W × ${fmt(n)}대` : (r.typW != null ? `최대 소비전력 × ${DEFAULTS.powerFactor}` : '') },
    { k: '발열 (최대)', v: fmt(r.heatMaxBTU == null ? NaN : r.heatMaxBTU / 1000, 1), u: 'kBTU/h', g: '전기 · 하중', b: r.heatMaxBTU != null ? `최대 소비전력 ${fmt(r.maxW)} W × ${fmt(WATT_TO_BTU, 3)}` : '' },
    { k: `SBOX${r.controller ? ` (${esc(r.controller)})` : ''}`, v: sboxText(r.sbox), u: (r.sbox > 0 ? `대 + 예비 ${r.sboxSpares} = ${r.sboxWithSpares}${r.redundancy ? ' · 이중화' : ''}` : ''), g: '신호 · 장비', b: capBasis },
    { k: 'Gbic', v: r.gbic ? fmt(r.gbic * 2) : '<span class="vdash">—</span>', u: r.gbic ? `EA (SBOX ${fmt(r.gbic)} + LED ${fmt(r.gbic)})` : '', g: '신호 · 장비', b: r.gbic ? `전체 해상도 ÷ 1,920 × 2,160 px 영역마다 1조(SBOX 쪽 1 + LED 쪽 1)${(r.redundancy || r.gbicFB) ? ' · × 2' : ''}` : '' },
    // 기구 키트(DEC-260) — 삼성 configurator 규칙으로 계산한 품번 · 수량. 규칙이 확인되지 않은 시리즈는 줄을 두지 않는다.
    ...(r.kits ? (() => {
      const list = l => l?.length ? l.map(x => `${esc(x.part)} × ${fmt(x.qty)}`).join('<br>') : '<span class="vdash">—</span>';
      const kb = `배열 ${r.cols} × ${r.rows} 에 대한 삼성 configurator 수량 규칙`;
      return [
        { k: '프레임 키트', v: list(r.kits.frame), u: r.kits.frame ? '' : '50×50 초과 배열', g: '신호 · 장비', b: r.kits.frame ? kb : '' },
        // IFR · IEA 는 삼성 산출에 데코 키트가 없다(DEC-263) — 줄을 두지 않는다.
        ...(r.kits.deco ? [{ k: '데코 키트', v: list(r.kits.deco), u: '', g: '신호 · 장비', b: kb }] : []),
        { k: '설치 지그', v: r.kits.jig ? `${esc(r.kits.jig.part)} × ${fmt(r.kits.jig.qty)}` : '<span class="vdash">—</span>', u: '', g: '신호 · 장비', b: r.kits.jig ? kb : '' },
        // 전원선 키트는 07 산출 스펙에 두지 않는다(오너 결정 2026-12-19, DEC-265). 수량 계산은 engine 에 남아 견적에서만 쓴다.
      ];
    })() : []),
    { k: '총 화소수', v: fmt(r.pixels / 1e6, 1), u: 'MP', g: '화면', b: `${fmt(r.resW)} × ${fmt(r.resH)} px = ${fmt(r.pixels)} 화소` },
    { k: '면적', v: fmt(r.areaM2, 2), u: 'm²', g: '화면', b: `${wM} × ${hM} m` },
    { k: '화면비', v: `${trim1(aspect * 9)}:9`, u: `(16:9 가로 ${trim1(aspect * 9 / 16)}개)`, g: '화면', b: `${wM} ÷ ${hM} × 9 = ${trim1(aspect * 9)}` },
    ...(minViewM != null ? [{ k: '최소 시청거리', v: fmt(minViewM, 1), u: `m · 세로x${VIEW_RULES.nearHLabel}`, g: '시청 거리', b: `화면 세로 ${hM} m × ${VIEW_RULES.nearHLabel} = ${fmt(minViewM, 2)} m (최소. 한눈에 보는 거리는 화면 세로 × ${VIEW_RULES.nearEaseLabel})` }] : []),
    ...(nearM != null ? [{ k: '픽셀 안 보이는 거리', v: fmt(nearM, 1), u: `m · 피치x${VIEW_RULES.ledNearLabel}`, g: '시청 거리', b: `피치 ${fmtPitch(m.pitch)} mm × ${VIEW_RULES.ledNearLabel} = ${fmt(nearM, 2)} m (삼성 Insights 피치 1 mm 당 ${VIEW_RULES.ledNearLabel} m, 화질 기준)` }] : []),
    { k: '권장 시청거리', v: fmt(r.bdm25M, 1), u: 'm · BDM(세로x5)', g: '시청 거리', b: `화면 세로 ${hM} m × 5 (글자 높이 2.5%)` },
    { k: '최대 시청거리', v: fmt(r.bdm30M, 1), u: 'm · BDM(세로x6)', g: '시청 거리', b: `화면 세로 ${hM} m × 6 (글자 높이 3%)` },
  ];
  // 핵심 값 넷(크기 · 해상도 · 캐비닛 배열 · 최대 소비전력)을 윗줄에 크게 두고, 나머지는 원래 순서대로 아래에 작게 둔다(DEC-214).
  const TOP_ORDER = ['실제 모듈 크기', '전체 해상도', '캐비닛 배열', '최대 소비전력'];
  const ordered = [...TOP_ORDER.map(k => cells.find(c => c.k === k)), ...cells.filter(c => !c.top)];
  //   숫자는 <span class="n"> 으로 감싸 한 줄로 유지하고, 긴 단위(예: '= 1034 + 예비 52 = 1086')만 아래 줄로 내려가게 한다.
  // 근거 보기(DEC-280) — 켜면 아래 칸을 구역별로 묶어 '항목 · 값 · 근거' 줄로 보인다. 끄면 예전 격자 그대로다.
  const basisOn = readBasisOn && r.fits;
  const GROUPS = ['화면', '전기 · 하중', '신호 · 장비', '시청 거리'];
  const shown = basisOn ? [...ordered.filter(c => c.top), ...GROUPS.flatMap(g => [{ grp: g }, ...ordered.filter(c => !c.top && c.g === g)])] : ordered;
  box.classList.toggle('readBasis', basisOn);
  box.innerHTML = shown.map(c => c.grp ? `<div class="metricGrp">${c.grp}</div>`
    : `<div class="metric ${c.top ? 'top' : 'sub'}${c.hero ? ' hero' : ''}"><div class="k">${c.k}</div><div class="v"><span class="n">${c.v}</span><span class="u">${c.u || ''}</span></div>${basisOn ? `<div class="b">${c.b ? esc(c.b) : '<span class="vdash">—</span>'}</div>` : ''}</div>`).join('');
  // 결론 한 줄(DEC-280) — 무엇으로 어떤 화면이 되는지 먼저 말한다. 배치가 안 되면 두지 않는다.
  if (lead) { lead.hidden = !r.fits; lead.textContent = r.fits ? `${m.name} ${r.cols} × ${r.rows}(${fmt(n)}대)로 ${trim3(r.actualW / 1000)} × ${trim3(r.actualH / 1000)} m 화면이 됩니다.` : ''; }
  if (rseg) rseg.hidden = !r.fits;
  for (const [b, on] of [[bbtn, readBasisOn], [sbtn, !readBasisOn]]) if (b) { b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); }

  if (!r.fits) nt.innerHTML = `<div class="notice warn">⚠ 지정 조건으로 캐비닛이 배치되지 않습니다.</div>`;
  // BDM 판정 한 줄(DEC-258) — 3D 공간 배치의 맨 뒷줄이 실제 화면 세로의 몇 배인가. 판정 · 공식은 led-bdm.js · engine.js.
  if (r.fits) {
    const st = ledSeatRange(), v = st ? ledBdmVerdict(st.far, r.actualH) : null;
    if (v) nt.innerHTML += `<div class="notice ${v.grade === 'over' ? 'warn' : 'info'}" id="ledBdmLine" data-grade="${v.grade}">${esc(ledBdmLine(v, { roomLabel: roomType(roomTypeId).label, seats: st.count }))}</div>`;
  }
  else if (r.deadW > 0.5 || r.deadH > 0.5) nt.innerHTML = `<div class="notice info">여백 — 가로 ${fmt(r.deadW)}mm · 세로 ${fmt(r.deadH)}mm (센터 정렬 시 각 ${fmt(r.marginW)}/${fmt(r.marginH)}mm).</div>`;
  if (r.fits && !r.is169 && r.res169W > 0) nt.innerHTML += `<div class="notice info">16:9가 아닌 구성(슈퍼와이드 등)입니다. 16:9 콘텐츠 최대 해상도는 ${fmt(r.res169W)} × ${fmt(r.res169H)} px입니다.</div>`;
  if (r.maxW == null) nt.innerHTML += `<div class="notice warn">⚠ 이 모델은 중량·전력 데이터시트 값이 없어 해당 지표를 산출할 수 없습니다.</div>`;
  if (r.fits && r.sbox == null && !m.integratedController) nt.innerHTML += `<div class="notice warn">⚠ 이 모델은 컨트롤러(SBOX) 입력 용량 정보가 없어 SBOX 수량을 산출할 수 없습니다.</div>`;
  // 배열 직접 지정에서 요청 배열이 공간을 넘으면: 03 미리보기 위 바(#ledFitBar)에 비디오월과 같은 위치로 안내·확장 버튼 표시(이사 요청 2026-09-15).
  const d = cabinetResolution(m);
  if (Math.abs(m.cabW / m.pitch - d.resW) > 1 || Math.abs(m.cabH / m.pitch - d.resH) > 1)
    nt.innerHTML += `<div class="notice warn">⚠ 정합성: 크기÷피치와 입력 해상도가 다릅니다.</div>`;
}

// 05 비디오 프로세서 — 04 산출값 + 사용자 요구를 engine에 넘겨 제품별 판정·추천을 그린다(계산 없음).
let vpOut4kEdited = false;   // '필요 4K 출력 수'를 사용자가 직접 기입했는지(비우면 자동값 복귀)
const VP_MODE_FLAGS = {
  split:    {},
  fade:     { fadeRequired: true },
  seamless: { seamlessSwitching: true, trueABRequired: true, previewProgramRequired: true, fadeRequired: true },
  show:     { seamlessSwitching: true, trueABRequired: true, previewProgramRequired: true, fadeRequired: true, advancedTransitionRequired: true },
};
function vpReqOpts() {
  const flags = VP_MODE_FLAGS[$('#vpMode')?.value] ?? {};
  return {
    independent4kInputs: num($('#vpIn4k')?.value),
    independent2kInputs: num($('#vpIn2k')?.value),
    simultaneous4kLayers: num($('#vpLayers4k')?.value),
    application: $('#vpApp')?.value ?? 'other',
    genlockRequired: $('#vpGenlock')?.checked ?? false,
    hdrRequired: $('#vpHdr')?.checked ?? false,
    tenBitRequired: $('#vp10bit')?.checked ?? false,
    externalControlRequired: $('#vpCtrl')?.checked ?? false,
    ...flags,
  };
}
const VP_BADGE_CLASS = { '권장': 'rec', '적합': 'ok', '조건부 적합': 'cond', '한계 구성': 'edge', '부적합': 'no' };
function vpCheckHTML(c) {
  const cls = c.ok === true ? 'ok' : (c.ok === false ? 'no' : 'unk');
  const icon = c.ok === true ? '✓' : (c.ok === false ? '✗' : '?');
  const isNum = typeof c.need === 'number' || typeof c.have === 'number';
  const val = isNum
    ? `필요 ${c.need ?? '—'} / 지원 ${c.have ?? '확인 필요'}${c.unit || ''}`
    : `${c.have}`;
  return `<li class="vc ${cls}"><span class="ic">${icon}</span><span class="cn">${esc(c.name)}</span><span class="cv">${esc(String(val))}</span></li>`;
}
// 입출력 정보(팝업으로 보여줄 값)가 있는 제품인지. 커넥터 수량(HDMI/DP/SDI) 또는
//   최대 독립 입력(4K/2K)·최대 출력(4K/2K) 중 하나라도 있으면 대상. (Aquilon RS 등 카드형 포함, 이사 요청)
function procHasFixedPorts(p) {
  const i = p.inputs || {}, o = p.outputs || {}, s = p.slots || {};
  return ['hdmi14', 'hdmi20', 'dp12', 'sdi3g', 'sdi12g'].some(k => i[k] != null)
    || i.maxIndependent4k != null || i.maxIndependent2k != null
    || o.maxIndependent4kOutputs != null || o.maxIndependent4kPgm != null || o.maxActiveOutputs != null || o.maxIndependent2k != null
    // 카드(슬롯)형 제품(NovaStar H 등): 입출력 커넥터 값이 없어도 슬롯 수로 용량을 유도해 팝업을 띄운다.
    || s.maxInputBoards != null || s.maxOutputBoards != null;
}
// 제품군별 '카드당 4K 채널' 표시 문구(이사 지정 2026-09-15). 수치는 데이터(proc.cards)에서 오고 문구만 고른다.
//   side: 'in'|'out'. 채널 수 미상이면 '미상'(1채널 가정 금지).
function cardChannelPhrase(p, perCard, side) {
  const fam = p.family, mfr = p.manufacturer;
  if (mfr === 'Analog Way' && fam === 'Aquilon') return side === 'in' ? '카드당 독립 4K 최대 4채널' : '카드당 4K 최대 4채널';
  if (mfr === 'Colorlight' && fam === 'Universe') return 'HDMI 카드당 4K 최대 2채널';
  if (mfr === 'Colorlight' && fam === 'X100 Pro') return '4K 카드당 1채널';
  if (mfr === 'NovaStar' && fam === 'H') return '4K 카드당 1채널';
  if (perCard != null) return `카드당 4K ${perCard}채널`;   // 표 밖 제품: 데이터 있으면 일반 문구
  return '카드당 채널 미상';                                 // 없으면 미상(추정 금지)
}
// 카드 1장당 4K 채널 수(숫자). 계열별 확정값 우선, 없으면 cardPlan의 perCard, 그것도 없으면 null(미상).
//   FHD 채널은 4K 1채널 = FHD 4채널(2×2 공간 분할) 환산으로만 파생한다(제품 스펙을 지어내지 않음).
function cardChan4k(p, perCard) {
  const fam = p.family, mfr = p.manufacturer;
  if (mfr === 'Analog Way' && fam === 'Aquilon') return 4;
  if (mfr === 'Colorlight' && fam === 'Universe') return 2;
  if (mfr === 'Colorlight' && fam === 'X100 Pro') return 1;
  if (mfr === 'NovaStar' && fam === 'H') return 1;
  return perCard != null ? perCard : null;
}
// 고정형 입력 커넥터 종류·수량 문구(요청 2026-09-15). 데이터에 있는 커넥터만, 없으면 null(미상).
const CONNECTOR_LABELS = [
  ['hdmi20', 'HDMI 2.0'], ['dp12', 'DP 1.2'], ['hdmi14', 'HDMI 1.4'],
  ['sdi12g', '12G-SDI'], ['sdi3g', '3G-SDI'], ['comboHdmi14Sdi3g', 'HDMI1.4/3G-SDI 겸용'],
];
// 커넥터 칩 목록(종류 라벨은 작게 · 개수는 크게). 0/null 커넥터는 렌더 안 함.
function connChipsHTML(pairs, cls = '') {
  return pairs.filter(([, n]) => n != null && n > 0)
    .map(([label, n]) => `<span class="connChip ${cls}"><span class="cLbl">${esc(label)}</span><span class="cCnt">×${n}</span></span>`).join('');
}
// 슬롯 사용 상태 시각화. reqCards(사용 카드)·slots(전체 슬롯). 넘치면 부족(빨강). 색+텍스트 함께 제공.
function slotVizHTML(reqCards, slots) {
  if (slots == null || reqCards == null) return '';
  const cap = Math.max(slots, reqCards, 0);
  let blocks = '';
  for (let i = 0; i < cap; i++) {
    const cls = (i < slots) ? (i < reqCards ? 'used' : 'free') : 'short';   // 물리슬롯 내: 사용/여유, 초과분: 부족
    blocks += `<span class="slotBlk ${cls}"></span>`;
  }
  return `<div class="vpSlotViz" aria-hidden="true">${blocks}</div>`;   // 요약 텍스트는 slotSideHTML의 남은 슬롯 줄로 이동
}
// 슬롯형 카드의 한쪽(입력/출력) 영역. 채널 용량 중심 표기(이사 요청 2026-09-16):
//   ① 카드 1장 = 4K N채널 · FHD 4N채널(환산)  ② 최대(전체 슬롯 기준) 총 용량  ③ 슬롯 시각화  ④ 남은 슬롯 요약.
// 슬롯형 카드 한쪽(입력/출력) — 제품 스펙(카드당 4K 채널 · 최대 장착 장수)만 간단히. 이번 구성의 사용 장수·슬롯
//   시각화는 설계자 재량이라 표시하지 않는다(이사 요청 2026-09-16).
function slotSideHTML(side, p, need, reqCards, slots, perCard) {
  const kLabel = side === 'in' ? '입력' : '출력';
  const ch4k = cardChan4k(p, perCard);                       // 카드당 4K 채널(숫자) 또는 null
  // FHD 채널(4K 1채널 = FHD 4채널)은 노바스타·컬러라이트 등에는 표시하고, 아날로그 웨이는 표시 안 함(이사 지침 2026-09-16).
  const showFhd = p.manufacturer !== 'Analog Way';
  const chanLine = ch4k != null
    ? `카드당 <b>4K ${ch4k}채널</b>${showFhd ? ` · <b>FHD ${ch4k * 4}채널</b>` : ''}`
    : '카드당 채널 <span class="muted-note">미상</span>';
  const cap4k = (ch4k != null && slots != null) ? ch4k * slots : null;
  const capLine = (slots != null)
    ? `<div class="vpColCap">최대 <b>${slots}</b>장 장착${cap4k != null ? ` · 4K <b>${cap4k}</b>채널${showFhd ? ` · FHD <b>${cap4k * 4}</b>채널` : ''}` : ''}</div>`
    : '<div class="vpColCap">장착 슬롯 <span class="muted-note">미상</span></div>';
  return `<div class="vpCardCol">
    <h5 class="vpColHd">${kLabel} 카드</h5>
    <div class="vpColChan">${chanLine}</div>
    ${capLine}
  </div>`;
}
// 슬롯형(customizable) 제품 카드 본문 — 입력/출력 2열(스펙만) + Aquilon/슬롯 안내.
function vpSlotCardHTML(item) {
  const p = item.proc, cp = item.cardPlan;
  const inS = slotSideHTML('in', p, cp.needIn, cp.reqInCards, cp.inSlots, cp.inPerCard);
  const outS = slotSideHTML('out', p, cp.needOut, cp.reqOutCards, cp.outSlots, cp.outPerCard);
  const note = p.slotNote ? `<div class="ioNote">${esc(p.slotNote)}</div>` : '';
  return `<div class="vpCards">
    <div class="vpCardGrid">${inS}${outS}</div>
    ${aquilonCardNote(p)}
    ${note}
  </div>`;
}
// Aquilon(아날로그 웨이) 안내 — 공식 브로셔(2026-04) 기준: 입출력 카드는 커넥터 선택형 필드 스왑 카드이며
//   4K60p를 single·double·quad(기본 4K 4채널)로 구성. 4K 출력 1개는 독립 FHD 4개로 분할 가능(브로셔 명시).
function aquilonCardNote(p) {
  return (p.manufacturer === 'Analog Way' && p.family === 'Aquilon')
    ? '<div class="ioNote">입출력 카드는 커넥터(HDMI · DP · 3G/12G-SDI · Fiber(SFP+/광) · NDI 등)를 고르는 <b>필드 스왑형</b>이며, 4K60p를 1·2·4채널(기본 <b>4K 4채널</b>)로 구성합니다.</div>'
    : '';
}
// 고정형(preconfigured) 제품 카드 본문 — 입력 커넥터 구성 + 입출력 수량.
function vpFixedCardHTML(item) {
  const p = item.proc, i = p.inputs || {}, o = p.outputs || {};
  // [입력] 커넥터 종류·수(합=4K 입력 채널). HDMI1.4/겸용은 데이터에 있으면 표시(Midra 등), RS는 없음.
  const inChips = connChipsHTML(CONNECTOR_LABELS.map(([k, label]) => [label, i[k]]));
  const inGroup = `<div class="ioGroup"><div class="ioHd">입력</div>${inChips
    ? `<div class="connRow">${inChips}</div>`
    : '<div class="muted-note">커넥터 구성 미상 (데이터시트 값 필요)</div>'}</div>`;
  // [출력] Active Output(≠PGM). activeConnector 있으면 종류 표시(RS=HDMI 2.0), 없으면 'Active 출력'.
  const act = o.maxActiveOutputs, pgm = o.maxIndependent4kPgm;
  const outGroup = act != null ? `<div class="ioGroup"><div class="ioHd">출력 <span class="ioSub">Active Output</span></div>
    <div class="connRow"><span class="connChip"><span class="cLbl">${esc(o.activeConnector || 'Active 출력')}</span><span class="cCnt">×${act}</span></span></div>
    ${pgm != null ? `<div class="ioExtra">4K PGM <b>${pgm}</b> <span class="muted-note">(Active와 별개)</span></div>` : ''}</div>` : '';
  // [멀티뷰어] 전용 출력(Active에 합산 금지). 있을 때만.
  const mv = o.dedicatedMultiviewer;
  const mvGroup = (mv != null && mv > 0)
    ? `<div class="ioGroup"><div class="ioHd">멀티뷰어 <span class="ioSub">Dedicated</span></div>
      <div class="connRow"><span class="connChip mv"><span class="cLbl">${esc(o.activeConnector || 'HDMI 2.0')}</span><span class="cCnt">×${mv}</span></span></div></div>`
    : '';
  // Aquilon(RS 등)은 4K 4채널 카드·커넥터 선택형 안내를 우선 표기. 그 외 스왑형은 기존 일반 안내.
  const note = (p.manufacturer === 'Analog Way' && p.family === 'Aquilon')
    ? aquilonCardNote(p) + '<div class="ioNote">아래 커넥터는 프리컨피규어드 기본 구성이며, 카드 교체로 종류·수량을 바꿀 수 있습니다.</div>'
    : (p.fieldSwappableCards
      ? '<div class="ioNote">프리컨피규어드 기본 장착 카드 기준이며, 실제 구성은 I/O 카드 교체에 따라 달라질 수 있습니다.</div>'
      : '');
  return `<div class="vpFixed">${inGroup}${outGroup}${mvGroup}${note}</div>`;
}
// Edge-Blending(와이드 캔버스) 지원 표시값. 판단 불가(전부 null)면 null → 행 미표시.
//   여러 출력을 이어 하나의 넓은 화면으로 결합하는 기능. 결합 가능 출력 수(maxCanvasOutputs)가 전체 출력보다 적을 수 있음.
function edgeBlendingText(p) {
  const c = p.canvas || {}, m = p.modes || {}, o = p.outputs || {};
  const yes = m.edgeBlending === true || c.multiOutputCanvas === true;
  const no = m.edgeBlending === false || c.multiOutputCanvas === false;
  if (yes) {
    const mc = c.maxCanvasOutputs, total = o.maxActiveOutputs;
    if (mc != null) return (total != null && total !== mc) ? `지원 (최대 ${mc}출력 / 전체 ${total})` : `지원 (최대 ${mc}출력)`;
    return '지원';
  }
  if (no) return '미지원';
  return null;   // 미상 → 행 표시 안 함
}
// 상세 사양(접기) — 물리 입력/Active 출력/PGM·스크린/믹싱·분할 레이어/윈도우/Edge-Blending을 서로 구분. Active≠PGM≠레이어.
function vpDetailHTML(item) {
  const p = item.proc, i = p.inputs || {}, o = p.outputs || {}, L = p.layers || {};
  const v = (x) => (x != null ? x : '<span class="muted-note">미상</span>');
  const eb = edgeBlendingText(p);   // Edge-Blending(와이드 캔버스) 지원 여부
  // core=항상 표시(미상 포함), opt=값 있을 때만(N/A 개념 노이즈 방지). 개념 구분 유지(Active≠PGM, 윈도우≠레이어, 슬롯≠채널).
  const specs = [
    ['물리 4K 입력 채널', i.maxIndependent4k, true],
    ['물리 2K 입력 채널', i.maxIndependent2k, false],
    ['4K Active 출력', o.maxActiveOutputs, true],
    ['2K 출력', o.maxIndependent2k, false],
    ['4K PGM / 스크린', o.maxIndependent4kPgm, true],
    ['믹싱 레이어', L.mixing4k, false],
    ['분할 레이어', L.split4k, false],
    ['4K 레이어(전역)', L.global4k, false],
    ['2K 레이어(전역)', L.global2k, false],
    ['총 윈도우', L.maxWindows, true],
  ];
  let specList = specs.filter(([, val, always]) => always || val != null)
    .map(([n, val]) => `<li class="vSpec"><span class="cn">${n}</span><span class="cv">${v(val)}</span></li>`).join('');
  // Edge-Blending(와이드 캔버스) — 판단 가능할 때만 행 추가. 지원=파랑, 미지원=회색.
  if (eb) {
    const cls = eb === '미지원' ? 'muted-note' : '';
    specList += `<li class="vSpec"><span class="cn">Edge-Blending(와이드 캔버스)</span><span class="cv ${cls}">${esc(eb)}</span></li>`;
  }
  const checks = item.checks?.length ? item.checks.map(vpCheckHTML).join('') : '';
  return `<details class="vpDetail"><summary>상세 사양 보기</summary>
    <ul class="vpSpecList">${specList}</ul>
    ${checks ? `<div class="vpDetailSub">요구 대비 판정</div><ul class="vpChecksList">${checks}</ul>` : ''}
  </details>`;
}
// 조건부 적합 카드의 설명 블록 — item.checks에서 '확인 필요'(ok===null)인 항목만 문장으로 조립(추정 금지).
function vpCondNoteHTML(item) {
  if (item.label !== '조건부 적합') return '';
  const unknowns = (item.checks || []).filter(c => c.ok === null).map(c => c.name);
  if (!unknowns.length) return '';
  return `<div class="vpCondNote">${esc(unknowns.join(' · '))} 지원 여부가 공식 사양에 없어 추정하지 않았습니다. 그 외 입력 · 출력 · 레이어 요구는 모두 충족합니다.</div>`;
}
// 사진 옆 한 줄 요약 — 형태(고정형/슬롯형) + 최대 입출력. 데이터에 있는 값만, 없으면 '—'(추정 금지).
function vpPlateSummaryHTML(item, isSlot) {
  const p = item.proc, i = p.inputs || {}, o = p.outputs || {}, cp = item.cardPlan;
  const v = x => (x != null ? x : '—');
  let form, detail;
  if (isSlot) { form = '슬롯형'; detail = `입력 ${v(cp?.inSlots)}슬롯 · 출력 ${v(cp?.outSlots)}슬롯`; }
  else { form = '고정형'; detail = `4K 입력 ${v(i.maxIndependent4k)} · Active 출력 ${v(o.maxActiveOutputs)}`; }
  return `<div class="vpPlateSum"><span class="vpPlateForm">${form}</span><span class="vpPlateDetail">${esc(detail)}</span></div>`;
}
function vpItemHTML(item, rank) {
  const p = item.proc;
  const needsVer = p.verification?.status !== 'official';
  const cp = item.cardPlan;
  // 형태: preconfigured=고정형(커넥터), customizable=슬롯형(카드 구성). 없으면 cardPlan로 보조.
  const isSlot = p.configurationType === 'customizable' || (p.configurationType == null && cp?.cardBased);
  const bodyMain = !cp ? '' : (isSlot ? vpSlotCardHTML(item) : vpFixedCardHTML(item));
  // 포트 고정형 제품은 펼친 본문의 '포트별 입출력' 버튼으로 포트 팝업을 연다(요약 줄엔 이름만).
  const fixed = procHasFixedPorts(p);
  const rankHTML = rank ? `<span class="vpRank">${rank}</span>` : '';
  // 제품 사진 플레이트(전면). 오른쪽에는 후면 썸네일 + 한 줄 요약(형태·최대 입출력)을 채운다(이사 요청 2026-09-16).
  const hasImg = PROC_IMG_IDS.has(p.id);
  const summaryHTML = vpPlateSummaryHTML(item, isSlot);
  // 앞·뒤 이미지를 같은 크기로 나란히. 각 판을 누르면 해당 면이 확대 팝업으로 뜬다. 요약은 사진 아래.
  const picItem = (side, label) => `<div class="vpPlateItem">
        <div class="vpPlateBox" data-procimg="${esc(p.id)}" data-piside="${side}" role="button" tabindex="0" title="${label} 크게 보기"><img src="${procImgSrc(p.id, side)}" alt="${esc(p.manufacturer)} ${esc(p.model)} ${label}" draggable="false"/></div>
        <div class="vpPicCap">${label}<span class="s"> · 누르면 확대</span></div>
      </div>`;
  const plateHTML = hasImg ? `<div class="vpPlate">
      <div class="vpPlatePics">${picItem('front', '전면')}${picItem('back', '후면')}</div>
      ${summaryHTML}
    </div>` : `<div class="vpPlate">
      <div class="vpPlatePics"><div class="vpPlateItem">
        <div class="vpPlateBox vpPlateEmpty" aria-hidden="true"><span class="vpNoImg">사진 미등록</span></div>
        <div class="vpPicCap">전면 패널<span class="s"> · 제품 사진 미등록</span></div>
      </div></div>
      ${summaryHTML}
    </div>`;
  // 펼친 본문 상단의 빠른 버튼: 포트별 입출력(고정형만). 이미지는 아래 사진 판을 눌러 확대.
  const portBtn = fixed ? `<button type="button" class="vpActBtn" data-portproc="${esc(p.id)}" title="포트별 입출력 수량 보기">포트별 입출력 ⌄</button>` : '';
  const actions = portBtn ? `<div class="vpActions">${portBtn}</div>` : '';
  // 목록은 이름만 보이는 접이식 줄(summary). 줄을 누르면 사진·슬롯·상세가 펼쳐진다(body). 1순위는 기본 펼침.
  const openAttr = rank === 1 ? ' open' : '';
  return `<details class="vpItem ${VP_BADGE_CLASS[item.label] || ''}"${openAttr}>
    <summary class="vpHead">
      ${rankHTML}
      <span class="vpBadge">${item.label}</span>
      <span class="vpName">${esc(p.manufacturer)} · ${esc(p.model)}</span>
      ${needsVer ? '<span class="vpVer" title="일부 사양이 공식 확인 전입니다">확인 필요</span>' : ''}
      <span class="vpRowCaret" aria-hidden="true">⌄</span>
    </summary>
    <div class="vpBody">
      ${actions}
      ${plateHTML}
      ${vpCondNoteHTML(item)}
      ${bodyMain}
      ${vpDetailHTML(item)}
    </div>
  </details>`;
}
// 포트별 입출력 수량 팝업. index.html 마크업을 건드리지 않게 동적으로 생성.
// 프로세서 제품 사진(앞/뒤)이 있는 모델 id. 파일: src/img/processors/<id>-front|back.jpg (이사 제공 이미지).
const PROC_IMG_IDS = new Set([
  'ns-h2', 'ns-h5', 'ns-h9', 'ns-h15', 'ns-h20',
  'cl-universe-u3max', 'cl-universe-u6max', 'cl-universe-u9max', 'cl-universe-u15max', 'cl-x100pro-2u', 'cl-x100pro-4u', 'cl-x100pro-7u',
  'aw-midra-pulse-4k', 'aw-midra-eikos-4k', 'aw-alta-zenith-100', 'aw-alta-zenith-200',
  'aw-aquilon-rsalpha', 'aw-aquilon-rs1', 'aw-aquilon-rs2', 'aw-aquilon-rs3', 'aw-aquilon-rs4', 'aw-aquilon-rs5', 'aw-aquilon-rs6', 'aw-aquilon-cmini', 'aw-aquilon-cmax',
  'aw-aquilon-c', 'aw-aquilon-cplus', 'cl-x100pro-11u',   // 신규 3종(사양 확인중, 이미지만)
]);
// 사양 확인중(GPT Work 의뢰) — 자동추천엔 안 나오고 05 하단에 '이미지만' 노출.
//   Aquilon C·C+(2026-09-15)·X100 Pro 11U(2026-09-15) 사양 정식 등록 완료 → 목록에서 제외. 현재 대기 없음.
const SPEC_PENDING_IDS = new Set();
const procImgSrc = (id, side) => `img/processors/${id}-${side}.jpg`;

// 프로세서 제품 이미지(앞/뒤) 뷰어 팝업. index.html을 건드리지 않게 동적 생성(포트 팝업과 동일 패턴).
function openProcImgPopup(id, side = 'front') {
  if (!PROC_IMG_IDS.has(id)) return;
  if (side !== 'front' && side !== 'back') side = 'front';
  const p = PROCESSORS.find(x => x.id === id);
  const title = p ? `${p.manufacturer} · ${p.model}` : id;
  let el = document.querySelector('#procImgPop');
  if (!el) {
    el = document.createElement('div'); el.id = 'procImgPop'; el.hidden = true; document.body.appendChild(el);
    el.addEventListener('click', e => {
      if (e.target === el || e.target.closest('[data-piclose]')) { el.hidden = true; return; }
      const t = e.target.closest('[data-piside]');
      if (t) {
        el.querySelectorAll('[data-piside]').forEach(b => b.classList.toggle('on', b === t));
        const im = el.querySelector('#procImgImg');
        if (im) im.src = procImgSrc(el.dataset.pid, t.dataset.piside);
      }
    });
    // 원형 돋보기(확대 렌즈) — 이미지 위에서 커서를 따라 해당 부분을 확대해 보여준다(이사 요청 2026-09-15).
    const LOUPE = 160, ZOOM = 3.1;   // 돋보기 원 160px(133→160, 1.2배 확대 이사 요청 2026-09-16) · 배율 3.1
    const moveLoupe = e => {
      const img = el.querySelector('#procImgImg'), loupe = el.querySelector('#procLoupe');
      if (!img || !loupe || !img.complete || !img.naturalWidth) return;
      const r = img.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { loupe.hidden = true; return; }
      const x = e.clientX - r.left, y = e.clientY - r.top;
      loupe.hidden = false;
      loupe.style.left = (x - LOUPE / 2) + 'px';
      loupe.style.top = (y - LOUPE / 2) + 'px';
      loupe.style.backgroundImage = `url("${img.src}")`;
      loupe.style.backgroundSize = (r.width * ZOOM) + 'px ' + (r.height * ZOOM) + 'px';
      loupe.style.backgroundPosition = `${LOUPE / 2 - x * ZOOM}px ${LOUPE / 2 - y * ZOOM}px`;
    };
    const hideLoupe = () => { const l = el.querySelector('#procLoupe'); if (l) l.hidden = true; };
    el.addEventListener('pointermove', moveLoupe);
    ['pointerleave', 'pointerup', 'pointercancel'].forEach(ev => el.addEventListener(ev, hideLoupe));
  }
  el.dataset.pid = id;
  el.innerHTML = `<div class="procImgCard" role="dialog" aria-modal="true" aria-label="${esc(title)} 제품 이미지">
      <div class="procImgHead">
        <div class="procImgTitle">${esc(title)}</div>
        <div class="procImgTabs"><button type="button" class="tiny${side === 'front' ? ' on' : ''}" data-piside="front">앞면</button><button type="button" class="tiny${side === 'back' ? ' on' : ''}" data-piside="back">뒷면</button></div>
        <button type="button" class="ppClose" data-piclose aria-label="닫기">✕</button>
      </div>
      <div class="procImgBody"><div class="procImgZoom" id="procImgZoom" title="마우스를 올리면 원형 돋보기로 확대됩니다"><img id="procImgImg" src="${procImgSrc(id, side)}" alt="${esc(title)} 제품 이미지" draggable="false"/><div class="procLoupe" id="procLoupe" hidden></div></div></div>
    </div>`;
  el.hidden = false;
}

function openPortPopup(id) {
  const p = PROCESSORS.find(x => x.id === id);
  if (!p) return;
  const nn = v => (v == null ? '<span class="muted-note">—</span>' : `<b>${v}</b>개`);
  const row = (label, v) => `<tr><td>${esc(label)}</td><td class="pp-n">${nn(v)}</td></tr>`;
  const rowAssumed = (label, v, assumed) => `<tr><td>${esc(label)}${assumed ? ' <span class="muted-note">(카드 기준 추정)</span>' : ''}</td><td class="pp-n">${nn(v)}</td></tr>`;
  // 커넥터별 수량(고정형: Pulse/Eikos/Alta)이 있으면 그걸, 없으면 최대 독립 입력(카드형: Aquilon RS)을 보여줌.
  const connRows = [['HDMI 1.4', p.inputs.hdmi14], ['HDMI 2.0', p.inputs.hdmi20], ['DisplayPort 1.2', p.inputs.dp12], ['3G-SDI', p.inputs.sdi3g], ['12G-SDI', p.inputs.sdi12g], ['HDMI 1.4 / 3G-SDI 겸용', p.inputs.comboHdmi14Sdi3g]]
    .filter(([, v]) => v != null);
  const indepRows = [['독립 입력 · 4K', p.inputs.maxIndependent4k], ['독립 입력 · 2K', p.inputs.maxIndependent2k]]
    .filter(([, v]) => v != null);
  // 카드(슬롯)형 제품(NovaStar H 등): 커넥터·독립입력 값이 없으면 슬롯 수로 용량을 유도해 표시.
  const s = p.slots || {};
  const isCardBased = connRows.length === 0 && indepRows.length === 0 && (s.maxInputBoards != null || s.maxOutputBoards != null);
  const inCap = isCardBased ? inputsCapacity(p) : null;
  const outCap = isCardBased ? outputCapacity(p) : null;
  const outCap2k = isCardBased ? outputCapacity2k(p) : null;

  let inTitle, inRows, inHTML;
  if (isCardBased) {
    inTitle = '입력 (카드 기준)';
    inRows = [];
    if (s.maxInputBoards != null) inRows.push(rowAssumed('입력 카드(보드)', s.maxInputBoards, false));
    if (inCap.max4k != null) inRows.push(rowAssumed('독립 입력 · 4K', inCap.max4k, inCap.assumed4k));
    if (inCap.max2k != null) inRows.push(rowAssumed('독립 입력 · 2K', inCap.max2k, inCap.assumed2k));
    inHTML = inRows.length ? inRows.join('') : `<tr><td colspan="2" class="muted-note">확인 필요(데이터시트 미확보)</td></tr>`;
  } else {
    inRows = connRows.length ? connRows : indepRows;
    inTitle = connRows.length ? '입력 포트' : '입력 (최대)';
    inHTML = inRows.length ? inRows.map(([l, v]) => row(l, v)).join('') : `<tr><td colspan="2" class="muted-note">확인 필요(데이터시트 미확보)</td></tr>`;
  }

  let outTitle = '출력', outHTML;
  if (isCardBased) {
    const outRows = [];
    if (s.maxOutputBoards != null) outRows.push(rowAssumed('출력 카드(보드)', s.maxOutputBoards, false));
    if (outCap.value != null) outRows.push(rowAssumed('독립 4K 출력', outCap.value, outCap.assumed));
    if (outCap2k.value != null) outRows.push(rowAssumed('독립 2K 출력', outCap2k.value, false));
    outTitle = '출력 (카드 기준)';
    outHTML = outRows.length ? outRows.join('') : `<tr><td colspan="2" class="muted-note">확인 필요</td></tr>`;
  } else {
    const outRows = [['Active 출력', p.outputs.maxActiveOutputs], ['독립 4K 출력', p.outputs.maxIndependent4kOutputs], ['4K PGM 출력', p.outputs.maxIndependent4kPgm], ['2K 출력', p.outputs.maxIndependent2k]].filter(([, v]) => v != null);
    outHTML = outRows.length ? outRows.map(([l, v]) => row(l, v)).join('') : `<tr><td colspan="2" class="muted-note">확인 필요</td></tr>`;
  }
  // 커넥터를 보여줄 때만 독립 입력 최대를 참고로 덧붙임(카드형은 이미 위에 표시됨).
  const showIndepNote = connRows.length && (p.inputs.maxIndependent4k != null || p.inputs.maxIndependent2k != null);
  const needsVer = p.verification?.status !== 'official';
  const hasImg = PROC_IMG_IDS.has(id);   // 제품 이미지가 있으면 포트 팝업에 함께 표시(이사 요청 2026-09-14)
  let el = document.querySelector('#portPop');
  if (!el) {
    el = document.createElement('div');
    el.id = 'portPop';
    el.hidden = true;
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      if (e.target === el || e.target.closest('[data-portclose]')) { el.hidden = true; return; }
      // 팝업 안 제품 이미지 앞/뒤 전환(data-ppside).
      const t = e.target.closest('[data-ppside]');
      if (t) {
        el.querySelectorAll('[data-ppside]').forEach(b => b.classList.toggle('on', b === t));
        const im = el.querySelector('#ppImgImg');
        if (im) im.src = procImgSrc(el.dataset.pid, t.dataset.ppside);
        return;
      }
      // 이미지를 누르면 큰 뷰어로 확대(현재 보고 있는 앞/뒤 면 유지, 이사 요청 2026-09-14).
      if (e.target.closest('[data-ppzoom]')) {
        const cur = el.querySelector('[data-ppside].on')?.dataset.ppside || 'front';
        openProcImgPopup(el.dataset.pid, cur);
      }
    });
  }
  el.dataset.pid = id;
  const imgSecHTML = hasImg ? `<div class="ppImgSec">
      <div class="ppImgTabs"><button type="button" class="tiny on" data-ppside="front">앞면</button><button type="button" class="tiny" data-ppside="back">뒷면</button></div>
      <div class="ppImgWrap" data-ppzoom role="button" tabindex="0" title="클릭하면 크게 보기"><img id="ppImgImg" src="${procImgSrc(id, 'front')}" alt="${esc(p.manufacturer)} ${esc(p.model)} 제품 이미지" draggable="false"/><span class="ppZoomHint" aria-hidden="true">⤢ 크게</span></div>
    </div>` : '';
  el.innerHTML = `<div class="portPopCard${hasImg ? ' ppWithImg' : ''}" role="dialog" aria-modal="true" aria-label="포트별 입출력 수량">
    <div class="ppHead">
      <div class="ppTitle">${esc(p.manufacturer)} · ${esc(p.model)}</div>
      <button type="button" class="ppClose" data-portclose aria-label="닫기">✕</button>
    </div>
    <div class="ppBody">
      ${imgSecHTML}
      <div class="ppPorts">
        <div class="ppSec"><div class="ppSecTitle">${inTitle}</div><table class="ppTable">${inHTML}</table>
          ${showIndepNote
            ? `<div class="ppNote">독립 입력 최대 · 4K ${p.inputs.maxIndependent4k ?? '—'} / 2K ${p.inputs.maxIndependent2k ?? '—'}</div>` : ''}
        </div>
        <div class="ppSec"><div class="ppSecTitle">${outTitle}</div><table class="ppTable">${outHTML}</table></div>
      </div>
    </div>
    ${needsVer ? '<div class="ppVer">※ 일부 값은 공식 확인 전이라 “—(확인 필요)”로 표시됩니다.</div>' : ''}
  </div>`;
  el.hidden = false;
}
// 등급 레전드 바 — 결과 목록 위에 등급별 개수(권장/적합/조건부/한계/부적합)를 색 스와치와 함께 표시.
//   개수는 rankProcessors 결과 전체에서 집계(부적합 포함). 순위 정렬은 rankProcessors가 담당.
function vpLegendHTML(ranked) {
  const order = [['권장', 'rec'], ['적합', 'ok'], ['조건부', 'cond'], ['한계', 'edge'], ['부적합', 'no']];
  const counts = {};
  for (const x of ranked) { const c = VP_BADGE_CLASS[x.label] || ''; counts[c] = (counts[c] || 0) + 1; }
  const items = order.filter(([, c]) => counts[c])
    .map(([short, c]) => `<span class="vpLegItem"><span class="vpLegSw" style="background:var(--vp-${c})"></span>${short} ${counts[c]}</span>`).join('');
  return items ? `<div class="vpLegend">${items}</div>` : '';
}
// 제조사 잠금 필터 — 잠근(locked) 제조사의 제품은 추천 목록에서 숨긴다. 선택은 이 브라우저에 기억(localStorage).
const VP_LOCK_KEY = 'svt.vpLockedMfrs';
function loadLockedMfrs() { try { const s = localStorage.getItem(VP_LOCK_KEY); return s ? JSON.parse(s) : []; } catch { return []; } }
let vpLockedMfrs = new Set(loadLockedMfrs());
function saveLockedMfrs() { try { localStorage.setItem(VP_LOCK_KEY, JSON.stringify([...vpLockedMfrs])); } catch { } }
// 자물쇠 아이콘(닫힘=잠김 / 열림=표시). 이모지 대신 인라인 SVG.
const VP_LOCK_ICON = {
  locked: '<svg class="vpLockIco" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="5.5" y="10" width="13" height="9.5" rx="2.2" fill="currentColor"/></svg>',
  open: '<svg class="vpLockIco" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 10V7a4 4 0 0 1 7.9-.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="5.5" y="10" width="13" height="9.5" rx="2.2" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
};
// 제조사 필터 칩 행 — ranked(전체)에서 제조사 목록·개수를 만들고, 클릭으로 잠금(숨김)/해제(표시) 토글.
function vpMfrFilterHTML(ranked) {
  const order = [];
  const count = new Map();
  for (const x of ranked) {
    const mfr = x.proc.manufacturer || '기타';
    if (!count.has(mfr)) { count.set(mfr, 0); order.push(mfr); }
    count.set(mfr, count.get(mfr) + 1);
  }
  if (order.length <= 1) return '';   // 제조사가 하나뿐이면 필터가 의미 없음
  const chips = order.map(mfr => {
    const locked = vpLockedMfrs.has(mfr);
    return `<button type="button" class="vpMfrChip${locked ? ' locked' : ''}" data-mfrlock="${esc(mfr)}" aria-pressed="${locked}" title="${locked ? '잠금 해제 — 목록에 다시 표시' : '잠금 — 목록에서 숨김'}">${locked ? VP_LOCK_ICON.locked : VP_LOCK_ICON.open}<span class="vpMfrChipName">${esc(mfr)}</span><span class="vpMfrChipN">${count.get(mfr)}</span></button>`;
  }).join('');
  const anyLocked = order.some(mfr => vpLockedMfrs.has(mfr));
  const reset = anyLocked ? `<button type="button" class="vpMfrReset" data-mfrlock="__all__" title="모든 제조사 잠금 해제">전체 표시</button>` : '';
  return `<div class="vpMfrFilter"><span class="vpMfrFilterLab">제조사 필터 <span class="muted-note">— 눌러서 숨김/표시</span></span><div class="vpMfrChips">${chips}${reset}</div></div>`;
}
// 제품 '크기' 기준값 — 최대 4K 입력(있으면), 없으면 슬롯 수 합. 제품 라인업의 소형→대형 순서와 일치.
function vpSizeKey(p) {
  const i = p.inputs || {}, s = p.slots || {};
  if (i.maxIndependent4k != null) return i.maxIndependent4k;
  return (s.maxInputBoards || 0) + (s.maxOutputBoards || 0);
}
// 표시 순서 정렬: (1) 등급 순 유지 → (2) 같은 제조사끼리 묶음(각 등급 내 추천 우선순위 순) → (3) 작은 것부터.
//   rankProcessors의 판정·순위는 그대로 두고, 화면 나열 순서만 재배치한다(계산 로직 무수정).
function sortVpForDisplay(items) {
  const gradeIdx = { '권장': 0, '적합': 1, '조건부 적합': 2, '한계 구성': 3, '부적합': 4 };
  const mfrFirst = new Map();   // 등급별 제조사 첫 등장 위치(추천 우선순위 보존)
  items.forEach((it, idx) => { const k = `${it.label}|${it.proc.manufacturer}`; if (!mfrFirst.has(k)) mfrFirst.set(k, idx); });
  return items.map((it, idx) => ({ it, idx })).sort((a, b) => {
    const ga = gradeIdx[a.it.label] ?? 9, gb = gradeIdx[b.it.label] ?? 9; if (ga !== gb) return ga - gb;
    const ma = mfrFirst.get(`${a.it.label}|${a.it.proc.manufacturer}`), mb = mfrFirst.get(`${b.it.label}|${b.it.proc.manufacturer}`); if (ma !== mb) return ma - mb;
    const sa = vpSizeKey(a.it.proc), sb = vpSizeKey(b.it.proc); if (sa !== sb) return sa - sb;   // 작은 것부터
    const fa = a.it.proc.family || '', fb = b.it.proc.family || ''; if (fa !== fb) return fa.localeCompare(fb);
    const na = String(a.it.proc.model), nb = String(b.it.proc.model); if (na !== nb) return na.localeCompare(nb, undefined, { numeric: true });
    return a.idx - b.idx;   // 완전 동률이면 원래 순서 유지(안정)
  }).map(x => x.it);
}
// 05 의 요구 조건(STEP 2 입력 + 필요 4K 출력 직접 입력)을 한 곳에서 만든다 — 05 목록과 '신호 흐름 한눈에'가 같은 조건을 쓴다(DEC-226).
function vpCurrentReq(r) {
  const o = vpReqOpts();
  if (vpOut4kEdited) { const v = num($('#vpOut4k')?.value); if (v > 0) o.required4kOutputs = v; }
  return processorRequirements(r, o);
}
// 05 에 보이는 순서 그대로(제조사 잠금 제외 → 표시 정렬).
function vpVisibleRanked(ranked) { return sortVpForDisplay(ranked.filter(x => !vpLockedMfrs.has(x.proc.manufacturer))); }
// '신호 흐름 한눈에'(07 과 08 사이) — 영상 소스 → 프로세서 → S-Box → LED 네 칸. 계산은 하지 않고 04 · 05 결과를 옮겨 적는다.
//   ② 칸의 장비는 05 목록 맨 위(부적합 제외)와 같다. 사이니지 · 모델 없음 · 배열 없음이면 구역을 숨긴다.
function renderSignalFlow() {
  const host = $('#sigFlow'), row = $('#sigFlowRow'); if (!host || !row) return;
  let model = null;
  const m = svCode ? null : models.find(x => x.id === selectedId);
  if (m) {
    const r = computeConfig(m, spaceWmm(), spaceHmm(), opts());
    if (r.fits && r.resW > 0) {
      const req = vpCurrentReq(r);
      const best = vpVisibleRanked(rankProcessors(PROCESSORS, req)).find(x => x.label !== '부적합');
      model = signalFlowModel({ r, modelName: m.name || m.id, integrated: !!m.integratedController, req,
        top: best ? `${best.proc.manufacturer} · ${best.proc.model}` : null });
    }
  }
  host.hidden = !model;
  row.innerHTML = signalFlowHtml(model, esc);
}
function renderProcessors() {
  renderSignalFlow();   // 05 입력만 바뀌어도(이 함수만 다시 불린다) 흐름 그림이 함께 바뀐다
  const auto = $('#vpAuto'), out = $('#vpResult');
  if (!auto || !out) return;
  { const pill = $('#vpAutoPill'); if (pill) pill.textContent = '자동 추천'; }
  if (svCode) { auto.innerHTML = '<div class="previewEmpty">삼성 LCD 사이니지에는 해당 없습니다 (비디오 프로세서는 LED 전용).</div>'; out.innerHTML = ''; const b = $('#vpBuildResult'); if (b) b.innerHTML = ''; return; }
  const m = models.find(x => x.id === selectedId);
  if (!m) { auto.innerHTML = '<div class="previewEmpty">모델을 선택하면 추천이 표시됩니다.</div>'; out.innerHTML = ''; return; }
  const sW = spaceWmm(), sH = spaceHmm();
  const r = computeConfig(m, sW, sH, opts());
  if (!r.fits || !(r.resW > 0)) { auto.innerHTML = '<div class="previewEmpty">배열이 없어 추천을 계산할 수 없습니다.</div>'; out.innerHTML = ''; return; }
  // 필요 4K 출력 수: 사용자가 기입하면 그 값, 안 했으면 자동값을 칸에 표시(비우면 자동).
  const autoReq = processorRequirements(r);
  const out4kEl = $('#vpOut4k');
  if (out4kEl && !vpOut4kEdited) out4kEl.value = autoReq.required4kOutputs ?? '';
  const req = vpCurrentReq(r);
  const out4kAuto = req.required4kOutputs === autoReq.required4kOutputs;
  // #vpOut4k 자동/직접 입력 상태에 따라 필드 스타일(점선 '자동' vs 실선) 전환.
  const out4kField = $('#vpOut4kField');
  if (out4kField) out4kField.classList.toggle('isAuto', !vpOut4kEdited);
  // STEP 1 — 04 산출값 스탯 타일 3개.
  const modelName = m.name || m.id;
  auto.innerHTML = `<div class="vpStatGrid">
    <div class="vpStat">
      <div class="vpStatLab">전체 해상도</div>
      <div class="vpStatVal">${fmt(r.resW)}<span class="x">×</span>${fmt(r.resH)}</div>
      <div class="vpStatSub">${esc(modelName)} · ${r.cols} × ${r.rows} 캐비닛</div>
    </div>
    <div class="vpStat accent${out4kAuto ? '' : ' manual'}">
      <div class="vpStatLab">필요 4K 출력 <span class="vpStatTag">${out4kAuto ? '자동' : '직접 입력'}</span></div>
      <div class="vpStatVal">${req.required4kOutputs ?? '—'}<span class="u"> 개</span></div>
      <div class="vpStatSub">4K 캔버스 ${req.required4kOutputs ?? '—'}장 결합</div>
    </div>
    <div class="vpStat">
      <div class="vpStatLab">필요 2K 출력</div>
      <div class="vpStatVal">${req.required2kOutputs ?? '—'}<span class="u"> 개</span></div>
      <div class="vpStatSub">2K 분할 환산</div>
    </div>
  </div>`;
  const ranked = rankProcessors(PROCESSORS, req);
  // 제조사 잠금 필터: 잠근 제조사 제품은 목록에서 제외(visible). 칩 행은 전체(ranked)에서 만든다.
  // 표시 정렬: 등급 그룹 유지 → 같은 제조사끼리 묶고(추천 우선순위 순) → 제품을 작은 것부터 큰 것 순으로(이사 요청 2026-09-16).
  const visible = vpVisibleRanked(ranked);
  const good = visible.filter(x => x.label !== '부적합');
  const bad = visible.filter(x => x.label === '부적합');
  const anyGoodBeforeLock = ranked.some(x => x.label !== '부적합');   // 잠금 때문에 비었는지 구분용
  const pill = $('#vpAutoPill'); if (pill) pill.textContent = `자동 추천 · ${good.length}종`;
  // 사양 확인중 신규 모델 — 자동추천엔 안 들어가지만 이미지만 볼 수 있게 하단에 별도 표시.
  const pend = PROCESSORS.filter(p => SPEC_PENDING_IDS.has(p.id));
  const pendHTML = pend.length ? `<details class="vpPending"><summary>신규 · 사양 확인중 ${pend.length}종 (이미지만 보기)</summary>`
    + pend.map(p => `<div class="vpPendItem"><span class="vpPendName">${esc(p.manufacturer)} · ${esc(p.model)}</span>`
      + `${PROC_IMG_IDS.has(p.id) ? `<button type="button" class="vpImgBtn" data-procimg="${esc(p.id)}" title="제품 앞/뒤 이미지 보기">이미지</button>` : ''}`
      + `<span class="vpVer" title="사양은 확인 후 반영됩니다">사양 확인중</span></div>`).join('') + `</details>` : '';
  // STEP 3 — 제조사 필터 + 등급 레전드 + 순위 순 평면 리스트(부적합은 하단 접이식 행).
  const emptyMsg = anyGoodBeforeLock
    ? '<div class="notice warn">잠근 제조사를 빼면 표시할 추천이 없습니다. 위 <b>제조사 필터</b>에서 잠금을 풀어 보세요.</div>'
    : '<div class="notice warn">지금 요구 조건을 만족하는 프로세서가 없습니다. 입력 수·레이어 수·운용 방식을 조정해 보세요.</div>';
  out.innerHTML =
    vpMfrFilterHTML(ranked)
    + vpLegendHTML(visible)
    + (good.length ? good.map((it, i) => vpItemHTML(it, i + 1)).join('') : emptyMsg)
    + (bad.length ? `<details class="vpFail"><summary>부적합 ${bad.length}종 보기 <span class="vpFailSub">출력 수 · 레이어 부족</span></summary>${bad.map(it => vpItemHTML(it)).join('')}</details>` : '')
    + pendHTML;
  renderBuild(req, ranked);
}

// 08 데이터 흐름(IG): 화면을 S-Box 입력 영역(제품별 지원 해상도, 현재 4K)으로 나눠 담당 캐비닛을 보여준다.
//   계산은 engine.js의 r.ig(igLayout) 결과만 사용 — 여기선 표시만 한다(중복 계산 금지).
// ── 삼성 공식 도면 스타일 SVG (P18 Power Flow / P19 Data Flow) ────────────────
function fxCellSize(cols, rows) {
  return Math.max(16, Math.min(44, Math.floor(980 / Math.max(1, cols)), Math.floor(300 / Math.max(1, rows))));
}
// P19 Data Flow(Front View): 캐비닛 격자 + 신호 그룹(빨간 테두리) + 뱀형(serpentine) 영상/통신 배선 + 시작점(파란 점).
//   layout = 신호 영역 레이아웃(CS4B는 GBIC 1920×2160, 그 외는 S-Box 4K). labelPrefix = 라벨 접두사.
function dataFlowSVG(r, layout, labelPrefix) {
  const ig = layout; if (!ig || !ig.regions.length) return '';
  // CS4B 계열(광지빅)에서 광 이중화(Gbic 포워드/백워드, gbicFB) 또는 SBOX 이중화면 각 신호 그룹을
  //   양끝에서 급전(Primary ● / Redundant ▬)하는 광 I/G 이중화로 표시.
  //   (삼성 MM015F P23/25 Data Flow Diagram: 같은 데이터 체인을 Primary·Redundant 두 끝에서 급전.)
  const dual = !!(r.gbic != null && (r.gbicFB || r.redundancy));
  const cs = fxCellSize(r.cols, r.rows), W = r.cols * cs, H = r.rows * cs;
  const cx = c => c * cs + cs / 2, cy = k => k * cs + cs / 2;
  const io = Math.max(5, cs * 0.34);
  let cells = '', cables = '', groups = '', labels = '';
  for (let rr = 0; rr < r.rows; rr++) for (let c = 0; c < r.cols; c++) {
    cells += `<rect class="fxCell" x="${c * cs}" y="${rr * cs}" width="${cs}" height="${cs}"/>`
      + `<rect class="fxIo" x="${(c * cs + (cs - io) / 2).toFixed(1)}" y="${(rr * cs + (cs - io) / 2).toFixed(1)}" width="${io.toFixed(1)}" height="${io.toFixed(1)}"/>`;
  }
  let sboxIdx = 0;
  for (const rg of ig.regions) {
    if (rg.colStart == null) continue;
    sboxIdx++;
    const x0 = rg.colStart * cs, y0 = rg.rowStart * cs, w = (rg.colEnd - rg.colStart + 1) * cs, h = (rg.rowEnd - rg.rowStart + 1) * cs;
    const regCols = rg.colEnd - rg.colStart + 1;
    const pts = [];
    for (let ri = rg.rowStart; ri <= rg.rowEnd; ri++) {
      const cc = []; for (let c = rg.colStart; c <= rg.colEnd; c++) cc.push(c);
      if ((ri - rg.rowStart) % 2 === 1) cc.reverse();
      for (const c of cc) pts.push([cx(c), cy(ri)]);
    }
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const rr0 = Math.max(4, cs * 0.18);
    cables += `<path class="fxCable" d="${d}"/><circle class="fxStart" cx="${pts[0][0].toFixed(1)}" cy="${pts[0][1].toFixed(1)}" r="${rr0.toFixed(1)}"/>`;
    // 이중화: 체인 반대쪽 끝에 Redundant(예비) 급전점(빨간 사각)을 표시.
    //   1캐비닛 영역은 Primary와 끝점이 겹치므로 살짝 좌상단으로 옮겨 둘 다 보이게 한다.
    if (dual) {
      const e = pts[pts.length - 1], sq = Math.max(6, cs * 0.30);
      const off = (pts.length === 1) ? cs * 0.24 : 0;
      cables += `<rect class="fxRedundant" x="${(e[0] - off - sq / 2).toFixed(1)}" y="${(e[1] - off - sq / 2).toFixed(1)}" width="${sq.toFixed(1)}" height="${sq.toFixed(1)}"/>`;
    }
    groups += `<rect class="fxGroup" x="${x0 + 1}" y="${y0 + 1}" width="${w - 2}" height="${h - 2}"/>`;
    // 영역 하단 라벨. GBIC 모드면 'SBOX#<s>-<p> · GBIC #<n> · 열범위'(s=S-Box 번호, p=출력포트).
    //   CS4B 1 S-Box = 4포트(Primary 1·2 + Redundant 3·4). GBIC 1개 = 1920×2160 = S-Box 출력포트 1개.
    //   좁은 영역엔 안 들어가므로 길이 순으로 줄여 영역 폭에 맞춘다.
    const fsz = Math.max(6, Math.min(10, cs * 0.32));
    const colTxt = regCols > 1 ? `${rg.colStart + 1}~${rg.colEnd + 1}열` : `${rg.colStart + 1}열`;
    let cands;
    if (labelPrefix === 'GBIC') {
      const sboxColsTotal = Math.max(1, Math.ceil(r.resW / 3840));   // S-Box 4K(3840×2160) 격자
      const sboxCol = Math.floor(rg.px0 / 3840), sboxRow = Math.floor(rg.py0 / 2160);
      const sboxNo = sboxRow * sboxColsTotal + sboxCol + 1;
      const port = Math.floor((rg.px0 - sboxCol * 3840) / 1920) + 1;   // S-Box 안에서의 출력 포트(1·2 Primary)
      cands = [`SBOX#${sboxNo}-${port} · GBIC #${sboxIdx} · ${colTxt}`, `SBOX#${sboxNo}-${port} · GBIC #${sboxIdx}`, `SBOX#${sboxNo}-${port}`, `#${sboxIdx}`];
    } else {
      cands = [`${labelPrefix} #${sboxIdx} · ${colTxt}`, `${labelPrefix} #${sboxIdx}`, `#${sboxIdx}`];
    }
    const charW = fsz * 0.56, avail = w - 6;
    const lbl = cands.find(c => c.length * charW + 8 <= avail) || cands[cands.length - 1];
    const lx = x0 + w / 2, ly = y0 + h - Math.max(2, cs * 0.14);
    const lw = Math.min(avail, lbl.length * charW + 8), lh = fsz + 4;
    labels += `<rect class="fxLblBg" x="${(lx - lw / 2).toFixed(1)}" y="${(ly - lh + 2).toFixed(1)}" width="${lw.toFixed(1)}" height="${lh.toFixed(1)}" rx="2"/>`
      + `<text class="fxLbl" x="${lx.toFixed(1)}" y="${(ly - 1).toFixed(1)}" font-size="${fsz.toFixed(1)}">${esc(lbl)}</text>`;
  }
  return `<div class="fxWrap"><svg class="fx" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${cells}${cables}${groups}${labels}</svg></div>`;
}
// P18 Power Flow(Rear View): 캐비닛 격자 + 열별 데이지체인(길이 perDaisy) — 상단 파란 사각(라우팅 종단),
//   세로 인터커넥트 케이블, 캐비닛별 회색 I/O, 하단 파란 꺾쇠(∧, 주 전원 입력).
function powerFlowSVG(r, perDaisy) {
  const cs = fxCellSize(r.cols, r.rows), W = r.cols * cs, H = r.rows * cs;
  const cx = c => c * cs + cs / 2;
  const io = Math.max(4, cs * 0.28), L = (perDaisy && perDaisy > 0) ? perDaisy : r.rows;
  let cells = '', wires = '';
  for (let rr = 0; rr < r.rows; rr++) for (let c = 0; c < r.cols; c++)
    cells += `<rect class="fxCell" x="${c * cs}" y="${rr * cs}" width="${cs}" height="${cs}"/>`;
  for (let c = 0; c < r.cols; c++) {
    const x = cx(c);
    for (let rs = 0; rs < r.rows; rs += L) {
      const re = Math.min(rs + L - 1, r.rows - 1);
      for (let k = rs; k <= re; k++)
        wires += `<rect class="fxIo" x="${(x - io / 2).toFixed(1)}" y="${(k * cs + cs / 2 - io / 2).toFixed(1)}" width="${io.toFixed(1)}" height="${io.toFixed(1)}"/>`;
      const yTop = rs * cs + cs * 0.30, yBot = re * cs + cs * 0.78;
      wires += `<line class="pxLine" x1="${x}" y1="${yTop.toFixed(1)}" x2="${x}" y2="${yBot.toFixed(1)}"/>`;
      const sq = Math.max(7, cs * 0.32);
      wires += `<rect class="pxEnd" x="${(x - sq / 2).toFixed(1)}" y="${(rs * cs + cs * 0.14).toFixed(1)}" width="${sq.toFixed(1)}" height="${sq.toFixed(1)}"/>`;
      const ch = Math.max(6, cs * 0.26), yb = re * cs + cs * 0.86;
      wires += `<path class="pxChev" d="M ${(x - ch).toFixed(1)} ${yb.toFixed(1)} L ${x} ${(yb - ch).toFixed(1)} L ${(x + ch).toFixed(1)} ${yb.toFixed(1)}"/>`;
    }
  }
  return `<div class="fxWrap"><svg class="fx" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${cells}${wires}</svg></div>`;
}
function dfLegendHTML(dual, groupTerm) {
  // dual=true(CS4B 광지빅+이중화): Primary(주)·Redundant(예비) 급전점을 함께 안내.
  const primary = dual ? 'Primary Data Link (주 광 급전)' : 'Primary Video Cable Input (주 영상 입력)';
  const redundant = dual ? '<i><span class="k-redsq"></span>Redundant Data Link (예비 광 급전 · 광 I/G 이중화)</i>' : '';
  return `<div class="fxLegend">
  <i><span class="k-dot"></span>${primary}</i>
  ${redundant}
  <i><span class="k-io"></span>Video &amp; Communication Input (영상·통신 입력)</i>
  <i><span class="k-line"></span>Video &amp; Communication Cables (영상·통신 케이블)</i>
  <i><span class="k-grp"></span>${esc(groupTerm)} 신호 그룹</i>
</div>`;
}
const PW_LEGEND = `<div class="fxLegend">
  <i><span class="k-line"></span>Power Interconnect Cable (전원 연결 케이블)</i>
  <i><span class="k-io"></span>Power Cable Input/Output (전원 입·출력)</i>
  <i><span class="k-sq"></span>Primary Cable Routing End Point (배선 종단)</i>
  <i><span class="k-chev">∧</span>Primary Power Cable Input (주 전원 입력)</i>
</div>`;

function renderDataFlow() {
  const host = $('#dfDiagram'); if (!host) return;
  if (svCode) { host.innerHTML = '<div class="previewEmpty">삼성 LCD 사이니지에는 해당 없습니다 (데이터 흐름·전원 구성은 LED 전용).</div>'; return; }
  const m = models.find(x => x.id === selectedId);
  if (!m) { host.innerHTML = '<div class="previewEmpty">모델을 선택하면 표시됩니다.</div>'; return; }
  const r = computeConfig(m, spaceWmm(), spaceHmm(), opts());
  if (!r.fits || !r.ig) { host.innerHTML = '<div class="previewEmpty">배열이 없어 데이터 흐름을 계산할 수 없습니다.</div>'; return; }
  const ig = r.ig;
  if (ig.integrated) { host.innerHTML = '<div class="notice">이 모델은 통합 컨트롤러라 별도 S-Box(신호 그룹)가 필요 없습니다.</div>'; return; }
  if (ig.boxes == null || !ig.regions.length) { host.innerHTML = '<div class="notice warn">S-Box 지원 해상도 데이터가 없어 신호 구성을 표시할 수 없습니다.</div>'; return; }
  // 한 줄 흐름(영상 소스 → 프로세서 → S-Box → LED)은 08 위의 '신호 흐름 한눈에' 구역으로 옮겼다(DEC-226).
  // 삼성 Data Flow Diagram(Front View) 스타일: 캐비닛 격자 + 신호 그룹(빨간 테두리) + 뱀형 배선.
  //   신호 그룹 단위: CS4B 광지빅=GBIC(1920×2160), 광 미사용(비-CS4B)=IG FHD(1920×1080), 그 외=S-Box 4K.
  const useGbic = !!(r.igGbic && r.igGbic.regions.length);
  const useFhd = !useGbic && !!(r.igFhd && r.igFhd.regions.length);
  const layout = useGbic ? r.igGbic : (useFhd ? r.igFhd : ig);
  const groupTerm = useGbic ? 'GBIC' : (useFhd ? 'IG' : 'S-Box');
  const dual = !!(r.gbic != null && (r.gbicFB || r.redundancy));
  const dualTitle = dual ? ' · 광 I/G 이중화 (Primary/Redundant)' : '';
  const dualNote = dual
    ? ` · <b>광 I/G 이중화</b>: 각 그룹을 <span style="color:#2b2f8f">Primary(●)</span>·<span style="color:#e2001a">Redundant(▬)</span> 양끝에서 급전 — 한쪽 광선로 장애 시 반대쪽에서 계속 표시`
    : '';
  // CS4B S-Box 출력 포트 안내: 1 S-Box = GBIC 2개(=출력 4포트), Primary 1·2 + Redundant 3·4.
  const portNote = (useGbic && dual)
    ? ` · <b>S-Box 출력 포트</b>: Primary 1·2 + Redundant 3·4 (라벨 <code>SBOX#s-p</code> = S-Box s의 p번 포트)`
    : (useGbic ? ` · 라벨 <code>SBOX#s-p</code> = S-Box s의 p번 출력 포트(GBIC 1개=1920×2160)` : '');
  const titleUnit = useGbic ? `광지빅(GBIC) ${layout.regions.length} SET`
    : useFhd ? `신호 입력 그룹(IG) ${layout.regions.length}개 · 1920×1080`
      : `S-Box ${ig.boxes}대`;
  const capNote = useGbic
    ? `전체 <b>${fmt(r.resW)}×${fmt(r.resH)}</b>px · GBIC 1개 = <b>${fmt(layout.capW)}×${fmt(layout.capH)}</b>px(CS4B 광지빅 단위) · 빨간 그룹 = GBIC 담당 캐비닛, 파란 선 = 영상·통신 배선 경로`
    : useFhd
      ? `전체 <b>${fmt(r.resW)}×${fmt(r.resH)}</b>px · IG 1개 = <b>${fmt(layout.capW)}×${fmt(layout.capH)}</b>px(광 미사용 컨트롤러 신호 단위) · 빨간 그룹 = IG 담당 캐비닛, 파란 선 = 영상·통신 배선 경로`
      : `전체 <b>${fmt(r.resW)}×${fmt(r.resH)}</b>px · S-Box 1대 = 최대 <b>${fmt(ig.capW)}×${fmt(ig.capH)}</b>px(${esc(ig.controller || '컨트롤러')}) · 빨간 그룹 = S-Box 담당 캐비닛, 파란 선 = 영상·통신 배선 경로`;
  host.innerHTML = `<div class="fxTitle">Data Flow Diagram (Front View) — ${titleUnit}${dualTitle}</div>`
    + dataFlowSVG(r, layout, groupTerm)
    + dfLegendHTML(dual, groupTerm)
    + `<div class="dfLegend">${capNote}${dualNote}${portNote}</div>`;
}

// 09 전원 구성: 삼성 데이터시트 알고리즘(회로당=⌊V×A×0.8/Wcab⌋, 회로수=⌈총/회로당⌉). r.power만 사용.
function renderPower() {
  const host = $('#pwPanel'); if (!host) return;
  const m = models.find(x => x.id === selectedId);
  if (!m) { host.innerHTML = '<div class="previewEmpty">모델을 선택하면 표시됩니다.</div>'; return; }
  const r = computeConfig(m, spaceWmm(), spaceHmm(), opts());
  if (!r.fits) { host.innerHTML = '<div class="previewEmpty">배열이 없어 전원 구성을 계산할 수 없습니다.</div>'; return; }
  if (!r.power) { host.innerHTML = '<div class="notice warn">이 모델은 캐비닛 최대전력(W) 데이터시트 값이 없어 전원 구성을 산출할 수 없습니다.</div>'; return; }
  const p = r.power;
  const kw = v => v == null ? '—' : fmt(v / 1000, 2);
  const rows = p.rows.map(x => {
    return `<tr class="${x.primary ? 'pw230' : ''}">
      <td class="pwV">${esc(x.label)}${x.primary ? ' <span class="pwTag">주 사용</span>' : ''}</td>
      <td>${x.cabinetsPerCircuit ?? '—'} 대</td>
      <td><b>${x.circuits ?? '—'}</b> 회로</td>
      <td>${x.cabinetsPerDaisyChain ?? '—'} 대</td>
      <td>${x.daisyChains ?? '—'} 줄</td>
    </tr>`;
  }).join('');
  // 삼성 Power Flow Diagram(Rear View) 스타일: 열별 데이지체인(주 사용 230V 20A 기준) 도면.
  const primaryRow = p.rows.find(x => x.primary) || p.rows.find(x => x.cabinetsPerDaisyChain != null);
  const perDaisy = primaryRow?.cabinetsPerDaisyChain ?? null;
  const flowHTML = `<div class="fxTitle">Power Flow Diagram (Rear View) — ${esc(primaryRow?.label || '230V')} · 데이지체인 ${perDaisy ?? '—'}대</div>`
    + powerFlowSVG(r, perDaisy) + PW_LEGEND;
  host.innerHTML = flowHTML + `
    <div class="pwSummary">
      <span>총 캐비닛 <b>${fmt(p.total)}</b>대</span>
      <span>캐비닛당 최대 <b>${fmt(p.perCabinetW)}</b>W</span>
      <span>총 최대전력 <b>${kw(r.maxW)}</b>kW</span>
      <span>연속부하 여유 <b>${Math.round(p.derate * 100)}%</b></span>
    </div>
    <div class="tableWrap"><table class="pwTable">
      <thead><tr><th>전압 / 차단기</th><th>회로당 캐비닛</th><th>필요 회로</th><th>데이지체인당</th><th>데이지체인</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <div class="pwNote">회로당 캐비닛 = ⌊전압 × 차단기A × ${Math.round(p.derate * 100)}% ÷ 캐비닛최대W⌋, 필요 회로 = ⌈총 캐비닛 ÷ 회로당⌉.
      데이지체인당 = ⌊전압 × ${p.chainAmps}A ÷ 캐비닛최대W⌋. (삼성 IF015R-M 데이터시트 알고리즘 · 230V 국내 기준)</div>`;
}

// 05 '내 장비 구성으로 검증': 사용자가 계획한 카드 수가 이 LED에 충분한지 확인.
let vpBuildProcInit = false, vpBuildPicked = false;   // picked: 사용자가 대상 프로세서를 직접 골랐다(DEC-329)
// 05 '내 장비 구성'에 넣은 카드 · 포트 수. 비운 칸은 null.
function vpBuildInput() {
  const count = id => $('#' + id)?.value.trim() ? num($('#' + id).value) : null;
  return { out4kCards: count('vpBuildOut4k'), in4kPorts: count('vpBuildIn4k'), in2kPorts: count('vpBuildIn2k') };
}
function renderBuild(req, ranked) {
  const sel = $('#vpBuildProc'), out = $('#vpBuildResult');
  if (!sel || !out) return;
  if (!vpBuildProcInit) {   // 드롭다운을 제품 목록으로 1회 채운다.
    sel.innerHTML = PROCESSORS.map(p => `<option value="${p.id}">${esc(p.manufacturer)} · ${esc(p.model)}</option>`).join('');
    // 기본값: 현재 최상위 추천 제품
    if (ranked && ranked[0]) sel.value = ranked[0].proc.id;
    vpBuildProcInit = true;
  }
  const proc = PROCESSORS.find(p => p.id === sel.value) ?? PROCESSORS[0];
  const build = vpBuildInput();
  if (build.out4kCards == null && build.in4kPorts == null && build.in2kPorts == null) {
    out.innerHTML = '<div class="hint">카드 수를 입력하면 이 구성이 충분한지 판정합니다.</div>';
    return;
  }
  const v = validateBuild(proc, req, build);
  const label = v.verdict === 'PASS' ? '충분' : v.verdict === 'FAIL' ? '부족/초과' : '확인 필요';
  const cls = v.verdict === 'PASS' ? 'ok' : v.verdict === 'FAIL' ? 'no' : 'cond';
  out.innerHTML = `<div class="vpItem ${cls}">
    <div class="vpHead"><span class="vpBadge">${label}</span><span class="vpName">${esc(proc.manufacturer)} · ${esc(proc.model)} — 내 구성</span></div>
    <ul class="vpChecksList">${v.checks.map(vpCheckHTML).join('')}</ul>
  </div>`;
}

// 06 비교표 LED용 헤더(사이니지 표시 후 되돌릴 때 사용).
const LED_CMP_HEAD = '<th>모델</th><th>Pitch</th><th>배열</th><th>대각 (")</th><th>LED 크기 (m)</th><th>SBOX(Gbic)</th><th>해상도 (px)</th><th>16:9 해상도 (px)</th><th>최대전력 (kW)</th><th>중량 (kg)</th><th>밝기 (nit)</th><th>여백 (mm)</th>';

// 사이니지 선택 시 06 모델별 비교에 해당 종류(단독형/비디오월) 제품 리스트를 보여준다(이사 요청 2026-09-14).
function renderCompareSignage(head) {
  const sel = SIGNAGE_MODELS.find(m => m.modelCode === svCode);
  const cat = sel ? sel.category : 'standalone_signage';
  if (head) head.innerHTML = '<th>모델</th><th>화면</th><th>해상도</th><th>밝기 (nit)</th><th>명암비</th><th>크기 (mm)</th><th>무게 (kg)</th><th>소비전력 (W)</th><th>패널</th>';
  const body = $('#cmpBody'); body.innerHTML = '';
  const nz = v => v == null ? '—' : v;
  for (const m of SIGNAGE_MODELS.filter(x => x.category === cat)) {
    const d = m.display, p = m.physical;
    let inch = (m.category === 'video_wall') ? d.screenSizeInch
      : (m.model && /(\d+)/.test(m.model) ? parseInt(m.model.match(/(\d+)/)[1], 10) : null);
    const name = (m.category === 'video_wall') ? `삼성 ${nz(d.screenSizeInch)}형` : (m.model || m.modelCode);
    const size = (p.widthMm != null) ? `${fmt(p.widthMm)}×${fmt(p.heightMm)}×${nz(p.depthMm)}` : '—';
    const res = (d.resolution?.width != null) ? `${d.resolution.label || ''} ${fmt(d.resolution.width)}×${fmt(d.resolution.height)}`.trim() : '—';
    const tr = document.createElement('tr');
    tr.className = 'rowbtn' + (m.modelCode === svCode ? ' pick' : '');
    tr.dataset.svpick = m.modelCode;
    tr.innerHTML = `
      <td class="name">${esc(name)} <span class="muted-note">${esc(m.modelCode)}</span></td>
      <td>${inch != null ? inch + '"' : '—'}</td>
      <td>${res}</td>
      <td>${nz(d.brightnessNit)}</td>
      <td>${nz(d.contrastRatio)}</td>
      <td>${size}</td>
      <td>${p.weightKg != null ? fmt(p.weightKg, 1) : '—'}</td>
      <td>${nz(m.power?.typicalW)}</td>
      <td>${nz(d.panelType)}</td>`;
    body.appendChild(tr);
  }
}

function renderCompare() {
  const head = document.querySelector('#cmpTable thead tr');
  if (svCode) { renderCompareSignage(head); return; }
  if (head) head.innerHTML = LED_CMP_HEAD;
  const sW = spaceWmm(), sH = spaceHmm();
  // 메인 산출과 동일한 opts() 사용(이사 요청 2026-09-15): 배열 직접 지정 시 그 배열을, 자동 채움 시 ② LED
  //   설치 크기(비우면 벽면)를 대상으로 각 모델을 계산한다. 기존엔 항상 벽공간(fill)이라 지정 크기·중량이 어긋났음.
  const o = opts();
  const rows = visibleModels().map(m => ({ m, r: computeConfig(m, sW, sH, o) }));
  const body = $('#cmpBody'); body.innerHTML = '';
  for (const { m, r } of rows) {
    const tr = document.createElement('tr');
    tr.className = 'rowbtn' + (m.id === selectedId ? ' pick' : '') + (!r.fits ? ' nofit' : '');
    tr.dataset.id = m.id;
    tr.innerHTML = `
      <td class="name">${esc(m.name)}</td>
      <td>${fmtPitch(m.pitch)}</td>
      <td>${r.fits ? `${r.cols}×${r.rows}` : '—'}</td>
      <td>${r.fits ? fmt(r.diagIn, 1) : '—'}</td>
      <td>${r.fits ? `${fmtMeters(r.actualW)}×${fmtMeters(r.actualH)}` : '—'}</td>
      <td>${r.fits ? sboxText(r.sbox) + (r.gbic != null ? `(${fmt(r.gbic * 2)})` : '') : '—'}</td>
      <td>${r.fits ? `${fmt(r.resW)}×${fmt(r.resH)}` : '—'}</td>
      <td>${r.fits ? `${fmt(r.res169W)}×${fmt(r.res169H)}` : '—'}</td>
      <td>${r.maxW == null ? '—' : fmt(r.maxW / 1000, 2)}</td>
      <td>${fmt(r.weightKg, 1)}</td>
      <td>${fmt(r.brightnessMax)}</td>
      <td>${r.fits ? `${fmt(r.deadW)}/${fmt(r.deadH)}` : '—'}</td>`;
    body.appendChild(tr);
  }
}

// 06 원가/견적 — 가격표가 이 브라우저에 있을 때만 표를 그린다. 없으면 '가격표 불러오기' 안내만 표시.
function renderQuote() {
  const card = $('#quoteCard');
  if (!card) return;
  const box = $('#quoteBody');
  const etcRow = $('#etcRow');
  const clearBtn = $('#btnPriceClear');
  const hwLine = $('#highWorkLine');
  if (!PRICES) {
    if (etcRow) etcRow.hidden = true;
    if ($('#etcItems')) $('#etcItems').hidden = true;
    if (hwLine) hwLine.hidden = true;
    if (clearBtn) clearBtn.hidden = true;
    box.innerHTML = '<div class="previewEmpty">사내 전용 — 위 <b>‘가격표 불러오기’</b> 버튼으로 가격표 파일(prices.local.js)을 한 번 불러오면 원가·견적이 여기에 표시됩니다.<br>불러온 값은 이 브라우저에 저장되어 다음에 열 때도 자동으로 나타납니다. (공개 방문자에겐 표시되지 않습니다.)</div>';
    return;
  }
  if (etcRow) etcRow.hidden = false;
  if (hwLine) hwLine.hidden = false;
  if (clearBtn) clearBtn.hidden = false;
  ensureIndirectDefaults();
  const m = models.find(x => x.id === selectedId);
  if (!m) { box.innerHTML = ''; return; }
  const sW = spaceWmm(), sH = spaceHmm();
  const r = computeConfig(m, sW, sH, opts());
  const etc = { cost: num($('#etcCost')?.value), sell: num($('#etcSell')?.value) };
  const highWork = $('#highWork')?.checked ?? false;
  renderEtcItems(r);
  const q = computeQuote(m, r, PRICES, { etc, etcQty, highWork, indirectDisabled: Array.from(indirectDisabled) });
  if (!q) { box.innerHTML = '<div class="previewEmpty">이 공간에는 캐비닛이 들어가지 않습니다.</div>'; return; }

  const won = v => v == null ? '<span class="vdash">—</span>' : fmt(v);
  const qn = v => v == null ? '—' : v.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  const rows = q.lines.map(l => {
    const mg = (l.sell > 0 && l.cost != null) ? ((l.sell - l.cost) / l.sell * 100) : null;
    return `<tr>
      <td class="name">${esc(l.label)}${l.note ? ` <span class="muted-note">${esc(l.note)}</span>` : ''}</td>
      <td>${qtyCell(l.qty, l.unit)}</td>
      <td>${won(l.unitCost)}</td>
      <td>${won(l.cost)}</td>
      <td>${won(l.unitSell)}</td>
      <td>${won(l.sell)}</td>
      <td>${mg == null ? '—' : fmt(mg, 1) + '%'}</td>
    </tr>`;
  }).join('');
  const totMg = q.totalSell > 0 ? (q.totalSell - q.totalCost) / q.totalSell * 100 : 0;
  const ind = q.indirect;
  // 간접비 상세 표(견적에만 가산). 기준(baseKind) 라벨 매핑.
  const baseLabel = { labor: '노무비', direct: '직접비', special: '직접비+간접노무+안전' };
  const indirectBlock = ind ? `
    <div class="indirectWrap">
      <details class="indirectDetails"${indirectOpen ? ' open' : ''}>
        <summary class="indSummary">
          <span class="indTitle">간접비 합계</span>
          <span class="indAmt">${fmt(ind.total)}</span>
          <span class="muted-note indHint">표준품셈 · 견적에만 가산 · 클릭하여 항목 펼치기/접기</span>
        </summary>
        <table class="quoteTable indTable"><thead><tr>
          <th>포함</th><th>항목</th><th>기준</th><th>요율</th><th>금액</th>
        </tr></thead><tbody>
          ${ind.lines.map(l => `<tr class="${l.included ? '' : 'off'}">
            <td class="indck"><input type="checkbox" class="indChk" data-ind="${esc(l.name)}"${l.included ? ' checked' : ''}/></td>
            <td class="name">${esc(l.name)}</td><td>${baseLabel[l.baseKind] || '-'}</td><td>${fmt(l.pct, 3)}%</td>
            <td>${l.included ? fmt(l.amount) : '<span class="vdash">—</span>'}</td></tr>`).join('')}
        </tbody></table>
      </details>
    </div>` : '';
  box.innerHTML = `
    <table id="quoteTable"><thead><tr>
      <th>품목</th><th>수량</th><th>원가단가</th><th>원가금액</th><th>견적단가</th><th>견적금액</th><th>마진</th>
    </tr></thead><tbody>${rows}</tbody>
    <tfoot><tr class="qtot">
      <td>직접비 합계</td><td></td><td></td><td>${fmt(q.directCost)}</td><td></td><td>${fmt(q.directSell)}</td><td></td>
    </tr></tfoot></table>
    ${indirectBlock}
    <table class="quoteTable grandTable"><tbody>
      <tr class="qtot"><td class="costLbl">총 원가</td><td class="amt costAmt">${fmt(q.totalCost)}</td></tr>
      <tr class="qtot"><td class="sellLbl">총 견적 (직접비 + 간접비)</td><td class="amt sellAmt">${fmt(q.totalSell)}</td></tr>
      <tr class="qprofit"><td>마진액 · 마진율</td><td class="amt">${fmt(q.totalSell - q.totalCost)} · ${fmt(totMg, 1)}%</td></tr>
    </tbody></table>
    <div class="quoteNote">
      금액=공급가(VAT 별도). 패널은 예비 포함 수량. 간접비는 원가 기준으로 산출해 견적에만 가산(요율은 가격표에서 조정). ${q.incomplete ? '<b class="warnText">일부 품목은 단가 미설정(—)이라 합계에서 빠졌습니다.</b> ' : ''}
      프레임 키트 · 데코 키트 · 지그 수량은 삼성 configurator 규칙으로 자동 산출되며, 가격표에 <code>kits</code>(품번별 단가) 칸이 있으면 위 표에 줄이 생깁니다. 배관 · 배선 등은 아래 기타 품목 표에 수량을 넣으면 계산되고(가격표 <code>etcItems</code>), 목록에 없는 비용은 기타 자재 칸에 금액으로 넣으세요.
    </div>`;
  // 간접비 펼침 상태를 사용자 조작에 맞춰 기억(재렌더 후에도 유지).
  box.querySelector('.indirectDetails')?.addEventListener('toggle', e => { indirectOpen = e.target.open; });
}

// 사이니지 선택 상태를 화면에 동기화한다: (1) 02 선택 버튼(단독형/비디오월) 실제 선택을 색상(on) 표시,
//   (2) 01 ② LED 설치 크기 입력 비활성화(디스플레이 하단 높이는 유지 — 이사 요청 2026-09-14).
function syncSignageMode() {
  const svm = svCode ? SIGNAGE_MODELS.find(x => x.modelCode === svCode) : null;
  $('#svPickStandalone')?.classList.toggle('on', svm?.category === 'standalone_signage');
  $('#svPickVideoWall')?.classList.toggle('on', svm?.category === 'video_wall');
  const on = !!svm;
  $('#ledBox')?.classList.toggle('svDisabled', on);
  $('#ledSizeLabel')?.classList.toggle('svDisabled', on);
  ['ledW', 'ledH'].forEach(id => { const e = $('#' + id); if (e) e.disabled = on; });
  // 사이니지 선택 시 LED 전용 05(비디오 프로세서)·08(데이터 흐름) 카드 비활성화 + 자동 접힘(이사 요청 2026-09-14).
  const vp = $('#vpCard'), df = $('#dfpwCard');
  if (vp) { vp.classList.toggle('svDisabled', on); if (on) vp.open = false; }
  if (df) { df.classList.toggle('svDisabled', on); if (on) df.open = false; }
  // 세로 돌리기 버튼: 사이니지(단독형·비디오월) 선택 시에만 표시. LED에선 숨김·세로 해제.
  const rb = $('#pvRotateBtn');
  if (rb) {
    rb.hidden = !on;
    if (!on) svPortrait = false;
    rb.classList.toggle('on', on && svPortrait);
    rb.textContent = svPortrait ? '⟲ 가로로' : '⟳ 세로로';
  }
}
// LED '배열 직접 지정' 요약 + 확장 안내 — 03 미리보기 위 바(비디오월과 동일 형태·위치, 이사 요청 2026-09-15).
// ② LED 크기 지정에서 맞춘 LED 가 벽에 들어가지 않으면 알린다(PHASE 11-a).
//   **다른 입력을 고쳐서 억지로 맞추지 않는다** — 사람이 LED 크기나 하단 높이를 직접 고치게 한다.
// 자동 채움에서도 배열 요약(배열 · 전체 · 해상도 · 무게)을 배열 직접 지정과 같은 모양으로 보인다(오너 요청 2026-11-16).
//   넘치면 그 뒤에 경고를 잇는다.
function renderLedSizeFitWarning(bar) {
  const m = models.find(x => x.id === selectedId);
  const sW = spaceWmm(), sH = spaceHmm(), base = num($('#baseHeight')?.value);
  const r = m ? computeConfig(m, sW, sH, opts()) : null;
  if (!r || !r.fits) { bar.hidden = true; bar.innerHTML = ''; return; }
  const p = ledFitProblem({ spaceW: sW, spaceH: sH, baseHeight: base, actualW: r.actualW, actualH: r.actualH });
  let warn = '';
  if (p) {
    const why = [];
    if (p.height) why.push(`높이: 하단 ${fmt(base)} + LED ${fmt(r.actualH)} = <b>${fmt(p.topMm)}</b>mm 가 벽 ${fmt(sH)}mm 를 넘습니다`);
    if (p.width) why.push(`가로: LED <b>${fmt(r.actualW)}</b>mm 가 벽 ${fmt(sW)}mm 를 넘습니다`);
    warn = `<span class="notice warn" data-ledfit="over">LED 가 벽에 들어가지 않습니다. ${why.join(' · ')}. `
      + `2번 LED 설치 크기나 하단 높이를 직접 조정해 주세요.</span>`;
  }
  bar.hidden = false;
  bar.innerHTML = `<span class="svField">자동 채움</span>` + ledArraySummaryHTML(m, r) + warn + ledClearanceNoteHTML(m, r);
}
// 한 장 더 들어갈 크기를 넣었는데 구조틀 여백 때문에 한 열(행) 줄었을 때 그 이유를 한 줄로 알린다.
//   정말 공간이 모자란 경우는 말하지 않는다(그때는 위 '벽에 들어가지 않습니다' 안내가 맡는다).
function ledClearanceLines(m, r) {
  const o = opts();
  if (o.mode !== 'ledsize') return [];
  const loss = clearanceLoss(m, o.ledW, o.ledH, r.cols, r.rows);
  // '이상'으로 안내하므로 필요한 크기는 올림해서 보인다(소수 mm 를 내림하면 그 값을 넣어도 한 장이 모자란다).
  const line = (axis, unit, josa, cur, d) => {
    const need = Math.ceil(d.need - 1e-9);
    return `${axis} <b>${fmt(d.avail)}mm</b> 는 ${d.next}${unit}(${fmt(d.bare)}mm) 크기지만 구조틀 여백(각 변 ${fmt(loss.clr)}mm)까지 넣으면 `
      + `<b>${fmt(need)}mm</b> 가 필요해 ${cur}${unit}${josa} 맞췄습니다. ${d.next}${unit}은 ${axis} ${fmt(need)}mm 이상으로 넣어 주세요.`;
  };
  const parts = [];
  if (loss.w) parts.push(line('LED 가로', '열', '로', r.cols, loss.w));
  if (loss.h) parts.push(line('LED 세로', '행', '으로', r.rows, loss.h));
  return parts;
}
// 03 미리보기 위 자동 채움 줄에 붙이는 안내.
function ledClearanceNoteHTML(m, r) {
  const parts = ledClearanceLines(m, r);
  return parts.length ? `<span class="notice fitClr" data-ledfit="clearance">${parts.join('<br>')}</span>` : '';
}
// ② LED 설치 크기 칸 바로 아래에 같은 안내를 보인다 — 값을 넣는 자리에서 바로 이유를 알 수 있게.
//   '권장 크기' 상자(#ledRec, PHASE 11 동결 계약)는 건드리지 않고 그 아래에 별도 칸(#ledClrNote)으로 둔다.
// ── 02 'LED 모델 추천' 카드 (PHASE 12-c, Model/Pitch Recommendation V2) ─────────────────────
//   **제안만 한다.** 이 경로는 읽기만 한다 — selectedId · ② 칸(ledW/ledH) · ledSizeAuto · 하단 높이 · 방 치수 ·
//   저장값을 바꾸지 않고, 적용 버튼도 없다(적용은 PHASE 12-d). V1 '권장 크기' 상자(#ledRec)와는 다른 카드다:
//   V1 은 '화면을 얼마나 크게', V2 는 '그 크기에 어떤 모델'을 답한다.
//   요청 크기는 지금 ② 칸 값(계산에 쓰는 opts() 와 같은 값)을 읽기만 한다.
let modelRecMemo = { key: '', info: null };
/** 추천에 쓰는 배치 정보(가장 가까운 · 먼 시청자). V1 의 ledLayoutInfo 는 건드리지 않고 따로 기억한다. */
function modelRecLayoutInfo() {
  const sW = spaceWmm(), sH = spaceHmm();
  const D = spaceDmm() || autoDepthForType(roomTypeId, sW);
  const baseH = num($('#baseHeight')?.value);
  const key = JSON.stringify([roomTypeId, designId, roomOpts, sW, D, baseH]);
  if (modelRecMemo.key !== key) {
    const lay = layoutRoom(roomTypeId, roomOpts, { W: sW, D, ledBottom: baseH, design: designId });
    modelRecMemo = { key, info: { near: nearestViewerMm(lay, roomTypeId), far: farthestViewerMm(lay) } };
  }
  return { sW, sH, baseH, ...modelRecMemo.info };
}
/** 지금 화면 상태로 V2 추천을 계산한다(읽기만). 배열 직접 지정 · 사이니지에서는 null. */
function currentModelRecommendation() {
  if (svCode || mode === 'manual') return null;
  const { sW, sH, baseH, near, far } = modelRecLayoutInfo();
  const o = opts();
  return recommendModel({ roomTypeId, nearestViewerMm: near, farthestViewerMm: far,
    requested: { w: o.ledW, h: o.ledH }, room: { W: sW, H: sH, ledBottom: baseH }, catalog: models });
}
function renderModelRecommendation() {
  const box = $('#modelRec'); if (!box) return;
  const result = currentModelRecommendation();
  if (!result) { box.hidden = true; box.innerHTML = ''; delete box.dataset.status; return; }
  const cur = models.find(x => x.id === selectedId) || null;
  const v = modelRecommendationView(result, cur);
  box.hidden = false;
  box.dataset.status = result.status;
  box.dataset.state = v.state;
  box.dataset.recModel = v.recommended ? v.recommended.id : '';
  box.dataset.current = cur ? cur.id : '';
  box.dataset.same = v.same ? '1' : '0';
  box.dataset.warn = v.warnings.length ? '1' : '0';
  const row = (lab, val, cls = '') => `<div class="mrRow${cls}"><span class="mrLab">${lab}</span><b>${val}</b></div>`;
  let html = `<div class="mrHead">LED 모델 추천 <span class="mrTag">제안</span></div>`
    + row('현재 선택', esc(v.current ? v.current.name : '—'), ' mrCurrent');
  if (v.state === MODEL_REC_STATE.RECOMMENDED) {
    const t = v.recommended;
    html += row('추천', `${esc(t.name)} · ${esc(t.pitch)}`, ' mrRec')
      + (v.same ? `<div class="mrSame">${esc(v.sameText)}</div>` : '')
      + `<div class="mrGrid">`
      + `<span class="mrLab">예상 실제 설치</span><span>${esc(t.actual)}</span>`
      + `<span class="mrLab">예상 해상도</span><span>${esc(t.resolution)}</span>`
      + `<span class="mrLab">캐비닛 배열</span><span>${esc(t.matrix)}${t.sbox != null ? ` · 예상 S-Box ${t.sbox}` : ''}</span>`
      + `</div>`
      + (v.reasons.length ? `<div class="mrWhy">추천 이유: ${v.reasons.map(esc).join(' · ')}</div>` : '')
      + v.warnings.map(w => `<div class="mrWarn" role="note">⚠ ${esc(w)}</div>`).join('');
  } else {
    html += `<div class="mrMsg">${esc(v.message)}</div>` + (v.detail ? `<div class="mrWhy">${esc(v.detail)}</div>` : '');
  }
  box.innerHTML = html;
}
function renderLedClearanceNote() {
  const box = $('#ledClrNote'); if (!box) return;
  const m = (!svCode && mode !== 'manual') ? models.find(x => x.id === selectedId) : null;
  const r = m ? computeConfig(m, spaceWmm(), spaceHmm(), opts()) : null;
  const parts = (r && r.fits) ? ledClearanceLines(m, r) : [];
  box.hidden = !parts.length;
  box.innerHTML = parts.join('<br>');
}
/** 03 미리보기 위 배열 요약 — 자동 채움과 배열 직접 지정이 같이 쓴다. r 은 computeConfig 결과. */
function ledArraySummaryHTML(m, r) {
  return `<span class="svSummary">`
    // 배열 앞에 모델명을 붙인다 — 03 미리보기 우측 하단 라벨(DEC-167)과 같은 표기(오너 요청 2026-10-16).
    + `<span>배열 <b>${esc(m.name)} ${r.cols}×${r.rows}</b> = ${r.total}캐비닛</span>`
    + `<span>전체 <b>${fmt(r.actualW)}×${fmt(r.actualH)}</b>mm</span>`
    + `<span>해상도 <b>${r.resW > 0 ? fmt(r.resW) + '×' + fmt(r.resH) : '—'}</b></span>`
    + `<span>무게 <b>${r.weightKg != null ? fmt(r.weightKg, 1) + 'kg' : '—'}</b></span>`
    + `</span>`;
}
// ② LED 설치 크기 아래 '권장 크기' 상자(PHASE 11-c · 11-d). **제안만 한다** — ② 칸을 스스로 바꾸지 않는다.
//   세 값을 나눠 보인다: 현재 입력(계산에 쓰는 값) · 권장 크기(제안) · 실제 설치(엔진이 캐비닛으로 맞춘 값).
//   버튼 둘은 서로 다른 일을 한다 — '권장 크기 적용'은 권장값을 넣고 직접 입력이 되며,
//   '자동으로 되돌리기'는 권장값이 아니라 자동값(강당 권장값 · 그 밖 4,000×2,300)으로 돌아간다.
//   버튼을 켜고 끄는 규칙은 led-recommend.js 의 recommendationUiState 에 있다.
//   배열 직접 지정·사이니지에서는 자리까지 접어 숨긴다(DEC-316, 오너 유지보수 결정 — 예전에는 자리를 남겼다).
function renderLedRecommendation() {
  const box = $('#ledRec'); if (!box) return;
  const btn = $('#ledRecApply'), restore = $('#ledRestoreAuto'), sizeEl = $('#ledRecSize'), note = $('#ledRecNote');
  const curEl = $('#ledRecCurrent'), tag = $('#ledModeTag'), warnEl = $('#ledRecWarn');
  const m = models.find(x => x.id === selectedId);
  const rec = (!svCode && mode !== 'manual' && m) ? currentLedRecommendation() : null;
  if (!rec) {
    box.hidden = true;
    if (btn) btn.disabled = true;
    if (restore) restore.disabled = true;
    delete box.dataset.recW; delete box.dataset.recH; delete box.dataset.recSame; delete box.dataset.readability;
    return;
  }
  box.hidden = false;
  const sW = spaceWmm(), sH = spaceHmm();
  const curW = num($('#ledW')?.value), curH = num($('#ledH')?.value);
  const ra = computeConfig(m, sW, sH, { ...opts(), mode: 'ledsize', ledW: rec.w, ledH: rec.h });
  const cur = computeConfig(m, sW, sH, opts());
  const ui = recommendationUiState({ mode: ledSizeAuto ? 'auto' : 'manual', current: { w: curW, h: curH },
    rec, actualH: ra.fits ? ra.actualH : 0 });
  box.dataset.recW = rec.w; box.dataset.recH = rec.h;
  box.dataset.recSame = ui.same ? '1' : '0';
  box.dataset.readability = ui.readability ? ui.readability.status : 'unknown';
  box.dataset.basis = rec.basis;
  box.dataset.mode = ledSizeAuto ? 'auto' : 'manual';
  box.dataset.cap = (rec.capped || []).join(',');
  box.dataset.warn = ui.warn ? '1' : '0';
  if (curEl) curEl.textContent = `${fmt(curW)} × ${fmt(curH)} mm`;
  if (tag) { tag.textContent = ui.modeLabel; tag.classList.toggle('manual', !ledSizeAuto); }
  if (sizeEl) sizeEl.textContent = `${fmt(rec.w)} × ${fmt(rec.h)} mm`;
  if (btn) { btn.disabled = !ui.applyEnabled; btn.textContent = ui.applyText; }
  if (restore) restore.disabled = !ui.restoreEnabled;
  if (note) {
    const fit = r => r.fits ? `${fmt(r.actualW)} × ${fmt(r.actualH)} mm (${r.cols}×${r.rows})` : '—';
    const parts = [`실제 설치 <b>${fit(cur)}</b>`];
    if (!ui.same) parts.push(`권장 적용 시 ${fit(ra)}`);
    if (ui.capNote) parts.push(esc(ui.capNote));
    note.innerHTML = `${esc(m.name)} 기준 · ${parts.join(' · ')}`;
  }
  if (warnEl) {
    warnEl.hidden = !ui.warn;
    warnEl.textContent = ui.warn
      ? `⚠ 가장 먼 자리(${fmt(ui.readability.farViewerMm / 1000, 1)}m)에서 권장 가독성 기준(화면 높이의 ${ui.readability.threshold}배)을 넘을 수 있습니다.`
      : '';
  }
}
// 요청 배열이 줄어든 이유 — 줄어든 방향마다 '필요한 길이 · 남는 길이 · 모자란 양'을 보인다.
//   구조틀 여백(MMF·MPF 50mm, 나머지 30mm, 위·아래·좌·우 각 변)이 들어 있어서 캐비닛만 재면 들어가는 크기도 줄 수 있다.
function ledOverReason(lf) {
  const q = lf.req, parts = [];
  const line = (axis, n, unit, bare, need, avail, short, availLabel) =>
    `${axis} ${n}${unit}: 캐비닛 ${fmt(bare)}mm + 구조틀 여백 ${fmt(need - bare)}mm(각 변 ${fmt(q.clr)}mm) = <b>${fmt(need)}mm</b> 필요 · `
    + `남는 ${availLabel} <b>${fmt(avail)}mm</b> → <b>${fmt(short)}mm 부족</b>`;
  if (lf.reqC > lf.maxC) parts.push(line('가로', lf.reqC, '열', q.bareW, q.needW, q.availW, q.shortW, '폭'));
  if (lf.reqR > lf.maxR) parts.push(line('세로', lf.reqR, '행', q.bareH, q.needH, q.availH, q.shortH, '높이(벽 − 하단 높이)'));
  return parts.join('<br>');
}
function renderLedFitBar() {
  const bar = $('#ledFitBar'); if (!bar) return;
  if (!svCode && mode !== 'manual') { renderLedSizeFitWarning(bar); return; }
  const m = (!svCode && mode === 'manual') ? models.find(x => x.id === selectedId) : null;
  if (!m) { bar.hidden = true; bar.innerHTML = ''; return; }
  const r = computeConfig(m, spaceWmm(), spaceHmm(), opts());   // 배치(초과분 제한) 결과
  const lf = ledManualFit();
  bar.hidden = false;
  const head = `<span class="svField">배열 직접 지정</span>`;
  const summary = ledArraySummaryHTML(m, r);
  const expand = (lf && lf.over)
    ? `<span class="notice warn fitExpand">요청 <b>${lf.reqC}×${lf.reqR}</b> 은(는) 들어가지 않아 <b>${lf.cols}×${lf.rows}</b> 로 맞췄습니다. `
      + `<button type="button" class="tiny primary" data-expand="led">공간 넓혀 ${lf.reqC}×${lf.reqR} 로 확장</button>`
      + `<span class="fitWhy">${ledOverReason(lf)}</span></span>`
    : '';
  bar.innerHTML = head + summary + expand;
}
function renderAll() { ensureSelectionVisible(); clampManualArray(); clampBaseHeight(); syncCS4B(); syncSpareRate(); renderFilters(); renderModelList(); renderPreview(); renderReadout(); renderProcessors(); renderCompare(); renderQuote(); renderDataFlow(); renderPower(); syncSignageMode(); syncSignageCard(); renderLedFitBar(); renderLedRecommendation(); renderLedClearanceNote(); saveLastSession(); }

/* events */
// LED 설치 크기(②)는 벽면을 넘을 수 없다. 하단 높이를 지정하면 세로 = 벽면−하단높이까지만.
//   (그 위로는 캐비닛을 더 쌓을 수 없으므로) 입력값을 그 한계로 제한하고 max 속성도 맞춘다.
// LED 크기 입력칸의 max 속성만 갱신(값은 절대 건드리지 않음).
//   벽면·하단 높이를 편집할 때 이걸 쓴다 → LED 세로가 편집 중 0으로 눌러붙던 버그 방지.
function setLedMax() {
  const maxW = Math.max(0, spaceWmm());
  const maxH = Math.max(0, spaceHmm() - num($('#baseHeight').value));
  const wEl = $('#ledW'), hEl = $('#ledH');
  if (wEl) wEl.max = maxW;
  if (hEl) hEl.max = maxH;
}
// LED 크기를 '직접' 입력할 때만 벽면 한계로 값을 제한한다.
//   maxH가 0(하단 높이 ≥ 벽 세로)일 땐 값을 0으로 만들지 않는다(=0은 '벽면 전체 채움' 뜻이라 혼동 방지).
function clampLedInputs() {
  setLedMax();
  const maxW = Math.max(0, spaceWmm());
  const maxH = Math.max(0, spaceHmm() - num($('#baseHeight').value));
  const wEl = $('#ledW'), hEl = $('#ledH');
  if (wEl && maxW > 0 && num(wEl.value) > maxW) wEl.value = maxW;
  if (hEl && maxH > 0 && num(hEl.value) > maxH) hEl.value = maxH;
}
// 하단 높이 입력칸의 상한(max)을 'LED가 벽면 안에 들어오는 최대치'(= 벽 세로 − LED 세로)로 맞춘다.
//   **LED 는 값을 몰래 내리지 않는다(PHASE 11-a).** 예전에는 넘치면 하단 높이를 그 최대치로 되돌렸는데,
//   방을 줄이거나 강당 자동값이 따라오면 사람이 정한 하단 높이가 1,000 → 20mm 로 조용히 바뀌었다
//   (PHASE 11-0 P1-②). 지금은 상한만 알려 주고, 넘치면 renderLedFitBar 가 경고를 띄운다.
//   사이니지(LCD 패널)는 예전 규칙 그대로 상한으로 되돌린다.
function clampBaseHeight() {
  const el = $('#baseHeight'); if (!el) return;
  const sH = spaceHmm();
  let actualH = 0;
  if (svCode) {
    // 사이니지: 하단 높이 상한은 사이니지 패널(총 세로) 기준(이사 확인 2026-09-14: LED 기준으로 잘못 제한되던 버그).
    const f = computeSvFit();
    if (!f || f.ph == null) { el.removeAttribute('max'); return; }
    actualH = f.M * f.ph;
  } else {
    const m = models.find(x => x.id === selectedId); if (!m) return;
    const r = computeConfig(m, spaceWmm(), sH, opts());
    if (!r.fits || !(r.actualH > 0)) { el.removeAttribute('max'); return; }
    actualH = r.actualH;
  }
  const maxBase = Math.max(0, Math.round(sH - actualH));
  el.max = maxBase;
  if (svCode && num(el.value) > maxBase) el.value = maxBase;
}
// 배열 직접 지정에서 벽면(설치 공간)을 넘는 캐비닛은 자동으로 잘라낸다(넘치는 열·행 삭제).
//   최대 = 자동 채움(벽면−하단높이, 구조틀 여백 반영)의 열·행. 그 이하로 입력값을 제한하고 max도 맞춘다.
function clampManualArray() {
  if (mode !== 'manual') return;
  // 스테퍼(▲) 상한을 걸지 않는다 — 공간보다 크게 올릴 수 있어야 '공간 넓혀 확장' 안내가 뜬다(이사 요청 2026-09-15).
  //   미리보기·계산은 opts()에서 공간 최대치로 제한하므로 배열 자체는 공간을 넘지 않고, 초과분은 확장 안내로 처리.
  const cEl = $('#manCols'), rEl = $('#manRows');
  if (cEl) cEl.removeAttribute('max');
  if (rEl) rEl.removeAttribute('max');
}
// 벽면·하단 높이 편집: LED 입력칸의 max만 갱신하고 값은 보존(편집 중 LED 세로가 0으로 눌러붙지 않게).
['spaceW', 'spaceH', 'baseHeight'].forEach(id => $('#' + id)?.addEventListener('input', () => {
  setLedMax(); applyAutoLedSize(); renderAll();
}));
// 공간 깊이는 3D 뷰에서만 쓰이므로 미리보기만 다시 그린다(스펙·견적 계산에는 영향 없음).
$('#spaceD')?.addEventListener('input', () => { if (applyAutoLedSize()) renderAll(); else renderPreview(); });
// LED 크기 직접 입력: 벽면 한계로 값 제한.
['ledW', 'ledH'].forEach(id => $('#' + id)?.addEventListener('input', () => {
  ledSizeAuto = false;            // 사람이 직접 넣은 값이 언제나 이긴다(PHASE 9-c)
  clampLedInputs(); renderAll();
}));
// '권장 크기 적용' — 권장값을 ② 칸에 넣는다. 사람이 고른 행동이므로 상태는 'manual' 이다(PHASE 11-c).
//   자동으로 바꾸지 않는다. 값은 고치지 않고(벽을 넘으면 기존 경고가 알린다) 늘 하던 흐름으로 다시 그리고 저장한다.
$('#ledRecApply')?.addEventListener('click', () => {
  const rec = currentLedRecommendation(); if (!rec) return;
  const wEl = $('#ledW'), hEl = $('#ledH'); if (!wEl || !hEl) return;
  wEl.value = rec.w; hEl.value = rec.h;
  ledSizeAuto = false;
  setLedMax(); renderAll();
});
// '자동으로 되돌리기' — 직접 입력을 버리고 자동 상태로 돌아간다(PHASE 11-d). **권장 크기를 넣지 않는다.**
//   자동값은 강당이면 강당 권장값, 그 밖이면 제품 기본값(4,000×2,300)이다(PHASE 11-a 규칙 그대로).
$('#ledRestoreAuto')?.addEventListener('click', () => { resetLedSizeToAuto(); });
$('#sboxSpare')?.addEventListener('input', renderAll);
// 벽 크기 칸의 −/+ 버튼(DEC-229): 칸의 step · min · max 를 읽어 한 칸 올리거나 내리고 'input' 을 알린다.
//   그 뒤는 직접 입력과 같은 길로 다시 계산된다(여기서 계산하지 않는다).
document.addEventListener('click', e => {
  const t = e.target.closest('[data-nstep]'); if (!t) return;
  const el = document.getElementById(t.dataset.for); if (!el) return;
  e.preventDefault();
  const lim = v => (v === '' || v == null ? undefined : Number(v));
  el.value = steppedValue(el.value, Number(t.dataset.nstep), { step: lim(el.step), min: lim(el.min), max: lim(el.max) });
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
// 상단 '더보기'(DEC-229): 설계 프로젝트 · 설치 사례 · 인쇄 / PDF · 구성 초기화를 묶은 작은 메뉴. 버튼의 id 와 동작은 그대로다.
//   바깥을 누르거나 Esc 를 누르거나 항목을 고르면 닫힌다. 열려 있는 동안만 머리띠를 단계 표시줄 위로 올린다.
(function setupMoreMenu() {
  const btn = $('#btnMore'), menu = $('#tbMoreMenu'); if (!btn || !menu) return;
  const head = btn.closest('header');
  const isOpen = () => menu.classList.contains('open');
  const set = open => { menu.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); head?.classList.toggle('menuOpen', open); };
  btn.addEventListener('click', () => set(!isOpen()));
  menu.addEventListener('click', e => { if (e.target.closest('button')) set(false); });
  document.addEventListener('click', e => { if (isOpen() && !e.target.closest('#tbMore')) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { set(false); btn.focus(); } });
})();
// 05 비디오 프로세서 입력 — 05 결과만 다시 그린다(다른 산출엔 영향 없음).
['vpIn4k', 'vpIn2k', 'vpLayers4k'].forEach(id => $('#' + id)?.addEventListener('input', renderProcessors));
['vpMode', 'vpApp'].forEach(id => $('#' + id)?.addEventListener('change', renderProcessors));
['vpGenlock', 'vpHdr', 'vp10bit', 'vpCtrl'].forEach(id => $('#' + id)?.addEventListener('change', renderProcessors));
// 필요 4K 출력 수: 직접 기입하면 그 값 사용, 비우면 자동값으로 복귀.
$('#vpOut4k')?.addEventListener('input', () => { vpOut4kEdited = $('#vpOut4k').value.trim() !== ''; renderProcessors(); });
// 내 장비 구성 검증: 입력/선택 시 다시 판정.
['vpBuildOut4k', 'vpBuildIn4k', 'vpBuildIn2k'].forEach(id => $('#' + id)?.addEventListener('input', renderProcessors));
$('#vpBuildProc')?.addEventListener('change', () => { vpBuildPicked = true; renderProcessors(); });
// 포트 고정형 프로세서 이름 클릭/엔터 → 포트별 입출력 수량 팝업. Esc로 닫기.
document.addEventListener('click', e => { const t = e.target.closest('[data-portproc]'); if (t) { if (t.closest('summary')) e.preventDefault(); openPortPopup(t.dataset.portproc); } });
// 프로세서 카드 '이미지' 버튼 → 제품 앞/뒤 이미지 뷰어 팝업. (요약 줄 안에서 눌러도 접힘 토글은 막는다)
document.addEventListener('click', e => { const t = e.target.closest('[data-procimg]'); if (t) { if (t.closest('summary')) e.preventDefault(); openProcImgPopup(t.dataset.procimg, t.dataset.piside); } });
// 제조사 필터 칩 → 잠금(숨김)/해제(표시) 토글. '__all__'은 전체 해제.
document.addEventListener('click', e => {
  const t = e.target.closest('[data-mfrlock]'); if (!t) return;
  const mfr = t.dataset.mfrlock;
  if (mfr === '__all__') vpLockedMfrs.clear();
  else if (vpLockedMfrs.has(mfr)) vpLockedMfrs.delete(mfr);
  else vpLockedMfrs.add(mfr);
  saveLockedMfrs();
  renderProcessors();
});
// ↕ 손잡이: 03 미리보기의 디스플레이를 위아래로 끌어 '디스플레이 하단 높이'를 조정(LED·단독형·비디오월 공통).
(function setupHeightDrag() {
  let dragging = false, startY = 0, startBase = 0, pxPerMm = 1;
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest('[data-hhandle]'); if (!h || !pvHeightDrag) return;
    dragging = true; startY = e.clientY; startBase = num($('#baseHeight')?.value) || 0;
    pxPerMm = pvHeightDrag.pxPerMm || 1;
    e.preventDefault(); try { h.setPointerCapture(e.pointerId); } catch {}
  });
  document.addEventListener('pointermove', e => {
    if (!dragging) return;
    const maxB = (pvHeightDrag?.maxBaseMM) || 0;   // 위로 끌면 하단 높이 증가(화면 y 감소)
    let nb = startBase + (startY - e.clientY) / pxPerMm;
    nb = Math.max(0, Math.min(maxB, Math.round(nb)));
    const el = $('#baseHeight'); if (el) el.value = nb;
    setLedMax(); renderPreview();
  });
  const end = () => { if (dragging) { dragging = false; renderAll(); } };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
})();
// 공간 넓혀 확장(LED 배열 직접 지정 / 사이니지 비디오월 공용). 확인창 후 01 공간을 필요한 크기로 확정.
document.addEventListener('click', e => {
  const b = e.target.closest('[data-expand]'); if (!b) return;
  if (b.dataset.expand === 'sv') {
    const f = computeSvFit();
    if (f && f.over) expandSpaceTo(f.needW, f.needH);   // 사이니지 비디오월 · 단독형 여러 대: 기존 규칙(좌우 500·하단 높이 유지)
  } else {
    const f = ledManualFit();   // LED 배열 직접 지정: 좌우·하단 500 / 상단 100 + 하단 높이 500 자동
    if (f && f.over) expandSpaceTo(f.needW, f.needH, {
      baseHeightMm: f.newBase,
      note: `좌우·하단 여백 ${EXPAND_SIDE_MARGIN_MM}mm · 상단 ${LED_EXPAND_TOP_MM}mm · 디스플레이 하단 높이 ${LED_EXPAND_BOTTOM_MM}mm 로 설정`,
    });
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { ['#portPop', '#procImgPop', '#svPickPop', '#expandPop'].forEach(sel => { const el = document.querySelector(sel); if (el && !el.hidden) el.hidden = true; }); }
  else if ((e.key === 'Enter' || e.key === ' ') && e.target?.matches?.('[data-portproc]')) { e.preventDefault(); openPortPopup(e.target.dataset.portproc); }
});
setLedMax();   // 초기 max 속성 설정
const EDGE_MARGIN = 100;   // 설치 공간 가장자리 여유(mm, 각 변) — 사례 등록/불러오기 등에서 사용
// 화면(Screen) 배열 열·행을 직접 입력하면 '배열 직접 지정' 모드로 전환한다(벽면은 선언값 그대로 유지 → 여백 표시).
['manCols', 'manRows'].forEach(id => $('#' + id).addEventListener('input', () => {
  if (mode !== 'manual') {
    mode = 'manual';
    $('#fitMode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.mode === 'manual'));
    $('#ledBox').hidden = true;
  }
  renderAll();
}));
// 예비율 칸: 값을 지우면 자동 모드로 복귀(환산 % 다시 표시), 숫자를 넣으면 그 값이 우선.
$('#spareRate').addEventListener('input', () => { spareEdited = $('#spareRate').value !== ''; renderAll(); });
$('#redundancy').addEventListener('change', renderAll);
$('#readBasisBtn')?.addEventListener('click', () => { readBasisOn = true; renderReadout(); });    // 04 상세 보기(DEC-283)
$('#readSumBtn')?.addEventListener('click', () => { readBasisOn = false; renderReadout(); });     // 04 요약 보기(DEC-283)
$('#gbicFB').addEventListener('change', renderAll);
['etcCost', 'etcSell'].forEach(id => $('#' + id)?.addEventListener('input', renderQuote));
// 기타 품목 수량 입력(DEC-273) — 표는 renderEtcItems 가 그리고, 입력은 여기서 받는다.
$('#etcItems')?.addEventListener('input', e => {
  const id = e.target?.dataset?.etc; if (!id) return;
  const v = e.target.value.trim();
  if (v === '') delete etcQty[id]; else etcQty[id] = Math.max(0, num(v));
  renderQuote();
});

// 기타 품목 표 — 가격표 etcItems 의 수량 품목만 입력칸을 두고, 비율 품목은 설명만 보인다(DEC-273).
// 견적 수량 칸 — 길이 묶음 단위(예: 10M)는 '10m × 3 (30m)' 로 실제 길이까지 보인다(DEC-285). 금액 계산과 무관한 표시만.
function qtyCell(qty, unit) {
  const qn = v => v == null ? '—' : v.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  const m = /^(\d+(?:\.\d+)?)\s*(M|EA)$/.exec(String(unit || ''));
  if (m && Number.isFinite(qty)) {
    const per = Number(m[1]), u = m[2] === 'M' ? 'm' : 'EA';   // 묶음 개수 단위(10EA)도 같은 형식(DEC-286)
    return `${qn(per)}${u} × ${qn(qty)} (${qn(per * qty)}${u})`;
  }
  return `${qn(qty)} ${esc(unit)}`;
}

function renderEtcItems(cfg) {
  const box = $('#etcItems'); if (!box) return;
  const series = models.find(x => x.id === selectedId)?.series;
  const items = (Array.isArray(PRICES?.etcItems) ? PRICES.etcItems : []).filter(it => etcItemApplies(it, series));
  box.hidden = items.length === 0;
  if (!items.length) { box.innerHTML = ''; return; }
  if (box.contains(document.activeElement)) return;   // 입력 중에는 다시 그리지 않는다(커서 유지)
  const ctx = { gbic: cfg?.gbic ?? 0 };
  const rows = items.map(it => it.pct != null
    ? `<tr><td class="name">${esc(it.name)}</td><td colspan="2" class="muted-note">${esc(it.of && it.of !== 'etc' ? it.of : '기타 재료비')} × ${fmt(Number(it.pct), 1)}% · 자동</td></tr>`
    : `<tr><td class="name">${esc(it.name)}${it.spec ? ` <span class="muted-note">${esc(it.spec)}</span>` : ''}</td>
        <td><input type="number" min="0" step="1" data-etc="${esc(it.id)}" value="${esc(String(etcQty[it.id] ?? etcItemAutoQty(it, ctx) ?? it.defaultQty ?? 0))}" aria-label="${esc(it.name)} 수량"/></td>
        <td>${esc(it.unit || 'EA')}${it.auto === 'gbic' ? ` <span class="muted-note">${etcQty[it.id] != null ? '직접 입력 · 비우면 자동' : `자동 · Gbic ${ctx.gbic}세트 × 1본`}</span>` : ''}</td></tr>`).join('');
  box.innerHTML = `<table class="quoteTable etcTable"><thead><tr><th>기타 품목 (배관 · 배선 등)</th><th>수량</th><th>단위</th></tr></thead><tbody>${rows}</tbody></table>`;
}
$('#highWork')?.addEventListener('change', renderQuote);
$('#quoteBody')?.addEventListener('change', e => {
  const cb = e.target.closest('.indChk'); if (!cb) return;
  if (!indirectDisabled) indirectDisabled = new Set();
  if (cb.checked) indirectDisabled.delete(cb.dataset.ind); else indirectDisabled.add(cb.dataset.ind);
  renderQuote();
});
$('#btnPriceLoad')?.addEventListener('click', () => $('#priceFile')?.click());
$('#priceFile')?.addEventListener('change', e => { const f = e.target.files?.[0]; e.target.value = ''; importPriceFile(f); });
$('#btnPriceClear')?.addEventListener('click', clearStoredPrices);
$('#useCS4B').addEventListener('change', () => { userCS4B = $('#useCS4B').checked; renderAll(); });
$('#signalMode').addEventListener('click', e => {
  const b = e.target.closest('button[data-sig]'); if (!b) return;
  signalMode = b.dataset.sig;
  $('#signalMode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  renderPreview(); renderReadout();
});
// 08 데이터 흐름 · 전원 구성 전환 토글(기본 = 데이터). 버튼에 따라 해당 패널만 표시.
$('#dfpwSeg')?.addEventListener('click', e => {
  const b = e.target.closest('button[data-dfpw]'); if (!b) return;
  const showPower = b.dataset.dfpw === 'power';
  $('#dfpwSeg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  const df = $('#dfDiagram'), pw = $('#pwPanel');
  if (df) df.hidden = showPower;
  if (pw) pw.hidden = !showPower;
});
// 03 미리보기 표시 토글(사람/눈높이선/바닥 그리드/치수). 버튼 표시를 실제 상태와 일치시킨다.
//   눈높이선은 사람에 종속 — 사람이 꺼지면 눈높이선도 꺼진 것으로 표시(비활성)하고 클릭도 막는다.
function syncPvToggles() {
  const set = (tog, on, dim) => {
    const b = document.querySelector(`#pvToggles button[data-tog="${tog}"]`); if (!b) return;
    b.classList.toggle('on', !!on);
    b.classList.toggle('pvTogDim', !!dim);
  };
  set('person', pvShow.person);
  set('grid', pvShow.grid);
  set('dims', pvShow.dims);
  // 비디오월이면 패널(베젤) 격자 필수 → 강제 on + 흐리게(끄기 불가). 그 외엔 pvShow.cellgrid 그대로.
  //   단독형을 2대 이상 나란히 놓았을 때도 같다(화면 사이 이음선).
  const vwSel = svSeamsRequired();
  set('cellgrid', vwSel || pvShow.cellgrid, vwSel);
  { const cg = document.querySelector('#pvToggles button[data-tog="cellgrid"]'); if (cg) cg.title = vwSel ? '여러 화면을 붙인 사이니지는 화면 사이 격자를 끌 수 없습니다' : ''; }
  set('handle', pvShow.handle);       // ↕ 이동 손잡이(끄면 캡처 시 안 찍힘)
  set('eye', pvShow.eye && pvShow.person, !pvShow.person);   // 사람 꺼지면 눈높이선 버튼도 꺼짐 표시
  const ib = $('#pvImgBtn');
  if (ib) { ib.classList.toggle('on', !!pvImage); ib.textContent = pvImage ? '이미지 제거' : '이미지 넣기'; }
  // 사람 선택(실사) + 커스텀 사진 버튼 상태 동기화.
  const psx = $('#pvPersonSel'); if (psx) psx.value = pvPerson;
  const pb = $('#pvPersonImgBtn');
  if (pb) {
    const has = !!pvPersonImg[pvPerson];
    pb.classList.toggle('on', has);
    pb.textContent = has ? '사진 되돌리기' : '사진 바꾸기';
    pb.classList.toggle('pvTogDim', !pvShow.person);   // 사람 꺼져 있으면 흐리게(참고용)
  }
}
$('#pvToggles')?.addEventListener('click', e => {
  const b = e.target.closest('button[data-tog]'); if (!b) return;
  const key = b.dataset.tog;
  if (key === 'eye' && !pvShow.person) return;   // 사람 꺼진 상태에선 눈높이선 버튼 동작 안 함
  if (key === 'cellgrid' && svSeamsRequired()) return;   // 비디오월 · 단독형 여러 대는 화면 사이 격자 끄기 불가
  pvShow[key] = !pvShow[key];
  syncPvToggles();
  renderPreview();
});
// LED 화면 이미지 넣기/제거: 이미지가 있으면 클릭 시 제거, 없으면 방식 선택 팝업 → 파일 선택.
$('#pvImgBtn')?.addEventListener('click', () => {
  if (pvImage) { pvImage = null; syncPvToggles(); renderPreview(); }
  else openImgModePopup();
});
// 정면 뷰 PNG 저장 · 인쇄용 캡처(오너 요청 2026-10-16).
//   정면 뷰는 캔버스가 아니라 HTML 요소(CSS 3D)로 그리므로 바로 이미지로 뽑을 수 없다.
//   그래서 지금 화면(.rs3Frame)을 복제해 SVG foreignObject 에 담고, 그 SVG 를 캔버스에 그려 PNG 로 만든다.
//   외부 라이브러리 없이 브라우저 기본 기능만 쓴다(빌드리스 규칙). SVG 이미지는 바깥 파일을 읽지 못하므로
//   스타일시트·서체·사진을 모두 data URL 로 바꿔 함께 넣는다.
let pvCaptureCss = '';   // 캡처에 넣을 스타일시트 글자(서체 포함) — 한 번만 만들어 둔다
const blobToDataUrl = b => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
const fetchDataUrl = async url => blobToDataUrl(await (await fetch(url)).blob());
async function captureCss() {
  let css = '';
  for (const sh of document.styleSheets) {
    let rules; try { rules = sh.cssRules; } catch { continue; }   // 다른 출처 시트는 읽을 수 없다
    for (const rule of rules) {
      let t = rule.cssText;
      if (rule.type === CSSRule.FONT_FACE_RULE) {   // 서체 파일 주소 → data URL
        const m = t.match(/url\("?([^")]+)"?\)/);
        if (!m) continue;
        try { t = t.replace(m[0], `url("${await fetchDataUrl(new URL(m[1], sh.href || location.href).href)}")`); }
        catch { continue; }
      }
      css += t + '\n';
    }
  }
  return css.replaceAll(']]>', '');   // CDATA 안에 넣으므로 끝 표시와 겹치지 않게
}
async function frontViewPNG(scale = 3) {
  const frame = $('#stage .rs3Frame');
  if (!frame) return null;
  const w = Math.ceil(frame.offsetWidth), h = Math.ceil(frame.offsetHeight);
  const clone = frame.cloneNode(true);
  clone.querySelectorAll('.rs3HeightHandle').forEach(el => el.remove());   // ↕ 손잡이는 캡처에서 뺀다
  for (const im of clone.querySelectorAll('img')) {
    const src = im.getAttribute('src') || '';
    if (src && !src.startsWith('data:')) {
      try { im.setAttribute('src', await fetchDataUrl(new URL(src, location.href).href)); } catch { im.remove(); }
    }
  }
  const css = pvCaptureCss ||= await captureCss();
  const stage = $('#stage');
  // SVG 안에는 body 가 없으므로, body 에서 물려받던 글자 설정(서체·크기·색)을 감싸는 요소에 직접 준다.
  //   (예: 눈높이 라벨은 서체를 따로 정하지 않아 그대로 두면 기본 명조체로 바뀐다.)
  //   줄 간격은 px 값이 아니라 글자 크기의 배수(예: 1.45)로 넘긴다 — 작은 라벨이 자기 글자 크기에 맞춰
  //   줄 간격을 줄이도록 화면과 같게 하려는 것이다(px 로 넘기면 라벨 상자가 위아래로 커진다).
  const cs = getComputedStyle(stage);
  const lhRatio = (parseFloat(cs.lineHeight) / parseFloat(cs.fontSize)) || 1.45;
  const inherit = ['font-family', 'font-size', 'color', 'letter-spacing', 'font-variant-numeric']
    .map(k => `${k}:${cs.getPropertyValue(k)}`).concat(`line-height:${lhRatio.toFixed(3)}`)
    .join(';').replaceAll('"', "'");
  const body = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">`
    + `<div xmlns="http://www.w3.org/1999/xhtml" id="stage" class="${esc(stage.className)}" style="width:${w}px;height:${h}px;margin:0;padding:0;border:0;${esc(inherit)}">`
    + `<style><![CDATA[${css}]]></style>${body}</div></foreignObject></svg>`;
  // blob: 주소로 불러오면 Chrome 이 foreignObject 를 '외부 내용'으로 보고 캔버스 내보내기를 막는다.
  //   data: 주소로 직접 담아야 toBlob 이 허용된다(2026-10-16 Chromium 에서 확인).
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  g.fillStyle = cs.backgroundColor || '#fff';
  g.fillRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);
  return new Promise((res, rej) => { try { c.toBlob(res, 'image/png'); } catch (e) { rej(e); } });
}
$('#pvPngBtn')?.addEventListener('click', async e => {
  const btn = e.currentTarget;
  if (btn.disabled) return;
  const t = resolvePreviewTarget();
  if (t.error || !$('#stage .rs3Frame')) { alert('저장할 정면 뷰가 없습니다. 모델을 먼저 선택하세요.'); return; }
  btn.disabled = true; const label = btn.textContent; btn.textContent = '저장 중…';
  try {
    const blob = await frontViewPNG(3);   // 제안서·인쇄용 3배 해상도(3D 뷰와 같음)
    if (!blob) throw new Error('empty');
    const name = String(t.name || 'LED').trim().replace(/[^\w가-힣.-]+/g, '_');
    const arr = t.r ? `_${t.r.cols}x${t.r.rows}` : '';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `정면뷰_${name}${arr}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) {
    console.error('[정면 뷰 PNG 저장 실패]', err);
    alert('이 브라우저에서는 정면 뷰를 이미지로 저장하지 못했습니다. Chrome 또는 Edge에서 다시 시도해 주세요.');
  } finally { btn.disabled = false; btn.textContent = label; }
});

// 인쇄(PDF)할 때 정면 뷰를 화면에 보이는 모습 그대로 내보낸다(오너 요청 2026-10-16).
//   브라우저는 인쇄할 때 배경색을 빼고 CSS 3D 를 화면과 다르게 펼쳐서, LED 가 흰색으로 나오고
//   바닥·치수 위치가 어긋났다. 그래서 위 캡처로 만든 이미지를 인쇄에서만 정면 뷰 대신 보여 준다.
//   인쇄 직전(beforeprint)에는 비동기 작업을 기다릴 수 없으므로, 화면이 멈추면 미리 만들어 둔다.
function printShotImg() {
  let img = $('#pvPrintImg');
  if (!img) {
    img = document.createElement('img');
    img.id = 'pvPrintImg'; img.alt = '정면 뷰';
    $('#stage')?.insertAdjacentElement('afterend', img);
  }
  return img;
}
function invalidatePrintShot() {
  if (document.body.classList.contains('printing')) return;   // 인쇄 중 다시 그리는 것은 무시(준비한 이미지 유지)
  pvPrint.gen++;
  clearTimeout(pvPrint.timer);
  document.body.classList.remove('pvPrintReady');
  if (pvView !== '2d') return;   // 3D 뷰 인쇄는 기존 방식(캔버스)을 그대로 쓴다
  pvPrint.timer = setTimeout(makePrintShot, 1500);   // 조작이 멈춘 뒤에만 만든다(드래그 중 버벅임 방지)
}
async function makePrintShot() {
  const gen = pvPrint.gen;
  try {
    const blob = await frontViewPNG(2);
    if (!blob || gen !== pvPrint.gen) return false;   // 그사이 화면이 바뀌었으면 버린다
    const img = printShotImg();
    if (pvPrint.url) URL.revokeObjectURL(pvPrint.url);
    pvPrint.url = URL.createObjectURL(blob);
    img.src = pvPrint.url;
    await img.decode();
    if (gen !== pvPrint.gen) return false;
    document.body.classList.add('pvPrintReady');
    return true;
  } catch (err) {
    console.warn('[인쇄용 정면 뷰 캡처 실패 — 인쇄는 기존 화면으로 진행]', err);
    return false;
  }
}
// Ctrl+P / ⌘+P: 이미지가 아직 준비되지 않았으면 먼저 만든 뒤 인쇄 창을 연다.
document.addEventListener('keydown', async e => {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || (e.key || '').toLowerCase() !== 'p') return;
  if (pvView !== '2d' || document.body.classList.contains('pvPrintReady') || !$('#stage .rs3Frame')) return;
  e.preventDefault();
  clearTimeout(pvPrint.timer);
  await makePrintShot();
  window.print();
});
// 세로 돌리기: 사이니지 패널을 90° 회전(세로 설치). 단독형·비디오월 공통. 다시 누르면 가로로.
$('#pvRotateBtn')?.addEventListener('click', () => { svPortrait = !svPortrait; renderAll(); });
// 사람 선택(실사 3종: 남 정장·남 무대·여). 선택 시 사진·키 라벨(남173/여165)이 바뀐다.
$('#pvContentSel')?.addEventListener('change', e => {   // 화면 콘텐츠(DEC-311)
  pvContent = ['report', 'keynote', 'dashboard', 'wide'].includes(e.target.value) ? e.target.value : 'none';
  renderPreview();
});
$('#pvPersonSel')?.addEventListener('change', e => {
  pvPerson = PEOPLE[e.target.value] ? e.target.value : PERSON_DEFAULT;
  syncPvToggles(); renderPreview();
});
// 커스텀 사진 바꾸기/되돌리기(선택 인물별). 있으면 내장 사진으로 되돌리고, 없으면 파일 선택 → 선택 인물 키에 맞춰 표시.
$('#pvPersonImgBtn')?.addEventListener('click', () => {
  if (pvPersonImg[pvPerson]) { pvPersonImg[pvPerson] = null; syncPvToggles(); renderPreview(); }
  else $('#pvPersonFile')?.click();
});
$('#pvPersonFile')?.addEventListener('change', e => {
  const f = e.target.files?.[0]; e.target.value = '';
  if (!f) return;
  const rd = new FileReader();
  rd.onload = () => { pvPersonImg[pvPerson] = rd.result; if (!pvShow.person) pvShow.person = true; syncPvToggles(); renderPreview(); };
  rd.readAsDataURL(f);
});
// 이미지 넣기 방식(가로 고정 / 세로 고정) 선택 팝업. index.html 마크업을 건드리지 않게 동적 생성.
function openImgModePopup() {
  let el = document.querySelector('#imgModePop');
  if (!el) {
    el = document.createElement('div');
    el.id = 'imgModePop';
    el.hidden = true;
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      if (e.target === el || e.target.closest('[data-imgclose]')) { el.hidden = true; return; }
      const b = e.target.closest('[data-imgmode]');
      if (b) { pvImgMode = b.dataset.imgmode; el.hidden = true; $('#pvImgFile')?.click(); }
    });
  }
  el.innerHTML = `<div class="imgModeCard" role="dialog" aria-modal="true" aria-label="이미지 넣기 방식 선택">
    <div class="imgModeHead"><div class="imgModeTitle">이미지 넣기 방식</div>
      <button type="button" class="ppClose" data-imgclose aria-label="닫기">✕</button></div>
    <div class="imgModeBody">
      <button type="button" class="imgModeOpt" data-imgmode="width">
        <div class="imgModeIco"><span class="imgModeBox wide"></span></div>
        <div class="imgModeTxt"><b>가로 고정 올리기</b><span>가로를 꽉 채우고 위·아래로 이동</span></div>
      </button>
      <button type="button" class="imgModeOpt" data-imgmode="height">
        <div class="imgModeIco"><span class="imgModeBox tall"></span></div>
        <div class="imgModeTxt"><b>세로 고정 올리기</b><span>세로를 꽉 채우고 좌·우로 이동</span></div>
      </button>
    </div>
  </div>`;
  el.hidden = false;
}
$('#pvImgFile')?.addEventListener('change', e => {
  const f = e.target.files?.[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    const im = new Image();
    im.onload = () => {
      pvImgAspect = (im.naturalWidth > 0 && im.naturalHeight > 0) ? im.naturalWidth / im.naturalHeight : null;
      pvImage = rd.result; pvImgPanY = 0.5; pvImgPanX = 0.5; pvShow.cellgrid = false;   // 이미지 넣으면 격자 기본 OFF
      syncPvToggles(); renderPreview();
    };
    im.onerror = () => { pvImgAspect = null; pvImage = rd.result; pvImgPanY = 0.5; pvImgPanX = 0.5; pvShow.cellgrid = false; syncPvToggles(); renderPreview(); };
    im.src = rd.result;
  };
  rd.readAsDataURL(f);
  e.target.value = '';   // 같은 파일 다시 선택 가능하게 초기화
});
// 이미지 위치(팬) 드래그 — #stage에 위임(재렌더돼도 유지). LED 로컬↔화면 px는 rect로 환산.
//   가로 고정=세로(상하) 드래그, 세로 고정=가로(좌우) 드래그. 넘침(range>0)=크롭, 모자람(<0)=검정 슬라이드.
(function pvImagePan() {
  const stage = $('#stage'); if (!stage) return;
  let d = null;
  stage.addEventListener('pointerdown', e => {
    const img = e.target.closest?.('.rs3LedImg'); if (!img || !pvImage || !pvLedGeom) return;
    const g = pvLedGeom; if (Math.abs(g.range) < 1) return;   // 넘침/모자람 없으면 이동 불필요
    const led = img.closest('.rs3Led'); const rect = led.getBoundingClientRect();
    const overflow = g.range > 0;
    const horiz = g.mode === 'height';
    // 세로 고정=가로 위치(left) 조정, 가로 고정=세로 위치(top) 조정.
    const minmaxLo = overflow ? -g.range : 0;
    const minmaxHi = overflow ? 0 : (horiz ? (g.lw - g.iw) : (g.lh - g.ih));
    const start = overflow
      ? (-g.range * (horiz ? pvImgPanX : pvImgPanY))
      : ((horiz ? (g.lw - g.iw) : (g.lh - g.ih)) * (horiz ? pvImgPanX : pvImgPanY));
    const scale = horiz ? (g.lw / rect.width) : (g.lh / rect.height);
    d = { horiz, x: e.clientX, y: e.clientY, base: start, scale, min: minmaxLo, max: minmaxHi, img, cur: start };
    try { img.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
  });
  stage.addEventListener('pointermove', e => {
    if (!d) return;
    const delta = (d.horiz ? (e.clientX - d.x) : (e.clientY - d.y)) * d.scale;
    let v = Math.max(d.min, Math.min(d.max, d.base + delta));
    d.cur = v; d.img.style[d.horiz ? 'left' : 'top'] = v.toFixed(1) + 'px';
  });
  const end = () => {
    if (!d || !pvLedGeom) { d = null; return; }
    const g = pvLedGeom, horiz = d.horiz;
    const span = (g.range > 0) ? g.range : (horiz ? (g.lw - g.iw) : (g.lh - g.ih));
    const frac = span ? Math.max(0, Math.min(1, (g.range > 0 ? -d.cur / g.range : d.cur / span))) : 0.5;
    if (horiz) pvImgPanX = frac; else pvImgPanY = frac;
    d = null;
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
})();
syncPvToggles();

// ── 03 미리보기 '크게 보기'(전체화면 팝업) ─────────────────────────────
//   머리줄(토글·신호)+미리보기(#stage)를 팝업으로 옮겨 담아 그대로 크게 보여주고,
//   닫으면 원래 카드로 되돌린다. renderPreview는 #stage 실폭에 맞춰 자동 확대되므로 팝업에선 크게 그려짐.
(function setupPreviewZoom() {
  const toggles = $('#pvToggles');
  const card = document.querySelector('.previewCard');
  if (!toggles || !card) return;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'pvTog pvZoomBtn'; btn.dataset.act = 'zoom';
  btn.title = '미리보기 크게 보기(전체화면)'; btn.innerHTML = '⛶ Fullscreen';
  toggles.appendChild(btn);

  let overlay = null;
  const head = () => document.querySelector('.pvHeadRow');
  // 지금 보고 있는 미리보기(정면 뷰 또는 3D 작업영역)를 팝업으로 옮긴다.
  const stageEl = () => document.querySelector(pvView === '3d' ? '#stage3d' : '#stage');
  let moved = null;   // 팝업으로 옮겨 둔 요소 — 닫을 때 그대로 되돌린다
  function ensureOverlay() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.id = 'pvZoom'; overlay.hidden = true;
    overlay.innerHTML = '<div class="pvZoomInner" role="dialog" aria-modal="true" aria-label="배열 미리보기 크게 보기">'
      + '<div class="pvZoomHead"><span class="pvZoomTitle">배열 미리보기</span>'
      + '<button class="pvZoomClose" type="button" aria-label="닫기">✕</button></div>'
      + '<div class="pvZoomBody"></div></div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', e => { if (e.target === overlay || e.target.closest('.pvZoomClose')) closeZoom(); });
  }
  function onKey(e) { if (e.key === 'Escape') closeZoom(); }
  function openZoom() {
    if (overlay && !overlay.hidden) return;
    ensureOverlay();
    const body = overlay.querySelector('.pvZoomBody');
    moved = stageEl();
    body.appendChild(head()); body.appendChild(moved);        // 머리줄+미리보기를 팝업으로 이동
    overlay.hidden = false; document.body.classList.add('pvZoomOpen');
    document.addEventListener('keydown', onKey);
    renderPreview();
    viewer3d?.resize();   // 3D면 캔버스가 커졌으니 다시 맞춘다
  }
  function closeZoom() {
    if (!overlay || overlay.hidden) return;
    card.appendChild(head());
    if (moved) card.appendChild(moved);                       // 옮겨 둔 그대로 되돌림
    moved = null;
    overlay.hidden = true; document.body.classList.remove('pvZoomOpen');
    document.removeEventListener('keydown', onKey);
    renderPreview();
    viewer3d?.resize();
  }
  btn.addEventListener('click', openZoom);
})();

$('#lineFilter').addEventListener('change', e => {
  const cb = e.target.closest('input[data-line]'); if (!cb) return;
  if (cb.checked) visibleLines.add(cb.dataset.line); else visibleLines.delete(cb.dataset.line);
  renderAll();
});
$('#fitMode').addEventListener('click', e => {
  const b = e.target.closest('button[data-mode]'); if (!b) return;
  mode = b.dataset.mode;
  $('#fitMode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  // '배열 직접 지정'이면 열·행 표시·LED 크기(②) 숨김, '자동 채움'이면 반대.
  $('#manualBox').hidden = mode !== 'manual';
  $('#ledBox').hidden = mode === 'manual';
  $('#ledSizeLabel').hidden = mode === 'manual';
  renderAll();
});
$('#modelList').addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if (b) {
    const { id, act } = b.dataset;
    if (act === 'up') return moveModel(id, -1);
    if (act === 'down') return moveModel(id, 1);
    if (act === 'edit') return openEdit(id);
    if (act === 'info') return openProductInfo(id);   // 선택(계산)은 바꾸지 않고 정보만 연다
    if (act === 'del') {
      if (models.length <= 1) return alert('최소 1개 모델은 남겨야 합니다.');
      models = models.filter(m => m.id !== id);
      if (selectedId === id) selectedId = models[0].id;
      return renderAll();
    }
    return;
  }
  // click anywhere else on the row -> select and calculate this model
  const row = e.target.closest('.modelRow[data-id]');
  if (row) { selectedId = row.dataset.id; svCode = null; renderAll(); syncSignageCard(); }   // LED 모델 선택 시 03을 LED로 되돌림
});
$('#cmpBody').addEventListener('click', e => {
  const svtr = e.target.closest('tr[data-svpick]');
  if (svtr) { svCode = svtr.dataset.svpick; svPortrait = false; renderAll(); document.querySelector('.previewCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const tr = e.target.closest('tr[data-id]'); if (!tr) return;
  selectedId = tr.dataset.id; renderAll();
});
$('#btnAddModel').addEventListener('click', () => openEdit(null));
// '관리' — 타일 ↔ 줄 목록(▲▼ · 편집 · 삭제). 목록만 다시 그린다(계산은 그대로).
function syncManageButton() {
  const b = $('#btnManageModels'); if (!b) return;
  b.classList.toggle('on', modelManage);
  b.setAttribute('aria-pressed', String(modelManage));
  b.textContent = modelManage ? '관리 끝내기' : '관리';
}
$('#btnManageModels')?.addEventListener('click', () => { modelManage = !modelManage; syncManageButton(); renderModelList(); });
$('#btnResetModels').addEventListener('click', () => {
  if (confirm('모든 모델을 기본값으로 되돌립니다. 계속할까요?')) { models = defaultModels(); selectedId = pickDefaultId(models); visibleLines = new Set(SALES_LINES); renderAll(); }
});

const dlg = $('#dlg');
function openEdit(id) {
  editingId = id;
  const m = id ? models.find(x => x.id === id)
    : { name: '신규 모델', series: '', pitch: 2.5, cabW: 960, cabH: 540, depth: 79.5, resW: '', resH: '', weight: '', maxPower: '', brightnessPeak: 1000, maxInputW: '', maxInputH: '' };
  $('#dlgTitle').textContent = id ? '모델 편집' : '모델 추가';
  const set = (f, v) => $('#' + f).value = (v == null ? '' : v);
  set('e_name', m.name); set('e_series', m.series); set('e_pitch', m.pitch);
  set('e_cabW', m.cabW); set('e_cabH', m.cabH); set('e_depth', m.depth);
  set('e_resW', m.resW); set('e_resH', m.resH); set('e_weight', m.weight);
  set('e_maxP', m.maxPower); set('e_nit', m.brightnessPeak);
  set('e_inW', m.maxInputW); set('e_inH', m.maxInputH);
  dlg.showModal();
}
$('#dlgClose').addEventListener('click', () => dlg.close());
$('#dlgCancel').addEventListener('click', () => dlg.close());
$('#dlgSave').addEventListener('click', () => {
  const pitch = num($('#e_pitch').value), cabW = num($('#e_cabW').value), cabH = num($('#e_cabH').value);
  if (cabW <= 0 || cabH <= 0) return alert('캐비닛 크기는 0보다 커야 합니다.');
  const orEmpty = v => v === '' ? null : num(v);
  let resW = orEmpty($('#e_resW').value), resH = orEmpty($('#e_resH').value);
  if (resW == null && pitch > 0) resW = Math.round(cabW / pitch);
  if (resH == null && pitch > 0) resH = Math.round(cabH / pitch);
  const data = {
    name: $('#e_name').value || '이름없음', series: $('#e_series').value,
    pitch, cabW, cabH, depth: orEmpty($('#e_depth').value),
    resW, resH, weight: orEmpty($('#e_weight').value), maxPower: orEmpty($('#e_maxP').value),
    maxInputW: orEmpty($('#e_inW').value), maxInputH: orEmpty($('#e_inH').value),
    brightnessPeak: orEmpty($('#e_nit').value), dataStatus: 'needs-verification',
  };
  if (editingId) Object.assign(models.find(x => x.id === editingId), data);
  else { const nm = { id: uid(), ...data, _show: true }; models.push(nm); selectedId = nm.id; visibleLines.add(nm.series); }
  dlg.close(); renderAll();
});

/* 라이브러리에서 불러오기 — 판매범위 밖이라 숨겨진 기존 모델을 골라 바로 추가·선택한다. */
const loadDlg = $('#loadDlg');
function renderLoadList() {
  const el = $('#loadList');
  const hidden = models.filter(m => !shown(m)).sort((a, b) => (lineRank(a.series) - lineRank(b.series)) || (a.pitch - b.pitch));
  if (!hidden.length) { el.innerHTML = '<div class="previewEmpty">불러올 숨김 모델이 없습니다. (기본 모델이 모두 표시 중)</div>'; return; }
  el.innerHTML = hidden.map(m => `
    <div class="loadRow" data-load="${m.id}" title="눌러서 추가">
      <div class="minfo">
        <div class="mname">${esc(m.name)} ${statusBadge(m)}${newBadge(m)}</div>
        <div class="mmeta">${esc(lineLabel(m.series))} · ${fmt(m.cabW, 1)}×${fmt(m.cabH, 1)}mm · P${fmtPitch(m.pitch)}</div>
      </div>
      <button class="tiny primary" data-load="${m.id}">추가</button>
    </div>`).join('');
}
function loadModel(id) {
  const m = models.find(x => x.id === id); if (!m) return;
  m._show = true;                 // 숨김 해제 → 목록/비교표에 노출
  visibleLines.add(m.series);     // 해당 라인 필터도 켠다
  selectedId = id;                // 바로 선택·적용
  loadDlg.close(); renderAll();
}
$('#btnLoadModel').addEventListener('click', () => { renderLoadList(); loadDlg.showModal(); });
$('#loadClose').addEventListener('click', () => loadDlg.close());
$('#loadCancel').addEventListener('click', () => loadDlg.close());
$('#loadList').addEventListener('click', e => {
  const el = e.target.closest('[data-load]'); if (!el) return;
  loadModel(el.dataset.load);
});

/* ─── 구성(설정) 저장/불러오기 — 이 브라우저에 이름 붙여 저장(localStorage) ───
   화면의 모든 입력·선택(공간·배열·옵션·선택 모델 등)을 한 건으로 저장했다가 그대로 복원한다.
   가격표(prices.local.js)와 가격은 여기에 포함하지 않는다(별도 저장). 규격은 config.js. */
const CONFIG_KEY = 'svtled_configs_v1';
// 새로고침/재접속 시 직전 상태 자동 복원 — 값이 바뀔 때마다 이 브라우저에 조용히 저장(이름 저장과 별개).
const LAST_KEY = 'svtled_last_v1';
// 지금 03 미리보기에 놓인 화면의 요약(DEC-211) — 실제 설치 크기 · 배열 · 피치 · 하단 높이.
//   구성 복원에는 쓰지 않는다(복원은 LAST_KEY). 이 브라우저의 다른 화면이 '지금 구성한 화면'을 읽어 갈 수 있게 적어 둘 뿐이다.
//   크기는 화면에 보이는 값과 같은 계산(computeConfig · computeSvFit)에서 온다 — 여기서 새로 계산하지 않는다.
const LAST_SCREEN_KEY = 'svtled_last_screen_v1';
// 3D 공간 배치의 시청 자리 범위(DEC-256) — 기술 자료 그림의 '맨 앞줄 · 맨 뒷줄'로 읽어 간다.
//   배치는 LED 크기 판단과 같은 계산(ledLayoutInfo)을 쓰고, 3D 에서 지운 의자는 뺀다. 의자 중심의 깊이(LED 벽 기준)다.
function ledSeatRange() {
  try {
    const { lay, D, sW } = ledLayoutInfo();
    if (!lay) return null;
    const items = removeSeats(lay.items, reconcileSeatEdit(seatEdit, lay.items).removed);
    const v = viewerRangeMm({ items });
    return v ? { near: Math.round(v.near), far: Math.round(v.far), count: v.count, roomType: roomTypeId, roomW: sW, roomD: D } : null;
  } catch { return null; }
}
function lastScreenSummary() {
  const base = { baseHeight: num($('#baseHeight')?.value), spaceW: spaceWmm(), spaceH: spaceHmm(), seats: ledSeatRange() };
  if (svCode) {
    const f = computeSvFit();
    if (!f || f.pw == null || f.ph == null) return null;
    const w = f.totalW ?? (f.N * f.pw + (f.N - 1) * (f.gap || 0)), h = f.totalH ?? (f.M * f.ph);
    return { kind: 'signage', name: f.m.model, cols: f.N, rows: f.M, w, h, pitch: null, ...base };
  }
  const m = models.find(x => x.id === selectedId);
  if (!m) return null;
  const r = computeConfig(m, spaceWmm(), spaceHmm(), opts());
  if (!r || !(r.actualW > 0) || !(r.actualH > 0)) return null;
  return { kind: 'led', name: m.name || m.id, cols: r.cols, rows: r.rows, w: r.actualW, h: r.actualH, pitch: m.pitch ?? null, ...base };
}
function saveLastScreen() {
  try {
    const s = lastScreenSummary();
    if (s) localStorage.setItem(LAST_SCREEN_KEY, JSON.stringify(s)); else localStorage.removeItem(LAST_SCREEN_KEY);
  } catch { /* 비공개 창 */ }
}
function saveLastSession() { try { localStorage.setItem(LAST_KEY, JSON.stringify(gatherConfig())); } catch { } }
function restoreLastSession() { try { const s = localStorage.getItem(LAST_KEY); if (s) { applyConfig(JSON.parse(s)); return true; } } catch { } return false; }
function readConfigs() { try { return normalizeRecords(JSON.parse(localStorage.getItem(CONFIG_KEY) || '[]')); } catch { return []; } }
function writeConfigs(list) { try { localStorage.setItem(CONFIG_KEY, JSON.stringify(list)); } catch (e) { alert('구성을 저장하지 못했습니다(브라우저 저장공간 문제).\n' + e.message); } }

// 현재 화면의 모든 입력·선택을 하나의 구성 객체로 모은다.
function gatherConfig() {
  const m = models.find(x => x.id === selectedId) || null;
  return {
    spaceW: spaceWmm(), spaceH: spaceHmm(), spaceD: spaceDmm(),
    roomType: roomTypeId, roomOpts: { ...roomOpts }, roomDesign: designId,
    // 3D 패널을 아직 열지 않았으면 입력칸이 없다 — 불러온 값(wallThk3d)을 그대로 다시 저장한다.
    wallThk: num($('#wallThk')?.value ?? wallThk3d.wallThk) || CONFIG_DEFAULTS.wallThk,
    wallThkFront: num($('#wallThkFront')?.value ?? wallThk3d.wallThkFront) || CONFIG_DEFAULTS.wallThkFront,
    ledOffsetX,
    eye3d: view3dOpts.eye,
    seatEdit: { sig: seatEdit.sig, removed: [...seatEdit.removed] },
    columns: columns3d.map(c => ({ ...c })),
    customViews: customViews.map(v => ({ ...v })),
    // 3D 축척 인물 표시 여부(PHASE 6-a). 다른 3D 표시 토글은 화면 보조선이라 저장하지 않지만,
    //   사람은 **제안서에 나가는 그림 자체**를 바꾸므로 저장해 두어야 같은 구성이 같게 복원된다.
    person3d: pv3dShow.person,
    baseHeight: num($('#baseHeight').value), ledW: num($('#ledW').value), ledH: num($('#ledH').value),
    // ② LED 크기의 상태도 함께 저장한다 — 이게 없으면 되살릴 때 손댄 값인지 알 수 없다(PHASE 11-a).
    ledSizeMode: ledSizeAuto ? 'auto' : 'manual',
    mode, manCols: num($('#manCols').value), manRows: num($('#manRows').value),
    redundancy: $('#redundancy').checked, cs4b: userCS4B, gbicFB: $('#gbicFB').checked,
    highWork: $('#highWork')?.checked ?? false,
    spareRate: $('#spareRate').value, spareEdited,
    sboxSpare: num($('#sboxSpare').value),
    signalMode, selectedId,
    selectedModel: m ? structuredClone(m) : null,
    etcCost: num($('#etcCost')?.value), etcSell: num($('#etcSell')?.value),
    etcQty: { ...etcQty },
    visibleLines: [...visibleLines],
    indirectDisabled: indirectDisabled ? [...indirectDisabled] : null,
  };
}

// 저장된 구성 하나를 화면에 복원한다.
function applyConfig(raw) {
  const c = normalizeConfig(raw);
  // 직접 추가한 커스텀 모델 복원: 현재 목록에 없고 스냅샷이 있으면 목록에 되살린다.
  if (c.selectedId && !models.some(m => m.id === c.selectedId) && c.selectedModel) {
    models.push({ ...c.selectedModel, _show: true });
  }
  $('#spaceW').value = c.spaceW / 1000; $('#spaceH').value = c.spaceH / 1000;   // 저장은 mm, 화면 입력은 m
  if ($('#spaceD')) $('#spaceD').value = c.spaceD > 0 ? c.spaceD / 1000 : '';    // 0 = 비움(자동)
  roomTypeId = roomType(c.roomType).id;
  roomOpts = normalizeOptions(roomTypeId, c.roomOpts);
  // 저장값이 없거나(예전 세션)·모르는 값이거나·용도가 안 맞으면 **그 용도의 기본 디자인**으로.
  designId = normalizeDesign(c.roomDesign, roomTypeId);
  syncWallsToDesign(null, true);   // 벽 토글은 저장하지 않는다 — 불러온 디자인의 기본값으로
  wallThk3d.wallThk = c.wallThk; wallThk3d.wallThkFront = c.wallThkFront;
  if ($('#wallThk')) $('#wallThk').value = c.wallThk;
  if ($('#wallThkFront')) $('#wallThkFront').value = c.wallThkFront;
  ledOffsetX = c.ledOffsetX;
  view3dOpts.eye = clampEyeMm(c.eye3d);
  syncEyeField();
  viewer3d?.setViewOptions({ eye: view3dOpts.eye }, { animate: false });
  seatEdit = c.seatEdit ? { sig: c.seatEdit.sig, removed: [...c.seatEdit.removed] } : { sig: null, removed: [] };
  seatSel = new Set();
  if ($('#ledOffsetX')) $('#ledOffsetX').value = String(Math.round(ledOffsetX));
  columns3d = (c.columns || []).map(x => ({ ...x }));
  renderColumnEditor();
  customViews = Array.isArray(c.customViews) ? c.customViews.map(v => ({ ...v })) : [];
  // 항목이 없는 옛 저장값은 normalizeConfig 이 true 로 채워 준다 — 예전 화면 그대로 복원된다.
  pv3dShow.person = c.person3d;
  $('[data-t3d="person"]')?.classList.toggle('on', pv3dShow.person);
  syncPerson3dSel();
  renderPresetBar();
  renderRoomOptions();
  $('#baseHeight').value = c.baseHeight; $('#ledW').value = c.ledW; $('#ledH').value = c.ledH;
  // 저장된 상태를 되살린다(PHASE 11-a). 상태가 적혀 있지 않은 옛 저장값은 **저장된 크기가 그 방의
  //   자동값과 정확히 같을 때만** 'auto' 로 본다 — 그래야 되살리는 순간 칸의 값이 한 자리도 바뀌지 않는다.
  //   그 밖에는 사람이 쓰던 값으로 보고('manual') 자동 제안으로 덮지 않는다.
  ledSizeAuto = restoreLedSizeMode(c, autoLedTarget()) === 'auto';
  $('#manCols').value = c.manCols; $('#manRows').value = c.manRows;
  $('#sboxSpare').value = c.sboxSpare;
  $('#spareRate').value = c.spareRate;
  if ($('#etcCost')) $('#etcCost').value = c.etcCost;
  if ($('#etcSell')) $('#etcSell').value = c.etcSell;
  etcQty = (c.etcQty && typeof c.etcQty === 'object') ? { ...c.etcQty } : {};
  if ($('#etcItems')) $('#etcItems').innerHTML = '';   // 다음 견적 그리기에서 복원한 수량으로 다시 그린다
  $('#redundancy').checked = c.redundancy;
  $('#gbicFB').checked = c.gbicFB;
  if ($('#highWork')) $('#highWork').checked = c.highWork;
  $('#useCS4B').checked = c.cs4b;
  userCS4B = c.cs4b;
  spareEdited = c.spareEdited;
  mode = (c.mode === 'fill') ? 'ledsize' : c.mode;   // 옛 '자동 채움(벽면)'은 '자동 채움(LED 크기, 비우면 벽면)'으로
  signalMode = c.signalMode;
  if (Array.isArray(c.visibleLines)) visibleLines = new Set(c.visibleLines);
  if (Array.isArray(c.indirectDisabled)) indirectDisabled = new Set(c.indirectDisabled);
  if (c.selectedId && models.some(m => m.id === c.selectedId)) selectedId = c.selectedId;
  spareModelId = selectedId; // 모델 전환 자동복귀가 복원된 예비율을 지우지 않도록 맞춰둔다.
  $('#fitMode').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  $('#manualBox').hidden = mode !== 'manual';
  $('#ledBox').hidden = mode === 'manual';
  $('#ledSizeLabel').hidden = mode === 'manual';
  $('#signalMode').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.sig === signalMode));
  setLedMax();   // 불러온 값 기준으로 LED 입력칸 max 갱신(값은 보존)
  renderAll();
}

// 목록 표시용 짧은 요약: 모델 · 공간 · 배열.
function configSummary(d) {
  const c = normalizeConfig(d);
  const model = c.selectedModel?.name || c.selectedId || '—';
  const arr = c.mode === 'manual' ? `${c.manCols}×${c.manRows}` : '자동';
  return `${esc(model)} · ${c.spaceW / 1000}×${c.spaceH / 1000}m · ${arr}`;
}

// 현재 화면에 불러와 있는 구성 이름(있으면 '덮어쓰기 저장'의 대상). 새로 만들면 null.
let currentConfigName = null;
// 현재 구성 이름을 지정하고 상단 배지에 표시(없으면 숨김).
function setCurrentConfig(name) {
  currentConfigName = name || null;
  const el = $('#currentCfgTag');
  if (el) { el.hidden = !currentConfigName; el.textContent = currentConfigName ? `📄 현재 구성: ${currentConfigName}` : ''; }
}

// 이름으로 저장(같은 이름 있으면 덮어씀). 저장 후 그 이름을 '현재 구성'으로 기억한다.
function persistConfig(name) {
  const list = readConfigs();
  const idx = list.findIndex(r => r.name === name);
  const rec = makeRecord(name, gatherConfig());
  if (idx >= 0) list[idx] = rec; else list.push(rec);
  writeConfigs(normalizeRecords(list));
  setCurrentConfig(name);
  renderConfigList();
}

// 기본 이름 제안: 모델명_열X행 (예: IF015R_4X4). 배열 수량은 현재 설정으로 산출.
function defaultConfigName() {
  const m = models.find(x => x.id === selectedId);
  if (!m) return '구성';
  const r = computeConfig(m, spaceWmm(), spaceHmm(), opts());
  return (r && r.cols > 0 && r.rows > 0) ? `${m.name}_${r.cols}X${r.rows}` : m.name;
}
function saveCurrentConfig() {
  let suggested = defaultConfigName();
  // 불러온 구성(로컬·공유함·링크)이 있으면: 덮어쓰기 저장 / 다른 이름으로 저장 선택.
  //   공유함에서 불러온 구성은 로컬 목록에 없어도 이 선택을 제공한다(덮어쓰기 = 내 목록에 같은 이름으로 저장).
  if (currentConfigName) {
    const overwrite = confirm(`수정한 내용을 저장합니다.\n\n[확인] '${currentConfigName}'에 그대로 덮어쓰기\n[취소] 다른 이름으로 저장`);
    if (overwrite) { persistConfig(currentConfigName); alert(`'${currentConfigName}' 구성에 저장했습니다.`); return; }
    suggested = `${currentConfigName} (수정본)`;   // 취소 → 새 이름 저장(기본 제안)
  }
  const name = (prompt('구성 이름을 입력하세요.', suggested) || '').trim();
  if (!name) return;
  if (name !== currentConfigName && readConfigs().some(r => r.name === name)
      && !confirm(`이미 '${name}' 이름의 구성이 있습니다. 덮어쓸까요?`)) return;
  persistConfig(name);
  alert(`'${name}' 구성을 저장했습니다.`);
}

const cfgDlg = $('#cfgDlg');
function renderConfigList() {
  const el = $('#cfgList'); if (!el) return;
  const list = readConfigs();
  if (!list.length) { el.innerHTML = '<div class="previewEmpty">저장된 구성이 없습니다. 먼저 <b>‘구성 저장’</b>으로 현재 설정을 저장하세요.</div>'; return; }
  el.innerHTML = list.map(r => {
    const when = new Date(r.savedAt).toLocaleString('ko-KR');
    return `<div class="cfgRow" style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0">
      <div style="min-width:0">
        <div class="mname">${esc(r.name)}</div>
        <div class="hint">${configSummary(r.data)} · ${esc(when)}</div>
      </div>
      <div style="display:flex;gap:6px;flex:0 0 auto">
        <button class="tiny primary" data-cfg-load="${esc(r.name)}">불러오기</button>
        <button class="tiny ghost" data-cfg-share="${esc(r.name)}" title="공유 링크를 만들어 복사(상대는 링크를 열어 바로 불러옴)">공유</button>
        <button class="tiny ghost" data-cfg-del="${esc(r.name)}">삭제</button>
      </div>
    </div>`;
  }).join('');
}

// ─── 구성 링크로 공유 ───
//   '공유'를 누르면 그 구성을 담은 링크를 만들어 복사한다. 상대가 링크를 열면(이 사이트로 접속)
//   그 구성이 자동으로 불러와지고 내 목록에도 저장된다. 데이터는 URL의 # 뒤(해시)에 담아
//   서버로 전송되지 않는다. 가격 정보는 구성에 포함되지 않으므로 링크에도 없다.
// 유니코드(한글) 안전 base64url 인코딩/디코딩.
function b64urlEncode(str) {
  return bytesToB64url(new TextEncoder().encode(str));
}
function b64urlDecode(s) {
  return new TextDecoder().decode(b64urlToBytes(s));
}
function bytesToB64url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlToBytes(s) {
  return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
}
// 짧은 링크(#s=, DEC-195) — 줄인 레코드(config.js slimShareRecord)를 브라우저 내장 압축(deflate-raw)으로 담는다.
//   약 1,700자 → 약 400자. 압축 기능이 없는 옛 브라우저는 예전 형식(#share=)으로 만든다. 받는 쪽은 두 형식을 다 읽는다.
const canDeflate = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
async function deflateToB64url(str) {
  const stream = new Blob([str]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return bytesToB64url(new Uint8Array(await new Response(stream).arrayBuffer()));
}
async function inflateFromB64url(s) {
  const stream = new Blob([b64urlToBytes(s)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(stream).text();
}
// 구성 레코드들로 공유 링크(현재 사이트 주소 + #s=... 또는 #share=...)를 만든다.
//   직접 넣은 기타 자재 원가·견적(etcCost·etcSell)도 금액이라 링크에는 0 으로 비워 보낸다(DEC-193).
async function buildShareLink(records) {
  const safe = records.map(r => ({ ...r, data: { ...r.data, etcCost: 0, etcSell: 0 } }));
  const base = location.origin + location.pathname;
  if (safe.length === 1 && canDeflate()) {
    try { return base + '#s=' + await deflateToB64url(JSON.stringify(slimShareRecord(safe[0], MODELS))); }
    catch { /* 압축 실패 → 예전 형식 */ }
  }
  return base + '#share=' + b64urlEncode(JSON.stringify(exportBundle(safe)));
}
// 구성 하나를 공유: 링크 생성 → 클립보드 복사(막히면 직접 복사 안내).
async function shareConfig(name) {
  const rec = readConfigs().find(r => r.name === name);
  if (!rec) return;
  await copyShareLink(await buildShareLink([rec]));
}
// 상단 '링크 공유' — 저장하지 않고 지금 화면의 구성을 바로 링크로 만든다(오너 요청 2026-11-16).
//   이름은 불러온 구성이 있으면 그 이름, 없으면 '구성 저장'의 기본 제안(모델명_열X행)이다. 내 목록은 바꾸지 않는다.
async function shareCurrentLink() {
  const rec = makeRecord(currentConfigName || defaultConfigName(), gatherConfig());
  await copyShareLink(await buildShareLink([rec]));
}
async function copyShareLink(link) {
  try {
    await navigator.clipboard.writeText(link);
    alert('공유 링크가 복사되었습니다.\n카톡·메일에 붙여넣어 보내면, 상대가 링크를 열어 이 구성을 바로 불러올 수 있습니다.');
  } catch {
    prompt('아래 링크를 복사(Ctrl+C)해 전달하세요:', link);
  }
}
// ── 견적에 넣기(DEC-329) — 견적 앱이 이 창을 열었을 때만 버튼이 보인다. 규칙은 quote-link.js 에 있다. ──
const quoteLink = { origin: null, id: null, timer: 0, hide: 0 };
function quoteStatus(text, bad = false) {
  const el = $('#quoteStatus');
  if (!el) return;
  clearTimeout(quoteLink.hide);
  el.textContent = text; el.classList.toggle('bad', bad);
  // 받았다는 알림은 잠시 뒤 지운다. 문제를 알리는 글은 다시 누를 때까지 남긴다.
  if (text && !bad) quoteLink.hide = setTimeout(() => { el.textContent = ''; }, QUOTE_NOTICE_MS);
}
function endQuoteSend(text, bad) {
  clearTimeout(quoteLink.timer);
  $('#btnQuoteSend').disabled = false;
  quoteStatus(text, bad);
}
function sendToQuote() {
  if ($('#btnQuoteSend').disabled) return;   // 두 번 눌러도 한 번만 보낸다
  const model = models.find(x => x.id === selectedId) || null, o = opts(), c = gatherConfig();
  const result = model && computeConfig(model, spaceWmm(), spaceHmm(), o);
  const { design, error } = buildQuoteDesign({
    model, signage: !!svCode, result,
    config: { ...c, spareRate: o.spareRate, sboxSpare: o.sboxSpares },
  });
  if (error) { quoteStatus(error, true); return; }
  if (!window.opener || window.opener.closed || !quoteLink.origin) { quoteStatus(QUOTE_LOST, true); return; }
  const best = vpVisibleRanked(rankProcessors(PROCESSORS, vpCurrentReq(result))).find(x => x.label !== '부적합');   // 05 목록 맨 위(신호 흐름과 같은 규칙)
  // 07 견적의 물량과 05 의 장비를 함께 보낸다. 가격표에서는 품목의 이름 · 규격 · 단위만 읽고 단가는 읽지 않는다.
  const quantities = buildQuoteQuantities({
    model, result, highWork: c.highWork, etcItems: PRICES?.etcItems, etcQty, other: !!PRICES && (c.etcCost > 0 || c.etcSell > 0),
    processor: quoteProcessor({ proc: PROCESSORS.find(p => p.id === $('#vpBuildProc')?.value), picked: vpBuildPicked, build: vpBuildInput(), best: best?.proc }),
  });
  quoteLink.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  $('#btnQuoteSend').disabled = true;
  quoteStatus('견적으로 보내는 중…');
  quoteLink.timer = setTimeout(() => endQuoteSend(QUOTE_LOST, true), QUOTE_TIMEOUT_MS);
  window.opener.postMessage(designMessage(quoteLink.id, design, quantities), quoteLink.origin);
}
function setupQuoteLink() {
  if (!window.opener) return;   // 혼자 열었으면 아무것도 달라지지 않는다
  window.addEventListener('message', event => {
    const msg = readQuoteMessage(event, window.opener);
    if (!msg) return;
    if (msg.type === 'hello') {
      quoteLink.origin = msg.origin;
      $('#btnQuoteSend').hidden = false;
      // 강조 버튼은 늘 하나만 둔다(DEC-229). 이 창에서는 '견적에 넣기'가 마무리 단계다.
      $('#btnQuoteSend').classList.add('primary'); $('#btnConfigSave').classList.remove('primary');
      return;
    }
    if (event.origin !== quoteLink.origin || msg.id !== quoteLink.id) return;
    endQuoteSend(msg.ok ? '견적에서 구성을 받았습니다. 견적 창에서 확인하고 넣으세요.' : `견적에서 받지 못했습니다. ${msg.error}`, !msg.ok);
  });
  $('#btnQuoteSend')?.addEventListener('click', sendToQuote);
  window.opener.postMessage(readyMessage(), '*');   // 구성 없이 열렸다는 사실만 알린다
}
// 페이지 진입 시 공유 링크를 처리: 공유 구성을 내 목록에 합치고 바로 불러온다.
//   #s= (짧은 형식, 압축) 과 #share= (예전 형식) 를 모두 읽는다 — 이미 보낸 옛 링크도 계속 열린다.
async function handleSharedLink() {
  const hash = location.hash || '', fromQuote = openedFromQuote(hash, window.opener);
  const short = /[#&]s=([^&]+)/.exec(hash), old = /[#&]share=([^&]+)/.exec(hash);
  if (!short && !old) return;
  // 링크는 한 번만 처리하고 주소에서 지운다(새로고침 시 반복 방지).
  history.replaceState(null, '', location.origin + location.pathname + location.search);
  let records = [];
  try {
    records = short ? unslimShareRecord(JSON.parse(await inflateFromB64url(short[1])))
      : parseImport(JSON.parse(b64urlDecode(old[1])));
  } catch { records = []; }
  if (short && !records.length && !canDeflate()) { alert('이 브라우저는 짧은 공유 링크를 열 수 없습니다. 최신 크롬·엣지·사파리·삼성 인터넷으로 열어 주세요.'); return; }
  if (!records.length) { alert('공유 링크를 읽지 못했습니다. 링크가 중간에 잘렸을 수 있어요. 다시 받아 열어보세요.'); return; }
  // 견적 앱에서 연 구성은 화면에만 연다 — 견적에서 이어서 고치는 중이라 내 목록에 저장하지 않는다(DEC-329).
  if (fromQuote) { applyConfig(records[0].data); setCurrentConfig(null); return; }
  const { list, added } = mergeRecords(readConfigs(), records);
  writeConfigs(list);
  applyConfig(records[0].data);       // 받은 구성을 바로 화면에 적용
  setCurrentConfig(records[0].name);
  const extra = added > 1 ? ` (외 ${added - 1}개도 내 목록에 추가됨)` : '';
  alert(`공유된 구성 '${records[0].name}'을(를) 불러왔습니다.${extra}\n내 목록에도 저장되어 다음에 또 열 수 있습니다.`);
}
// 구성 초기화: 확인 팝업 후 화면 입력을 기본값으로 되돌린다(저장된 구성 목록·가격표는 그대로).
function resetConfig() {
  if (!confirm('구성을 초기화할까요?\n현재 화면의 입력값(공간·배열·옵션)이 기본값으로 되돌아갑니다.\n저장된 구성 목록은 지워지지 않습니다.')) return;
  svCode = null;            // 사이니지 모드 해제(선택 시 초기화가 안 먹던 문제 수정, 2026-09-14)
  const sc = $('#svCols'), sr = $('#svRows'); if (sc) sc.value = 1; if (sr) sr.value = 1;
  const sn = $('#svCount'); if (sn) sn.value = 1;   // 단독형 대수
  ['#svLeftModel', '#svRightModel'].forEach(id => { const e = $(id); if (e) e.value = ''; });   // 양 끝 = 가운데와 같음
  selectedId = pickDefaultId(models);
  applyConfig({});          // 모든 입력을 normalizeConfig 기본값(8×3.4m 등)으로
  setCurrentConfig(null);   // 상단 '현재 구성' 배지 해제
  syncSignageCard();        // 사이니지 컨트롤바 숨김 반영
}
$('#btnConfigReset')?.addEventListener('click', resetConfig);
$('#btnConfigSave')?.addEventListener('click', saveCurrentConfig);
$('#btnShareLink')?.addEventListener('click', shareCurrentLink);
$('#btnConfigLoad')?.addEventListener('click', () => { renderConfigList(); cfgDlg?.showModal(); });
$('#cfgClose')?.addEventListener('click', () => cfgDlg.close());
$('#cfgCancel')?.addEventListener('click', () => cfgDlg.close());
$('#cfgList')?.addEventListener('click', e => {
  const loadBtn = e.target.closest('[data-cfg-load]');
  const shareBtn = e.target.closest('[data-cfg-share]');
  const delBtn = e.target.closest('[data-cfg-del]');
  if (loadBtn) {
    const rec = readConfigs().find(r => r.name === loadBtn.dataset.cfgLoad);
    if (rec) { applyConfig(rec.data); setCurrentConfig(rec.name); cfgDlg.close(); }
    return;
  }
  if (shareBtn) { shareConfig(shareBtn.dataset.cfgShare); return; }
  if (delBtn) {
    const name = delBtn.dataset.cfgDel;
    if (!confirm(`'${name}' 구성을 삭제할까요?`)) return;
    writeConfigs(readConfigs().filter(r => r.name !== name));
    renderConfigList();
  }
});

/* ─── 회사 공유함 (Supabase) — 공유함 비밀번호로 잠금(설치 사례와 동일 방식) ───
   비밀번호는 서버(RLS)에만 있고 앱엔 없다. 사용자가 입력한 값만 x-team-code 헤더로 전달.
   틀리면 못 들어오고, 조회 성공(1건 이상)했을 때만 비번을 저장(검증)한다. */
const SHARE_KEY = 'svtled_share_code';
const NAME_KEY = 'svtled_display_name';
let sharedRowsCache = [];
let shareCode = '';    // 공유함 비밀번호(세션). 검증되면 localStorage에도 저장.

// 공유함 비번을 확보(대소문자 구분). 저장은 renderSharedList가 조회 성공 시에만 한다.
function ensureShareCode(forceNew) {
  if (!forceNew && !shareCode) shareCode = localStorage.getItem(SHARE_KEY) || '';
  if (forceNew || !shareCode) shareCode = (prompt('설계 프로젝트 비밀번호를 입력하세요 (대소문자 구분):', '') || '').trim();
  return shareCode;
}

function getDisplayName() {
  let n = localStorage.getItem(NAME_KEY) || '';
  if (!n) {
    n = (prompt('설계 프로젝트에 표시할 이름(올린 사람)을 입력하세요:', '') || '').trim();
    if (n) localStorage.setItem(NAME_KEY, n);
  }
  return n;
}

const sharedDlg = $('#sharedDlg');
async function openSharedLib() {
  if (!ensureShareCode()) return;
  sharedDlg?.showModal();
  await renderSharedList();
}
async function renderSharedList() {
  const el = $('#sharedList'); if (!el) return;
  el.innerHTML = '<div class="previewEmpty">불러오는 중…</div>';
  try {
    const rows = await listShared(shareCode);
    if (!rows.length) {
      // 비었거나 비번 틀림 → 저장하지 않고 다시 입력 유도(맞는 비번이면 첫 구성 올리기 가능).
      //   페이지 안에 남은 값도 비운다 — 남겨 두면 창을 다시 열어도 묻지 않고 틀린 값으로만 조회했다(오너 제보 2026-11-16).
      localStorage.removeItem(SHARE_KEY);
      shareCode = '';
      sharedRowsCache = [];
      el.innerHTML = '<div class="previewEmpty">🔒 <b>비밀번호가 다르거나</b> 설계 프로젝트가 비어 있습니다.<br>'
        + '맞는 비번이면 아래 <b>현재 구성 올리기</b>로 첫 구성을 올리세요.<br>'
        + '<button class="tiny primary" id="btnShareRetryPass" style="margin-top:8px">비밀번호 다시 입력</button></div>';
      $('#btnShareRetryPass')?.addEventListener('click', () => { if (ensureShareCode(true)) renderSharedList(); });
      return;
    }
    localStorage.setItem(SHARE_KEY, shareCode);   // 조회 성공 → 검증된 비번 저장
    sharedRowsCache = rows;
    el.innerHTML = rows.map(r => {
      const when = r.created_at ? new Date(r.created_at).toLocaleString('ko-KR') : '';
      const who = r.updated_by ? esc(r.updated_by) + ' · ' : '';
      const sub = r.summary || configSummary(r.data);
      return `<div class="cfgRow" style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0">
        <div style="min-width:0">
          <div class="mname">${esc(r.name)}</div>
          <div class="hint">${esc(sub)} · ${who}${esc(when)}</div>
        </div>
        <div style="display:flex;gap:6px;flex:0 0 auto">
          <button class="tiny primary" data-sh-load="${esc(String(r.id))}">불러오기</button>
          <button class="tiny ghost" data-sh-del="${esc(String(r.id))}">삭제</button>
        </div>
      </div>`;
    }).join('');
  } catch (e) {
    el.innerHTML = `<div class="previewEmpty">설계 프로젝트를 불러오지 못했습니다.<br>(${esc(e.message)})<br>인터넷 연결을 확인하세요.</div>`;
  }
}
async function uploadCurrentToShared() {
  const m = models.find(x => x.id === selectedId);
  let suggested = currentConfigName || m?.name || '구성';
  if (!currentConfigName && m) {
    const r = computeConfig(m, spaceWmm(), spaceHmm(), opts());
    if (r && r.cols > 0 && r.rows > 0) suggested = `${m.name}_${r.cols}X${r.rows}`;
  }
  const name = (prompt('설계 프로젝트에 올릴 이름:', suggested) || '').trim();
  if (!name) return;
  const cfg = gatherConfig();
  try {
    await uploadShared(shareCode, { name, summary: configSummary(cfg), data: cfg, updated_by: getDisplayName() });
    await renderSharedList();
    alert(`'${name}' 구성을 설계 프로젝트에 올렸습니다. 전 직원이 볼 수 있습니다.`);
  } catch (e) {
    alert('설계 프로젝트에 올리지 못했습니다.\n' + e.message);
  }
}
$('#btnSharedLib')?.addEventListener('click', openSharedLib);
$('#sharedClose')?.addEventListener('click', () => sharedDlg.close());
$('#sharedCancel')?.addEventListener('click', () => sharedDlg.close());
$('#btnSharedUpload')?.addEventListener('click', uploadCurrentToShared);
$('#btnSharedRefresh')?.addEventListener('click', renderSharedList);
$('#btnSharedPass')?.addEventListener('click', () => { if (ensureShareCode(true)) renderSharedList(); });
$('#sharedList')?.addEventListener('click', async e => {
  const loadBtn = e.target.closest('[data-sh-load]');
  const delBtn = e.target.closest('[data-sh-del]');
  if (loadBtn) {
    const rec = sharedRowsCache.find(r => String(r.id) === loadBtn.dataset.shLoad);
    if (rec) { applyConfig(rec.data); setCurrentConfig(rec.name); sharedDlg.close(); }
    return;
  }
  if (delBtn) {
    const rec = sharedRowsCache.find(r => String(r.id) === delBtn.dataset.shDel);
    if (!rec || !confirm(`설계 프로젝트에서 '${rec.name}'을(를) 삭제할까요? (모든 직원에게서 사라집니다)`)) return;
    try { await deleteShared(shareCode, rec.id); await renderSharedList(); }
    catch (err) { alert('삭제하지 못했습니다.\n' + err.message); }
  }
});

/* ─── 설치 사례집 (install_cases) — 보기 비번으로 열람, 등록/삭제는 관리자 비번 ───
   과거 실제 설치 건을 모아두고, 지금 고른 모델·배열과 맞는 사례를 먼저 보여준다. */
const CASE_VIEW_KEY = 'svtled_case_view';
const CASE_ADMIN_KEY = 'svtled_case_admin';
let caseRowsCache = [];
let caseSearch = '';     // 설치 사례 검색어(건명·장소·모델·메모).
let caseYear = 'all';    // 연도 필터('all' | 'YYYY' | '미지정').
let caseViewCode = '';   // 현재 세션 보기 비번. 검증(사례 조회 성공) 시에만 localStorage에 저장한다.

// 보기 비번을 확보한다(대소문자 구분). 저장된 값을 쓰거나, 없으면/forceNew면 입력받는다.
// 저장은 여기서 하지 않고, renderCaseList가 조회에 성공(사례 1건 이상)했을 때만 저장한다.
function ensureCaseViewCode(forceNew) {
  if (!forceNew && !caseViewCode) caseViewCode = localStorage.getItem(CASE_VIEW_KEY) || '';
  if (forceNew || !caseViewCode) caseViewCode = (prompt('설치 사례 보기 비밀번호를 입력하세요 (대소문자 구분):', '') || '').trim();
  return caseViewCode;
}
function getCaseAdminCode(forceNew) {
  let c = forceNew ? '' : (localStorage.getItem(CASE_ADMIN_KEY) || '');
  if (!c) { c = (prompt('설치 사례 등록(관리자) 비밀번호를 입력하세요:', '') || '').trim(); if (c) localStorage.setItem(CASE_ADMIN_KEY, c); }
  return c;
}

// 현재 화면의 선택 모델·배열(열/행)을 구한다(사례 매칭·등록용).
function currentModelArray() {
  const m = models.find(x => x.id === selectedId);
  if (!m) return { m: null, cols: 0, rows: 0 };
  const r = computeConfig(m, spaceWmm(), spaceHmm(), opts());
  return { m, cols: r.cols || 0, rows: r.rows || 0 };
}
// 사례의 해상도 표기(모델+배열로 자동 계산). 모델을 못 찾으면 빈 문자열.
function caseResolution(c) {
  const m = findModelByName(c.model_name);
  if (!m || !c.cols || !c.rows || m.resW == null || m.resH == null) return '';
  return ` · ${fmt(m.resW * c.cols)}×${fmt(m.resH * c.rows)}px`;
}
// 사례 → 화면 적용용 구성. 모델 스냅샷이 담긴 data가 있으면 그대로, 없으면 모델명으로 찾아 합성.
// 불러올 때 기본 하단 높이(바닥에서 LED 아래까지, mm). 벽 세로는 이 높이 위에 배열이 다 들어가게 잡는다.
const CASE_BASE_HEIGHT = 1000;
function caseToConfig(c) {
  // 스냅샷(data)이 있으면 그 값을 기준으로, 없으면 열·행에서 구성한다.
  const stored = (c.data && typeof c.data === 'object' && c.data.selectedId) ? { ...c.data } : null;
  const m = (stored ? models.find(x => x.id === stored.selectedId) : null) || findModelByName(c.model_name);
  const cols = (stored ? stored.manCols : c.cols) || 0;
  const rows = (stored ? stored.manRows : c.rows) || 0;
  const cfg = stored || {};
  cfg.mode = 'manual'; cfg.manCols = cols; cfg.manRows = rows;
  // 하단 높이 1000mm 기준으로 벽을 넉넉히 잡아 배열이 잘리지 않게 한다.
  //   가로 = 열×캐비닛 + 구조틀 여백(양쪽) + 가장자리 여유. 세로 = 하단높이 + 행×캐비닛 + 구조틀 + 여유.
  //   기존에 저장된 벽이 더 크면 그대로 둔다(max).
  const clr = m ? frameClearanceMm(m.series) : 30;
  cfg.baseHeight = CASE_BASE_HEIGHT;
  // 가로 캐비닛이 6을 넘는 넓은 배열은 벽을 좌우 1.5m씩 넉넉히 잡아 불러온다(그 외엔 기본 가장자리 여유).
  const sideMar = cols > 6 ? 1500 : EDGE_MARGIN;
  if (m && cols) cfg.spaceW = Math.max(num(cfg.spaceW), Math.round(cols * m.cabW + 2 * clr + 2 * sideMar));
  if (m && rows) cfg.spaceH = Math.max(num(cfg.spaceH), Math.round(CASE_BASE_HEIGHT + rows * m.cabH + 2 * clr + 2 * EDGE_MARGIN));
  if (m) { cfg.selectedId = m.id; cfg.selectedModel = { ...m }; }
  return cfg;
}

const casesDlg = $('#casesDlg');
async function openCases() {
  if (!ensureCaseViewCode()) return;
  casesDlg?.showModal();
  await renderCaseList();
}
async function renderCaseList() {
  const el = $('#caseList'); if (!el) return;
  el.innerHTML = '<div class="previewEmpty">불러오는 중…</div>';
  try {
    const rows = await listCases(caseViewCode);
    if (!rows.length) {
      // 비었거나 비번 틀림 → 저장하지 않고(틀린 비번을 기억하지 않도록) 다시 입력 유도.
      //   페이지 안에 남은 값도 비워, 창을 다시 열면 다시 묻는다(오너 제보 2026-11-16).
      localStorage.removeItem(CASE_VIEW_KEY);
      caseViewCode = '';
      caseRowsCache = [];
      el.innerHTML = '<div class="previewEmpty">🔒 <b>비밀번호가 다르거나</b> 아직 등록된 사례가 없습니다.<br>'
        + '<button class="tiny primary" id="btnCaseRetryPass" style="margin-top:8px">비밀번호 다시 입력</button></div>';
      $('#btnCaseRetryPass')?.addEventListener('click', () => { if (ensureCaseViewCode(true)) renderCaseList(); });
      const yf = $('#caseYearFilter'); if (yf) yf.innerHTML = '';
      return;
    }
    localStorage.setItem(CASE_VIEW_KEY, caseViewCode);   // 조회 성공 → 검증된 비번으로 저장
    // 같은 모델끼리 모이도록 '모델명' 기준으로 정렬(같은 모델 안에서는 배열 작은 순 → 최신순).
    // 표기가 달라도(MMF015·MM015F 등) 같은 모델로 묶이게 실제 모델명으로 정렬한다.
    const modelKey = c => (findModelByName(c.model_name)?.name || c.model_name || 'zzz');
    rows.sort((a, b) =>
      modelKey(a).localeCompare(modelKey(b), 'ko') ||
      (a.cols || 0) - (b.cols || 0) || (a.rows || 0) - (b.rows || 0) ||
      String(b.created_at).localeCompare(String(a.created_at)));
    caseRowsCache = rows;
    renderCaseYearChips();
    renderCaseRows();
  } catch (e) {
    el.innerHTML = `<div class="previewEmpty">설치 사례를 불러오지 못했습니다.<br>(${esc(e.message)})<br>인터넷 연결·보기 비밀번호를 확인하세요.</div>`;
  }
}
// 설치일에서 연도(YYYY) 추출. 날짜가 없으면 '미지정'.
function caseYearOf(c) { const m = /^(\d{4})/.exec(String(c.install_date || '')); return m ? m[1] : '미지정'; }
// 검색어 일치(건명·장소·모델명·메모·배열). 빈 검색어는 항상 통과.
function caseMatchesSearch(c, q) {
  if (!q) return true;
  const model = findModelByName(c.model_name)?.name || c.model_name || '';
  return [c.name, c.site, c.memo, model, `${c.cols}×${c.rows}`]
    .some(x => String(x || '').toLowerCase().includes(q));
}
// 연도 필터 칩(전체 + 데이터에 있는 연도, 최신순 + 미지정).
function renderCaseYearChips() {
  const el = $('#caseYearFilter'); if (!el) return;
  const years = [...new Set(caseRowsCache.map(caseYearOf))];
  const known = years.filter(y => y !== '미지정').sort((a, b) => b.localeCompare(a));
  const ordered = [...known, ...(years.includes('미지정') ? ['미지정'] : [])];
  if (caseYear !== 'all' && !ordered.includes(caseYear)) caseYear = 'all';   // 사라진 연도면 전체로
  const chip = (val, label) => `<button class="tiny ${caseYear === val ? 'primary' : 'ghost'}" data-case-year="${esc(val)}">${esc(label)}</button>`;
  el.innerHTML = chip('all', '전체') + ordered.map(y => chip(y, y === '미지정' ? '미지정' : y + '년')).join('');
}
// 캐시된 사례를 검색·연도로 걸러 목록을 그린다(서버 재조회 없음).
function renderCaseRows() {
  const el = $('#caseList'); if (!el) return;
  const q = caseSearch.trim().toLowerCase();
  const cur = currentModelArray();
  const sameModel = c => cur.m && findModelByName(c.model_name)?.id === cur.m.id;
  const list = caseRowsCache.filter(c =>
    (caseYear === 'all' || caseYearOf(c) === caseYear) && caseMatchesSearch(c, q));
  if (!list.length) { el.innerHTML = '<div class="previewEmpty">조건에 맞는 사례가 없습니다.</div>'; return; }
  el.innerHTML = list.map(c => {
    const match = (sameModel(c) && c.cols === cur.cols && c.rows === cur.rows)
      ? ' <span class="chk">지금 배열과 일치</span>' : '';
    // 표기 순서: 모델명 · 캐비넷(열×행) · 건명(설치장소). 건명이 없으면 사례명으로 대체.
    const modelDisp = esc((findModelByName(c.model_name)?.name) || c.model_name || '—');
    const arr = `${c.cols || '?'}×${c.rows || '?'}`;
    const proj = esc(c.site || c.name || '');
    const title = `${modelDisp} ${arr}${proj ? ` · ${proj}` : ''}`;
    const resTxt = caseResolution(c).replace(/^ · /, '');
    const meta = [c.install_date, resTxt, c.memo].filter(Boolean).map(esc).join(' · ') || '&nbsp;';
    return `<div class="cfgRow" style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0">
      <div style="min-width:0"><div class="mname">${title}${match}</div><div class="hint">${meta}</div></div>
      <div style="display:flex;gap:6px;flex:0 0 auto">
        <button class="tiny primary" data-case-load="${esc(String(c.id))}">불러오기</button>
        <button class="tiny" data-case-edit="${esc(String(c.id))}">수정</button>
        <button class="tiny ghost" data-case-del="${esc(String(c.id))}">삭제</button>
      </div>
    </div>`;
  }).join('');
}
// ── 중복 사례 판정 ──────────────────────────────────────────────
// 중복 기준: 설치장소 · 모델 · 배열(열×행)이 모두 같으면 중복으로 본다(오너 결정).
// 표기가 달라도(MMF015·MM015F) 같은 모델로 묶이게 실제 모델 id로 비교. 대소문자·앞뒤공백 무시.
const caseModelId = c => String(findModelByName(c.model_name)?.id || c.model_name || '').trim().toLowerCase();
const caseSiteKey = c => String(c.site || '').trim().toLowerCase();
function isDupCase(c, existing) {
  const site = caseSiteKey(c), model = caseModelId(c), arr = `${c.cols || ''}x${c.rows || ''}`;
  return (existing || []).some(e =>
    caseSiteKey(e) === site && caseModelId(e) === model && `${e.cols || ''}x${e.rows || ''}` === arr);
}
// 서버의 최신 목록을 가져와 중복 검사에 쓴다(실패하면 화면 캐시로 대체).
async function existingCasesForDupCheck() {
  try { return await listCases(caseViewCode); } catch { return caseRowsCache; }
}

// 현재 구성을 단건 사례로 등록.
async function registerCurrentCase() {
  const admin = getCaseAdminCode(); if (!admin) return;
  const { m, cols, rows } = currentModelArray();
  if (!m) { alert('모델을 먼저 선택하세요.'); return; }
  const name = (prompt('사례명:', `${m.name} ${cols}×${rows}`) || '').trim(); if (!name) return;
  const site = (prompt('설치장소/고객 (선택):', '') || '').trim();
  const install_date = normalizeDate(prompt('설치일 YYYY-MM-DD (선택):', '') || '');
  const memo = (prompt('메모 (선택):', '') || '').trim();
  const rec = {
    name, site: site || null, install_date, memo: memo || null,
    model_name: m.name, cols, rows,
    space_w: spaceWmm() || null, space_h: spaceHmm() || null,
    data: gatherConfig(), created_by: localStorage.getItem(NAME_KEY) || null,
  };
  // 중복 검사 — 같은 사례가 이미 있으면 등록하지 않고 팝업으로 알린다.
  if (isDupCase(rec, await existingCasesForDupCheck())) {
    alert(`이미 같은 설치 사례가 있습니다.\n(설치장소·모델·배열이 모두 동일)\n\n중복이라 등록하지 않았습니다.`);
    return;
  }
  try { await addCases(admin, [rec]); await renderCaseList(); alert(`'${name}' 사례를 등록했습니다.`); }
  catch (e) { localStorage.removeItem(CASE_ADMIN_KEY); alert('사례 등록에 실패했습니다.\n' + e.message + '\n\n(등록 비밀번호를 다시 입력받겠습니다.)'); }
}
// 기존 사례 수정. 사례명·장소·날짜·메모를 고치고, 원하면 모델·배열도 현재 화면 구성으로 교체.
async function editCase(c) {
  const admin = getCaseAdminCode(); if (!admin) return;
  const name = (prompt('사례명:', c.name || '') || '').trim(); if (!name) return;
  const site = (prompt('설치장소/고객 (선택):', c.site || '') || '').trim();
  const install_date = normalizeDate(prompt('설치일 YYYY-MM-DD (선택):', c.install_date || '') || '');
  const memo = (prompt('메모 (선택):', c.memo || '') || '').trim();
  const patch = { name, site: site || null, install_date, memo: memo || null };
  // 모델·배열이 틀린 경우 현재 화면 구성으로 통째 교체(선택).
  const { m, cols, rows } = currentModelArray();
  if (m && confirm(`모델·배열을 지금 화면 구성(${m.name} ${cols}×${rows})으로 교체할까요?\n[확인] 모델·배열까지 교체   [취소] 사례명·장소·날짜·메모만 수정`)) {
    patch.model_name = m.name; patch.cols = cols; patch.rows = rows;
    patch.space_w = spaceWmm() || null; patch.space_h = spaceHmm() || null;
    patch.data = gatherConfig();
  }
  try { await updateCase(admin, c.id, patch, caseViewCode); await renderCaseList(); alert(`'${name}' 사례를 수정했습니다.`); }
  catch (e) { localStorage.removeItem(CASE_ADMIN_KEY); alert('수정하지 못했습니다.\n' + e.message + '\n\n(등록 비밀번호를 다시 입력받겠습니다.)'); }
}
// 파싱된 사례들을 모델 해석·공간/스냅샷 보강 후 서버에 일괄 등록(등록 비번 필요).
async function registerParsedCases(parsed, { clearPaste } = {}) {
  if (!parsed.length) { alert('사례를 찾지 못했습니다.\n(설치장소 · 설치일 · 모델 · 열 · 행 · 메모 순)'); return; }
  const admin = getCaseAdminCode(); if (!admin) return;
  const createdBy = localStorage.getItem(NAME_KEY) || null;
  const unknown = [];
  const mapped = parsed.map(c => {
    const m = findModelByName(c.model_name);   // 여러 표기(MMF015·MM015F 등) 인식
    if (c.model_name && !m) unknown.push(c.model_name);
    const space_w = (m && c.cols) ? Math.round(c.cols * m.cabW + 2 * EDGE_MARGIN) : null;
    const space_h = (m && c.rows) ? Math.round(c.rows * m.cabH + 2 * EDGE_MARGIN) : null;
    const data = m ? { mode: 'manual', manCols: c.cols, manRows: c.rows, spaceW: space_w, spaceH: space_h, selectedId: m.id, selectedModel: { ...m } } : null;
    return { name: c.name, site: c.site || null, install_date: c.install_date, memo: c.memo || null,
      model_name: m ? m.name : (c.model_name || null), cols: c.cols, rows: c.rows, space_w, space_h, data, created_by: createdBy };
  });
  // 중복 제거 — 기존 목록과 겹치거나, 이번 묶음 안에서 서로 겹치는 건은 제외한다.
  const existing = await existingCasesForDupCheck();
  const seen = [], dups = [];
  const rows = mapped.filter(r => {
    if (isDupCase(r, existing) || isDupCase(r, seen)) { dups.push(r.name); return false; }
    seen.push(r); return true;
  });
  const dupList = [...new Set(dups)];
  const dupMsg = dupList.length ? `\n\n⚠️ 이미 있는(중복) ${dups.length}건은 제외했습니다:\n- ${dupList.slice(0, 10).join('\n- ')}${dupList.length > 10 ? '\n  …외 ' + (dupList.length - 10) + '건' : ''}` : '';
  if (!rows.length) { alert(`추가할 새 사례가 없습니다. 모두 이미 등록된 중복입니다.${dupMsg}`); return; }
  const warn = unknown.length ? `\n\n⚠️ 인식 못한 모델명: ${[...new Set(unknown)].join(', ')}\n(그대로 등록하면 불러올 때 모델이 안 잡힙니다. 취소하고 모델명을 확인하는 걸 권장합니다.)` : '';
  if (!confirm(`${rows.length}건의 설치 사례를 등록할까요?${warn}${dupMsg}`)) return;
  try {
    await addCases(admin, rows);
    if (clearPaste && $('#casePaste')) $('#casePaste').value = '';
    await renderCaseList();
    alert(`${rows.length}건을 등록했습니다.${dupList.length ? ` (중복 ${dups.length}건 제외)` : ''}`);
  } catch (e) { localStorage.removeItem(CASE_ADMIN_KEY); alert('일괄 등록에 실패했습니다.\n' + e.message + '\n\n(등록 비밀번호를 다시 입력받겠습니다.)'); }
}
// 엑셀 붙여넣기(탭) 일괄 등록.
async function bulkRegisterCases() {
  await registerParsedCases(parseCasesText($('#casePaste')?.value || ''), { clearPaste: true });
}
// CSV 파일에서 일괄 등록.
async function importCasesCsv(file) {
  if (!file) return;
  try {
    const text = await file.text();   // UTF-8로 읽음 → CSV는 'CSV UTF-8'로 저장해야 한글이 안 깨짐
    await registerParsedCases(parseCasesText(text));
  } catch (e) { alert('CSV 파일을 읽지 못했습니다.\n' + e.message); }
}
$('#btnCases')?.addEventListener('click', openCases);
$('#casesClose')?.addEventListener('click', () => casesDlg.close());
$('#casesCancel')?.addEventListener('click', () => casesDlg.close());
$('#btnCaseRefresh')?.addEventListener('click', renderCaseList);
$('#btnCaseViewPass')?.addEventListener('click', () => { if (ensureCaseViewCode(true)) renderCaseList(); });
// 검색어 입력 → 목록만 다시 필터(서버 재조회 없음).
$('#caseSearch')?.addEventListener('input', e => { caseSearch = e.target.value || ''; renderCaseRows(); });
// 연도 칩 클릭 → 그 연도로 필터.
$('#caseYearFilter')?.addEventListener('click', e => {
  const b = e.target.closest('[data-case-year]'); if (!b) return;
  caseYear = b.dataset.caseYear; renderCaseYearChips(); renderCaseRows();
});
$('#btnCaseAddCurrent')?.addEventListener('click', registerCurrentCase);
$('#btnCaseBulk')?.addEventListener('click', bulkRegisterCases);
$('#btnCaseCsv')?.addEventListener('click', () => $('#caseCsvFile')?.click());
$('#caseCsvFile')?.addEventListener('change', e => { const f = e.target.files?.[0]; e.target.value = ''; importCasesCsv(f); });
$('#caseList')?.addEventListener('click', async e => {
  const loadBtn = e.target.closest('[data-case-load]');
  const editBtn = e.target.closest('[data-case-edit]');
  const delBtn = e.target.closest('[data-case-del]');
  if (loadBtn) {
    const c = caseRowsCache.find(r => String(r.id) === loadBtn.dataset.caseLoad);
    if (c) { applyConfig(caseToConfig(c)); setCurrentConfig(c.name); casesDlg.close(); }
    return;
  }
  if (editBtn) {
    const c = caseRowsCache.find(r => String(r.id) === editBtn.dataset.caseEdit);
    if (c) await editCase(c);
    return;
  }
  if (delBtn) {
    const c = caseRowsCache.find(r => String(r.id) === delBtn.dataset.caseDel);
    if (!c) return;
    const admin = getCaseAdminCode(); if (!admin) return;
    if (!confirm(`설치 사례 '${c.name}'을(를) 삭제할까요? (모든 직원에게서 사라집니다)`)) return;
    try { await deleteCase(admin, c.id, caseViewCode); await renderCaseList(); }
    catch (err) { localStorage.removeItem(CASE_ADMIN_KEY); alert('삭제하지 못했습니다.\n' + err.message + '\n\n(등록 비밀번호를 다시 입력받겠습니다.)'); }
  }
});

// 창 크기 신호(resize)는 **폭이 바뀌었을 때만** 다시 그린다(오너 제보 2026-10-21, 갤럭시 폴드 · 삼성 인터넷).
//   모바일 브라우저는 스크롤할 때 주소창을 접었다 펴며 **높이만** 바뀐 resize 를 계속 보낸다. 그때마다
//   정면 뷰를 통째로 다시 그리면 사진·치수가 잠깐 비어 깜빡이고, 다시 그리며 흔들린 높이가 주소창을 또
//   움직여 깜빡임이 이어졌다. 그림 크기는 폭으로만 정해지므로(#stage.clientWidth) 높이 변화는 무시해도 된다.
//   폴드를 접고 펴는 것처럼 폭이 바뀌면 지금처럼 한 번 다시 그린다(아래 칸 폭 감시도 그대로 있다).
let lastWindowW = window.innerWidth;
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  if (w === lastWindowW) return;
  lastWindowW = w;
  renderPreview();
});

// 미리보기는 '칸의 실제 폭'(#stage.clientWidth)에 맞춰 그림을 통째로 축소한다.
//   그런데 window의 resize는 폭이 바뀌는 모든 경우에 오지 않는다 —
//   모바일 주소창 접힘·화면 회전·글꼴 늦게 로딩·옆 카드 높이 변화·브라우저 확대 등.
//   그때 그림이 '이전 폭 기준'으로 남아 프레임 밖으로 삐져나오거나 잘려 보인다.
//   칸 자체의 크기를 지켜보면 원인이 무엇이든 확실히 다시 그린다.
(function watchStageWidth() {
  const stage = $('#stage');
  if (!stage || typeof ResizeObserver === 'undefined') return;
  let lastW = 0;
  const ro = new ResizeObserver(() => {
    if (stage.hidden) return;                       // 3D 뷰를 보는 중이면 할 일 없음
    const w = Math.round(stage.clientWidth);
    // 높이만 바뀐 경우는 무시한다 — 다시 그린 결과로 높이가 바뀌므로 무한 반복이 된다.
    if (!w || w === lastW) return;
    lastW = w;
    renderPreview();
  });
  ro.observe(stage);
})();

// 인쇄 시 03 미리보기를 A4 폭(styles.css의 body.printing 고정폭)에 맞춰 다시 그린다.
// beforeprint에서 클래스 추가 후 재렌더 → 화면 폭과 무관하게 그림이 페이지 안에 들어온다.
window.addEventListener('beforeprint', () => { document.body.classList.add('printing'); renderPreview(); });
window.addEventListener('afterprint', () => { document.body.classList.remove('printing'); renderPreview(); });

if (!restoreLastSession()) renderAll();   // 직전 상태 복원(있으면 applyConfig가 렌더까지 수행), 없으면 기본 렌더.
handleSharedLink();   // 공유 링크(#share=)로 들어온 경우 그 구성을 불러온다(자동복원보다 우선).
setupQuoteLink();     // 견적 앱이 연 창이면 '견적에 넣기'를 켠다(DEC-329).

// ── 10 사이니지 배치 (삼성 LCD 사이니지: 단독형 / 비디오월) ──────────────────────
//   signage-data.js를 읽어 공간(가로·세로)에 실제 크기로 배치해 보여준다(표시 전용).
//   비디오월은 가로 N × 세로 M 장으로 이어붙여 크기를 키운다. LED 계산·프로세서 로직과 무관.
(function setupSignage() {
  const bar = $('#svBar'), summary = $('#svSummary'), arrCtl = $('#svArrayCtl'), cntCtl = $('#svCountCtl'), picked = $('#svPicked');
  const endsCtl = $('#svEndsCtl');
  // 양 끝 화면 모델 목록(단독형 전부) — 맨 앞 '가운데와 같음'(빈 값). 한 번만 채운다(DEC-204).
  for (const id of ['#svLeftModel', '#svRightModel']) {
    const sel = $(id);
    if (sel && sel.options.length <= 1) {
      sel.innerHTML = '<option value="">가운데와 같음</option>' + SIGNAGE_MODELS
        .filter(x => x.category === 'standalone_signage')
        .map(x => `<option value="${esc(x.modelCode)}">${esc(x.model || x.modelCode)}</option>`).join('');
    }
  }
  if (!bar) return;
  // svCode 는 모듈 전역(렌더프리뷰와 공유). 실제 3D 배치는 renderPreview가 그린다(여기선 컨트롤바+요약만).

  const svLabel = (m) => (m.category === 'video_wall')
    ? `삼성 ${m.display.screenSizeInch}형 · 베젤 ${m.videoWall.bezelMm}mm · ${m.display.brightnessNit}nit`
    : `${m.model} · 화면 ${m.display.screenSizeCm}cm · ${m.display.resolution.label}`;

  // 03 미리보기 위 컨트롤바(선택 모델·장수·요약)를 갱신한다. 3D 벽 자체는 renderPreview()가 그린다.
  function render() {
    const m = svCode ? SIGNAGE_MODELS.find(x => x.modelCode === svCode) : null;
    if (!m) { bar.hidden = true; return; }   // LED 모드 — 바 숨김
    bar.hidden = false;
    const isVW = m.category === 'video_wall';
    picked.innerHTML = `${isVW ? '비디오월' : '단독형'} · <b>${esc(m.modelCode)}</b> <span class="muted-note">${esc(svLabel(m))}</span>`
      + ` <button type="button" class="tiny ghost" id="svRepick">다시 선택</button>`
      + ` <button type="button" class="tiny ghost" id="svClear">LED로</button>`;
    $('#svRepick')?.addEventListener('click', () => openSvPick(m.category));
    $('#svClear')?.addEventListener('click', () => { svCode = null; renderAll(); });
    if (arrCtl) arrCtl.hidden = !isVW;
    if (cntCtl) cntCtl.hidden = isVW;   // 단독형은 '대수(나란히)'
    if (endsCtl) endsCtl.hidden = isVW || svStandaloneCount() < 2;   // 양 끝 모델은 2대 이상일 때만
    // 요약(3D는 renderPreview가 그림). 단독형 외형 미확인이면 안내.
    if (m.physical.widthMm == null || m.physical.heightMm == null) {
      summary.innerHTML = `<span class="notice warn">외형(mm) 데이터가 없어 실제 크기 배치를 표시할 수 없습니다.</span>`;
      return;
    }
    const f = computeSvFit();                         // 공간에 맞춘 N×M(초과분 제한) + 확장 필요 공간
    const N = f.N, M = f.M;
    let totalW = N * m.physical.widthMm + (N - 1) * (f.gap || 0), totalH = M * m.physical.heightMm;
    let weightKg = (m.physical.weightKg != null) ? m.physical.weightKg * N * M : null;
    let resW = (m.display.resolution.width != null) ? m.display.resolution.width * N : null;   // 단독형 여러 대도 가로로 합산
    let resH = (m.display.resolution.height != null) ? m.display.resolution.height * (isVW ? M : 1) : null;
    const mixed = !isVW && f.mixed && f.units;
    if (mixed) {
      // 양 끝이 다른 모델 — 화면마다 실제 값을 더한다(DEC-204). 하나라도 모르면 '—'.
      totalW = f.totalW; totalH = f.totalH;
      weightKg = f.units.every(u => u.m.physical.weightKg != null) ? f.units.reduce((a, u) => a + u.m.physical.weightKg, 0) : null;
      resW = f.units.reduce((a, u) => a + (u.m.display.resolution.width || 0), 0);
      resH = Math.max(...f.units.map(u => u.m.display.resolution.height || 0));
    }
    summary.innerHTML =
      `<span>${isVW ? `배열 <b>${N}×${M}</b> = ${N * M}장` : (mixed ? `단독형 <b>${N}대</b> 나란히(간격 ${f.gap}mm) · ${esc(svComposition(f.units))}`
        : (N > 1 ? `단독형 <b>${N}대</b> 나란히(간격 ${f.gap}mm)` : '단독형 1장'))}</span>`
      + `<span>전체 <b>${fmt(totalW)}×${fmt(totalH)}</b>mm</span>`
      + `<span>해상도 <b>${resW != null ? fmt(resW) + '×' + fmt(resH) : '—'}</b></span>`
      + `<span>무게 <b>${weightKg != null ? fmt(weightKg, 1) + 'kg' : '—'}</b></span>`
      + (f.over && !isVW ? ` <span class="notice warn fitExpand">`
        + `요청 <b>${f.reqN}대</b>는 벽 폭을 넘어 <b>${N}대</b>까지 놓았습니다. `
        + `<button type="button" class="tiny primary" data-expand="sv">공간 넓혀 ${f.reqN}대 놓기</button></span>` : '')
      + (f.over && isVW ? ` <span class="notice warn fitExpand">`
        + ((N < f.reqN || M < f.reqM) ? `요청 <b>${f.reqN}×${f.reqM}</b> 은(는) 공간을 넘어 <b>${N}×${M}</b> 로 맞췄습니다. ` : `패널이 현재 공간보다 큽니다. `)
        + `<button type="button" class="tiny primary" data-expand="sv">공간 넓혀 ${f.reqN}×${f.reqM} 로 확장</button></span>` : '')
      + (mixed && pvImage ? ` <span class="notice">크기가 다른 화면을 섞으면 '이미지 넣기'는 미리보기에 그리지 않습니다.</span>` : '');
  }

  // 02 모델 라이브러리 → 사이니지 선택 팝업(동적 생성). 종류별 모델 목록에서 고른다.
  const svRow = (m) => `<button type="button" class="svPickItem" data-svpick="${esc(m.modelCode)}">`
    + `<span class="svPickName">${esc(m.category === 'video_wall' ? '삼성 ' + m.display.screenSizeInch + '형' : m.model)}</span>`
    + `<span class="svPickSpec">${esc(svLabel(m))}</span>`
    + `<span class="svPickCode">${esc(m.modelCode)}</span></button>`;
  function openSvPick(category) {
    let el = document.querySelector('#svPickPop');
    if (!el) {
      el = document.createElement('div'); el.id = 'svPickPop'; el.hidden = true; document.body.appendChild(el);
      el.addEventListener('click', e => {
        if (e.target === el || e.target.closest('[data-svclose]')) { el.hidden = true; return; }
        const it = e.target.closest('[data-svpick]');
        if (it) { svCode = it.dataset.svpick; svPortrait = false; el.hidden = true; renderAll(); document.querySelector('.previewCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
    }
    const list = SIGNAGE_MODELS.filter(m => m.category === category);
    const title = category === 'video_wall' ? '비디오월 모델 선택' : '단독형 모델 선택';
    let body;
    if (category === 'standalone_signage') {
      const grp = fam => list.filter(m => m.family === fam).map(svRow).join('');
      body = `<div class="svPickGrp">QHC</div>${grp('QHC')}<div class="svPickGrp">QMC</div>${grp('QMC')}`;
    } else {
      const grp = pg => list.filter(m => m.productGroup === pg).map(svRow).join('');
      body = `<div class="svPickGrp">VM · 500nit</div>${grp('VM_500nit')}<div class="svPickGrp">VH · 700nit</div>${grp('VH_700nit')}`;
    }
    el.innerHTML = `<div class="svPickCard" role="dialog" aria-modal="true" aria-label="${esc(title)}">`
      + `<div class="svPickHead"><div class="svPickTitle">${esc(title)}</div><button type="button" class="ppClose" data-svclose aria-label="닫기">✕</button></div>`
      + `<div class="svPickBody">${body}</div></div>`;
    el.hidden = false;
  }

  $('#svPickStandalone')?.addEventListener('click', () => openSvPick('standalone_signage'));
  $('#svPickVideoWall')?.addEventListener('click', () => openSvPick('video_wall'));
  mountSignageDocsButton();   // LCD 제품가이드·제안서(제품 자료실, DEC-163)
  ['svCols', 'svRows', 'svCount'].forEach(id => $('#' + id)?.addEventListener('input', () => { render(); renderPreview(); renderReadout(); syncPvToggles(); }));
  ['svLeftModel', 'svRightModel'].forEach(id => $('#' + id)?.addEventListener('change', () => { render(); renderPreview(); renderReadout(); syncPvToggles(); }));
  ['spaceW', 'spaceH'].forEach(id => $('#' + id)?.addEventListener('input', render));
  syncSignageCard = render;   // 모듈 전역에 노출(LED 모델 선택 시 바 갱신용)
  render();
})();

// ── 단계 표시줄(01~08) — 누르면 그 칸으로 이동하고, 스크롤하면 지금 보고 있는 칸 하나를 표시한다(DEC-161). ──
//   두 단 배치라 여러 칸이 함께 보인다 — 표시줄 바로 아래에 머리가 가장 가까운 칸을 '지금 칸'으로 고른다
//   (같으면 번호가 작은 칸). 그래서 06 을 누르면 06 이, 맨 위에서는 01 이 켜진다.
(function initStepNav() {
  const nav = $('#stepNav'); if (!nav) return;
  const pane = document.querySelector('.col-left');
  const cards = () => [...document.querySelectorAll('.card[data-step]')];
  // 미리보기 고정(DEC-230): 2단 배치에서는 왼쪽 칸(01 · 02)이 표시줄 아래에 붙어 따로 스크롤된다.
  //   그때는 '마지막으로 움직인 쪽'의 칸을 켠다 — 고르는 규칙은 step-pick.js.
  const split = () => !!pane && getComputedStyle(pane).position === 'sticky';
  //   누른 칸은 사용자가 다시 스크롤하기 전까지 켜 둔다(forced) — 두 단의 머리 높이가 같거나 페이지 끝이라
  //   그 칸이 맨 위까지 올라오지 못해도, 누른 칸과 켜진 칸이 어긋나지 않는다.
  //   누른 뒤 부드럽게 움직이는 동안의 스크롤은 사용자 것이 아니다 — 스크롤이 0.16초 멎을 때까지 잠근다(locked).
  let group = 'right', forced = null, locked = false, lockT = 0;
  const settle = ms => { clearTimeout(lockT); lockT = setTimeout(() => { locked = false; }, ms); };
  const hold = (g, step) => { group = g; forced = step; locked = true; settle(400); };
  nav.addEventListener('click', e => {
    const b = e.target.closest('[data-stepgo]'); if (!b) return;
    const c = document.querySelector(`.card[data-step="${b.dataset.stepgo}"]`); if (!c) return;
    if (c.tagName === 'DETAILS' && !c.open) c.open = true;   // 접힌 05·08은 펼쳐서 보여 준다
    if (split() && pane.contains(c)) {                        // 01 · 02 는 왼쪽 칸 안에서만 움직인다(페이지는 그대로)
      hold('left', c.dataset.step);
      const cs = getComputedStyle(pane), pr = pane.getBoundingClientRect();
      pane.scrollTo({ top: pane.scrollTop + c.getBoundingClientRect().top - pr.top - (parseFloat(cs.paddingTop) || 0), behavior: 'smooth' });
      // 페이지 맨 아래에서는 왼쪽 칸이 위로 밀려 머리가 표시줄 뒤로 들어간다 — 그만큼만 페이지를 올려 준다.
      const up = pr.top - (parseFloat(cs.top) || 0);
      if (up < -1) window.scrollBy({ top: up, behavior: 'smooth' });
      queue(); return;
    }
    if (split()) hold('right', c.dataset.step);
    c.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  let raf = 0;
  const mark = () => {
    raf = 0;
    const navBottom = nav.getBoundingClientRect().bottom;
    const sp = split(), pr = sp ? pane.getBoundingClientRect() : null;
    const list = cards().map(c => { const r = c.getBoundingClientRect(); return { step: c.dataset.step, top: r.top, bottom: r.bottom, left: !!pane && pane.contains(c) }; });
    const best = pickStep(list, { navBottom, viewH: window.innerHeight, split: sp, group,
      stuck: sp && pr.top <= (parseFloat(getComputedStyle(pane).top) || 0) + 1, paneTop: sp ? pr.top : navBottom });
    const on = sp && forced ? forced : best;
    for (const b of nav.querySelectorAll('[data-stepgo]')) b.classList.toggle('on', b.dataset.stepgo === on);
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(mark); };
  const moved = g => () => { if (locked) settle(160); else { group = g; forced = null; } queue(); };
  window.addEventListener('scroll', moved('right'), { passive: true });
  pane?.addEventListener('scroll', moved('left'), { passive: true });
  window.addEventListener('resize', queue);
  document.addEventListener('toggle', queue, true);   // 05·08 접기/펼치기
  mark();
})();
