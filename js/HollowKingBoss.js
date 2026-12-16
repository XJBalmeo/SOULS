// Final Chapter I Boss: The Hollow King (Famine Horseman) in Level_4.
// Uses owner-supplied 8x200x200 pixel sprite sheets (SPRITES/BOSSES/FAMINE/),
// two readable phases, Guard/Parry & ParryDeath compatibility, Famine boss music,
// persistent SaveManager chapter completion, and transition to VictoryScene.
const HOLLOW_KING_CONFIG = {
  maxHp: 24,
  phase2Hp: 12,
  walkSpeed: 74,
  phase2WalkSpeed: 96,
  thrustSpeed: 240,
  cleaveDamage: 30,
  thrustDamage: 25,
  skullDamage: 20,
  judgementDamage: 28,
  engageOffsetX: 280,
  stunMs: 1100,
  body: { w: 44, h: 92, x: 78, y: 108 },
};

const HollowKingBoss = {
  preload(scene) {
    const v = "?v=" + Date.now();
    const dir = "SPRITES/BOSSES/FAMINE/";
    const frame = { frameWidth: 200, frameHeight: 200 };
    const sheets = [
      ["hk_idle", "HOLLOW_KING_IDLE.png"],
      ["hk_run", "HOLLOW_KING_RUN.png"],
      ["hk_cleave", "HOLLOW_KING_ATTACK_CLEAVE.png"],
      ["hk_thrust", "HOLLOW_KING_ATTACK_THRUST.png"],
      ["hk_judgement", "HOLLOW_KING_ATTACK_JUDGEMENT.png"],
      ["hk_skull", "HOLLOW_KING_ATTACK_SKULL.png"],
      ["hk_hurt", "HOLLOW_KING_HURT.png"],
      ["hk_death", "HOLLOW_KING_DEATH.png"],
    ];
    for (const [key, fname] of sheets) {
      if (!scene.textures.exists(key)) {
        scene.load.spritesheet(key, dir + fname + v, frame);
      }
    }
  },

  createAnims(scene) {
    const timed = (key, durations) => durations.map((duration, frame) => ({ key, frame, duration }));
    scene.createAnimOnce({ key: "hk_idle", frames: scene.anims.generateFrameNumbers("hk_idle"), frameRate: 7, repeat: -1 });
    scene.createAnimOnce({ key: "hk_run", frames: scene.anims.generateFrameNumbers("hk_run"), frameRate: 9, repeat: -1 });
    scene.createAnimOnce({ key: "hk_cleave", frames: timed("hk_cleave", [110, 140, 190, 75, 85, 85, 110, 120]), repeat: 0 });
    scene.createAnimOnce({ key: "hk_thrust", frames: timed("hk_thrust", [110, 130, 160, 80, 90, 90, 110, 120]), repeat: 0 });
    scene.createAnimOnce({ key: "hk_judgement", frames: timed("hk_judgement", [110, 120, 130, 110, 110, 110, 120, 120]), repeat: 0 });
    scene.createAnimOnce({ key: "hk_skull", frames: timed("hk_skull", [110, 130, 150, 90, 90, 90, 110, 120]), repeat: 0 });
    scene.createAnimOnce({ key: "hk_hurt", frames: timed("hk_hurt", [60, 65, 70, 75, 75, 65, 55, 55]), repeat: 0 });
    scene.createAnimOnce({ key: "hk_death", frames: timed("hk_death", [90, 100, 110, 120, 140, 160, 180, 420]), repeat: 0 });
  },

  ensureFxTextures(scene) {
    if (!scene.textures.exists("hk_skull_proj")) {
      const t = scene.textures.createCanvas("hk_skull_proj", 16, 16);
      const ctx = t.getContext();
      ctx.fillStyle = "#537a52";
      ctx.fillRect(3, 2, 10, 10);
      ctx.fillStyle = "#c8dfaa";
      ctx.fillRect(4, 3, 8, 7);
      ctx.fillStyle = "#162417";
      ctx.fillRect(5, 5, 2, 2);
      ctx.fillRect(9, 5, 2, 2);
      ctx.fillRect(6, 9, 4, 3);
      ctx.fillStyle = "#94d97c";
      ctx.fillRect(2, 4, 1, 6);
      ctx.fillRect(13, 4, 1, 6);
      t.refresh();
    }
    if (!scene.textures.exists("hk_pillar_telegraph")) {
      const t = scene.textures.createCanvas("hk_pillar_telegraph", 36, 10);
      const ctx = t.getContext();
      ctx.fillStyle = "#76b874";
      ctx.fillRect(2, 5, 32, 3);
      ctx.fillStyle = "#d8f0b8";
      ctx.fillRect(8, 3, 20, 3);
      ctx.fillRect(15, 1, 6, 8);
      t.refresh();
    }
    if (!scene.textures.exists("hk_pillar_fx")) {
      const t = scene.textures.createCanvas("hk_pillar_fx", 36, 128);
      const ctx = t.getContext();
      ctx.fillStyle = "#294632";
      ctx.fillRect(4, 4, 28, 124);
      ctx.fillStyle = "#629c64";
      ctx.fillRect(8, 2, 20, 126);
      ctx.fillStyle = "#c4eba8";
      ctx.fillRect(14, 0, 8, 128);
      t.refresh();
    }
  },

  setup(scene) {
    HollowKingBoss.createAnims(scene);
    HollowKingBoss.ensureFxTextures(scene);
    scene.hollowKing = null;
    scene.bossGroup = scene.add.group();
    scene.hkSkulls = scene.physics.add.group({ allowGravity: false });
    scene._hkPillars = [];
    scene._hkHud = null;

    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isCombatDisabled()) return;
    if (!scene.bossSpawns || !scene.bossSpawns.length) return;
    const sp = scene.bossSpawns[0];
    const done =
      typeof SaveManager !== "undefined" &&
      (SaveManager.getFlag(sp.doneFlag || "Level_4:boss:1:done") || SaveManager.isChapterCompleted("famine"));

    if (done) {
      // Boss already felled on this campaign — keep throne room peaceful & open exit memorial
      if (typeof ActivitySystem !== "undefined" && scene.activities) {
        scene.activities.push({
          id: "Level_4:memorial:done",
          kind: "lore",
          name: "Empty Throne",
          title: "THRONE OF EMPTY VESSELS",
          lines: ["The Hollow King lies silent. Chapter I: Famine is endured."],
          col: sp.col,
          row: sp.row,
          x: sp.x,
          floorY: sp.floorY,
          radius: 46,
          rect: new Phaser.Geom.Rectangle(sp.x - 46, sp.floorY - 64, 92, 72), // ActivitySystem.update reads it
          state: "idle",
        });
      }
      return;
    }

    const spr = scene.physics.add.sprite(sp.x, sp.floorY, "hk_idle");
    spr.setOrigin(0.5, 1).setDepth(10);
    spr.body.setSize(HOLLOW_KING_CONFIG.body.w, HOLLOW_KING_CONFIG.body.h);
    spr.body.setOffset(HOLLOW_KING_CONFIG.body.x, HOLLOW_KING_CONFIG.body.y);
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
      arenaId: "hollow_king",
      doneFlag: sp.doneFlag || "Level_4:boss:1:done",
      sprite: spr,
      aura,
      homeX: sp.x,
      floorY: sp.floorY,
      triggerX: (sp.offsetX ?? (sp.x - 650)) + HOLLOW_KING_CONFIG.engageOffsetX,
      minX: (sp.offsetX ?? (sp.x - 650)) + 88,
      maxX: (sp.offsetX ?? (sp.x - 650)) + (sp.roomW || 1472) - 88,
      lockBounds: sp.offsetX !== undefined ? [{ x: sp.offsetX + 42, y: sp.floorY - 40, w: 16, h: 144 }] : [],
      maxHp: HOLLOW_KING_CONFIG.maxHp,
      phase: 1,
      engaged: false,
      defeated: false,
      state: "idle",
      phaseTransitionDone: false,
      stateStartedAt: 0,
      stateUntil: 0,
      nextAttackAt: 0,
      patternIdx: 0,
      strike: 0,
      hitStrike: -1,
      skullShotsFired: 0,
      judgementSpawned: false,
      judgementTargets: [],
      dir: -1,
      statsRecorded: false,
    };

    spr.setData({
      kind: "boss",
      hp: HOLLOW_KING_CONFIG.maxHp,
      maxHp: HOLLOW_KING_CONFIG.maxHp,
      state: "idle",
      dir: -1,
      deathAnim: "hk_death",
      strike: 0,
      hitStrike: -1,
      stunnedUntil: 0,
      bossRef: boss,
    });
    HollowKingBoss.face(boss, -1);
    spr.anims.play("hk_idle");

    scene.physics.add.overlap(scene.attackHitbox, spr, () => {
      if (!spr.active || spr.getData("hp") <= 0 || !scene.player?.body) return;
      const p = scene.player.body.center;
      if (!scene.hasWallBetween(p.x, p.y, spr.body.center.x, spr.body.center.y)) {
        scene.damageEnemy(spr, scene.SWORD_DAMAGE);
      }
    });

    scene.physics.add.collider(scene.hkSkulls, scene.ground, (skull) => {
      if (skull && skull.active) {
        if (typeof BiomeAtmosphere !== "undefined") BiomeAtmosphere.burstSparks(scene, skull.x, skull.y, 0x94d97c, 5);
        skull.destroy();
      }
    });

    scene.physics.add.overlap(scene.player, scene.hkSkulls, (player, skull) => {
      if (!skull.active || scene.isPlayerInvulnerable()) return;
      const pushDir = player.x < skull.x ? -1 : 1;
      skull.destroy();
      scene.hurtPlayer(HOLLOW_KING_CONFIG.skullDamage, pushDir, null);
    });

    scene.physics.add.overlap(scene.player, spr, () => {
      HollowKingBoss.checkThrustHit(scene, boss);
    });

    scene.bossGroup.add(spr);
    scene.hollowKing = boss;
  },

  face(boss, dir) {
    const spr = boss.sprite;
    if (!spr || !spr.body) return;
    const d = dir < 0 ? -1 : 1;
    boss.dir = d;
    spr.setFlipX(d < 0);
    spr.setData("dir", d);
    const b = HOLLOW_KING_CONFIG.body;
    spr.body.setOffset(d < 0 ? 200 - b.x - b.w : b.x, b.y);
  },

  ensureHud(scene) {
    if (scene._hkHud && scene._hkHud.container && scene._hkHud.container.scene) return scene._hkHud;
    const vp = scene.viewport || { x: 0, y: 0, w: 512, h: 288 };
    const cx = vp.x + vp.w / 2;
    const cy = vp.y + vp.h - 24;
    const container = scene.add.container(cx, cy).setScrollFactor(0).setDepth(59);
    const barW = 280;
    const barH = 8;

    const bg = scene.add.rectangle(0, 0, barW + 8, barH + 8, 0x070c08, 0.94);
    bg.setStrokeStyle(1, 0xd8c37a, 0.95);
    const track = scene.add.rectangle(0, 0, barW, barH, 0x1e1312, 1);
    const fill = scene.add.rectangle(-barW / 2, 0, barW, barH, 0xb8352f, 1).setOrigin(0, 0.5);
    const label = scene.add.image(0, -14, "__DEFAULT").setOrigin(0.5, 0.5).setVisible(false);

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
    const titleText = boss.phase === 2 ? "THE HOLLOW KING  —  UNBOUND HUNGER" : "THE HOLLOW KING  —  LORD OF EMPTY VESSELS";
    const texKey = "hk_title_" + titleText;
    if (!scene.textures.exists(texKey)) {
      const w = 340;
      const h = 18;
      const tex = scene.textures.createCanvas(texKey, w, h);
      const ctx = tex.getContext();
      ctx.font = "bold 10px monospace";
      ctx.fillStyle = boss.phase === 2 ? "#f0cf82" : "#e8eedc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(titleText, w / 2, h / 2);
      tex.refresh();
    }
    if (hud.titleKey !== texKey) {
      hud.label.setTexture(texKey).setVisible(true);
      hud.titleKey = texKey;
    }
    const hp = Math.max(0, boss.sprite.getData("hp") || 0);
    const ratio = Math.max(0, Math.min(1, hp / boss.maxHp));
    hud.fill.displayWidth = Math.max(0, hud.barW * ratio);
    hud.fill.setFillStyle(boss.phase === 2 ? 0xd9483b : 0xb8352f, 1);
    hud.container.setVisible(true);
  },

  clearActiveAttacks(scene) {
    if (scene.hkSkulls && scene.hkSkulls.children) {
      scene.hkSkulls.clear(true, true);
    }
    for (const p of scene._hkPillars || []) {
      if (p.telegraph && p.telegraph.scene) p.telegraph.destroy();
      if (p.spire && p.spire.scene) p.spire.destroy();
    }
    scene._hkPillars = [];
  },

  beginAttack(scene, boss, type, now) {
    const spr = boss.sprite;
    const toPlayer = scene.player.x < spr.x ? -1 : 1;
    HollowKingBoss.face(boss, toPlayer);
    boss.state = type;
    boss.stateStartedAt = now;
    boss.strike += 1;
    boss.hitStrike = -1;
    boss.skullShotsFired = 0;
    boss.judgementSpawned = false;
    boss.judgementTargets = [];
    spr.setData({ state: type, strike: boss.strike, hitStrike: -1 });
    spr.setVelocityX(0);

    if (type === "cleave") {
      boss.stateUntil = now + 915;
      spr.anims.play("hk_cleave");
      if (typeof BiomeAtmosphere !== "undefined") BiomeAtmosphere.burstSparks(scene, spr.x, boss.floorY - 64, 0xffe48a, 8);
    } else if (type === "thrust") {
      boss.stateUntil = now + 890;
      spr.anims.play("hk_thrust");
      if (typeof BiomeAtmosphere !== "undefined") BiomeAtmosphere.burstSparks(scene, spr.x, boss.floorY - 40, 0x94d97c, 7);
    } else if (type === "skull") {
      boss.stateUntil = now + 900;
      spr.anims.play("hk_skull");
    } else if (type === "judgement") {
      boss.stateUntil = now + 1150;
      spr.anims.play("hk_judgement");
      Sfx.play(scene, "reaper_telegraph", 0.72);
      const x1 = Phaser.Math.Clamp(scene.player.x, boss.minX + 20, boss.maxX - 20);
      const offset2 = scene.player.x < spr.x ? -105 : 105;
      const x2 = Phaser.Math.Clamp(x1 + offset2, boss.minX + 20, boss.maxX - 20);
      for (const tx of [x1, x2]) {
        const tel = scene.add.image(tx, boss.floorY, "hk_pillar_telegraph").setOrigin(0.5, 1).setDepth(8).setAlpha(0.85);
        scene.tweens.add({ targets: tel, alpha: 0.3, duration: 120, yoyo: true, repeat: 4 });
        boss.judgementTargets.push(tx);
        scene._hkPillars.push({ x: tx, floorY: boss.floorY, telegraph: tel, spire: null, erupted: false, hitPlayer: false });
      }
    }
  },

  checkThrustHit(scene, boss) {
    const spr = boss.sprite;
    if (!spr.active || spr.getData("hp") <= 0 || boss.defeated) return;
    if (boss.state !== "thrust") return;
    const elapsed = scene.time.now - boss.stateStartedAt;
    if (elapsed < 380 || elapsed > 690) return;
    if (boss.hitStrike === boss.strike || scene.isPlayerInvulnerable()) return;
    boss.hitStrike = boss.strike;
    spr.setData("hitStrike", boss.strike);
    const pushDir = scene.player.x < spr.x ? -1 : 1;
    scene.hurtPlayer(HOLLOW_KING_CONFIG.thrustDamage, pushDir, spr);
  },

  onDamaged(scene, spr, hp, hitDir) {
    const boss = spr.getData("bossRef");
    if (!boss || boss.defeated) return;
    if (hp <= 0) {
      HollowKingBoss.onDefeated(scene, boss);
      return;
    }
    if (!boss.phaseTransitionDone && hp <= HOLLOW_KING_CONFIG.phase2Hp) {
      boss.phaseTransitionDone = true;
      boss.phase = 2;
      boss.state = "phase_shift";
      boss.stateUntil = scene.time.now + 900;
      spr.setData("state", "phase_shift");
      spr.setVelocityX(0);
      spr.anims.play("hk_hurt");
      HollowKingBoss.clearActiveAttacks(scene);
      Sfx.play(scene, "parry_clang", 0.85);
      if (scene.shakeCamera) scene.shakeCamera(160, 0.0045);
      if (typeof BiomeAtmosphere !== "undefined") {
        BiomeAtmosphere.burstDirectionalSparks(scene, spr.x, boss.floorY - 54, 1, 0xffd27a, 14);
        BiomeAtmosphere.burstDirectionalSparks(scene, spr.x, boss.floorY - 54, -1, 0xffd27a, 14);
      }
      return;
    }
    // Gentle flinch only during neutral idle/stalk so active swings keep telegraphed rhythm
    if (boss.state === "idle" || boss.state === "stalk") {
      boss.state = "hurt";
      boss.stateUntil = scene.time.now + 220;
      spr.setData("state", "hurt");
      spr.setDragX(620);
      spr.setVelocityX(hitDir * 44);
      spr.anims.play("hk_hurt");
    }
  },

  onDefeated(scene, boss) {
    if (boss.defeated) return;
    boss.defeated = true;
    boss.engaged = false;
    boss.state = "dead";
    const spr = boss.sprite;
    spr.setData("state", "dead");
    spr.setVelocityX(0);
    HollowKingBoss.clearActiveAttacks(scene);
    HollowKingBoss.updateHud(scene, null);

    if (boss.aura && boss.aura.scene) {
      scene.tweens.add({ targets: boss.aura, alpha: 0, duration: 400, onComplete: () => boss.aura.destroy() });
    }
    if (typeof BiomeAtmosphere !== "undefined") {
      BiomeAtmosphere.burstDirectionalSparks(scene, spr.x, boss.floorY - 48, 1, 0xffd27a, 16);
      BiomeAtmosphere.burstDirectionalSparks(scene, spr.x, boss.floorY - 48, -1, 0xffd27a, 16);
    }

    if (typeof AudioDirector !== "undefined") AudioDirector.stopMusic();
    Sfx.play(scene, "chapter_clear", 0.88);
    if (typeof ActivitySystem !== "undefined") ActivitySystem.unlockArena(scene, boss.arenaId);

    const canPersist = typeof EnvReviewMode === "undefined" || EnvReviewMode.canPersistProgress();
    if (canPersist && typeof SaveManager !== "undefined") {
      SaveManager.setFlag(boss.doneFlag, true);
      SaveManager.completeChapter("famine");
    }

    if (canPersist) {
      // Launch Conclusion scene cleanly after death collapse completes
      scene.time.delayedCall(1550, () => {
        if (!scene.sys || !scene.sys.isActive()) return;
        if (scene.scene.get("VictoryScene")) {
          scene.scene.start("VictoryScene");
        }
      });
    }
  },

  update(scene, time) {
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isCombatDisabled()) return;
    const boss = scene.hollowKing;
    if (!boss || !boss.sprite || !boss.sprite.active || boss.defeated || boss.sprite.getData("hp") <= 0) return;
    if (!scene.player || !scene.player.body) return;
    const spr = boss.sprite;

    // Pause boss actions cleanly while ParryDeath slow-mo / revive runs
    if (scene.parryDeath && scene.parryDeath.isActive()) {
      spr.setVelocityX(0);
      return;
    }

    if (boss.aura && boss.aura.scene) {
      boss.aura.setPosition(spr.x, spr.y - 58);
    }

    if (!boss.engaged) {
      if (scene.player.x >= boss.triggerX && Math.abs(scene.player.y - boss.floorY) <= 150) {
        boss.engaged = true;
        boss.state = "stalk";
        spr.setData("state", "stalk");
        boss.nextAttackAt = time + 750;
        if (typeof ActivitySystem !== "undefined" && boss.lockBounds.length) {
          ActivitySystem.lockArena(scene, boss.arenaId, boss.lockBounds);
        }
        if (typeof AudioDirector !== "undefined") {
          AudioDirector.playMusic(scene, "music_famine_boss");
        }
      } else {
        return;
      }
    }

    // Clamp boss inside throne dais bounds
    if (spr.x < boss.minX) {
      spr.x = boss.minX;
      if (spr.body.velocity.x < 0) spr.setVelocityX(0);
    } else if (spr.x > boss.maxX) {
      spr.x = boss.maxX;
      if (spr.body.velocity.x > 0) spr.setVelocityX(0);
    }

    // Handle Parry stun from Guard
    if (Guard.isStunned(spr, time)) {
      HollowKingBoss.clearActiveAttacks(scene);
      HollowKingBoss.updateHud(scene, boss);
      return;
    }
    if (spr.getData("state") === "stunned") {
      Guard.endStun(spr);
      boss.state = "stalk";
      spr.setData("state", "stalk");
      boss.nextAttackAt = time + 500;
    }

    if (boss.state === "hurt" || boss.state === "phase_shift") {
      if (time >= boss.stateUntil) {
        boss.state = "stalk";
        spr.setData("state", "stalk");
        boss.nextAttackAt = time + (boss.phase === 2 ? 550 : 750);
      }
      HollowKingBoss.updateHud(scene, boss);
      return;
    }

    const elapsed = time - boss.stateStartedAt;

    if (boss.state === "cleave") {
      if (elapsed >= 440 && elapsed <= 680 && boss.hitStrike !== boss.strike && !scene.isPlayerInvulnerable()) {
        const hitX = boss.dir > 0 ? spr.x : spr.x - 104;
        const cleaveRect = new Phaser.Geom.Rectangle(hitX, boss.floorY - 84, 104, 84);
        if (Phaser.Geom.Intersects.RectangleToRectangle(cleaveRect, scene.player.body)) {
          boss.hitStrike = boss.strike;
          spr.setData("hitStrike", boss.strike);
          scene.hurtPlayer(HOLLOW_KING_CONFIG.cleaveDamage, scene.player.x < spr.x ? -1 : 1, spr);
        }
      }
      if (time >= boss.stateUntil) {
        boss.state = "stalk";
        spr.setData("state", "stalk");
        boss.nextAttackAt = time + (boss.phase === 2 ? 680 : 900);
      }
      HollowKingBoss.updateHud(scene, boss);
      return;
    }

    if (boss.state === "thrust") {
      if (elapsed >= 380 && elapsed <= 660) {
        spr.setDragX(0);
        spr.setVelocityX(boss.dir * HOLLOW_KING_CONFIG.thrustSpeed);
        if (Phaser.Geom.Intersects.RectangleToRectangle(scene.player.body, spr.body)) {
          HollowKingBoss.checkThrustHit(scene, boss);
        }
      } else {
        spr.setVelocityX(0);
      }
      if (time >= boss.stateUntil) {
        spr.setVelocityX(0);
        boss.state = "stalk";
        spr.setData("state", "stalk");
        boss.nextAttackAt = time + (boss.phase === 2 ? 700 : 920);
      }
      HollowKingBoss.updateHud(scene, boss);
      return;
    }

    if (boss.state === "skull") {
      const targetShots = elapsed >= 620 ? 3 : elapsed >= 500 ? 2 : elapsed >= 380 ? 1 : 0;
      while (boss.skullShotsFired < targetShots) {
        const idx = boss.skullShotsFired;
        boss.skullShotsFired += 1;
        const orb = scene.hkSkulls.create(spr.x + boss.dir * 32, boss.floorY - 62 + (idx - 1) * 10, "hk_skull_proj");
        orb.setDepth(12);
        orb.body.setSize(12, 12);
        orb.setVelocity(boss.dir * 215, (idx - 1) * 18);
        Sfx.play(scene, "bow_release", 0.65);
      }
      if (time >= boss.stateUntil) {
        boss.state = "stalk";
        spr.setData("state", "stalk");
        boss.nextAttackAt = time + (boss.phase === 2 ? 720 : 950);
      }
      HollowKingBoss.updateHud(scene, boss);
      return;
    }

    if (boss.state === "judgement") {
      if (elapsed >= 660 && !boss.judgementSpawned) {
        boss.judgementSpawned = true;
        Sfx.play(scene, "parry_death_stomp", 0.68);
        if (scene.shakeCamera) scene.shakeCamera(110, 0.003);
        for (const p of scene._hkPillars) {
          if (p.telegraph && p.telegraph.scene) p.telegraph.destroy();
          p.telegraph = null;
          p.erupted = true;
          p.spire = scene.add.image(p.x, p.floorY, "hk_pillar_fx").setOrigin(0.5, 1).setDepth(11).setAlpha(0.95);
          scene.tweens.add({ targets: p.spire, alpha: 0.15, duration: 360, onComplete: () => p.spire && p.spire.destroy() });
        }
      }
      if (boss.judgementSpawned && elapsed <= 960 && !scene.isPlayerInvulnerable()) {
        for (const p of scene._hkPillars) {
          if (!p.erupted || p.hitPlayer) continue;
          const pr = new Phaser.Geom.Rectangle(p.x - 16, p.floorY - 122, 32, 122);
          if (Phaser.Geom.Intersects.RectangleToRectangle(pr, scene.player.body)) {
            p.hitPlayer = true;
            scene.hurtPlayer(HOLLOW_KING_CONFIG.judgementDamage, scene.player.x < p.x ? -1 : 1, null);
          }
        }
      }
      if (time >= boss.stateUntil) {
        HollowKingBoss.clearActiveAttacks(scene);
        boss.state = "stalk";
        spr.setData("state", "stalk");
        boss.nextAttackAt = time + 820;
      }
      HollowKingBoss.updateHud(scene, boss);
      return;
    }

    // Neutral stalk movement + attack pattern selector
    const dx = scene.player.x - spr.x;
    const dist = Math.abs(dx);
    HollowKingBoss.face(boss, dx < 0 ? -1 : 1);

    if (time >= boss.nextAttackAt) {
      const pattern =
        boss.phase === 2
          ? ["cleave", "judgement", "thrust", "skull"]
          : ["cleave", "thrust", "skull"];
      let nextType = pattern[boss.patternIdx % pattern.length];
      boss.patternIdx += 1;
      if (dist > 220 && nextType === "cleave") nextType = boss.phase === 2 ? "judgement" : "skull";
      HollowKingBoss.beginAttack(scene, boss, nextType, time);
    } else if (dist > 74) {
      const spd = boss.phase === 2 ? HOLLOW_KING_CONFIG.phase2WalkSpeed : HOLLOW_KING_CONFIG.walkSpeed;
      spr.setDragX(0);
      spr.setVelocityX(boss.dir * spd);
      spr.anims.play("hk_run", true);
    } else {
      spr.setVelocityX(0);
      spr.anims.play("hk_idle", true);
    }

    HollowKingBoss.updateHud(scene, boss);
  },

  cleanup(scene) {
    for (const p of scene._hkPillars || []) {
      if (p.telegraph && p.telegraph.scene) p.telegraph.destroy();
      if (p.spire && p.spire.scene) p.spire.destroy();
    }
    scene._hkPillars = [];
    if (scene._hkHud && scene._hkHud.container && scene._hkHud.container.scene) {
      scene._hkHud.container.destroy();
    }
    scene._hkHud = null;
    scene.hollowKing = null;
    scene.bossGroup = null;
    scene.hkSkulls = null;
  },
};
