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
        let rim = null;
        if (gateSpec.rimRight) {
          rim = scene.add
            .image(raw.x, raw.floorY, prefix + "fixed")
            .setOrigin(canvas.originX, canvas.originY)
            .setDepth(depths.rim)
            .setCrop(0, 0, gateSpec.rimRight, canvas.height);
          frame.setCrop(gateSpec.rimRight, 0, canvas.width - gateSpec.rimRight, canvas.height);
        }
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
        // FRONT stands on the floor like the gate canvas, but is taller: the east wall goes up to the top of the room.
        const addFront = (depth) => scene.add.image(left, raw.floorY, prefix + "front").setOrigin(0, 1).setDepth(depth);
        const hasFront = gateSpec.layers.front && scene.textures.exists(prefix + "front");
        // The same picture twice: the gate canvas's part behind the actors, and the wall east of the opening over
        // them and the fog, open or closed.
        const frontUpper = hasFront ? addFront(depths.frontUpper) : null;
        if (frontUpper) frontUpper.setCrop(0, frontUpper.height - canvas.height, frontUpper.width, canvas.height);
        const front = hasFront ? addFront(depths.front) : null;
        if (front) front.setCrop(gateSpec.frontLeft, 0, front.width - gateSpec.frontLeft, front.height);
        for (const dx of [0, ...(gateSpec.ceilingTwins || [])]) {
          for (const [x0, x1, bottom] of gateSpec.ceiling || []) {
            const h = bottom - gateSpec.ceilingTop;
            const block = scene.add.rectangle(left + dx + (x0 + x1) / 2, top + gateSpec.ceilingTop + h / 2, x1 - x0, h, 0x000000, 0);
            scene.physics.add.existing(block, true);
            block.isPlatform = false;
            scene.ground.add(block);
          }
        }
        // The west half of the same picture belongs to the room's other arch and stays as it is.
        let wall = null;
        const painted = gateSpec.wall && scene.children.list.find((o) => o.texture && o.texture.key === gateSpec.wall);
        if (painted) {
          const half = painted.width / 2;
          wall = scene.add.image(painted.x, painted.y, gateSpec.wall).setOrigin(0, 0).setDepth(depths.wall)
            .setCrop(half, 0, half, painted.height);
          painted.setCrop(0, 0, half, painted.height);
        }
        item.gateArt = {
          wall,
          front,
          frontUpper,
          spec: gateSpec,
          rear,
          frame,
          rim,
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
    // Room 4: the owner's painted 16x7 key lies on the kneeling statue's hands (statue art px (12,26) = room px (1407,150) before the 2026-12-20 nudge of 3 px left, 4 px down, then 5 px right (net 2 px right of the original, 4 px down);
    // the pickup column is room px x 1480, floor 272), just above DRESSING (-2). Everywhere else: the placeholder.
    const statueKey = "famine_redesign_" + (raw.template || raw.roomId) + "_key_statue_key";
    const onStatue = scene.textures.exists(statueKey);
    const sprite = onStatue
      ? scene.add.image(raw.x - 71, raw.floorY - 118, statueKey).setOrigin(0, 0).setDepth(-1.9)
      : scene.add.image(raw.x, raw.floorY - 14, "cathedral_key").setDepth(9.8);
    const halo = !onStatue && scene.textures.exists("famine_props")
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
      if (art.frontUpper && art.frontUpper.scene) art.frontUpper.setVisible(isOpen);
      // Opening after a trap, it stays over him until the lift is done.
      const lifting = isOpen && wasClosed && playFeedback && scene;
      if (!lifting) ActivitySystem.setTrapLayers(item, false);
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
        const anim = art.spec.animation;
        const done = () => {
          art.motion = null;
          ActivitySystem.setTrapLayers(item, false);
          if (art.moving && art.moving.scene) art.moving.setVisible(false);
          if (item.sprite && item.sprite.scene) item.sprite.setVisible(true);
          if (item.collider && item.collider.body) {
            item.collider.body.enable = false;
            item.collider.setActive(false);
          }
        };
        if (anim.shake && typeof ArenaWall !== "undefined") {
          const restX = art.moving.x;
          art.motion = ArenaWall.lift(scene, item.id.split(":")[0], item.x + 4, item.floorY, anim.delay || 0, anim.duration,
            (f, jitter) => art.moving.setPosition(restX + jitter, art.closedY - Math.round(anim.travel * f)),
            () => { art.moving.setX(restX); done(); });
        } else {
          if (anim.dust && typeof ArenaWall !== "undefined") {
            ArenaWall.dustFall(scene, anim.dust, item.x, item.floorY, anim.duration, anim.travel, art.raised ? art.spec.trap.dust : undefined);
          }
          art.motion = scene.tweens.add({
            targets: art.moving,
            y: art.closedY - anim.travel,
            delay: anim.delay || 0,
            duration: anim.duration || 460,
            ease: "Sine.InOut",
            onComplete: done,
          });
        }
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
      Sfx.play(scene, item.keyFlag ? "gate_cathedral_unseal" : "gate_release", 0.82);
      // A shaking gate brings its own small shakes, one per jolt.
      if (scene.shakeCamera && !(art && (art.spec.animation.shake || art.spec.trap))) scene.shakeCamera(110, 0.0022);
    }
  },

  // While it holds him the gate's pieces are over the actors and its blocker ends at the trap face.
  setTrapLayers(item, raised) {
    const art = item.gateArt;
    if (!art || !art.spec.trap || !!art.raised === raised) return;
    art.raised = raised;
    const { depths, trap } = art.spec;
    for (const [img, part] of [[item.sprite, "leaf"], [art.moving, "leaf"], [art.frame, "fixed"], [art.wall, "wall"]]) {
      if (img && img.scene) img.setDepth(raised ? trap[part] : depths[part]);
    }
    const block = item.collider;
    if (!block || !block.body) return;
    const half = (item.blockWidth || 24) / 2;
    const right = raised ? trap.faceX : half;
    block.setSize(half + right, block.height);
    block.setPosition(item.x + (right - half) / 2, block.y);
    block.body.updateFromGameObject();
  },

  // A gate with a trapRoom drops shut once the hero is wholly inside that room, and opens again when the boss is
  // dead. Nothing is saved: a death or a reload builds the gate afresh from its flags, so it is open again.
  updateTrap(scene, item) {
    const p = scene.player.body;
    // No living boss (dead, or combat switched off) means no trap: nothing could ever let him out.
    const fight = !!scene.hollowKing && !scene.hollowKing.defeated;
    if (item.state === "trapped") {
      // West of it while shut can only be a warp: open it at once.
      if (!fight || p.center.x < item.x) ActivitySystem.applyGateVisual(item, true, !fight, scene);
      return;
    }
    if (!fight || item.state !== "solved" || scene.isDead || scene.isSpawning || scene.isPortalTransitioning) return;
    const room = (scene.roomEntries || []).find((e) => e.template === item.trapRoom);
    if (!room || p.left < Math.max(room.minX, item.collider.body.right + 8, item.x + ((item.gateArt && item.gateArt.spec.trap && item.gateArt.spec.trap.faceX) || 0) + 2) || p.right > room.maxX ||
      p.bottom < room.minY || p.bottom > room.maxY) return;

    ActivitySystem.applyGateVisual(item, false, false, scene); // solid from this frame on
    item.state = "trapped";
    Sfx.play(scene, "arena_lock", 0.78);
    const art = item.gateArt;
    if (!art) return;
    const anim = art.spec.animation;
    ActivitySystem.setTrapLayers(item, true);
    item.sprite.setVisible(false);
    art.moving.setY(art.closedY - anim.travel).setVisible(true);
    art.motion = scene.tweens.add({
      targets: art.moving,
      y: art.closedY,
      duration: 170,
      ease: "Quad.In",
      onComplete: () => {
        art.motion = null;
        art.moving.setVisible(false);
        item.sprite.setVisible(true);
        Sfx.play(scene, "gate_cathedral_slam", 0.92);
        if (typeof ArenaWall !== "undefined") ArenaWall.slam(scene, anim.dust, item.x + 4, item.floorY, art.spec.trap && art.spec.trap.dust);
      },
    });
  },

  isGateOpen(item) {
    if (item.state === "trapped") return false;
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
    return UITheme.cardKey(scene, key, { title: text, minWidth: 60, maxWidth: 420 });
  },

  showBanner(scene, title, lines) {
    const st = scene._activityState;
    if (!st) return;
    ActivitySystem.hideBanner(scene);
    const vp = scene.viewport || { x: 0, y: 0, w: 512, h: 288 };
    const safeLines = (Array.isArray(lines) ? lines : [String(lines || "")]).slice(0, 3);
    const key = "act_panel_" + title + "_" + safeLines.join("|");
    UITheme.cardKey(scene, key, { title, lines: safeLines, minWidth: 200 });
    // A boss bar holds the bottom of the screen; the panel then sits above it.
    const barUp = [scene._hkHud, scene._minibossHud].some((hud) => hud && hud.container.visible);
    st.panel = scene.add
      .image(vp.x + vp.w / 2, vp.y + vp.h - (barUp ? 48 : 14), key)
      .setOrigin(0.5, 1)
      .setScale(0.8)
      .setScrollFactor(0)
      .setDepth(60);
    st.panel.steady = true;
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
    ActivitySystem.showBanner(scene, title, subtitle ? [subtitle] : []);
    st.toastUntil = scene.time.now + durationMs;
  },

  // In-world labels are just the name (owner 2026-12-18): no verbs. Only a locked thing says so.
  // A gate with no key (it rises when its miniboss dies) has no label at all.
  promptForItem(item) {
    if (item.kind === "gate" || item.kind === "shortcut") {
      if (!item.keyFlag) return "";
      const locked = item.state !== "solved" && !SaveManager.getFlag(item.keyFlag);
      return locked ? `Locked: ${item.name}` : item.name;
    }
    if (item.kind === "secret" && item.state !== "claimed" && item.requiredFlag && !SaveManager.getFlag(item.requiredFlag)) {
      return `Locked: ${item.name || "Supply Cache"}`;
    }
    const names = { npc: "Traveler", lore: "Inscription", secret: "Supply Cache", puzzle: "Lever", lever: "Lever" };
    return item.name || names[item.kind] || "";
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
      ActivitySystem.showBanner(scene, item.name || "Inscription", lines);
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
      ActivitySystem.showToast(scene, item.name || "Supply Cache", item.rewardText || "Supplies recovered — Health & Stamina restored.", 2600);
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
      Sfx.play(scene, "key_pickup", 0.96);
      ActivitySystem.showToast(scene, item.name, "", 2200);
      return true;
    }

    if (item.kind === "gate" && item.keyFlag && item.state === "idle" && SaveManager.getFlag(item.keyFlag)) {
      SaveManager.setFlag(item.requiredFlag, true);
      ActivitySystem.syncGates(scene, true);
      ActivitySystem.showToast(scene, item.name, "", 2200);
      return true;
    }

    if (item.kind === "gate" || item.kind === "shortcut") {
      if (item.state === "idle" && item.keyFlag) {
        Sfx.play(scene, "gate_locked_rattle", 0.82, { cooldownMs: 220 });
        ActivitySystem.showToast(scene, ActivitySystem.promptForItem(item), "", 2200);
      }
      return true;
    }
    return false;
  },

  update(scene, time, wantsInteract = false) {
    const st = scene && scene._activityState;
    if (!st || !scene.activities || !scene.player || !scene.player.body) return false;
    for (const item of scene.activities) if (item.trapRoom) ActivitySystem.updateTrap(scene, item);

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
      const border = (nearest.state === "idle" || nearest.state === "trapped") && (nearest.kind === "gate" || nearest.kind === "shortcut" || (nearest.requiredFlag && !SaveManager.getFlag(nearest.requiredFlag)))
        ? "#c97a63"
        : "#a8d672";
      const texKey = ActivitySystem.getOrCreatePromptTexture(scene, label, border);
      if (!st.prompt || !st.prompt.scene) {
        st.prompt = scene.add.image(0, 0, texKey).setDepth(36).setScale(0.8);
      } else if (st.prompt.texture.key !== texKey) {
        st.prompt.setTexture(texKey);
      }
      st.prompt.setPosition(nearest.x, nearest.floorY - 56).setVisible(!!label && st.dialogueOpenFor !== nearest.id);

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
          if (it.gateArt.rim && it.gateArt.rim.scene) it.gateArt.rim.destroy();
          if (it.gateArt.wall && it.gateArt.wall.scene) it.gateArt.wall.destroy();
          for (const img of [it.gateArt.front, it.gateArt.frontUpper]) if (img && img.scene) img.destroy();
          it.gateArt = null;
        }
        if (it.sprite && it.sprite.scene) it.sprite.destroy();
        if (it.halo && it.halo.scene) it.halo.destroy();
      }
      scene.activities = [];
    }
  },
};
