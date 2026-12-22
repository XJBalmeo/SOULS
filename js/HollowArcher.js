const ARCHER_CONFIG = {
  hp: 3,
  visionRange: 420,
  visionHeight: 56,
  loseSightMs: 600,
  drawFrameMs: [120, 110, 110, 110, 110, 100, 100, 90, 150, 150, 150],
  releaseFrameMs: [55, 55, 60, 60, 35, 35],
  runFrameMs: [91, 91, 46, 45, 46, 45, 91, 91, 46, 45, 46, 45],
  reloadMs: 1500,
  hurtFrameMs: [50, 45, 35, 20, 35, 30, 65, 55, 45, 40],
  deathFrameMs: [35, 35, 40, 35, 40, 40, 40, 40, 40, 35, 25, 25, 20, 45, 45, 400],
  arrowSpeed: 320,
  arrowRange: 600,
  arrowDamage: 15,
  arrowHeight: 7,
  arrowMuzzle: 11,
  retreatTriggerRange: 130,
  retreatInterruptRange: 85,
  retreatSafeRange: 210,
  retreatSpeed: 105,
  retreatMaxMs: 1400,
  retreatCooldownMs: 1200,
  body: { w: 20, h: 52, x: 40, y: 48 },
};

const HollowArcher = {
  preload(scene) {
    const v = "?v=" + Date.now();
    const frame = { frameWidth: 100, frameHeight: 100 };
    const dir = "SPRITES/ENEMIES/FAMINE/";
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
    scene.createAnimOnce({ key: "archer_run", frames: timed("archer_run", C.runFrameMs, 0), repeat: -1 });
    scene.createAnimOnce({ key: "archer_draw", frames: timed("archer_attack", C.drawFrameMs, 0), repeat: 0 });
    scene.createAnimOnce({ key: "archer_release", frames: timed("archer_attack", C.releaseFrameMs, 11), repeat: 0 });
    scene.createAnimOnce({ key: "archer_hurt", frames: timed("archer_hurt", C.hurtFrameMs, 0), repeat: 0 });
    scene.createAnimOnce({ key: "archer_death", frames: timed("archer_death", C.deathFrameMs, 0), repeat: 0 });
  },

  setup(scene) {
    HollowArcher.createAnims(scene);
    scene.archers = scene.add.group();
    scene.arrows = scene.physics.add.group({ allowGravity: false });
    scene.physics.add.overlap(scene.arrows, scene.ground, (arrow) => {
      if (!arrow.active) return;
      const dir = -Math.sign(arrow.body.velocity.x || 1);
      HollowArcher.spawnArrowImpact(scene, arrow.x, arrow.y, dir);
      Sfx.play(scene, "arrow_hit", 0.5);
      arrow.destroy();
    }, (arrow, block) => !block.isPlatform && !block.isRope);
    scene.physics.add.overlap(scene.player, scene.arrows, (player, arrow) => {
      if (!arrow.active || arrow.getData("deflected") || scene.isPlayerInvulnerable()) return;
      const direction = Math.sign(arrow.body.velocity.x) || 1;
      if (Guard.deflectArrow(scene, arrow, direction)) return;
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
    HollowArcher.face(archer, -1);
    archer.anims.play("archer_idle");
    archer.once("destroy", () => {
      HollowArcher.stopDrawSound(archer);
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
  },

  onDamaged(scene, archer, hp) {
    HollowArcher.stopDrawSound(archer);
    if (hp <= 0) {
      archer.setData("state", "dead");
      archer.setVelocityX(0);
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
  },

  fire(scene, archer) {
    const C = ARCHER_CONFIG;
    if ((scene.parryDeath && scene.parryDeath.isActive()) || !archer.active || archer.getData("hp") <= 0) return;
    const dir = archer.getData("dir") || 1;
    const old = archer.getData("arrow");
    if (old && old.active) old.destroy();
    const spawnX = archer.x + dir * C.arrowMuzzle;
    const spawnY = archer.y + C.arrowHeight;
    archer.setData("state", "reload");
    archer.setData("reloadUntil", scene.time.now + C.reloadMs);
    archer.anims.play("archer_release");
    Sfx.play(scene, "bow_release", 0.8);

    if (scene.hasWallBetween(archer.x, spawnY, spawnX, spawnY)) {
      HollowArcher.spawnArrowImpact(scene, spawnX - dir * 8, spawnY, -dir);
      Sfx.play(scene, "arrow_hit", 0.5);
      return;
    }
    const arrow = scene.arrows.create(spawnX, spawnY, "archer_arrow");
    arrow.setDepth(11);
    arrow.setFlipX(dir < 0);
    arrow.body.setSize(28, 4);
    arrow.body.setOffset(2, 1);
    arrow.body.allowGravity = false;
    arrow.setVelocityX(dir * C.arrowSpeed);
    arrow.setData({ startX: arrow.x, dir });
    archer.setData("arrow", arrow);
  },

  drawTrail(scene, arrow) {
    const dir = Math.sign(arrow.body.velocity.x);
    let trail = arrow.getData("trail");
    if (!trail) {
      trail = scene.add.graphics().setDepth(10);
      arrow.setData("trail", trail);
      arrow.once("destroy", () => trail.destroy());
    }
    if (dir !== arrow.getData("trailDir")) arrow.setData({ trailDir: dir, trailFrom: arrow.x });
    const length = Math.min(56, Math.abs(arrow.x - arrow.getData("trailFrom")));
    const tail = Math.round(arrow.x - dir * 14);
    const y = Math.round(arrow.y);
    trail.clear();
    for (let d = 0; d < length; d += 8) {
      const w = Math.min(8, length - d);
      trail.fillStyle(0xffffff, 0.9 * (1 - d / 56));
      trail.fillRect(dir > 0 ? tail - d - w : tail + d, y - 1, w, 3);
    }
  },

  update(scene, time) {
    const C = ARCHER_CONFIG;
    const wb = scene.physics.world.bounds;
    scene.arrows.getChildren().slice().forEach((arrow) => {
      HollowArcher.drawTrail(scene, arrow);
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
      if (archer.getData("state") === "idle" && scene.player && (Math.abs(archer.y - scene.player.y) > 960 || Math.abs(archer.x - scene.player.x) > 1100)) {
        return;
      }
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
          HollowArcher.face(archer, towardPlayer);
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
          archer.setData("state", "idle");
          archer.anims.play("archer_idle");
          HollowArcher.stopDrawSound(archer);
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
