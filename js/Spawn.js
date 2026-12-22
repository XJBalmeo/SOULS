const SPAWN_CONFIG = {
  beamFrameMs: 60,
  spawnFrameMs: [34, 33, 33, 34, 33, 33, 34, 33, 33, 34, 33, 33, 24, 24, 24, 24, 24, 45, 35],
  spawnShakeFrom: 4,
  spawnShakeTo: 12,
  spawnShakeIntensity: 0.004,
  respawnFrameMs: [...Array(69).fill(33.33), 100, 250, 60, 40, 40, 50, 60],
  respawnHoldFrame: 71,
  respawnUndimDelayMs: 200,
  respawnUndimMs: 300,
  cameraLookRightPx: 55,
  centerPanMs: 800,
  centerPanEase: "Sine.easeInOut",
  cameraEdgeMarginPx: 256,
};

const Spawn = {
  preload(scene) {
    scene.load.spritesheet("hero_beam", "SPRITES/HERO/BEAM.png?v=" + Date.now(), { frameWidth: 100, frameHeight: 300 });
    scene.load.spritesheet("hero_respawn", "SPRITES/HERO/FACELESS_RESPAWN.png?v=" + Date.now(), { frameWidth: 512, frameHeight: 288 });
    scene.load.spritesheet("hero_spawn", "SPRITES/HERO/FACELESS_SPAWN.png?v=" + Date.now(), { frameWidth: 100, frameHeight: 100 });
  },

  createAnims(scene) {
    const C = SPAWN_CONFIG;
    scene.createAnimOnce({ key: "beam", frames: scene.anims.generateFrameNumbers("hero_beam"), frameRate: 1000 / C.beamFrameMs, repeat: 0 });
    const respawnFrames = scene.anims.generateFrameNumbers("hero_respawn");
    const n = respawnFrames.length;
    const lastMs = Math.round(1000 / HURT_CONFIG.downFrameRate);
    scene.createAnimOnce({
      key: "respawn",
      frames: respawnFrames.map((f, i) => ({
        ...f,
        duration: i === n - 1 ? lastMs : C.respawnFrameMs[i],
      })),
      repeat: 0,
    });
    scene.createAnimOnce({ key: "spawn", frames: C.spawnFrameMs.map((duration, frame) => ({ key: "hero_spawn", frame, duration })), repeat: 0 });
  },

  start(scene) {
    const C = SPAWN_CONFIG;
    const p = scene.player;
    const cam = scene.cameras.main;
    Spawn.createAnims(scene);
    scene.isSpawning = true;
    cam.startFollow(p, true, 1, 1, -C.cameraLookRightPx, 0);
    p.setVisible(false);
    p.anims.stop();
    if (scene.respawnAfterDeath) Spawn.coverScreen(scene);
    scene.spawnSettling = true;
  },

  coverScreen(scene) {
    const v = scene.viewport;
    scene.respawnCover = scene.add.rectangle(v.x, v.y, v.w, v.h, 0x000000).setOrigin(0).setScrollFactor(0).setDepth(2000);
    scene.respawnAnim = scene.add.sprite(v.x + v.w / 2, v.y + v.h / 2, "hero_respawn", 0)
      .setScrollFactor(0).setDisplaySize(v.w, v.h).setDepth(2001);
    scene.respawnCover.steady = scene.respawnAnim.steady = true;
    scene.scene.stop("DeathScene");
  },

  playRespawn(scene) {
    const p = scene.player;
    const a = scene.respawnAnim;
    const C = SPAWN_CONFIG;
    const cover = scene.respawnCover;
    a.play("respawn");
    const onFrame = (anim, frame) => {
      if (frame.index < C.respawnHoldFrame) return;
      a.off("animationupdate", onFrame);
      scene.time.delayedCall(C.respawnUndimDelayMs, () => {
        scene.tweens.add({ targets: cover, alpha: 0, duration: C.respawnUndimMs, ease: "Sine.easeInOut" });
      });
    };
    a.on("animationupdate", onFrame);
    a.once("animationcomplete", () => {
      cover.destroy();
      a.destroy();
      scene.respawnCover = null;
      scene.respawnAnim = null;
      p.setVisible(true);
      p.anims.play("idle", true);
      Spawn.finish(scene);
    });
  },

  startBeam(scene) {
    const C = SPAWN_CONFIG;
    const p = scene.player;
    Spawn.snapToFloor(scene);
    scene.cameras.main.startFollow(p, true, 1, 1, -C.cameraLookRightPx, 0);
    if (scene.respawnAfterDeath) {
      Spawn.playRespawn(scene);
      return;
    }
    scene.spawnBeam = scene.add.sprite(0, 0, "hero_beam", 0).setOrigin(0.5, 1).setDepth(p.depth + 1);
    Spawn.alignBeam(scene);
    scene.spawnBeam.play("beam");
    scene.spawnBeam.once("animationcomplete", () => {
      scene.spawnBeam.destroy();
      scene.spawnBeam = null;
      p.setVisible(true);
      p.anims.play("spawn");
      Spawn.shakeDuringSpawn(scene);
      p.once("animationcomplete", () => {
        p.anims.play("idle", true);
        Spawn.finish(scene);
      });
    });
  },

  shakeDuringSpawn(scene) {
    const C = SPAWN_CONFIG;
    const p = scene.player;
    const cam = scene.cameras.main;
    const stop = () => {
      p.off("animationupdate", onFrame);
      cam.shakeEffect.reset();
    };
    const onFrame = (anim, frame) => {
      if (anim.key !== "spawn") return;
      if (frame.index === C.spawnShakeFrom) cam.shake(60000, C.spawnShakeIntensity, true);
      else if (frame.index > C.spawnShakeTo) stop();
    };
    p.on("animationupdate", onFrame);
    p.once("animationcomplete", stop);
  },

  snapToFloor(scene) {
    const p = scene.player;
    const b = p.body;
    for (let dy = 0; dy <= 600; dy += 1) {
      const hit = scene.physics.overlapRect(b.center.x - 3, b.bottom + dy, 6, 1, false, true)
        .some((h) => h.gameObject && scene.ground.contains(h.gameObject) && !h.gameObject.isRope && !h.gameObject.isPlatform);
      if (hit) {
        p.body.reset(p.x, p.y + dy);
        return;
      }
    }
    p.setVelocity(0, 0);
  },

  alignBeam(scene) {
    const p = scene.player;
    const b = scene.spawnBeam;
    if (!b) return;
    const frameLeft = p.x - p.displayOriginX;
    const frameBottom = p.y - p.displayOriginY + p.height;
    b.setFlipX(p.flipX);
    b.setPosition(frameLeft + p.width / 2, frameBottom);
  },

  finish(scene) {
    const C = SPAWN_CONFIG;
    const cam = scene.cameras.main;
    scene.isSpawning = false;
    cam.setLerp(0.08, 0.08);
    scene.tweens.add({
      targets: cam.followOffset, x: 0, y: 0, duration: C.centerPanMs, ease: C.centerPanEase,
    });
  },

  update(scene) {
    const p = scene.player;
    p.setVelocityX(0);
    if (scene.spawnSettling) {
      scene.spawnSettling = false;
      Spawn.startBeam(scene);
    }
    Spawn.alignBeam(scene);
  },
};
