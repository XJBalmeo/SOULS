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
    scene.load.spritesheet("rot_hurt", dir + "ROT_HURT.png" + v, frame);
    scene.load.spritesheet("rot_death", dir + "ROT_DEATH.png" + v, frame);
  },

  createAnims(scene) {
    const timed = (key, durations) => durations.map((duration, frame) => ({ key, frame, duration }));
    scene.createAnimOnce({ key: "rot_idle", frames: scene.anims.generateFrameNumbers("rot_idle"), frameRate: 7, repeat: -1 });
    scene.createAnimOnce({ key: "rot_walk", frames: scene.anims.generateFrameNumbers("rot_walk"), frameRate: 8, repeat: -1 });
    scene.createAnimOnce({ key: "rot_telegraph", frames: timed("rot_telegraph", [140, 150, 180, 210]), repeat: 0 });
    scene.createAnimOnce({ key: "rot_rupture", frames: timed("rot_rupture", [70, 110, 130, 140]), repeat: 0 });
    scene.createAnimOnce({ key: "rot_hurt", frames: timed("rot_hurt", [55, 70, 75, 50]), repeat: 0 });
    scene.createAnimOnce({ key: "rot_death", frames: timed("rot_death", [70, 80, 90, 95, 110, 280]), repeat: 0 });
  },

  ensureCloudTexture(scene) {
    if (scene.textures.exists("spore_cloud_px")) return;
    const size = 76;
    const tex = scene.textures.createCanvas("spore_cloud_px", size, size);
    const ctx = tex.getContext();
    const c = size / 2;
    const lobes = [
      [c, c + 6, 17], [c - 13, c + 8, 12], [c + 14, c + 7, 11],
      [c - 6, c - 6, 13], [c + 8, c - 4, 12], [c, c - 13, 9],
    ];
    for (let y = 2; y < size - 2; y++) {
      for (let x = 2; x < size - 2; x++) {
        // Pseudo-noise jagged miasma boundary + multi-lobe volume
        const noise = ((Math.sin(x * 0.43 + y * 0.31) + Math.cos(x * 0.27 - y * 0.51)) * 1.4);
        let best = 999;
        for (const [lx, ly, lr] of lobes) {
          const d = Math.hypot(x - lx, y - ly) - lr + noise;
          if (d < best) best = d;
        }
        if (best <= -4.5) {
          ctx.fillStyle = ((x + y) % 3 === 0) ? "rgba(135, 158, 70, 0.62)" : "rgba(86, 114, 48, 0.56)";
          ctx.fillRect(x, y, 1, 1);
        } else if (best <= -1.2) {
          ctx.fillStyle = ((x * 3 + y) % 4 === 0) ? "rgba(176, 198, 86, 0.55)" : "rgba(62, 86, 38, 0.62)";
          ctx.fillRect(x, y, 1, 1);
        } else if (best <= 0.3) {
          ctx.fillStyle = "rgba(24, 34, 24, 0.88)";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    const spores = [[c - 11, c - 3], [c + 10, c - 6], [c - 4, c + 12], [c + 9, c + 10], [c, c - 15], [c - 15, c + 4]];
    for (const [sx, sy] of spores) {
      ctx.fillStyle = "#d8b454";
      ctx.fillRect(sx, sy, 2, 1);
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
      } else if (anim.key === "rot_hurt" && rot.getData("state") === "hurt") {
        rot.setData("state", "patrol");
        rot.anims.play("rot_walk", true);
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
    BiomeAtmosphere.burstSparks(scene, rot.x, rot.y - 10, 0xd8b454, 10);
    Sfx.play(scene, "starved_rasp", 0.65);
    RotCarrier.spawnSporeCloud(scene, rot.x, rot.body.bottom);
  },

  onDamaged(scene, rot, hp, hitDir = -1) {
    if (hp <= 0) {
      rot.setData("state", "dead");
      // Brief telegraphed death-spore puff (can be stepped away from cleanly)
      RotCarrier.spawnSporeCloud(scene, rot.x, rot.body.bottom, 480, 1800);
      return;
    }
    const state = rot.getData("state");
    if (state === "telegraph" || state === "rupture" || state === "stunned" || state === "hold") return;
    rot.setData({ state: "hurt", hurtUntil: scene.time.now + 250 });
    rot.setDragX(650);
    rot.setVelocityX(hitDir * 58);
    rot.anims.play("rot_hurt", true);
  },

  update(scene, time) {
    const C = ROT_CONFIG;
    const p = scene.player.body.center;

    if (scene.rotCarriers) {
      scene.rotCarriers.getChildren().forEach((rot) => {
        if (!rot.active || rot.getData("hp") <= 0) return;
        const state = rot.getData("state");
        if ((state === "patrol" || state === "hold") && (Math.abs(rot.y - p.y) > 720 || Math.abs(rot.x - p.x) > 1100)) {
          if (rot.body && rot.body.velocity.x !== 0) rot.setVelocityX(0);
          return;
        }

        if (state === "stunned") {
          if (rot.body.blocked.down) rot.setVelocityX(0);
          if (!Guard.isStunned(rot, time)) {
            Guard.endStun(rot);
            rot.setData({ state: "patrol", nextRuptureAt: time + 900 });
            rot.anims.play("rot_walk", true);
          }
          return;
        }
        if (state === "hurt") {
          if (time >= (rot.getData("hurtUntil") || 0)) {
            rot.setVelocityX(0);
            rot.setData("state", "patrol");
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
