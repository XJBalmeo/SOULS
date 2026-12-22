const HOLLOW_KING_CONFIG = {
  maxHp: 24,
  walkStopDist: 100,
  comboRange: 220,
  graspRange: 420,
  weighMinDist: 134,
  weighSpotGap: 110,
  dashMaxPx: 400,
  dashStopShort: 100,
  dashMs: 265,
  firstAttackMs: 750,
  restMs: 900,
  damage: { sweep: 34, high: 34, smack: 34, grasp: 45, weigh: 34 },
  engageOffsetX: 280,
  hitboxOverlay: false,
};

const FAMINE_DEATH_MS = [200, 300, 120, 120, 450, 110, 450, 120, 60, 220, 90, 90, 220, 90, 100, 130, 1800];

const FAMINE_SHEETS = {
  idle: { file: "FAMINE_IDLE.png", w: 200, anchor: 106 },
  walk: { file: "FAMINE_WALK.png", w: 200, anchor: 106 },
  hurt: { file: "FAMINE_HURT.png", w: 512, anchor: 206 },
  hurtWalk: { file: "FAMINE_HURT_WALK.png", w: 200, anchor: 106 },
  death: { file: "FAMINE_DEATH.png", w: 512, anchor: 206 },
  swing1: { file: "FAMINE_SWING1.png", w: 512, anchor: 206 },
  swing2: { file: "FAMINE_SWING2.png", w: 512, anchor: 206 },
  swing3: { file: "FAMINE_SWING3.png", w: 512, anchor: 206 },
  recover: { file: "FAMINE_COMBO_RECOVER.png", w: 512, anchor: 206 },
  grasp: { file: "FAMINE_GRASP.png", w: 512, anchor: 206 },
  weigh: { file: "FAMINE_WEIGH.png", w: 512, anchor: 206 },
};

const FAMINE_HURT_MS = [35, 70, 45, 100, 55, 80, 55, 60];
const FAMINE_HURT_TOTAL = FAMINE_HURT_MS.reduce((a, b) => a + b);
const FAMINE_HURT_REHIT_STAGE = 3;
const FAMINE_HURT_RESTART_MS = FAMINE_HURT_MS[0];
const FAMINE_WEIGH = {
  warnAt: 1090,
  rootsAt: 1830,
  damageAt: 1930,
  damageEnd: 2500,
  roots: [[0, 50], [1, 50], [2, 50], [3, 190], [4, 180], [3, 150], [5, 130], [6, 120], [7, 230]],
};

const FAMINE_CLIPS = (() => {
  const make = (sheet, frames, times, body) =>
    frames.map((f, i) => ({ sheet, f, ms: times[i], body: body(f), hit: null }));
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const tall = [-25, 30, 125];
  const loop = (sheet) => make(sheet, range(0, 7), Array(8).fill(140), () => tall);

  const s1 = make("swing1", range(0, 12), [160, 110, 90, 110, 320, 220, 40, 35, 35, 70, 150, 100, 160],
    (f) => (f >= 9 ? [-30, 50, 108] : tall));
  const s2 = make("swing2", range(1, 10), [100, 90, 130, 110, 420, 50, 70, 60, 90, 200],
    (f) => (f <= 2 ? [-28, 40, 115] : tall));
  const s3 = make("swing3", range(1, 13), [100, 150, 110, 90, 380, 160, 50, 50, 40, 90, 150, 110, 280],
    (f) => (f >= 9 && f <= 12 ? [-30, 45, 95] : tall));
  const rec = make("recover", range(1, 5), [130, 130, 110, 110, 140], () => tall);
  const grasp = make("grasp", range(0, 17),
    [100, 80, 80, 160, 100, 500, 60, 45, 40, 120, 80, 700, 130, 130, 110, 100, 100, 140],
    (f) => (f <= 5 || f >= 16 ? tall : f <= 7 ? [-20, 45, 120] : f === 8 ? [-10, 70, 115]
      : f === 9 ? [0, 85, 100] : f <= 13 ? [-20, 95, 70] : [-25, 50, 100]));

  const hit = (clip, f, data) => { clip.find((e) => e.f === f).hit = data; };
  hit(s1, 9, { kind: "sweep", box: [-166, 224, 28, 0] });
  hit(s1, 10, { kind: "sweep", box: [-166, 254, 28, 0], upTo: 80 });
  hit(s2, 7, { kind: "high", box: [-5, 287, 170, 42] });
  hit(s2, 8, { kind: "high", box: [-65, 293, 170, 42] });
  hit(s2, 9, { kind: "high", box: [-195, 291, 170, 42] });
  hit(s3, 10, { kind: "smack", box: [0, 260, 100, 0] });
  hit(grasp, 10, { kind: "grasp", box: [-70, 155, 45, 0] });
  hit(grasp, 11, { kind: "grasp", box: [-70, 155, 45, 0], upTo: 100 });

  const weigh = make("weigh", range(0, 22),
    [100, 100, 90, 80, 220, 70, 300, 70, 60, 230, 210, 210, 90, 50, 200, 180, 150, 130, 120, 110, 110, 100, 140],
    () => tall);

  return { idle: loop("idle"), walk: loop("walk"), combo: [...s1, ...s2, ...s3, ...rec], grasp, weigh };
})();

const FAMINE_WALK_ADVANCE = [5, 6, 5, 6, 5, 6, 5, 6];

const HollowKingBoss = {
  testMode() {
    return new URLSearchParams(window.location.search).get("boss") === "1";
  },

  bootTestSession() {
    SaveManager.write = () => true;
    SaveManager.inspect = () => ({ status: "none" });
    SaveManager.startNewCampaign();
    SaveManager.inspect = () => ({ status: "ok", data: SaveManager.campaign });
    ["cathedral_key", "cathedral_unlocked", "Famine_ThreshingBarn:miniboss:2:done"].forEach((f) => SaveManager.setFlag(f));
  },

  preload(scene) {
    const v = "?v=" + Date.now();
    for (const [name, s] of Object.entries(FAMINE_SHEETS)) {
      const key = "fb_" + name;
      if (!scene.textures.exists(key)) {
        scene.load.spritesheet(key, "SPRITES/BOSSES/FAMINE/" + s.file + v, { frameWidth: s.w, frameHeight: 200 });
      }
    }
    for (const [key, file, frameWidth, frameHeight] of [
      ["fb_weigh_mark", "FAMINE_WEIGH_MARK_ANIM.png", 48, 40],
      ["fb_weigh_roots", "FAMINE_WEIGH_ROOTS_ANIM.png", 72, 144],
    ]) {
      if (!scene.textures.exists(key)) scene.load.spritesheet(key, "SPRITES/BOSSES/FAMINE/" + file + v, { frameWidth, frameHeight });
    }
  },

  setup(scene) {
    scene.hollowKing = null;
    scene.bossGroup = scene.add.group();
    scene._hkHud = null;

    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isCombatDisabled()) return;
    if (!scene.bossSpawns || !scene.bossSpawns.length) return;
    const sp = scene.bossSpawns[0];
    const done =
      typeof SaveManager !== "undefined" &&
      (SaveManager.getFlag(sp.doneFlag || "Level_4:boss:1:done") || SaveManager.isChapterCompleted("famine"));

    if (done) {
      if (typeof ActivitySystem !== "undefined" && scene.activities) {
        scene.activities.push({
          id: "Level_4:memorial:done",
          kind: "lore",
          name: "Empty Throne",
          title: "THRONE OF EMPTY VESSELS",
          lines: ["Famine, Lord of the Withered lies silent. Chapter I: Famine is endured."],
          col: sp.col,
          row: sp.row,
          x: sp.x,
          floorY: sp.floorY,
          radius: 46,
          rect: new Phaser.Geom.Rectangle(sp.x - 46, sp.floorY - 64, 92, 72),
          state: "idle",
        });
      }
      return;
    }


    const spr = scene.physics.add.sprite(sp.x, sp.floorY, "fb_idle", 0);
    spr.setDepth(10);
    spr.setCollideWorldBounds(true);
    scene.physics.add.collider(spr, scene.ground);

    const aura = scene.textures.exists("famine_props")
      ? scene.add.image(sp.x, sp.floorY - 58, "famine_props", "glow_teal")
          .setDepth(9)
          .setScale(1.65)
          .setTint(0x94d97c)
          .setAlpha(0.24)
          .setBlendMode(Phaser.BlendModes.ADD)
      : null;

    const boss = {
      id: sp.id || "Level_4:boss:1",
      doneFlag: sp.doneFlag || "Level_4:boss:1:done",
      sprite: spr,
      aura,
      homeX: sp.x,
      floorY: sp.floorY,
      triggerX: (sp.offsetX ?? (sp.x - 650)) + HOLLOW_KING_CONFIG.engageOffsetX,
      minX: (sp.offsetX ?? (sp.x - 650)) + 88,
      maxX: (sp.offsetX ?? (sp.x - 650)) + (sp.roomW || 1472) - 88,
      maxHp: HOLLOW_KING_CONFIG.maxHp,
      engaged: false,
      defeated: false,
      state: "idle",
      clip: "idle",
      index: 0,
      frameMs: 0,
      nextAttackAt: 0,
      lastAttack: null,
      repeats: 0,
      hurtMs: null,
      strike: 0,
      hitDone: new Set(),
      dir: -1,
    };

    spr.setData({
      kind: "boss",
      hp: HOLLOW_KING_CONFIG.maxHp,
      maxHp: HOLLOW_KING_CONFIG.maxHp,
      state: "idle",
      dir: -1,
      strike: 0,
      bossRef: boss,
    });
    HollowKingBoss.pose(boss);

    scene.physics.add.overlap(scene.attackHitbox, spr, () => {
      if (!spr.active || spr.getData("hp") <= 0 || !scene.player?.body) return;
      const p = scene.player.body.center;
      if (!scene.hasWallBetween(p.x, p.y, spr.body.center.x, spr.body.center.y)) {
        scene.damageEnemy(spr, scene.SWORD_DAMAGE);
      }
    });

    scene.bossGroup.add(spr);
    scene.hollowKing = boss;

    if (HollowKingBoss.testMode()) scene.player.body.reset(boss.triggerX - 40, boss.floorY - 50);
    HollowKingBoss.setupOverlay(scene);
  },

  pose(boss) {
    const spr = boss.sprite;
    if (!spr || !spr.body) return;
    const e = FAMINE_CLIPS[boss.clip][boss.index];
    let sheet = e.sheet;
    let frame = e.f;
    if (boss.hurtMs !== null && (boss.clip === "idle" || boss.clip === "walk")) {
      const stage = HollowKingBoss.hurtStage(boss);
      sheet = boss.clip === "walk" ? "hurtWalk" : "hurt";
      frame = boss.clip === "walk" ? stage * 8 + e.f : stage + 1;
    }
    const { w, anchor } = FAMINE_SHEETS[sheet];
    const key = "fb_" + sheet;
    if (spr.texture.key !== key || Number(spr.frame.name) !== frame) spr.setTexture(key, frame);
    const left = boss.dir < 0;
    spr.setFlipX(left);
    spr.setOrigin((left ? w - anchor : anchor) / w, 1);
    const [back, front, h] = e.body;
    spr.body.setSize(front - back, h, false);
    spr.body.setOffset(left ? w - anchor - front : anchor + back, 200 - h);
  },

  hurtStage(boss) {
    let end = 0;
    return FAMINE_HURT_MS.findIndex((ms) => boss.hurtMs < (end += ms));
  },

  face(boss, dir) {
    boss.dir = dir < 0 ? -1 : 1;
    boss.sprite.setData("dir", boss.dir);
    HollowKingBoss.pose(boss);
  },

  play(boss, clip) {
    if (boss.clip !== clip) {
      boss.clip = clip;
      boss.index = 0;
      boss.frameMs = 0;
    }
    HollowKingBoss.pose(boss);
  },

  advance(boss, dt) {
    const clip = FAMINE_CLIPS[boss.clip];
    boss.frameMs += dt;
    if (clip[boss.index].hit) boss.sinceHit = 0;
    else boss.sinceHit += dt;
    if (boss.clip === "grasp" && boss.index >= 6 && boss.index <= 9) {
      const C = HOLLOW_KING_CONFIG;
      boss.dashT += dt;
      const toTarget = Phaser.Math.Clamp(boss.targetX, boss.minX, boss.maxX) - boss.sprite.x;
      const remaining = Phaser.Math.Clamp(Math.abs(toTarget) - C.dashStopShort, 0, C.dashMaxPx);
      const step = Math.min(remaining, remaining * dt / Math.max(C.dashMs - boss.dashT + dt, dt));
      if (toTarget * boss.dir > 0) boss.sprite.x += boss.dir * step;
    }
    while (boss.frameMs >= clip[boss.index].ms) {
      boss.frameMs -= clip[boss.index].ms;
      if (boss.index === clip.length - 1 && ["combo", "grasp", "weigh"].includes(boss.clip)) return true;
      boss.index = (boss.index + 1) % clip.length;
      if (boss.clip === "grasp" && boss.index === 6) boss.dashT = 0;
      if (boss.clip === "combo" && clip[boss.index].sheet !== clip[boss.index - 1]?.sheet && clip[boss.index].sheet.startsWith("swing") && boss.index > 0) {
        Sfx.enemy(boss.sprite.scene, boss.sprite, "hk_cleave_slash", 0.86);
      }
      if (boss.clip === "walk") boss.sprite.x += boss.dir * FAMINE_WALK_ADVANCE[boss.index];
    }
    if (boss.hurtMs !== null) {
      boss.hurtMs += dt;
      if (boss.hurtMs >= FAMINE_HURT_TOTAL) {
        boss.hurtMs = null;
        if (boss.clip === "idle") boss.index = boss.frameMs = 0;
      }
    }
    HollowKingBoss.pose(boss);
    return false;
  },

  attackRect(boss) {
    const e = FAMINE_CLIPS[boss.clip][boss.index];
    if (!e.hit || boss.defeated || boss.frameMs >= (e.hit.upTo ?? Infinity)) return null;
    const [back, front, top, bottom] = e.hit.box;
    const feet = boss.sprite.y;
    return {
      kind: e.hit.kind,
      x: boss.dir > 0 ? boss.sprite.x + back : boss.sprite.x - front,
      y: feet - top,
      width: front - back,
      height: top - bottom,
    };
  },

  attackRects(boss) {
    if (boss.clip !== "weigh") {
      const r = HollowKingBoss.attackRect(boss);
      return r ? [r] : [];
    }
    const t = HollowKingBoss.clipTime(boss);
    const W = FAMINE_WEIGH;
    if (!boss.weigh || boss.defeated || t < W.damageAt || t >= W.damageEnd) return [];
    const { spots, floorY } = boss.weigh;
    const rect = (x, width, top, bottom) => ({ kind: "weigh", x, y: floorY - top, width, height: top - bottom });
    return spots.flatMap((x) => (t < W.damageAt + 50
      ? [rect(x - 23, 46, 100, 0)]
      : [rect(x - 23, 46, 110, 0), rect(x - 12, 28, 130, 110)]));
  },

  clipTime(boss) {
    return FAMINE_CLIPS[boss.clip].slice(0, boss.index).reduce((t, e) => t + e.ms, boss.frameMs);
  },

  weighSpots(boss, playerX) {
    const C = HOLLOW_KING_CONFIG;
    const x0 = boss.sprite.x;
    const under = Math.max(C.weighMinDist, (playerX - x0) * boss.dir);
    return [0, 1, -1, 2, -2]
      .map((n) => under + n * C.weighSpotGap)
      .filter((d) => d >= C.weighMinDist)
      .map((d) => Math.round(x0 + boss.dir * d))
      .filter((x, i) => i === 0 || (x >= boss.minX - 60 && x <= boss.maxX + 60))
      .slice(0, 3);
  },

  updateWeigh(scene, boss) {
    const t = HollowKingBoss.clipTime(boss);
    const W = FAMINE_WEIGH;
    if (t < W.warnAt) return;
    if (!boss.weigh) {
      const px = scene.player.body.center.x;
      HollowKingBoss.face(boss, px < boss.sprite.x ? -1 : 1);
      const spots = HollowKingBoss.weighSpots(boss, px);
      const floorY = boss.sprite.y;
      const image = (key, depth) => (x) => scene.add.image(x, floorY, key, 0).setOrigin(0.5, 1).setDepth(depth).setVisible(false);
      boss.weigh = { spots, floorY, marks: spots.map(image("fb_weigh_mark", 9.3)), roots: spots.map(image("fb_weigh_roots", 9.35)), erupted: false };
      Sfx.play(scene, "hk_judge_charge", 0.85);
    }
    if (!boss.weigh.erupted && t >= W.damageAt) {
      boss.weigh.erupted = true;
      Sfx.play(scene, "hk_judge_erupt", 0.92);
    }
    const mark = t < W.warnAt + 70 ? 0 : 1 + (Math.floor((t - W.warnAt - 70) / 90) % 4);
    boss.weigh.marks.forEach((m) => m.setFrame(mark).setVisible(t < W.damageAt));
    let left = t - W.rootsAt;
    const root = left < 0 ? null : W.roots.find(([, ms]) => (left -= ms) < 0);
    boss.weigh.roots.forEach((r) => {
      r.setVisible(!!root);
      if (root) r.setFrame(root[0]);
    });
  },

  clearWeigh(boss) {
    if (boss.weigh) [...boss.weigh.marks, ...boss.weigh.roots].forEach((i) => i.destroy());
    boss.weigh = null;
  },

  playerRect(scene) {
    const p = scene.player;
    const b = p.body;
    const anim = p.anims.currentAnim;
    const crouched = anim?.key === "crouch" && p.anims.currentFrame?.index === anim.frames.length;
    const height = crouched ? 30 : b.height <= 30 ? 50 : b.height;
    return { x: b.x, y: b.bottom - height, width: b.width, height };
  },

  checkHit(scene, boss) {
    if (scene.isPlayerInvulnerable()) return;
    const p = scene.player;
    const h = HollowKingBoss.playerRect(scene);
    const r = HollowKingBoss.attackRects(boss).find((r) => !boss.hitDone.has(r.kind) &&
      h.x < r.x + r.width && h.x + h.width > r.x && h.y < r.y + r.height && h.y + h.height > r.y);
    if (!r) return;
    boss.hitDone.add(r.kind);
    scene.hurtPlayer(HOLLOW_KING_CONFIG.damage[r.kind], p.x < boss.sprite.x ? -1 : 1, boss.sprite);
  },

  beginAttack(scene, boss, type) {
    HollowKingBoss.face(boss, scene.player.x < boss.sprite.x ? -1 : 1);
    boss.state = type;
    boss.strike += 1;
    boss.hurtMs = null;
    boss.repeats = type === boss.lastAttack ? boss.repeats + 1 : 1;
    boss.lastAttack = type;
    boss.hitDone.clear();
    boss.sinceHit = 1e9;
    boss.dashT = 0;
    HollowKingBoss.clearWeigh(boss);
    boss.sprite.setData({ state: type, strike: boss.strike });
    boss.sprite.setVelocityX(0);
    HollowKingBoss.play(boss, type);
    if (type === "grasp") Sfx.enemy(scene, boss.sprite, "hk_thrust_telegraph", 0.85);
    if (type === "combo") Sfx.enemy(scene, boss.sprite, "hk_cleave_slash", 0.86);
  },

  pickAttack(boss, dist) {
    const C = HOLLOW_KING_CONFIG;
    const fits = [];
    if (dist <= C.comboRange) fits.push("combo");
    if (dist <= C.graspRange) fits.push("grasp");
    if (dist >= C.weighMinDist && dist <= C.graspRange) fits.push("weigh");
    const pool = fits.filter((a) => boss.repeats < 2 || a !== boss.lastAttack);
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  },

  locked(boss) {
    if (boss.clip === "weigh") return HollowKingBoss.clipTime(boss) >= FAMINE_WEIGH.warnAt;
    const clip = FAMINE_CLIPS[boss.clip];
    if (boss.sinceHit < 200) return true;
    let t = clip[boss.index].ms - boss.frameMs;
    for (let j = boss.index + 1; j < clip.length; j++) {
      if (clip[j].hit) return t <= 80;
      t += clip[j].ms;
      if (t > 80) return false;
    }
    return false;
  },

  rest(boss, time, delay) {
    boss.state = "stalk";
    boss.sprite.setData("state", "stalk");
    boss.hitDone.clear();
    boss.sinceHit = 1e9;
    boss.nextAttackAt = time + delay;
    HollowKingBoss.clearWeigh(boss);
    HollowKingBoss.play(boss, "idle");
  },

  ensureHud(scene) {
    if (scene._hkHud && scene._hkHud.container && scene._hkHud.container.scene) return scene._hkHud;
    const vp = scene.viewport || { x: 0, y: 0, w: 512, h: 288 };
    const cx = vp.x + vp.w / 2;
    const cy = vp.y + vp.h - 18;
    const container = scene.add.container(cx, cy).setScrollFactor(0).setDepth(59).setScale(0.8);
    container.steady = true;
    const barW = 350;
    const barH = 10;

    const bg = scene.add.image(0, 0, UITheme.barKey(scene, barW, barH));
    const track = scene.add.rectangle(0, 0, barW, barH, 0x1a1a14, 1);
    const fill = scene.add.rectangle(-barW / 2, 0, barW, barH, 0xa04445, 1).setOrigin(0, 0.5);
    const label = scene.add.image(0, -17, "__DEFAULT").setOrigin(0.5, 0.5).setVisible(false);

    container.add([bg, track, fill, label]);
    container.setVisible(false);
    scene._hkHud = { container, fill, barW, label, titleKey: null };
    return scene._hkHud;
  },

  updateHud(scene, boss) {
    if (!boss || boss.defeated || !boss.engaged) {
      if (scene._hkHud && scene._hkHud.container) scene._hkHud.container.setVisible(false);
      return;
    }
    const hud = HollowKingBoss.ensureHud(scene);
    const titleText = "Famine, Lord of the Withered";
    const texKey = UITheme.textKey(scene, titleText);
    if (hud.titleKey !== texKey) {
      hud.label.setTexture(texKey).setVisible(true);
      hud.titleKey = texKey;
    }
    const hp = Math.max(0, boss.sprite.getData("hp") || 0);
    const ratio = Math.max(0, Math.min(1, hp / boss.maxHp));
    hud.fill.displayWidth = Math.max(0, Math.round(hud.barW * ratio));
    hud.container.setVisible(true);
  },

  onDamaged(scene, spr, hp) {
    const boss = spr.getData("bossRef");
    if (!boss || boss.defeated) return;
    if (hp <= 0) {
      HollowKingBoss.onDefeated(scene, boss);
      return;
    }
    if (!boss.musicPhase2 && hp <= boss.maxHp / 2) {
      boss.musicPhase2 = true;
      if (typeof AudioDirector !== "undefined") AudioDirector.phase2(scene);
    }
    if ((boss.clip === "idle" || boss.clip === "walk") &&
        (boss.hurtMs === null || HollowKingBoss.hurtStage(boss) >= FAMINE_HURT_REHIT_STAGE)) {
      boss.hurtMs = boss.hurtMs === null ? 0 : FAMINE_HURT_RESTART_MS;
      HollowKingBoss.pose(boss);
    }
    spr.setTintFill(0xffffff);
    scene.time.delayedCall(80, () => {
      if (spr.active && !boss.defeated) spr.clearTint();
    });
  },

  onDefeated(scene, boss) {
    if (boss.defeated) return;
    boss.defeated = true;
    ImpactFrame.start(scene, boss);
    HollowKingBoss.clearWeigh(boss);
    boss.engaged = false;
    boss.state = "dead";
    const spr = boss.sprite;
    spr.setData("state", "dead");
    spr.setVelocity(0, 0);
    spr.body.allowGravity = false;
    spr.body.enable = false;
    HollowKingBoss.updateHud(scene, null);
    const { w, anchor } = FAMINE_SHEETS.death;
    const left = boss.dir < 0;
    spr.setTexture("fb_death", 0).setFlipX(left).setOrigin((left ? w - anchor : anchor) / w, 1);
    if (!scene.anims.exists("fb_death")) {
      scene.anims.create({ key: "fb_death", frames: FAMINE_DEATH_MS.map((duration, frame) => ({ key: "fb_death", frame, duration })) });
    }
    spr.play("fb_death");
    spr.setTintFill(0xffffff);
    scene.time.delayedCall(80, () => spr.active && spr.clearTint());

    if (boss.aura && boss.aura.scene) {
      scene.tweens.add({ targets: boss.aura, alpha: 0, duration: 400, onComplete: () => boss.aura.destroy() });
    }

    if (typeof AudioDirector !== "undefined") AudioDirector.defeat(scene);
    Sfx.play(scene, "hk_death_collapse", 0.92);
    Sfx.play(scene, "chapter_clear", 0.88);

    const canPersist = typeof EnvReviewMode === "undefined" || EnvReviewMode.canPersistProgress();
    if (canPersist && typeof SaveManager !== "undefined") {
      SaveManager.setFlag(boss.doneFlag, true);
      SaveManager.completeChapter("famine");
    }

    const conclude = () => scene.time.delayedCall(400, () => {
      if (!scene.sys || !scene.sys.isActive()) return;
      if (scene.scene.get("VictoryScene")) {
        scene.scene.start("VictoryScene");
      }
    });
    const fallMs = FAMINE_DEATH_MS.slice(0, -1).reduce((sum, ms) => sum + ms, 0);
    scene.time.delayedCall(fallMs, () => {
      if (typeof AudioDirector !== "undefined") AudioDirector.sting(scene, "lord_conquered", 0.84);
      WorldMapHUD.showConquered(scene, "lord_conquered", canPersist ? conclude : undefined);
    });
  },

  update(scene, time) {
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isCombatDisabled()) return;
    const boss = scene.hollowKing;
    if (!boss || !boss.sprite || !boss.sprite.active || boss.defeated || boss.sprite.getData("hp") <= 0) return;
    if (!scene.player || !scene.player.body) return;
    const spr = boss.sprite;
    const dt = Math.min(scene.game.loop.delta, 34);
    if (scene.parryDeath && scene.parryDeath.isActive()) {
      spr.setVelocityX(0);
      if (boss.engaged) HollowKingBoss.rest(boss, time, HOLLOW_KING_CONFIG.restMs);
      return;
    }

    if (boss.aura && boss.aura.scene) {
      boss.aura.setPosition(spr.x, spr.y - 58);
    }

    if (!boss.engaged) {
      if (scene.player.x >= boss.triggerX && Math.abs(scene.player.y - boss.floorY) <= 150) {
        boss.engaged = true;
        HollowKingBoss.rest(boss, time, HOLLOW_KING_CONFIG.firstAttackMs);
        if (typeof AudioDirector !== "undefined") {
          AudioDirector.boss(scene);
        }
      } else {
        HollowKingBoss.advance(boss, dt);
        return;
      }
    }

    if (spr.x < boss.minX) {
      spr.x = boss.minX;
      if (spr.body.velocity.x < 0) spr.setVelocityX(0);
    } else if (spr.x > boss.maxX) {
      spr.x = boss.maxX;
      if (spr.body.velocity.x > 0) spr.setVelocityX(0);
    }

    if (spr.body.blocked.down && spr.body.velocity.y >= 0) spr.setVelocityX(0);

    if (["combo", "grasp", "weigh"].includes(boss.state)) {
      if (!HollowKingBoss.locked(boss)) {
        boss.targetX = scene.player.x;
        const toward = scene.player.x < spr.x ? -1 : 1;
        if (toward !== boss.dir) HollowKingBoss.face(boss, toward);
      }
      if (HollowKingBoss.advance(boss, dt)) HollowKingBoss.rest(boss, time, HOLLOW_KING_CONFIG.restMs);
      else {
        if (boss.clip === "weigh") HollowKingBoss.updateWeigh(scene, boss);
        HollowKingBoss.checkHit(scene, boss);
      }
      HollowKingBoss.updateHud(scene, boss);
      return;
    }

    const dx = scene.player.x - spr.x;
    const dist = Math.abs(dx);
    HollowKingBoss.face(boss, dx < 0 ? -1 : 1);
    const next = time >= boss.nextAttackAt ? HollowKingBoss.pickAttack(boss, dist) : null;
    if (next) {
      HollowKingBoss.beginAttack(scene, boss, next);
    } else {
      const walking = dist > HOLLOW_KING_CONFIG.walkStopDist && spr.x + boss.dir > boss.minX && spr.x + boss.dir < boss.maxX;
      HollowKingBoss.play(boss, walking ? "walk" : "idle");
      HollowKingBoss.advance(boss, dt);
    }

    HollowKingBoss.updateHud(scene, boss);
  },

  setupOverlay(scene) {
    const g = scene.add.graphics().setDepth(40);
    let on = HOLLOW_KING_CONFIG.hitboxOverlay;
    const toggle = (event) => {
      if (!event.repeat && !Controls.boundTo("B")) on = !on;
    };
    const draw = () => {
      g.clear();
      const boss = scene.hollowKing;
      if (!on || !boss || boss.defeated || !boss.sprite.body) return;
      if (scene.isDead || scene.parryDeath?.isActive()) return;
      const b = boss.sprite.body;
      g.lineStyle(1, 0x4aa8ff, 1).strokeRect(b.x, boss.sprite.y - b.height, b.width, b.height);
      const h = HollowKingBoss.playerRect(scene);
      g.lineStyle(1, 0x5cff5c, 1).strokeRect(h.x, h.y, h.width, h.height);
      for (const r of HollowKingBoss.attackRects(boss)) g.fillStyle(0xff3030, 0.3).fillRect(r.x, r.y, r.width, r.height).lineStyle(1, 0xff3030, 1).strokeRect(r.x, r.y, r.width, r.height);
    };
    scene.input.keyboard.on("keydown-B", toggle);
    scene.events.on("postupdate", draw);
    scene.events.once("shutdown", () => {
      scene.input.keyboard.off("keydown-B", toggle);
      scene.events.off("postupdate", draw);
    });
  },

  cleanup(scene) {
    if (scene.hollowKing) HollowKingBoss.clearWeigh(scene.hollowKing);
    if (scene._hkHud && scene._hkHud.container && scene._hkHud.container.scene) {
      scene._hkHud.container.destroy();
    }
    scene._hkHud = null;
    scene.hollowKing = null;
    scene.bossGroup = null;
  },
};
