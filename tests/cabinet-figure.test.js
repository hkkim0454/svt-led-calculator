// cabinet-figure.test.js — 제품 정보 팝업의 LED 캐비닛 치수 그림(DEC-331).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cabinetFigure, CAB_SCALE, PITCH_ZOOM } from '../src/cabinet-figure.js';
import { MODELS } from '../src/models.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const byId = id => MODELS.find(m => m.id === id);
const cab = s => { const m = s.match(/class="cfCab"[^>]*width="([\d.]+)" height="([\d.]+)"/); return [Number(m[1]), Number(m[2])]; };

test('모든 LED 모델 — 이름 · 가로 · 세로 · 대각 · 피치 · 해상도를 모델 데이터 그대로 적는다', () => {
  for (const m of MODELS) {
    const s = cabinetFigure(m), mm = v => v.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
    assert.equal((s.match(/<svg /g) || []).length, 2, m.id);          // 넓은 칸용 · 좁은 칸용
    for (const t of [`${m.name} 캐비닛 1장`, `가로 ${mm(m.cabW)} mm`, `세로 ${mm(m.cabH)} mm`,
      `대각 ${(Math.hypot(m.cabW, m.cabH) / 25.4).toFixed(1)}인치`, `피치 ${m.pitch} mm`, `${m.resW} × ${m.resH} px`]) assert.ok(s.includes(`>${t}<`), `${m.id}: ${t}`);
    assert.doesNotMatch(s, /NaN|undefined|null/, m.id);
  }
});

test('같은 배율 — 캐비닛 크기 차이가 그림에도 그대로 보인다', () => {
  for (const id of ['MP012F', 'IF015RM', 'MM012FS']) {
    const m = byId(id), [w, h] = cab(cabinetFigure(m));
    assert.ok(Math.abs(w - m.cabW * CAB_SCALE) < 0.02 && Math.abs(h - m.cabH * CAB_SCALE) < 0.02, id);
  }
});

test('크기가 같은 MPF 세 모델은 확대 원의 점 간격으로 구별된다', () => {
  const gap = id => {
    const xs = [...cabinetFigure(byId(id)).match(/class="cfDots"[^>]*>(.*?)<\/g>/)[1].matchAll(/cx="([\d.]+)"/g)].map(m => Number(m[1]));
    const u = [...new Set(xs)].sort((a, b) => a - b); return u[1] - u[0];
  };
  for (const id of ['MP008F', 'MP012F', 'MP016F']) assert.ok(Math.abs(gap(id) - byId(id).pitch * PITCH_ZOOM.perMm) < 0.03, id);
});

test('없는 값은 지어내지 않는다', () => {
  assert.doesNotMatch(cabinetFigure({ name: 'X', cabW: 600, cabH: 300 }), /피치|px|cfZoom/);
  assert.match(cabinetFigure({ name: 'X' }), /치수 자료가 없습니다/);
  assert.match(cabinetFigure({ name: '<b>', cabW: 600, cabH: 300 }), /&lt;b&gt; 캐비닛/);
});

test('앱 연결 — 스펙 탭은 치수 그림, 제품 사진은 이미지 탭에 남는다', () => {
  const app = src('app.js');
  assert.match(app, /<div class="pdGrid"><div class="pdVisual">\$\{cabinetFigure\(m\)\}<\/div>/);
  assert.match(app, /<div class="pdGallery">\$\{d\.images\.map/);
  assert.match(src('styles.css'), /@container \(min-width:440px\)\{\.cabFig\.wide\{display:block\}\.cabFig\.narrow\{display:none\}\}/);
});
