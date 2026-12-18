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
// 장면 색 — 3D 그림 전용(도면 색은 display.css). 글자 색은 BDM 기준선의 어두운 화면 색과 같다.
const COLOR = { bg: 0xe9ecef, floor: 0xcfc9bf, wall: 0xe4e7eb, front: 0xd9dde2, ceil: 0xd8dbe0,
  frame: 0x15181d, chair: 0x8fb3a0 };
const TEXT = { bdm2: '#5BE39A', bdm25: '#7DB2FF', bdm3: '#FF9259', bdm4: '#A3A8B0' };

/** 글자 시험판을 그린 캔버스 — 글자 높이(한글 '한' 의 실제 높이)가 화면 세로의 %EH 가 되게 맞춘다. */
function sampleCanvas(spec) {
  const { w, h } = spec.screen;
  const W = 2048, H = Math.max(256, Math.min(4096, Math.round(W * h / w)));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#101826'; g.fillRect(0, 0, W, H);
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  g.font = `700 100px ${family}`;
  const m = g.measureText('한');
  const glyph = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || 80;   // font-size 100px 일 때 글자 높이
  const left = W * 0.06;
  let y = H * 0.12;
  for (const s of spec.samples) {
    const px = H * s.eh / 100;                     // 목표 글자 높이(px)
    g.font = `700 ${(px * 100 / glyph).toFixed(1)}px ${family}`;
    g.fillStyle = TEXT[s.id] || '#fff';
    g.textBaseline = 'alphabetic';
    y += px;
    g.fillText(s.text, left, y);
    y += px * 1.1;
  }
  // 오른쪽 아래 막대그래프(분위기용) — 값은 의미가 없다
  const bx = W * 0.62, base = H * 0.9, bw = W * 0.05, top = H * 0.5;
  [0.45, 0.7, 0.55, 0.9, 0.65].forEach((v, i) => {
    g.fillStyle = Object.values(TEXT)[i % 4];
    g.fillRect(bx + i * bw * 1.45, base - (base - top) * v, bw, (base - top) * v);
  });
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(bx - W * 0.01, base, W * 0.36, Math.max(2, H * 0.004));
  return c;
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
 * @returns {{ok:boolean, update:(spec:object)=>void, reset:()=>void}}
 */
export function createSeatView(host) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  } catch {
    host.innerHTML = '<div class="dcSeat3dNo">이 브라우저에서는 3D 를 그릴 수 없습니다(WebGL 꺼짐).</div>';
    return { ok: false, update() {}, reset() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(COLOR.bg);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.1); sun.position.set(2, 5, 6); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.05, 200);
  const world = new THREE.Group(); scene.add(world);
  let base = null, look = { yaw: 0, pitch: 0 };

  const draw = () => {
    if (!base) return;
    const yaw = base.yaw + look.yaw * DEG, pitch = base.pitch + look.pitch * DEG;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(camera.position.clone().add(dir));
    renderer.render(scene, camera);
  };
  const size = () => {
    const w = host.clientWidth || 640, h = Math.round(Math.min(560, w * 9 / 16));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h; camera.updateProjectionMatrix(); draw();
  };
  new ResizeObserver(size).observe(host);

  // 끌어서 둘러보기 — 고개를 돌리는 만큼만(좌우 ±90°, 위아래 ±55°)
  let drag = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, ...look }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    look.yaw = Math.max(-LOOK.yaw, Math.min(LOOK.yaw, drag.yaw - (e.clientX - drag.x) * LOOK.step));
    look.pitch = Math.max(-LOOK.pitch, Math.min(LOOK.pitch, drag.pitch + (e.clientY - drag.y) * LOOK.step));
    draw();
  });
  const end = () => { drag = null; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);

  function update(spec) {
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
    const chairs = spec.chairs.filter(c => !(Math.abs(c.x - spec.camera.x) < 350 && Math.abs(c.z - spec.camera.z) < 500));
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
    // 카메라 — 고른 자리의 앉은 눈높이에서 화면 가운데를 본다
    const cp = spec.camera, tg = spec.target;
    camera.position.set(M(cp.x), M(cp.y), M(cp.z));
    const dx = M(tg.x - cp.x), dy = M(tg.y - cp.y), dz = M(tg.z - cp.z);
    base = { yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
    size();
  }

  return { ok: true, update, reset() { look = { yaw: 0, pitch: 0 }; draw(); } };
}
