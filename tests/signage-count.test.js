// 단독형 사이니지 여러 대(나란히, 화면 사이 5mm) — 오너 요청 2026-12-17('115인치 2대, LED 없이 모니터만', DEC-202).
//   사이니지 화면 코드는 DOM 에 묶여 있어 원문 계약으로 지킨다(기존 사이니지 · 모니터 검사와 같은 방식).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SIGNAGE_MODELS } from '../src/signage-data.js';

const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
const fn = name => {
  const i = app.indexOf(`function ${name}(`);
  assert.ok(i >= 0, `${name} 이 없다`);
  return app.slice(i, app.indexOf('\n}\n', i));
};

test('① 사이니지 조절 줄에 대수(나란히) 칸 — 1~4대, 기본 1대, 처음에는 숨김', () => {
  const bar = html.slice(html.indexOf('id="svBar"'), html.indexOf('id="svSummary"'));
  assert.match(bar, /<span id="svCountCtl" class="svField" hidden>/);
  assert.match(bar, /<input type="number" id="svCount" min="1" max="4" step="1" value="1">/);
  assert.match(app, /const SV_COUNT_MAX = 4;/);
  assert.match(fn('svStandaloneCount'), /Math\.max\(1, Math\.min\(SV_COUNT_MAX,/);
});

test('② 단독형은 대수만큼 가로로 5mm 씩 띄워 놓고, 벽 폭에 들어가는 만큼만 — 1대면 지금과 같다', () => {
  const f = fn('computeSvFit');
  assert.match(app, /const SV_STANDALONE_GAP_MM = 5;/);
  assert.match(f, /const gap = isVW \? 0 : SV_STANDALONE_GAP_MM;/);
  assert.match(f, /const maxN = Math\.floor\(\(sW \+ gap\) \/ \(pw \+ gap\)\)/);
  assert.match(f, /const needW = reqN \* pw \+ \(reqN - 1\) \* gap \+ 2 \* EXPAND_SIDE_MARGIN_MM;/);
  assert.match(f, /: svStandaloneCount\(\);/);
  assert.match(f, /const N = Math\.min\(reqN, Math\.max\(1, maxN\)\);/);
  assert.match(f, /const M = isVW \? Math\.min\(reqM, Math\.max\(1, maxM\)\) : 1;/);
  // 단독형 넘침은 '여러 대를 원했는데 벽이 모자랄 때'만 — 1대는 지금처럼 넘침 판정이 없다.
  assert.match(f, /: \(reqN > 1 && \(N < reqN \|\| maxN < 1\)\);/);
});

test('③ 화면 사이 이음선 — 단독형 2대 이상도 비디오월처럼 격자를 늘 보이고 끌 수 없다', () => {
  assert.match(app, /const vwActive = svMode && !!\(svSizeInfo && \(svSizeInfo\.isVW \|\| svSizeInfo\.N > 1\)\);/);
  assert.match(fn('svSeamsRequired'), /return !!f && !f\.isVW && f\.N > 1;/);
  assert.match(app, /if \(key === 'cellgrid' && svSeamsRequired\(\)\) return;/);
  assert.match(fn('syncPvToggles'), /const vwSel = svSeamsRequired\(\);/);
});

test('④ 이름 · 해상도 · 요약 · 04 스펙이 대수를 반영한다', () => {
  assert.match(app, /: `\$\{nm\} · 단독형\$\{N > 1 \? ` \$\{N\}대` : ''\}`;/);
  assert.match(app, /resW: isVW \? 1920 \* N : \(svm\.display\.resolution\.width \|\| 0\) \* N,/);
  assert.match(app, /\(N > 1 \? `단독형 <b>\$\{N\}대<\/b> 나란히\(간격 \$\{f\.gap\}mm\)` : '단독형 1장'\)/);
  // 전체 폭 = N 대 + 간격(N − 1) — 미리보기 · 요약 · 04 스펙이 같은 셈을 쓴다.
  assert.match(app, /const totalW = N \* pw \+ \(N - 1\) \* gap, totalH = M \* ph;/);
  assert.match(app, /const totalW = N \* m\.physical\.widthMm \+ \(N - 1\) \* \(f\.gap \|\| 0\)/);
  const ro = fn('renderSignageReadout');
  assert.match(ro, /\{ k: '구성', v: `단독형 \$\{N\}대`, u: `나란히 · 간격 \$\{f\.gap\}mm`, hero: true \}/);
  assert.match(ro, /p\.widthMm \* N \+ \(N - 1\) \* f\.gap/);
  assert.match(ro, /p\.weightKg \* N/);
  assert.match(ro, /m\.power\.typicalW \* N/);
  // 1대면 예전과 같은 칸('모델'이 첫 칸 · 강조)이다.
  assert.match(ro, /\{ k: N > 1 \? '모델\(1대\)' : '모델', v: esc\(m\.model \|\| m\.modelCode\), u: '', hero: N === 1 \}/);
});

test('⑤ 대수를 바꾸면 미리보기 · 스펙 · 격자 버튼을 함께 다시 그리고, 초기화하면 1대로 돌아간다', () => {
  assert.match(app, /\['svCols', 'svRows', 'svCount'\]\.forEach\(id => \$\('#' \+ id\)\?\.addEventListener\('input', \(\) => \{ render\(\); renderPreview\(\); renderReadout\(\); syncPvToggles\(\); \}\)\);/);
  assert.match(fn('resetConfig'), /const sn = \$\('#svCount'\); if \(sn\) sn\.value = 1;/);
  assert.match(app, /if \(cntCtl\) cntCtl\.hidden = isVW;/);
});

test('⑥ 115인치 QH115FX 두 대는 5mm 띄우면 가로 5,135.4mm — 실제 외형 자료가 있다', () => {
  const m = SIGNAGE_MODELS.find(x => x.modelCode === 'LH115QHFEBGXKR');
  assert.ok(m, 'QH115FX 가 목록에 없다');
  assert.equal(m.category, 'standalone_signage');
  assert.equal(m.physical.widthMm, 2565.2);
  assert.ok(Math.abs(m.physical.widthMm * 2 + 5 - 5135.4) < 1e-9);
});

test('⑦ 3D 에도 화면 사이 이음선 — 단독형 여러 대일 때만 넘기고, 비어 있으면 그리지 않는다', async () => {
  // 이음선은 간격의 가운데 — (한 대 폭 + 간격) × i − 간격 / 2.
  assert.match(app, /const seams = \(!isVW && N > 1\) \? Array\.from\(\{ length: N - 1 \}, \(_, i\) => \(pw \+ gap\) \* \(i \+ 1\) - gap \/ 2\) : \[\];/);
  assert.match(app, /seams: \(svMode && svSizeInfo && svSizeInfo\.seams\) \? svSizeInfo\.seams : \[\],/);
  assert.match(fn('renderPreview3D'), /const \{ m, r, svMode, svSizeInfo \} = t;/);
  const { buildGLModel } = await import('../src/gl-model.js');
  const base = { space: { W: 7000, H: 3200, D: 7000 }, items: [], roomType: 'meeting' };
  const led = { w: 5135.4, h: 1467.6, marginW: 932.3, mount: 1000, cols: 2, rows: 1, depth: 34 };
  const none = buildGLModel({ ...base, led });
  assert.deepEqual([...none.led.seams], [], 'seams 를 넘기지 않으면 빈 목록');
  const two = buildGLModel({ ...base, led: { ...led, seams: [2567.7] } });
  assert.equal(two.led.seams.length, 1);
  assert.ok(Math.abs(two.led.seams[0] - 2.5677) < 1e-9, `단위 변환(m): ${two.led.seams[0]}`);
  const gl = readFileSync(new URL('../src/render3d-gl.js', import.meta.url), 'utf8');
  assert.match(gl, /for \(const sx of led\.seams \|\| \[\]\) \{/);
});

test('⑧ 단독형 여러 대는 화면마다 인치 표기 — 정면 뷰, 각 화면의 오른쪽 위(오너 요청 2026-12-18, DEC-203)', () => {
  assert.match(app, /svSizeInfo: \{ isVW, inch, N, M, totInch, gap, seams, pw \},/);
  assert.match(app, /if \(!svSizeInfo\.isVW && svSizeInfo\.N > 1 && svSizeInfo\.pw\) \{/);
  assert.match(app, /const rightMm = \(svSizeInfo\.pw \+ svSizeInfo\.gap\) \* i \+ svSizeInfo\.pw;/);
  assert.match(app, /<div class="rs3SvSize" data-unit="\$\{i \+ 1\}"/);
  // 1대 · 비디오월은 예전처럼 표기 하나.
  assert.match(app, /\} else \{\n      svSizeHTML = `<div class="rs3SvSize" style="right:\$\{pad\}px;top:\$\{pad\}px;font-size:\$\{fs\}px">\$\{label\}<\/div>`;/);
});
