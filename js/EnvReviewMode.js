// Development-only Enemy-Free Environmental Review Mode (?review=1[&room=<id>]).
// Strictly isolated: never runs unless ?review=1 is present in window.location.search,
// never reads or writes localStorage saves, and restores normal behavior cleanly when absent.
const EnvReviewMode = {
  MIN_ZOOM: 0.7,
  _enabled: null,
  _state: {
    enemiesEnabled: false,
    godMode: true,
    infiniteStamina: true,
    collisionOverlay: false,
    traversalOverlay: false,
    freeCam: false,
    zoom: 2.5,
    hudHidden: false,
    folded: false,
  },
  _bar: null,
  _gfx: null,
  _colGfx: null,

  isEnabled() {
    if (this._enabled === null) {
      const qs = new URLSearchParams(window.location.search);
      this._enabled = qs.get("review") === "1";
    }
    return this._enabled;
  },

  initialRoomParam() {
    const qs = new URLSearchParams(window.location.search);
    return qs.get("room") || null;
  },

  // Isolated in-memory campaign that never reads or overwrites souls.save.v1
  isCombatEnabled() {
    return !this.isEnabled() || !!this._state.enemiesEnabled;
  },

  isCombatDisabled() {
    return this.isEnabled() && !this._state.enemiesEnabled;
  },

  shouldBypassCombatGates() {
    return this.isCombatDisabled();
  },

  canPersistProgress() {
    return !this.isEnabled();
  },

  bootReviewSession() {
    if (!this.isEnabled() || typeof SaveManager === "undefined") return;
    SaveManager.persistent = false;
    SaveManager.write = () => false;
    SaveManager.inspect = () => ({ status: "ok", data: SaveManager.campaign });
    SaveManager.startNewCampaign = () => SaveManager.campaign;
    SaveManager.continueCampaign = () => true;
    SaveManager.completeChapter = () => false;
    SaveManager.campaign = {
      version: SaveManager.VERSION,
      campaignId: "env-review-session",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      chapter: "famine",
      completedChapters: [],
      parryDeathUsed: false,
      chapters: {
        famine: {
          seed: 101,
          rooms: null,
          checkpointId: "famine-start",
          flags: {},
          claimedRewards: {},
          visitedRooms: [],
        },
      },
    };
  },

  setupScene(scene) {
    if (!this.isEnabled()) return;
    scene.devGodMode = this._state.godMode;
    scene.devInfiniteStamina = this._state.infiniteStamina;
    scene.reviewCameraRoom = null;
    this._state.freeCam = false;
    scene.cameras.main.setZoom(this._state.zoom);
    scene.setHitboxDebug(this._state.collisionOverlay);

    this._gfx = scene.add.graphics().setDepth(990);
    this._colGfx = scene.add.graphics().setDepth(985);
    this.setEnemiesEnabled(scene, this._state.enemiesEnabled);
    this.redrawTraversalOverlay(scene);
    this.redrawCollisionOverlay(scene);
    this.buildToolbar(scene);

    const shortcuts = {
      F2: "rev-fold", KeyH: "rev-hide", KeyR: "rev-restart",
      KeyG: "rev-god", KeyI: "rev-stamina", KeyF: "rev-freecam", KeyT: "rev-warp",
      BracketLeft: "rev-prev", BracketRight: "rev-next",
    };
    const onKey = event => {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      const id = shortcuts[event.code];
      if (!id || event.target?.tagName === "SELECT") return;
      event.preventDefault();
      this._bar.querySelector("#" + id).click();
    };
    scene.input.keyboard.on("keydown", onKey);
    scene.events.once("shutdown", () => {
      scene.input.keyboard.off("keydown", onKey);
      this._bar?.remove();
      this._bar = null;
      scene.reviewCameraRoom = null;
    });

    // Jump to restarted room (e.g. after Enemies toggle) or ?room=<roomId> URL param
    const initRoom = this._pendingRoom || this.initialRoomParam();
    this._pendingRoom = null;
    if (initRoom) {
      this.teleportToRoom(scene, initRoom);
    }
  },

  toggleCombat(scene, enabled) {
    this._state.enemiesEnabled = !!enabled;
    this._pendingRoom = (scene.currentRoomEntry && scene.currentRoomEntry.template) || null;
    if (scene && scene.scene) {
      scene.scene.restart();
    }
  },

  setEnemiesEnabled(scene, enabled) {
    this._state.enemiesEnabled = !!enabled;
    const groups = [scene.rats, scene.archers, scene.starved, scene.crows, scene.rotCarriers, scene.gutCrawlers];
    for (const grp of groups) {
      if (!grp) continue;
      for (const e of grp.getChildren()) {
        if (!e) continue;
        e.setVisible(this._state.enemiesEnabled);
        e.setActive(this._state.enemiesEnabled);
        if (e.body) e.body.enable = this._state.enemiesEnabled;
        if (e.hpBar && e.hpBar.setVisible) e.hpBar.setVisible(this._state.enemiesEnabled);
        const bar = e.getData && e.getData("hpBar");
        if (bar && bar.setVisible) bar.setVisible(this._state.enemiesEnabled);
        if (e.getData && e.getData("barContainer")) {
          e.getData("barContainer").setVisible(this._state.enemiesEnabled);
        }
      }
    }
    if (scene.arrows) {
      for (const a of scene.arrows.getChildren()) {
        if (a) a.setVisible(this._state.enemiesEnabled).setActive(this._state.enemiesEnabled);
      }
    }
    if (scene.sporeClouds) {
      for (const c of scene.sporeClouds.getChildren()) {
        if (c) c.setVisible(this._state.enemiesEnabled);
      }
    }
  },

  findRoomEntry(scene, templateId) {
    if (!scene.roomEntries) return null;
    return scene.roomEntries.find((r) => r.template === templateId) || null;
  },

  teleportToRoom(scene, templateId, point = null) {
    const entry = this.findRoomEntry(scene, templateId);
    if (!entry || !scene.player || !scene.player.body) return false;
    // Reattaching the camera moves its live midPoint. Save the landing point first.
    if (point) point = { x: point.x, y: point.y };
    this.setFreeCam(scene, false);
    const freeChk = document.getElementById("rev-freecam");
    if (freeChk) freeChk.checked = false;

    scene.isPortalTransitioning = false;
    scene.currentWing = entry.wing || "main";
    scene.applyWingCameraBounds(scene.currentWing);

    // Ground the knight safely near entry floor, sweeping horizontally if entry is over a pit
    const blocks = (scene.ground ? scene.ground.getChildren() : []).filter((b) => b && b.body && !b.isRope && !b.isPlatform);
    const allWalkable = (scene.ground ? scene.ground.getChildren() : []).filter((b) => b && b.body && !b.isRope);
    const hitsSolid = (wx, wy) =>
      blocks.some((b) => wx >= b.body.left && wx <= b.body.right && wy >= b.body.top && wy <= b.body.bottom);
    const desiredFloor = point?.y ?? entry.floorY;
    const findSafeFloorAt = (wx) => {
      const cands = allWalkable
        .filter(
          (b) =>
            b.body.left + 2 <= wx &&
            b.body.right - 2 >= wx &&
            b.body.top >= entry.minY + 32 &&
            b.body.top <= entry.maxY - 16 &&
            [-10, 0, 10].every(dx => [8, 24, 40, 49].every(dy => !hitsSolid(wx + dx, b.body.top - dy))),
        )
        .sort((a, b) => Math.abs(a.body.top - desiredFloor) - Math.abs(b.body.top - desiredFloor));
      return cands.length > 0 ? cands[0].body.top : null;
    };

    const baseTargetX = point
      ? Phaser.Math.Clamp(Math.floor(point.x / 16) * 16 + 8, entry.minX + 40, entry.maxX - 40)
      : entry.x || entry.minX + 112;
    let targetX = baseTargetX;
    let floorY = findSafeFloorAt(baseTargetX);
    if (floorY === null) {
      const minSafe = entry.minX + 40;
      const maxSafe = entry.maxX - 40;
      for (let d = 16; baseTargetX - d >= minSafe || baseTargetX + d <= maxSafe; d += 16) {
        if (baseTargetX + d <= maxSafe) {
          const fy = findSafeFloorAt(baseTargetX + d);
          if (fy !== null) { targetX = baseTargetX + d; floorY = fy; break; }
        }
        if (baseTargetX - d >= minSafe) {
          const fy = findSafeFloorAt(baseTargetX - d);
          if (fy !== null) { targetX = baseTargetX - d; floorY = fy; break; }
        }
      }
    }
    if (floorY === null && point) return this.teleportToRoom(scene, templateId);
    if (floorY === null) floorY = entry.floorY || (entry.minY + entry.maxY) * 0.5;

    scene.player.body.reset(targetX, floorY - 50);
    scene.clearInputBuffers();
    scene.player.setVelocity(0, 0);
    scene.player.setData("isClimbing", false);
    scene.player.body.allowGravity = true;
    scene.cameras.main.startFollow(scene.player, true, 0.14, 0.14);
    scene.cameras.main.centerOn(targetX, floorY - 56);
    scene.currentRoomEntry = entry;
    if (typeof WorldMapHUD !== "undefined") WorldMapHUD.onRoomChanged(scene, entry);
    this.redrawTraversalOverlay(scene);
    this.redrawCollisionOverlay(scene);
    const sel = document.getElementById("rev-room-select");
    if (sel) sel.value = templateId;
    return true;
  },

  stepRoom(scene, deltaIdx) {
    if (!scene.roomEntries || !scene.roomEntries.length) return;
    const curId = (scene.reviewCameraRoom || scene.currentRoomEntry || scene.roomEntries[0]).template;
    const idx = Math.max(0, scene.roomEntries.findIndex((r) => r.template === curId));
    const next = scene.roomEntries[(idx + deltaIdx + scene.roomEntries.length) % scene.roomEntries.length];
    this.teleportToRoom(scene, next.template);
  },

  redrawCollisionOverlay(scene) {
    if (!this._colGfx) return;
    this._colGfx.clear();
    if (!this._state.collisionOverlay || !scene.roomEntries) return;

    const g = this._colGfx;
    const colors = {
      1: [0xe05a47, 0.24, 0.72], // Solid walls/floors
      2: [0x4cc9f0, 0.28, 0.80], // One-way platform
      3: [0x5ce67a, 0.28, 0.80], // Climbable rope/ladder
    };
    for (const entry of scene.roomEntries) {
      const cl = entry.collisionLayer;
      if (!cl || !Array.isArray(cl.intGridCsv) || !cl.__cWid) continue;
      const cw = cl.__cWid;
      const ch = Math.floor(cl.intGridCsv.length / cw);
      // Draw merged 2D solid rectangles so adjacent wall bricks display as one singular collider
      const visSolid = new Uint8Array(cw * ch);
      for (let r = 0; r < ch; r++) {
        for (let c = 0; c < cw; c++) {
          const idx = r * cw + c;
          if (cl.intGridCsv[idx] !== 1 || visSolid[idx]) continue;
          let cEnd = c + 1;
          while (cEnd < cw && cl.intGridCsv[r * cw + cEnd] === 1 && !visSolid[r * cw + cEnd]) cEnd++;
          let rEnd = r + 1;
          while (rEnd < ch) {
            let ok = true;
            for (let cc = c; cc < cEnd; cc++) {
              if (cl.intGridCsv[rEnd * cw + cc] !== 1 || visSolid[rEnd * cw + cc]) {
                ok = false;
                break;
              }
            }
            if (!ok) break;
            rEnd++;
          }
          for (let rr = r; rr < rEnd; rr++) {
            for (let cc = c; cc < cEnd; cc++) visSolid[rr * cw + cc] = 1;
          }
          const x = entry.minX + c * 16;
          const y = entry.minY + r * 16;
          const rw = (cEnd - c) * 16;
          const rh = (rEnd - r) * 16;
          g.fillStyle(colors[1][0], colors[1][1]);
          g.fillRect(x, y, rw, rh);
          g.lineStyle(1, colors[1][0], colors[1][2]);
          g.strokeRect(x + 0.5, y + 0.5, rw - 1, rh - 1);
        }
      }
      for (let r = 0; r < ch; r++) {
        for (let c = 0; c < cw; c++) {
          const val = cl.intGridCsv[r * cw + c];
          if (val !== 2 && val !== 3) continue;
          const spec = colors[val];
          const x = entry.minX + c * 16;
          const y = entry.minY + r * 16;
          g.fillStyle(spec[0], spec[1]);
          g.fillRect(x, y, 16, 16);
          g.lineStyle(1, spec[0], spec[2]);
          g.strokeRect(x + 0.5, y + 0.5, 15, 15);
        }
      }
    }
  },

  redrawTraversalOverlay(scene) {
    if (!this._gfx) return;
    this._gfx.clear();
    if (!this._state.traversalOverlay || !scene.roomEntries) return;

    const g = this._gfx;
    for (const entry of scene.roomEntries) {
      const pad = entry.padRows || 0;
      const ox = entry.minX;
      const oy = entry.minY;
      const routes = entry.traversalRoutes;
      if (routes && routes.ground && routes.ground.length >= 2) {
        g.lineStyle(2, 0xe8d395, 0.92);
        g.beginPath();
        routes.ground.forEach(([col, row], i) => {
          const px = ox + col * 16 + 8;
          const py = oy + (pad + row) * 16 - 16;
          if (i === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        });
        g.strokePath();
      }
      if (routes && routes.upper && routes.upper.length >= 2) {
        g.lineStyle(2, 0x8ed7d1, 0.92);
        g.beginPath();
        routes.upper.forEach(([col, row], i) => {
          const px = ox + col * 16 + 8;
          const py = oy + (pad + row) * 16 - 12;
          if (i === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        });
        g.strokePath();
      }
      g.lineStyle(1, 0x9ddfc6, 0.35);
      g.strokeRect(ox, oy + pad * 16, entry.maxX - entry.minX, (entry.roomHeight || 24) * 16);
    }

    // Show the actual trigger locations while laying out the background.
    // These are review graphics only. Neither the clean exports nor gameplay
    // need additional map sprites.
    for (const { x, floorY } of scene.checkpoints || []) {
      const y = floorY - 34;
      g.fillStyle(0x15201c, 1);
      g.fillCircle(x, y, 9);
      g.lineStyle(2, 0xf7d890, 1);
      g.strokeCircle(x, y, 8);
      g.lineBetween(x - 4, y, x + 4, y);
      g.lineBetween(x, y - 4, x, y + 4);
    }
    for (const { x, floorY, direction, rect } of scene.branchPortals || []) {
      g.lineStyle(1, 0x92ddd5, 0.7);
      g.strokeRect(rect.x, rect.y, rect.width, rect.height);
      const y = floorY - 32;
      const dy = direction === "up" ? -5 : 5;
      g.fillStyle(0x15201c, 1);
      g.fillCircle(x, y, 10);
      g.lineStyle(2, 0x92ddd5, 1);
      g.lineBetween(x, y - dy, x, y + dy);
      g.lineBetween(x - 5, y, x, y + dy);
      g.lineBetween(x + 5, y, x, y + dy);
    }
  },

  update(scene, delta) {
    if (!this.isEnabled() || !scene.cursors) return;
    // Walking across a seam or using a portal bypasses teleportToRoom.
    const template = (scene.reviewCameraRoom || scene.currentRoomEntry)?.template;
    if (template && template !== this._lastRoom) {
      const picker = document.getElementById("rev-room-select");
      if (picker) picker.value = template;
      this._lastRoom = template;
    }
    const cam = scene.cameras.main;
    if (this._state.freeCam && cam) {
      const spd = ((scene.keys.shift.isDown ? 1240 : 550) / Math.max(0.5, cam.zoom)) * (delta / 1000);
      if (scene.cursors.left.isDown || scene.keys.a.isDown) cam.scrollX -= spd;
      if (scene.cursors.right.isDown || scene.keys.d.isDown) cam.scrollX += spd;
      if (scene.cursors.up.isDown || scene.keys.w.isDown) cam.scrollY -= spd;
      if (scene.cursors.down.isDown || scene.keys.s.isDown) cam.scrollY += spd;
      scene.reviewCameraRoom = this.cameraRoom(scene);
      if (scene.player && scene.player.body) {
        scene.player.setVelocity(0, 0);
        scene.player.body.allowGravity = false;
      }
    } else if (scene.player && scene.player.body) {
      // The rope-to-platform ledge climb switches gravity off itself: forcing it on here dropped him back through the platform (it ignores him while he vaults).
      if (!scene.player.getData("isClimbing") && !scene.player.getData("isVaulting")) {
        scene.player.body.allowGravity = true;
      }
      // Recover cleanly to safe room entry if the explorer falls out of a room/pit
      const cur = scene.currentRoomEntry;
      if (cur && !scene.isPortalTransitioning && scene.player.y > cur.maxY + 48) {
        this.teleportToRoom(scene, cur.template);
      }
    }
  },


  cameraRoom(scene) {
    const x = scene.cameras.main.midPoint.x;
    return scene.roomEntries.find(r => r.wing === scene.currentWing && x >= r.minX && x < r.maxX)
      || scene.currentRoomEntry;
  },

  setFreeCam(scene, enabled) {
    const cam = scene.cameras.main;
    this._state.freeCam = enabled;
    scene.reviewCameraRoom = enabled ? this.cameraRoom(scene) : null;
    this._bar?.classList.toggle("is-free", enabled);
    scene.clearInputBuffers();
    if (enabled) {
      cam.stopFollow();
      scene.player.setVelocity(0, 0);
      scene.player.body.allowGravity = false;
    } else {
      scene.player.body.allowGravity = !scene.player.getData("isClimbing") && !scene.player.getData("isVaulting");
      cam.startFollow(scene.player, true, 0.14, 0.14);
      cam.centerOn(scene.player.x, scene.player.y);
    }
  },

  syncCollisions(scene, enabled) {
    this._state.collisionOverlay = enabled;
    const check = document.getElementById("rev-col");
    if (check) check.checked = enabled;
    this.redrawCollisionOverlay(scene);
  },

  buildToolbar(scene) {
    this._bar?.remove();
    this._lastRoom = null;
    const bar = document.createElement("aside");
    bar.id = "env-review-bar";
    bar.setAttribute("aria-label", "Exploration tools");
    bar.hidden = this._state.hudHidden;
    bar.classList.toggle("folded", !!this._state.folded);
    bar.innerHTML = `
      <button id="rev-fold" aria-controls="rev-panel">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <circle cx="12" cy="12" r="9"/><path d="M12 0v5M12 19v5M0 12h5M19 12h5M16 7l-2 7-6 3 2-7z" />
        </svg>
        <strong>Explore</strong><span>Famine</span><kbd>F2</kbd>
      </button>
      <div id="rev-panel">
        <div class="rev-label">Teleport to room</div>
        <div class="rev-row">
          <button id="rev-prev" aria-label="Previous room" title="Previous room [">‹</button>
          <select id="rev-room-select" aria-label="Teleport to room"></select>
          <button id="rev-next" aria-label="Next room" title="Next room ]">›</button>
        </div>
        <div class="rev-grid">
          <button id="rev-restart">Room entry <kbd>R</kbd></button>
          <button id="rev-restore">Refill HP + stamina</button>
        </div>
        <div class="rev-label">Player</div>
        <div id="rev-player" class="rev-grid"></div>
        <div class="rev-label">Camera &amp; map</div>
        <div id="rev-view" class="rev-grid"></div>
        <div class="rev-flight">
          <p>WASD to pan · Hold Shift for speed</p>
          <button id="rev-warp">Land near camera center <kbd>T</kbd></button>
        </div>
        <label class="rev-row">Zoom
          <input id="rev-zoom" type="range" min="0.7" max="3" step="0.1">
          <output for="rev-zoom"></output>
        </label>
        <div class="rev-footer">
          <button id="rev-png">Save PNG</button>
          <button id="rev-hide">Hide <kbd>H</kbd></button>
          <button id="rev-exit">Main menu</button>
        </div>
      </div>`;
    const el = id => bar.querySelector("#rev-" + id);
    const select = el("room-select");
    const groups = new Map();
    const names = { main: "Main Causeway", ramparts: "High Ramparts", crypts: "Sunken Crypts", side: "Side Chambers" };
    for (const r of scene.roomEntries) {
      if (!groups.has(r.wing)) {
        const group = document.createElement("optgroup");
        group.label = names[r.wing] || "Other rooms";
        select.appendChild(group);
        groups.set(r.wing, group);
      }
      groups.get(r.wing).appendChild(new Option(r.displayName || r.template, r.template));
    }
    select.value = scene.currentRoomEntry.template;
    select.onchange = () => {
      this.teleportToRoom(scene, select.value);
      select.blur();
    };
    el("prev").onclick = () => this.stepRoom(scene, -1);
    el("next").onclick = () => this.stepRoom(scene, 1);
    el("restart").onclick = () => this.teleportToRoom(scene, scene.currentRoomEntry.template);
    el("warp").onclick = () => {
      if (this._state.freeCam) this.teleportToRoom(scene, this.cameraRoom(scene).template, scene.cameras.main.midPoint);
    };

    const refill = stat => {
      const hp = stat === "hp";
      scene.player.setData(stat, scene.player.getData(hp ? "maxHp" : "maxStamina"));
      (hp ? scene.hpDelayTween : scene.stamDelayTween)?.stop();
      (hp ? scene.hudDelay : scene.hudStamDelay).displayWidth = scene.HUD_MAX_WIDTH;
    };
    el("restore").onclick = () => { refill("hp"); refill("stamina"); };
    const toggle = (section, id, text, key, stateKey, change) => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.id = "rev-" + id;
      input.checked = this._state[stateKey];
      input.onchange = () => {
        this._state[stateKey] = input.checked;
        change(input.checked);
        input.blur();
      };
      label.append(input, text);
      if (key) {
        const hint = document.createElement("kbd");
        hint.textContent = key;
        label.append(hint);
      }
      el(section).append(label);
    };
    toggle("player", "god", "God mode", "G", "godMode", v => {
      scene.devGodMode = v;
      if (v) refill("hp");
    });
    toggle("player", "stamina", "Infinite stamina", "I", "infiniteStamina", v => {
      scene.devInfiniteStamina = v;
      if (v) refill("stamina");
    });
    toggle("player", "enemies", "Enemies", "", "enemiesEnabled", v => this.toggleCombat(scene, v));
    el("enemies").parentElement.title = "Restart in the current room with combat on or off";
    toggle("player", "freecam", "Free camera", "F", "freeCam", v => this.setFreeCam(scene, v));
    toggle("view", "col", "Collisions", "", "collisionOverlay", v => {
      scene.setHitboxDebug(v);
      this.syncCollisions(scene, v);
    });
    toggle("view", "routes", "Routes", "", "traversalOverlay", () => this.redrawTraversalOverlay(scene));
    const zoom = el("zoom");
    zoom.min = this.MIN_ZOOM;
    zoom.value = this._state.zoom;
    zoom.oninput = () => {
      this._state.zoom = zoom.valueAsNumber;
      scene.cameras.main.setZoom(this._state.zoom);
      bar.querySelector("output").textContent = this._state.zoom.toFixed(1) + "×";
    };
    zoom.oninput();
    el("png").onclick = () => {
      scene.game.renderer.snapshot(img => {
        const a = document.createElement("a");
        a.download = (scene.reviewCameraRoom || scene.currentRoomEntry).template + "_review.png";
        a.href = img.src;
        a.click();
      });
    };
    el("exit").onclick = () => location.assign(location.pathname);
    el("hide").onclick = () => {
      this._state.hudHidden = !this._state.hudHidden;
      bar.hidden = this._state.hudHidden;
    };
    el("fold").setAttribute("aria-expanded", String(!this._state.folded));
    el("fold").onclick = () => {
      this._state.folded = !bar.hidden && !this._state.folded;
      this._state.hudHidden = false;
      bar.hidden = false;
      bar.classList.toggle("folded", this._state.folded);
      el("fold").setAttribute("aria-expanded", String(!this._state.folded));
    };
    bar.addEventListener("click", event => event.target.closest("button")?.blur());
    document.body.appendChild(bar);
    this._bar = bar;
  },
};
