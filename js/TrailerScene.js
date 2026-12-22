// Pure live-gameplay trailer reel (~34s continuous footage) built directly on GameScene.
// Zero title cards, zero letterbox bars, zero black fades, zero HUD, real physics/AI/hitboxes.
// Launch via ?trailer=1 or press [T] on the main menu. Isolated & sandboxed from real saves.
class TrailerScene extends GameScene {
  constructor() {
    super("TrailerScene");
  }

  static isEnabled() {
    try {
      return new URLSearchParams(window.location.search).get("trailer") === "1";
    } catch {
      return false;
    }
  }

  preload() {
    super.preload();
  }

  create() {
    // Sandbox SaveManager & Death spin count before super.create() builds the world.
    this._savedGlobals = {
      write: SaveManager.write,
      inspect: SaveManager.inspect,
      campaign: SaveManager.campaign,
      forcedSpinFrames: PARRY_DEATH_CONFIG.forcedSpinFrames,
      showAreaBanner: typeof WorldMapHUD !== "undefined" ? WorldMapHUD.showAreaBanner : null,
      audioStart: typeof AudioDirector !== "undefined" ? AudioDirector.start : null,
    };

    SaveManager.write = () => true;
    SaveManager.inspect = () => ({ status: "none" });
    SaveManager.startNewCampaign();
    SaveManager.inspect = () => ({ status: "ok", data: SaveManager.campaign });
    ["cathedral_key", "cathedral_unlocked", "Famine_ThreshingBarn:miniboss:2:done"].forEach((f) => SaveManager.setFlag(f));
    SaveManager.campaign.parryDeathUsed = false;
    PARRY_DEATH_CONFIG.forcedSpinFrames = 8;

    // Suppress area-name banners so zero HUD text ever pops over footage.
    if (typeof WorldMapHUD !== "undefined") {
      WorldMapHUD.showAreaBanner = () => {};
    }

    // Hide fullscreen cover BEFORE super.create() so GameScene never pauses on launch.
    const preOverlay = document.getElementById("fullscreen-overlay");
    if (preOverlay) preOverlay.style.display = "none";

    super.create({});

    // Cancel Spawn beam cutscene — frame 1 is immediate live gameplay.
    this.isSpawning = false;
    this.spawnSettling = false;
    if (this.spawnBeam && this.spawnBeam.active) {
      this.spawnBeam.destroy();
      this.spawnBeam = null;
    }
    this.player.setVisible(true);
    this.player.setAlpha(1);
    this.player.anims.play("idle", true);
    this.cameras.main.setZoom(2.5);
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08, 0, 0);

    // Hide all gameplay HUD, debug overlays, fullscreen prompt, and mouse cursor.
    this.hideAllHud();
    this.setHitboxDebug(false);
    this._prevCursor = document.body.style.cursor;
    document.body.style.cursor = "none";
    this.input.setDefaultCursor("none");
    const overlay = document.getElementById("fullscreen-overlay");
    if (overlay) overlay.style.display = "none";

    // Suppress the full-screen text victory splash when parrying Death (keep crack, flash, shatter, shake, revive).
    if (this.parryDeath) {
      this.parryDeath.showVictoryImage = () => {
        Sfx.play(this, "parry_death_stomp", 0.95);
      };
    }

    // Master limiter so simultaneous combat SFX & BGM never clip.
    this.installMasterLimiter();

    // Crisp nearest-neighbor pixel VFX sheets driven by real gameplay events.
    this.ensureVfxTextures();

    // Disable virtual-key blockers from user mouse state.
    this.ignorePointerUntilUp = true;

    // Bind [R] replay & [ESC] exit cleanly (GameScene's requestPause is a no-op here).
    this._onTrailerReplay = (ev) => {
      if (!ev.repeat) this.restartReel();
    };
    this._onTrailerExit = (ev) => {
      if (!ev.repeat) this.exitToMenu();
    };
    this.input.keyboard.on("keydown-R", this._onTrailerReplay);
    this.input.keyboard.on("keydown-ESC", this._onTrailerExit);

    this.events.once("shutdown", () => this.cleanupTrailer());
    this.events.once("destroy", () => this.cleanupTrailer());

    // Clear initial campaign-spawned enemies before our curated arenas spawn live packs.
    this.restartReel();
  }

  requestPause() {
    // Recording mode: ignore GameScene's P/ESC pause menu.
  }

  hideAllHud() {
    [this.hudBar, this.hudHp, this.hudDelay, this.hudStamina, this.hudStamDelay].forEach((el) => {
      if (el) el.setVisible(false).setAlpha(0);
    });
    if (this.mapPanel) this.mapPanel.setVisible(false);
    if (this.areaBanner) this.areaBanner.setVisible(false);
    if (this.portalPrompt) this.portalPrompt.setVisible(false);
    if (this._hkHud && this._hkHud.container) this._hkHud.container.setVisible(false);
  }

  installMasterLimiter() {
    if (!this.sound || !this.sound.context || !this.sound.masterVolumeNode) return;
    if (this.sound.__trailerLimiterInstalled) return;
    try {
      const ctx = this.sound.context;
      const master = this.sound.masterVolumeNode;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 6;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.15;
      master.disconnect();
      master.connect(limiter);
      limiter.connect(ctx.destination);
      this.sound.__trailerLimiterInstalled = true;
    } catch {
      // Non-WebAudio fallback safe no-op
    }
  }

  ensureVfxTextures() {
    const makeSheet = (key, fw, fh, count, drawFn) => {
      if (this.textures.exists(key)) return;
      const canvas = document.createElement("canvas");
      canvas.width = fw * count;
      canvas.height = fh;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      for (let i = 0; i < count; i++) drawFn(ctx, i * fw, 0, fw, fh, i);
      const tex = this.textures.addCanvas(key, canvas);
      for (let i = 0; i < count; i++) tex.add(i, 0, i * fw, 0, fw, fh);
    };
    const px = (ctx, ox, oy, x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(ox + x, oy + y, w, h);
    };

    // Sweeping dash dust crescent (canonical RIGHT, flipX=true for LEFT)
    makeSheet("trailer_dash_dust", 48, 32, 5, (ctx, ox, oy, fw, fh, f) => {
      const HI = "#EAEAE6", MID = "#9E9B95", DK = "#5E5C58", DEEP = "#383634";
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
        [[26, 30, DK], [18, 29, DK], [12, 26, MID], [8, 21, MID], [8, 15, HI], [11, 10, HI], [17, 7, HI], [21, 5, MID]].forEach(([x, y, c]) => px(ctx, ox, oy, x, y, 2, 2, c));
      } else {
        [[22, 29, DK], [12, 24, DK], [8, 17, MID], [11, 10, HI], [18, 6, MID]].forEach(([x, y, c]) => px(ctx, ox, oy, x, y, 1, 1, c));
      }
    });
    this.createAnimOnce({ key: "t_dash_dust", frames: [45, 65, 60, 55, 55].map((duration, frame) => ({ key: "trailer_dash_dust", frame, duration })), repeat: 0 });

    // 4-frame Double-Jump air-burst shockwave
    makeSheet("trailer_dj_burst", 48, 36, 4, (ctx, ox, oy, fw, fh, f) => {
      const W = "#FFFFFF", HI = "#EAEAE6", MID = "#9E9B95", DK = "#5E5C58";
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
        [[23, 30, W], [23, 33, DK], [16, 28, MID], [31, 28, MID], [9, 22, MID], [38, 22, MID], [5, 15, DK], [42, 15, DK]].forEach(([x, y, c]) => px(ctx, ox, oy, x, y, 2, 2, c));
      }
    });
    this.createAnimOnce({ key: "t_dj_burst", frames: [45, 70, 60, 55].map((duration, frame) => ({ key: "trailer_dj_burst", frame, duration })), repeat: 0 });

    // Sweeping sword slash arc
    makeSheet("trailer_slash_arc", 64, 48, 4, (ctx, ox, oy, fw, fh, f) => {
      const HI = "#EAEAE6", MID = "#7A8280", DK = "#3D4240";
      const drawArc = (cx, cy, rx, ry, a0, a1, thick, sparse) => {
        for (let y = 0; y < fh; y++) {
          for (let x = 0; x < fw; x++) {
            const dx = (x - cx) / rx, dy = (y - cy) / ry;
            const d = Math.hypot(dx, dy);
            if (d > 1.03) continue;
            const ang = Math.atan2(dy, dx);
            if (ang < a0 || ang > a1) continue;
            const t = (ang - a0) / (a1 - a0);
            const band = (thick * Math.sin(Math.PI * t) ** 0.75) / rx;
            if (d < 1.03 - band) continue;
            if (sparse && (x * 5 + y * 7) % sparse === 0) continue;
            const n = (1.03 - d) / band;
            px(ctx, ox, oy, x, y, 1, 1, n < 0.28 ? HI : n < 0.65 ? MID : DK);
          }
        }
      };
      if (f === 0) drawArc(12, 24, 40, 20, -0.95, 0.25, 6.5, 0);
      else if (f === 1) drawArc(14, 24, 42, 21.5, -1.18, 1.18, 10.5, 0);
      else if (f === 2) drawArc(16, 25, 41, 21, -0.85, 1.28, 5.5, 4);
      else drawArc(17, 26, 40, 20, -0.2, 1.32, 2.6, 2);
    });
    this.createAnimOnce({ key: "t_slash_arc", frames: [40, 50, 45, 45].map((duration, frame) => ({ key: "trailer_slash_arc", frame, duration })), repeat: 0 });

    // Directional hit impact flash
    makeSheet("trailer_hit_impact", 36, 36, 4, (ctx, ox, oy, fw, fh, f) => {
      const W = "#FFFFFF", HI = "#EAEAE6", ASH = "#A8A298", BL = "#8C2323";
      if (f === 0) {
        for (let i = -10; i <= 10; i++) {
          px(ctx, ox, oy, 18 + i, 18 - i, 2, 2, Math.abs(i) < 5 ? W : Math.abs(i) < 8 ? HI : BL);
          if (Math.abs(i) < 7) px(ctx, ox, oy, 18 + i, 18 + i, 2, 2, Math.abs(i) < 3 ? W : ASH);
        }
      } else if (f === 1) {
        for (let i = 0; i < 14; i++) {
          px(ctx, ox, oy, 16 + i, 17 - Math.floor(i * 0.6), 2, 2, i < 5 ? W : i < 10 ? ASH : BL);
          px(ctx, ox, oy, 16 + i, 19 + Math.floor(i * 0.45), 2, 1, i < 6 ? HI : BL);
        }
      } else if (f === 2) {
        [[24, 9, HI], [29, 8, BL], [26, 16, ASH], [30, 14, BL], [25, 24, BL], [28, 26, ASH]].forEach(([x, y, c]) => px(ctx, ox, oy, x, y, 2, 2, c));
      } else {
        [[29, 7, ASH], [33, 12, BL], [31, 25, BL]].forEach(([x, y, c]) => px(ctx, ox, oy, x, y, 1, 1, c));
      }
    });
    this.createAnimOnce({ key: "t_hit_impact", frames: [40, 45, 45, 40].map((duration, frame) => ({ key: "trailer_hit_impact", frame, duration })), repeat: 0 });

    // Parry 4-point star flare + expanding radial tarnished-gold shockwave ring
    makeSheet("trailer_parry_flash", 64, 64, 4, (ctx, ox, oy, fw, fh, f) => {
      const W = "#FFFFFF", G = "#E6C27A", B = "#A88246";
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
    this.createAnimOnce({ key: "t_parry_flash", frames: [70, 55, 55, 50].map((duration, frame) => ({ key: "trailer_parry_flash", frame, duration })), repeat: 0 });
  }

  spawnVfx(key, anim, x, y, opts = {}) {
    const sp = this.add.sprite(Math.round(x), Math.round(y), key, 0);
    sp.setDepth(opts.depth ?? 15);
    if (opts.originX !== undefined || opts.originY !== undefined) sp.setOrigin(opts.originX ?? 0.5, opts.originY ?? 0.5);
    if (opts.flipX) sp.setFlipX(true);
    if (opts.scaleX !== undefined) sp.setScale(opts.scaleX, opts.scaleY ?? opts.scaleX);
    sp.play(anim);
    sp.once("animationcomplete", () => sp.destroy());
    return sp;
  }

  spawnSparks(x, y, count, facingDir, colors, distMin, distMax, grav, durMin, durMax, depth = 16) {
    const baseAng = facingDir >= 0 ? 0 : Math.PI;
    for (let i = 0; i < count; i++) {
      const spread = (i / Math.max(1, count - 1) - 0.5) * 1.8 + (Math.random() - 0.5) * 0.2;
      const ang = baseAng + spread;
      const dist = distMin + Math.random() * (distMax - distMin);
      const r = this.add.rectangle(Math.round(x), Math.round(y), i % 2 === 0 ? 5 : 4, i % 2 === 0 ? 1 : 2, colors[i % colors.length]).setDepth(depth);
      r.setRotation(ang);
      this.tweens.add({
        targets: r,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist + grav,
        alpha: 0,
        duration: durMin + Math.random() * (durMax - durMin),
        ease: "Cubic.easeOut",
        onComplete: () => r.destroy(),
      });
    }
  }

  spawnParryBurst(x, y, dir, scale = 1, sparkCount = 9, depth = 16) {
    this.spawnVfx("trailer_parry_flash", "t_parry_flash", x, y, { scaleX: scale, scaleY: scale, depth });
    this.spawnSparks(x, y, sparkCount, dir, [0xffffff, 0xe6c27a, 0xa88246], 24 * scale, 48 * scale, 10, 170, 230, depth + 0.1);
  }

  // Hook real sword swings to spawn the sweeping pixel slash arc.
  startSwing(key) {
    const ok = super.startSwing(key);
    if (ok && this.player && this.player.active) {
      const dir = this.player.flipX ? -1 : 1;
      this.time.delayedCall(35, () => {
        if (!this.player || !this.player.active) return;
        const sc = key === "attack2" ? 1.12 : 1.0;
        this.spawnVfx("trailer_slash_arc", "t_slash_arc", this.player.x + dir * 24, this.player.y + 22, {
          flipX: dir < 0,
          scaleX: sc,
          scaleY: sc,
          depth: 15,
        });
      });
    }
    return ok;
  }

  // Hook real enemy hits to spawn directional crimson/ash impact bursts & track live hit telemetry.
  damageEnemy(enemy, amount, hitKey = this.strikeId) {
    const prevHp = enemy && enemy.getData ? enemy.getData("hp") : 0;
    const prevStrike = enemy && enemy.getData ? enemy.getData("lastHitStrike") : null;
    super.damageEnemy(enemy, amount, hitKey);
    const newHp = enemy && enemy.getData ? enemy.getData("hp") : 0;
    if (enemy && enemy.active && newHp < prevHp && prevStrike !== hitKey) {
      this._stats.hitsLanded++;
      if (this._segmentName === "counter_finish") this._stats.postReviveCounterHits++;
      const dir = enemy.x < this.player.x ? -1 : 1;
      const hx = (this.player.x + enemy.x) * 0.5 + dir * 6;
      const hy = enemy.body ? enemy.body.center.y : enemy.y;
      this.spawnVfx("trailer_hit_impact", "t_hit_impact", hx, hy, { flipX: dir < 0, depth: 16 });
      this.spawnSparks(hx, hy, 6, dir, [0x8c2323, 0xa8a298], 14, 28, 8, 150, 210, 16);
    }
  }

  // Hook hurtPlayer for live boss parry (Segment 3) & regular enemy parry VFX.
  hurtPlayer(amount, knockbackDirection, source = null) {
    const p = this.player;
    const isBoss = source && source.getData && source.getData("kind") === "boss";

    // Live mid-fight Boss Parry against Famine during Segment 3
    if (isBoss && this._allowBossParry && Guard.isGuarding(this) && Guard.facesAttacker(this, knockbackDirection) && Guard.inParryWindow(this)) {
      this._stats.bossParries++;
      const px = p.x + (p.flipX ? -18 : 18);
      const py = p.body ? p.body.center.y - 4 : p.y + 18;
      Guard.parryFeedback(this);
      this.spawnParryBurst(px, py, p.flipX ? -1 : 1, 1.32, 12, 16);
      const boss = this.hollowKing;
      if (boss && boss.sprite && boss.sprite.active) {
        HollowKingBoss.rest(boss, this.time.now, 1450);
        boss.hurtMs = 0;
        boss.sprite.setTint(0x8a8aa0);
        this.time.delayedCall(620, () => {
          if (boss.sprite && boss.sprite.active && !boss.defeated) boss.sprite.clearTint();
        });
      }
      this._bossParryStaggerUntil = this.time.now + 1350;
      return true;
    }

    const wasStunned = source && source.getData ? source.getData("state") === "stunned" : false;
    const prevHp = p.getData("hp");
    const res = super.hurtPlayer(amount, knockbackDirection, source);
    const nowStunned = source && source.getData ? source.getData("state") === "stunned" : false;
    if (nowStunned && !wasStunned) {
      this._stats.enemyParries++;
      const px = p.x + (p.flipX ? -16 : 16);
      const py = p.body ? p.body.center.y - 4 : p.y + 18;
      this.spawnParryBurst(px, py, p.flipX ? -1 : 1, 1.05, 9, 16);
    }
    if (this.parryDeath && this.parryDeath.isActive() && !this._stats.deathTriggered) {
      this._stats.deathTriggered = true;
    }
    // Keep health healthy in segments 1-3 so fights flow fast and hero never dies early.
    if (this._segmentName !== "death_parry" && !this.parryDeath.isActive() && p.getData("hp") < Math.min(prevHp, 60)) {
      p.setData("hp", 75);
    }
    return res;
  }

  // Virtual input helpers feeding the real GameScene keyboard & Guard systems.
  setInput({ left = false, right = false, up = false, down = false } = {}) {
    if (!this.keys || !this.cursors) return;
    this.keys.a.isDown = left;
    this.cursors.left.isDown = left;
    this.keys.d.isDown = right;
    this.cursors.right.isDown = right;
    this.keys.w.isDown = up;
    this.cursors.up.isDown = up;
    this.keys.s.isDown = down;
    this.cursors.down.isDown = down;
  }

  tapJump() {
    this.jumpBufferedUntil = this.time.now + FEEL_CONFIG.jumpBufferMs;
  }

  tapDash() {
    this.player.setData("stamina", this.player.getData("maxStamina"));
    this.rollBufferedUntil = this.time.now + FEEL_CONFIG.actionBufferMs;
  }

  tapAttack() {
    this.player.setData("stamina", this.player.getData("maxStamina"));
    if (this.isAttacking) this.comboQueued = true;
    else this.attackBufferedUntil = this.time.now + FEEL_CONFIG.actionBufferMs;
  }

  tapParry(faceDir = null) {
    if (faceDir !== null) this.player.setFlipX(faceDir < 0);
    this.player.setData("stamina", this.player.getData("maxStamina"));
    if (this.guard) this.guard.lastParryAt = -Infinity;
    this.isAttacking = false;
    this.isRolling = false;
    this.player.setData("knockbackUntil", 0);
    Guard.press(this);
  }

  faceX(targetX) {
    this.player.setFlipX(targetX < this.player.x);
  }

  // Clear regular room enemies when hard-cutting to a fresh encounter.
  clearArenaEnemies() {
    ["rats", "archers", "arrows", "starved", "crows", "rotCarriers", "sporeClouds", "gutCrawlers"].forEach((k) => {
      if (this[k] && typeof this[k].clear === "function") this[k].clear(true, true);
    });
  }

  findFloorY(x, room) {
    const startY = room ? room.minY + 120 : 0;
    const endY = room ? room.maxY : 1200;
    for (let y = startY; y < endY; y += 8) {
      const hit = this.physics.overlapRect(x - 4, y, 8, 12, false, true)
        .some((b) => b.gameObject && this.ground.contains(b.gameObject) && !b.gameObject.isRope && !b.gameObject.isPlatform);
      if (hit) {
        // Refine to exact top edge
        let fy = y;
        const blocks = this.physics.overlapRect(x - 4, y, 8, 16, false, true)
          .filter((b) => b.gameObject && this.ground.contains(b.gameObject) && !b.gameObject.isRope && !b.gameObject.isPlatform);
        if (blocks.length) fy = Math.min(...blocks.map((b) => b.top));
        return fy;
      }
    }
    return room ? room.floorY : 380;
  }

  enterArena(templateName, xFrac = 0.25) {
    const room = this.roomEntries.find((r) => r.template === templateName) || this.roomEntries[0];
    if (!room) return null;
    this.clearArenaEnemies();
    this.clearHitstop();
    this.clearInputBuffers();
    this.isAttacking = false;
    this.isRolling = false;
    this.isDead = false;
    this.setInput({});

    this.currentWing = room.wing || "main";
    this.currentRoomEntry = room;
    this.applyWingCameraBounds(this.currentWing);

    const startX = Math.round(room.minX + (room.maxX - room.minX) * xFrac);
    const floorY = this.findFloorY(startX, room);
    this.player.body.reset(startX, floorY - 50);
    this.player.setVelocity(0, 0);
    this.player.setFlipX(false);
    this.player.setData("hp", 100);
    this.player.setData("stamina", 100);
    this.player.setData("hitInvulnerableUntil", 0);
    this.player.setData("knockbackUntil", 0);
    this.player.anims.play("idle", true);
    this.cameras.main.setZoom(2.5);
    this.cameras.main.centerOn(startX, floorY - 50);
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08, 0, 0);
    return { room, x: startX, floorY };
  }

  restartReel() {
    this._reelMs = 0;
    this._segElapsed = 0;
    this._reelComplete = false;
    this._prevRolling = false;
    this._prevCanDJ = false;
    this._prevDeflects = this.guard ? this.guard.deflects : 0;
    this._allowBossParry = false;
    this._bossParryStaggerUntil = 0;
    this._deathStrikeSeenAt = null;
    this._deathParryFired = false;
    this._stats = {
      dashes: 0,
      doubleJumps: 0,
      hitsLanded: 0,
      enemyParries: 0,
      arrowDeflects: 0,
      bossParries: 0,
      deathTriggered: false,
      deathParried: false,
      postReviveCounterHits: 0,
    };

    // Reset ParryDeath opportunity cleanly if restarting mid-run or looping.
    if (this.parryDeath && this.parryDeath.isActive()) {
      this.parryDeath.destroy();
      this.clearDeathDimNow && this.clearDeathDimNow();
      this.physics.resume();
    }
    if (SaveManager.campaign) SaveManager.campaign.parryDeathUsed = false;

    this.startSegment1();
  }

  // -------------------------------------------------------------------------
  // SEGMENT 1 (0.0s – 6.8s): Combat Flow vs. Crawler & Starved
  // -------------------------------------------------------------------------
  startSegment1() {
    this._segmentName = "combat_flow";
    this._segPhase = 0;
    this._lastActionAt = 0;
    const arena = this.enterArena("Famine_ThreshingBarn", 0.24);
    if (!arena) return;
    if (typeof AudioDirector !== "undefined") AudioDirector.start(this);
    const { x, floorY } = arena;
    this._arenaFloorY = floorY;
    this._segCrawler = GutCrawler.spawn(this, x + 135, floorY - 50);
    this._segStarved = Starved.spawn(this, x + 245, floorY - 50);
  }

  stepSegment1(now) {
    const p = this.player;
    const cr = this._segCrawler && this._segCrawler.active && this._segCrawler.getData("hp") > 0 ? this._segCrawler : null;
    const st = this._segStarved && this._segStarved.active && this._segStarved.getData("hp") > 0 ? this._segStarved : null;

    p.setData("stamina", 100);
    if (p.getData("hp") < 65) p.setData("hp", 80);

    if (cr) {
      const dx = cr.x - p.x;
      const dist = Math.abs(dx);
      if (this._segPhase === 0) {
        this.setInput({ right: true });
        if (dist <= 74 && p.body.blocked.down) {
          this.tapDash();
          this._segPhase = 1;
          this._lastActionAt = now;
        }
      } else {
        if (!this.isRolling) {
          this.faceX(cr.x);
          if (dist > 34) this.setInput({ left: dx < 0, right: dx > 0 });
          else {
            this.setInput({});
            if (now - this._lastActionAt > 240) {
              this.tapAttack();
              this._lastActionAt = now;
            }
          }
        }
      }
      return;
    }

    if (st) {
      const dx = st.x - p.x;
      const dist = Math.abs(dx);
      const stState = st.getData("state");
      if (this._segPhase < 2) {
        this._segPhase = 2;
        this._stDashDone = false;
        this._stJumpAt = now + 220;
      }
      // Double-jump cleanly over the Starved's lunge!
      if (this._segPhase === 2 && now >= this._stJumpAt && p.body.blocked.down && dist < 115) {
        this.setInput({ right: dx > 0, left: dx < 0 });
        this.tapJump();
        this._segPhase = 3;
        this._stDJAt = now + 220;
        return;
      }
      if (this._segPhase === 3 && now >= this._stDJAt && !p.body.blocked.down) {
        this.setInput({ right: dx > 0, left: dx < 0 });
        this.tapJump();
        this._segPhase = 4;
        return;
      }
      // Bait lunge -> dash away -> punish clumsy stumble/ground recovery!
      if (!this._stDashDone && (stState === "windup" || stState === "lunge") && dist < 85 && p.body.blocked.down) {
        this.player.setFlipX(dx > 0);
        this.tapDash();
        this._stDashDone = true;
        this._lastActionAt = now;
        return;
      }
      if (dist > 34) {
        this.setInput({ left: dx < 0, right: dx > 0 });
      } else {
        this.setInput({});
        this.faceX(st.x);
        if (now - this._lastActionAt > 220) {
          this.tapAttack();
          this._lastActionAt = now;
        }
      }
      return;
    }

    // Both down early — keep moving right energetically into next beat.
    this.setInput({ right: true });
    if (this._reelMs > 6800) this.startSegment2();
  }

  // -------------------------------------------------------------------------
  // SEGMENT 2 (8.5s – 16.5s): Live Parry Chain (Crawler -> Crow -> Archer)
  // -------------------------------------------------------------------------
  startSegment2() {
    this._segmentName = "parry_chain";
    this._seg2Start = this._reelMs;
    this._seg2Stage = "crawler";
    this._lastActionAt = 0;
    const arena = this.enterArena("Famine_PilgrimsRefuge", 0.28);
    if (!arena) return;
    this._arenaFloorY = arena.floorY;
    this._seg2Crawler = GutCrawler.spawn(this, arena.x + 115, arena.floorY - 50);
    this._seg2Crawler.setData("nextRushAt", 0);
  }

  stepSegment2(now) {
    const p = this.player;
    const el = this._reelMs - this._seg2Start;
    p.setData("stamina", 100);
    if (p.getData("hp") < 65) p.setData("hp", 80);

    // 2A: Live Crawler Parry + Riposte
    if (this._seg2Stage === "crawler") {
      const cr = this._seg2Crawler && this._seg2Crawler.active && this._seg2Crawler.getData("hp") > 0 ? this._seg2Crawler : null;
      if (!cr || el > 2900) {
        this.clearArenaEnemies();
        this._seg2Stage = "crow";
        this._seg2CrowStart = this._reelMs;
        this._seg2Crow = CarrionCrow.spawn(this, p.x + 108, this._arenaFloorY - 82);
        this._seg2Crow.setData("nextDiveAt", 0);
        this._seg2CrowParried = false;
        this._seg2CrowJumped = false;
        return;
      }
      const dx = cr.x - p.x;
      const dist = Math.abs(dx);
      const state = cr.getData("state");
      if (state === "stunned") {
        this.faceX(cr.x);
        if (dist > 34) this.setInput({ right: dx > 0, left: dx < 0 });
        else {
          this.setInput({});
          if (now - this._lastActionAt > 200) {
            this.tapAttack();
            this._lastActionAt = now;
          }
        }
        return;
      }
      if (state === "rush" && dist < 56) {
        this.setInput({});
        this.tapParry(dx >= 0 ? 1 : -1);
        this._lastActionAt = now;
        return;
      }
      // Step in to provoke rush if needed
      if (dist > 82) this.setInput({ right: dx > 0, left: dx < 0 });
      else {
        this.setInput({});
        this.faceX(cr.x);
        if (el > 1000 && state === "patrol" && cr.body.blocked.down) {
          cr.setData("state", "telegraph");
          cr.anims.play("crawler_telegraph", true);
        }
      }
      return;
    }

    // 2B: Jump-Parry on swooping Crow
    if (this._seg2Stage === "crow") {
      const crow = this._seg2Crow && this._seg2Crow.active && this._seg2Crow.getData("hp") > 0 ? this._seg2Crow : null;
      const cEl = this._reelMs - this._seg2CrowStart;
      if (!crow || cEl > 2800) {
        this.clearArenaEnemies();
        this._seg2Stage = "archer";
        this._seg2ArcherStart = this._reelMs;
        const room = this.currentRoomEntry;
        const heroX = room ? Math.round(room.minX + (room.maxX - room.minX) * 0.28) : p.x;
        const heroFloorY = this.findFloorY(heroX, room);
        this.player.body.reset(heroX, heroFloorY - 50);
        this.player.setVelocity(0, 0);
        this.player.setFlipX(false);
        this._arenaFloorY = heroFloorY;
        const archerX = heroX + 150;
        const archerFloorY = this.findFloorY(archerX, room);
        this._seg2Archer = HollowArcher.spawn(this, archerX, archerFloorY - 50);
        this._seg2Archer.setData("retreatCooldownUntil", this.time.now + 6000);
        this._seg2Archer.setData("lastSeenAt", this.time.now);
        HollowArcher.face(this._seg2Archer, -1);
        this._seg2ParryFired = false;
        this._seg2ArcherDashed = false;
        this._seg2DeflectBaseline = this._stats.arrowDeflects;
        return;
      }
      const dx = crow.x - p.x;
      const dist = Math.abs(dx);
      const state = crow.getData("state");
      if (state === "stunned") {
        this._seg2CrowParried = true;
        this.faceX(crow.x);
        if (dist > 34) this.setInput({ right: dx > 0, left: dx < 0 });
        else {
          this.setInput({});
          if (now - this._lastActionAt > 200) {
            this.tapAttack();
            this._lastActionAt = now;
          }
        }
        return;
      }
      if (!this._seg2CrowJumped && (state === "dive" || cEl > 850) && dist < 86 && p.body.blocked.down) {
        this.faceX(crow.x);
        this.tapJump();
        this._seg2CrowJumped = true;
      }
      if (state === "dive" && dist < 56) {
        this.setInput({});
        this.tapParry(dx >= 0 ? 1 : -1);
        return;
      }
      if (cEl > 700 && state === "patrol") {
        crow.setData("state", "telegraph");
        crow.anims.play("crow_telegraph", true);
      }
      this.setInput({ right: dx > 55 });
      return;
    }

    // 2C: Hollow Archer Live Arrow Deflect Parry -> Dash-in Finisher
    if (this._seg2Stage === "archer") {
      const ar = this._seg2Archer && this._seg2Archer.active && this._seg2Archer.getData("hp") > 0 ? this._seg2Archer : null;
      const aEl = this._reelMs - this._seg2ArcherStart;
      if (!ar || aEl > 3900) {
        this.startSegment3();
        return;
      }
      const deflectedNow = this._stats.arrowDeflects > this._seg2DeflectBaseline;
      if (!deflectedNow) {
        this.setInput({});
        this.faceX(ar.x);
        ar.setData("lastSeenAt", now);
        if (aEl > 180 && ar.getData("state") === "idle") {
          ar.setData("state", "draw");
          HollowArcher.face(ar, p.x < ar.x ? -1 : 1);
          ar.anims.play("archer_draw", true);
        }
        const incoming = this.arrows
          ? this.arrows.getChildren().find((a) => a.active && !a.getData("deflected") && Math.abs(a.x - p.x) < 48 && Math.abs(a.y - p.body.center.y) < 46)
          : null;
        if (incoming && !this._seg2ParryFired) {
          this._seg2ParryFired = true;
          this.tapParry(incoming.x >= p.x ? 1 : -1);
        }
        return;
      }
      // Arrow deflected! Immediately dash into Archer and finish.
      const dx = ar.x - p.x;
      if (!this._seg2ArcherDashed && p.body.blocked.down) {
        this.faceX(ar.x);
        this.tapDash();
        this._seg2ArcherDashed = true;
        return;
      }
      if (Math.abs(dx) > 34) this.setInput({ right: dx > 0, left: dx < 0 });
      else {
        this.setInput({});
        this.faceX(ar.x);
        if (now - this._lastActionAt > 200) {
          this.tapAttack();
          this._lastActionAt = now;
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // SEGMENT 3 (16.5s – 25.5s): Live Boss Fight vs. Famine (Dodge, Jump, Parry)
  // -------------------------------------------------------------------------
  startSegment3() {
    this._segmentName = "boss_fight";
    this._seg3Start = this._reelMs;
    this._seg3Phase = "combo_dodge";
    this._allowBossParry = true;
    this._bossParryStaggerUntil = 0;
    this._lastActionAt = 0;

    const arena = this.enterArena("Level_4", 0.34);
    if (!arena) return;
    const boss = this.hollowKing;
    if (!boss || !boss.sprite || !boss.sprite.active) {
      this.startSegment4();
      return;
    }

    // Engage Famine immediately on frame 1 of the Cathedral cut (HUD remains hidden).
    boss.defeated = false;
    boss.engaged = true;
    boss.sprite.setData("hp", boss.maxHp);
    boss.sprite.clearTint();
    boss.sprite.setPosition(arena.x + 150, arena.floorY);
    HollowKingBoss.face(boss, -1);
    HollowKingBoss.beginAttack(this, boss, "combo");
    if (typeof AudioDirector !== "undefined") AudioDirector.boss(this);
    if (this._hkHud && this._hkHud.container) this._hkHud.container.setVisible(false);

    this._seg3DidDash = false;
    this._seg3DidJump = false;
    this._seg3DidDJ = false;
    this._seg3ParryAttempted = false;
  }

  stepSegment3(now) {
    const p = this.player;
    const boss = this.hollowKing;
    if (!boss || !boss.sprite || !boss.sprite.active || boss.defeated) {
      this.startSegment4();
      return;
    }
    const el = this._reelMs - this._seg3Start;
    p.setData("stamina", 100);
    if (p.getData("hp") < 65) p.setData("hp", 80);

    const dx = boss.sprite.x - p.x;
    const dist = Math.abs(dx);

    // Phase 3A: Dash under Famine's sweeping combo -> immediate punish slash
    if (this._seg3Phase === "combo_dodge") {
      if (!this._seg3DidDash && el > 520 && p.body.blocked.down) {
        this.faceX(boss.sprite.x);
        this.tapDash();
        this._seg3DidDash = true;
        return;
      }
      if (this._seg3DidDash && !this.isRolling) {
        if (dist > 48) this.setInput({ right: dx > 0, left: dx < 0 });
        else {
          this.setInput({});
          this.faceX(boss.sprite.x);
          if (now - this._lastActionAt > 240) {
            this.tapAttack();
            this._lastActionAt = now;
          }
        }
      }
      if (el > 3100) {
        this._seg3Phase = "weigh_jump";
        this._seg3PhaseAt = this._reelMs;
        HollowKingBoss.beginAttack(this, boss, "weigh");
      }
      return;
    }

    // Phase 3B: Jump + Double Jump cleanly over Famine's erupting Weighing roots
    if (this._seg3Phase === "weigh_jump") {
      const pEl = this._reelMs - this._seg3PhaseAt;
      if (!this._seg3DidJump && pEl > 1100 && p.body.blocked.down) {
        this.setInput({ right: dx > 0, left: dx < 0 });
        this.tapJump();
        this._seg3DidJump = true;
        this._seg3DJAt = now + 220;
        return;
      }
      if (this._seg3DidJump && !this._seg3DidDJ && now >= this._seg3DJAt && !p.body.blocked.down) {
        this.setInput({ right: dx > 0, left: dx < 0 });
        this.tapJump();
        this._seg3DidDJ = true;
        return;
      }
      if (this._seg3DidDJ && p.body.blocked.down) {
        if (dist > 48) this.setInput({ right: dx > 0, left: dx < 0 });
        else {
          this.setInput({});
          this.faceX(boss.sprite.x);
          if (now - this._lastActionAt > 220) {
            this.tapAttack();
            this._lastActionAt = now;
          }
        }
      }
      if (pEl > 2900) {
        this._seg3Phase = "boss_parry";
        this._seg3PhaseAt = this._reelMs;
        this._seg3ParryAttempted = false;
        // Move hero right into parry distance facing Famine
        const targetX = boss.sprite.x - 86;
        p.setData("hitInvulnerableUntil", 0);
        this.setInput({ right: p.x < targetX - 6, left: p.x > targetX + 6 });
        HollowKingBoss.beginAttack(this, boss, "combo");
      }
      return;
    }

    // Phase 3C: Live Mid-Fight Boss Parry -> Punish combo!
    if (this._seg3Phase === "boss_parry") {
      const pEl = this._reelMs - this._seg3PhaseAt;
      if (this._stats.bossParries > 0 && now < this._bossParryStaggerUntil) {
        this.faceX(boss.sprite.x);
        if (dist > 48) this.setInput({ right: dx > 0, left: dx < 0 });
        else {
          this.setInput({});
          if (now - this._lastActionAt > 200) {
            this.tapAttack();
            this._lastActionAt = now;
          }
        }
        return;
      }
      if (dist > 96) {
        this.setInput({ right: dx > 0, left: dx < 0 });
      } else {
        this.setInput({});
        this.faceX(boss.sprite.x);
        if (HollowKingBoss.locked(boss) && this._stats.bossParries === 0) {
          this.tapParry(dx >= 0 ? 1 : -1);
          this._seg3ParryAttempted = true;
        }
      }
      if (pEl > 3200 || (this._stats.bossParries > 0 && now >= this._bossParryStaggerUntil)) {
        this.startSegment4();
      }
    }
  }

  // -------------------------------------------------------------------------
  // SEGMENT 4 (25.5s – 34.5s): Lethal Flurry -> Parrying Death -> Counter-Slash
  // -------------------------------------------------------------------------
  startSegment4() {
    this._segmentName = "death_parry";
    this._allowBossParry = false;
    this._seg4Start = this._reelMs;
    this._deathStrikeSeenAt = null;
    this._deathParryFired = false;
    this._counterStartAt = null;

    const p = this.player;
    const boss = this.hollowKing;
    if (!boss || !boss.sprite || !boss.sprite.active) {
      this.restartReel();
      return;
    }

    // Seamless continuation: drop HP into lethal range so Famine's next scythe hit triggers real Parry Death!
    p.setData("hp", 15);
    p.setData("hitInvulnerableUntil", 0);
    if (SaveManager.campaign) SaveManager.campaign.parryDeathUsed = false;

    const dist = Math.abs(boss.sprite.x - p.x);
    if (dist > 110) {
      p.body.reset(boss.sprite.x - 86, boss.sprite.y - 50);
    }
    HollowKingBoss.beginAttack(this, boss, "combo");
  }

  stepSegment4(now) {
    const p = this.player;
    const boss = this.hollowKing;
    const pd = this.parryDeath;

    // Wait for Death's SINGLE_STRIKE frame, then PARRY DEATH live with massive cross-flare!
    if (pd && pd.isActive()) {
      if (pd.state === "SINGLE_STRIKE" && !this._deathParryFired) {
        if (this._deathStrikeSeenAt === null) this._deathStrikeSeenAt = this._reelMs;
        if (this._reelMs - this._deathStrikeSeenAt >= 55) {
          this._deathParryFired = true;
          this._stats.deathParried = true;
          pd.handleParryPress();
          const dir = p.flipX ? -1 : 1;
          this.spawnParryBurst(p.x + dir * 12, p.y - 4, dir, 1.55, 14, DEATH_CONFIG.dimDepth + 2.5);
        }
      }
      return;
    }

    // Post-revive immediate blistering counter-slash!
    if (this._stats.deathParried) {
      if (this._segmentName !== "counter_finish") {
        this._segmentName = "counter_finish";
        this._counterStartAt = this._reelMs;
        this._counterDashed = false;
        this._lastActionAt = 0;
      }
      const cEl = this._reelMs - this._counterStartAt;
      p.setData("stamina", 100);
      if (boss && boss.sprite && boss.sprite.active) {
        const dx = boss.sprite.x - p.x;
        const dist = Math.abs(dx);
        if (!this._counterDashed && p.body.blocked.down) {
          this.faceX(boss.sprite.x);
          this.tapDash();
          this._counterDashed = true;
          return;
        }
        if (dist > 44) {
          this.setInput({ right: dx > 0, left: dx < 0 });
        } else {
          this.setInput({});
          this.faceX(boss.sprite.x);
          if (now - this._lastActionAt > 200) {
            this.tapAttack();
            this._lastActionAt = now;
          }
        }
      }
      if (cEl > 1800) {
        this._reelComplete = true;
        this.restartReel();
      }
      return;
    }

    // Waiting for Famine's lethal strike to connect and trigger ParryDeathEncounter
    if (boss && boss.sprite && boss.sprite.active && !boss.defeated) {
      const dx = boss.sprite.x - p.x;
      this.faceX(boss.sprite.x);
      if (Math.abs(dx) > 84) this.setInput({ right: dx > 0, left: dx < 0 });
      else this.setInput({});
      if (boss.state === "stalk") HollowKingBoss.beginAttack(this, boss, "combo");
    }
  }

  update(time, delta) {
    // Advance reel clock smoothly (cap huge background-tab frames).
    const clampedDt = Math.min(delta, 50);
    this._reelMs += clampedDt;

    // Detect live arrow deflections that fired during Phaser's physics.world.step().
    if (this.guard && this.guard.deflects > this._prevDeflects) {
      this._stats.arrowDeflects += this.guard.deflects - this._prevDeflects;
      this._prevDeflects = this.guard.deflects;
      const dir = this.player.flipX ? -1 : 1;
      this.spawnParryBurst(this.player.x + dir * 16, this.player.body.center.y - 4, dir, 1.15, 10, 16);
    }

    // Drive virtual player controller right before GameScene.update reads inputs.
    if (!this.parryDeath || !this.parryDeath.isActive()) {
      if (this._segmentName === "combat_flow") this.stepSegment1(time);
      else if (this._segmentName === "parry_chain") this.stepSegment2(time);
      else if (this._segmentName === "boss_fight") this.stepSegment3(time);
      else if (this._segmentName === "death_parry" || this._segmentName === "counter_finish") this.stepSegment4(time);
    } else {
      this.stepSegment4(time);
    }

    // Track pre-update dash / double-jump state for real-time VFX emission.
    const preRolling = this.isRolling;
    const preCanDJ = this.player ? !!this.player.getData("canDoubleJump") : false;
    const preOnGround = this.player && this.player.body ? this.player.body.blocked.down : true;

    super.update(time, delta);

    // Emit crisp pixel VFX directly from real state transitions!
    if (this.player && this.player.body) {
      const postRolling = this.isRolling;
      const postCanDJ = !!this.player.getData("canDoubleJump");
      const postOnGround = this.player.body.blocked.down;
      const dir = this.player.flipX ? -1 : 1;

      if (!preRolling && postRolling && preOnGround) {
        this._stats.dashes++;
        this.spawnVfx("trailer_dash_dust", "t_dash_dust", this.player.x - dir * 16, this.player.body.bottom, {
          originX: 0.5,
          originY: 1,
          flipX: dir < 0,
          depth: 15,
        });
      } else if (preRolling && !postRolling && postOnGround) {
        this.spawnVfx("trailer_dash_dust", "t_dash_dust", this.player.x + dir * 16, this.player.body.bottom, {
          originX: 0.5,
          originY: 1,
          flipX: dir > 0,
          scaleX: 0.82,
          scaleY: 0.76,
          depth: 15,
        });
      }

      if (preCanDJ && !postCanDJ && !postOnGround) {
        this._stats.doubleJumps++;
        this.spawnVfx("trailer_dj_burst", "t_dj_burst", this.player.x, this.player.body.bottom, {
          originX: 0.5,
          originY: 0.16,
          depth: 15,
        });
      }
    }

    // Force-hide all HUD, boss bar, and prompts every frame for spotless recording.
    this.hideAllHud();
  }

  exitToMenu() {
    this.cleanupTrailer();
    this.scene.start("MenuScene");
  }

  cleanupTrailer() {
    if (this._cleanedUp) return;
    this._cleanedUp = true;

    if (this.input && this.input.keyboard) {
      this.input.keyboard.off("keydown-R", this._onTrailerReplay);
      this.input.keyboard.off("keydown-ESC", this._onTrailerExit);
    }
    if (typeof AudioDirector !== "undefined") AudioDirector.stopMusic();

    if (this._savedGlobals) {
      SaveManager.write = this._savedGlobals.write;
      SaveManager.inspect = this._savedGlobals.inspect;
      SaveManager.campaign = this._savedGlobals.campaign;
      PARRY_DEATH_CONFIG.forcedSpinFrames = this._savedGlobals.forcedSpinFrames;
      if (this._savedGlobals.showAreaBanner && typeof WorldMapHUD !== "undefined") {
        WorldMapHUD.showAreaBanner = this._savedGlobals.showAreaBanner;
      }
      this._savedGlobals = null;
    }

    document.body.style.cursor = this._prevCursor || "";
    if (this.input) this.input.setDefaultCursor("default");
    const overlay = document.getElementById("fullscreen-overlay");
    if (overlay && !document.fullscreenElement) overlay.style.display = "flex";
  }
}
