// gl-model.js — 계산 결과(mm) → Three.js 씬이 쓸 값(unit). 순수 함수. DOM·Three.js 없음.
// ─────────────────────────────────────────────────────────────────────────────
// 여기서는 **아무것도 새로 계산하지 않는다.** engine.js(LED 배열·크기)와
// room-presets.js(가구 배치)가 이미 낸 값을 단위만 바꿔 담는다.
// 이 파일을 따로 둔 이유는 하나 — Three.js 없이 `npm test`(Node)로 검증할 수 있게 하기 위해서다.
// 실제 그리기는 render3d-gl.js.
// ─────────────────────────────────────────────────────────────────────────────

// ── 단위 ────────────────────────────────────────────────────────────────────
// 계산기의 모든 길이는 mm다. Three.js는 1 단위가 1 m일 때 조명·카메라 기본값이 가장 잘 맞는다.
// 그래서 씬에 넣기 직전에 딱 한 번 여기서 바꾼다. 씬 안에서는 mm를 쓰지 않는다.
import { floorFinishFor, moodFor } from './materials.js?v=618';
import { DEFAULT_RENDER_MODE } from './render-mode.js?v=618';

import { cameraPlanForDesign } from './design-camera.js?v=618';
import { controlWallPlan, wantsControlWalls, ACOUSTIC_WALL_SIDE } from './control-walls.js?v=618';

export const MM_PER_UNIT = 1000;                          // 1000 mm = 1 unit (= 1 m)
export const u = mm => (Number(mm) || 0) / MM_PER_UNIT;   // mm → unit
export const toMm = units => (Number(units) || 0) * MM_PER_UNIT;   // unit → mm (되돌리기용)

// ── 카메라 상수 ─────────────────────────────────────────────────────────────
// 기존 3D 뷰의 카메라 언어(DEC-059·DEC-060)를 잇는다 — '미니어처를 내려다보는' 느낌이 아니라
// '실제 공간 안에서 조금 높은 사람 시점'.
export const EYE_MM = 2350;        // 카메라 눈높이(바닥에서 mm)
export const LOOK_MM = 1250;       // 바라보는 높이 — 눈높이보다 낮아 바닥이 화면에 들어온다
export const START_YAW_DEG = 21;   // 처음 서는 각도(우측 코너). OrbitControls로 자유롭게 돌릴 수 있다.

// 화각. 기존 Canvas 뷰(33°)는 카메라가 방 '밖'에 서는 그림이라 좁아도 됐다.
//   실내 시점은 카메라가 방 안에 갇히므로(뒷벽보다 뒤로 못 감) 좁은 화각이면 LED만 꽉 찬다.
//   40°면 10 m 방에서 가로 약 8 m가 들어와 벽·바닥·무대가 함께 읽힌다.
export const FOV_DEG = 40;

// LED를 담을 때 두는 여유 — 세로 2.6배, 가로 2.2배 크기로 담는다.
//   LED가 주인공이되 방이 함께 읽히는 비율.
export const LED_FIT = Object.freeze({ w: 2.2, h: 2.6 });

/**
 * LED가 화면에 알맞게 들어오는 카메라 거리(unit).
 *   Reference A는 '방 안에서 LED를 바라보는' 실내 시점이다. 그래서 방 크기가 아니라
 *   **LED 크기**로 거리를 정하고, 방보다 뒤로 물러나지 않게 깊이로 제한한다.
 *   (방 크기로 거리를 잡으면 깊은 강당에서 카메라가 뒷벽 밖으로 나가 버린다.)
 *
 * @param led     LED 크기(unit) — { w, h }
 * @param roomD   방 깊이(unit)
 * @param aspect  화면 가로/세로비
 * @returns 카메라가 설 거리(unit). 항상 방 안에 남는다.
 */
export function viewDistance(led, roomD, aspect = 16 / 9) {
  const vFov = FOV_DEG * Math.PI / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.3, aspect));
  const need = Math.max(
    (led.h * LED_FIT.h / 2) / Math.tan(vFov / 2),
    (led.w * LED_FIT.w / 2) / Math.tan(hFov / 2),
  );
  // 카메라는 방 안에 남는다(뒷벽에서 0.4 m 앞까지). 아주 작은 방에서도 최소 2 m는 떨어진다.
  return Math.max(2, Math.min(need, Math.max(2, roomD - 0.4)));
}

/**
 * 화면(app.js)이 넘겨준 계산 결과를 Three.js가 쓸 수 있는 형태(unit)로 바꾼다.
 * 여기서 **읽기만** 한다 — 어떤 값도 새로 계산하지 않는다.
 *
 * @param space {W,H,D}                              공간 가로·세로·깊이(mm)
 * @param led   {w,h,marginW,mount,cols,rows,depth}  engine 결과의 LED 실제 크기(mm)
 * @param items room-presets의 배치 결과(STEP 1에서는 무대만 읽는다)
 * @returns { room, led, stage }  전부 unit
 */
/**
 * 배치 조각들을 합친 바닥 발자국(단위 m). 조각이 여럿이면 **전부 감싸는** 사각형이다.
 * 해당하는 조각이 없으면 null — 그러면 카메라 계획도 그 항목을 답하지 않는다(모르면 모른다고 한다).
 *
 * **놓인 방향(rotY)을 반영한다.** 90°·270°로 세운 조각은 가로·세로가 뒤바뀐다 —
 *   반영하지 않으면 세로로 세운 보트형·사각형 테이블의 발자국이 90° 틀어진 채 나온다
 *   (가로 배치는 전부 rotY = 0 이라 예전과 값이 **완전히 같다**).
 */
function footprintOf(items, match) {
  const t = (items || []).filter(i => i && match(i)
    && i.w > 0 && i.d > 0 && Number.isFinite(i.x) && Number.isFinite(i.z));
  if (!t.length) return null;
  // 세워 놓은 조각은 화면에서 차지하는 가로·세로가 서로 바뀐다.
  const box = i => {
    const turned = Math.round(Math.abs(((i.rotY || 0) % 180 + 180) % 180)) === 90;
    return { w: turned ? i.d : i.w, d: turned ? i.w : i.d };
  };
  return Object.freeze({
    x0: u(Math.min(...t.map(i => i.x - box(i).w / 2))), x1: u(Math.max(...t.map(i => i.x + box(i).w / 2))),
    z0: u(Math.min(...t.map(i => i.z - box(i).d / 2))), z1: u(Math.max(...t.map(i => i.z + box(i).d / 2))),
  });
}

/** 테이블 조각들의 바닥 발자국. */
function tableFootprint(items) {
  return footprintOf(items, i => i.type === 'table');
}

/**
 * 카메라가 '무엇이 화면에 남는가'를 판단할 때 쓰는 **범위 묶음**(단위 m).
 *   seats    의자들이 깔린 범위 — 좌석 밀도가 화면에 읽히는가(대회의실 §13)
 *   monitors 개인 모니터 줄 범위 — 같은 목적
 *   prompter 중앙 프롬프터 한 점 {x, z} — 화면에 남는가(§14)
 * 없는 항목은 null이다. **배치·형상은 전혀 건드리지 않고 읽기만 한다.**
 */
function framingFields(items) {
  const one = (items || []).find(i => i && i.type === 'prompter'
    && Number.isFinite(i.x) && Number.isFinite(i.z));
  const seats = (items || []).filter(i => i && i.type === 'chair'
    && Number.isFinite(i.x) && Number.isFinite(i.z));
  // 테이블 **조각 하나하나**의 사각형(단위 m). 감싸는 상자 하나로는 U자 가운데의 **빈 곳**까지
  //   테이블로 세어 버린다 — 실제로 화면에 상판이 얼마나 남는지 재려면 조각이 필요하다.
  const parts = (items || []).filter(i => i && i.type === 'table'
    && i.w > 0 && i.d > 0 && Number.isFinite(i.x) && Number.isFinite(i.z)).map(i => {
    const turned = Math.round(Math.abs(((i.rotY || 0) % 180 + 180) % 180)) === 90;
    const w = turned ? i.d : i.w, d = turned ? i.w : i.d;
    return Object.freeze({ x0: u(i.x - w / 2), x1: u(i.x + w / 2), z0: u(i.z - d / 2), z1: u(i.z + d / 2) });
  });
  const pts = type => Object.freeze((items || []).filter(i => i && i.type === type
    && Number.isFinite(i.x) && Number.isFinite(i.z))
    .map(i => Object.freeze({ x: u(i.x), z: u(i.z) })));
  return Object.freeze({
    tableParts: parts.length ? Object.freeze(parts) : null,
    seatPoints: pts('chair').length ? pts('chair') : null,
    monitorPoints: pts('monitor').length ? pts('monitor') : null,
    seats: seats.length ? Object.freeze({
      x0: u(Math.min(...seats.map(i => i.x))), x1: u(Math.max(...seats.map(i => i.x))),
      z0: u(Math.min(...seats.map(i => i.z))), z1: u(Math.max(...seats.map(i => i.z))),
      count: seats.length,
    }) : null,
    // 개인 모니터는 w·d를 들고 다니지 않는다(자산이 크기를 안다) — 중심점으로 감싼다.
    monitors: pointBounds(items, 'monitor'),
    // 교육용 책상 배열의 범위(PHASE 7-b). 교육장은 **작업면이 곧 내용물**이라, 의자만 보면
    //   구도가 뒤로 밀린다(의자는 책상보다 750mm 뒤에 있다). 책상은 w·d 를 들고 다니므로
    //   실제 폭까지 감싼다. `desk` 항목은 강의실 배치에만 있어 다른 공간은 null 그대로다.
    desks: (() => {
      const d = (items || []).filter(i => i && i.type === 'desk'
        && i.w > 0 && i.d > 0 && Number.isFinite(i.x) && Number.isFinite(i.z));
      if (!d.length) return null;
      return Object.freeze({
        x0: u(Math.min(...d.map(i => i.x - i.w / 2))), x1: u(Math.max(...d.map(i => i.x + i.w / 2))),
        z0: u(Math.min(...d.map(i => i.z - i.d / 2))), z1: u(Math.max(...d.map(i => i.z + i.d / 2))),
        count: d.length,
      });
    })(),
    // 상황실 콘솔 배열의 범위(PHASE 5-d.4). 카메라가 '어디까지 물러설지'를 여기서 읽는다.
    //   콘솔은 w·d를 들고 다니므로 실제 폭까지 감싼다 — 중심점만 쓰면 맨 뒷줄이 잘린다.
    consoles: (() => {
      const c = (items || []).filter(i => i && i.type === 'console'
        && i.w > 0 && i.d > 0 && Number.isFinite(i.x) && Number.isFinite(i.z));
      if (!c.length) return null;
      return Object.freeze({
        x0: u(Math.min(...c.map(i => i.x - i.w / 2))), x1: u(Math.max(...c.map(i => i.x + i.w / 2))),
        z0: u(Math.min(...c.map(i => i.z - i.d / 2))), z1: u(Math.max(...c.map(i => i.z + i.d / 2))),
        count: c.length,
      });
    })(),
    // 아이디에이션 구역의 범위(PHASE 8-2b). 이 방은 줄·열이 없고 **구역**으로 흩어져 있어서,
    //   카메라가 '어디까지 담아야 하는지'를 구역 단위로 알아야 한다. 협업 구역(낮은 테이블 +
    //   라운지 의자)과 하이 테이블 구역(테이블 + 스툴)을 따로 감싼다 — 둘을 한 상자로 묶으면
    //   가운데 빈 바닥까지 내용물로 세어 카메라가 필요 이상으로 물러선다.
    //   `highTable` 등은 아이디에이션 배치에만 있어 다른 공간은 null 그대로다.
    ideationZones: (() => {
      const 묶음 = types => {
        const g = (items || []).filter(i => i && types.includes(i.type)
          && Number.isFinite(i.x) && Number.isFinite(i.z));
        if (!g.length) return null;
        // 의자·스툴은 w·d 를 들고 다니지 않는다(자산이 크기를 안다) — 중심점으로 감싼다.
        const half = i => (i.w > 0 && i.d > 0 ? [i.w / 2, i.d / 2] : [0, 0]);
        return Object.freeze({
          x0: u(Math.min(...g.map(i => i.x - half(i)[0]))), x1: u(Math.max(...g.map(i => i.x + half(i)[0]))),
          z0: u(Math.min(...g.map(i => i.z - half(i)[1]))), z1: u(Math.max(...g.map(i => i.z + half(i)[1]))),
          count: g.length,
        });
      };
      // 구역이 **몇 덩이로 흩어져 있는지**도 알려 준다. 협업 테이블은 방마다 두 덩이로
      //   떨어져 놓이는데, 둘을 한 상자로만 알면 카메라가 '가까운 쪽'을 고를 수 없다.
      const 자리 = type => {
        const g = (items || []).filter(i => i && i.type === type
          && Number.isFinite(i.x) && Number.isFinite(i.z));
        return g.length ? Object.freeze(g.map(i => Object.freeze({ x: u(i.x), z: u(i.z) }))) : null;
      };
      const collab = 묶음(['collabTable', 'lounge']);
      const high = 묶음(['highTable', 'stool']);
      if (!collab && !high) return null;
      return Object.freeze({ collab, high,
        collabSpots: 자리('collabTable'), highSpots: 자리('highTable') });
    })(),
    // 강당 객석의 범위(PHASE 9-d.2). 강당은 **줄이 곧 깊이**라, 카메라가 '몇 번째 줄 뒤에
    //   설지'를 정하려면 줄마다의 깊이와 줄 간격을 알아야 한다. 앞의 공간들처럼 감싸는 상자
    //   하나만 주면 카메라가 설 수 있는 자리가 뒷벽 하나뿐이라 화면이 오늘처럼 굳는다.
    //   `seat` 항목은 강당 배치에만 있어 다른 공간은 null 그대로다.
    //   **배치를 여기서 정하지 않는다.** 이미 놓인 좌석과 단을 읽어 옮겨 적을 뿐이다.
    auditorium: (() => {
      const st = (items || []).filter(i => i && i.type === 'seat'
        && Number.isFinite(i.x) && Number.isFinite(i.z));
      if (!st.length) return null;
      const 값들 = arr => Array.from(new Set(arr)).sort((a, b) => a - b);
      const xs = 값들(st.map(i => i.x)), zs = 값들(st.map(i => i.z));
      const 최소간격 = list => (list.length > 1
        ? Math.min(...list.slice(1).map((v, i) => v - list[i])) : 0);
      const pitchX = 최소간격(xs), pitchZ = 최소간격(zs);
      // 객석 단 — 각 단은 그 단의 첫 줄 앞에서 맨 뒤까지 깔린 상자다(겹쳐 쌓인다).
      //   어느 깊이의 바닥 높이인지는 그 깊이를 덮는 단 가운데 **가장 높은 것**이 정한다.
      const risers = (items || []).filter(i => i && i.type === 'riser' && i.variant === 'auditorium'
        && i.d > 0 && Number.isFinite(i.z))
        .map(i => Object.freeze({ z0: u(i.z - i.d / 2), z1: u(i.z + i.d / 2), h: u(i.h || 0) }))
        .sort((a, b) => a.z0 - b.z0);
      return Object.freeze({
        x0: u(xs[0]), x1: u(xs[xs.length - 1]), z0: u(zs[0]), z1: u(zs[zs.length - 1]),
        rowZ: Object.freeze(zs.map(u)), pitchX: u(pitchX), pitchZ: u(pitchZ),
        risers: risers.length ? Object.freeze(risers) : null,
        rows: zs.length, perRow: xs.length, count: st.length,
      });
    })(),
    prompter: one ? Object.freeze({ x: u(one.x), z: u(one.z) }) : null,
  });
}

/** 크기를 들고 다니지 않는 조각들(개인 모니터 등)의 중심점만으로 만든 범위. */
function pointBounds(items, type) {
  const t = (items || []).filter(i => i && i.type === type
    && Number.isFinite(i.x) && Number.isFinite(i.z));
  if (!t.length) return null;
  return Object.freeze({
    x0: u(Math.min(...t.map(i => i.x))), x1: u(Math.max(...t.map(i => i.x))),
    z0: u(Math.min(...t.map(i => i.z))), z1: u(Math.max(...t.map(i => i.z))),
    count: t.length,
  });
}

/**
 * 방 안에 따로 서는 칸막이(유리 파티션). **자리와 치수는 여기서 정하지 않는다** —
 *   순수 계획 모듈(control-walls.js)이 mm로 내 준 값을 단위만 바꿔 담는다.
 *   상황실이 아니거나 세울 자리가 없으면 빈 목록이다(= 예전과 똑같이 아무것도 안 그린다).
 */
function partitionsOf(space, design, items) {
  const plan = controlWallPlan({ W: space.W, D: space.D, H: space.H, design, items });
  return Object.freeze((plan.partitions || []).map(p => Object.freeze({
    id: p.id, role: p.role, material: p.material, finishRole: p.finishRole || null, axis: p.axis,
    x: u(p.x), y: u(p.y), z: u(p.z), w: u(p.w), d: u(p.d), h: u(p.h),
  })));
}

export function buildGLModel({ space, led, items, show, person, roomType, design, sideMonitors, ledImage, renderMode }) {
  // 벽 두께는 '방 바깥쪽'으로 붙인다 — 안쪽 치수(W×H×D)는 계산값 그대로여야 한다.
  const room = {
    W: u(space.W), H: u(space.H), D: u(space.D),
    wallThk: u(clamp(Number(space.wallThk) || 0, 0, 600)),
    // 앞벽(LED 벽) 두께 — 옆벽과 따로 정한다(오너 2026-10-02). 주지 않으면 옆벽과 같다.
    wallThkFront: u(clamp(Number(space.wallThkFront ?? space.wallThk) || 0, 0, 600)),
  };
  const stageItem = (items || []).find(it => it && it.type === 'stage');
  return {
    room,
    // 사람(축척 비교) — 화면이 고른 인물·키·자리를 그대로 받는다(여기서 위치를 정하지 않는다).
    person: person || null,
    // 표시 토글(치수·바닥 격자·포인트 벽). 화면 상태를 그대로 받는다.
    show: {
      dims: show?.dims !== false,
      grid: show?.grid !== false,
      accentWall: show?.accentWall !== false,
      // 천장 — 꺼 두면 실내 시점에서도 감춘다(켜도 아이소·평면도에는 생기지 않는다).
      ceiling: show?.ceiling !== false,
      // 좌석 · 책상(테이블) — 꺼 두면 그림에서만 뺀다. 배치·좌석 수·카메라 구도는 그대로다(오너 2026-10-01).
      seats: show?.seats !== false,
      desks: show?.desks !== false,
      // 벽 4면을 각각 켜고 끈다. 기본은 LED 벽 + 왼쪽 벽 2면만 —
      //   카메라 쪽 벽이 없어야 방 안이 들여다보인다(컷어웨이).
      //   적지 않은 면은 그 공간의 기본값(defaultWalls)을 따른다.
      walls: (() => {
        const d = defaultWalls(design || null), w = show?.walls || {};
        const pick = k => (typeof w[k] === 'boolean' ? w[k] : d[k]);
        return { front: pick('front'), back: pick('back'), left: pick('left'), right: pick('right') };
      })(),
    },
    // 바닥 마감 — 공간 타입이 정한다(강의실만 비닐, 나머지는 카펫).
    //   재질 수치는 materials.js에 있고 여기서는 '어떤 마감인지'만 고른다.
    // 표현 방식(심플/실사) — 형상·치수는 그대로이고 빛과 재질만 달라진다.
    renderMode: renderMode || DEFAULT_RENDER_MODE,
    finish: { floor: floorFinishFor(roomType), mood: moodFor(roomType) },
    // 공간 디자인 id — 가구를 고를 때만 쓴다(PHASE 2-a). 여기서 정하지 않고 화면이 준 값을 나른다.
    design: design || null,
    // LED 옆 보조 모니터 — 화면이 계산해 넘긴 값을 unit으로만 바꾼다(여기서 자리를 정하지 않는다).
    sideMonitors: (sideMonitors || []).map(mn => ({
      side: mn.side, inches: mn.inches,
      x: u(mn.x), y: u(mn.y), w: u(mn.w), h: u(mn.h),
      panelW: u(mn.panelW), panelH: u(mn.panelH), depth: u(mn.depth),
    })),
    // 배치 목록은 mm 그대로 들고 간다 — 가구를 세우는 쪽(furniture-gl.js)에서 환산한다.
    //   여기서 미리 바꾸면 room-presets 결과와 대조하기 어려워진다.
    items: items || [],
    // 테이블 조각들을 합친 **바닥 발자국**(단위 m). 카메라 계획이 '테이블이 화면 아래로
    //   잘리지 않고 남는가'를 판단하는 데만 쓴다(design-camera.js). 배치·형상은 건드리지 않는다.
    //   테이블이 없는 공간(강당 등)이면 null.
    table: tableFootprint(items),
    // 좌석·개인 모니터·프롬프터의 범위. **카메라 구도 판단 전용**이다(design-camera.js).
    //   배치·형상·수량을 바꾸지 않는다 — 이미 놓인 것을 감싸기만 한다.
    fields: framingFields(items),
    led: {
      x: u(led.marginW),          // 왼쪽 벽 ~ LED 왼쪽 끝
      y: u(led.mount),            // 바닥 ~ LED 아래(하단 높이)
      w: u(led.w), h: u(led.h),   // LED 실제 가로·세로
      depth: u(led.depth || 60),  // 벽에서 튀어나온 캐비닛 깊이
      // 화면에 넣은 이미지(있으면). 픽셀 데이터라 단위 변환 대상이 아니다 — 그대로 들고 간다.
      image: ledImage || null,
      cols: Math.max(1, Math.round(led.cols) || 1),   // 캐비닛 열 · 행 — LED 화면의 이음선을 그린다(DEC-326)
      rows: Math.max(1, Math.round(led.rows) || 1),
      // 사이니지(단독형 · 비디오월)이면 true — 렌더러가 캐비닛 이음선 없이 예전 화면을 그린다(DEC-326).
      signage: !!led.signage,
      // 화면 사이 이음선(LED 왼쪽 끝에서 잰 가로 위치) — 단독형 사이니지를 여러 대 붙였을 때만 있다(DEC-202).
      //   비어 있으면 렌더러가 아무것도 더 그리지 않는다(LED · 비디오월 · 단독형 1대는 지금과 같다).
      seams: Object.freeze((led.seams || []).map(u)),
      // 크기가 다른 사이니지를 한 줄에 놓았을 때 화면마다 자리 · 크기(묶음 왼쪽 아래 기준, DEC-204).
      //   비어 있으면 렌더러가 지금처럼 상자 하나로 그린다.
      units: Object.freeze((led.units || []).map(un => Object.freeze({ x: u(un.x), y: u(un.y), w: u(un.w), h: u(un.h) }))),
    },
    // 방 안에 따로 서는 칸막이. 방 껍데기(벽)를 대신하지 않는다 — 벽 토글과 무관하다.
    partitions: partitionsOf(space, design || null, items),
    // 포인트(마감) 벽이 붙는 옆벽 — 'left' | 'right'. 렌더러는 이 값만 본다.
    accentSide: featureWallSide(design || null),
    // 벽에 붙은 기둥(바닥~천장). 자리·크기는 columnBoxes 가 mm 로 정하고 여기서는 단위만 바꾼다.
    columns: columnBoxes(space.columns, space).map(c => Object.freeze({
      wall: c.wall, x: u(c.x), z: u(c.z), w: u(c.w), d: u(c.d), h: room.H,
    })),
    stage: stageItem ? {
      x: u(stageItem.x), z: u(stageItem.z),
      w: u(stageItem.w), d: u(stageItem.d), h: u(stageItem.h || 280),
      // 무대 계단 켜기·끄기(공간 옵션 '무대 계단'). 빠뜨리면 렌더러가 늘 계단을 세운다.
      step: stageItem.step !== false,
    } : null,
  };
}

// ── 카메라 프리셋 ───────────────────────────────────────────────────────────
// 하나의 Scene을 여러 각도에서 본다 — 방을 새로 만들지 않는다. 카메라만 옮긴다.
//
//   interior  실내 시점. 관람자가 공간 안에 서서 LED를 바라보는 느낌(Reference A).
//   corner-l  좌측 코너에서
//   front     정면에서 (3D 씬을 정면으로 본 것 — 정면 '계산' 뷰와는 별개다)
//   corner-r  우측 코너에서
//   iso       아이소메트릭. 방 전체 구조를 한눈에 보는 배치도(Reference B).
//   top       평면도. 위에서 내려다본 배치. 여기만 정사투영(원근 없음)을 쓴다.
// 포인트 벽 · 기본으로 켜 두는 옆벽 — **공간 좌표 기준 한쪽 벽**에 고정한다(카메라와 무관).
//   '카메라에서 보이는 옆벽'에 칠하면 시점을 돌릴 때 벽이 좌↔우로 옮겨 다닌다.
//   실제로 칠해 둔 벽은 그럴 수 없다.
//   기본은 **오른쪽**이다(오너 2026-10-01, DEC-156). 상황실 디자인만 왼쪽이다 —
//   흡음벽(왼쪽)·유리 파티션(오른쪽)과 그 벽을 겨눈 제안 카메라가 왼쪽 벽을 전제로 설계됐다.
export const ACCENT_WALL_SIDE = 'right';
export function featureWallSide(design) {
  return wantsControlWalls(design) ? ACOUSTIC_WALL_SIDE : ACCENT_WALL_SIDE;
}
/** 처음 켜 두는 벽 — LED 벽 + 그 공간의 포인트 벽. 카메라 쪽 벽이 없어야 방 안이 들여다보인다. */
export function defaultWalls(design) {
  const side = featureWallSide(design);
  return { front: true, back: false, left: side === 'left', right: side === 'right' };
}

// 표시 토글 '좌석' · '책상'이 가리는 가구 종류. 앉은 사람(seated)은 좌석과 함께 사라진다.
//   책상 위의 개인 모니터·키보드도 책상과 함께 뺀다(허공에 뜨지 않게).
export const SEAT_ITEM_TYPES = Object.freeze(new Set(['chair', 'seat', 'seated', 'stool', 'lounge']));
export const DESK_ITEM_TYPES = Object.freeze(new Set(['table', 'desk', 'console', 'highTable', 'collabTable', 'monitor', 'keyboard']));

// ── 기둥 ────────────────────────────────────────────────────────────────────
// 벽에 붙어 방 안쪽으로 튀어나온 사각 기둥(바닥~천장). 오너 요청(2026-10-02) — 벽 두께로는
//   방 안으로 튀어나온 모양을 만들 수 없어서 따로 둔다. 그림 전용이다: 좌석 배치는 기둥을 피하지 않는다.
//   입력(mm): { wall: 'front'|'back'|'left'|'right', pos, w, d }
//     pos  앞·뒤 벽은 **왼쪽 벽에서**, 좌·우 벽은 **LED 벽에서** 기둥 중심까지의 거리
//     w    벽을 따라 잰 가로,  d  벽에서 방 안쪽으로 튀어나온 깊이
export const COLUMN_DEFAULT = Object.freeze({ w: 600, d: 600 });
export const MAX_COLUMNS = 4;
const COLUMN_WALLS = Object.freeze(['front', 'back', 'left', 'right']);

/** 기둥 입력을 정리해 방 좌표(mm)의 상자로 바꾼다. 방 밖으로 나가지 않게 자른다. */
export function columnBoxes(columns, space = {}) {
  const W = Number(space.W) || 0, D = Number(space.D) || 0;
  if (!Array.isArray(columns) || W <= 0 || D <= 0) return [];
  const out = [];
  for (const c of columns.slice(0, MAX_COLUMNS)) {
    if (!c || !COLUMN_WALLS.includes(c.wall)) continue;
    const along = c.wall === 'front' || c.wall === 'back' ? W : D;   // 기둥이 붙은 벽의 길이
    const across = c.wall === 'front' || c.wall === 'back' ? D : W;
    const num = (v, dft) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : dft);
    const w = clamp(num(c.w, COLUMN_DEFAULT.w), 100, along);
    const d = clamp(num(c.d, COLUMN_DEFAULT.d), 50, across / 2);
    const pos = clamp(Number.isFinite(Number(c.pos)) ? Number(c.pos) : along / 2, w / 2, along - w / 2);
    if (c.wall === 'front') out.push({ wall: c.wall, x: pos, z: d / 2, w, d });
    else if (c.wall === 'back') out.push({ wall: c.wall, x: pos, z: D - d / 2, w, d });
    else if (c.wall === 'left') out.push({ wall: c.wall, x: d / 2, z: pos, w: d, d: w });
    else out.push({ wall: c.wall, x: W - d / 2, z: pos, w: d, d: w });
  }
  return out;
}

/** 앞벽 기둥 중 LED 화면 가로 범위와 겹치는 것의 번호(1부터). 안내 문구용. */
export function columnLedConflicts(columns, space, led) {
  const lx = Number(led?.x) || 0, lw = Number(led?.w) || 0;
  const out = [];
  columnBoxes(columns, space).forEach((b, i) => {
    if (b.wall === 'front' && b.x + b.w / 2 > lx && b.x - b.w / 2 < lx + lw) out.push(i + 1);
  });
  return out;
}

/** 그릴 가구만 고른다. 배치(model.items)는 그대로 두고 그림에 넘길 목록만 거른다. */
export function drawnItems(model) {
  const items = model?.items || [];
  const hideSeats = model?.show?.seats === false, hideDesks = model?.show?.desks === false;
  if (!hideSeats && !hideDesks) return items;
  return items.filter(it => !(hideSeats && SEAT_ITEM_TYPES.has(it?.type)) && !(hideDesks && DESK_ITEM_TYPES.has(it?.type)));
}

// ── 방 껍데기(Room Shell) 치수 ───────────────────────────────────────────────
// 벽 두께는 화면에서 입력받는다(기본 100mm, config.js). 아래는 그에 딸린 부속 치수다.
//   전부 mm — 실제 건축 치수를 그대로 쓴다. 눈에 띄라고 과장하지 않는다.
export const BASEBOARD_MM = Object.freeze({
  h: 70,      // 걸레받이 높이 — 실제 시공값 60~80mm의 가운데
  thk: 18,    // 벽에서 방 안쪽으로 나온 두께
});
// ── 조명 ────────────────────────────────────────────────────────────────────
// 합이 너무 크면 벽이 하얗게 날아가고, 주광 비중이 크면 그림자가 게임처럼 진해진다.
//   주광 비중 = key / 전체 ≈ 25% — '있는 듯 없는 듯한' 접촉 그림자가 나오는 지점이다.
//   그림자를 만드는 조명은 주광 하나뿐이다(둘 이상이면 그림자가 겹쳐 지저분해지고 비용도 배가 된다).
export const LIGHTS = Object.freeze({
  hemi: 1.85,      // 부드러운 환경광(하늘/바닥)
  ceiling: 1.15,   // 천장등 — 바로 아래를 고르게 비춘다
  key: 1.15,       // 주광 — 그림자를 만드는 유일한 조명
  fill: 0.40,      // 보조광 — 그림자 속이 새까매지지 않게
  ledSpill: 0.55,  // LED가 벽에 번지는 푸른 빛(네온이 되면 안 된다)
});

/** 주광이 전체 빛에서 차지하는 비중 = 그림자의 진하기. */
export function keyShare(lights = LIGHTS) {
  const total = lights.hemi + lights.ceiling + lights.key + lights.fill;
  return total > 0 ? lights.key / total : 0;
}

/**
 * 그림자 지도 한 변(픽셀). 무작정 키우면 메모리만 먹는다.
 *   장면이 정적이라 매 프레임 다시 굽지 않으므로 2048이면 충분하고,
 *   화면 배율이 높은(=픽셀이 이미 많은) 기기에서는 1024로 낮춘다.
 */
export function shadowMapSize(dpr = 1) {
  return dpr > 1.5 ? 1024 : 2048;
}

export const CEILING_THK_MM = 120;   // 천장 슬래브 두께(보이는 건 아랫면뿐)
export const GRID_LIFT_MM = 3;       // 바닥 격자를 바닥에서 띄우는 높이(지글거림 방지)

// 방 '안'에서 바라보는 시점 — 천장이 보여야 하는 프리셋.
//   아이소·평면도는 방을 밖에서 내려다보므로 천장이 있으면 안이 안 보인다.
export const INTERIOR_PRESETS = Object.freeze(['interior', 'corner-l', 'front', 'corner-r']);

/** 카메라가 방 안(벽 사이·천장 아래)에 있는가. 저장해 둔 커스텀 시점을 판정할 때 쓴다. */
export function cameraInsideRoom(position, room, margin = 0.3) {
  if (!position || !room) return false;
  const [x, y, z] = position;
  return x > -margin && x < room.W + margin
      && z > -margin && z < room.D + margin
      && y > 0 && y < room.H + margin;
}

/**
 * 천장을 보여야 하는가.
 *   · 사용자가 '천장' 토글을 끄면 어느 시점에서도 감춘다(enabled = false).
 *   · 평면도(정사투영)는 무조건 감춘다 — 위에서 보는데 천장이 있으면 방이 안 보인다.
 *   · 기본 프리셋은 목록으로 정한다(실내 4종만 보임).
 *   · 저장해 둔 커스텀 시점은 카메라가 방 안에 있는지로 판단한다.
 * 켠다고 해서 아이소·평면도에 천장이 생기지는 않는다 — 방 안이 안 보이게 되기 때문이다.
 */
export function showCeiling({ presetId, ortho, position, room, enabled = true } = {}) {
  if (enabled === false) return false;   // 사용자가 끈 경우 — 시점과 무관하게 감춘다
  if (ortho) return false;
  if (presetId && presetId !== 'custom') return INTERIOR_PRESETS.includes(presetId);
  return cameraInsideRoom(position, room);
}

export const CAMERA_PRESETS = Object.freeze([
  { id: 'interior', label: '실내',      ortho: false },
  { id: 'corner-l', label: '좌측 코너', ortho: false },
  { id: 'front',    label: '정면',      ortho: false },
  { id: 'corner-r', label: '우측 코너', ortho: false },
  { id: 'iso',      label: '아이소',    ortho: false },
  { id: 'top',      label: '평면도',    ortho: true  },
]);

export const DEFAULT_PRESET = 'interior';

export function cameraPreset(id) {
  return CAMERA_PRESETS.find(p => p.id === id) || CAMERA_PRESETS.find(p => p.id === DEFAULT_PRESET);
}

/** 프리셋 목록을 좌(-1)·우(+1)로 한 칸 돈다. */
export function stepPreset(id, step) {
  const i = Math.max(0, CAMERA_PRESETS.findIndex(p => p.id === cameraPreset(id).id));
  const n = CAMERA_PRESETS.length;
  return CAMERA_PRESETS[(i + step + n) % n].id;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const DEG = Math.PI / 180;

// 평면도를 얼마나 눕힐지(°). 90 = 완전히 수직(납작함), 작을수록 입체감이 커진다.
//   58°면 바닥 배치가 도면처럼 읽히면서 좌석 등받이·무대·단차 높이가 함께 보인다.
//   더 세우면(70° 이상) 좌석이 납작한 띠로 뭉쳐 안 읽힌다.
// 화각(FOV) 조절 범위. 좁을수록 망원(원근이 약해 도면처럼), 넓을수록 광각(공간이 넓어 보인다).
//   24° 아래는 왜곡 없이 납작해지고, 75°를 넘으면 가장자리가 휘어 제안서에 쓰기 어렵다.
export const FOV_RANGE = Object.freeze({ min: 24, max: 75, step: 1, default: FOV_DEG });

/**
 * 화각 값을 허용 범위로 자른다. 값이 없으면(null·undefined·빈 문자열) 기본값을 쓴다.
 *   `Number(null)`은 0이라 그냥 Number로 바꾸면 '값 없음'이 하한으로 잘려 버린다 — 먼저 걸러낸다.
 */
// ── 눈높이(오너 요청 2026-10-20) ──
//   정면·좌측 코너·우측 코너는 **앉은 사람의 눈높이**에서 본다. 기본 1.2 m — 정면 뷰의
//   '눈높이(앉은) 1.2 m' 기준선과 같은 값이다. 화면에서 서서 보기(1.6 m)나 직접 값을 고를 수 있다.
//   값이 없으면(null) 예전처럼 각 시점(공간 디자인 계획 포함)이 정한 높이를 그대로 쓴다.
export const EYE_PRESET_IDS = Object.freeze(['front', 'corner-l', 'corner-r']);
export const EYE3D = Object.freeze({ seated: 1200, standing: 1600, min: 600, max: 2400 });

/** 눈높이(mm) 값을 허용 범위로 자른다. 값이 없거나 숫자가 아니면 null(= 시점이 정한 높이). */
export function clampEyeMm(mm) {
  if (mm === null || mm === undefined || mm === '') return null;
  const v = Number(mm);
  if (!Number.isFinite(v) || v <= 0) return null;
  return Math.min(EYE3D.max, Math.max(EYE3D.min, Math.round(v)));
}

/**
 * 시점 자세의 카메라 높이를 바꾼다. 서 있던 자리(가로·깊이)와 바라보는 방향(좌우)은 그대로 둔다.
 *   시점 조작기는 카메라가 바라보는 점보다 낮아지는 것(올려다보기)을 막는다(CONTROLS_MAX_POLAR).
 *   그래서 바라보는 점이 눈보다 높으면 **눈높이 바로 아래로** 내려 앞을 똑바로 보게 한다 —
 *   그러지 않으면 조작기가 카메라를 다시 끌어올려 고른 눈높이가 화면에 서지 않는다.
 */
export function poseAtEye(pose, eyeMm, room, items = []) {
  const eye = clampEyeMm(eyeMm);
  if (!pose || eye == null || pose.ortho) return pose;
  const H = Number(room?.H) || 0;
  let [px, , pz] = pose.position;
  // 카메라 바로 곁(1.2 m 안 — 객석 한 줄 간격)에 좌석이 있으면 **그 좌석에 앉는다** — 객석 한가운데서 서 있던 자리를
  //   그대로 낮추면 앞 좌석 등받이에 눈이 가려진다. 앉은 자리에서는 앞줄 너머로 화면이 보인다.
  const seat = nearestSeat(items, px * MM_PER_UNIT, pz * MM_PER_UNIT, 1200);
  if (seat) { px = seat.x / MM_PER_UNIT; pz = seat.z / MM_PER_UNIT; }
  // 눈높이는 **카메라가 선 자리의 바닥**에서 잰다 — 계단식 객석(단) 위라면 그 단 윗면이 바닥이다.
  const y = clamp((floorUnder(items, px * MM_PER_UNIT, pz * MM_PER_UNIT) + eye) / 1000, 0.6, Math.max(0.6, H - 0.2));
  const [tx, ty, tz] = pose.target;
  const flat = Math.hypot(px - tx, pz - tz);
  // 상한보다 0.005 rad 더 여유를 둔다(반올림으로 상한에 걸려 조작기가 움직이지 않게).
  const maxTy = y - flat * Math.tan(Math.PI / 2 - CONTROLS_MAX_POLAR + 0.005);
  return { ...pose, position: [px, y, pz], target: [tx, Math.min(ty, maxTy), tz] };
}

// 앉을 자리로 옮겨 주는 것은 **강당 고정 객석(seat)** 뿐이다. 회의실 의자는 테이블에 붙어 있어
//   그 자리로 옮기면 카메라가 화면에 너무 가까워진다(그리고 회의실에는 앞을 가리는 줄이 없다).
const SITTABLE = new Set(['seat']);
/** (x, z)(mm) 에서 가장 가까운 객석(limit mm 안). 없으면 null. */
export function nearestSeat(items, x, z, limit) {
  let best = null, bd = limit;
  for (const it of items || []) {
    if (!it || !SITTABLE.has(it.type)) continue;
    const dd = Math.hypot((Number(it.x) || 0) - x, (Number(it.z) || 0) - z);
    if (dd <= bd) { bd = dd; best = it; }
  }
  return best;
}

/** (x, z)(mm) 자리의 바닥 높이(mm) — 그 자리를 덮는 단(riser) 윗면 중 가장 높은 것. 없으면 0. */
export function floorUnder(items, x, z) {
  let top = 0;
  for (const it of items || []) {
    if (!it || it.type !== 'riser') continue;
    const w = Number(it.w) || 0, d = Number(it.d) || 0;
    if (Math.abs(x - it.x) <= w / 2 && Math.abs(z - it.z) <= d / 2) top = Math.max(top, (Number(it.y) || 0) + (Number(it.h) || 0));
  }
  return top;
}

export function clampFov(deg, fallback = FOV_DEG) {
  if (deg === null || deg === undefined || deg === '') return fallback;
  const v = Number(deg);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(FOV_RANGE.max, Math.max(FOV_RANGE.min, v));
}

export const TOP_PITCH_DEG = 58;

// ── 조작기(OrbitControls)가 거는 극각 상한 ─────────────────────────────────────
// **여기가 PHASE 7-0 이 남긴 '화각 높이 불일치'의 원인이다.**
//   조작기는 카메라가 바닥 아래로 내려가지 못하게 극각(+Y 에서 잰 각)을 이 값으로 자른다.
//   그런데 `presetPose()`가 돌려준 자세가 **눈높이를 시선보다 낮게** 잡으면 극각이 90°를
//   넘어 상한에 걸리고, 조작기가 `update()`에서 **카메라를 시선 둘레로 위로 돌려 버린다.**
//   반지름은 그대로라 올라가는 높이는 `반지름 × sin(0.02)`이고, **방이 깊을수록 커진다.**
//
//   실제로 공용 실내 시점(`INSIDE.interior`)이 눈 1.75 · 시선 1.85 로 눈이 시선보다 낮아,
//   선언값 1.75 와 화면의 실제 눈높이가 갈렸다(강의실 2.03 · 중강당 2.13 · 대강당 2.24).
//   릴리스된 네 공간은 디자인 화각이 눈을 시선보다 **위**에 두어 이 상한에 걸리지 않는다.
//
//   그래서 **`presetPose()`의 결과는 실내 시점에서 그대로 화면이 되지 않는다.**
//   화면에 실제로 서는 자세를 알려면 `settledPose()`를 거쳐야 한다(아래).
//   렌더러도 이 상수를 가져다 쓴다 — 두 곳에 적으면 값이 조용히 갈린다.
export const CONTROLS_MAX_POLAR = Math.PI / 2 - 0.02;

/**
 * 조작기가 자른 뒤의 **실제 카메라 자세**. 순수 계산이라 브라우저 없이도 잴 수 있다.
 *
 * 조작기는 시선(target)을 중심으로 한 구면 좌표로 카메라를 잡고, 극각만 상한으로 자른다.
 *   반지름과 방위각은 건드리지 않으므로 여기서도 그 둘은 그대로 두고 극각만 자른다.
 *
 * @param pose `presetPose()` 결과
 * @returns 같은 모양의 자세. 상한에 걸리지 않았으면 **입력과 같은 값**을 돌려준다.
 */
export function settledPose(pose) {
  if (!pose || pose.ortho) return pose;
  const [px, py, pz] = pose.position;
  const [tx, ty, tz] = pose.target;
  const dx = px - tx, dy = py - ty, dz = pz - tz;
  const r = Math.hypot(dx, dy, dz);
  if (!(r > 0)) return pose;
  const polar = Math.acos(clamp(dy / r, -1, 1));
  if (polar <= CONTROLS_MAX_POLAR) return pose;
  const flat = Math.hypot(dx, dz);
  const want = r * Math.sin(CONTROLS_MAX_POLAR);
  const k = flat > 0 ? want / flat : 0;
  return Object.freeze({
    ...pose,
    position: [tx + dx * k, ty + r * Math.cos(CONTROLS_MAX_POLAR), tz + dz * k],
  });
}

/**
 * 정사투영 카메라가 방 전체를 담으려면 세로로 몇 m를 봐야 하는지.
 *   방의 여덟 모서리를 카메라의 화면 축(오른쪽·위)에 투영해 실제 차지하는 범위를 잰다
 *   — 기울어진 시점에서도 잘리지 않는다.
 */
export function orthoFitHeight(room, yawDeg, pitchDeg, aspect = 16 / 9, pad = 1.1, target = null) {
  const a = Math.max(0.3, aspect);
  const y = yawDeg * DEG, p = pitchDeg * DEG;
  // 카메라 → 바라보는 점 방향
  const fwd = [-Math.cos(p) * Math.sin(y), -Math.sin(p), -Math.cos(p) * Math.cos(y)];
  // 화면 오른쪽 = fwd × 위(0,1,0), 화면 위 = 오른쪽 × fwd
  const right = [-fwd[2], 0, fwd[0]];
  const rl = Math.hypot(right[0], right[2]) || 1;
  right[0] /= rl; right[2] /= rl;
  const up = [
    right[1] * fwd[2] - right[2] * fwd[1],
    right[2] * fwd[0] - right[0] * fwd[2],
    right[0] * fwd[1] - right[1] * fwd[0],
  ];
  let maxR = 0, maxU = 0;
  // **카메라가 실제로 바라보는 점**을 기준으로 재야 한다 — 방 중심으로 재면
  //   바라보는 점이 다를 때 그 차이만큼 화면이 한쪽으로 치우쳐 잘린다.
  const [cx, cy, cz] = target || [room.W / 2, room.H / 2, room.D / 2];
  for (const x of [0, room.W]) for (const yy of [0, room.H]) for (const z of [0, room.D]) {
    const d = [x - cx, yy - cy, z - cz];
    maxR = Math.max(maxR, Math.abs(d[0] * right[0] + d[1] * right[1] + d[2] * right[2]));
    maxU = Math.max(maxU, Math.abs(d[0] * up[0] + d[1] * up[1] + d[2] * up[2]));
  }
  return Math.max(2 * maxU, (2 * maxR) / a) * pad;
}

// 화각(세로)과 화면비로 가로 화각을 구한다. 세로로 긴 화면에서는 가로가 더 빡빡해진다.
function hFovOf(fovDeg, aspect) {
  return 2 * Math.atan(Math.tan(fovDeg * DEG / 2) * Math.max(0.3, aspect));
}

// 좌석(관람석·의자)이 놓인 가장 뒤쪽 깊이(unit). 없으면 0.
//   배치 계산 결과를 읽기만 한다 — 좌석 위치를 여기서 정하지 않는다.
function seatingBackZ(model) {
  let back = 0;
  for (const it of model.items || []) {
    if (it.type !== 'seat' && it.type !== 'chair' && it.type !== 'desk' && it.type !== 'console') continue;
    const z = u(it.z);
    if (z > back) back = z;
  }
  return back;
}

/** 가로 w × 세로 h 의 사각형이 화면에 들어오는 최소 거리. */
function fitDistance(w, h, fovDeg, aspect) {
  const vFov = fovDeg * DEG;
  return Math.max(
    (h / 2) / Math.tan(vFov / 2),
    (w / 2) / Math.tan(hFovOf(fovDeg, aspect) / 2),
  );
}

// 실내 계열(interior·corner·front) 공통 설정.
//   eye   : 카메라 눈높이(m)
//   look  : 바라보는 높이(m)
//   yaw   : 정면에서 좌우로 돈 각도(°). 음수 = 왼쪽
//   fov   : 화각(°)
//   pad   : LED를 화면의 몇 배 크기로 담을지 — 클수록 방이 많이 보이고 LED는 작아진다
const INSIDE = {
  // Reference A. 눈높이를 사람 키 가까이 내려 '천장에서 내려다보는' 느낌을 없앤다.
  //   바라보는 높이가 눈높이보다 높아 시선이 살짝 올라간다 — 실제로 스크린을 볼 때와 같다.
  interior: { eye: 1.75, look: 1.85, yaw: 12,  fov: 42, padW: 1.85, padH: 2.30 },
  // 둘러보기 3종. 조금 높은 시점에서 방과 LED의 관계를 본다.
  'corner-l': { eye: 2.20, look: 1.45, yaw: -28, fov: 40, padW: 2.30, padH: 2.90 },
  front:      { eye: 2.10, look: 1.40, yaw: 0,   fov: 40, padW: 2.25, padH: 2.85 },
  'corner-r': { eye: 2.20, look: 1.45, yaw: 28,  fov: 40, padW: 2.30, padH: 2.90 },
};

/**
 * 프리셋 id → 카메라 설정. **순수 계산** — Three.js도 DOM도 쓰지 않는다.
 *
 * @param id     프리셋 id
 * @param model  buildGLModel() 결과 { room, led, stage }
 * @param aspect 화면 가로/세로비
 * @returns {{
 *   id, ortho, position:[x,y,z], target:[x,y,z], up:[x,y,z],
 *   fov:number|null, orthoHeight:number|null
 * }}  길이 단위는 전부 unit(1 = 1 m)
 */
export function presetPose(id, model, aspect = 16 / 9, opts = {}) {
  const p = cameraPreset(id);
  const { room, led } = model;
  const a = Math.max(0.3, aspect);
  const cx = led.x + led.w / 2;               // LED 가로 중심

  // ── 평면도 — 위에서 내려다본 배치도. 다만 **수직은 아니다** ──
  //   완전히 수직으로 보면 벽·좌석·무대가 납작한 색면이 되어 높이 관계가 안 읽힌다.
  //   조금 눕혀(TOP_PITCH_DEG) 입체가 보이게 하되, 원근이 없는 정사투영이라
  //   도면처럼 좌우 폭을 그대로 비교할 수 있다. 화면 위쪽은 여전히 LED 벽이다.
  if (p.id === 'top') {
    const pitch = TOP_PITCH_DEG * DEG;
    // 방 한가운데를 본다 — 그래야 담을 범위 계산과 화면 중심이 정확히 맞는다.
    const target = [room.W / 2, room.H / 2, room.D / 2];
    // 원근 평면도 — 같은 각도에서 보되 원근이 들어간다(멀리 있는 줄이 작아진다).
    //   정사투영은 도면처럼 폭을 그대로 비교할 수 있고, 원근은 공간감이 산다. 화면에서 고른다.
    if (opts.topPerspective) {
      const fov = clampFov(opts.fov);
      // 방을 감싸는 구로 거리를 잡는다. 위에서 내려다보는 그림은 높이 방향이 눌려 보여
      //   구 반지름이 실제보다 넉넉하다 — 그만큼 당겨(0.92) 화면을 덜 비운다.
      const R = 0.5 * Math.hypot(room.W, room.H, room.D);
      const minFov = Math.min(fov * DEG, hFovOf(fov, a));
      const dist = (R / Math.sin(minFov / 2)) * 0.92;
      return {
        id: p.id, ortho: false,
        position: [
          target[0],
          target[1] + dist * Math.sin(pitch),
          target[2] + dist * Math.cos(pitch),
        ],
        target, up: [0, 1, 0], fov, orthoHeight: null,
      };
    }
    const dist = Math.max(room.W, room.D, room.H) * 4;   // 정사투영이라 거리는 크기에 영향 없음
    return {
      id: p.id, ortho: true,
      position: [
        target[0],
        target[1] + dist * Math.sin(pitch),
        target[2] + dist * Math.cos(pitch),
      ],
      target, up: [0, 1, 0],
      fov: null, orthoHeight: orthoFitHeight(room, 0, TOP_PITCH_DEG, a, 1.1, target),
    };
  }

  // ── 아이소메트릭 — 방 전체를 한눈에. 카메라는 방 밖에 선다 ──
  if (p.id === 'iso') {
    // 기본 30°(좁은 화각 = 원근이 약해 아이소메트릭처럼). 사용자가 화각을 바꾸면 같은 비율로 따라간다.
    const fov = clampFov(30 * (clampFov(opts.fov) / FOV_DEG), 30);
    // 카메라는 **켜진 옆벽의 반대편**에 선다 — 그래야 그 벽이 방을 가리지 않고 배경이 된다.
    //   오른쪽 벽만 켜져 있으면 왼쪽 뒤에서, 그 밖(왼쪽 벽·양쪽·없음)은 예전처럼 오른쪽 뒤에서 본다.
    const wl = model.show?.walls || {};
    const fromLeft = !!wl.right && !wl.left;
    const yaw = (fromLeft ? -34 : 34) * DEG, pitch = 30 * DEG;    // 30° — 지나친 top-down을 피한다
    // 방을 감싸는 구의 반지름으로 거리를 잡으면 어느 방 모양에서도 전체가 들어온다.
    const R = 0.5 * Math.hypot(room.W, room.H, room.D);
    const minFov = Math.min(fov * DEG, hFovOf(fov, a));
    const dist = (R / Math.sin(minFov / 2)) * 1.06;
    const target = [room.W / 2, room.H * 0.35, room.D * 0.45];
    return {
      id: p.id, ortho: false,
      position: [
        target[0] + dist * Math.cos(pitch) * Math.sin(yaw),
        target[1] + dist * Math.sin(pitch),
        target[2] + dist * Math.cos(pitch) * Math.cos(yaw),
      ],
      target, up: [0, 1, 0],
      fov, orthoHeight: null,
    };
  }

  // ── 실내 계열 — 카메라가 방 안에 선다 ──
  // 공간 디자인이 화각을 정했으면 그 계획을 쓴다(대기업 회의실 = 뒤에서 보는 제안 구도).
  //   정하지 않았으면 null이라 아래 기존 계산이 그대로 돈다 — **다른 공간은 그대로다.**
  //   아이소·평면도는 이 아래로 내려오지 않으므로 애초에 영향이 없다.
  // 눈높이를 고른 시점(정면·좌우 코너)은 마지막에 카메라 높이만 바꾼다(poseAtEye).
  const atEye = pose => (EYE_PRESET_IDS.includes(p.id) ? poseAtEye(pose, opts.eye, room, model.items) : pose);
  const plan = cameraPlanForDesign(model.design, p.id, model, a);
  if (plan) {
    // 사용자가 화각을 직접 바꿨으면 그 비율만큼 따라간다(기존 실내 시점과 같은 규칙).
    const fov = clampFov(plan.fov * (clampFov(opts.fov) / FOV_DEG), plan.fov);
    return atEye({
      id: p.id, ortho: false,
      position: plan.position, target: plan.target, up: [0, 1, 0],
      fov, orthoHeight: null,
    });
  }
  const s = INSIDE[p.id] || INSIDE.interior;
  const yaw = s.yaw * DEG;
  const target = [cx, Math.min(s.look, room.H * 0.8), led.depth];
  // 거리는 LED 크기로 정하고, 방보다 뒤로는 못 간다(뒷벽 밖으로 나가면 벽이 사라진다).
  // 프리셋마다 정해진 화각에, 사용자가 고른 화각의 비율을 곱한다
  //   (실내 시점끼리의 성격 차이는 유지하면서 전체를 넓거나 좁게 볼 수 있다).
  const fov = clampFov(s.fov * (clampFov(opts.fov) / FOV_DEG), s.fov);
  let want = fitDistance(led.w * s.padW, led.h * s.padH, fov, a);
  // 실내 시점(Reference A)은 '관람자가 객석에서 보는' 그림이어야 한다.
  //   좌석 한가운데에 서면 앞줄 좌석이 화면 아래로 빠지고 무대도 잘린다.
  //   그래서 좌석이 놓인 범위보다 뒤로 물러난다(방 안에서 갈 수 있는 만큼만).
  if (p.id === 'interior') want = Math.max(want, seatingBackZ(model) + 1.1);
  const dist = clamp(want, 1.6, Math.max(1.6, room.D - 0.6));
  const position = [
    clamp(cx + dist * Math.sin(yaw), 0.3, Math.max(0.3, room.W - 0.3)),
    clamp(s.eye, 0.6, room.H - 0.2),
    clamp(led.depth + dist * Math.cos(yaw), 0.8, Math.max(0.8, room.D - 0.3)),
  ];
  return atEye({ id: p.id, ortho: false, position, target, up: [0, 1, 0], fov, orthoHeight: null });
}
