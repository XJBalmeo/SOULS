// Carrion Crow (Famine, 3D-to-2D Three.js sprite proof-of-concept):
// Flying ambusher that hovers on patrol, shrieks with an amber eye flare when
// spotting the knight, dives along a straight swoop vector, and recovers back
// to its perch altitude. Can be parried mid-dive (stuns for 1.5 s) or slain
// in 2 sword strikes.
const CROW_CONFIG = {
  hp: 2,
  hoverSpeed: 42,
  patrolHalfSpan: 64,
  visionRange: 290,
  telegraphMs: 550,
  diveSpeed: 285,
  diveMaxMs: 650,
  diveDamage: 15,
  recoverSpeed: 95,
  cooldownMs: 2000,
  body: { w: 28, h: 24, x: 36, y: 38 },
};

const CarrionCrow = {
  preload(scene) {
    const v = "?v=" + Date.now();
    const frame = { frameWidth: 100, frameHeight: 100 };
    const dir = "sprites/ENEMIES/FAMINE/";
    scene.load.spritesheet("crow_idle", dir + "CROW_IDLE.png" + v, frame);
    scene.load.spritesheet("crow_telegraph", dir + "CROW_TELEGRAPH.png" + v, frame);
    scene.load.spritesheet("crow_dive", dir + "CROW_DIVE.png" + v, frame);
    scene.load.spritesheet("crow_death", dir + "CROW_DEATH.png" + v, frame);
  },

  createAnims(scene) {
    const timed = (key, durations) => durations.map((duration, frame) => ({ key, frame, duration }));
    scene.createAnimOnce({
      key: "crow_idle",
      frames: scene.anims.generateFrameNumbers("crow_idle"),
      frameRate: 10,
      repeat: -1,
    });
    scene.createAnimOnce({
      key: "crow_telegraph",
      frames: timed("crow_telegraph", [110, 120, 140, 180]),
      repeat: 0,
    });
    scene.createAnimOnce({
      key: "crow_dive",
      frames: scene.anims.generateFrameNumbers("crow_dive"),
      frameRate: 12,
      repeat: -1,
    });
    scene.createAnimOnce({
      key: "crow_death",
      frames: timed("crow_death", [80, 90, 95, 105, 120, 320]),
      repeat: 0,
    });
  },

  setup(scene) {
    CarrionCrow.createAnims(scene);
    scene.crows = scene.add.group();
  },

  spawn(scene, x, y) {
    const C = CROW_CONFIG;
    const crow = scene.physics.add.sprite(x, y, "crow_idle");
    crow.setDepth(11);
    crow.body.allowGravity = false;
    crow.body.setSize(C.body.w, C.body.h);
    crow.body.setOffset(C.body.x, C.body.y);
    crow.setCollideWorldBounds(true);

    // Solid walls/floors stop a dive cleanly without letting it clip out of bounds
    scene.physics.add.collider(
      crow,
      scene.ground,
      () => {
        if (crow.getData("state") === "dive") {
          crow.setVelocity(0, 0);
          crow.setData("state", "recover");
        }
      },
      (sprite, block) => !block.isPlatform && !block.isRope,
    );

    crow.setData({
      kind: "crow",
      deathAnim: "crow_death",
      hp: C.hp,
      state: "patrol",
      homeX: x,
      homeY: y,
      dir: -1,
      nextDiveAt: 0,
      diveUntil: 0,
      diveHit: false,
      phase: (x % 100) * 0.05,
    });

    CarrionCrow.face(crow, -1);
    crow.anims.play("crow_idle");

    crow.on("animationcomplete", (anim) => {
      if (crow.getData("hp") <= 0 || !crow.active) return;
      if (anim.key === "crow_telegraph" && crow.getData("state") === "telegraph") {
        CarrionCrow.startDive(scene, crow);
      }
    });

    scene.physics.add.overlap(scene.attackHitbox, crow, (hitbox, target) => {
      const p = scene.player.body.center;
      if (!scene.hasWallBetween(p.x, p.y, target.body.center.x, target.body.center.y)) {
        scene.damageEnemy(target, scene.SWORD_DAMAGE);
      }
    });

    scene.physics.add.overlap(scene.player, crow, (player, target) => {
      if (!target.active || target.getData("hp") <= 0) return;
      if (target.getData("state") !== "dive" || target.getData("diveHit") || scene.isPlayerInvulnerable()) return;
      target.setData("diveHit", true);
      const knockDir = player.x < target.x ? -1 : 1;
      scene.hurtPlayer(C.diveDamage, knockDir, target);
      if (target.getData("state") !== "stunned") {
        target.setData("state", "recover");
      }
    });

    scene.crows.add(crow);
    return crow;
  },

  face(crow, dir) {
    const b = CROW_CONFIG.body;
    crow.setFlipX(dir < 0);
    crow.body.setOffset(dir < 0 ? 100 - b.x - b.w : b.x, b.y);
    crow.setData("dir", dir < 0 ? -1 : 1);
  },

  startDive(scene, crow) {
    const C = CROW_CONFIG;
    const p = scene.player.body.center;
    const c = crow.body.center;
    const ang = Phaser.Math.Angle.Between(c.x, c.y, p.x, p.y);
    CarrionCrow.face(crow, p.x < c.x ? -1 : 1);
    crow.setData({
      state: "dive",
      diveUntil: scene.time.now + C.diveMaxMs,
      diveHit: false,
      nextDiveAt: scene.time.now + C.cooldownMs,
    });
    crow.setVelocity(Math.cos(ang) * C.diveSpeed, Math.sin(ang) * C.diveSpeed);
    crow.anims.play("crow_dive");
    Sfx.playVaried(scene, "crow_swoosh", 0.72, 120, 120);
  },

  update(scene, time) {
    const C = CROW_CONFIG;
    const p = scene.player.body.center;
    scene.crows.getChildren().forEach((crow) => {
      if (!crow.active || crow.getData("hp") <= 0) return;
      const state = crow.getData("state");

      if (state === "stunned") {
        crow.setVelocity(crow.body.velocity.x * 0.92, crow.body.velocity.y * 0.92);
        if (!Guard.isStunned(crow, time)) {
          Guard.endStun(crow);
          crow.setData({ state: "recover", nextDiveAt: time + 800 });
          crow.anims.play("crow_idle", true);
        }
        return;
      }

      if (state === "telegraph") {
        crow.setVelocity(0, 0);
        return;
      }

      if (state === "dive") {
        if (
          time >= crow.getData("diveUntil") ||
          crow.body.blocked.left ||
          crow.body.blocked.right ||
          crow.body.blocked.down ||
          crow.body.blocked.up
        ) {
          crow.setVelocity(0, 0);
          crow.setData("state", "recover");
          crow.anims.play("crow_idle", true);
        }
        return;
      }

      if (state === "recover") {
        const hx = crow.getData("homeX");
        const hy = crow.getData("homeY");
        const dx = hx - crow.x;
        const dy = hy - crow.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 10) {
          crow.setVelocity(0, 0);
          crow.setData("state", "patrol");
        } else {
          CarrionCrow.face(crow, dx < 0 ? -1 : 1);
          crow.setVelocity((dx / dist) * C.recoverSpeed, (dy / dist) * C.recoverSpeed);
          if (crow.anims.currentAnim?.key !== "crow_idle") crow.anims.play("crow_idle", true);
        }
        return;
      }

      // Patrol hover
      const hx = crow.getData("homeX");
      const hy = crow.getData("homeY");
      let dir = crow.getData("dir") || -1;
      if (crow.x <= hx - C.patrolHalfSpan || crow.body.blocked.left) dir = 1;
      else if (crow.x >= hx + C.patrolHalfSpan || crow.body.blocked.right) dir = -1;
      CarrionCrow.face(crow, dir);
      const targetY = hy + Math.sin(time * 0.004 + crow.getData("phase")) * 10;
      crow.setVelocity(dir * C.hoverSpeed, (targetY - crow.y) * 2.5);
      if (crow.anims.currentAnim?.key !== "crow_idle") crow.anims.play("crow_idle", true);

      const c = crow.body.center;
      const dist = Phaser.Math.Distance.Between(c.x, c.y, p.x, p.y);
      if (
        dist <= C.visionRange &&
        time >= crow.getData("nextDiveAt") &&
        !scene.hasWallBetween(c.x, c.y, p.x, p.y)
      ) {
        CarrionCrow.face(crow, p.x < c.x ? -1 : 1);
        crow.setVelocity(0, 0);
        crow.setData("state", "telegraph");
        crow.anims.play("crow_telegraph");
        Sfx.playVaried(scene, "crow_shriek", 0.65, 100, 220);
      }
    });
  },
};
