const MoveVfx = {
  px(ctx, ox, oy, x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(ox + x, oy + y, w, h);
  },

  sheet(scene, key, fw, fh, durations, drawFn) {
    if (!scene.textures.exists(key)) {
      const canvas = document.createElement("canvas");
      canvas.width = fw * durations.length;
      canvas.height = fh;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      durations.forEach((_, i) => drawFn(ctx, i * fw, 0, fw, fh, i));
      const tex = scene.textures.addCanvas(key, canvas);
      durations.forEach((_, i) => tex.add(i, 0, i * fw, 0, fw, fh));
    }
    scene.createAnimOnce({ key, frames: durations.map((duration, frame) => ({ key, frame, duration })), repeat: 0 });
  },

  spawn(scene, key, x, y, opts = {}) {
    const sp = scene.add.sprite(Math.round(x), Math.round(y), key, 0);
    sp.setDepth(opts.depth ?? 15);
    if (opts.originX !== undefined || opts.originY !== undefined) sp.setOrigin(opts.originX ?? 0.5, opts.originY ?? 0.5);
    if (opts.flipX) sp.setFlipX(true);
    if (opts.scaleX !== undefined) sp.setScale(opts.scaleX, opts.scaleY ?? opts.scaleX);
    sp.play(key);
    sp.once("animationcomplete", () => sp.destroy());
    return sp;
  },

  dashDust(scene, x, y, opts) {
    MoveVfx.sheet(scene, "vfx_dash_dust", 48, 32, [45, 65, 60, 55, 55], (ctx, ox, oy, fw, fh, f) => {
      const px = MoveVfx.px;
      const HI = "#FFFFFF", MID = "#FFFFFF", DK = "#FFFFFF", DEEP = "#FFFFFF";
      if (f === 0) {
        px(ctx, ox, oy, 26, 29, 12, 3, DEEP);
        px(ctx, ox, oy, 24, 24, 5, 5, MID);
        px(ctx, ox, oy, 25, 20, 3, 5, HI);
        px(ctx, ox, oy, 27, 17, 2, 2, HI);
      } else if (f === 1) {
        px(ctx, ox, oy, 16, 29, 22, 3, DEEP);
        px(ctx, ox, oy, 13, 25, 13, 4, DK);
        px(ctx, ox, oy, 11, 18, 6, 8, MID);
        px(ctx, ox, oy, 13, 12, 5, 7, HI);
        px(ctx, ox, oy, 16, 8, 5, 4, HI);
        px(ctx, ox, oy, 20, 6, 3, 2, HI);
        px(ctx, ox, oy, 24, 4, 2, 2, HI);
      } else if (f === 2) {
        px(ctx, ox, oy, 10, 29, 20, 2, DK);
        px(ctx, ox, oy, 8, 22, 5, 7, MID);
        px(ctx, ox, oy, 7, 14, 4, 8, HI);
        px(ctx, ox, oy, 10, 9, 4, 5, HI);
        px(ctx, ox, oy, 15, 6, 4, 2, MID);
        px(ctx, ox, oy, 21, 5, 2, 1, HI);
      } else if (f === 3) {
        [[26, 30, DK], [18, 29, DK], [12, 26, MID], [8, 21, MID], [8, 15, HI], [11, 10, HI], [17, 7, HI], [21, 5, MID]].forEach(([x2, y2, c]) => px(ctx, ox, oy, x2, y2, 2, 2, c));
      } else {
        [[22, 29, DK], [12, 24, DK], [8, 17, MID], [11, 10, HI], [18, 6, MID]].forEach(([x2, y2, c]) => px(ctx, ox, oy, x2, y2, 1, 1, c));
      }
    });
    MoveVfx.spawn(scene, "vfx_dash_dust", x, y, { originX: 0.5, originY: 1, depth: 15, ...opts });
  },

  doubleJumpBurst(scene, x, y) {
    MoveVfx.sheet(scene, "vfx_dj_burst", 48, 36, [45, 70, 60, 55], (ctx, ox, oy, fw, fh, f) => {
      const px = MoveVfx.px;
      const W = "#FFFFFF", HI = "#FFFFFF", MID = "#FFFFFF", DK = "#FFFFFF";
      if (f === 0) {
        px(ctx, ox, oy, 13, 4, 22, 2, HI);
        px(ctx, ox, oy, 11, 6, 26, 2, W);
        px(ctx, ox, oy, 14, 8, 20, 1, MID);
        px(ctx, ox, oy, 22, 8, 4, 6, W);
        px(ctx, ox, oy, 23, 14, 2, 5, HI);
        px(ctx, ox, oy, 16, 9, 2, 4, MID);
        px(ctx, ox, oy, 30, 9, 2, 4, MID);
      } else if (f === 1) {
        px(ctx, ox, oy, 6, 3, 36, 2, HI);
        px(ctx, ox, oy, 4, 5, 40, 3, W);
        px(ctx, ox, oy, 7, 8, 34, 2, MID);
        px(ctx, ox, oy, 21, 9, 6, 8, W);
        px(ctx, ox, oy, 22, 17, 4, 7, HI);
        px(ctx, ox, oy, 23, 24, 2, 6, MID);
        px(ctx, ox, oy, 13, 10, 3, 8, HI);
        px(ctx, ox, oy, 11, 18, 2, 5, MID);
        px(ctx, ox, oy, 32, 10, 3, 8, HI);
        px(ctx, ox, oy, 35, 18, 2, 5, MID);
        px(ctx, ox, oy, 7, 10, 2, 6, DK);
        px(ctx, ox, oy, 39, 10, 2, 6, DK);
      } else if (f === 2) {
        px(ctx, ox, oy, 10, 5, 8, 1, MID);
        px(ctx, ox, oy, 20, 5, 8, 1, HI);
        px(ctx, ox, oy, 30, 5, 8, 1, MID);
        px(ctx, ox, oy, 23, 19, 2, 12, W);
        px(ctx, ox, oy, 13, 15, 2, 10, HI);
        px(ctx, ox, oy, 33, 15, 2, 10, HI);
        px(ctx, ox, oy, 6, 13, 2, 6, MID);
        px(ctx, ox, oy, 40, 13, 2, 6, MID);
      } else {
        [[23, 30, W], [23, 33, DK], [16, 28, MID], [31, 28, MID], [9, 22, MID], [38, 22, MID], [5, 15, DK], [42, 15, DK]].forEach(([x2, y2, c]) => px(ctx, ox, oy, x2, y2, 2, 2, c));
      }
    });
    MoveVfx.spawn(scene, "vfx_dj_burst", x, y, { originX: 0.5, originY: 0.16, depth: 15 });
  },

  install() {
    const update = GameScene.prototype.update;
    GameScene.prototype.update = function (time, delta) {
      const p = this.player;
      const preRolling = this.isRolling;
      const preCanDJ = p && p.active ? !!p.getData("canDoubleJump") : false;
      const preOnGround = p && p.body ? p.body.blocked.down : true;
      update.call(this, time, delta);
      const q = this.player;
      if (!q || !q.body) return;
      const postOnGround = q.body.blocked.down;
      const dir = q.flipX ? -1 : 1;
      if (!preRolling && this.isRolling && preOnGround) {
        MoveVfx.dashDust(this, q.x - dir * 16, q.body.bottom, { flipX: dir < 0 });
      } else if (preRolling && !this.isRolling && postOnGround) {
        MoveVfx.dashDust(this, q.x + dir * 16, q.body.bottom, { flipX: dir > 0, scaleX: 0.82, scaleY: 0.76 });
      }
      if (preCanDJ && !q.getData("canDoubleJump") && !postOnGround) {
        MoveVfx.doubleJumpBurst(this, q.x, q.body.bottom);
      }
    };
  },
};

MoveVfx.install();

const IMPACT_FRAME_MS = 1300;
const IMPACT_FRAME_DEPTH = 6000;
const IMPACT_FRAME_DARK = 0.95;

const ImpactFrame = {
  active: null,
  serial: 0,

  start(scene, mb) {
    if (ImpactFrame.active || scene.isDead || (scene.parryDeath && scene.parryDeath.isActive())) return;
    const run = { scene, left: IMPACT_FRAME_MS, objects: [], keys: [] };
    const k = mb.k;
    run.boss = [mb.sprite, k && k.stuck, k && k.chain, k && k.sword]
      .filter((o) => o && o.visible)
      .map((o) => ImpactFrame.silhouette(run, o));
    run.point = ImpactFrame.contact(scene, mb.sprite);
    run.settle = () => ImpactFrame.freeze(run);
    run.abort = () => ImpactFrame.end(true);
    ImpactFrame.active = run;
    run.boom = Sfx.play(scene, "impact_boom", 0.96);
    scene.events.once("postupdate", run.settle);
    scene.events.once("shutdown", run.abort);
  },

  contact(scene, spr) {
    const a = scene.attackHitbox && scene.attackHitbox.body;
    const b = spr.body;
    if (a && a.enable && b) {
      const l = Math.max(a.left, b.left), r = Math.min(a.right, b.right);
      const t = Math.max(a.top, b.top), d = Math.min(a.bottom, b.bottom);
      if (l <= r && t <= d) return { x: Math.round((l + r) / 2), y: Math.round((t + d) / 2), dir: spr.x < scene.player.x ? -1 : 1 };
    }
    const c = spr.getCenter();
    return { x: Math.round(c.x), y: Math.round(c.y), dir: spr.x < scene.player.x ? -1 : 1 };
  },

  silhouette(run, obj) {
    const f = obj.frame;
    const w = f.realWidth, h = f.realHeight;
    const white = document.createElement("canvas");
    white.width = w;
    white.height = h;
    const wc = white.getContext("2d");
    wc.imageSmoothingEnabled = false;
    wc.drawImage(f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, f.x, f.y, f.cutWidth, f.cutHeight);
    wc.globalCompositeOperation = "source-in";
    wc.fillStyle = "#FFFFFF";
    wc.fillRect(0, 0, w, h);
    const black = document.createElement("canvas");
    black.width = w;
    black.height = h;
    const bc = black.getContext("2d");
    bc.drawImage(white, 0, 0);
    bc.globalCompositeOperation = "source-in";
    bc.fillStyle = "#000000";
    bc.fillRect(0, 0, w, h);
    const out = document.createElement("canvas");
    out.width = w + 2;
    out.height = h + 2;
    const oc = out.getContext("2d");
    for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) oc.drawImage(black, dx, dy);
    oc.drawImage(white, 1, 1);
    const key = "impact_frame_" + ImpactFrame.serial++;
    run.scene.textures.addCanvas(key, out);
    run.keys.push(key);
    return {
      key, x: obj.x, y: obj.y,
      originX: (obj.originX * w + 1) / (w + 2), originY: (obj.originY * h + 1) / (h + 2),
      scaleX: obj.scaleX, scaleY: obj.scaleY, rotation: obj.rotation, flipX: obj.flipX, flipY: obj.flipY,
    };
  },

  place(run, s, depth) {
    run.objects.push(run.scene.add.image(s.x, s.y, s.key)
      .setOrigin(s.originX, s.originY).setScale(s.scaleX, s.scaleY).setRotation(s.rotation)
      .setFlip(s.flipX, s.flipY).setDepth(depth));
  },

  burst(run) {
    const g = run.scene.add.graphics().setDepth(IMPACT_FRAME_DEPTH + 3);
    const { x, y, dir } = run.point;
    g.fillStyle(0xffffff, 1);
    const spike = (angle, from, to, half) => {
      const c = Math.cos(angle), s = Math.sin(angle);
      g.fillTriangle(
        x + c * from - s * half, y + s * from + c * half,
        x + c * from + s * half, y + s * from - c * half,
        x + c * to, y + s * to,
      );
    };
    const lengths = [62, 34, 88, 26, 54, 40, 96, 30, 70, 38, 80, 24, 58, 44];
    lengths.forEach((len, i) => spike((i / lengths.length) * Math.PI * 2 + 0.17, 14 + (i % 3) * 4, 14 + len, i % 2 ? 1.2 : 2.2));
    const slash = dir > 0 ? -0.42 : Math.PI + 0.42;
    spike(slash, 0, 170, 3);
    spike(slash + Math.PI, 0, 170, 3);
    for (let i = 0; i < 4; i++) spike((i * Math.PI) / 2 + Math.PI / 4, 0, 18, 4);
    g.fillCircle(x, y, 4);
    run.objects.push(g);
  },

  freeze(run) {
    const { scene } = run;
    if (scene.isDead || (scene.parryDeath && scene.parryDeath.isActive())) return ImpactFrame.end();
    const p = scene.player;
    const dark = scene.add.rectangle(p.x, p.y, 20000, 20000, 0x000000, IMPACT_FRAME_DARK).setDepth(IMPACT_FRAME_DEPTH);
    run.objects.push(dark);
    run.boss.forEach((s) => ImpactFrame.place(run, s, IMPACT_FRAME_DEPTH + 1));
    ImpactFrame.place(run, ImpactFrame.silhouette(run, p), IMPACT_FRAME_DEPTH + 2);
    ImpactFrame.burst(run);
    run.paused = scene.sound.sounds.filter((sound) => sound !== run.boom && sound.isPlaying);
    run.paused.forEach((sound) => sound.pause());
    run.touch = document.getElementById("touch-controls");
    if (run.touch) {
      run.touchOpacity = run.touch.style.opacity;
      run.touch.style.opacity = "0.15";
    }
    const sys = scene.sys;
    const step = Object.getPrototypeOf(sys).step;
    sys.step = (time, delta) => {
      run.left -= delta;
      if (run.left > 0) return;
      ImpactFrame.end(false, Math.max(0, time - scene.time.now - delta));
      sys.step(time, delta);
    };
    run.step = step;
  },

  end(shutdown, offset) {
    const run = ImpactFrame.active;
    if (!run) return;
    ImpactFrame.active = null;
    const { scene } = run;
    scene.events.off("postupdate", run.settle);
    scene.events.off("shutdown", run.abort);
    (run.paused || []).forEach((sound) => sound.isPaused && sound.resume());
    run.objects.forEach((o) => o.destroy());
    run.keys.forEach((key) => scene.textures.remove(key));
    if (run.touch) run.touch.style.opacity = run.touchOpacity;
    if (!run.step) return;
    delete scene.sys.step;
    if (shutdown) return;
    scene.sys.step = (time, delta) => run.step.call(scene.sys, time - offset, delta);
    scene.events.once("shutdown", () => {
      delete scene.sys.step;
    });
    scene.tweens.prevTime = Date.now();
    for (const key of Object.values(scene.keys || {})) if (key) key._justDown = false;
    scene.clearInputBuffers();
    scene.interactQueued = false;
  },
};

const PARRY_VFX = true;

if (PARRY_VFX) {
  const parrySheet = (scene) => {
    MoveVfx.sheet(scene, "vfx_parry_flash", 64, 64, [70, 55, 55, 50], (ctx, ox, oy, fw, fh, f) => {
      const px = MoveVfx.px;
      const W = "#FFFFFF", G = "#FFFFFF", B = "#FFFFFF";
      const cx = 31.5, cy = 31.5;
      const drawRing = (rm, hw, sparse) => {
        for (let y = 0; y < fh; y++) {
          for (let x = 0; x < fw; x++) {
            const d = Math.abs(Math.hypot(x - cx, y - cy) - rm);
            if (d > hw) continue;
            if (sparse && (x * 3 + y * 5) % sparse === 0) continue;
            px(ctx, ox, oy, x, y, 1, 1, d <= hw * 0.35 ? W : d <= hw * 0.72 ? G : B);
          }
        }
      };
      const drawStar = (mr, dr, cr) => {
        for (let y = 0; y < fh; y++) {
          for (let x = 0; x < fw; x++) {
            const dx = x - cx, dy = y - cy, ax = Math.abs(dx), ay = Math.abs(dy), r = Math.hypot(dx, dy);
            if (r <= cr) { px(ctx, ox, oy, x, y, 1, 1, W); continue; }
            const bx = Math.max(0.45, 2.4 * Math.pow(Math.max(0, 1 - ax / mr), 1.35));
            const by = Math.max(0.45, 2.4 * Math.pow(Math.max(0, 1 - ay / mr), 1.35));
            if (ax <= mr && ay <= bx) px(ctx, ox, oy, x, y, 1, 1, ax < mr * 0.56 && ay <= 0.7 ? W : ax < mr * 0.84 ? G : B);
            else if (ay <= mr && ax <= by) px(ctx, ox, oy, x, y, 1, 1, ay < mr * 0.56 && ax <= 0.7 ? W : ay < mr * 0.84 ? G : B);
            else if (r <= dr && Math.abs(ax - ay) <= 1.1) px(ctx, ox, oy, x, y, 1, 1, r < dr * 0.55 ? G : B);
          }
        }
      };
      if (f === 0) { drawRing(10.5, 1.4, 0); drawStar(26.5, 12.5, 4.2); }
      else if (f === 1) { drawRing(20.5, 1.8, 0); drawStar(17.0, 10.5, 2.4); }
      else if (f === 2) { drawRing(26.5, 1.1, 3); }
      else {
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          px(ctx, ox, oy, Math.round(cx + Math.cos(a) * 29), Math.round(cy + Math.sin(a) * 29), 1, 1, i % 2 === 0 ? G : B);
        }
      }
    });
  };

  const sparks = (scene, x, y, count, facingDir, colors, distMin, distMax, grav, durMin, durMax, depth) => {
    const baseAng = facingDir >= 0 ? 0 : Math.PI;
    for (let i = 0; i < count; i++) {
      const spread = (i / Math.max(1, count - 1) - 0.5) * 1.8 + (Math.random() - 0.5) * 0.2;
      const ang = baseAng + spread;
      const dist = distMin + Math.random() * (distMax - distMin);
      const r = scene.add.rectangle(Math.round(x), Math.round(y), i % 2 === 0 ? 5 : 4, i % 2 === 0 ? 1 : 2, colors[i % colors.length]).setDepth(depth);
      r.setRotation(ang);
      scene.tweens.add({
        targets: r,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist + grav,
        alpha: 0,
        duration: durMin + Math.random() * (durMax - durMin),
        ease: "Cubic.easeOut",
        onComplete: () => r.destroy(),
      });
    }
  };

  const burst = (scene, x, y, dir, scale, sparkCount, depth) => {
    parrySheet(scene);
    MoveVfx.spawn(scene, "vfx_parry_flash", x, y, { scaleX: scale, scaleY: scale, depth });
    sparks(scene, x, y, sparkCount, dir, [0xffffff], 24 * scale, 48 * scale, 10, 170, 230, depth + 0.1);
  };

  const heroBurst = (scene, reach, scale, sparkCount) => {
    const p = scene.player;
    const dir = p.flipX ? -1 : 1;
    burst(scene, p.x + dir * reach, p.body.center.y - 4, dir, scale, sparkCount, 16);
  };

  const intercept = Guard.intercept;
  Guard.intercept = (scene, dir, source) => {
    const result = intercept(scene, dir, source);
    if (result === "parry") heroBurst(scene, 16, 1.05, 9);
    return result;
  };

  const deflectArrow = Guard.deflectArrow;
  Guard.deflectArrow = (scene, arrow, dir) => {
    const deflected = deflectArrow(scene, arrow, dir);
    if (deflected) heroBurst(scene, 16, 1.15, 10);
    return deflected;
  };

  const resolve = ParryDeathEncounter.prototype.resolve;
  ParryDeathEncounter.prototype.resolve = function (outcome, reason) {
    const first = this.outcome === null;
    resolve.call(this, outcome, reason);
    if (first && outcome === "success") {
      const p = this.scene.player;
      const dir = p.flipX ? -1 : 1;
      burst(this.scene, p.x + dir * 12, p.y - 4, dir, 1.55, 14, DEATH_CONFIG.dimDepth + 2.5);
    }
  };
}
