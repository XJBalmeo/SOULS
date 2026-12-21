// Reusable Miniboss Arena Controller for Famine Stage 02/03 elite encounters:
// handles arena lock/unlock via ActivitySystem, telegraphed boss attacks (blockable, never parried),
// bottom-center HP bar HUD, persistent doneFlag + rewardId unlocking, and death retry resets.
const MINIBOSS_PRESETS = {
  Famine_ThreshingBarn: {
    arenaId: "threshing_barn",
    title: "The Chained Knight",
    rig: "knight", // js/ChainedKnight.js: own sprite sheets, fixed-rhythm attacks, thrown sword and chain
    maxHp: 14,
    scale: 1,
    walkSpeed: 63,
    rushSpeed: 0,
    damage: 30,
    engageRange: 300,
    riseWall: true, // the west way is shut by a visible wall (ArenaWall.js); the castle gate shuts the east
  },
  Famine_GrainVault: {
    arenaId: "grain_vault",
    title: "THE GRANARY WARDEN",
    rig: "rot",
    maxHp: 12,
    scale: 1.42,
    tint: 0xd0a862,
    haloTint: 0xe3b868,
    walkSpeed: 64,
    rushSpeed: 185,
    damage: 32,
    engageRange: 310,
    rewardId: "grain_vault_crest",
    rewardLabel: "Granary Crest claimed — Vault gates unsealed",
  },
  Famine_RationHall: {
    arenaId: "ration_hall",
    title: "THE LAST BUTCHER",
    rig: "starved",
    maxHp: 14,
    scale: 1.46,
    tint: 0xd47d72,
    haloTint: 0xe26a5a,
    walkSpeed: 84,
    rushSpeed: 235,
    damage: 34,
    engageRange: 300,
    rewardId: "butcher_sigil_charm",
    rewardLabel: "Butcher's Sigil claimed (+20 Max HP & +15 Stamina)",
    maxHpBonus: 20,
    maxStamBonus: 15,
  },
};

const MinibossSystem = {
  setup(scene) {
    scene.minibosses = [];
    scene.minibossGroup = scene.add.group();
    scene._minibossHud = null;

    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isCombatDisabled()) return;
    if (!scene.minibossSpawns || !scene.minibossSpawns.length) return;
    for (const sp of scene.minibossSpawns) {
      const preset = MINIBOSS_PRESETS[sp.template] || {};
      const doneFlag = sp.doneFlag || sp.flag || `${sp.template}:miniboss:1:done`;
      if (typeof SaveManager !== "undefined" && SaveManager.getFlag(doneFlag)) continue;

      const rig = sp.rig || preset.rig || "starved";
      const isKnight = rig === "knight";
      const idleKey = rig === "rot" ? "rot_idle" : "starved_idle";
      const deathAnim = isKnight ? null : rig === "rot" ? "rot_death" : "starved_death"; // the knight fades himself
      const scale = sp.scale || preset.scale || 1.38;
      const tint = isKnight ? null : sp.tint || preset.tint || 0xb4c48a;
      const maxHp = sp.maxHp || preset.maxHp || 10;

      const mbShell = {}; // the knight rig keeps its own state on the controller object below
      let spr;
      if (isKnight) {
        spr = ChainedKnight.create(scene, mbShell, { x: sp.x, floorY: sp.floorY });
      } else {
        spr = scene.physics.add.sprite(sp.x, sp.floorY, idleKey);
        spr.setOrigin(0.5, 1).setScale(scale).setDepth(10).setTint(tint);
        spr.body.setSize(28, 54);
        spr.body.setOffset(36, 46);
        spr.setCollideWorldBounds(true);
        scene.physics.add.collider(spr, scene.ground);
      }

      const halo = !isKnight && scene.textures.exists("famine_props")
        ? scene.add.image(sp.x, sp.floorY - 34, "famine_props", "glow_warm")
            .setDepth(9)
            .setScale(1.25)
            .setTint(preset.haloTint || 0xc8a468)
            .setAlpha(0.28)
            .setBlendMode(Phaser.BlendModes.ADD)
        : null;

      const arenaId = sp.arenaId || preset.arenaId || sp.template.toLowerCase();
      const lockBounds = [];
      // A room with a rising wall has no invisible bounds: what stops the hero can always be seen.
      const wall = preset.riseWall && sp.offsetX !== undefined && sp.roomW
        ? ArenaWall.create(scene, sp.template, sp.offsetX, sp.roomW, sp.floorY)
        : null;
      if (!wall && !sp.closedLeft && sp.offsetX !== undefined) {
        lockBounds.push({ x: sp.offsetX + 42, y: sp.floorY - 56, w: 16, h: 120 });
      }
      if (!wall && !sp.closedRight && sp.offsetX !== undefined && sp.roomW) {
        lockBounds.push({ x: sp.offsetX + sp.roomW - 42, y: sp.floorY - 56, w: 16, h: 120 });
      }

      const mb = {
        id: sp.id || arenaId,
        arenaId,
        template: sp.template,
        roomId: sp.roomId,
        title: sp.title || preset.title || "FAMINE WARDEN",
        rig,
        sprite: spr,
        halo,
        homeX: sp.x,
        floorY: sp.floorY,
        doneFlag,
        rewardId: sp.rewardId || preset.rewardId || null,
        rewardLabel: sp.rewardLabel || preset.rewardLabel || "Passage unlocked",
        maxHpBonus: preset.maxHpBonus || 0,
        maxStamBonus: preset.maxStamBonus || 0,
        maxHp,
        baseScale: scale,
        baseTint: tint,
        walkSpeed: preset.walkSpeed || 72,
        rushSpeed: preset.rushSpeed || 205,
        damage: preset.damage || 28,
        engageRange: sp.engageRange || preset.engageRange || 300,
        lockBounds,
        wall,
        minX: sp.offsetX !== undefined ? sp.offsetX + 56 : sp.x - 360,
        maxX: sp.offsetX !== undefined && sp.roomW ? sp.offsetX + sp.roomW - 56 : sp.x + 360,
        engaged: false,
        defeated: false,
        state: "idle",
        stateUntil: 0,
        nextAttackAt: 0,
        strike: 0,
        hitStrike: -1,
        dir: -1,
      };
      if (isKnight) {
        mb.k = mbShell.k;
        mb.beats = mbShell.beats;
      }

      spr.setData({
        kind: "miniboss",
        hp: maxHp,
        maxHp,
        state: "idle",
        dir: -1,
        baseScale: scale,
        baseTint: tint,
        deathAnim,
        strike: 0,
        hitStrike: -1,
        mbRef: mb,
      });
      MinibossSystem.face(mb, -1);
      if (!isKnight) spr.anims.play(idleKey);

      scene.physics.add.overlap(scene.attackHitbox, spr, () => {
        if (!spr.active || spr.getData("hp") <= 0 || !scene.player?.body) return;
        const p = scene.player.body.center;
        if (!scene.hasWallBetween(p.x, p.y, spr.body.center.x, spr.body.center.y)) {
          scene.damageEnemy(spr, scene.SWORD_DAMAGE);
        }
      });

      scene.physics.add.overlap(scene.player, spr, () => {
        MinibossSystem.checkAttackHit(scene, mb);
      });

      spr.on("animationcomplete", (anim) => {
        if (!spr.active || spr.getData("hp") <= 0 || mb.defeated) return;
        if (anim.key === "starved_windup" || anim.key === "rot_telegraph") {
          MinibossSystem.startAttack(scene, mb);
        } else if (anim.key === "starved_ground") {
          mb.state = "stalk";
          spr.setData("state", "stalk");
          spr.setVelocityX(0);
          spr.anims.play(mb.rig === "rot" ? "rot_idle" : "starved_idle", true);
        }
      });

      scene.minibossGroup.add(spr);
      scene.minibosses.push(mb);
    }
  },

  face(mb, dir) {
    const spr = mb.sprite;
    if (!spr || !spr.body) return;
    const d = dir < 0 ? -1 : 1;
    if (mb.rig === "knight") return ChainedKnight.face(mb, d);
    mb.dir = d;
    spr.setFlipX(d < 0);
    spr.setData("dir", d);
    spr.body.setOffset(d < 0 ? 100 - 36 - 28 : 36, 46);
  },

  ensureHud(scene) {
    if (scene._minibossHud && scene._minibossHud.container && scene._minibossHud.container.scene) {
      return scene._minibossHud;
    }
    const vp = scene.viewport || { x: 0, y: 0, w: 512, h: 288 };
    const cx = vp.x + vp.w / 2;
    const cy = vp.y + vp.h - 24;
    const container = scene.add.container(cx, cy).setScrollFactor(0).setDepth(58).setScale(0.8); // one texel = 2 screen px
    container.steady = true;
    const barW = 300;
    const barH = 9;

    const bg = scene.add.image(0, 0, UITheme.barKey(scene, barW, barH)); // iron and bronze, like the health bar
    const track = scene.add.rectangle(0, 0, barW, barH, 0x1a1a14, 1);
    const fill = scene.add.rectangle(-barW / 2, 0, barW, barH, 0xa04445, 1).setOrigin(0, 0.5);
    const label = scene.add.image(0, -17, "__DEFAULT").setOrigin(0.5, 0.5).setVisible(false);

    container.add([bg, track, fill, label]);
    container.setVisible(false);
    scene._minibossHud = { container, fill, barW, label, titleKey: null };
    return scene._minibossHud;
  },

  updateHud(scene, activeMb) {
    if (!activeMb || activeMb.defeated || !activeMb.engaged) {
      if (scene._minibossHud && scene._minibossHud.container) {
        scene._minibossHud.container.setVisible(false);
      }
      return;
    }
    const hud = MinibossSystem.ensureHud(scene);
    const texKey = UITheme.textKey(scene, activeMb.title);
    if (hud.titleKey !== texKey) {
      hud.label.setTexture(texKey).setVisible(true);
      hud.titleKey = texKey;
    }
    const hp = Math.max(0, activeMb.sprite.getData("hp") || 0);
    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, activeMb.maxHp)));
    hud.fill.displayWidth = Math.max(0, Math.round(hud.barW * ratio));
    hud.container.setVisible(true);
  },

  startWindup(scene, mb, now) {
    if (mb.rig === "knight") return ChainedKnight.startThrow(scene, mb, now);
    const spr = mb.sprite;
    const toPlayer = scene.player.x < spr.x ? -1 : 1;
    MinibossSystem.face(mb, toPlayer);
    mb.state = "windup";
    spr.setData("state", "windup");
    spr.setVelocityX(0);
    spr.anims.play(mb.rig === "rot" ? "rot_telegraph" : "starved_windup");
    mb.stateUntil = now + 520;
  },

  startAttack(scene, mb) {
    const spr = mb.sprite;
    const now = scene.time.now;
    mb.state = "attack";
    mb.strike += 1;
    mb.hitStrike = -1;
    spr.setData({ state: "attack", strike: mb.strike, hitStrike: -1 });
    spr.setDragX(0);
    spr.setVelocityX(mb.dir * mb.rushSpeed);
    spr.anims.play(mb.rig === "rot" ? "rot_rupture" : "starved_lunge");
    mb.stateUntil = now + 380;
    mb.nextAttackAt = now + 1350;
    Sfx.play(scene, "lunge_whoosh", 0.85);
  },

  checkAttackHit(scene, mb) {
    const spr = mb.sprite;
    if (!spr.active || spr.getData("hp") <= 0 || mb.defeated) return;
    if (mb.state !== "attack" || spr.getData("state") !== "attack") return;
    if (mb.hitStrike === mb.strike || scene.isPlayerInvulnerable()) return;
    mb.hitStrike = mb.strike;
    spr.setData("hitStrike", mb.strike);
    const pushDir = scene.player.x < spr.x ? -1 : 1;
    scene.hurtPlayer(mb.damage, pushDir, spr);
  },

  // Hits never stagger or interrupt a miniboss (the flash is GameScene's).
  onDamaged(scene, spr, hp) {
    const mb = spr.getData("mbRef");
    if (!mb || mb.defeated) return;
    if (hp <= 0) MinibossSystem.onDefeated(scene, mb);
  },

  onDefeated(scene, mb) {
    if (mb.defeated) return;
    mb.defeated = true;
    mb.engaged = false;
    mb.state = "dead";
    const spr = mb.sprite;
    spr.setData("state", "dead");
    spr.setVelocityX(0);
    if (mb.rig === "knight") ChainedKnight.onDefeated(scene, mb);
    if (mb.halo && mb.halo.scene) {
      scene.tweens.add({ targets: mb.halo, alpha: 0, duration: 300, onComplete: () => mb.halo.destroy() });
    }
    const canPersist = typeof EnvReviewMode === "undefined" || EnvReviewMode.canPersistProgress();
    if (canPersist && typeof SaveManager !== "undefined") {
      SaveManager.setFlag(mb.doneFlag, true);
      if (mb.rewardId && !SaveManager.hasClaimedReward(mb.rewardId)) {
        SaveManager.claimReward(mb.rewardId);
        if (mb.maxHpBonus && scene.player) {
          const curMax = scene.player.getData("maxHp") || 100;
          scene.player.setData("maxHp", curMax + mb.maxHpBonus);
          scene.player.setData("hp", curMax + mb.maxHpBonus);
        }
        if (mb.maxStamBonus && scene.player) {
          const curStam = scene.player.getData("maxStamina") || 100;
          scene.player.setData("maxStamina", curStam + mb.maxStamBonus);
          scene.player.setData("stamina", curStam + mb.maxStamBonus);
        }
      }
    }
    if (mb.wall) ArenaWall.lower(scene, mb.wall);
    if (typeof AudioDirector !== "undefined") {
      AudioDirector.score(scene, null, 1100, "exp");
      if (mb.arenaId === "threshing_barn") AudioDirector.sting(scene, "knight_conquered", 0.78);
      scene.time.delayedCall(2600, () => {
        if (scene.sys?.isActive() && AudioDirector.room === 2) AudioDirector.score(scene, "explore", 1800, "power");
      });
    }
    if (mb.arenaId === "threshing_barn") WorldMapHUD.showConquered(scene, "knight_conquered");
    if (typeof ActivitySystem !== "undefined") {
      ActivitySystem.unlockArena(scene, mb.arenaId);
      if (canPersist) {
        ActivitySystem.syncGates(scene, true);
      } else {
        for (const item of scene.activities || []) {
          if ((item.kind === "gate" || item.kind === "shortcut") && item.requiredFlag === mb.doneFlag) {
            ActivitySystem.applyGateVisual(item, true, true, scene);
          }
        }
      }
    }
    MinibossSystem.updateHud(scene, null);
  },

  update(scene, time) {
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isCombatDisabled()) return;
    if (!scene.minibosses || !scene.minibosses.length || !scene.player) return;
    let activeHudMb = null;

    for (const mb of scene.minibosses) {
      const spr = mb.sprite;
      if (mb.wall) ArenaWall.update(scene, mb.wall, time, !mb.defeated);
      if (mb.rig === "knight" && mb.k.phase === "dead") { ChainedKnight.update(scene, mb, time); continue; }
      if (!spr || !spr.active || mb.defeated || spr.getData("hp") <= 0) continue;

      if (mb.halo && mb.halo.scene) {
        mb.halo.setPosition(spr.x, spr.y - 34 * mb.baseScale * 0.72);
      }

      // Trigger encounter once hero steps cleanly inside arena
      const dx = Math.abs(scene.player.x - mb.homeX);
      const dy = Math.abs(scene.player.y - mb.floorY);
      if (!mb.engaged) {
        if (dx <= mb.engageRange && dy <= 115) {
          mb.engaged = true;
          mb.state = "stalk";
          spr.setData("state", "stalk");
          mb.nextAttackAt = time + 650;
          if (typeof ActivitySystem !== "undefined") {
            ActivitySystem.lockArena(scene, mb.arenaId, mb.lockBounds);
          }
          if (typeof AudioDirector !== "undefined") {
            AudioDirector.score(scene, "miniboss", 1100, "power");
          }
        } else {
          continue;
        }
      }

      // Keep active HUD focused when inside or adjacent to this arena
      if (dx <= mb.engageRange + 220 && dy <= 160) activeHudMb = mb;

      // Keep miniboss inside its arena corridor
      if (spr.x < mb.minX) {
        spr.x = mb.minX;
        if (spr.body.velocity.x < 0) spr.setVelocityX(0);
      } else if (spr.x > mb.maxX) {
        spr.x = mb.maxX;
        if (spr.body.velocity.x > 0) spr.setVelocityX(0);
      }

      if (mb.rig === "knight") {
        ChainedKnight.update(scene, mb, time);
        continue;
      }

      if (mb.state === "windup") {
        if (time >= mb.stateUntil && (!spr.anims.isPlaying || spr.anims.currentAnim?.key === (mb.rig === "rot" ? "rot_idle" : "starved_idle"))) {
          MinibossSystem.startAttack(scene, mb);
        }
        continue;
      }

      if (mb.state === "attack") {
        // Check overlap manually during active attack for crisp hitbox reliability
        if (Phaser.Geom.Intersects.RectangleToRectangle(scene.player.body, spr.body)) {
          MinibossSystem.checkAttackHit(scene, mb);
        }
        if (time >= mb.stateUntil) {
          mb.state = "recover";
          spr.setData("state", "recover");
          spr.setDragX(680);
          spr.setVelocityX(0);
          if (mb.rig === "starved") spr.anims.play("starved_ground");
          else spr.anims.play("rot_idle", true);
          mb.stateUntil = time + 420;
        }
        continue;
      }

      if (mb.state === "recover") {
        if (time >= mb.stateUntil) {
          mb.state = "stalk";
          spr.setData("state", "stalk");
        }
        continue;
      }

      // Stalk toward player & telegraph attack
      const deltaX = scene.player.x - spr.x;
      const dir = deltaX < 0 ? -1 : 1;
      MinibossSystem.face(mb, dir);
      const dist = Math.abs(deltaX);

      if (dist <= 132 && time >= mb.nextAttackAt) {
        MinibossSystem.startWindup(scene, mb, time);
      } else if (dist > 44) {
        spr.setDragX(0);
        spr.setVelocityX(dir * mb.walkSpeed);
        spr.anims.play(mb.rig === "rot" ? "rot_walk" : "starved_walk", true);
      } else {
        spr.setVelocityX(0);
        spr.anims.play(mb.rig === "rot" ? "rot_idle" : "starved_idle", true);
      }
    }

    MinibossSystem.updateHud(scene, activeHudMb);
  },

  cleanup(scene) {
    if (scene._minibossHud && scene._minibossHud.container && scene._minibossHud.container.scene) {
      scene._minibossHud.container.destroy();
    }
    scene._minibossHud = null;
    scene.minibosses = [];
    if (scene.minibossGroup) scene.minibossGroup = null;
  },
};
