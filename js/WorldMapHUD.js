// Diegetic 3-wing non-linear minimap + area arrival banner HUD for SOULS (Famine).
// Renders strictly with Phaser Graphics + dynamic Canvas textures (zero external font files).
const WorldMapHUD = {
  MODE_COMPACT: "compact",
  MODE_EXPANDED: "expanded",
  MODE_HIDDEN: "hidden",

  setup(scene) {
    const vp = scene.viewport;
    scene.mapHudState = {
      mode: this.MODE_COMPACT,
      visited: new Set(),
      lastBannerRoomId: null,
      bannerTexKey: null,
    };
    const st = typeof SaveManager !== "undefined" && SaveManager.chapterState ? SaveManager.chapterState() : null;
    if (st && Array.isArray(st.visitedRooms)) {
      st.visitedRooms.forEach((id) => scene.mapHudState.visited.add(id));
    }

    // Top-right compact minimap panel (single Graphics object for low display-object count)
    scene.minimapPanel = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(995);
    scene.minimapPanel.setPosition(vp.x + vp.w - 134, vp.y + 8);

    // Top-center area banner image (hidden until entering a named room)
    scene.areaBanner = null;
    scene.areaBannerTween = null;

    this.redraw(scene);
  },

  recordVisit(scene, entry) {
    if (!entry || !entry.roomId || !scene.mapHudState) return;
    if (!scene.mapHudState.visited.has(entry.roomId)) {
      scene.mapHudState.visited.add(entry.roomId);
      const st = typeof SaveManager !== "undefined" && SaveManager.chapterState ? SaveManager.chapterState() : null;
      if (st) {
        st.visitedRooms = Array.from(scene.mapHudState.visited);
        SaveManager.write();
      }
    }
  },

  onRoomChanged(scene, entry) {
    if (!scene.mapHudState || !entry) return;
    const wasNewRoom = scene.mapHudState.lastBannerRoomId !== entry.roomId;
    scene.mapHudState.lastBannerRoomId = entry.roomId;
    this.recordVisit(scene, entry);
    this.redraw(scene);
    if (wasNewRoom && entry.roomIndex > 0) {
      this.showAreaBanner(scene, entry);
    }
  },

  toggleMode(scene) {
    if (!scene.mapHudState) return;
    const order = [this.MODE_COMPACT, this.MODE_EXPANDED, this.MODE_HIDDEN];
    const next = order[(order.indexOf(scene.mapHudState.mode) + 1) % order.length];
    scene.mapHudState.mode = next;
    this.redraw(scene);
  },

  update(scene) {
    if (!scene.mapHudState || !scene.keys) return;
    if (
      Phaser.Input.Keyboard.JustDown(scene.keys.mapToggle) ||
      Phaser.Input.Keyboard.JustDown(scene.keys.tab)
    ) {
      this.toggleMode(scene);
    }
  },

  showAreaBanner(scene, entry) {
    const vp = scene.viewport;
    if (!vp) return;
    const title = (entry.displayName || entry.template || "Famine").toUpperCase();
    const sub = (entry.district || "Famine").toUpperCase();
    const key = "area_banner_" + entry.roomId;

    if (!scene.textures.exists(key)) {
      const tex = scene.textures.createCanvas(key, 240, 28);
      const ctx = tex.getContext();
      ctx.fillStyle = "rgba(10, 15, 11, 0.86)";
      ctx.fillRect(0, 0, 240, 28);
      ctx.strokeStyle = "#586956";
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, 239, 27);
      ctx.strokeStyle = "#1e281f";
      ctx.strokeRect(2.5, 2.5, 235, 23);

      ctx.font = "bold 9px monospace";
      ctx.fillStyle = "#8ac4b2";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sub, 120, 9);

      ctx.font = "bold 11px monospace";
      ctx.fillStyle = entry.isBoss ? "#e06d58" : "#e6f2de";
      ctx.fillText(title, 120, 20);
      tex.refresh();
    }

    if (scene.areaBannerTween) {
      scene.areaBannerTween.stop();
      scene.areaBannerTween = null;
    }
    if (!scene.areaBanner) {
      scene.areaBanner = scene.add
        .image(vp.x + vp.w / 2, vp.y + 20, key)
        .setScrollFactor(0)
        .setDepth(990)
        .setScale(0.75)
        .setAlpha(0);
    } else {
      scene.areaBanner.setTexture(key).setAlpha(0);
    }

    scene.areaBannerTween = scene.tweens.add({
      targets: scene.areaBanner,
      alpha: 1,
      duration: 240,
      ease: "Sine.easeOut",
      onComplete: () => {
        if (!scene.areaBanner || !scene.areaBanner.scene) return;
        scene.areaBannerTween = scene.tweens.add({
          targets: scene.areaBanner,
          alpha: 0,
          delay: 1400,
          duration: 420,
          ease: "Sine.easeIn",
        });
      },
    });
  },

  redraw(scene) {
    const g = scene.minimapPanel;
    const st = scene.mapHudState;
    if (!g || !st) return;
    g.clear();
    if (st.mode === this.MODE_HIDDEN) {
      g.setVisible(false);
      return;
    }
    g.setVisible(true);

    const vp = scene.viewport;
    const rooms = scene.roomEntries || [];
    if (!rooms.length) return;

    // Group rooms by wing to plot strata cleanly regardless of actual pixel offsets
    const byWing = { ramparts: [], main: [], crypts: [], side: [] };
    for (const r of rooms) {
      const w = r.wing || "main";
      if (!byWing[w]) byWing[w] = [];
      byWing[w].push(r);
    }

    const coreMode = byWing.main.length > 14;
    const expanded = st.mode === this.MODE_EXPANDED;
    const panelW = coreMode ? (expanded ? 360 : 146) : (expanded ? 280 : 126);
    const panelH = coreMode ? (expanded ? 126 : 54) : (expanded ? 104 : 44);
    if (expanded) {
      g.setPosition(vp.x + (vp.w - panelW) / 2, vp.y + (vp.h - panelH) / 2);
    } else {
      g.setPosition(vp.x + vp.w - panelW - 8, vp.y + 8);
    }

    // Diegetic dark panel frame
    g.fillStyle(0x0b120e, expanded ? 0.92 : 0.78);
    g.fillRect(0, 0, panelW, panelH);
    g.lineStyle(1, 0x586956, 0.95);
    g.strokeRect(0, 0, panelW, panelH);

    const cellW = coreMode ? (expanded ? 14 : 5) : (expanded ? 18 : 8);
    const cellH = coreMode ? (expanded ? 11 : 6) : (expanded ? 12 : 6);
    const gapX = coreMode ? (expanded ? 3 : 2) : (expanded ? 4 : 2);
    const startX = expanded ? 10 : 5;
    const rowY = coreMode
      ? (expanded
          ? { ramparts: 14, main: 42, crypts: 70, side: 98 }
          : { ramparts: 5, main: 17, crypts: 29, side: 41 })
      : (expanded
          ? { ramparts: 14, main: 46, crypts: 78, side: 92 }
          : { ramparts: 5, main: 19, crypts: 33, side: 39 });

    const coords = {};
    // Plot Main Causeway
    byWing.main.forEach((r, idx) => {
      coords[r.roomId] = { x: startX + idx * (cellW + gapX), y: rowY.main, r };
    });
    const findMainIdx = (tpl, fallback) => {
      const i = byWing.main.findIndex((r) => r.template === tpl);
      return i >= 0 ? i : fallback;
    };
    // 7-room map: the roofwalk sits above the market.
    const rampStartIdx = coreMode ? findMainIdx("Famine_GallowsOverlook", 3)
      : findMainIdx("Famine_StarvationMarket", byWing.main.length >= 10 ? 3 : 1);
    byWing.ramparts.forEach((r, idx) => {
      coords[r.roomId] = { x: startX + (rampStartIdx + idx) * (cellW + gapX), y: rowY.ramparts, r };
    });
    const cryptStartIdx = coreMode ? findMainIdx("Famine_StarvationMarket", 7) : (byWing.main.length >= 10 ? 5 : 2);
    byWing.crypts.forEach((r, idx) => {
      coords[r.roomId] = { x: startX + (cryptStartIdx + idx) * (cellW + gapX), y: rowY.crypts, r };
    });
    const sideStartIdx = cryptStartIdx + 1;
    (byWing.side || []).forEach((r, idx) => {
      coords[r.roomId] = { x: startX + (sideStartIdx + idx) * (cellW + gapX), y: rowY.side, r };
    });

    // Draw horizontal adjacent edges within wings + vertical branch portal links
    g.lineStyle(1, 0x465846, 0.9);
    for (const list of [byWing.ramparts, byWing.main, byWing.crypts, byWing.side || []]) {
      for (let i = 0; i + 1 < list.length; i++) {
        const a = coords[list[i].roomId];
        const b = coords[list[i + 1].roomId];
        if (a && b) {
          g.lineBetween(a.x + cellW, a.y + cellH / 2, b.x, b.y + cellH / 2);
        }
      }
    }

    if (scene.branchPortals && scene.branchPortals.length) {
      g.lineStyle(1, 0x76b8a6, 0.88);
      for (const bp of scene.branchPortals) {
        if (!bp.target) continue;
        const a = coords[bp.roomId];
        const b = coords[bp.target.roomId];
        if (a && b && a.r.roomIndex < b.r.roomIndex) {
          g.lineBetween(a.x + cellW / 2, a.y + cellH / 2, b.x + cellW / 2, b.y + cellH / 2);
        }
      }
    }

    const curId = scene.currentRoomEntry ? scene.currentRoomEntry.roomId : null;
    for (const c of Object.values(coords)) {
      const r = c.r;
      const isCur = r.roomId === curId;
      const isVisited = st.visited.has(r.roomId) || isCur;
      let fill = isVisited ? 0x455843 : 0x162019;
      let stroke = isVisited ? 0x9fb39a : 0x344436;
      if (r.isBoss) {
        fill = isVisited ? 0x6c2824 : 0x2e1716;
        stroke = 0xd46a5a;
      } else if (r.role === "miniboss") {
        fill = isVisited ? 0x6b4726 : 0x2a2016;
        stroke = 0xc99658;
      } else if (r.outdoor && isVisited) {
        fill = 0x3b544d; // moonlight teal slate marks outdoor zones
      }
      if (isCur) {
        fill = 0xd8c37a;
        stroke = 0xffffff;
      }
      g.fillStyle(fill, isVisited || r.isBoss ? 0.95 : 0.72);
      g.fillRect(c.x, c.y, cellW, cellH);
      g.lineStyle(1, stroke, 1);
      g.strokeRect(c.x, c.y, cellW, cellH);

      if (r.hasShrine && !isCur) {
        g.fillStyle(0x98f2d8, 1);
        g.fillRect(Math.round(c.x + cellW / 2 - 1), Math.round(c.y + cellH / 2 - 1), 2, 2);
      }
    }
  },
};
