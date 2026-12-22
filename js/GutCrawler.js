// Gut Crawler (Famine regular enemy #6):
// Low-profile quadrupedal skeletal-feral hound that skitters close to the floor
// (dodgeable by jumping cleanly over it), crouches in a telegraph,
// and performs a fast horizontal rush (parryable & stunnable via right-click Guard).
const CRAWLER_CONFIG = {
  hp: 2,
  patrolSpeed: 64,
  chaseSpeed: 122,
  visionRange: 255,
  rushRange: 132,
  telegraphMs: 460,
  rushSpeed: 305,
  rushMs: 420,
  rushDamage: 18,
  cooldownMs: 1650,
  body: { w: 30, h: 16, x: 35, y: 84 },
};

const GutCrawler = {
  preload(scene) {
    const v = "?v=" + Date.now();
    const frame = { frameWidth: 100, frameHeight: 100 };
    const dir = "SPRITES/ENEMIES/FAMINE/";
    scene.load.spritesheet("crawler_idle", dir + "CRAWLER_IDLE.png" + v, frame);
    scene.load.spritesheet("crawler_skitter", dir + "CRAWLER_SKITTER.png" + v, frame);
    scene.load.spritesheet("crawler_telegraph", dir + "CRAWLER_TELEGRAPH.png" + v, frame);
    scene.load.spritesheet("crawler_rush", dir + "CRAWLER_RUSH.png" + v, frame);
    scene.load.spritesheet("crawler_hurt", dir + "CRAWLER_HURT.png" + v, frame);
    scene.load.spritesheet("crawler_death", dir + "CRAWLER_DEATH.png" + v, frame);
  },

  createAnims(scene) {
    const timed = (key, durations) => durations.map((duration, frame) => ({ key, frame, duration }));
    scene.createAnimOnce({ key: "crawler_idle", frames: scene.anims.generateFrameNumbers("crawler_idle"), frameRate: 18, repeat: -1 });
    scene.createAnimOnce({ key: "crawler_skitter", frames: scene.anims.generateFrameNumbers("crawler_skitter"), frameRate: 25, repeat: -1 });
    // Same frames, faster, so the paws do not slide at chase speed.
    scene.createAnimOnce({ key: "crawler_chase", frames: scene.anims.generateFrameNumbers("crawler_skitter"), frameRate: 48, repeat: -1 });
    scene.createAnimOnce({ key: "crawler_telegraph", frames: timed("crawler_telegraph", [45, 45, 30, 30, 40, 35, 50, 35, 35, 45, 70]), repeat: 0 });
    scene.createAnimOnce({ key: "crawler_rush", frames: timed("crawler_rush", [35, 35, 35, 35, 35, 35, 30, 30, 30, 30, 30, 30, 30, 30]), repeat: 0 });
    scene.createAnimOnce({ key: "crawler_hurt", frames: timed("crawler_hurt", [18, 20, 17, 30, 17, 18, 35, 30, 25, 25]), repeat: 0 });
    scene.createAnimOnce({ key: "crawler_death", frames: timed("crawler_death", [20, 45, 22, 24, 24, 20, 20, 40, 45, 45, 50, 320]), repeat: 0 });
  },

  setup(scene) {
    GutCrawler.createAnims(scene);
    scene.gutCrawlers = scene.add.group();
  },

  face(c, dir) {
    const b = CRAWLER_CONFIG.body;
    c.setFlipX(dir < 0);
    c.body.setOffset(dir < 0 ? 100 - b.x - b.w : b.x, b.y);
    c.setData("dir", dir < 0 ? -1 : 1);
  },

  spawn(scene, x, y) {
    const C = CRAWLER_CONFIG;
    const crawler = scene.physics.add.sprite(x, y, "crawler_idle");
    crawler.setDepth(10);
    crawler.body.setSize(C.body.w, C.body.h);
    crawler.body.setOffset(C.body.x, C.body.y);
    crawler.setCollideWorldBounds(true);
    scene.physics.add.collider(crawler, scene.ground, null, (s, b) => !b.isRope, scene);

    crawler.setData({
      kind: "gut_crawler",
      deathAnim: "crawler_death",
      hp: C.hp,
      state: "patrol",
      homeX: x,
      dir: -1,
      nextRushAt: 0,
      rushUntil: 0,
      rushHit: false,
    });
    GutCrawler.face(crawler, -1);
    crawler.anims.play("crawler_skitter", true);

    crawler.on("animationcomplete", (anim) => {
      if (!crawler.active || crawler.getData("hp") <= 0) return;
      if (anim.key === "crawler_telegraph" && crawler.getData("state") === "telegraph") {
        GutCrawler.startRush(scene, crawler);
      } else if (anim.key === "crawler_hurt" && crawler.getData("state") === "hurt") {
        crawler.setData("state", "patrol");
        crawler.anims.play("crawler_skitter", true);
      }
    });

    scene.physics.add.overlap(scene.attackHitbox, crawler, (hitbox, target) => {
      const p = scene.player.body.center;
      if (!scene.hasWallBetween(p.x, p.y, target.body.center.x, target.body.center.y)) {
        scene.damageEnemy(target, scene.SWORD_DAMAGE);
      }
    });

    scene.physics.add.overlap(scene.player, crawler, (player, target) => {
      if (!target.active || target.getData("hp") <= 0) return;
      if (target.getData("state") !== "rush" || target.getData("rushHit") || scene.isPlayerInvulnerable()) return;
      target.setData("rushHit", true);
      const knockDir = player.x < target.x ? -1 : 1;
      scene.hurtPlayer(C.rushDamage, knockDir, target);
      if (target.getData("state") !== "stunned") {
        target.setData("state", "cooldown");
        target.setVelocityX(0);
      }
    });

    scene.gutCrawlers.add(crawler);
    return crawler;
  },

  startRush(scene, crawler) {
    const C = CRAWLER_CONFIG;
    const p = scene.player.body.center;
    const dir = p.x < crawler.x ? -1 : 1;
    GutCrawler.face(crawler, dir);
    crawler.setData({
      state: "rush",
      rushUntil: scene.time.now + C.rushMs,
      rushHit: false,
      nextRushAt: scene.time.now + C.cooldownMs,
    });
    crawler.setDragX(0);
    crawler.setVelocityX(dir * C.rushSpeed);
    crawler.anims.play("crawler_rush", true);
    Sfx.play(scene, "lunge_whoosh", 0.72);
  },

  onDamaged(scene, crawler, hp, hitDir) {
    if (hp <= 0) return;
    const state = crawler.getData("state");
    if (state === "telegraph" || state === "rush" || state === "stunned" || state === "hold") return;
    crawler.setData({ state: "hurt", hurtUntil: scene.time.now + 230 });
    crawler.setDragX(680);
    crawler.setVelocityX(hitDir * 72);
    crawler.anims.play("crawler_hurt", true);
  },

  update(scene, time) {
    const C = CRAWLER_CONFIG;
    if (!scene.gutCrawlers) return;
    const p = scene.player.body.center;

    scene.gutCrawlers.getChildren().forEach((crawler) => {
      if (!crawler.active || crawler.getData("hp") <= 0) return;
      const state = crawler.getData("state");
      if ((state === "patrol" || state === "hold") && (Math.abs(crawler.y - p.y) > 960 || Math.abs(crawler.x - p.x) > 1100)) {
        if (crawler.body && crawler.body.velocity.x !== 0) crawler.setVelocityX(0);
        return;
      }

      if (state === "stunned") {
        if (crawler.body.blocked.down) crawler.setVelocityX(0);
        if (!Guard.isStunned(crawler, time)) {
          Guard.endStun(crawler);
          crawler.setData({ state: "patrol", nextRushAt: time + 800 });
          crawler.anims.play("crawler_skitter", true);
        }
        return;
      }

      if (state === "hold") {
        crawler.setVelocityX(0);
        if (crawler.anims.currentAnim?.key !== "crawler_idle") crawler.anims.play("crawler_idle", true);
        return;
      }

      if (state === "hurt") {
        if (time >= (crawler.getData("hurtUntil") || 0)) {
          crawler.setVelocityX(0);
          crawler.setData("state", "patrol");
        }
        return;
      }

      if (state === "telegraph") {
        crawler.setVelocityX(0);
        return;
      }

      if (state === "rush") {
        const dir = crawler.getData("dir") || 1;
        if (
          time >= crawler.getData("rushUntil") ||
          (dir < 0 && crawler.body.blocked.left) ||
          (dir > 0 && crawler.body.blocked.right)
        ) {
          crawler.setDragX(920);
          crawler.setVelocityX(crawler.body.velocity.x * 0.35);
          crawler.setData("state", "cooldown");
          crawler.anims.play("crawler_idle", true);
        }
        return;
      }

      if (state === "cooldown") {
        if (Math.abs(crawler.body.velocity.x) < 12) crawler.setVelocityX(0);
        if (time >= crawler.getData("nextRushAt") - 600) {
          crawler.setDragX(0);
          crawler.setData("state", "patrol");
        }
        return;
      }

      const c = crawler.body.center;
      const dist = Phaser.Math.Distance.Between(c.x, c.y, p.x, p.y);
      const vDist = Math.abs(p.y - c.y);
      const canSee = dist <= C.visionRange && vDist < 54 && !scene.hasWallBetween(c.x, c.y, p.x, p.y);

      if (canSee && dist <= C.rushRange && time >= crawler.getData("nextRushAt") && crawler.body.blocked.down) {
        GutCrawler.face(crawler, p.x < c.x ? -1 : 1);
        crawler.setVelocityX(0);
        crawler.setData("state", "telegraph");
        crawler.anims.play("crawler_telegraph");
        return;
      }

      let dir = crawler.getData("dir") || -1;
      let speed = C.patrolSpeed;
      if (canSee) {
        dir = p.x < c.x ? -1 : 1;
        speed = C.chaseSpeed;
      } else {
        const hx = crawler.getData("homeX");
        if (crawler.x < hx - 80 || crawler.body.blocked.left) dir = 1;
        else if (crawler.x > hx + 80 || crawler.body.blocked.right) dir = -1;
      }
      GutCrawler.face(crawler, dir);
      if (crawler.body.blocked.down) crawler.setVelocityX(dir * speed);
      const gait = speed === C.chaseSpeed ? "crawler_chase" : "crawler_skitter";
      if (crawler.anims.currentAnim?.key !== gait) crawler.anims.play(gait, true);
    });
  },
};
