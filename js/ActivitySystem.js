// Miniboss arena-gate & combat-lock controller with animated FamineRedesign portcullis gates.
// NPCs, lore plaques, secret caches, and puzzles remain scrapped.
const ActivitySystem = {
  INTERACT_RADIUS: 42,

  setup(scene) {
    ActivitySystem.cleanup(scene);
    const items = [];
    const spawns = scene.activitySpawns || [];
    const hasV2 = scene.textures.exists("famine_v2_props");
    const hasProps = scene.textures.exists("famine_props");

    for (const raw of spawns) {
      if (raw.kind === "key") {
        if (!SaveManager.getFlag(raw.flag)) items.push(ActivitySystem.createKey(scene, raw));
        continue;
      }
      if (raw.kind !== "gate" && raw.kind !== "shortcut") continue;
      const isOpen = ActivitySystem.isGateOpen(raw);
      const item = {
        ...raw,
        state: isOpen ? "solved" : "idle",
        sprite: null,
        accent: null,
        halo: null,
        collider: null,
        gateArt: null,
        rect: new Phaser.Geom.Rectangle(
          raw.x - ActivitySystem.INTERACT_RADIUS,
          raw.floorY - 64,
          ActivitySystem.INTERACT_RADIUS * 2,
          72,
        ),
      };

      const gateSpec = typeof FamineRedesign !== "undefined" ? FamineRedesign.getGateSpec(raw.id) : null;
      if (gateSpec && scene.textures.exists(gateSpec.prefix + "closed")) {
        const { canvas, depths, animation, prefix } = gateSpec;
        item.sprite = scene.add
          .image(raw.x, raw.floorY, prefix + (isOpen ? "open" : "closed"))
          .setOrigin(canvas.originX, canvas.originY)
          .setDepth(depths.leaf);
        const rear = scene.add
          .image(raw.x, raw.floorY, prefix + "rear")
          .setOrigin(canvas.originX, canvas.originY)
          .setDepth(depths.rear);
        const frame = scene.add
          .image(raw.x, raw.floorY, prefix + "fixed")
          .setOrigin(canvas.originX, canvas.originY)
          .setDepth(depths.fixed);
        const left = raw.x - canvas.width * canvas.originX;
        const top = raw.floorY - canvas.height * canvas.originY;
        const geometry = scene.make.graphics({ x: 0, y: 0, add: false });
        geometry.fillRect(left + animation.clip.x, top + animation.clip.y, animation.clip.width, animation.clip.height);
        const mask = geometry.createGeometryMask();
        const moving = scene.add
          .image(left + animation.x, top + animation.y, prefix + "moving")
          .setOrigin(0, 0)
          .setDepth(depths.leaf)
          .setMask(mask)
          .setVisible(false);
        item.gateArt = {
          spec: gateSpec,
          rear,
          frame,
          moving,
          mask,
          geometry,
          closedY: top + animation.y,
          motion: null,
        };
      } else if (hasV2 || hasProps) {
        const key = hasV2 ? "famine_v2_props" : "famine_props";
        const frame = hasV2 ? (raw.frame || "outdoor_iron_gate") : "iron_gate_pillar";
        item.sprite = scene.add.image(raw.x, raw.floorY, key, frame).setOrigin(0.5, 1).setDepth(6);
      }

      const bw = raw.blockWidth || 24;
      const bh = raw.blockHeight || 84;
      const blocker = scene.add.rectangle(raw.x, raw.floorY - bh / 2, bw, bh, 0x000000, 0);
      scene.physics.add.existing(blocker, true);
      blocker.isPlatform = false;
      blocker.isGateBlocker = true;
      scene.ground.add(blocker);
      item.collider = blocker;
      ActivitySystem.applyGateVisual(item, isOpen, false, scene);

      items.push(item);
    }

    scene.activities = items;
    scene._activityState = {
      activeItem: null,
      dialogueOpenFor: null,
      prompt: null,
      panel: null,
      toast: null,
      toastUntil: 0,
      arenaLocks: {},
    };
  },

  // A key lying on the floor (placeholder art drawn here until the owner approves a sprite).
  createKey(scene, raw) {
    if (!scene.textures.exists("cathedral_key")) {
      const tex = scene.textures.createCanvas("cathedral_key", 16, 8);
      const ctx = tex.getContext();
      ctx.fillStyle = "#e4c25a";
      ctx.fillRect(1, 1, 5, 6); // bow
      ctx.fillRect(6, 3, 9, 2); // shaft
      ctx.fillRect(11, 5, 1, 2); // teeth
      ctx.fillRect(13, 5, 2, 2);
      ctx.clearRect(3, 3, 1, 2); // hole in the bow
      tex.refresh();
    }
    const sprite = scene.add.image(raw.x, raw.floorY - 14, "cathedral_key").setDepth(9.8);
    const halo = scene.textures.exists("famine_props")
      ? scene.add.image(raw.x, raw.floorY - 14, "famine_props", "glow_warm")
          .setDepth(9.6).setScale(0.6).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD)
      : null;
    const r = ActivitySystem.INTERACT_RADIUS;
    return { ...raw, state: "idle", sprite, halo, rect: new Phaser.Geom.Rectangle(raw.x - r, raw.floorY - 64, r * 2, 72) };
  },

  applyGateVisual(item, isOpen, playFeedback, scene) {
    const wasClosed = !!(item.collider && item.collider.body && item.collider.body.enable);
    item.state = isOpen ? "solved" : "idle";
    const art = item.gateArt;
    if (art) {
      if (art.motion) {
        art.motion.stop();
        art.motion = null;
      }
      if (art.moving && art.moving.scene) art.moving.setVisible(false);
      if (item.sprite && item.sprite.scene) {
        item.sprite
          .setTexture(art.spec.prefix + (isOpen ? "open" : "closed"))
          .setVisible(true)
          .setAlpha(1)
          .setScale(1, 1)
          .clearTint();
      }
      if (isOpen && wasClosed && playFeedback && scene) {
        if (item.collider && item.collider.body) {
          item.collider.setActive(true);
          item.collider.body.enable = true;
        }
        if (item.sprite && item.sprite.scene) item.sprite.setVisible(false);
        if (art.moving && art.moving.scene) art.moving.setY(art.closedY).setVisible(true);
        art.motion = scene.tweens.add({
          targets: art.moving,
          y: art.closedY - art.spec.animation.travel,
          duration: 460,
          ease: "Sine.InOut",
          onComplete: () => {
            art.motion = null;
            if (art.moving && art.moving.scene) art.moving.setVisible(false);
            if (item.sprite && item.sprite.scene) item.sprite.setVisible(true);
            if (item.collider && item.collider.body) {
              item.collider.body.enable = false;
              item.collider.setActive(false);
            }
          },
        });
      } else if (item.collider && item.collider.body) {
        item.collider.body.enable = !isOpen;
        item.collider.setActive(!isOpen);
      }
    } else {
      if (item.collider && item.collider.body) {
        item.collider.body.enable = !isOpen;
        item.collider.setActive(!isOpen);
      }
      if (item.sprite && item.sprite.scene) {
        if (isOpen) {
          item.sprite.setAlpha(0.26).setScale(1, 0.35).setTint(0x7c9684);
        } else {
          item.sprite.setAlpha(1).setScale(1, 1).clearTint();
        }
      }
    }
    if (playFeedback && isOpen && scene) {
      Sfx.play(scene, "gate_release", 0.78);
      if (typeof BiomeAtmosphere !== "undefined") {
        BiomeAtmosphere.burstSparks(scene, item.x, item.floorY - 26, 0x98f2d8, 10);
      }
      if (scene.shakeCamera) scene.shakeCamera(110, 0.0022);
    }
  },

  isGateOpen(item) {
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.shouldBypassCombatGates()) {
      return true;
    }
    return !item.requiredFlag || SaveManager.getFlag(item.requiredFlag);
  },

  syncGates(scene, playFeedback = true) {
    if (!scene || !scene.activities) return;
    for (const item of scene.activities) {
      if (item.kind !== "gate" && item.kind !== "shortcut") continue;
      const shouldOpen = ActivitySystem.isGateOpen(item);
      const wasOpen = item.state === "solved";
      if (shouldOpen !== wasOpen) {
        ActivitySystem.applyGateVisual(item, shouldOpen, playFeedback && shouldOpen, scene);
      }
    }
    if (typeof BiomeAtmosphere !== "undefined" && BiomeAtmosphere.syncWater) {
      BiomeAtmosphere.syncWater(scene);
    }
  },

  lockArena(scene, arenaId, boundsList = []) {
    if (!scene || !scene._activityState) return;
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isCombatDisabled()) return;
    if (scene._activityState.arenaLocks[arenaId]) return;
    const blockers = boundsList.map((b) => {
      const r = scene.add.rectangle(b.x, b.y, b.w || 16, b.h || 96, 0x000000, 0);
      scene.physics.add.existing(r, true);
      scene.ground.add(r);
      return r;
    });
    scene._activityState.arenaLocks[arenaId] = blockers;
    Sfx.play(scene, "arena_lock", 0.78);
  },

  unlockArena(scene, arenaId) {
    if (!scene || !scene._activityState) return;
    const blockers = scene._activityState.arenaLocks[arenaId];
    if (!blockers) return;
    blockers.forEach((b) => {
      if (scene.ground) scene.ground.remove(b, true, true);
      else if (b.destroy) b.destroy();
    });
    delete scene._activityState.arenaLocks[arenaId];
    Sfx.play(scene, "gate_release", 0.75);
  },

  getOrCreatePromptTexture(scene, text, borderHex = "#a8d672") {
    const key = "act_prompt_" + borderHex + "_" + text;
    if (scene.textures.exists(key)) return key;
    const width = Math.min(360, Math.max(160, text.length * 7 + 26));
    const tex = scene.textures.createCanvas(key, width, 24);
    const ctx = tex.getContext();
    ctx.fillStyle = "rgba(10, 16, 12, 0.90)";
    ctx.fillRect(0, 0, width, 24);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, width - 1, 23);
    ctx.font = "bold 10px monospace";
    ctx.fillStyle = "#e6f2de";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, width / 2, 12);
    tex.refresh();
    return key;
  },

  showBanner(scene, title, lines, accent = "#a8d672") {
    const st = scene._activityState;
    if (!st) return;
    ActivitySystem.hideBanner(scene);
    const vp = scene.viewport || { x: 0, y: 0, w: 512, h: 288 };
    const safeLines = (Array.isArray(lines) ? lines : [String(lines || "")]).slice(0, 3);
    const key = "act_panel_" + title + "_" + safeLines.join("|");
    if (!scene.textures.exists(key)) {
      const w = 420;
      const h = 34 + safeLines.length * 14;
      const tex = scene.textures.createCanvas(key, w, h);
      const ctx = tex.getContext();
      ctx.fillStyle = "rgba(9, 14, 10, 0.93)";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(1, 1, w - 2, h - 2);
      ctx.font = "bold 11px monospace";
      ctx.fillStyle = accent;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(title, 12, 10);
      ctx.font = "10px monospace";
      ctx.fillStyle = "#e6f2de";
      safeLines.forEach((ln, idx) => ctx.fillText(ln, 12, 28 + idx * 14));
      tex.refresh();
    }
    st.panel = scene.add
      .image(vp.x + vp.w / 2, vp.y + vp.h - 14, key)
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(60);
  },

  hideBanner(scene) {
    const st = scene && scene._activityState;
    if (!st) return;
    if (st.panel && st.panel.scene) st.panel.destroy();
    st.panel = null;
    st.dialogueOpenFor = null;
  },

  showToast(scene, title, subtitle, durationMs = 2400) {
    const st = scene._activityState;
    if (!st) return;
    ActivitySystem.showBanner(scene, title, [subtitle], "#8ac4b2");
    st.toastUntil = scene.time.now + durationMs;
  },

  promptForItem(item) {
    if (item.kind === "npc") return `[E] Talk: ${item.name || "Traveler"}`;
    if (item.kind === "lore") return `[E] Read: ${item.name || "Inscription"}`;
    if (item.kind === "secret") {
      if (item.state === "claimed") return `${item.name || "Cache"} (Empty)`;
      if (item.requiredFlag && !SaveManager.getFlag(item.requiredFlag)) {
        return `Sealed: ${item.lockHint || "Defeat the guardian to unseal"}`;
      }
      return `[E] Open: ${item.name || "Supply Cache"}`;
    }
    if (item.kind === "puzzle" || item.kind === "lever") {
      return item.state === "solved" ? `${item.name || "Lever"} (Pulled)` : `[E] Pull: ${item.name || "Lever"}`;
    }
    if (item.kind === "key") return `[E] Take: ${item.name}`;
    if (item.kind === "gate" && item.keyFlag && item.state === "idle" && SaveManager.getFlag(item.keyFlag)) {
      return `[E] Unlock: ${item.name}`;
    }
    if (item.kind === "gate" || item.kind === "shortcut") {
      return item.state === "solved" ? `${item.name || "Gate"} (Open)` : `Locked: ${(!item.keyFlag && item.lockHint) || item.name || "Sealed Gate"}`;
    }
    return `[E] ${item.name || "Interact"}`;
  },

  interact(scene, item) {
    if (!item || !scene) return false;
    const st = scene._activityState;
    if (item.kind === "npc" || item.kind === "lore") {
      if (st.dialogueOpenFor === item.id) {
        ActivitySystem.hideBanner(scene);
        Sfx.play(scene, "ui_move", 0.45);
        return true;
      }
      const lines = item.lines || [item.detail || "..."];
      ActivitySystem.showBanner(scene, item.name || "Inscription", lines, item.kind === "npc" ? "#e4d29a" : "#8ac4b2");
      st.dialogueOpenFor = item.id;
      st.toastUntil = 0;
      Sfx.play(scene, "ui_confirm", 0.55);
      item.state = "active";
      return true;
    }

    if (item.kind === "secret") {
      if (typeof EnvReviewMode !== "undefined" && !EnvReviewMode.canPersistProgress()) {
        Sfx.play(scene, "ui_confirm", 0.5);
        ActivitySystem.showToast(scene, item.name || "Supply Cache", "Exploration mode — cache rewards disabled.", 1800);
        return true;
      }
      if (SaveManager.hasClaimedReward(item.id)) {
        ActivitySystem.showToast(scene, item.name || "Supply Cache", "Already looted.", 1600);
        return true;
      }
      if (item.requiredFlag && !SaveManager.getFlag(item.requiredFlag)) {
        Sfx.play(scene, "parry_fail", 0.45, { cooldownMs: 180 });
        ActivitySystem.showToast(scene, item.name || "Locked Cache", item.lockHint || "Defeat the guardian to unseal.", 2200);
        return true;
      }
      if (!SaveManager.claimReward(item.id)) return true;
      if (item.persistentFlag) SaveManager.setFlag(item.persistentFlag, true);
      item.state = "claimed";
      if (item.sprite) item.sprite.setAlpha(0.55).setTint(0x6d7d6e);
      if (item.halo && item.halo.scene) item.halo.setVisible(false);
      // Supply cache reward: restore full HP and stamina cleanly
      const p = scene.player;
      if (p && p.active) {
        p.setData("hp", p.getData("maxHp") || 100);
        p.setData("stamina", p.getData("maxStamina") || 100);
        p.setData("staminaRegenDelayUntil", 0);
      }
      Sfx.play(scene, "cache_open", 0.78);
      Sfx.play(scene, "secret_reveal", 0.72);
      if (typeof BiomeAtmosphere !== "undefined") {
        BiomeAtmosphere.burstSparks(scene, item.x, item.floorY - 18, 0x98f2d8, 12);
      }
      ActivitySystem.showToast(scene, "Secret Found: " + (item.name || "Cache"), item.rewardText || "Supplies recovered — Health & Stamina restored.", 2600);
      return true;
    }

    if (item.kind === "puzzle" || item.kind === "lever") {
      if (item.state === "solved") {
        ActivitySystem.showToast(scene, item.name || "Lever", "Mechanism already engaged.", 1400);
        return true;
      }
      item.state = "solved";
      if (item.flag) SaveManager.setFlag(item.flag, true);
      if (item.sprite) item.sprite.setTint(0x98f2d8);
      if (item.halo && item.halo.scene) {
        item.halo.setFrame("glow_teal").setAlpha(0.36);
      }
      Sfx.play(scene, "mechanism_click", 0.8);
      Sfx.play(scene, "puzzle_solved", 0.7);
      if (typeof BiomeAtmosphere !== "undefined") {
        BiomeAtmosphere.burstSparks(scene, item.x, item.floorY - 22, 0xffe48a, 10);
      }
      ActivitySystem.syncGates(scene, true);
      ActivitySystem.showToast(scene, item.name || "Mechanism", item.solvedText || "Stone mechanism shifted. Gate unsealed.", 2400);
      return true;
    }

    if (item.kind === "key") {
      // A review session never writes progress.
      if (typeof EnvReviewMode === "undefined" || EnvReviewMode.canPersistProgress()) SaveManager.setFlag(item.flag, true);
      item.state = "solved";
      if (item.sprite) item.sprite.destroy();
      if (item.halo) item.halo.destroy();
      Sfx.play(scene, "cache_open", 0.78);
      ActivitySystem.showToast(scene, item.name + " taken", "It opens the cathedral gate, east of the market.", 3200);
      return true;
    }

    if (item.kind === "gate" && item.keyFlag && item.state === "idle" && SaveManager.getFlag(item.keyFlag)) {
      SaveManager.setFlag(item.requiredFlag, true);
      ActivitySystem.syncGates(scene, true);
      ActivitySystem.showToast(scene, item.name + " unlocked", "The way into the cathedral is open.", 2600);
      return true;
    }

    if (item.kind === "gate" || item.kind === "shortcut") {
      if (item.state === "idle") {
        Sfx.play(scene, "parry_fail", 0.45, { cooldownMs: 180 });
        ActivitySystem.showToast(scene, item.name || "Sealed Gate", item.lockHint || "Defeat the guardian to unseal.", item.keyFlag ? 3200 : 2000);
      }
      return true;
    }
    return false;
  },

  update(scene, time, wantsInteract = false) {
    const st = scene && scene._activityState;
    if (!st || !scene.activities || !scene.player || !scene.player.body) return false;

    if (st.toastUntil > 0 && time >= st.toastUntil) {
      st.toastUntil = 0;
      if (!st.dialogueOpenFor) ActivitySystem.hideBanner(scene);
    }

    const blocked = scene.isDead || scene.isSpawning || scene.isPortalTransitioning ||
      (scene.parryDeath && scene.parryDeath.isActive());

    let nearest = null;
    let bestDist = Infinity;
    if (!blocked) {
      for (const item of scene.activities) {
        if (item.state === "solved") continue;
        if (Phaser.Geom.Intersects.RectangleToRectangle(scene.player.body, item.rect)) {
          const d = Math.abs(scene.player.body.center.x - item.x);
          if (d < bestDist) {
            bestDist = d;
            nearest = item;
          }
        }
      }
    }
    st.activeItem = nearest;

    if (st.dialogueOpenFor && (!nearest || nearest.id !== st.dialogueOpenFor)) {
      ActivitySystem.hideBanner(scene);
    }

    if (nearest) {
      const label = ActivitySystem.promptForItem(nearest);
      const border = nearest.state === "idle" && (nearest.kind === "gate" || nearest.kind === "shortcut" || (nearest.requiredFlag && !SaveManager.getFlag(nearest.requiredFlag)))
        ? "#c97a63"
        : "#a8d672";
      const texKey = ActivitySystem.getOrCreatePromptTexture(scene, label, border);
      if (!st.prompt || !st.prompt.scene) {
        st.prompt = scene.add.image(0, 0, texKey).setDepth(36).setScale(0.54);
      } else if (st.prompt.texture.key !== texKey) {
        st.prompt.setTexture(texKey);
      }
      st.prompt.setPosition(nearest.x, nearest.floorY - 56).setVisible(st.dialogueOpenFor !== nearest.id);

      if (wantsInteract) {
        return ActivitySystem.interact(scene, nearest);
      }
    } else if (st.prompt && st.prompt.scene) {
      st.prompt.setVisible(false);
    }
    return false;
  },

  cleanup(scene) {
    if (!scene) return;
    if (scene._activityState) {
      if (scene._activityState.prompt && scene._activityState.prompt.scene) scene._activityState.prompt.destroy();
      if (scene._activityState.panel && scene._activityState.panel.scene) scene._activityState.panel.destroy();
      for (const list of Object.values(scene._activityState.arenaLocks || {})) {
        list.forEach((b) => b && b.destroy && b.destroy());
      }
      scene._activityState = null;
    }
    if (scene.activities) {
      for (const it of scene.activities) {
        if (it.gateArt) {
          if (it.gateArt.motion) it.gateArt.motion.stop();
          if (it.gateArt.moving && it.gateArt.moving.scene) it.gateArt.moving.destroy();
          if (it.gateArt.mask) it.gateArt.mask.destroy();
          if (it.gateArt.geometry) it.gateArt.geometry.destroy();
          if (it.gateArt.rear && it.gateArt.rear.scene) it.gateArt.rear.destroy();
          if (it.gateArt.frame && it.gateArt.frame.scene) it.gateArt.frame.destroy();
          it.gateArt = null;
        }
        if (it.sprite && it.sprite.scene) it.sprite.destroy();
        if (it.halo && it.halo.scene) it.halo.destroy();
      }
      scene.activities = [];
    }
  },
};
