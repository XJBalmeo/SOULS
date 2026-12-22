const GUARD_CONFIG = {
  parryFrameMs: [13, 13, 13, 13, 20, 13, 12, 11, 12, 11, 12, 11, 29, 52, 12, 10, 10, 29, 29],
  tapMs: 200,
  parryWindowMs: 200,
  parryCooldownMs: 400,
  blockHpDamageTaken: 0.15,
  blockStaminaCost: 1,
  blockInvulnerableMs: 400,
  guardBreakMs: 1500,
  stunMs: 1500,
  stunPushX: 140,
  stunPushUp: 120,
  stunFlashMs: 100,
  stunFrame: {
    rat: ["rat_death", 1],
    starved: ["starved_hurt", 5],
    crow: ["crow_hurt", 6],
    gut_crawler: ["crawler_hurt", 3],
    rot_carrier: ["rot_hurt", 1],
  },
  deflectSpeedMult: 1.2,
  deflectDamage: 1,
};

const Guard = {
  createAnims(scene) {
    const C = GUARD_CONFIG;
    scene.createAnimOnce({
      key: "parry",
      frames: C.parryFrameMs.map((duration, frame) => ({ key: "hero_parry", frame, duration })),
      repeat: 0,
    });
    scene.createAnimOnce({ key: "block", frames: [{ key: "hero_parry", frame: 0 }], repeat: 0 });
  },

  setup(scene) {
    Guard.createAnims(scene);
    scene.guard = { state: "none", windowUntil: 0, lastParryAt: -Infinity, deflects: 0, brokenUntil: 0 };
    let brokenLeft = 0;
    const onPause = () => {
      brokenLeft = Math.max(0, scene.guard.brokenUntil - scene.time.now);
    };
    const onResume = () => {
      if (brokenLeft > 0) scene.guard.brokenUntil = scene.game.loop.time + brokenLeft;
    };
    scene.events.on("pause", onPause);
    scene.events.on("resume", onResume);
    let pressedAt = -Infinity;
    const onDown = (pointer) => {
      if (pointer.button === 2) pressedAt = scene.time.now;
    };
    const onUp = (pointer) => {
      if (pointer.button !== 2) return;
      if (scene.time.now - pressedAt <= GUARD_CONFIG.tapMs) Guard.press(scene);
      pressedAt = -Infinity;
    };
    let keyPressedAt = -Infinity;
    const onKeyDown = (ev) => {
      if (!ev.repeat) keyPressedAt = scene.time.now;
    };
    const onKeyUp = () => {
      if (keyPressedAt > -Infinity && scene.time.now - keyPressedAt <= GUARD_CONFIG.tapMs) Guard.press(scene);
      keyPressedAt = -Infinity;
    };
    scene.input.keyboard.on("keydown-J", onKeyDown);
    scene.input.keyboard.on("keyup-J", onKeyUp);
    scene.input.on("pointerdown", onDown);
    scene.input.on("pointerdownoutside", onDown);
    scene.input.on("pointerup", onUp);
    scene.input.on("pointerupoutside", onUp);
    scene.events.once("shutdown", () => {
      scene.events.off("pause", onPause);
      scene.events.off("resume", onResume);
      scene.input.keyboard.off("keydown-J", onKeyDown);
      scene.input.keyboard.off("keyup-J", onKeyUp);
      scene.input.off("pointerdown", onDown);
      scene.input.off("pointerdownoutside", onDown);
      scene.input.off("pointerup", onUp);
      scene.input.off("pointerupoutside", onUp);
    });
  },

  canGuard(scene) {
    const p = scene.player;
    const hurtPlaying = p.anims.isPlaying && p.anims.currentAnim?.key === "hurt";
    return !scene.isDead && !scene.isSpawning && !(scene.parryDeath && scene.parryDeath.isActive()) &&
      !Guard.isBroken(scene) && !scene.isAttacking && !scene.isRolling && !hurtPlaying &&
      !p.getData("isClimbing") && !p.getData("isVaulting") &&
      scene.time.now >= (p.getData("knockbackUntil") || 0);
  },

  press(scene) {
    const g = scene.guard;
    const now = scene.time.now;
    if (!g || !Guard.canGuard(scene)) return;
    if (now - g.lastParryAt < GUARD_CONFIG.parryCooldownMs) return;
    g.lastParryAt = now;
    g.windowUntil = now + GUARD_CONFIG.parryWindowMs;
    g.state = "parry";
    scene.player.anims.play("parry");
  },

  update(scene) {
    const g = scene.guard;
    const p = scene.player;
    const held = scene.input.activePointer.rightButtonDown() || scene.keys.guardAlt.isDown;
    const can = Guard.canGuard(scene);
    if (g.state === "parry") {
      const swinging = p.anims.isPlaying && p.anims.currentAnim?.key === "parry";
      if (!can) g.state = "none";
      else if (!swinging) g.state = held ? "block" : "none";
    } else {
      g.state = held && can ? "block" : "none";
    }
    if (g.state === "block" && p.anims.currentAnim?.key !== "block") p.anims.play("block");
    return g.state;
  },

  isGuarding(scene) {
    return !!scene.guard && scene.guard.state !== "none";
  },

  facesAttacker(scene, dir) {
    const facing = scene.player.flipX ? -1 : 1;
    return facing === -dir;
  },

  inParryWindow(scene) {
    const g = scene.guard;
    return !!g && g.state === "parry" && scene.time.now < g.windowUntil;
  },

  isBoss(source) {
    const kind = source && source.getData ? source.getData("kind") : null;
    return kind === "boss" || kind === "miniboss";
  },

  intercept(scene, dir, source) {
    if (!Guard.isGuarding(scene) || !Guard.facesAttacker(scene, dir)) return null;
    if (!Guard.isBoss(source) && Guard.inParryWindow(scene)) {
      if (source && source.getData && source.body && source.getData("hp") > 0) Guard.stun(scene, source);
      Guard.parryFeedback(scene);
      return "parry";
    }
    return Guard.isBroken(scene) ? null : "block";
  },

  blockedHpDamage(damage) {
    return damage >= 1 ? Math.max(1, Math.round(damage * GUARD_CONFIG.blockHpDamageTaken)) : 0;
  },

  payBlock(scene, damage) {
    scene.consumeStamina(Math.max(1, Math.round(damage * GUARD_CONFIG.blockStaminaCost)));
    if (scene.player.getData("stamina") <= 0) Guard.breakGuard(scene);
  },

  isBroken(scene) {
    return !!scene.guard && scene.time.now < scene.guard.brokenUntil;
  },

  breakGuard(scene) {
    const g = scene.guard;
    g.brokenUntil = scene.time.now + GUARD_CONFIG.guardBreakMs;
    g.state = "none";
    g.windowUntil = 0;
    Sfx.play(scene, "parry_fail", 0.8);
  },

  lockInput(scene) {
    if (!Guard.isBroken(scene)) return null;
    scene.clearInputBuffers();
    scene.interactQueued = false;
    const keys = [...new Set([...Object.values(scene.keys), ...Object.values(scene.cursors)])];
    const held = keys.filter((key) => key.isDown);
    keys.forEach((key) => {
      key.isDown = false;
      key._justDown = false;
    });
    return () => held.forEach((key) => {
      key.isDown = true;
    });
  },

  parryFeedback(scene) {
    Sfx.play(scene, "parry_clang", 0.9);
    const p = scene.player;
    if (scene.triggerHitstop && typeof FEEL_CONFIG !== "undefined") {
      scene.triggerHitstop(FEEL_CONFIG.hitstopParryMs);
    }
    const shakeInt = typeof FEEL_CONFIG !== "undefined" ? FEEL_CONFIG.shakeParryIntensity : 0.003;
    if (scene.shakeCamera) scene.shakeCamera(90, shakeInt);
    else scene.cameras.main.shake(90, shakeInt);
    p.setTintFill(0xffffff);
    scene.time.delayedCall(60, () => p.active && p.clearTint());
  },

  stun(scene, enemy) {
    const C = GUARD_CONFIG;
    const away = enemy.x < scene.player.x ? -1 : 1;
    enemy.setData({ state: "stunned", stunnedUntil: scene.time.now + C.stunMs });
    if (enemy.anims) enemy.anims.stop();
    const [key, frame] = C.stunFrame[enemy.getData("kind") || "rat"];
    enemy.setTexture(key, frame);
    enemy.setVelocity(away * C.stunPushX, -C.stunPushUp);
    enemy.setTintFill(0xffffff);
    scene.time.delayedCall(C.stunFlashMs, () => enemy.active && enemy.clearTint());
  },

  isStunned(enemy, time) {
    return enemy.getData("state") === "stunned" && time < enemy.getData("stunnedUntil");
  },

  endStun(enemy) {
    enemy.clearTint();
    enemy.setData("stunnedUntil", 0);
    if (!enemy.getData("kind")) enemy.setTexture("rat_walk", 0);
  },

  deflectArrow(scene, arrow, dir) {
    if (!Guard.inParryWindow(scene) || !Guard.facesAttacker(scene, dir)) return false;
    const g = scene.guard;
    arrow.setVelocityX(-arrow.body.velocity.x * GUARD_CONFIG.deflectSpeedMult);
    arrow.setFlipX(!arrow.flipX);
    arrow.setData({ deflected: true, startX: arrow.x, hitKey: "deflect-" + (++g.deflects) });
    Guard.parryFeedback(scene);
    return true;
  },

  updateDeflected(scene) {
    if (!scene.arrows) return;
    scene.arrows.getChildren().slice().forEach((arrow) => {
      if (!arrow.active || !arrow.getData("deflected")) return;
      const hit = scene.getEnemySprites().find((e) => e.getData("hp") > 0 && e.body &&
        Phaser.Geom.Intersects.RectangleToRectangle(arrow.body, e.body));
      if (!hit) return;
      scene.damageEnemy(hit, GUARD_CONFIG.deflectDamage, arrow.getData("hitKey"));
      Sfx.play(scene, "arrow_hit", 0.8);
      arrow.destroy();
    });
  },
};
