const PARRY_DEATH_CONFIG = {
  enabled: true,
  downedMs: 900,
  spawnMs: [80, 70, 50, 40, 40, 40, 40, 40, 50, 60, 40, 40, 40, 40, 40,
    40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 60, 40, 80],
  transitionMs: [80, 120, 60, 50, 50, 50, 60, 40],
  strikeMs: [40, 40, 40, 40, 50, 60, 70, 60, 60, 60, 60, 60, 60, 60, 60, 100, 50, 30, 30, 30, 350,
    30, 30, 30, 80, 50, 70, 60, 70, 90],
  frameMs: null,
  spinFrames: [39, 40, 41, 42, 43, 44],
  spinFrameMs: 40,
  spinMinFrames: 6,
  spinMaxFrames: 60,
  spinExitFrames: [4, 5],
  windowMs: 350,
  successMs: 1000,
  successFlashMs: 300,
  successShakeMs: 300,
  successShakeIntensity: 0.004,
  failMs: 600,
  reviveMs: 500,
  reviveInvulnerableMs: 1500,
  earlyPressFails: true,
  offsetX: 0,
  offsetY: 0,
  snapToGroundMaxPx: 300,
  clearRadiusPx: 96,
  pushbackVelocityX: 220,
  calmExtraMs: 1000,
  victoryImages: [1, 2, 3, 4, 5].map((n) => "death_defied_" + n),
  victoryHoldMs: 1000,
  victoryFadeMs: 500,
  forcedSpinFrames: null,
  rng: null,
};

const ParryDeath = {
  preload(scene) {
    scene.load.spritesheet("death_scythe", "SPRITES/DEATHS/DEATH.png?v=" + Date.now(), { frameWidth: 512, frameHeight: 288 });
    scene.load.image("death_crack", "SPRITES/DEATHS/CRACK.png?v=" + Date.now());
    PARRY_DEATH_CONFIG.victoryImages.forEach((key) =>
      scene.load.image(key, "SPRITES/DEATHS/" + key.replace("death_defied_", "") + ".png?v=" + Date.now()));
  },
};

class ParryDeathEncounter {
  constructor(scene) {
    this.scene = scene;
    this.state = "IDLE";
    this.outcome = null;
    this.sounds = [];
    this.onPointer = (pointer) => pointer.rightButtonDown() && this.handleParryPress();
    this.onKeyParry = (ev) => { if (!ev.repeat) this.handleParryPress(); };
    this.onPause = () => this.sounds.forEach((s) => s.isPlaying && s.pause());
    this.onResume = () => this.sounds.forEach((s) => s.isPaused && s.resume());
    scene.events.on("pause", this.onPause);
    scene.events.on("resume", this.onResume);
    scene.events.once("shutdown", () => this.destroy());
  }

  isActive() {
    return this.state !== "IDLE";
  }

  canTrigger() {
    const campaign = SaveManager.campaign;
    return PARRY_DEATH_CONFIG.enabled && this.state === "IDLE" && !this.scene.isDead &&
      !!campaign && !campaign.parryDeathUsed;
  }

  isSpinExit(n) {
    const C = PARRY_DEATH_CONFIG;
    return C.spinExitFrames.includes(((n - 1) % C.spinFrames.length) + 1);
  }

  rollSpinFrames() {
    const C = PARRY_DEATH_CONFIG;
    if (C.forcedSpinFrames !== null && C.forcedSpinFrames !== undefined) return C.forcedSpinFrames;
    const counts = [];
    for (let n = C.spinMinFrames; n <= C.spinMaxFrames; n++) if (this.isSpinExit(n)) counts.push(n);
    const r = (C.rng || Math.random)();
    return counts[Math.min(Math.floor(r * counts.length), counts.length - 1)];
  }

  buildTimeline() {
    const C = PARRY_DEATH_CONFIG;
    const t = [];
    const ms = (own) => (C.frameMs === null ? own : C.frameMs);
    C.spawnMs.concat(C.transitionMs).forEach((own, f) => t.push({ frame: f, ms: ms(own), state: "DEATH_APPROACH" }));
    this.spinCount = this.rollSpinFrames();
    for (let i = 0; i < this.spinCount; i++) {
      t.push({ frame: C.spinFrames[i % C.spinFrames.length] - 1, ms: C.spinFrameMs, state: "DEATH_APPROACH", spin: i + 1 });
    }
    const strikeStart = C.spinFrames[C.spinFrames.length - 1];
    C.strikeMs.forEach((own, i) => {
      const n = i + 1;
      const state = n < 16 ? "DEATH_APPROACH" : n < 21 ? "TELEGRAPH" : n === 21 ? "SINGLE_STRIKE" : "NORMAL_DEATH";
      const time = n === C.strikeMs.length ? Infinity : n === 21 ? C.windowMs : ms(own);
      t.push({ frame: strikeStart + i, ms: time, state });
    });
    return t;
  }

  trigger(source) {
    const scene = this.scene;
    this.state = "DOWNED";
    this.outcome = null;
    this.source = source || null;
    this.elapsedMs = 0;
    this.phaseStart = 0;
    this.timeline = null;
    SaveManager.campaign.parryDeathUsed = true;
    this.persisted = SaveManager.write();
    if (!this.persisted) console.warn("Parry Death used; could not be saved (storage unavailable).");

    if (scene.clearHitstop) scene.clearHitstop();
    if (typeof AudioDirector !== "undefined") AudioDirector.duck(0.25);
    scene.physics.pause();
    scene.attackHitbox.body.enable = false;
    scene.isAttacking = false;
    scene.isRolling = false;
    scene.getEnemySprites().forEach((e) => e.anims && e.anims.pause());
    if (scene.cancelAfterClimb) scene.cancelAfterClimb();
    const p = scene.player;
    ["isRollInvulnerable", "isClimbing", "isVaulting", "isDroppingDown"].forEach((k) => p.setData(k, false));
    p.body.allowGravity = true;
    p.setVelocity(0, 0);
    p.setAngle(0);
    p.clearTint();
    p.setAlpha(1);
    scene.playCollapse();
    this.snapToGround();

    scene.input.on("pointerdown", this.onPointer);
    scene.input.on("pointerdownoutside", this.onPointer);
    scene.input.keyboard.on("keydown-J", this.onKeyParry);
    scene.cameras.main.shake(180, 0.004);
    Sfx.play(scene, "player_hurt");
  }

  snapToGround() {
    const scene = this.scene;
    const p = scene.player;
    const b = p.body;
    for (let dy = 0; dy <= PARRY_DEATH_CONFIG.snapToGroundMaxPx; dy += 2) {
      const hit = scene.physics.overlapRect(b.center.x - 3, b.bottom + dy, 6, 2, false, true)
        .some((h) => h.gameObject && scene.ground.contains(h.gameObject) && !h.gameObject.isRope);
      if (hit) {
        if (dy > 0) scene.tweens.add({ targets: p, y: p.y + dy, duration: Math.min(300, 60 + dy * 2), ease: "Quad.easeIn" });
        this.floorY = b.bottom + dy;
        return;
      }
    }
    this.floorY = b.bottom;
  }

  setPhase(state) {
    this.state = state;
    this.phaseStart = this.elapsedMs;
  }

  update(delta) {
    const C = PARRY_DEATH_CONFIG;
    this.elapsedMs += delta;
    const t = this.elapsedMs - this.phaseStart;
    switch (this.state) {
      case "DOWNED":
        if (t >= C.downedMs) this.startDeath();
        break;
      case "DEATH_APPROACH":
      case "TELEGRAPH":
      case "SINGLE_STRIKE":
        this.advanceFrames(delta);
        break;
      case "PARRY_SUCCESS": {
        const parryMs = GUARD_CONFIG.parryFrameMs.reduce((a, b) => a + b, 0);
        if (t >= parryMs + C.successMs) this.endSuccessFreeze();
        break;
      }
      case "REVIVE":
        if (t >= C.reviveMs) this.finishRevive();
        break;
      case "NORMAL_DEATH":
        this.advanceFrames(delta);
        if (this.step === this.timeline.length - 1 && this.stepMs >= C.failMs) this.finishFail();
        break;
    }
  }

  startDeath() {
    const C = PARRY_DEATH_CONFIG;
    const scene = this.scene;
    const p = scene.player;
    this.timeline = this.buildTimeline();
    this.step = 0;
    this.stepMs = 0;
    this.reaper = scene.add.sprite(p.x + C.offsetX, p.y + C.offsetY, "death_scythe", 0)
      .setDepth(DEATH_CONFIG.dimDepth + 0.6);
    this.track(Sfx.play(scene, "reaper_arrive", 0.9));
    this.setPhase("DEATH_APPROACH");
  }

  advanceFrames(delta) {
    this.stepMs += delta;
    while (this.state !== "PARRY_SUCCESS" && this.stepMs >= this.timeline[this.step].ms) {
      this.stepMs -= this.timeline[this.step].ms;
      this.enterStep(this.step + 1);
    }
  }

  enterStep(i) {
    const scene = this.scene;
    const step = this.timeline[i];
    this.step = i;
    this.reaper.setFrame(step.frame);
    const spin = PARRY_DEATH_CONFIG.spinFrames;
    this.reaper.setDepth(DEATH_CONFIG.dimDepth + (step.frame >= spin[spin.length - 1] ? 2 : 0.6));
    if (step.state === this.state) return;
    if (step.state === "TELEGRAPH") {
      this.track(Sfx.play(scene, "reaper_telegraph"));
      this.setPhase("TELEGRAPH");
    } else if (step.state === "SINGLE_STRIKE") {
      this.track(Sfx.play(scene, "scythe_swing"));
      this.setPhase("SINGLE_STRIKE");
    } else if (step.state === "NORMAL_DEATH") {
      if (this.outcome === null) this.resolve("fail", "late");
      else this.setPhase("NORMAL_DEATH");
    }
  }

  handleParryPress() {
    if (!this.scene.sys.isActive() || this.outcome !== null) return;
    if (this.state === "SINGLE_STRIKE") this.resolve("success");
    else if (PARRY_DEATH_CONFIG.earlyPressFails && (this.state === "DEATH_APPROACH" || this.state === "TELEGRAPH")) {
      this.resolve("fail", "early");
    }
  }

  resolve(outcome, reason) {
    if (this.outcome !== null) return;
    this.outcome = outcome;
    this.failReason = reason || null;
    const scene = this.scene;
    scene.input.off("pointerdown", this.onPointer);
    scene.input.off("pointerdownoutside", this.onPointer);
    scene.input.keyboard.off("keydown-J", this.onKeyParry);
    if (outcome === "success") {
      this.track(Sfx.play(scene, "parry_clang", 0.95));
      this.track(Sfx.play(scene, "parry_death_shatter", 1.0));
      const p = scene.player;
      p.clearTint();
      p.anims.play("parry");
      scene.replaceDimWithCrack();
      this.setPhase("PARRY_SUCCESS");
      return;
    }
    this.track(Sfx.play(scene, "parry_fail"));
    if (this.state === "NORMAL_DEATH" || this.timeline[this.step].state === "NORMAL_DEATH") {
      this.setPhase("NORMAL_DEATH");
      return;
    }
    let exit = Math.max(this.timeline[this.step].spin || 0, 1);
    while (!this.isSpinExit(exit)) exit++;
    const rest = this.timeline.slice(this.step + 1).filter((s) => !s.spin || s.spin <= exit);
    this.timeline = this.timeline.slice(0, this.step + 1).concat(rest);
  }

  showVictoryImage() {
    const C = PARRY_DEATH_CONFIG;
    const scene = this.scene;
    const keys = C.victoryImages;
    const key = keys[Math.floor((C.rng || Math.random)() * keys.length) % keys.length];
    const v = scene.viewport;
    const img = scene.add.image(v.x + v.w / 2, v.y + v.h / 2, key)
      .setScrollFactor(0).setDisplaySize(v.w, v.h).setDepth(DEATH_CONFIG.dimDepth + 0.5);
    img.steady = true;
    this.victoryImage = img;
    this.track(Sfx.play(scene, "parry_death_stomp", 1.0));
    const p = scene.player;
    p.setDepth(DEATH_CONFIG.dimDepth + 1);
    scene.tweens.add({
      targets: img, alpha: 0, delay: C.victoryHoldMs, duration: C.victoryFadeMs,
      onComplete: () => {
        img.destroy();
        if (this.victoryImage === img) this.victoryImage = null;
        p.setDepth(10);
      },
    });
  }

  endSuccessFreeze() {
    const scene = this.scene;
    scene.cameras.main.flash(PARRY_DEATH_CONFIG.successFlashMs, 255, 255, 255);
    scene.cameras.main.shake(PARRY_DEATH_CONFIG.successShakeMs, PARRY_DEATH_CONFIG.successShakeIntensity, true);
    scene.clearDeathDimNow();
    if (this.reaper) this.reaper.destroy();
    this.reaper = null;
    this.showVictoryImage();
    this.startRevive();
  }

  startRevive() {
    const scene = this.scene;
    const p = scene.player;
    p.clearTint();
    p.anims.play("idle", true);
    this.track(Sfx.play(scene, "revive", 0.9));
    this.restoreResources();
    this.setPhase("REVIVE");
  }

  restoreResources() {
    const scene = this.scene;
    const p = scene.player;
    p.setData("hp", Math.round(p.getData("maxHp") * 0.25));
    p.setData("stamina", p.getData("maxStamina"));
    p.setData("staminaRegenDelayUntil", 0);
    if (scene.hpDelayTween) scene.hpDelayTween.stop();
    if (scene.stamDelayTween) scene.stamDelayTween.stop();
    scene.hudDelay.displayWidth = scene.HUD_MAX_WIDTH * 0.25;
    scene.hudStamDelay.displayWidth = scene.HUD_MAX_WIDTH;
  }

  finishRevive() {
    const C = PARRY_DEATH_CONFIG;
    const scene = this.scene;
    const p = scene.player;
    const now = scene.time.now;
    p.setData("hitInvulnerableUntil", now + C.reviveInvulnerableMs);
    p.setData("knockbackUntil", 0);
    if (scene.arrows) scene.arrows.clear(true, true);
    if (scene.sporeClouds) scene.sporeClouds.clear(true, true);
    if (scene.archers) scene.archers.getChildren().forEach((a) => {
      a.setData("arrow", null);
      if (a.getData("state") === "draw") {
        a.setData("state", "idle");
        a.anims.play("archer_idle");
      }
    });
    scene.getEnemySprites().forEach((e) => {
      if (!e.active || e.getData("hp") <= 0) return;
      const near = Math.abs(e.x - p.x) <= C.clearRadiusPx;
      if (e === this.source || near) {
        e.setData("ignorePlayerUntil", now + C.reviveInvulnerableMs + C.calmExtraMs);
        if (e.getData("kind") === "starved") {
          e.setData("nextLungeAt", now + C.reviveInvulnerableMs + C.calmExtraMs);
          if (e.getData("state") === "lunge") {
            e.setData("state", "ground");
            e.anims.play("starved_ground");
          }
        } else if (e.getData("kind") === "rot_carrier") {
          e.setData("nextRuptureAt", now + C.reviveInvulnerableMs + C.calmExtraMs);
          e.setData("state", "patrol");
        } else if (e.getData("kind") === "gut_crawler") {
          e.setData("nextRushAt", now + C.reviveInvulnerableMs + C.calmExtraMs);
          e.setData("state", "cooldown");
          e.anims.play("crawler_idle");
        } else if (!e.getData("kind")) {
          e.setData("state", "recover");
          e.setData("recoverUntil", now + C.reviveInvulnerableMs);
        }
        const away = e.x < p.x ? -1 : 1;
        const b = e.body;
        if (!scene.hasWallBetween(b.center.x, b.center.y, b.center.x + away * 40, b.center.y)) {
          e.setVelocity(away * C.pushbackVelocityX, -120);
        }
      }
      if (e.anims) e.anims.resume();
    });
    const famine = scene.hollowKing;
    if (famine && famine.engaged && !famine.defeated && typeof HollowKingBoss !== "undefined") {
      HollowKingBoss.rest(famine, now, C.reviveInvulnerableMs + C.calmExtraMs);
    }
    p.setVelocity(0, 0);
    p.setAlpha(1);
    p.setAngle(0);
    scene.input.keyboard.resetKeys();
    scene.ignorePointerUntilUp = true;
    scene.physics.resume();
    if (typeof AudioDirector !== "undefined") AudioDirector.unduck();
    this.cleanupVisuals();
    this.state = "IDLE";
  }

  finishFail() {
    const scene = this.scene;
    const r = this.reaper;
    this.reaper = null;
    if (r) {
      scene.tweens.add({ targets: r, alpha: 0, duration: DEATH_CONFIG.toBlackMs, onComplete: () => r.destroy() });
    }
    this.cleanupVisuals();
    this.state = "IDLE";
    if (typeof AudioDirector !== "undefined") AudioDirector.unduck();
    scene.player.setData("hp", 0);
    scene.die({ knightDown: true });
  }

  track(sound) {
    if (sound) this.sounds.push(sound);
  }

  cleanupVisuals() {
    if (this.reaper) {
      const r = this.reaper;
      this.reaper = null;
      this.scene.tweens.add({ targets: r, alpha: 0, duration: 300, onComplete: () => r.destroy() });
    }
  }

  destroy() {
    const scene = this.scene;
    scene.input.off("pointerdown", this.onPointer);
    scene.input.off("pointerdownoutside", this.onPointer);
    scene.input.keyboard.off("keydown-J", this.onKeyParry);
    scene.events.off("pause", this.onPause);
    scene.events.off("resume", this.onResume);
    this.sounds.forEach((s) => {
      if (!s.pendingRemove) {
        s.stop();
        s.destroy();
      }
    });
    this.sounds = [];
    if (typeof AudioDirector !== "undefined") AudioDirector.unduck();
    if (this.reaper && this.reaper.active) this.reaper.destroy();
    this.reaper = null;
    this.state = "IDLE";
  }
}
