// display-3d.js — '디스플레이 계산기' 탭의 '자리에서 본 모습(3D)'. (DEC-221)
// ─────────────────────────────────────────────────────────────────────────────
// 그리기만 한다. 카메라 · 의자 · 화면 · 글자 시험판의 값은 display-views.js 의 seatViewSpec() 이 정하고,
//   여기서는 그 값을 Three.js 로 옮길 뿐이다. LED 설계 탭의 3D(render3d-gl.js)와 공간 디자인은 쓰지 않는다 —
//   저장소에 들어 있는 Three.js(src/vendor/three)만 불러온다. 단위: spec 은 mm, Three.js 장면은 m.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from './vendor/three/three.module.min.js';

const M = mm => mm / 1000;
const DEG = Math.PI / 180;
const FOV = 50;                                  // 세로 화각(°). 16:9 창에서 가로 약 80°
const LOOK = { yaw: 90, pitch: 55, step: 0.25 }; // 둘러보기 한계(°)와 끌기 감도(°/px)
// 장면 색 — 3D 그림 전용(도면 색은 display.css).
const COLOR = { bg: 0xe9ecef, floor: 0xcfc9bf, wall: 0xe4e7eb, front: 0xd9dde2, ceil: 0xd8dbe0,
  frame: 0x15181d, chair: 0x8fb3a0, viewer: 0x6f7782, hair: 0x3c3a39 };
// 이름표 색 — BDM 기준선의 밝은 화면 색과 같다(display.css 의 --bdm2 · --bdm25 · --bdm3 · --bdm4)
const LABEL = { bdm2: '#0B7A43', bdm25: '#1F5FC4', bdm3: '#D2470C', bdm4: '#7A808A' };

/**
 * 글자 시험판을 그린 캔버스 — 흰 바탕에 크기별로 한글 · 영문 두 줄. 작은 글자에서 큰 글자 순서(위 → 아래).
 *   한글은 '한' 의 실제 높이, 영문은 대문자 'H' 의 높이가 화면 세로의 %EH 가 되게 맞춘다.
 *   왼쪽 이름표는 BDM 기준선과 같은 색(밝은 바탕용)으로 '%EH' 와 'BDM ×배수' 를 적는다. (DEC-221 · DEC-223)
 */
const KO = '가나다라마바사아자차카타파하', EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function sampleCanvas(spec) {
  const { w, h } = spec.screen;
  const W = 2048, H = Math.max(256, Math.min(4096, Math.round(W * h / w)));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#F4F6F9'; g.fillRect(0, 0, W, H);
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const glyphH = (ch, weight) => {                 // font-size 100px 일 때 글자 높이(px)
    g.font = `${weight} 100px ${family}`;
    const m = g.measureText(ch);
    return (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || 72;
  };
  const koH = glyphH('한', 500), enH = glyphH('H', 500);
  const rows = [...spec.samples].reverse();        // 2% → 4%
  const total = rows.reduce((t, s) => t + (H * s.eh / 100) * 3.3, 0);
  const left = W * 0.17, right = W * 0.97;
  let y = Math.max(H * 0.06, (H - total) / 2);
  g.textBaseline = 'alphabetic';
  for (const s of rows) {
    const px = H * s.eh / 100, top = y;
    const line = (text, unit) => {                 // 화면 폭을 넘으면 글자 수를 줄인다(크기는 그대로)
      g.font = `500 ${(px * 100 / unit).toFixed(1)}px ${family}`;
      let t = text; while (t.length > 4 && g.measureText(t).width > right - left) t = t.slice(0, -1);
      return t;
    };
    g.fillStyle = '#2B2F36';
    y += px; g.fillText(line(KO, koH), left, y);
    y += px * 0.85; const en = line(EN, enH); y += px; g.fillText(en, left, y);
    // 이름표 — 두 줄 가운데 높이에
    const mid = (top + y) / 2, lab = Math.max(H * 0.032, px * 0.9);
    g.fillStyle = LABEL[s.id] || '#555';
    g.font = `700 ${lab.toFixed(1)}px ${family}`; g.fillText(`${s.eh}%`, W * 0.04, mid);
    g.font = `600 ${(lab * 0.6).toFixed(1)}px ${family}`; g.fillText(`BDM ×${s.eh * 2}`, W * 0.04, mid + lab * 0.85);
    y += px * 1.45;
  }
  return c;
}

/**
 * 앉은 관객(뒷모습). 치수는 spec.viewerBody(display-views.js 의 VIEWER3D, mm)를 따른다.
 * 몸통은 어깨 · 목 · 허리를 한 번에 잇는 옆선(단면 반지름)을 돌려 만든 매끈한 한 덩어리이고(LatheGeometry),
 *   앞뒤로 눌러 납작하게 한다. 머리 · 팔 · 다리를 더한다. 사람은 화면(−z) 쪽을 보고 의자 위에 앉는다.
 * 같은 모양을 여러 번 쓰므로 부위마다 InstancedMesh 하나로 그린다. (DEC-223)
 */
function viewerMeshes(viewers, v, ghost = false) {
  const g = new THREE.Group();
  const eye = viewers[0].eye, seat = M(v.seat), sh = M(eye - v.shoulderDrop), half = M(v.shoulderW) / 2;
  const T = Math.max(0.12, sh - seat);                       // 좌판에서 어깨까지
  const chin = M(eye + v.headLift - v.headH / 2) + 0.02;
  // 몸통 옆선: [반지름, 높이] — 엉덩이 → 허리 → 가슴 → 어깨 → 승모근 → 목
  const prof = [[0, seat], [0.17, seat], [0.185, seat + 0.1 * T], [0.165, seat + 0.45 * T], [0.185, seat + 0.75 * T],
    [half - 0.02, sh - 0.07], [half, sh - 0.035], [half - 0.025, sh - 0.005], [half - 0.07, sh + 0.012],
    [0.11, sh + 0.04], [0.062, sh + 0.07], [0.055, Math.max(sh + 0.08, chin)], [0, Math.max(sh + 0.08, chin)]];
  const body = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 32);
  // 반투명(ghost): 앞사람 뒤에 가려진 글자도 보이게 한다. 깊이는 그대로 써서 겹친 사람은 가장 앞 면만 옅게 보인다
  //   (깊이를 끄면 같은 줄의 머리가 겹겹이 쌓여 짙은 동심원처럼 보였다).
  const look3 = color => new THREE.MeshLambertMaterial(ghost ? { color, transparent: true, opacity: 0.22 } : { color });
  const cloth = look3(COLOR.viewer), hair = look3(COLOR.hair);
  const parts = [
    { geo: body, mat: cloth, place: (o, p) => { o.scale.set(1, 1, 0.58); o.position.set(M(p.x), 0, M(p.z) + 0.07); } },
    { geo: new THREE.SphereGeometry(0.5, 28, 20), mat: hair, place: (o, p) => {   // 머리: 뒤에서 보면 머리카락
      o.scale.set(M(v.headW), M(v.headH), M(v.headD)); o.position.set(M(p.x), M(eye + v.headLift), M(p.z) + 0.04);
    } },
  ];
  // 팔(위팔): 어깨에서 팔꿈치까지 몸 옆으로 내린다 · 다리: 허벅지는 화면 쪽으로, 정강이는 바닥으로
  const limb = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14);
  for (const side of [-1, 1]) {
    parts.push({ geo: limb(0.048, Math.max(0.05, Math.min(0.26, T * 0.55))), mat: cloth, place: (o, p) => {
      o.rotation.set(-0.25, 0, side * 0.08); o.position.set(M(p.x) + side * (half - 0.03), sh - 0.05 - Math.min(0.17, T * 0.32), M(p.z) + 0.03);
    } });
    parts.push({ geo: limb(0.07, 0.36), mat: cloth, place: (o, p) => {
      o.rotation.set(Math.PI / 2, 0, 0); o.position.set(M(p.x) + side * 0.1, seat + 0.08, M(p.z) - 0.16);
    } });
    parts.push({ geo: limb(0.05, Math.max(0.05, seat - 0.06)), mat: cloth, place: (o, p) => {
      o.position.set(M(p.x) + side * 0.1, seat / 2 + 0.02, M(p.z) - 0.37);
    } });
  }
  const o = new THREE.Object3D();
  for (const { geo, mat, place } of parts) {
    const mesh = new THREE.InstancedMesh(geo, mat, viewers.length);
    viewers.forEach((p, i) => { o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, p); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    g.add(mesh);
  }
  return g;
}

function disposeTree(obj) {
  obj.traverse(o => {
    o.geometry?.dispose();
    for (const mat of [].concat(o.material || [])) { mat.map?.dispose(); mat.dispose(); }
  });
}

/**
 * 3D 보기를 만든다. WebGL 을 쓸 수 없으면 host 에 안내 글을 넣고 ok:false 를 돌려준다.
 * @param {HTMLElement} host  캔버스를 넣을 칸
 * @returns {{ok:boolean, update:(spec:object)=>void, reset:()=>void, setPeople:(mode:string)=>void, tilt:(deg:number)=>void,
 *   getLook:()=>({yaw:number,hfov:number}|null), onLook:(fn:Function)=>void}}
 */
export function createSeatView(host) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  } catch {
    host.innerHTML = '<div class="dcSeat3dNo">이 브라우저에서는 3D 를 그릴 수 없습니다(WebGL 꺼짐).</div>';
    return { ok: false, update() {}, reset() {}, setPeople() {}, tilt() {}, getLook() { return null; }, onLook() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(COLOR.bg);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.1); sun.position.set(2, 5, 6); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.05, 200);
  const world = new THREE.Group(); scene.add(world);
  let base = null, look = { yaw: 0, pitch: 0 }, people = 'show', last = null, lookFn = null;
  // 지금 바라보는 방향(평면) — yaw: 화면 쪽(−z)이 0, 오른쪽(+x)으로 돌면 +(라디안) · hfov: 가로 화각(라디안). (DEC-235)
  const getLook = () => (base ? { yaw: base.yaw + look.yaw * DEG, hfov: 2 * Math.atan(Math.tan(FOV / 2 * DEG) * camera.aspect) } : null);

  const draw = () => {
    if (!base) return;
    const yaw = base.yaw + look.yaw * DEG, pitch = base.pitch + look.pitch * DEG;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(camera.position.clone().add(dir));
    renderer.render(scene, camera);
    lookFn?.(getLook());
  };
  const size = () => {
    const w = host.clientWidth || 640, h = Math.round(Math.min(560, w * 9 / 16));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h; camera.updateProjectionMatrix(); draw();
  };
  new ResizeObserver(size).observe(host);

  // 끌어서 둘러보기 — 고개를 돌리는 만큼만(좌우 ±90°, 위아래 ±55°).
  //   손가락(터치)으로는 좌우만 돌린다: 위아래로 밀면 브라우저가 페이지를 스크롤한다(CSS touch-action: pan-y).
  //   위아래 고개는 '위 보기 · 아래 보기' 버튼(tilt)으로 돌린다. 마우스는 지금처럼 모든 방향. (DEC-232)
  let drag = null;
  const el = renderer.domElement;
  const clampLook = () => {
    look.yaw = Math.max(-LOOK.yaw, Math.min(LOOK.yaw, look.yaw));
    look.pitch = Math.max(-LOOK.pitch, Math.min(LOOK.pitch, look.pitch));
  };
  el.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', ...look };
    if (!drag.touch) el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    look.yaw = drag.yaw - (e.clientX - drag.x) * LOOK.step * (drag.touch ? 1.4 : 1);
    if (!drag.touch) look.pitch = drag.pitch + (e.clientY - drag.y) * LOOK.step;
    clampLook(); draw();
  });
  const end = () => { drag = null; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);

  function update(spec) {
    last = spec;
    disposeTree(world); world.clear();
    if (!spec) { base = null; return; }
    const { room, screen } = spec, W = M(room.w), D = M(room.d), H = M(room.h);
    const plane = (w, h, color, side = THREE.FrontSide) =>
      new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ color, side }));
    const floor = plane(W, D, COLOR.floor); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, D / 2);
    // 천장은 위에서 오는 빛을 받지 않아 어둡게 나오므로 빛과 상관없는 재질로 칠한다
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: COLOR.ceil }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, D / 2);
    const front = plane(W, H, COLOR.front); front.position.set(0, H / 2, 0);
    const back = plane(W, H, COLOR.wall); back.rotation.y = Math.PI; back.position.set(0, H / 2, D);
    const left = plane(D, H, COLOR.wall); left.rotation.y = Math.PI / 2; left.position.set(-W / 2, H / 2, D / 2);
    const right = plane(D, H, COLOR.wall); right.rotation.y = -Math.PI / 2; right.position.set(W / 2, H / 2, D / 2);
    world.add(floor, ceil, front, back, left, right);
    // 화면 — 테두리 + 글자 시험판(빛을 받지 않는 재질: 실제 화면처럼 스스로 밝다)
    const sw = M(screen.w), sh = M(screen.h), sy = M(screen.bottom) + sh / 2;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.03, sh + 0.03, 0.05), new THREE.MeshLambertMaterial({ color: COLOR.frame }));
    frame.position.set(0, sy, 0.025);
    const tex = new THREE.CanvasTexture(sampleCanvas(spec));
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.set(0, sy, 0.052);
    world.add(frame, face);
    // 의자 — 고른 자리의 의자는 빼고(그 자리에 앉아 있으므로), 좌판 + 등받이
    const chairs = spec.chairs.filter(c => !c.own);
    if (chairs.length) {
      const mat = new THREE.MeshLambertMaterial({ color: COLOR.chair, transparent: true, opacity: 0.88 });
      const seatM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.05, 0.46), mat, chairs.length);
      const backM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.42, 0.04), mat, chairs.length);
      const o = new THREE.Object3D();
      chairs.forEach((c, i) => {
        o.position.set(M(c.x), 0.45, M(c.z)); o.updateMatrix(); seatM.setMatrixAt(i, o.matrix);
        o.position.set(M(c.x), 0.68, M(c.z) + 0.21); o.updateMatrix(); backM.setMatrixAt(i, o.matrix);
      });
      world.add(seatM, backM);
    }
    if (people !== 'hide' && spec.viewers?.length) {
      // 반투명일 때는 카메라에서 가까운 사람부터 그린다 — 깊이 검사로 뒤사람이 겹쳐 쌓이지 않는다
      const cam = spec.camera, dist = v => Math.hypot(v.x - cam.x, v.z - cam.z);
      const list = people === 'ghost' ? [...spec.viewers].sort((a, b) => dist(a) - dist(b)) : spec.viewers;
      world.add(viewerMeshes(list, spec.viewerBody, people === 'ghost'));
    }
    // 카메라 — 고른 자리의 앉은 눈높이에서 화면 가운데를 본다
    const cp = spec.camera, tg = spec.target;
    camera.position.set(M(cp.x), M(cp.y), M(cp.z));
    const dx = M(tg.x - cp.x), dy = M(tg.y - cp.y), dz = M(tg.z - cp.z);
    base = { yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
    size();
  }

  // 앉은 관객 표시 — 'show' 보임 · 'ghost' 반투명 · 'hide' 숨김. 시점(둘러본 방향)은 그대로 두고 장면만 다시 만든다
  function setPeople(mode) {
    people = ['show', 'ghost', 'hide'].includes(mode) ? mode : 'show';
    if (!last) return;
    const keep = look; update(last); look = keep; draw();
  }

  // 고개를 위아래로 deg 만큼 돌린다(버튼용). 한계 ±55° 안에서만.
  function tilt(deg) { look.pitch += deg; clampLook(); draw(); }

  return { ok: true, update, setPeople, tilt, getLook, onLook(fn) { lookFn = fn; }, reset() { look = { yaw: 0, pitch: 0 }; draw(); } };
}
