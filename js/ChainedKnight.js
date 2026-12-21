// The Chained Knight (room 2, the Rotten Bridge miniboss). MinibossSystem owns the arena (lock, wall, HP bar,
// done flag, retry); this file owns his sprite rig, his fixed-rhythm attack loop, the thrown sword and the chain.
//
// RHYTHM (owner 2026-12-20): the sword throw and the dash are a rhythm the player LEARNS, not something to
// react to. Every beat below is a constant (ms or px/s), so each attack repeats the same beats:
//   walk -> throw (telegraph, RELEASE) -> sword stuck -> pull (telegraph, DASH) -> catch -> recover -> walk ...
//   walk -> jump slam (telegraph, leap, fall, LAND + shockwave) -> recover -> walk ...
// The sword and the dash are too fast to see coming: the telegraph (>= 500 ms) and the beat are the cue.
// WHICH attack comes after each walk (owner 2026-12-21: shuffle, do not spam the throw) is a seeded shuffle bag:
// every bag holds one throw and one jump in a shuffled order, so both appear regularly and never 3 in a row; the
// first pick after the spawn is always the throw. Tests force it with mb.k.nextAttack = 'throw' | 'jump'.
// Only the walk length changes, deterministically (every 3rd cycle is longer). The chain strip is picked at random
// for each throw, which is a visual choice only (it never changes a timing).
//
// Art contracts: SOULS-art-candidates/CHAINED_KNIGHT/*/NOTES.md and docs/PLAN.md section 4. Sheets are 192x192, facing
// right, soles on row 191 (entity origin 0.5,1 = floor); the engine mirrors with flipX.
// Top opaque row (of 192) of each CHAINED_KNIGHT_JUMP frame, measured from the sheet (tests/chained_knight.mjs 4z re-checks it).
const JUMP_HEAD_TOP = [65, 71, 80, 88, 74, 63, 69, 73, 77, 74, 71, 70, 84, 88, 80, 70, 65];

const KNIGHT_BEATS = {
  scale: 1,                  // the sprite is 127 px tall at 1x (about 2.5 hero bodies) and the chain never scales
  maxHp: 14,                 // sword hits (SWORD_DAMAGE 1); he is hit only in the gaps (walk, recover)
  walkSpeed: 63,             // px/s at 1x: the WALK sheet slides the planted boot 5.7 px per frame (63 px/s x scale)
  endMargin: 200,            // he never walks closer than this to the arena end he throws toward (the dash needs room)
  stopDistance: 70,          // he stops walking this close to the hero (the throw still comes on the beat)

  // SPAWN: he drops from the sky when the hero engages (frames 0-1 loop while falling), then plays 2-15.
  spawnFromAbove: 460,       // px above the floor he starts
  spawnFallSpeed: 1000,      // px/s while falling
  firstWalkMs: 900,          // walk time after the spawn, before the first throw

  // THE CYCLE (all ms, all constant)
  walkMs: 1100,              // walk toward the hero before every throw
  walkMsLong: 1900,          // every 3rd cycle only (deterministic variation)
  longEvery: 3,
  releaseMs: 540,            // ATTACK1 release frame (frame 4) = the telegraph, straight from the sheet's NOTES.md
  throwMs: 1090,             // ATTACK1 total
  projectileSpeed: 1900,     // px/s: crosses a 600 px arena in about 315 ms, so it cannot be reacted to
  duckMargin: 8,             // px between the sword hitbox bottom and the top of the crouching hero's body
  swordDropPx: 100,          // the sword drops from his hand (about 77 px up) to the hero's head line over its first 100 px
  pullGapMs: 700,            // release -> start of ATTACK2 (the sword has stuck long before)
  pullTelegraphMs: 560,      // ATTACK2 frames 0-3 = the telegraph before the dash (>= 500)
  dashMs: 240,               // the engine covers the whole distance in this time; sheet frames 4-11 are squeezed into it
  catchMs: 800,              // = pullTelegraphMs + dashMs: he arrives and ATTACK2 frame 12 (sword in hand) starts at THIS instant
  pullTotalMs: 1160,         // ATTACK2 total after the squeeze: 560 + 240 + 360 (frames 12-14)
  chainTautMs: 200,          // the chain's taut ramp (CHAIN frames 12-16) ends exactly on the dash start
  recoverMs: 450,            // idle after ATTACK2, then the next walk
  dashDamageEndMs: 260,      // dash damage runs from the dash start until just after he arrives
  dashHalfWidth: 30,         // dash hitbox: this far behind his torso column ...
  dashReach: 62,             // ... and this far ahead (the reaching arm), over the sprite's FULL height: no jump, no duck

  // JUMP (code-made, owner 2026-12-20): when the shuffle picks it, he squats (sheet frames 0-4, the
  // telegraph), leaps to the TOP OF THE SCREEN, hangs, falls on the hero's column (fixed when he launches) and lands.
  shuffleSeed: 20261221,     // seed of the attack shuffle bag (deterministic)
  jumpTelegraphMs: 390,      // JUMP frames 0-4 = 100+60+70+220+40, he stays on the floor
  jumpRiseMs: 420,           // launch -> apex (ease-out)
  jumpHangMs: 260,           // at the apex, frame 8 held
  jumpFallMs: 300,           // apex -> floor (ease-in)
  jumpTopMargin: 4,          // world px (x zoom on screen) between the top of the screen and his head at the apex
  jumpLandMs: 430,           // JUMP frames 12-16 after touchdown (70+90+90+80+100)
  // SHOCKWAVE (owner 2026-12-21): the landing sends a green wave along the floor each way (one sheet, mirrored). RISE
  // (6 frames, stationary) -> TRAVEL (loops, moves) -> FALL (when its front meets the wall, 8 frames) -> gone.
  // Peak 56 px: a single jump lifts the feet 40 px (hit), a double jump about 72 px (clears). The hitbox is the painted
  // column heights (SHOCKWAVE.json, read from the PNGs), never one box.
  waveSpeed: 230,            // px/s
  waveMinHeight: 4,          // columns shorter than this (the 1-3 px tails) never hurt
  waveCentre: 157,           // bell centre column inside the 320 px frame
  damageLand: 30,
  stuckFace: 69,             // stuck sprite: wall face is this far from the grip (the projectile's tip is 91)

  damageSword: 24,
  damageDash: 30,

  // DASH TRAIL (owner 2026-12-20): a flame-like green smear. The HEAD stays on the knight; the TAIL eases toward the head
  // (exponential), so the visible length grows while he runs and shrinks left to right (tail back to him) after he arrives.
  trailTailLagMs: 180,       // time constant of the tail while he dashes (longer = longer smear, up to trailMaxPx)
  trailRetractMs: 300,       // after arrival the trail is back at the knight and hidden in about this long (ease-out)
  trailMaxPx: 640,           // the strip is 640 px wide
  trailHeadX: 4,             // head end = knight-frame x 100, his centre is 96
  trailTopY: 112,            // strip top = knight-frame y 80 = this many px above his soles (192 - 80)
  trailFrameMs: 60,          // 4 frames looping
  trailDepth: 9,             // behind the knight (depth 10)
};

// Frame durations (ms) straight from the sheets' NOTES.md.
const KNIGHT_CLIPS = {
  idle: { key: "ck_idle", loop: true, ms: Array(12).fill(100) },
  walk: { key: "ck_walk", loop: true, ms: Array(12).fill(90) },
  spawn: { key: "ck_spawn", loop: false, ms: [90, 90, 50, 70, 90, 600, 600, 110, 100, 90, 90, 90, 80, 80, 90, 150] },
  attack1: { key: "ck_attack1", loop: false, ms: [140, 110, 220, 70, 60, 60, 70, 70, 70, 220] },
  // Sheet timings are 120,110,110,220 | 60,50,50,80,80,80,70,45 | 70,90,200. Frames 4-11 (515 ms) are squeezed
  // into the 240 ms dash so frame 12 (sword in his hand) lands exactly on arrival (owner 2026-12-20).
  attack2: { key: "ck_attack2", loop: false, ms: [120, 110, 110, 220, 28, 23, 23, 38, 37, 37, 33, 21, 70, 90, 200] },
  // Death (12 frames, plays once, the last frame is held 700 ms; total 1800 ms), then the fade below.
  death: { key: "ck_death", loop: false, ms: [120, 100, 160, 50, 40, 40, 50, 280, 70, 90, 100, 700] },
};
const KNIGHT_DEATH_FADE_MS = 1200;
const KNIGHT_DEATH_FALL = 2400; // px/s^2, only used when he dies in the air (jump, dash hop)
const KNIGHT_CHAIN_MS = [80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 40, 40, 40, 40, 40, 40, 30, 60, 50, 50];
// Where the chain leaves the forearm wrap, per sheet frame (x,y in the 192x192 frame, facing right; measured by eye on
// 5x grids of every frame, the end of the striped wrap next to the fist). Mirrored with his facing, scaled with him.
// The chain's hand end uses the CURRENT frame's entry, so it follows the arm through the whole pull and the dash.
const KNIGHT_WRAP = {
  ck_attack1: { 4: [118, 115], 5: [124, 115], 6: [126, 113], 7: [128, 114], 8: [128, 113], 9: [138, 114] },
  ck_attack2: { 0: [112, 102], 1: [112, 114], 2: [108, 124], 3: [106, 130], 4: [118, 121], 5: [132, 114], 6: [140, 108],
    7: [152, 107], 8: [152, 108], 9: [152, 108], 10: [128, 110], 11: [132, 108] },
};
const KNIGHT_HAND = { x: 24, up: 79 };      // fallback wrist (120,113) of the old contract
const KNIGHT_SWORD = { gripX: 22, gripY: 12, w: 118, h: 25, hitFrom: 12, hitTo: 91, hitUp: 6, hitDown: 7, pommel: 14 };
const KNIGHT_PAD = 12;                      // canvas rows above the chain row, for the wave
const KNIGHT_GLOW = { 1: [24, 67, 33], 2: [44, 119, 46], 3: [87, 179, 59], 4: [159, 238, 102] };

const ChainedKnight = {
  BEATS: KNIGHT_BEATS,
  WRAP: KNIGHT_WRAP,

  preload(scene) {
    const v = "?v=" + Date.now();
    const dir = "SPRITES/BOSSES/CHAINED_KNIGHT/CHAINED_KNIGHT_";
    const sheets = [["ck_jump", "JUMP"], ["ck_idle", "IDLE"], ["ck_walk", "WALK"], ["ck_spawn", "SPAWN"], ["ck_attack1", "ATTACK1"], ["ck_attack2", "ATTACK2"], ["ck_death", "DEATH"]];
    for (const [key, name] of sheets) {
      if (!scene.textures.exists(key)) scene.load.spritesheet(key, dir + name + ".png" + v, { frameWidth: 192, frameHeight: 192 });
    }
    if (!scene.textures.exists("ck_sword")) {
      scene.load.spritesheet("ck_sword", dir + "SWORD_PROJECTILE.png" + v, { frameWidth: KNIGHT_SWORD.w, frameHeight: KNIGHT_SWORD.h });
    }
    if (!scene.textures.exists("ck_stuck")) scene.load.spritesheet("ck_stuck", dir + "STUCK_SWORD.png" + v, { frameWidth: 132, frameHeight: 61 });
    if (!scene.textures.exists("ck_trail")) scene.load.spritesheet("ck_trail", dir + "DASH_TRAIL.png" + v, { frameWidth: 640, frameHeight: 100 });
    [["ck_chain_a", "CHAIN_STRIP"], ["ck_chain_b", "CHAIN_STRIP_B"], ["ck_chain_c", "CHAIN_STRIP_C"]].forEach(([key, name]) => {
      if (!scene.textures.exists(key)) scene.load.image(key, dir + name + ".png" + v);
    });
    for (const n of ["RISE", "TRAVEL", "FALL"]) {
      if (!scene.textures.exists("ck_wave_" + n.toLowerCase())) scene.load.spritesheet("ck_wave_" + n.toLowerCase(), dir + "SHOCKWAVE_" + n + ".png" + v, { frameWidth: 320, frameHeight: 64 });
    }
    if (!scene.cache.json.exists("ck_shock")) scene.load.json("ck_shock", "SPRITES/BOSSES/CHAINED_KNIGHT/SHOCKWAVE.json" + v);
    if (!scene.cache.json.exists("ck_chain_wave")) scene.load.json("ck_chain_wave", "SPRITES/BOSSES/CHAINED_KNIGHT/CHAIN_WAVE.json" + v);
  },

  // Called by MinibossSystem.setup for the knight preset. Returns the sprite.
  create(scene, mb, sp) {
    const B = KNIGHT_BEATS;
    const spr = scene.physics.add.sprite(sp.x, sp.floorY, "ck_idle", 0);
    spr.setOrigin(0.5, 1).setScale(B.scale).setDepth(10);
    spr.body.setSize(48, 120);
    spr.body.setOffset(72, 72); // symmetric about the torso column, so flipX needs no change
    spr.setCollideWorldBounds(true);
    scene.physics.add.collider(spr, scene.ground);
    spr.setVisible(false);
    spr.body.enable = false; // dormant until the hero engages

    const sword = scene.add.sprite(0, 0, "ck_sword", 0).setDepth(11).setVisible(false);
    sword.setOrigin(KNIGHT_SWORD.gripX / KNIGHT_SWORD.w, KNIGHT_SWORD.gripY / KNIGHT_SWORD.h);

    const W = 760, H = 40 + KNIGHT_PAD * 2 + 100;
    if (scene.textures.exists("ck_chain_canvas")) scene.textures.remove("ck_chain_canvas");
    const canvas = scene.textures.createCanvas("ck_chain_canvas", W, H);
    const chain = scene.add.image(0, 0, "ck_chain_canvas").setDepth(12).setVisible(false);
    chain.setOrigin(4 / W, (20 + KNIGHT_PAD) / H);

    const stuck = scene.add.sprite(0, 0, "ck_stuck", 0).setDepth(11).setVisible(false);

    const trail = scene.add.sprite(0, 0, "ck_trail", 0).setDepth(KNIGHT_BEATS.trailDepth).setVisible(false);
    trail.setOrigin(1, 0);

    mb.k = {
      stuck, stuckT0: 0, trail, trailMode: null, trailTail: 0, trailLast: 0, trailT0: 0,
      phase: "dormant", t0: 0, clipT0: 0, cycle: 0, dir: -1,
      sword, chain, canvas, W, H,
      swordOn: false, swordStuck: false, swordX: 0, swordY: 0, swordStartX: 0, swordStartY: 0, swordT0: 0,
      stickX: 0, hitSword: false, hitDash: false,
      chainMode: null, chainT0: 0, strip: "ck_chain_a",
      dashFrom: 0, dashTo: 0,
      releaseAt: 0, pullAt: 0, dashAt: 0, catchAt: 0, released: false, dashed: false, caught: false, tautDone: false,
      beats: [], wave: scene.cache.json.get("ck_chain_wave"),
      waves: [], shock: scene.cache.json.get("ck_shock"),
      bag: [], picks: [], rng: KNIGHT_BEATS.shuffleSeed, nextAttack: null,
    };
    mb.beats = mb.k.beats;
    return spr;
  },

  log(mb, beat, t) {
    mb.k.beats.push({ beat, t, cycle: mb.k.cycle });
  },

  setClip(mb, name, elapsed) {
    const c = KNIGHT_CLIPS[name];
    let a = 0;
    let f = c.ms.length - 1;
    const total = c.ms.reduce((s, m) => s + m, 0);
    if (c.loop) elapsed = elapsed % total;
    for (let i = 0; i < c.ms.length; i++) {
      if (elapsed < a + c.ms[i]) { f = i; break; }
      a += c.ms[i];
    }
    const spr = mb.sprite;
    if (spr.texture.key !== c.key || spr.frame.name !== f) spr.setTexture(c.key, f);
    return f;
  },

  face(mb, dir) {
    mb.dir = mb.k.dir = dir < 0 ? -1 : 1;
    mb.sprite.setFlipX(dir < 0);
    mb.sprite.setData("dir", mb.dir);
  },

  handPos(mb) {
    const spr = mb.sprite;
    const t = KNIGHT_WRAP[spr.texture.key];
    const a = t && t[spr.frame.name];
    const ax = a ? a[0] - 96 : KNIGHT_HAND.x, up = a ? 192 - a[1] : KNIGHT_HAND.up;
    return { x: spr.x + mb.k.dir * ax * spr.scaleX, y: spr.y - up * spr.scaleY };
  },

  // Next attack: 'throw' | 'jump'. k.nextAttack (tests, dev tools) forces it. Otherwise a seeded shuffle bag of one throw
  // and one jump (the very first bag is throw, jump), so no attack ever comes 3 times in a row.
  pickAttack(mb) {
    const k = mb.k;
    let a = k.nextAttack;
    if (a !== "throw" && a !== "jump") {
      if (!k.bag.length) {
        k.bag = k.picks.length ? ["throw", "jump"] : ["jump", "throw"]; // pop() takes the last: the first pick is the throw
        if (k.picks.length) {
          k.rng = (k.rng + 0x6D2B79F5) | 0; // mulberry32
          let t = Math.imul(k.rng ^ (k.rng >>> 15), 1 | k.rng);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          if ((((t ^ (t >>> 14)) >>> 0) / 4294967296) < 0.5) k.bag.reverse();
        }
      }
      a = k.bag.pop();
    }
    k.picks.push(a);
    ChainedKnight.log(mb, "pick:" + a, mb.sprite.scene ? mb.sprite.scene.time.now : 0);
    return a;
  },

  walkMsFor(k) {
    const B = KNIGHT_BEATS;
    return k.cycle > 0 && k.cycle % B.longEvery === 0 ? B.walkMsLong : B.walkMs;
  },

  begin(scene, mb, time, skipSpawn) {
    const k = mb.k, spr = mb.sprite;
    spr.setVisible(true);
    spr.x = mb.homeX;
    if (skipSpawn) {
      spr.body.enable = true;
      ChainedKnight.placeBody(spr, mb.homeX, mb.floorY);
      k.phase = "stalk";
      mb.state = "stalk";
      k.clipT0 = time;
      return;
    }
    spr.body.enable = false;
    spr.y = mb.floorY - KNIGHT_BEATS.spawnFromAbove;
    k.phase = "spawn";
    k.landed = false;
    k.t0 = time;
    mb.state = "spawn";
    spr.setData("state", "spawn");
    ChainedKnight.face(mb, scene.player.x < spr.x ? -1 : 1);
    ChainedKnight.setClip(mb, "spawn", 0);
    Sfx.play(scene, "ck_fall_whoosh", 0.88);
  },

  // MinibossSystem.startWindup (tests, dev tools): begin the throw now.
  startThrow(scene, mb, time) {
    const k = mb.k;
    if (k.phase !== "stalk" && k.phase !== "dormant") return;
    if (k.phase === "dormant") ChainedKnight.begin(scene, mb, time, true);
    ChainedKnight.face(mb, scene.player.x < mb.sprite.x ? -1 : 1);
    k.phase = "throw";
    k.t0 = time;
    k.released = k.dashed = k.caught = k.tautDone = false;
    k.hitSword = k.hitDash = false;
    mb.state = "windup";
    mb.sprite.setData("state", "windup");
    mb.sprite.setVelocityX(0);
    ChainedKnight.log(mb, "throwStart", time);
    Sfx.enemy(scene, mb.sprite, "ck_throw_windup", 0.88);
  },

  release(scene, mb, time) {
    const k = mb.k, B = KNIGHT_BEATS;
    const hand = ChainedKnight.handPos(mb);
    const d = k.dir;
    k.released = true;
    k.releaseAt = time;
    // Aimed once, here: the throw goes toward the hero's side and never steers. It flies to the arena end and sticks.
    const edge = d > 0 ? mb.maxX + 40 : mb.minX - 40;
    let grip = edge - d * B.stuckFace; // the stuck sprite's wall face is 69 px from the grip: the sword flies 22 px further than its tip
    if ((grip - hand.x) * d < 140) grip = hand.x + d * 140; // knight against the end: still a visible throw
    k.stickX = grip;
    k.swordStartX = hand.x;
    k.swordStartY = hand.y;
    // Flight line = the hero's HEAD: the 14 px box covers the top of the standing body and stays above the crouching one.
    const hb = scene.heroConfig.hitboxes;
    k.swordHeight = hb.crouch.h + B.duckMargin + KNIGHT_SWORD.hitDown;
    k.swordRestY = mb.floorY - k.swordHeight;
    k.swordX = hand.x;
    k.swordY = hand.y;
    k.swordT0 = time;
    k.swordOn = true;
    k.swordStuck = false;
    k.strip = ["ck_chain_a", "ck_chain_b", "ck_chain_c"][Math.floor(Math.random() * 3)]; // look only, never timing
    k.chainMode = "loop";
    k.chainT0 = time;
    // Phaser mirrors the image inside the same box, so the origin must be mirrored with it: the grip texel (and the
    // chain's hand-end link) stays on the anchor point.
    k.sword.setVisible(true).setAlpha(1).setFlipX(d < 0)
      .setOrigin(d < 0 ? 1 - KNIGHT_SWORD.gripX / KNIGHT_SWORD.w : KNIGHT_SWORD.gripX / KNIGHT_SWORD.w, KNIGHT_SWORD.gripY / KNIGHT_SWORD.h);
    k.chain.setVisible(true).setAlpha(1).setFlipX(d < 0)
      .setOrigin(d < 0 ? 1 - 4 / k.W : 4 / k.W, (20 + KNIGHT_PAD) / k.H);
    k.pullAt = time + B.pullGapMs;
    k.dashAt = k.pullAt + B.pullTelegraphMs;
    ChainedKnight.log(mb, "release", time);
    Sfx.enemy(scene, mb.sprite, "ck_sword_throw", 0.96);
  },

  hurt(scene, mb, damage, dir) {
    if (scene.isPlayerInvulnerable()) return false;
    scene.hurtPlayer(damage, dir, mb.sprite);
    return true;
  },

  overlapsPlayer(scene, x1, y1, x2, y2) {
    const b = scene.player.body;
    return x1 < b.right && x2 > b.left && y1 < b.bottom && y2 > b.top;
  },

  updateSword(scene, mb, time, delta) {
    const k = mb.k, B = KNIGHT_BEATS, d = k.dir;
    if (!k.swordOn) return;
    const sw = k.sword;
    if (!k.swordStuck) {
      const prevX = k.swordX, prevY = k.swordY;
      const e = Math.max(0, time - k.swordT0);
      const travelled = Math.min(e * B.projectileSpeed / 1000, Math.abs(k.stickX - k.swordStartX));
      k.swordX = k.swordStartX + d * travelled;
      const f = Math.min(1, travelled / B.swordDropPx);
      k.swordY = k.swordStartY + (k.swordRestY - k.swordStartY) * f;
      // Swept box (previous to current position) so a long frame cannot skip the hero.
      if (!k.hitSword) {
        // The damage box is ALWAYS on the head line (swordRestY), even while the drawn sword is still dropping from his
        // hand, and it reaches back to his own body: a hero standing right next to him is hit too (owner 2026-12-20).
        const near = mb.sprite.x;
        const lo = d > 0 ? near : Math.min(prevX, k.swordX) - KNIGHT_SWORD.hitTo;
        const hi = d > 0 ? Math.max(prevX, k.swordX) + KNIGHT_SWORD.hitTo : near;
        const top = k.swordRestY - KNIGHT_SWORD.hitUp;
        const bot = k.swordRestY + KNIGHT_SWORD.hitDown;
        k.dbgSword = [lo, top, hi, bot];
        if (ChainedKnight.overlapsPlayer(scene, lo, top, hi, bot)) {
          if (ChainedKnight.hurt(scene, mb, B.damageSword, d)) k.hitSword = true;
        }
      }
      if (travelled >= Math.abs(k.stickX - k.swordStartX)) {
        k.swordStuck = true;
        k.stuckAt = time;
        ChainedKnight.log(mb, "stick", time);
        Sfx.play(scene, "ck_sword_impact", 0.95);
        sw.setVisible(false);
        k.stuck.setFlipX(d < 0).setOrigin(d < 0 ? 1 - 22 / 132 : 22 / 132, 30 / 61).setVisible(true).setAlpha(1);
        k.stuckT0 = time;
      } else {
        sw.setFrame(Math.floor(e / 50) % 12);
      }
    }
    sw.setPosition(Math.round(k.swordX), Math.round(k.swordY));
    if (k.swordStuck) {
      // impact 80, shudder 70 + 70, then the 12-frame glint loop at 50 ms
      const e = time - k.stuckT0;
      const f = e < 80 ? 0 : e < 150 ? 1 : e < 220 ? 2 : 3 + Math.floor((e - 220) / 50) % 12;
      k.stuck.setFrame(f).setPosition(Math.round(k.swordX), Math.round(k.swordY));
    }
  },

  // ---- the chain: strip cut to length, bent per link by the wave table, whole pixels, never scaled ----
  waveDy(frame, i, u, scale) {
    const k2 = Math.PI * 2;
    const d = frame;
    if (d.mode === "wobble") {
      const dl = ChainedKnight._w.delta1[i % 200], ep = ChainedKnight._w.eps2[i % 200];
      return scale * (-7 * Math.sin(k2 * u) * Math.cos(d.theta + dl * Math.sin(d.theta)) + 1.6 * (1 + 0.3 * ep) * Math.sin(2 * k2 * u) * Math.sin(d.theta));
    }
    const kink = d.kink * Math.exp(-(((u - d.pk) / 0.038) ** 2)) * Math.sin(k2 * u / 0.12);
    return scale * (-d.a * Math.sin(k2 * u) * (1 - d.taper * u) + kink);
  },

  chainFrameAt(mb, time) {
    const k = mb.k, W = k.wave;
    let e = time - k.chainT0;
    if (k.chainMode === "loop") {
      const total = 12 * 80;
      return W.frames[Math.floor((e % total) / 80)];
    }
    // pull: frames 12-21 once, then straight (the fade's last frame without sparks)
    let a = 0;
    for (let i = 12; i < 22; i++) {
      if (e < a + KNIGHT_CHAIN_MS[i]) return W.frames[i];
      a += KNIGHT_CHAIN_MS[i];
    }
    return { mode: "taut", a: 0, taper: 0, kink: 0, pk: 0.8, glow_level: 1, wrist_burst: [], sparks: [] };
  },

  drawChain(scene, mb, time) {
    const k = mb.k;
    if (!k.chainMode) { k.chain.setVisible(false); return; }
    const W = k.wave;
    ChainedKnight._w = W;
    const hand = ChainedKnight.handPos(mb);
    const d = k.dir;
    const endX = k.swordX - d * KNIGHT_SWORD.pommel, endY = k.swordY;
    const L = Math.min(Math.round((endX - hand.x) * d), k.W - 12);
    if (L < 24) { k.chain.setVisible(false); return; }
    const frame = ChainedKnight.chainFrameAt(mb, time);
    const frameKey = (k.chainMode === "loop" ? "L" : "P") + frame.index + ":" + L + ":" + Math.round(endY - hand.y) + ":" + k.strip;
    k.chain.setVisible(true);
    k.chain.setPosition(Math.round(hand.x), Math.round(hand.y));
    if (k.lastChainKey === frameKey) return;
    k.lastChainKey = frameKey;

    const strip = W.strips[{ ck_chain_a: "CHAIN_STRIP", ck_chain_b: "CHAIN_STRIP_B", ck_chain_c: "CHAIN_STRIP_C" }[k.strip]];
    const src = scene.textures.get(k.strip).getSourceImage();
    const ctx = k.canvas.context;
    ctx.clearRect(0, 0, k.W, k.H);
    ctx.imageSmoothingEnabled = false;
    const c0 = strip[0].x + strip[0].w / 2;
    const off = c0 - 4; // strip column -> canvas column (first link centre at canvas x = 4)
    const links = [];
    for (let i = 0; i < strip.length; i++) {
      if (strip[i].x + strip[i].w / 2 - c0 > L) break;
      links.push(strip[i]);
    }
    if (links.length < 2) return;
    const span = links[links.length - 1].x + links[links.length - 1].w / 2 - c0;
    const scale = Math.min(L / 183, 1.25);
    const slope = endY - hand.y; // the sword rests lower than his hand: the chain sags down along a whole-pixel ramp
    const dys = links.map((lk, i) => {
      const u = span > 0 ? (lk.x + lk.w / 2 - c0) / span : 0;
      if (i === 0 || i === links.length - 1) return i === 0 ? 0 : Math.round(slope);
      return Math.round(ChainedKnight.waveDy(frame, i, u, scale) + slope * u);
    });
    const row = 20 + KNIGHT_PAD;
    for (let i = 0; i < links.length; i++) {
      const start = i === 0 ? 0 : links[i].x;
      const end = i + 1 < links.length ? links[i + 1].x : links[i].x + links[i].w + 1;
      ctx.drawImage(src, start, 0, end - start, 40, start - off, KNIGHT_PAD + dys[i], end - start, 40);
      if (i + 1 < links.length && dys[i + 1] !== dys[i]) {
        // join: the 1 px path between two links runs vertically over the step
        ctx.fillStyle = "rgb(59,51,41)";
        const x = end - 1 - off;
        const a = Math.min(dys[i], dys[i + 1]), b = Math.max(dys[i], dys[i + 1]);
        ctx.fillRect(x, row + a, 1, b - a + 1);
      }
    }
    // overlay: green glow on flagged links, sparks and the wrist burst (single pixels)
    const tone = (n) => KNIGHT_GLOW[Math.max(1, Math.min(4, n))];
    const px = (x, y, rgb) => { ctx.fillStyle = "rgb(" + rgb.join(",") + ")"; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
    for (let i = 0; i < links.length; i++) {
      if (!links[i].glow) continue;
      const lx = links[i].x - off + 1;
      px(lx, row + dys[i], tone(frame.glow_level));
      if (links[i].w > 3 && frame.glow_level >= 3) px(lx + 1, row + dys[i], KNIGHT_GLOW[2]);
    }
    for (const w of frame.wrist_burst || []) px(4 + w.dx, row + w.dy, w.rgb);
    for (const s of frame.sparks || []) {
      let li = 0;
      for (let i = 0; i < links.length; i++) if ((links[i].x + links[i].w / 2 - c0) / span <= s.u) li = i;
      const x = links[li].x + links[li].w / 2 - off, y = row + dys[li] + s.dy;
      px(x, y, tone(s.tone));
      if (s.shape === "cross") {
        const dim = tone(s.tone - 1);
        px(x - 1, y, dim); px(x + 1, y, dim); px(x, y - 1, dim); px(x, y + 1, dim);
      }
    }
    k.canvas.refresh();
  },

  // Hitbox overlay (?hitbox=1 in the link, or F3 in play): the knight's sword box (red, flying and stuck), the dash box
  // (orange) and, through the physics debug, his body and the hero's body (green/blue).
  drawDebug(scene, mb) {
    const k = mb.k;
    if (!scene.hitboxDebugOn) { if (k.dbg) k.dbg.clear().setVisible(false); return; }
    if (!k.dbg) k.dbg = scene.add.graphics().setDepth(1000);
    const g = k.dbg.clear().setVisible(true);
    if (k.swordOn && !k.swordStuck && k.dbgSword) {
      const [x1, y1, x2, y2] = k.dbgSword;
      g.lineStyle(1, 0xff2020, 1).fillStyle(0xff2020, 0.25).fillRect(x1, y1, x2 - x1, y2 - y1).strokeRect(x1, y1, x2 - x1, y2 - y1);
    }
    for (const w of k.waves || []) {
      const H = k.shock[w.sheet].heights[w.frame], left = Math.round(w.x) - (w.dir > 0 ? KNIGHT_BEATS.waveCentre : 320 - KNIGHT_BEATS.waveCentre);
      g.fillStyle(0xff00ff, 0.4);
      for (let j = 0; j < 320; j++) { const h = H[w.dir > 0 ? j : 319 - j]; if (h >= KNIGHT_BEATS.waveMinHeight) g.fillRect(left + j, mb.floorY - h, 1, h); }
    }
    if (k.phase === "pull" && k.dashed && !k.caught && k.dbgDash) {
      const [x1, y1, x2, y2] = k.dbgDash;
      g.lineStyle(1, 0xff9900, 1).fillStyle(0xff9900, 0.25).fillRect(x1, y1, x2 - x1, y2 - y1).strokeRect(x1, y1, x2 - x1, y2 - y1);
    }
  },

  hideProps(mb) {
    const k = mb.k;
    k.swordOn = false;
    k.swordStuck = false;
    k.chainMode = null;
    k.sword.setVisible(false);
    k.stuck.setVisible(false);
    k.chain.setVisible(false);
    ChainedKnight.hideTrail(mb);
    k.lastChainKey = null;
  },

  hideTrail(mb) {
    mb.k.trailMode = null;
    mb.k.trail.setVisible(false);
  },

  // Flame trail: head on the knight, tail eased toward the head. No hitbox, purely visual.
  updateTrail(mb, time) {
    const k = mb.k, spr = mb.sprite, B = KNIGHT_BEATS, t = k.trail;
    if (!k.trailMode || k.phase === "dead") { if (t.visible) ChainedKnight.hideTrail(mb); return; }
    const dt = Math.max(0, Math.min(50, time - k.trailLast));
    k.trailLast = time;
    const d = k.dir;
    const head = spr.x + d * B.trailHeadX * spr.scaleX;
    const tau = k.trailMode === "dash" ? B.trailTailLagMs : B.trailRetractMs / 5;
    k.trailTail += (head - k.trailTail) * (1 - Math.exp(-dt / tau));
    let L = (head - k.trailTail) * d;
    if (L > B.trailMaxPx) { L = B.trailMaxPx; k.trailTail = head - d * L; }
    if (L < 0) { L = 0; k.trailTail = head; }
    if (k.trailMode === "retract" && L < 2) { ChainedKnight.hideTrail(mb); return; }
    const len = Math.max(1, Math.round(L));
    // Facing right: head at the strip's right edge. Facing left: the same, mirrored with a negative scaleX (not flipX,
    // because Phaser mirrors the crop rectangle with flipX); either way the rightmost len px of the strip are kept.
    t.setOrigin(1, 0);
    t.setFrame(Math.floor((time - k.trailT0) / B.trailFrameMs) % 4);
    t.setCrop(B.trailMaxPx - len, 0, len, 100);
    t.setPosition(Math.round(head), Math.round(spr.y - B.trailTopY * spr.scaleY));
    t.setScale(d * spr.scaleX, spr.scaleY).setAlpha(1).setVisible(true);
  },

  // The chain is drawn LAST, from the sprite frame this very update chose, so its hand end never lags the arm.
  update(scene, mb, time, delta) {
    ChainedKnight.tick(scene, mb, time, delta);
    if (mb.k.chainMode && mb.k.phase !== "dead") ChainedKnight.drawChain(scene, mb, time);
    ChainedKnight.updateTrail(mb, time);
    ChainedKnight.updateWaves(scene, mb, time, delta);
    ChainedKnight.drawDebug(scene, mb);
  },

  // ---- shockwave: spawn at the landing, one wave each way ----
  spawnWaves(scene, mb, x, time) {
    const k = mb.k, C = KNIGHT_BEATS.waveCentre;
    for (const dir of [1, -1]) {
      const spr = scene.add.sprite(Math.round(x), mb.floorY, "ck_wave_rise", 0).setDepth(11);
      spr.setOrigin((dir > 0 ? C : 320 - C) / 320, 1).setFlipX(dir < 0);
      k.waves.push({ spr, dir, x, phase: "rise", t0: time, hit: false, frame: 0, sheet: "rise" });
    }
    ChainedKnight.log(mb, "waveSpawn", time);
  },

  // frame index for an elapsed time in a clip's ms list (last frame held)
  waveFrame(ms, e) {
    let a = 0;
    for (let i = 0; i < ms.length; i++) { a += ms[i]; if (e < a) return i; }
    return ms.length - 1;
  },

  updateWaves(scene, mb, time, delta) {
    const k = mb.k, B = KNIGHT_BEATS, S = k.shock;
    if (!k.waves.length || !S) return;
    for (const w of k.waves) {
      const dt = Math.min(50, Math.max(0, time - (w.last === undefined ? time : w.last))) / 1000;
      w.last = time;
      let e = time - w.t0;
      if (w.phase === "rise" && e >= S.rise.ms.reduce((s, m) => s + m, 0)) { w.phase = "travel"; w.t0 = time; e = 0; }
      if (w.phase === "travel") {
        const wall = w.dir > 0 ? mb.maxX : mb.minX;
        if (ChainedKnight.waveFront(S, w) * w.dir >= wall * w.dir) { w.phase = "fall"; w.t0 = time; e = 0; }
        else w.x += w.dir * B.waveSpeed * dt;
      }
      if (w.phase === "fall" && e >= S.fall.ms.reduce((s, m) => s + m, 0)) { w.phase = "done"; w.spr.destroy(); continue; }
      const sheet = S[w.phase];
      w.sheet = w.phase;
      w.frame = w.phase === "travel" ? Math.floor(e / sheet.ms[0]) % sheet.ms.length : ChainedKnight.waveFrame(sheet.ms, e);
      const key = "ck_wave_" + w.phase;
      if (w.spr.texture.key !== key) w.spr.setTexture(key);
      w.spr.setFrame(w.frame).setPosition(Math.round(w.x), mb.floorY);
      if (!w.hit && k.phase !== "dead") {
        const hb = ChainedKnight.waveHit(scene, mb, w);
        if (hb && ChainedKnight.hurt(scene, mb, B.damageLand, w.dir)) w.hit = true;
      }
    }
    k.waves = k.waves.filter((w) => w.phase !== "done");
  },

  // world x of the wave's leading edge (the widest lit column of TRAVEL, tails included)
  waveFront(S, w) {
    if (S.frontPx === undefined) {
      let m = 0;
      for (const f of S.travel.heights) for (let c = 0; c < f.length; c++) if (f[c] >= KNIGHT_BEATS.waveMinHeight) m = Math.max(m, c - KNIGHT_BEATS.waveCentre);
      S.frontPx = m + 1;
    }
    return w.x + w.dir * S.frontPx;
  },

  // Hit = any column under the hero's body taller than the height of his feet above the floor (the painted shape).
  waveHit(scene, mb, w) {
    const S = mb.k.shock, b = scene.player.body, B = KNIGHT_BEATS, heights = S[w.sheet].heights[w.frame];
    const feet = mb.floorY - b.bottom;
    const left = Math.round(w.x) - (w.dir > 0 ? B.waveCentre : 320 - B.waveCentre);
    const j0 = Math.floor(b.left - left), j1 = Math.ceil(b.right - left) - 1;
    for (let j = Math.max(0, j0); j <= Math.min(319, j1); j++) {
      const h = heights[w.dir > 0 ? j : 319 - j];
      if (h >= B.waveMinHeight && h > feet) return true;
    }
    return false;
  },

  clearWaves(mb) {
    const k = mb.k;
    if (!k || !k.waves) return;
    k.waves.forEach((w) => w.spr.destroy());
    k.waves = [];
  },

  tick(scene, mb, time, delta) {
    const k = mb.k, spr = mb.sprite, B = KNIGHT_BEATS;
    const hold = mb.nextAttackAt === Infinity; // an external hold (tests, dev tools) keeps the attack loop off

    if (k.phase === "dormant") {
      if (!mb.engaged) return;
      ChainedKnight.begin(scene, mb, time, hold);
      if (k.phase === "dormant") return;
    }

    if (k.phase === "dead") {
      if (k.t0 < 0) { k.t0 = time; k.deathLast = time; }
      // Airborne when he died (jump): fall to the floor first, the death clip starts on the landing.
      if (spr.y < mb.floorY - 0.5) {
        const dt = Math.min(0.05, Math.max(0, (time - (k.deathLast || time)) / 1000));
        k.deathLast = time;
        k.deathVy = (k.deathVy || 0) + KNIGHT_DEATH_FALL * dt;
        spr.y = Math.min(mb.floorY, spr.y + k.deathVy * dt);
        if (spr.y >= mb.floorY) { spr.y = mb.floorY; k.t0 = time; }
        else { k.t0 = time; ChainedKnight.setClip(mb, "death", 0); return; }
      }
      spr.y = mb.floorY;
      const total = KNIGHT_CLIPS.death.ms.reduce((s, m) => s + m, 0);
      const e = time - k.t0;
      ChainedKnight.setClip(mb, "death", Math.min(e, total - 1));
      const a = e <= total ? 1 : Math.max(0, 1 - (e - total) / KNIGHT_DEATH_FADE_MS);
      spr.setAlpha(a);
      k.sword.setAlpha(a);
      k.stuck.setAlpha(a);
      k.chain.setAlpha(a);
      if (e >= total + KNIGHT_DEATH_FADE_MS) {
        spr.setVisible(false);
        ChainedKnight.hideProps(mb);
        spr.clearTint();
      }
      return;
    }

    if (k.phase === "spawn") {
      const e = time - k.t0;
      const fall = B.spawnFromAbove / B.spawnFallSpeed * 1000;
      if (e < fall) {
        spr.y = mb.floorY - B.spawnFromAbove + B.spawnFallSpeed * e / 1000;
        spr.setTexture("ck_spawn", Math.floor(e / 90) % 2);
        return;
      }
      if (!k.landed) {
        k.landed = true;
        k.landT0 = time;
        spr.body.enable = true;
        ChainedKnight.placeBody(spr, spr.x, mb.floorY);
        scene.shakeCamera(260, 0.006);
        Sfx.play(scene, "ck_land_slam", 1);
        ChainedKnight.log(mb, "land", time);
      }
      // frames 2..15 play once; the sprite is NOT moved during frames 11-14 (the sheet steps the feet itself)
      const le = time - k.landT0 + KNIGHT_CLIPS.spawn.ms[0] + KNIGHT_CLIPS.spawn.ms[1];
      ChainedKnight.setClip(mb, "spawn", le);
      const total = KNIGHT_CLIPS.spawn.ms.reduce((s, m) => s + m, 0);
      if (le >= total) {
        k.phase = "stalk";
        mb.state = "stalk";
        spr.setData("state", "stalk");
        k.clipT0 = time;
        k.cycle = 0;
        k.bag = []; k.picks = []; k.rng = B.shuffleSeed;
        mb.nextAttackAt = time + B.firstWalkMs;
        ChainedKnight.log(mb, "spawnDone", time);
      }
      return;
    }

    ChainedKnight.updateSword(scene, mb, time, delta);

    if (k.phase === "stalk") {
      const dx = scene.player.x - spr.x;
      ChainedKnight.face(mb, dx < 0 ? -1 : 1);
      if (time >= mb.nextAttackAt) {
        if (ChainedKnight.pickAttack(mb) === "jump") ChainedKnight.startJump(scene, mb, time);
        else ChainedKnight.startThrow(scene, mb, time);
        return;
      }
      const room = k.dir < 0 ? spr.x - mb.minX : mb.maxX - spr.x;
      if (Math.abs(dx) > B.stopDistance && room > B.endMargin) {
        if (!k.walking) { k.walking = true; k.clipT0 = time; k.lastStepFrame = -1; }
        spr.setVelocityX(k.dir * B.walkSpeed * spr.scaleX);
        const wf = ChainedKnight.setClip(mb, "walk", time - k.clipT0);
        if ((wf === 3 || wf === 9) && k.lastStepFrame !== wf) {
          k.lastStepFrame = wf;
          Sfx.enemy(scene, spr, "ck_chain_step", 0.68);
        }
      } else {
        if (k.walking) { k.walking = false; k.clipT0 = time; }
        spr.setVelocityX(0);
        ChainedKnight.setClip(mb, "idle", time - k.clipT0);
      }
      return;
    }

    spr.setVelocityX(0);

    if (k.phase === "throw") {
      const e = time - k.t0;
      ChainedKnight.setClip(mb, "attack1", e);
      if (!k.released && e >= B.releaseMs) ChainedKnight.release(scene, mb, k.t0 + B.releaseMs);
      if (e >= B.throwMs) {
        k.phase = "hold";
        k.clipT0 = time;
        spr.setData("state", "windup");
      }
      return;
    }

    if (k.phase === "hold") {
      ChainedKnight.setClip(mb, "attack1", 1e6); // the follow-through pose: his hand is still empty (the sword is away)
      if (time >= k.pullAt) {
        k.phase = "pull";
        k.t1 = k.pullAt; // beat time, not frame time: every cycle lands on the same offsets
        mb.state = "attack";
        spr.setData("state", "attack");
        ChainedKnight.log(mb, "pullStart", time);
      }
      return;
    }

    if (k.phase === "pull") {
      const e = time - k.t1;
      ChainedKnight.setClip(mb, "attack2", e);
      if (!k.tautDone && e >= B.pullTelegraphMs - B.chainTautMs) {
        k.tautDone = true;
        k.chainMode = "pull";
        k.chainT0 = k.t1 + B.pullTelegraphMs - B.chainTautMs;
        Sfx.enemy(scene, spr, "ck_chain_taut", 0.92);
      }
      if (!k.dashed && e >= B.pullTelegraphMs) {
        k.dashed = true;
        k.dashAt = k.t1 + B.pullTelegraphMs; // beat time, so movement and sheet frames stay locked together
        k.dashFrom = spr.x;
        // the hand ends on the stuck sword's grip; the dash never tracks the hero
        k.dashTo = Phaser.Math.Clamp(k.stickX - k.dir * KNIGHT_HAND.x * spr.scaleX, mb.minX, mb.maxX);
        ChainedKnight.log(mb, "dashStart", time);
        k.trailMode = "dash"; // starts as nothing (tail on the head) and grows as he runs
        k.trailT0 = time;
        k.trailLast = time;
        k.trailTail = spr.x + k.dir * B.trailHeadX * spr.scaleX;
        Sfx.enemy(scene, spr, "ck_chain_dash", 0.96);
      }
      if (k.dashed && !k.caught) {
        const de = time - k.dashAt;
        const f = Math.max(0, Math.min(1, de / B.dashMs));
        // fast out, short ease at the end; placeBody moves the sprite and the arcade body (and its debug box) together every tick
        ChainedKnight.placeBody(spr, k.dashFrom + (k.dashTo - k.dashFrom) * (f * (2 - f) * 0.5 + f * 0.5), spr.y);
        // Full-height box over the sprite (floor to the top of the frame) and the reaching arm: nothing to jump or duck
        // under; only the roll's i-frames (isPlayerInvulnerable) get through. He does not stop or push: he runs on.
        k.dbgDash = de <= B.dashDamageEndMs ? [Math.min(spr.x - k.dir * B.dashHalfWidth * spr.scaleX, spr.x + k.dir * B.dashReach * spr.scaleX), spr.y - 192 * spr.scaleY, Math.max(spr.x - k.dir * B.dashHalfWidth * spr.scaleX, spr.x + k.dir * B.dashReach * spr.scaleX), spr.y] : null;
        if (!k.hitDash && de <= B.dashDamageEndMs &&
            ChainedKnight.overlapsPlayer(scene, Math.min(spr.x - k.dir * B.dashHalfWidth * spr.scaleX, spr.x + k.dir * B.dashReach * spr.scaleX),
              spr.y - 192 * spr.scaleY, Math.max(spr.x - k.dir * B.dashHalfWidth * spr.scaleX, spr.x + k.dir * B.dashReach * spr.scaleX), spr.y)) {
          if (ChainedKnight.hurt(scene, mb, B.damageDash, k.dir)) k.hitDash = true;
        }
      }
      if (!k.caught && e >= B.catchMs) {
        k.caught = true;
        ChainedKnight.placeBody(spr, k.dashTo, spr.y);
        ChainedKnight.hideProps(mb);
        k.trailMode = "retract"; // hideProps cleared it: he has arrived, the tail now runs back to him
        k.trailT0 = k.trailT0 || time;
        k.trailLast = time;
        ChainedKnight.log(mb, "catch", time);
        Sfx.enemy(scene, spr, "ck_sword_catch", 0.92);
      }
      if (e >= B.pullTotalMs) {
        k.phase = "recover";
        k.clipT0 = time;
        mb.state = "recover";
        spr.setData("state", "recover");
      }
      return;
    }

    if (k.phase === "jump") { ChainedKnight.tickJump(scene, mb, time); return; }

    if (k.phase === "recover") {
      ChainedKnight.setClip(mb, "idle", time - k.clipT0);
      if (time - k.clipT0 >= B.recoverMs) {
        k.phase = "stalk";
        k.walking = false;
        k.clipT0 = time;
        ChainedKnight.log(mb, "recoverEnd", time);
        k.cycle += 1;
        mb.state = "stalk";
        spr.setData("state", "stalk");
        if (mb.nextAttackAt !== Infinity) mb.nextAttackAt = time + ChainedKnight.walkMsFor(k);
      }
    }
  },

  // Body.reset only moves the sprite and the previous position; the body box itself is refreshed at the next physics
  // STEP. On a screen faster than the fixed step (a 120/144 Hz window) the ticks in between left the arcade body
  // (and its debug box) 72 px up-left of the sprite, so put the body box on the sprite right away.
  placeBody(spr, x, y) {
    spr.body.reset(x, y);
    const b = spr.body, tl = spr.getTopLeft();
    b.position.set(tl.x + b.offset.x * spr.scaleX, tl.y + b.offset.y * spr.scaleY);
    b.prev.copy(b.position);
    b.prevFrame.copy(b.position);
    b.updateCenter();
  },

  startJump(scene, mb, time) {
    const k = mb.k, spr = mb.sprite;
    ChainedKnight.face(mb, scene.player.x < spr.x ? -1 : 1);
    k.phase = "jump";
    k.t0 = time;
    k.jumpLaunched = k.jumpLanded = false;
    k.hitLand = false;
    mb.state = "attack";
    spr.setData("state", "attack");
    spr.setVelocityX(0);
    ChainedKnight.log(mb, "jumpStart", time);
    Sfx.enemy(scene, mb.sprite, "ck_throw_windup", 0.85);
  },

  // JUMP sheet frame for an elapsed time. Frames 0-4 telegraph, 5-7 rise, 8 apex, 9-10 start of the fall, 11 fast fall,
  // 12-16 landing (fixed lengths); only the airtime is code-controlled.
  jumpFrame(e, B) {
    const tele = [100, 60, 70, 220, 40];
    const land = [70, 90, 90, 80, 100];
    if (e < B.jumpTelegraphMs) { let a = 0; for (let i = 0; i < 5; i++) { a += tele[i]; if (e < a) return i; } return 4; }
    const r = e - B.jumpTelegraphMs;
    if (r < B.jumpRiseMs) return r < 60 ? 5 : r < 130 ? 6 : 7;
    if (r < B.jumpRiseMs + B.jumpHangMs) return 8;
    const f = r - B.jumpRiseMs - B.jumpHangMs;
    if (f < B.jumpFallMs) return f < 110 ? 9 : f < 200 ? 10 : 11;
    const l = f - B.jumpFallMs;
    let a = 0;
    for (let i = 0; i < 5; i++) { a += land[i]; if (l < a) return 12 + i; }
    return 16;
  },

  tickJump(scene, mb, time) {
    const k = mb.k, spr = mb.sprite, B = KNIGHT_BEATS;
    const e = time - k.t0;
    const frame = ChainedKnight.jumpFrame(e, B);
    if (spr.texture.key !== "ck_jump" || spr.frame.name !== frame) spr.setTexture("ck_jump", frame);
    spr.setVelocityX(0);
    const tUp = B.jumpTelegraphMs, tTop = tUp + B.jumpRiseMs, tFall = tTop + B.jumpHangMs, tLand = tFall + B.jumpFallMs;
    if (!k.jumpLaunched && e >= tUp) {
      k.jumpLaunched = true;
      k.jumpFromX = spr.x;
      k.jumpToX = Phaser.Math.Clamp(scene.player.x, mb.minX, mb.maxX); // aimed once, he never steers
      spr.body.enable = true;
      spr.body.allowGravity = false;
      ChainedKnight.log(mb, "jumpLaunch", time);
      Sfx.enemy(scene, spr, "ck_fall_whoosh", 0.92);
    }
    if (k.jumpLaunched && !k.jumpLanded) {
      // The camera keeps following the hero during the flight, so the apex is read from the live view every tick.
      // Soles = origin, so his head sits (192 - topRow) * scale above spr.y; each frame has its own real top row.
      const headH = (f) => (192 - JUMP_HEAD_TOP[f]) * spr.scaleY;
      const camTop = scene.cameras.main.worldView.y;
      const apexY = camTop + B.jumpTopMargin + headH(8);
      let y, x;
      if (e < tTop) { const u = (e - tUp) / B.jumpRiseMs; y = mb.floorY + (apexY - mb.floorY) * (1 - (1 - u) * (1 - u)); x = k.jumpFromX + (k.jumpToX - k.jumpFromX) * u * 0.5; }
      else if (e < tFall) { y = apexY; x = k.jumpFromX + (k.jumpToX - k.jumpFromX) * 0.5; }
      else { const u = Math.min(1, (e - tFall) / B.jumpFallMs); y = apexY + (mb.floorY - apexY) * u * u; x = k.jumpFromX + (k.jumpToX - k.jumpFromX) * (0.5 + 0.5 * u); }
      y = Math.min(mb.floorY, Math.max(y, camTop + B.jumpTopMargin + headH(frame))); // no frame's head ever leaves the view
      ChainedKnight.placeBody(spr, x, y);
      if (e >= tLand) {
        k.jumpLanded = true;
        ChainedKnight.placeBody(spr, k.jumpToX, mb.floorY);
        spr.body.allowGravity = true;
        scene.shakeCamera(260, 0.006);
        Sfx.play(scene, "ck_land_slam", 1);
        ChainedKnight.log(mb, "jumpLand", time);
        ChainedKnight.spawnWaves(scene, mb, spr.x, time);
      }
    }
    if (e >= tLand + B.jumpLandMs) {
      k.phase = "recover";
      k.clipT0 = time;
      mb.state = "recover";
      spr.setData("state", "recover");
      ChainedKnight.log(mb, "jumpEnd", time);
    }
  },

  // Death: the 12-frame sheet plays once (soles anchor, mirrored with his facing), the last frame is held, then he
  // fades. The props (sword, stuck sword, chain, trail) are hidden at once. Dying in the air: he falls first.
  onDefeated(scene, mb, time) {
    const k = mb.k;
    if (!k || k.phase === "dead") return;
    const spr = mb.sprite;
    k.phase = "dead";
    // The clip clock starts at the moment of death, not at the first dead tick: the kill's hitstop (the whole scene
    // update is skipped for ~70 ms) would otherwise hold frame 0 on screen for 120 ms PLUS the hitstop.
    k.t0 = scene.time.now;
    k.deathLast = k.t0;
    k.deathVy = 0;
    spr.setVelocityX(0);
    spr.setVelocityY(0);
    spr.body.enable = false; // no hitbox, no body: he can no longer be hit or hurt the hero
    ChainedKnight.hideProps(mb);
    ChainedKnight.clearWaves(mb);
    spr.setFlipX(k.dir < 0);
    spr.clearTint();
    spr.setAlpha(1);
    spr.setTexture("ck_death", 0);
    spr.setVisible(true);
    if (spr.y > mb.floorY) spr.y = mb.floorY;
    Sfx.play(scene, "ck_defeat_collapse", 0.94);
  },
};
