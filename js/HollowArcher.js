// Hollow Archer (Famine): a ranged enemy using the owner's HOLLOW_ARCHER_*
// sheets. Takes a moment to reach for an arrow, nock, draw (with an amber
// full-draw glint) and shoot straight at chest height, reloads, and runs away
// to make distance when the knight gets close. Has a floating Souls-styled
// healthbar above its head. Placed in LDtk as "HollowArcher"; resets on retry.
const ARCHER_CONFIG = {
  hp: 3,
  visionRange: 420,     // px, needs a clear line of sight
  visionHeight: 56,     // px: only shoots at a knight roughly level with it (arrows fly flat)
  loseSightMs: 600,     // a draw is cancelled after this long without sight
  // Draw (grab -> nock -> draw -> hold) frame durations across frames 0..5 of
  // HOLLOW_ARCHER_ATTACK.png (1300 ms total before firing).
  drawFrameMs: [120, 220, 220, 200, 240, 300],
  // Release follow-through durations across frames 6..7 of HOLLOW_ARCHER_ATTACK.png.
  releaseFrameMs: [130, 170],
  reloadMs: 1500,       // from release until it can start grabbing the next arrow
  hurtFrameMs: [50, 45, 55, 65, 65, 55, 45, 40],
  deathFrameMs: [70, 75, 80, 80, 75, 70, 90, 400],
  arrowSpeed: 320,      // px/s, straight, no drop
  arrowRange: 600,      // px before the arrow disappears
  arrowDamage: 15,
  arrowHeight: 7,       // px below sprite centre (y=57 in 100x100 frame: 43 px above floor)
  arrowMuzzle: 22,      // px in front of sprite centre where arrows appear
  retreatTriggerRange: 130,   // knight closer than this triggers retreat run
  retreatInterruptRange: 85,  // knight this close during early grab/nock aborts draw to flee
  retreatSafeRange: 210,      // stops retreating once this far from the knight
  retreatSpeed: 105,          // px/s retreat speed
  retreatMaxMs: 1400,         // max single retreat run duration
  retreatCooldownMs: 1200,    // cooldown after ending a retreat so cornered archers still fight
  body: { w: 20, h: 52, x: 40, y: 48 }, // inside the 100x100 frame, feet at y=100
  healthBar: {
    width: 28,
    height: 3,
    offsetY: 12,
    depth: 12,
  },
};

const HollowArcher = {
  preload(scene) {
    const v = "?v=" + Date.now();
    const frame = { frameWidth: 100, frameHeight: 100 };
    const dir = "sprites/ENEMIES/FAMINE/";
    scene.load.spritesheet("archer_idle", dir + "HOLLOW_ARCHER_IDLE.png" + v, frame);
    scene.load.spritesheet("archer_run", dir + "HOLLOW_ARCHER_RUN.png" + v, frame);
    scene.load.spritesheet("archer_attack", dir + "HOLLOW_ARCHER_ATTACK.png" + v, frame);
    scene.load.spritesheet("archer_hurt", dir + "HOLLOW_ARCHER_HURT.png" + v, frame);
    scene.load.spritesheet("archer_death", dir + "HOLLOW_ARCHER_DEATH.png" + v, frame);
    scene.load.image("archer_arrow", dir + "ARCHER_ARROW.png" + v);
  },

  createAnims(scene) {
    const C = ARCHER_CONFIG;
    const timed = (key, durations, start = 0) =>
      durations.map((duration, i) => ({ key, frame: start + i, duration }));
    scene.createAnimOnce({ key: "archer_idle", frames: scene.anims.generateFrameNumbers("archer_idle"), frameRate: 8, repeat: -1 });
    scene.createAnimOnce({ key: "archer_run", frames: scene.anims.generateFrameNumbers("archer_run"), frameRate: 11, repeat: -1 });
    scene.createAnimOnce({ key: "archer_draw", frames: timed("archer_attack", C.drawFrameMs, 0), repeat: 0 });
    scene.createAnimOnce({ key: "archer_release", frames: timed("archer_attack", C.releaseFrameMs, 6), repeat: 0 });
    scene.createAnimOnce({ key: "archer_hurt", frames: timed("archer_hurt", C.hurtFrameMs, 0), repeat: 0 });
    scene.createAnimOnce({ key: "archer_death", frames: timed("archer_death", C.deathFrameMs, 0), repeat: 0 });
  },

  // Called once per GameScene.create, before spawning.
  setup(scene) {
    HollowArcher.createAnims(scene);
    scene.archers = scene.add.group();
    scene.arrows = scene.physics.add.group({ allowGravity: false });
    // Walls stop arrows; one-way platforms and ropes do not.
    scene.physics.add.overlap(scene.arrows, scene.ground, (arrow) => {
      if (!arrow.active) return;
      const dir = -Math.sign(arrow.body.velocity.x || 1);
      HollowArcher.spawnArrowImpact(scene, arrow.x, arrow.y, dir);
      Sfx.play(scene, "arrow_hit", 0.5);
      arrow.destroy();
    }, (arrow, block) => !block.isPlatform && !block.isRope);
    scene.physics.add.overlap(scene.player, scene.arrows, (player, arrow) => {
      if (!arrow.active || arrow.getData("deflected") || scene.isPlayerInvulnerable()) return; // a roll passes straight through
      const direction = Math.sign(arrow.body.velocity.x) || 1;
      if (Guard.deflectArrow(scene, arrow, direction)) return; // parried: it flies back
      arrow.destroy();
      Sfx.play(scene, "arrow_hit", 0.8);
      scene.hurtPlayer(ARCHER_CONFIG.arrowDamage, direction, { kind: "arrow" });
    });
  },

  spawn(scene, x, y) {
    const C = ARCHER_CONFIG;
    const archer = scene.physics.add.sprite(x, y, "archer_idle");
    archer.setDepth(10);
    archer.body.setSize(C.body.w, C.body.h);
    archer.setCollideWorldBounds(true);
    scene.physics.add.collider(archer, scene.ground);
    archer.setData({
      kind: "archer",
      deathAnim: "archer_death",
      hp: C.hp,
      maxHp: C.hp,
      state: "idle",
      lastSeenAt: 0,
      reloadUntil: 0,
      hurtUntil: 0,
      retreatUntil: 0,
      retreatCooldownUntil: 0,
      arrow: null,
    });
    HollowArcher.face(archer, -1); // watches toward the room entrance until it sees the knight
    archer.anims.play("archer_idle");
    const hb = HollowArcher.createHealthBar(scene, archer);
    const glint = HollowArcher.createGlint(scene, archer);
    archer.once("destroy", () => {
      HollowArcher.stopDrawSound(archer);
      HollowArcher.destroyHealthBar(archer, hb);
      HollowArcher.destroyGlint(archer, glint);
    });
    archer.on("animationcomplete", (anim) => {
      if (archer.getData("hp") <= 0) return;
      if (anim.key === "archer_draw" && archer.getData("state") === "draw") {
        HollowArcher.fire(scene, archer);
      } else if (anim.key === "archer_release" && archer.getData("state") === "reload") {
        archer.anims.play("archer_idle");
      } else if (anim.key === "archer_hurt" && archer.getData("state") === "hurt") {
        archer.setVelocityX(0);
        archer.setData("state", "idle");
        archer.anims.play("archer_idle");
      }
    });
    scene.physics.add.overlap(scene.attackHitbox, archer, (hitbox, target) => {
      const p = scene.player.body.center;
      if (!scene.hasWallBetween(p.x, p.y, target.body.center.x, target.body.center.y)) {
        scene.damageEnemy(target, scene.SWORD_DAMAGE);
      }
    });
    scene.archers.add(archer);
    return archer;
  },

  createHealthBar(scene, archer) {
    const C = ARCHER_CONFIG;
    const HB = C.healthBar;
    const w = HB.width;
    const h = HB.height;
    const initX = Math.round(archer.x);
    const initY = Math.round(archer.y - 50 + C.body.y - HB.offsetY);
    const container = scene.add.container(initX, initY).setDepth(HB.depth);
    const outline = scene.add.rectangle(0, 0, w + 4, h + 4, 0x11100d);
    const frame = scene.add.rectangle(0, 0, w + 2, h + 2, 0x332212);
    const trough = scene.add.rectangle(0, 0, w, h, 0x1a0d0d);
    const delay = scene.add.rectangle(-w / 2, 0, w, h, 0xb18232).setOrigin(0, 0.5);
    const fill = scene.add.rectangle(-w / 2, 0, w, h, 0xa04445).setOrigin(0, 0.5);
    const highlight = scene.add.rectangle(-w / 2, -1, w, 1, 0xc46b6c).setOrigin(0, 0.5);
    container.add([outline, frame, trough, delay, fill, highlight]);

    const maxHp = Math.max(1, archer.getData("maxHp") || C.hp);
    const ticks = [];
    for (let i = 1; i < maxHp; i++) {
      const tx = Math.round(-w / 2 + (w * i) / maxHp);
      const tick = scene.add.rectangle(tx, 0, 1, h, 0x1a0d0d, 0.65);
      container.add(tick);
      ticks.push(tick);
    }

    const hb = {
      container,
      delay,
      fill,
      highlight,
      ticks,
      width: w,
      tween: null,
      fadeTween: null,
      flashEvent: null,
      lastSyncedHp: maxHp,
    };
    archer.setData("healthBar", hb);
    return hb;
  },

  syncHealthBar(scene, archer) {
    const hb = archer.getData("healthBar");
    if (!hb || !hb.container || !hb.container.scene) return;
    const C = ARCHER_CONFIG;
    const hp = Math.max(0, archer.getData("hp") ?? 0);
    const maxHp = Math.max(1, archer.getData("maxHp") || C.hp);
    const ratio = Phaser.Math.Clamp(hp / maxHp, 0, 1);
    const targetW = hb.width * ratio;

    hb.container.setVisible(archer.visible && archer.active && (hp > 0 || hb.fading));
    if (archer.body) {
      hb.container.setPosition(
        Math.round(archer.body.center.x),
        Math.round(archer.body.top - C.healthBar.offsetY),
      );
    }

    if (hb.lastSyncedHp !== hp) {
      hb.fill.displayWidth = targetW;
      hb.highlight.displayWidth = targetW;
      if (hp > (hb.lastSyncedHp ?? hp)) {
        if (hb.tween) {
          hb.tween.stop();
          hb.tween = null;
        }
        hb.delay.displayWidth = targetW;
      }
      hb.lastSyncedHp = hp;
    }
  },

  updateHealthBarOnDamage(scene, archer, hp) {
    const hb = archer.getData("healthBar");
    if (!hb || !hb.container || !hb.container.scene) return;
    const maxHp = Math.max(1, archer.getData("maxHp") || ARCHER_CONFIG.hp);
    const ratio = Phaser.Math.Clamp(hp / maxHp, 0, 1);
    const targetW = hb.width * ratio;

    hb.lastSyncedHp = hp;
    hb.fill.displayWidth = targetW;
    hb.highlight.displayWidth = targetW;

    if (hb.flashEvent) hb.flashEvent.remove(false);
    hb.fill.setFillStyle(0xffffff);
    hb.highlight.setFillStyle(0xffffff);
    hb.flashEvent = scene.time.delayedCall(60, () => {
      if (!hb.fill || !hb.fill.scene) return;
      hb.fill.setFillStyle(0xa04445);
      hb.highlight.setFillStyle(0xc46b6c);
    });

    if (hb.tween) hb.tween.stop();
    hb.tween = scene.tweens.add({
      targets: hb.delay,
      displayWidth: targetW,
      delay: 220,
      duration: 300,
      ease: "Sine.easeInOut",
    });

    if (hp <= 0) {
      hb.fading = true;
      if (hb.fadeTween) hb.fadeTween.stop();
      hb.fadeTween = scene.tweens.add({
        targets: hb.container,
        alpha: 0,
        duration: 250,
        onComplete: () => HollowArcher.destroyHealthBar(archer, hb),
      });
    }
  },

  destroyHealthBar(archer, hbRef = null) {
    const hb = hbRef || (archer.data ? archer.getData("healthBar") : null);
    if (!hb) return;
    if (archer.data) archer.setData("healthBar", null);
    if (hb.tween) hb.tween.stop();
    if (hb.fadeTween) hb.fadeTween.stop();
    if (hb.flashEvent) hb.flashEvent.remove(false);
    if (hb.container && hb.container.scene) hb.container.destroy();
  },

  createGlint(scene, archer) {
    const container = scene.add.container(archer.x, archer.y).setDepth(11).setVisible(false);
    const outer = scene.add.rectangle(0, 0, 4, 4, 0xffb84d).setAngle(45);
    const core = scene.add.rectangle(0, 0, 2, 2, 0xfff0b8);
    container.add([outer, core]);
    archer.setData("glint", container);
    return container;
  },

  syncGlint(archer) {
    const glint = archer.getData("glint");
    if (!glint || !glint.scene) return;
    const frame = archer.anims.currentFrame;
    const isFullDraw =
      archer.active &&
      archer.getData("hp") > 0 &&
      archer.getData("state") === "draw" &&
      frame &&
      frame.textureFrame === 5;
    if (!isFullDraw) {
      glint.setVisible(false);
      return;
    }
    const dir = archer.getData("dir") || 1;
    glint.setPosition(
      Math.round(archer.x + dir * ARCHER_CONFIG.arrowMuzzle),
      Math.round(archer.y + ARCHER_CONFIG.arrowHeight),
    );
    glint.setVisible(true);
  },

  destroyGlint(archer, glintRef = null) {
    const glint = glintRef || (archer.data ? archer.getData("glint") : null);
    if (!glint) return;
    if (archer.data) archer.setData("glint", null);
    if (glint.scene) glint.destroy();
  },

  stopDrawSound(archer) {
    const creak = archer._drawSound || (archer.data ? archer.getData("drawSound") : null);
    if (creak && creak.isPlaying) creak.stop();
    archer._drawSound = null;
  },

  spawnArrowImpact(scene, x, y, awayDir) {
    for (let i = 0; i < 4; i++) {
      const spark = scene.add.rectangle(x, y, 2, 2, i === 0 ? 0xd3ccb8 : 0x8b8672).setDepth(12);
      const dx = awayDir * (4 + i * 3);
      const dy = (i - 1.5) * 4;
      scene.tweens.add({
        targets: spark,
        x: x + dx,
        y: y + dy,
        alpha: 0,
        duration: 180,
        ease: "Quad.easeOut",
        onComplete: () => spark.destroy(),
      });
    }
  },

  // dir: -1 faces left, 1 faces right. The body offset is mirrored with the art.
  face(archer, dir) {
    const b = ARCHER_CONFIG.body;
    const facing = dir < 0 ? -1 : 1;
    archer.setFlipX(facing < 0);
    archer.body.setOffset(facing < 0 ? 100 - b.x - b.w : b.x, b.y);
    archer.setData("dir", facing);
  },

  canSee(scene, archer) {
    const C = ARCHER_CONFIG;
    const p = scene.player.body.center;
    const eyeX = archer.x;
    const eyeY = archer.y + C.arrowHeight;
    if (Math.abs(p.x - eyeX) > C.visionRange || Math.abs(p.y - eyeY) > C.visionHeight) return false;
    return !scene.hasWallBetween(eyeX, eyeY, p.x, p.y);
  },

  canMove(scene, archer, dir) {
    if (!archer.body || !archer.body.blocked.down) return false;
    if ((dir < 0 && archer.body.blocked.left) || (dir > 0 && archer.body.blocked.right)) return false;
    const b = archer.body;
    const probeX = b.center.x + dir * (b.halfWidth + 10);
    const wb = scene.physics.world.bounds;
    if (probeX < wb.left + 8 || probeX > wb.right - 8) return false;
    if (scene.hasWallBetween(b.center.x, b.center.y, probeX, b.center.y)) return false;
    const floor = scene.physics
      .overlapRect(b.center.x + dir * (b.halfWidth + 8) - 2, b.bottom + 1, 4, 6, false, true)
      .some((h) => h.gameObject && scene.ground.contains(h.gameObject) && !h.gameObject.isRope);
    return floor;
  },

  startRetreat(scene, archer, away, time) {
    HollowArcher.stopDrawSound(archer);
    archer.setData("state", "retreat");
    archer.setData("retreatUntil", time + ARCHER_CONFIG.retreatMaxMs);
    HollowArcher.face(archer, away);
    archer.setVelocityX(away * ARCHER_CONFIG.retreatSpeed);
    archer.anims.play("archer_run", true);
    HollowArcher.syncGlint(archer);
  },

  onDamaged(scene, archer, hp) {
    HollowArcher.stopDrawSound(archer);
    HollowArcher.updateHealthBarOnDamage(scene, archer, hp);
    if (hp <= 0) {
      archer.setData("state", "dead");
      archer.setVelocityX(0);
      HollowArcher.syncGlint(archer);
      return;
    }
    const away = scene.player.x < archer.x ? 1 : -1;
    archer.setData("state", "hurt");
    archer.setData("hurtUntil", scene.time.now + 500);
    archer.setData("retreatCooldownUntil", 0);
    archer.anims.play("archer_hurt");
    if (HollowArcher.canMove(scene, archer, away)) {
      archer.setVelocityX(away * 65);
    } else {
      archer.setVelocityX(0);
    }
    HollowArcher.syncGlint(archer);
  },

  fire(scene, archer) {
    const C = ARCHER_CONFIG;
    if ((scene.parryDeath && scene.parryDeath.isActive()) || !archer.active || archer.getData("hp") <= 0) return;
    const dir = archer.getData("dir") || 1;
    const old = archer.getData("arrow");
    if (old && old.active) old.destroy(); // one arrow in flight per archer
    const spawnX = archer.x + dir * C.arrowMuzzle;
    const spawnY = archer.y + C.arrowHeight;
    archer.setData("state", "reload");
    archer.setData("reloadUntil", scene.time.now + C.reloadMs);
    archer.anims.play("archer_release");
    HollowArcher.syncGlint(archer);
    Sfx.play(scene, "bow_release", 0.8);

    if (scene.hasWallBetween(archer.x, spawnY, spawnX, spawnY)) {
      HollowArcher.spawnArrowImpact(scene, spawnX - dir * 8, spawnY, -dir);
      Sfx.play(scene, "arrow_hit", 0.5);
      return;
    }
    const arrow = scene.arrows.create(spawnX, spawnY, "archer_arrow");
    arrow.setDepth(11);
    arrow.setFlipX(dir < 0);
    arrow.body.setSize(14, 3);
    arrow.body.allowGravity = false;
    arrow.setVelocityX(dir * C.arrowSpeed);
    arrow.setData({ startX: arrow.x, dir });
    archer.setData("arrow", arrow);
  },

  update(scene, time) {
    const C = ARCHER_CONFIG;
    const wb = scene.physics.world.bounds;
    scene.arrows.getChildren().slice().forEach((arrow) => {
      if (
        Math.abs(arrow.x - arrow.getData("startX")) > C.arrowRange ||
        arrow.x < wb.left - 32 ||
        arrow.x > wb.right + 32
      ) {
        arrow.destroy();
      }
    });
    scene.archers.getChildren().forEach((archer) => {
      if (!archer.active) return;
      if (archer.getData("state") === "idle" && scene.player && (Math.abs(archer.y - scene.player.y) > 720 || Math.abs(archer.x - scene.player.x) > 1100)) {
        return;
      }
      HollowArcher.syncHealthBar(scene, archer);
      HollowArcher.syncGlint(archer);
      if (archer.getData("hp") <= 0) return;

      const state = archer.getData("state");
      if (state === "hold" || state === "dead") {
        if (archer.body.blocked.down) archer.setVelocityX(0);
        return;
      }

      if (state === "hurt") {
        const moveDir = Math.sign(archer.body.velocity.x);
        if (moveDir !== 0 && !HollowArcher.canMove(scene, archer, moveDir)) {
          archer.setVelocityX(0);
        } else {
          archer.setVelocityX(archer.body.velocity.x * 0.85);
        }
        if (time >= archer.getData("hurtUntil")) {
          archer.setVelocityX(0);
          archer.setData("state", "idle");
          archer.anims.play("archer_idle");
        }
        return;
      }

      const sees = HollowArcher.canSee(scene, archer);
      if (sees) archer.setData("lastSeenAt", time);
      const towardPlayer = scene.player.x < archer.x ? -1 : 1;
      const away = -towardPlayer;
      const distX = Math.abs(scene.player.body.center.x - archer.body.center.x);
      const distY = Math.abs(scene.player.body.center.y - archer.body.center.y);
      const retreatReady = time >= (archer.getData("retreatCooldownUntil") || 0);

      if (state === "retreat") {
        if (
          distX >= C.retreatSafeRange ||
          time >= archer.getData("retreatUntil") ||
          distY > 80 ||
          !HollowArcher.canMove(scene, archer, away)
        ) {
          archer.setVelocityX(0);
          archer.setData("retreatCooldownUntil", time + C.retreatCooldownMs);
          HollowArcher.face(archer, towardPlayer);
          const stillReloading = time < (archer.getData("reloadUntil") || 0);
          archer.setData("state", stillReloading ? "reload" : "idle");
          archer.anims.play("archer_idle");
          return;
        }
        HollowArcher.face(archer, away);
        archer.setVelocityX(away * C.retreatSpeed);
        if (archer.anims.currentAnim?.key !== "archer_run") {
          archer.anims.play("archer_run", true);
        }
        return;
      }

      if (archer.body.blocked.down) archer.setVelocityX(0);

      if (state === "idle") {
        if (sees && distX < C.retreatTriggerRange && retreatReady && HollowArcher.canMove(scene, archer, away)) {
          HollowArcher.startRetreat(scene, archer, away, time);
        } else if (sees) {
          HollowArcher.face(archer, towardPlayer); // direction is locked for the whole draw
          archer.setData("state", "draw");
          archer.anims.play("archer_draw");
          const snd = Sfx.play(scene, "bow_draw", 0.7);
          archer._drawSound = snd;
          archer.setData("drawSound", snd);
        } else if (archer.anims.currentAnim?.key !== "archer_idle") {
          archer.anims.play("archer_idle", true);
        }
      } else if (state === "draw") {
        const frameIdx = archer.anims.currentFrame ? archer.anims.currentFrame.textureFrame : 0;
        if (
          frameIdx <= 2 &&
          distX < C.retreatInterruptRange &&
          retreatReady &&
          HollowArcher.canMove(scene, archer, away)
        ) {
          HollowArcher.startRetreat(scene, archer, away, time);
        } else if (time - archer.getData("lastSeenAt") > C.loseSightMs) {
          archer.setData("state", "idle"); // lowers the bow when the knight hides
          archer.anims.play("archer_idle");
          HollowArcher.stopDrawSound(archer);
          HollowArcher.syncGlint(archer);
        }
      } else if (state === "reload") {
        const releasing = archer.anims.isPlaying && archer.anims.currentAnim?.key === "archer_release";
        if (!releasing && sees && distX < C.retreatTriggerRange && retreatReady && HollowArcher.canMove(scene, archer, away)) {
          HollowArcher.startRetreat(scene, archer, away, time);
        } else if (time >= archer.getData("reloadUntil")) {
          archer.setData("state", "idle");
          archer.anims.play("archer_idle");
        }
      }
    });
  },
};
