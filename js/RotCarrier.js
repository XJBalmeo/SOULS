// Rot Carrier (Famine regular enemy #5):
// Hunched plague-husk with a toxic spore sac. Patrols slowly, swells with an amber
// telegraph when the knight closes in, and ruptures a clearly bounded pixel spore cloud
// (area denial). Also drops a brief telegraphed death-spore puff when slain.
const ROT_CONFIG = {
  hp: 3,
  walkSpeed: 34,
  visionRange: 240,
  ruptureRange: 92,
  telegraphMs: 680,
  cooldownMs: 3200,
  cloudRadius: 34,
  cloudFuseMs: 360,
  cloudDurationMs: 2800,
  cloudDamage: 12,
  cloudTickMs: 750,
  body: { w: 26, h: 40, x: 37, y: 60 },
};

const RotCarrier = {
  preload(scene) {
    const v = "?v=" + Date.now();
    const frame = { frameWidth: 100, frameHeight: 100 };
    const dir = "sprites/ENEMIES/FAMINE/";
    scene.load.spritesheet("rot_idle", dir + "ROT_IDLE.png" + v, frame);
    scene.load.spritesheet("rot_walk", dir + "ROT_WALK.png" + v, frame);
    scene.load.spritesheet("rot_telegraph", dir + "ROT_TELEGRAPH.png" + v, frame);
    scene.load.spritesheet("rot_rupture", dir + "ROT_RUPTURE.png" + v, frame);
    scene.load.spritesheet("rot_death", dir + "ROT_DEATH.png" + v, frame);
  },

  createAnims(scene) {
    const timed = (key, durations) => durations.map((duration, frame) => ({ key, frame, duration }));
    scene.createAnimOnce({ key: "rot_idle", frames: scene.anims.generateFrameNumbers("rot_idle"), frameRate: 6, repeat: -1 });
    scene.createAnimOnce({ key: "rot_walk", frames: scene.anims.generateFrameNumbers("rot_walk"), frameRate: 8, repeat: -1 });
    scene.createAnimOnce({ key: "rot_telegraph", frames: timed("rot_telegraph", [160, 160, 180, 180]), repeat: 0 });
    scene.createAnimOnce({ key: "rot_rupture", frames: timed("rot_rupture", [90, 110, 120, 140]), repeat: 0 });
    scene.createAnimOnce({ key: "rot_death", frames: timed("rot_death", [80, 90, 95, 105, 120, 320]), repeat: 0 });
  },

  ensureCloudTexture(scene) {
    if (scene.textures.exists("spore_cloud_px")) return;
    const size = 72;
    const tex = scene.textures.createCanvas("spore_cloud_px", size, size);
    const ctx = tex.getContext();
    const c = size / 2;
    const drawPixelDisc = (cx, cy, r, fill, edge) => {
      for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) {
        for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
          if (x < 0 || y < 0 || x >= size || y >= size) continue;
          const d = Math.hypot(x - cx, y - cy);
          if (d <= r - 1) {
            ctx.fillStyle = fill;
            ctx.fillRect(x, y, 1, 1);
          } else if (d <= r) {
            ctx.fillStyle = edge;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    };
    // Crisp dark outline + toxic olive haze clusters (easy to read against dark masonry)
    drawPixelDisc(c, c + 4, 24, "rgba(88, 136, 42, 0.58)", "rgba(10, 16, 12, 0.92)");
    drawPixelDisc(c - 12, c + 6, 15, "rgba(128, 178, 62, 0.62)", "rgba(10, 16, 12, 0.90)");
    drawPixelDisc(c + 13, c + 5, 14, "rgba(128, 178, 62, 0.62)", "rgba(10, 16, 12, 0.90)");
    drawPixelDisc(c, c - 8, 17, "rgba(176, 212, 86, 0.55)", "rgba(10, 16, 12, 0.90)");
    // Floating pixel spore motes inside cloud perimeter
    const spores = [[c - 8, c - 4], [c + 9, c - 2], [c - 4, c + 12], [c + 7, c + 14], [c, c + 2]];
    for (const [sx, sy] of spores) {
      ctx.fillStyle = "#b0d456";
      ctx.fillRect(sx, sy, 2, 2);
    }
    tex.refresh();
  },

  setup(scene) {
    RotCarrier.createAnims(scene);
    RotCarrier.ensureCloudTexture(scene);
    scene.rotCarriers = scene.add.group();
    scene.sporeClouds = scene.add.group();
  },

  face(e, dir) {
    const b = ROT_CONFIG.body;
    e.setFlipX(dir < 0);
    e.body.setOffset(dir < 0 ? 100 - b.x - b.w : b.x, b.y);
    e.setData("dir", dir < 0 ? -1 : 1);
  },

  spawn(scene, x, y) {
    const C = ROT_CONFIG;
    const rot = scene.physics.add.sprite(x, y, "rot_idle");
    rot.setDepth(10);
    rot.body.setSize(C.body.w, C.body.h);
    rot.body.setOffset(C.body.x, C.body.y);
    rot.setCollideWorldBounds(true);
    scene.physics.add.collider(rot, scene.ground, null, (s, b) => !b.isRope, scene);

    rot.setData({
      kind: "rot_carrier",
      deathAnim: "rot_death",
      hp: C.hp,
      state: "patrol",
      homeX: x,
      dir: -1,
      nextRuptureAt: 0,
      lastCloudTick: 0,
    });
    RotCarrier.face(rot, -1);
    rot.anims.play("rot_walk", true);

    rot.on("animationcomplete", (anim) => {
      if (!rot.active || rot.getData("hp") <= 0) return;
      if (anim.key === "rot_telegraph" && rot.getData("state") === "telegraph") {
        RotCarrier.releaseRupture(scene, rot);
      } else if (anim.key === "rot_rupture" && rot.getData("state") === "rupture") {
        rot.setData("state", "cooldown");
        rot.anims.play("rot_idle", true);
      }
    });

    scene.physics.add.overlap(scene.attackHitbox, rot, (hitbox, target) => {
      const p = scene.player.body.center;
      if (!scene.hasWallBetween(p.x, p.y, target.body.center.x, target.body.center.y)) {
        scene.damageEnemy(target, scene.SWORD_DAMAGE);
      }
    });

    scene.rotCarriers.add(rot);
    return rot;
  },

  spawnSporeCloud(scene, x, y, fuseMs = ROT_CONFIG.cloudFuseMs, durationMs = ROT_CONFIG.cloudDurationMs) {
    const C = ROT_CONFIG;
    const now = scene.time.now;
    const cloud = scene.add.image(x, y - 18, "spore_cloud_px").setDepth(12).setAlpha(0.35).setScale(0.5);
    cloud.setData({
      bornAt: now,
      activeAt: now + fuseMs,
      expireAt: now + fuseMs + durationMs,
      radius: C.cloudRadius,
      lastHitAt: -Infinity,
    });
    scene.sporeClouds.add(cloud);
    scene.tweens.add({
      targets: cloud,
      scale: 1.0,
      alpha: 0.92,
      duration: fuseMs,
      ease: "Quad.easeOut",
    });
    return cloud;
  },

  releaseRupture(scene, rot) {
    const C = ROT_CONFIG;
    rot.setVelocityX(0);
    rot.setData({ state: "rupture", nextRuptureAt: scene.time.now + C.cooldownMs });
    rot.anims.play("rot_rupture");
    Sfx.play(scene, "starved_rasp", 0.65);
    RotCarrier.spawnSporeCloud(scene, rot.x, rot.body.bottom);
  },

  onDamaged(scene, rot, hp) {
    if (hp <= 0) {
      rot.setData("state", "dead");
      // Brief telegraphed death-spore puff (can be stepped away from cleanly)
      RotCarrier.spawnSporeCloud(scene, rot.x, rot.body.bottom, 480, 1800);
    }
  },

  update(scene, time) {
    const C = ROT_CONFIG;
    const p = scene.player.body.center;

    if (scene.rotCarriers) {
      scene.rotCarriers.getChildren().forEach((rot) => {
        if (!rot.active || rot.getData("hp") <= 0) return;
        const state = rot.getData("state");

        if (state === "stunned") {
          if (rot.body.blocked.down) rot.setVelocityX(0);
          if (!Guard.isStunned(rot, time)) {
            Guard.endStun(rot);
            rot.setData({ state: "patrol", nextRuptureAt: time + 900 });
            rot.anims.play("rot_walk", true);
          }
          return;
        }
        if (state === "telegraph" || state === "rupture") {
          rot.setVelocityX(0);
          return;
        }
        if (state === "cooldown") {
          rot.setVelocityX(0);
          if (time >= rot.getData("nextRuptureAt") - 1600) {
            rot.setData("state", "patrol");
          }
          return;
        }
        if (state === "hold") {
          rot.setVelocityX(0);
          if (rot.anims.currentAnim?.key !== "rot_idle") rot.anims.play("rot_idle", true);
          return;
        }

        const c = rot.body.center;
        const dist = Phaser.Math.Distance.Between(c.x, c.y, p.x, p.y);
        const vDist = Math.abs(p.y - c.y);
        const canSee = dist <= C.visionRange && vDist < 76 && !scene.hasWallBetween(c.x, c.y, p.x, p.y);

        if (canSee && dist <= C.ruptureRange && time >= rot.getData("nextRuptureAt") && rot.body.blocked.down) {
          RotCarrier.face(rot, p.x < c.x ? -1 : 1);
          rot.setVelocityX(0);
          rot.setData("state", "telegraph");
          rot.anims.play("rot_telegraph");
          Sfx.play(scene, "starved_rasp", 0.45);
          return;
        }

        let dir = rot.getData("dir") || -1;
        if (canSee) {
          dir = p.x < c.x ? -1 : 1;
        } else {
          const hx = rot.getData("homeX");
          if (rot.x < hx - 70 || rot.body.blocked.left) dir = 1;
          else if (rot.x > hx + 70 || rot.body.blocked.right) dir = -1;
        }
        RotCarrier.face(rot, dir);
        if (rot.body.blocked.down) rot.setVelocityX(dir * C.walkSpeed);
        if (rot.anims.currentAnim?.key !== "rot_walk") rot.anims.play("rot_walk", true);
      });
    }

    // Bounded Spore Cloud hazard tick + lifetime cleanup
    if (scene.sporeClouds) {
      scene.sporeClouds.getChildren().slice().forEach((cloud) => {
        if (!cloud.active) return;
        const bornAt = cloud.getData("bornAt");
        const activeAt = cloud.getData("activeAt");
        const expireAt = cloud.getData("expireAt");
        if (time >= expireAt) {
          cloud.destroy();
          return;
        }
        if (time >= expireAt - 350) {
          cloud.setAlpha(Math.max(0.05, ((expireAt - time) / 350) * 0.85));
        } else if (time >= activeAt) {
          cloud.setScale(0.95 + Math.sin((time - bornAt) * 0.012) * 0.07);
          const dist = Phaser.Math.Distance.Between(cloud.x, cloud.y, p.x, p.y);
          if (
            dist <= cloud.getData("radius") &&
            time - cloud.getData("lastHitAt") >= C.cloudTickMs &&
            !scene.isPlayerInvulnerable() &&
            !scene.isDead
          ) {
            cloud.setData("lastHitAt", time);
            const knockDir = p.x < cloud.x ? -1 : 1;
            scene.hurtPlayer(C.cloudDamage, knockDir, null);
          }
        }
      });
    }
  },
};
