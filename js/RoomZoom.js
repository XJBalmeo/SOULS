const ROOM_ZOOM_CONFIG = {
  template: "Level_4",
  baseZoom: 2.5,
  viewTopPx: 182,
  startPx: -200,
  endPx: 120,
  stiffness: 5,
  fallStiffness: 3,
  warpPx: 100,
};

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
    const zoom = { x: 0, v: 0 };
    let free = null;
    let held = false;
    let rising = false;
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
          const keep = held;
          release();
          held = keep;
          return;
        }
        release();
        return;
      }

      const wb = scene.wingBounds[room.wing];
      const margin = SPAWN_CONFIG.cameraEdgeMarginPx;
      const halfW = cam.width / C.baseZoom / 2;
      const halfH = cam.height / C.baseZoom / 2;
      if (!free) free = { x: cam.scrollX + cam.width / 2, y: cam.scrollY + cam.height / 2 };
      free.x = clamp(free.x + (p.x - cam.followOffset.x - free.x) * cam.lerp.x, wb.minX - margin + halfW, wb.maxX + margin - halfW);
      free.y = clamp(free.y + (p.y - cam.followOffset.y - free.y) * cam.lerp.y, wb.minY + halfH, wb.maxY - halfH);

      const e = 0.5 - Math.cos(Math.PI * zoom.x) / 2;
      const roomW = room.maxX - room.minX;
      const w = 2 * halfW * Math.pow(roomW / (2 * halfW), e);
      const z = cam.width / w;
      const h = cam.height / z;
      const roomH = cam.height * roomW / cam.width;
      const cx = free.x + e * ((room.minX + room.maxX) / 2 - free.x);
      const cy = free.y + e * (room.minY + C.viewTopPx + roomH / 2 - free.y);

      cam.setZoom(z);
      cam.setBounds(cx - w / 2, cy - h / 2, w, h);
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
