// 화면 콘텐츠 — 발표 장표 세 가지와 가독성 판정 (DEC-293)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slideLayout, judgeSlide, textBox, slideFit, CONTENT_KINDS, SLIDE_KINDS, SLIDE_W, SLIDE_H, PT_UNIT } from '../src/screen-slides.js';
import { textLegibility, LEGIBLE_MARGIN, ptToEh, bdmDistance } from '../src/display-calc.js';
import { FIGURES } from '../src/theory-figures.js';

const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');

test('① 콘텐츠는 글자 견본(기본) · 보고서 · 키노트 · 대시보드 · 와이드 — 장표는 16:9(와이드만 32:9), 1pt = 2 단위', () => {
  assert.deepEqual([...CONTENT_KINDS], ['sample', 'report', 'keynote', 'dashboard', 'wide']);
  assert.deepEqual([...SLIDE_KINDS], ['report', 'keynote', 'dashboard', 'wide']);
  assert.equal(slideLayout('report').w, 1920); assert.equal(slideLayout('wide').w, 3840);
  assert.equal(SLIDE_W / SLIDE_H, 16 / 9); assert.equal(PT_UNIT, 2);
  for (const k of SLIDE_KINDS) {
    const l = slideLayout(k);
    assert.ok(l && l.bg && l.els.length > 5, k);
    const texts = l.els.filter(e => e.t === 'text');
    assert.ok(texts.length >= 6, `${k}: 판정할 글자가 충분`);
    for (const t of texts) assert.ok(t.pt >= 10 && t.pt <= 200 && t.text.length > 0);
  }
  assert.equal(slideLayout('sample'), null);
});

test('② 판정 규칙 — 한계 거리 = BDM(화면 세로 × 200 × %EH), 여유 10% 안은 한계', () => {
  const H = 2722, Wd = 4838, eh = ptToEh(14, Wd, H), far = bdmDistance(H, eh);
  assert.equal(LEGIBLE_MARGIN, 0.9);
  assert.equal(textLegibility({ d: far * 0.9, pt: 14, screenW: Wd, screenH: H }).grade, 'ok');
  assert.equal(textLegibility({ d: far * 0.95, pt: 14, screenW: Wd, screenH: H }).grade, 'edge');
  assert.equal(textLegibility({ d: far, pt: 14, screenW: Wd, screenH: H }).grade, 'edge');
  assert.equal(textLegibility({ d: far * 1.01, pt: 14, screenW: Wd, screenH: H }).grade, 'no');
  assert.equal(textLegibility({ d: 0, pt: 14, screenW: Wd, screenH: H }), null);
});

test('③ 장표 판정 — 멀어질수록 작은 글자부터 안 읽힘, 요약 값', () => {
  const p = { screenW: 4838, screenH: 2722 };
  const near = judgeSlide(slideLayout('report'), { ...p, d: 3000 });
  assert.equal(near.count.no, 0); assert.equal(near.count.edge, 0); assert.equal(near.maxNoPt, null);
  const far = judgeSlide(slideLayout('report'), { ...p, d: 14000 });
  assert.ok(far.count.no > 0);
  assert.ok(far.maxNoPt < far.minOkPt, '안 읽히는 글자는 모두 읽히는 글자보다 작다');
  const k = judgeSlide(slideLayout('keynote'), { ...p, d: 14000 });
  assert.ok(k.marks.find(m => m.pt === 150).grade === 'ok', '키노트 큰 숫자는 읽힌다');
});

test('④ 글자 상자 · 장표 맞춤 — 오른쪽 맞춤은 x 에서 끝나고, 가로로 긴 화면은 세로를 채운다', () => {
  const b = textBox({ t: 'text', x: 1000, y: 500, pt: 20, text: '가나 AB', weight: 500, align: 'right' });
  assert.ok(Math.abs(b.x + b.w - 1000) < 1e-6 && b.y < 500);
  const wide = slideFit(3200, 1080); assert.equal(wide.s, 1); assert.equal(wide.y, 0); assert.ok(wide.x > 0);
  const tall = slideFit(1920, 1400); assert.equal(tall.s, 1); assert.equal(tall.x, 0);
});

test('⑤ 두 탭이 같은 정의를 쓴다 — 04 3D 는 캔버스, 기술 자료 03 은 SVG', () => {
  const d3 = read('../src/display-3d.js'), app = read('../src/display-app.js'), th = read('../src/theory-figures.js');
  assert.match(d3, /from '\.\/screen-slides\.js\?v=\d+'/);
  assert.match(th, /from '\.\/screen-slides\.js\?v=\d+'/);
  assert.match(d3, /let content = 'sample', judge = false;/, '기본은 글자 견본 · 판정 끔(DEC-295)');
  assert.match(app, /judgeSlide\(slideLayout\(seatContent, p\.screenW \/ p\.screenH\)/);
  const html = read('../src/display.html');
  assert.match(html, /<div class="seg" id="dcSeat3dContent"><button type="button" data-content="sample" class="on"[^>]*>16:9 글자 견본<\/button><button type="button" data-content="report"[^>]*>보고서 16:9<\/button><button type="button" data-content="keynote"[^>]*>키노트 16:9<\/button><button type="button" data-content="dashboard"[^>]*>대시보드 16:9<\/button><button type="button" data-content="wide"[^>]*>와이드 32:9 이상<\/button><\/div>/);
  assert.match(html, /id="dcSlideJudge"/);
  assert.match(html, /<div class="seg" id="dcSeat3dJudge"><button type="button" data-judge="off" class="on">끔<\/button>/, '판정 표시는 처음에 끔');
  // 기술 자료 03: 글자 견본은 그대로, 장표면 장표 SVG
  assert.ok(FIGURES.ehSample().includes('class="tfSample tfOnScreen"'));
  for (const k of ['report', 'keynote', 'dashboard', 'wide']) {
    const s = FIGURES.ehSample(undefined, { content: k });
    assert.ok(s.includes('clip-path="url(#tfSlClip)"') && !s.includes('tfSample'), k);
    assert.ok(s.includes('좌석 값이 없어 판정은 그리지 않았습니다'), '예시 그림에는 좌석이 없다');
  }
});

test('⑥ 장표 문구는 예시 — 회사 · 브랜드 이름을 쓰지 않는다', () => {
  const all = SLIDE_KINDS.flatMap(k => slideLayout(k).els.filter(e => e.t === 'text').map(e => e.text)).join(' ');
  assert.doesNotMatch(all, /삼성|Samsung|서울영상|LG|현대/i);
});

test('⑦ 16:9 보다 가로로 긴 화면은 같은 장표를 좌우로 반복하고, 기술 자료 그림은 테두리 없이 깨끗하다 (DEC-295)', () => {
  assert.deepEqual(slideFit(1920, 1080).xs, [0]);
  assert.deepEqual(slideFit(1920, 1400).xs, [0], '세로로 긴 화면은 한 장');
  const wide = slideFit(5000, 1080);
  assert.deepEqual(wide.xs.map(Math.round), [-380, 1540, 3460], '가운데 한 장 + 좌우로 이어 붙임');
  assert.ok(wide.xs[0] <= 0 && wide.xs.at(-1) + SLIDE_W >= 5000, '화면 끝까지 채운다');
  const b = { screen: { w: 8640, h: 1620 }, seats: { near: 3000, far: 10000 } };
  const s = FIGURES.ehSample(b, { content: 'dashboard' });
  assert.equal((s.match(/scale\(/g) || []).length, 3, '장표 세 장');
  assert.doesNotMatch(s, /stroke-dasharray="14 9"|fill="none" stroke="#/, '판정 테두리 없음');
  assert.ok(s.includes('16:9 장표 · 좌우로 반복') && s.includes('가장 먼 자리 10.00 m 기준'));
});

test('⑧ 와이드 장표(32:9) — 32:9 화면은 한 장, 더 긴 화면은 반복, 좁은 화면은 가로를 채우고 글자는 그만큼 작게 판정 (DEC-297)', () => {
  assert.deepEqual(slideFit(3840, 1080, 3840).xs, [0]);
  assert.equal(slideFit(7680, 1080, 3840).xs.length, 3, '64:9 화면은 가운데 + 좌우');
  const n = slideFit(1920, 1080, 3840); assert.equal(n.s, 0.5); assert.ok(n.y > 0, '16:9 화면에서는 위아래가 남는다');
  // 같은 pt 라도 32:9 장표를 16:9 화면에 띄우면 장표 세로가 절반 → %EH 도 절반
  assert.ok(Math.abs(ptToEh(20, 1920, 1080, 32 / 9) - ptToEh(20, 1920, 1080) / 2) < 1e-9);
  assert.equal(ptToEh(20, 3840, 1080, 32 / 9), ptToEh(20, 3840, 1080), '32:9 화면에서는 두 장표의 글자 크기가 같다');
  const wideJ = judgeSlide(slideLayout('wide'), { d: 6000, screenW: 8640, screenH: 2430 });
  assert.ok(wideJ.count.ok + wideJ.count.edge + wideJ.count.no >= 40);
  const s = FIGURES.ehSample({ screen: { w: 8640, h: 2430 }, seats: { near: 3000, far: 9000 } }, { content: 'wide' });
  assert.ok(s.includes('32:9 장표') && !s.includes('좌우로 반복'));
});

// ── 와이드는 화면 비율만큼 늘어난다 · LED 설계 03 화면 콘텐츠 (DEC-311) ─────────────────────────
test('⑬ 와이드 장표 — 32:9 는 예전과 같고, 48:9 에서는 한 장으로 꽉 찬다', async () => {
  const { slideLayout: L, slideFit: F, WIDE_W, WIDE_MAX } = await import('../src/screen-slides.js');
  assert.deepEqual(L('wide', 32 / 9), L('wide'));                 // 32:9 · 비율 없음 = DEC-297 그대로
  assert.equal(L('wide', 16 / 9).w, WIDE_W);                       // 32:9 보다 좁은 화면은 32:9 장표
  const l48 = L('wide', 48 / 9);
  assert.equal(l48.w, 5760);
  assert.equal(F(5760, 1080, l48.w).xs.length, 1, '48:9 화면에 장표 한 장');
  assert.ok(l48.els.some(e => e.t === 'text' && e.text === '48:9 와이드 장표'));
  assert.ok(l48.els.filter(e => e.t === 'rect' && e.y === 140 && e.h === 210).length > 5, 'KPI 칸이 늘어난다');
  assert.ok(l48.els.every(e => e.t !== 'rect' || e.x + e.w <= 5760 + 1e-6), '장표 밖으로 나가는 상자 없음');
  assert.equal(L('wide', 100).w, WIDE_MAX);
  assert.deepEqual(L('report', 48 / 9), L('report'));               // 다른 장표는 16:9 그대로
});

test('⑭ LED 설계 03 — 화면 콘텐츠 선택칸 · 같은 장표 정의 · 기본은 없음', async () => {
  const { slideSvgMarkup } = await import('../src/screen-slides.js');
  const svg = slideSvgMarkup('wide', 48 / 9, 540);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="2880" height="540"/);
  assert.equal((svg.match(/<g transform=/g) || []).length, 1, '와이드 48:9 = 한 장');
  assert.equal((slideSvgMarkup('report', 48 / 9, 540).match(/<g transform=/g) || []).length, 3, '16:9 장표는 좌우로 이어 붙인다(48:9 = 3장)');
  assert.equal(slideSvgMarkup('sample', 2), null);
  const html = read('../src/index.html'), app = read('../src/app.js');
  assert.match(html, /<select class="pvSel" id="pvContentSel"[^>]*>\s*<option value="none" selected>/);
  for (const v of ['report', 'keynote', 'dashboard', 'wide']) assert.match(html, new RegExp(`<option value="${v}">`));
  assert.match(app, /let pvContent = 'none';/);
  assert.match(app, /slideSvgMarkup\(pvContent, aspect/);
  assert.match(app, /led3dImage\(\) \|\| led3dContentImage\(/, '직접 넣은 이미지가 먼저');
});

test('⑮ 16:9 글자 견본 — 이름과 16:9 판 그리기 (DEC-312)', async () => {
  const { CONTENT_LABEL: CL } = await import('../src/screen-slides.js');
  assert.equal(CL.sample, '16:9 글자 견본');
  assert.match(read('../src/theory.html'), /data-content="sample" class="on" aria-pressed="true">16:9 글자 견본<\/button>/);
  const d3 = read('../src/display-3d.js');
  assert.match(d3, /content === 'sample' \? sample169Canvas\(/);
  assert.match(d3, /screen: \{ \.\.\.spec\.screen, w: h \* R169 \}/, '16:9 판은 화면 세로에 맞춘다');
});

test('⑯ 비율 표기 — 모든 장표와 선택 버튼에 비율을 적는다 (DEC-314)', async () => {
  const { slideLayout: L, CONTENT_RATIO } = await import('../src/screen-slides.js');
  assert.deepEqual(CONTENT_RATIO, { sample: '16:9', report: '16:9', keynote: '16:9', dashboard: '16:9', wide: '32:9 이상' });
  for (const k of ['report', 'keynote', 'dashboard']) assert.ok(L(k).els.some(e => e.t === 'text' && e.text.startsWith('16:9 장표')), k);
  assert.ok(L('wide', 48 / 9).els.some(e => e.t === 'text' && e.text === '48:9 와이드 장표'));
  const th = read('../src/theory.html'), idx = read('../src/index.html');
  for (const t of ['16:9 글자 견본', '보고서 16:9', '키노트 16:9', '대시보드 16:9', '와이드 32:9 이상']) assert.ok(th.includes(`>${t}</button>`), t);
  for (const t of ['보고서 16:9', '키노트 16:9', '대시보드 16:9', '와이드 32:9 이상']) assert.ok(idx.includes(`>${t}</option>`), t);
});
