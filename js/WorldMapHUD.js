const WorldMapHUD = {
  setup(scene) {
    const st = typeof SaveManager !== "undefined" && SaveManager.chapterState ? SaveManager.chapterState() : null;
    scene.mapHudState = {
      visited: new Set(st && Array.isArray(st.visitedRooms) ? st.visitedRooms : []),
      lastBannerRoomId: null,
      open: false,
      drawn: "",
    };
    scene.areaBanner = null;
    scene.announcementQueue = [];
    scene.mapPanel = null;

    const tab = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TAB);
    const update = () => {
      const busy = scene.isDead || scene.isSpawning || (scene.parryDeath && scene.parryDeath.isActive());
      if (!busy) this.recordVisit(scene, scene.currentRoomEntry);
      if (!busy && scene.currentRoomEntry) scene.mapHudState.areaName ??= scene.currentRoomEntry.displayName;
      this.show(scene, tab.isDown && !busy);
    };
    const banner = (on) => scene.areaBanner && scene.areaBanner.scene && scene.areaBanner.setVisible(on);
    const hide = () => {
      this.show(scene, false);
      banner(false);
    };
    const unhide = () => banner(true);
    scene.events.on("resume", unhide);
    scene.events.on("postupdate", update);
    scene.events.on("pause", hide);
    scene.events.once("shutdown", () => {
      scene.events.off("postupdate", update);
      scene.events.off("pause", hide);
      scene.events.off("resume", unhide);
    });
  },

  recordVisit(scene, entry) {
    if (!entry || !entry.roomId || !scene.mapHudState || scene.mapHudState.visited.has(entry.roomId)) return;
    scene.mapHudState.visited.add(entry.roomId);
    const st = typeof SaveManager !== "undefined" && SaveManager.chapterState ? SaveManager.chapterState() : null;
    if (st) {
      st.visitedRooms = Array.from(scene.mapHudState.visited);
      SaveManager.write();
    }
  },

  onRoomChanged(scene, entry) {
    if (!scene.mapHudState || !entry) return;
    if (this.offMap(entry)) return;
    const wasNewRoom = scene.mapHudState.lastBannerRoomId !== entry.roomId;
    scene.mapHudState.lastBannerRoomId = entry.roomId;
    const sameArea = scene.mapHudState.areaName === entry.displayName;
    scene.mapHudState.areaName = entry.displayName;
    this.recordVisit(scene, entry);
    if (wasNewRoom && !sameArea && entry.roomIndex > 0) this.showAreaBanner(scene, entry);
  },

  offMap: (entry) => !!entry && entry.template === "Famine_ElevatorShaft",

  explored(scene) {
    const seen = scene.mapHudState.visited;
    return (scene.roomEntries || []).filter((r) => seen.has(r.roomId));
  },

  show(scene, open) {
    const state = scene.mapHudState;
    if (!state) return;
    state.open = open;
    if (!open) {
      if (scene.mapPanel) scene.mapPanel.setVisible(false);
      return;
    }
    const drawn = (scene.currentRoomEntry ? scene.currentRoomEntry.roomId : "") + "|" + state.visited.size;
    if (!scene.mapPanel) {
      if (!scene.textures.exists("ui_map")) scene.textures.createCanvas("ui_map", this.SIZE.w, this.SIZE.h);
      const vp = scene.viewport;
      scene.mapPanel = scene.add.image(vp.x + vp.w / 2, vp.y + vp.h / 2, "ui_map")
        .setScale(0.8).setScrollFactor(0).setDepth(995);
      scene.mapPanel.steady = true;
      state.drawn = "";
    }
    if (state.drawn !== drawn) {
      state.drawn = drawn;
      this.draw(scene, scene.textures.get("ui_map"));
    }
    scene.mapPanel.setVisible(true);
  },

  SIZE: { w: 436, h: 256 },
  layout(rooms, W, H, currentId) {
    const roof = rooms.find((r) => r.template === "Famine_MarketRoofwalk");
    const row = rooms.filter((r) => r !== roof && !this.offMap(r)).sort((a, b) => a.minX - b.minX);
    const mean = row.reduce((sum, r) => sum + r.maxX - r.minX, 0) / row.length;
    const units = row.map((r) => (r.maxX - r.minX > mean ? 1.5 : 1));
    const total = units.reduce((a, b) => a + b, 0);
    let at = 0;
    const reach = Math.max(...units.map((u) => {
      const mid = at + u / 2;
      at += u;
      return Math.max(mid, total - mid);
    }));
    const h = Math.min(44, Math.floor((W / 2 - 16) / reach));
    const y = Math.round(H / 2) - 4;
    const boxes = {};
    let x = 16;
    row.forEach((r, i) => {
      const w = Math.round(units[i] * h);
      boxes[r.roomId] = { x, y, w: w + 1, h: h + 1 };
      x += w;
    });
    const market = roof && row.find((r) => r.template === "Famine_StarvationMarket");
    if (market) {
      const under = boxes[market.roomId];
      boxes[roof.roomId] = { x: under.x, y: y - h, w: under.w, h: h + 1 };
    }
    const current = boxes[currentId];
    if (current) {
      const dx = Math.floor(W / 2 - current.x - current.w / 2);
      const dy = Math.floor(H / 2 - current.y - current.h / 2);
      for (const b of Object.values(boxes)) {
        b.x += dx;
        b.y += dy;
      }
    }
    return boxes;
  },

  shrineIcon(ctx, x, y) {
    const rows = [".ggg.", "g.y.g", "g.y.g", "ggggg", ".ggg.", ".ggg.", "ggggg"];
    rows.forEach((row, j) => [...row].forEach((cell, i) => {
      if (cell === ".") return;
      ctx.fillStyle = cell === "y" ? UITheme.C.giltBright : UITheme.C.sage;
      ctx.fillRect(x + i * 2, y + j * 2, 2, 2);
    }));
  },

  draw(scene, texture) {
    const ctx = texture.getContext();
    const C = UITheme.C;
    const W = texture.width;
    const H = texture.height;
    const rooms = scene.roomEntries || [];
    ctx.clearRect(0, 0, W, H);
    UITheme.panel(ctx, 0, 0, W, H);
    UITheme.centred(ctx, "MAP OF FAMINE", W / 2, 12, C.text, 3);
    UITheme.divider(ctx, W / 2, 27, 240);
    if (!rooms.length) return texture.refresh();
    if (this.offMap(scene.currentRoomEntry)) {
      UITheme.centred(ctx, "MAP UNAVAILABLE", W / 2, Math.round(H / 2) - 4, C.text, 2);
      return texture.refresh();
    }
    const boxes = this.layout(rooms, W, H, scene.currentRoomEntry && scene.currentRoomEntry.roomId);

    const seen = this.explored(scene).filter((r) => !this.offMap(r));
    const current = scene.currentRoomEntry;
    for (const r of seen) {
      const { x, y, w, h } = boxes[r.roomId];
      const here = current && current.roomId === r.roomId;
      ctx.fillStyle = here ? C.gilt : C.bronzeLight;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = r.isBoss ? C.bloodDark : here ? C.stoneLight : C.stone;
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      if (r.hasShrine) this.shrineIcon(ctx, x + Math.floor((w - 10) / 2), y + Math.floor((h - 14) / 2));
      if (r.isBoss) UITheme.diamond(ctx, x + Math.round(w / 2), y + Math.round(h / 2), 3, C.blood);
    }

    UITheme.divider(ctx, W / 2, H - 34, 300, C.bronzeLight);
    if (current) UITheme.centred(ctx, current.displayName || current.template, W / 2, H - 26, C.text);
    texture.refresh();
  },

  showAreaBanner(scene, entry) {
    const vp = scene.viewport;
    if (!vp) return;
    const title = (entry.displayName || entry.template || "Famine").toUpperCase();
    const C = UITheme.C;
    const rule = (color) => UITheme.texture(scene, "ui_area_rule" + color, 161, 7, (ctx) => UITheme.divider(ctx, 80, 3, 160, color));
    const rows = [
      [UITheme.textKey(scene, title, C.text, { track: 3 }), UITheme.textKey(scene, title, C.void, { track: 3 }), 0, 1.6],
      [rule(C.text), rule(C.void), 14, 1.2],
    ];
    const place = (key, x, y, scale) => this.wholeTexels(scene.add.image(x, y, key).setScale(scale));
    this.announce(scene, {
      id: title,
      y: vp.y + 64,
      items: () => rows.flatMap(([key, shadow, y, k]) => [place(shadow, k, y + k, k), place(key, 0, y, k)]),
    });
  },

  showConquered(scene, key, done) {
    const vp = scene.viewport;
    if (!vp) return done && done();
    const items = () => {
      const img = this.wholeTexels(scene.add.image(0, 0, key));
      return [img.setScale(394 * 1.6 <= vp.w - 8 ? 1.6 : 1.2)];
    };
    this.announce(scene, { id: key, y: vp.y + vp.h / 2, items, depth: 5000, done });
  },

  wholeTexels(img) {
    return img.setDisplayOrigin(Math.floor(img.width / 2), Math.floor(img.height / 2));
  },

  announce(scene, next) {
    if (!scene.areaBanner) return this.rise(scene, next);
    const pending = [scene.areaBanner.announcementId, ...scene.announcementQueue.map((a) => a.id)];
    if (!pending.includes(next.id)) scene.announcementQueue.push(next);
  },

  rise(scene, { id, y, items, depth = 990, done }) {
    const banner = scene.add.container(scene.viewport.x + scene.viewport.w / 2, y, items())
      .setScrollFactor(0).setDepth(depth).setAlpha(0);
    banner.steady = true;
    banner.announcementId = id;
    scene.areaBanner = banner;
    scene.tweens.add({
      targets: banner,
      alpha: 1,
      duration: 700,
      ease: "Sine.easeInOut",
      hold: 1500,
      yoyo: true,
      onComplete: () => {
        banner.destroy();
        scene.areaBanner = null;
        const next = scene.announcementQueue.shift();
        if (next) this.rise(scene, next);
        if (done) done();
      },
    });
  },
};
