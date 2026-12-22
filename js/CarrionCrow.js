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
    const dir = "SPRITES/ENEMIES/FAMINE/";
    scene.load.spritesheet("crow_idle", dir + "CROW_IDLE.png" + v, frame);
    scene.load.spritesheet("crow_telegraph", dir + "CROW_TELEGRAPH.png" + v, frame);
    scene.load.spritesheet("crow_dive", dir + "CROW_DIVE.png" + v, frame);
    scene.load.spritesheet("crow_hurt", dir + "CROW_HURT.png" + v, frame);
    scene.load.spritesheet("crow_death", dir + "CROW_DEATH.png" + v, frame);
  },

  createAnims(scene) {
    const timed = (key, durations) => durations.map((duration, frame) => ({ key, frame, duration }));
    scene.createAnimOnce({
      key: "crow_idle",
      frames: scene.anims.generateFrameNumbers("crow_idle"),
      frameRate: 24,
      repeat: -1,
    });
    scene.createAnimOnce({
      key: "crow_telegraph",
      frames: timed("crow_telegraph", [55, 40, 45, 75, 70, 80, 105, 80]),
      repeat: 0,
    });
    scene.createAnimOnce({
      key: "crow_dive",
      frames: scene.anims.generateFrameNumbers("crow_dive"),
      frameRate: 28,
      repeat: -1,
    });
    scene.createAnimOnce({
      key: "crow_hurt",
      frames: timed("crow_hurt", [30, 25, 40, 25, 35, 30, 25, 25]),
      repeat: 0,
    });
    scene.createAnimOnce({
      key: "crow_death",
      frames: timed("crow_death", [60, 45, 45, 70, 50, 50, 70, 60, 260]),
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
      } else if (anim.key === "crow_hurt" && crow.getData("state") === "hurt") {
        crow.setData("state", "recover");
        crow.anims.play("crow_idle", true);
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
    const facing = crow.getData("dir") || 1;
    const tilt = Phaser.Math.Clamp(Math.sin(ang) * 20 * facing, -22, 22);
    crow.setAngle(tilt);
    crow.anims.play("crow_dive");
    Sfx.playVaried(scene, "crow_swoosh", 0.72, 120, 120);
  },

  onDamaged(scene, crow, hp, hitDir) {
    if (hp <= 0) {
      crow.setAngle(0);
      return;
    }
    if (crow.getData("state") === "stunned") return;
    crow.setData({ state: "hurt", hurtUntil: scene.time.now + 235 });
    crow.setAngle(-10 * hitDir);
    crow.setVelocity(hitDir * 52, 0);
    crow.anims.play("crow_hurt", true);
  },

  // White dive trail like the arrow's, but drawn along the path the crow has
  // flown, so it follows any angle. It starts at a spot inside the bird that
  // is solid in every dive frame (frame pixel 55,43, within 10.5 px), so its
  // blunt end is never seen. No other pose covers that spot, so the trail goes
  // as soon as the dive ends.
  drawTrail(scene, crow) {
    let pts = crow.getData("trailPts") || [];
    if (crow.getData("state") === "dive" && crow.getData("hp") > 0) {
      // body.center is the frame centre (50,50), current even before the sprite syncs.
      const c = crow.body.center;
      const ox = crow.flipX ? -5 : 5;
      const cos = Math.cos(crow.rotation);
      const sin = Math.sin(crow.rotation);
      pts.unshift({ x: c.x + ox * cos + 7 * sin, y: c.y + ox * sin - 7 * cos });
      pts.length = Math.min(pts.length, 80);
    } else {
      pts = [];
    }
    crow.setData("trailPts", pts);

    let trail = crow.getData("trail");
    if (!trail) {
      if (!pts.length) return;
      trail = scene.add.graphics().setDepth(crow.depth - 1);
      crow.setData("trail", trail);
      crow.once("destroy", () => trail.destroy());
    }
    trail.clear();
    // Fading 8 px bands, 21 px wide across the flight line at any angle.
    let d = 0;
    for (let i = 1; i < pts.length && d < 72; i++) {
      const a = pts[i - 1];
      const step = Math.hypot(pts[i].x - a.x, pts[i].y - a.y);
      if (!step) continue;
      const ux = (pts[i].x - a.x) / step;
      const uy = (pts[i].y - a.y) / step;
      // Split the piece where it crosses into the next alpha band.
      for (let s = 0; s < step && d < 72; ) {
        const len = Math.min(step - s, 8 - (d % 8), 72 - d);
        const at = (t, side) => ({ x: a.x + ux * t - uy * side, y: a.y + uy * t + ux * side });
        trail.fillStyle(0xffffff, 0.9 * (1 - (Math.floor(d / 8 + 1e-6) * 8) / 72));
        trail.fillPoints([at(s, -10.5), at(s + len, -10.5), at(s + len, 10.5), at(s, 10.5)], true);
        s += len;
        d += len;
      }
    }
  },

  update(scene, time) {
    const C = CROW_CONFIG;
    const p = scene.player.body.center;
    scene.crows.getChildren().forEach((crow) => {
      if (crow.body) CarrionCrow.drawTrail(scene, crow);
      if (!crow.active) return;
      if (crow.getData("hp") <= 0) return;
      const state = crow.getData("state");
      if (state === "patrol" && (Math.abs(crow.y - p.y) > 960 || Math.abs(crow.x - p.x) > 1100)) {
        if (crow.body && (crow.body.velocity.x !== 0 || crow.body.velocity.y !== 0)) crow.setVelocity(0, 0);
        return;
      }

      if (state === "stunned") {
        crow.setVelocity(crow.body.velocity.x * 0.92, crow.body.velocity.y * 0.92);
        crow.setAngle(crow.angle * 0.85);
        if (!Guard.isStunned(crow, time)) {
          Guard.endStun(crow);
          crow.setData({ state: "recover", nextDiveAt: time + 800 });
          crow.anims.play("crow_idle", true);
        }
        return;
      }

      if (state === "hurt") {
        crow.setVelocity(crow.body.velocity.x * 0.9, crow.body.velocity.y * 0.9);
        crow.setAngle(crow.angle * 0.88);
        if (time >= (crow.getData("hurtUntil") || 0)) {
          crow.setData("state", "recover");
          crow.anims.play("crow_idle", true);
        }
        return;
      }

      if (state === "telegraph") {
        crow.setVelocity(0, 0);
        const facing = crow.getData("dir") || 1;
        crow.setAngle(-12 * facing);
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
          crow.setAngle(0);
          crow.setData("state", "recover");
          crow.anims.play("crow_idle", true);
        }
        return;
      }

      if (state === "recover") {
        crow.setAngle(crow.angle * 0.84);
        const hx = crow.getData("homeX");
        const hy = crow.getData("homeY");
        const dx = hx - crow.x;
        const dy = hy - crow.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 10) {
          crow.setVelocity(0, 0);
          crow.setAngle(0);
          crow.setData("state", "patrol");
        } else {
          CarrionCrow.face(crow, dx < 0 ? -1 : 1);
          crow.setVelocity((dx / dist) * C.recoverSpeed, (dy / dist) * C.recoverSpeed);
          if (crow.anims.currentAnim?.key !== "crow_idle") crow.anims.play("crow_idle", true);
        }
        return;
      }

      // Patrol hover
      crow.setAngle(crow.angle * 0.84);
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
