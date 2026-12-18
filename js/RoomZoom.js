// The cathedral (room 6) is framed whole (owner 2026-12-18): the view eases from the normal 512 px to the room's
// own 672, centred on the room so none of the entrance hall is in it, and in the same movement pans up until the
// whole rose window shows. The floor moves down the screen with the pan and stays in view.
// Nothing snaps. Zoom, pan and centring are one eased blend from the normal follow, driven by where he stands on a
// stretch of floor and smoothed by a critically damped spring: stop halfway and it holds, turn back and it
// retraces. It is all the way there a quarter into the room, and while the boss lives it then stays locked there;
// only after the kill does walking out ease it back. A fall in the room (death, or the Death parry encounter)
// eases it back to the normal view of him, and reviving eases it out again.
// While the camera is taken over, its free follow is carried on here, so taking over and handing back cannot jump.
// The view does not change while the cathedral gate is shut.
// Screen-fixed objects (HUD, overlays) are counter-scaled for the render only, so they keep their size and
// position and all the code that places them by scene.viewport stays as it is.
const ROOM_ZOOM_CONFIG = {
  template: "Level_4",
  baseZoom: 2.5,
  viewTopPx: 182, // top of the zoomed view from the room top: keeps ground visible above the boss bar (owner)
  startPx: -200, // the stretch of floor the move is spread over, measured from the room's west edge
  endPx: 120, // the spring trails him a little, so the move is done by 168 px, a quarter of the room
  stiffness: 5, // spring rate, 1/s: lower is lazier
  fallStiffness: 3, // back to him as he falls, and out again if he parries Death and rises
  warpPx: 100, // further than this in one frame is a teleport, not walking
};

// Critically damped spring: s = { x, v } moves toward target without overshooting.
function roomZoomSpring(s, target, rate, dt) {
  const d = s.x - target;
  const k = (s.v + rate * d) * dt;
  const decay = Math.exp(-rate * dt);
  s.v = (s.v - rate * k) * decay;
  s.x = target + (d + k) * decay;
  if (Math.abs(s.x - target) < 0.001 && Math.abs(s.v) < 0.001) {
    s.x = target;
    s.v = 0;
  }
}

const RoomZoom = {
  setup(scene) {
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled()) return;
    const room = (scene.roomEntries || []).find((e) => e.template === ROOM_ZOOM_CONFIG.template);
    if (!room) return;
    const C = ROOM_ZOOM_CONFIG;
    const cam = scene.cameras.main;
    const zoom = { x: 0, v: 0 }; // progress along the stretch of floor, smoothed
    let free = null; // while taken over: the centre the normal follow would have
    let held = false; // in with the living boss: locked on the room
    let rising = false; // revived, still on the way back out
    const last = { x: 0, y: 0 };
    const moved = [];
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    const release = () => {
      zoom.x = zoom.v = 0;
      held = false;
      if (!free) return;
      free = null;
      cam.setZoom(C.baseZoom);
      scene.applyWingCameraBounds(scene.currentWing);
    };

    const update = (time, delta) => {
      const p = scene.player;
      const warped = Math.abs(p.x - last.x) > C.warpPx || Math.abs(p.y - last.y) > C.warpPx;
      last.x = p.x;
      last.y = p.y;
      const away = scene.isSpawning || scene.currentWing !== room.wing;
      // Spawning or teleporting: the camera is being placed, there is nothing to ease.
      if (away || warped) release();
      if (away) return;

      const gate = (scene.activities || []).find((a) => a.trapRoom === room.template);
      const shut = !!gate && gate.state === "idle" && p.x < gate.x;
      const onFloor = p.y > room.minY && p.y < room.maxY;
      const along = shut || !onFloor ? 0 : clamp((p.x - room.minX - C.startPx) / (C.endPx - C.startPx), 0, 1);
      const fight = !!scene.hollowKing && !scene.hollowKing.defeated;
      held = fight && (held || along === 1 || (!!gate && gate.state === "trapped"));
      const fallen = scene.isDead || !!(scene.parryDeath && scene.parryDeath.isActive());
      const at = fallen ? 0 : held ? 1 : along;
      rising = fallen || (rising && Math.abs(at - zoom.x) > 0.01);
      roomZoomSpring(zoom, at, rising ? C.fallStiffness : C.stiffness, Math.min(delta, 100) / 1000);
      if (zoom.x === 0) {
        if (fallen) {
          // All the way back on him. The lock is remembered for the revive.
          const keep = held;
          release();
          held = keep;
          return;
        }
        release();
        return;
      }

      // The normal follow, one frame on (what Camera.preRender does with the lerp set by Spawn, in the wing).
      const wb = scene.wingBounds[room.wing];
      const margin = SPAWN_CONFIG.cameraEdgeMarginPx;
      const halfW = cam.width / C.baseZoom / 2;
      const halfH = cam.height / C.baseZoom / 2;
      if (!free) free = { x: cam.scrollX + cam.width / 2, y: cam.scrollY + cam.height / 2 };
      free.x = clamp(free.x + (p.x - cam.followOffset.x - free.x) * cam.lerp.x, wb.minX - margin + halfW, wb.maxX + margin - halfW);
      free.y = clamp(free.y + (p.y - cam.followOffset.y - free.y) * cam.lerp.y, wb.minY + halfH, wb.maxY - halfH);

      // From that view to the room's, flat at both ends. The width grows by a constant ratio, which reads as an
      // even pull-back.
      const e = 0.5 - Math.cos(Math.PI * zoom.x) / 2;
      const roomW = room.maxX - room.minX;
      const w = 2 * halfW * Math.pow(roomW / (2 * halfW), e);
      const z = cam.width / w;
      const h = cam.height / z;
      const roomH = cam.height * roomW / cam.width;
      const cx = free.x + e * ((room.minX + room.maxX) / 2 - free.x);
      const cy = free.y + e * (room.minY + C.viewTopPx + roomH / 2 - free.y);

      cam.setZoom(z);
      cam.setBounds(cx - w / 2, cy - h / 2, w, h); // bounds the size of the view: the camera sits exactly there
    };

    const before = () => {
      const k = C.baseZoom / cam.zoom;
      if (k === 1) return;
      const cx = cam.width / 2;
      const cy = cam.height / 2;
      for (const o of scene.children.list) {
        if (o.scrollFactorX !== 0 || o.scrollFactorY !== 0 || !o.visible) continue;
        moved.push([o, o.x, o.y, o.scaleX, o.scaleY]);
        o.x = cx + (o.x - cx) * k;
        o.y = cy + (o.y - cy) * k;
        o.scaleX *= k;
        o.scaleY *= k;
      }
    };
    const after = () => {
      for (const [o, x, y, sx, sy] of moved) {
        o.x = x;
        o.y = y;
        o.scaleX = sx;
        o.scaleY = sy;
      }
      moved.length = 0;
    };

    const ev = scene.events;
    ev.on("postupdate", update);
    ev.on("prerender", before);
    ev.on("render", after);
    ev.once("shutdown", () => {
      ev.off("postupdate", update);
      ev.off("prerender", before);
      ev.off("render", after);
      after();
    });
  },
};
