// color-ratio.mjs — 화면의 색 비율(바탕 · 보조 · 포인트 · 상태)을 잰다. (DEC-206, docs/DESIGN.md)
// ─────────────────────────────────────────────────────────────────────────────
// QA 전용이다. `npm test` 는 이 파일을 돌리지 않는다(Playwright 는 개발용 도구).
//
// 쓰는 법
//   node qa/color-ratio.mjs --port 5180 --page display.html            # 첫 화면(1440×900)과 전체 페이지
//   node qa/color-ratio.mjs --port 5180 --page index.html --shot /tmp/x # 찍은 그림도 저장
//
// 기준 화면은 **첫 화면 1440×900 · 밝은 화면**이다. 전체 페이지 값은 참고로 함께 낸다.
// ─────────────────────────────────────────────────────────────────────────────
import { createRequire } from 'node:module';
import { colorRole, tallyRoles, judgeRoles, ROLE_TARGETS } from './color-roles.js';

const CHROME = process.env.QA_CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
function loadPlaywright() {
  const require = createRequire(import.meta.url);
  for (const c of [process.env.QA_PLAYWRIGHT, 'playwright', '/opt/node22/lib/node_modules/playwright'].filter(Boolean)) {
    try { return require(c); } catch { /* 다음 후보 */ }
  }
  throw new Error('Playwright 를 찾지 못했다. QA_PLAYWRIGHT 로 경로를 알려 달라.');
}
const arg = (name, d) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : d; };
const port = Number(arg('--port', 5180)), pageName = arg('--page', 'display.html'), shot = arg('--shot', null);

const { chromium } = loadPlaywright();
const browser = await chromium.launch({ executablePath: CHROME });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
const page = await ctx.newPage();
await page.goto(`http://localhost:${port}/${pageName}`, { waitUntil: 'networkidle' });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* 비공개 창 */ } });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1200);

const probe = await ctx.newPage();
async function measure(buf) {
  const src = `(${tallyRoles.toString().replace('colorRole(', '(' + colorRole.toString() + ')(')})`;
  return probe.evaluate(async ([b64, fn]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const k = Math.min(1, 720 / img.width), w = Math.round(img.width * k), h = Math.round(img.height * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, w, h);
    return (0, eval)(fn)(cx.getImageData(0, 0, w, h).data);
  }, [buf.toString('base64'), src]);
}
const line = (name, p) => {
  const j = judgeRoles(p), mark = k => (j[k] ? '○' : '×');
  return `${name.padEnd(10)} 바탕 ${String(p.base).padStart(5)}% ${mark('base')} · 보조 ${String(p.secondary).padStart(5)}% ${mark('secondary')}`
    + ` · 포인트 ${String(p.accent).padStart(4)}% ${mark('accent')} · 상태 ${String(p.status).padStart(4)}% ${mark('status')}`;
};
const fold = await page.screenshot({ path: shot ? `${shot}-fold.png` : undefined });
const full = await page.screenshot({ fullPage: true, path: shot ? `${shot}-full.png` : undefined });
const pf = await measure(fold), pa = await measure(full);
console.log(`${pageName} · 목표 바탕 ${ROLE_TARGETS.base.join('~')} · 보조 ${ROLE_TARGETS.secondary.join('~')} · 포인트 ${ROLE_TARGETS.accent.join('~')} · 상태 ≤ ${ROLE_TARGETS.status[1]}`);
console.log(line('첫 화면', pf));
console.log(line('전체(참고)', pa));
console.log(JSON.stringify({ page: pageName, fold: pf, full: pa, ok: judgeRoles(pf).ok }));
await browser.close();
