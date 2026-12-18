// The map (held Tab only, explored rooms only; no minimap) and the area arrival banner (owner 2026-12-18).
// Explored rooms are saved with the campaign (chapter state visitedRooms), so they survive a reload and a
// New Game starts with none.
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
    scene.areaBannerTween = null;
    scene.mapPanel = null;

    const tab = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TAB);
    // Its own scene hooks: GameScene.update returns early in some states, and a paused scene does not update.
    const update = () => {
      const busy = scene.isDead || scene.isSpawning || (scene.parryDeath && scene.parryDeath.isActive());
      if (!busy) this.recordVisit(scene, scene.currentRoomEntry);
      if (!busy && scene.currentRoomEntry) scene.mapHudState.areaName ??= scene.currentRoomEntry.displayName;
      this.show(scene, tab.isDown && !busy);
    };
    // Under a pause menu the area name would show through as grey lettering, so it goes too.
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
    const wasNewRoom = scene.mapHudState.lastBannerRoomId !== entry.roomId;
    scene.mapHudState.lastBannerRoomId = entry.roomId;
    const sameArea = scene.mapHudState.areaName === entry.displayName;
    scene.mapHudState.areaName = entry.displayName;
    this.recordVisit(scene, entry);
    if (wasNewRoom && !sameArea && entry.roomIndex > 0) this.showAreaBanner(scene, entry);
  },

  // Rooms the map may draw: the ones he has been in.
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
        .setScale(0.8).setScrollFactor(0).setDepth(995); // one texel = 2 screen px
      scene.mapPanel.steady = true;
      state.drawn = "";
    }
    if (state.drawn !== drawn) {
      state.drawn = drawn;
      this.draw(scene, scene.textures.get("ui_map"));
    }
    scene.mapPanel.setVisible(true);
  },

  SIZE: { w: 436, h: 256 }, // 872 x 512 on a 1280 x 720 screen: about half of it

  // A schematic, not a survey (owner 2026-12-18): rooms are plain squares and rectangles of one height on one row,
  // and the roofwalk sits directly on the market (level 3 counting from Level_0).
  // The current room is at the middle of the frame; the cell is the same wherever he is, and fits from either end.
  layout(rooms, W, H, currentId) {
    const roof = rooms.find((r) => r.template === "Famine_MarketRoofwalk");
    const row = rooms.filter((r) => r !== roof).sort((a, b) => a.minX - b.minX);
    const mean = row.reduce((sum, r) => sum + r.maxX - r.minX, 0) / row.length;
    const units = row.map((r) => (r.maxX - r.minX > mean ? 1.5 : 1)); // wide: rectangle, else square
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
      boxes[r.roomId] = { x, y, w: w + 1, h: h + 1 }; // neighbours share a border line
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

  // A flame on a shrine plinth, 7 x 10 cells of 2 texels.
  shrineIcon(ctx, x, y) {
    const rows = ["..g..", ".ggg.", "..g..", ".sss.", "..s..", "..s..", ".sss.", "sssss"];
    rows.forEach((row, j) => [...row].forEach((cell, i) => {
      if (cell === ".") return;
      ctx.fillStyle = cell === "g" ? UITheme.C.giltBright : UITheme.C.sage;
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
    const boxes = this.layout(rooms, W, H, scene.currentRoomEntry && scene.currentRoomEntry.roomId); // sized from all rooms

    const seen = this.explored(scene);
    const current = scene.currentRoomEntry;
    for (const r of seen) {
      const { x, y, w, h } = boxes[r.roomId];
      const here = current && current.roomId === r.roomId;
      ctx.fillStyle = here ? C.gilt : C.bronzeLight;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = r.isBoss ? C.bloodDark : here ? C.stoneLight : C.stone;
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      // Says only that the room has a shrine, so it sits at the room's centre, not at the shrine's own place.
      if (r.hasShrine) this.shrineIcon(ctx, x + Math.floor((w - 10) / 2), y + Math.floor((h - 16) / 2));
      if (r.isBoss) UITheme.diamond(ctx, x + Math.round(w / 2), y + Math.round(h / 2), 3, C.blood);
    }

    UITheme.divider(ctx, W / 2, H - 34, 300, C.bronzeLight);
    if (current) UITheme.centred(ctx, current.displayName || current.template, W / 2, H - 26, C.text);
    texture.refresh();
  },

  // The place name rises over the view for a moment, then fades.
  showAreaBanner(scene, entry) {
    const vp = scene.viewport;
    if (!vp) return;
    const title = (entry.displayName || entry.template || "Famine").toUpperCase();
    const C = UITheme.C;
    const rule = (color) => UITheme.texture(scene, "ui_area_rule" + color, 161, 7, (ctx) => UITheme.divider(ctx, 80, 3, 160, color));
    const rows = [ // texture, its shadow, y, scale (1.6 and 1.2 are 4 and 3 screen px per texel)
      [UITheme.textKey(scene, title, C.text, { track: 3 }), UITheme.textKey(scene, title, C.void, { track: 3 }), 0, 1.6],
      [rule(C.text), rule(C.void), 14, 1.2],
    ];
    const place = (key, x, y, scale) => this.wholeTexels(scene.add.image(x, y, key).setScale(scale));
    this.rise(scene, vp.y + 64, rows.flatMap(([key, shadow, y, k]) => [place(shadow, k, y + k, k), place(key, 0, y, k)]));
  },

  // KNIGHT CONQUERED / LORD CONQUERED (SPRITES/UI, the owner's KNIGHT_WARRIOR lettering).
  showConquered(scene, key) {
    const vp = scene.viewport;
    if (!vp) return;
    const img = this.wholeTexels(scene.add.image(0, 0, key));
    img.setScale(img.width * 1.6 <= vp.w - 8 ? 1.6 : 1.2); // 4 or 3 screen px per texel
    this.rise(scene, vp.y + vp.h / 2, [img], 5000); // the very middle, over everything
  },

  wholeTexels(img) {
    return img.setDisplayOrigin(Math.floor(img.width / 2), Math.floor(img.height / 2));
  },

  // One announcement at a time: it eases in, holds, eases out, and camera shake leaves it still.
  rise(scene, y, items, depth = 990) {
    if (scene.areaBannerTween) scene.areaBannerTween.stop();
    if (scene.areaBanner) scene.areaBanner.destroy();
    scene.areaBanner = scene.add.container(scene.viewport.x + scene.viewport.w / 2, y, items)
      .setScrollFactor(0).setDepth(depth).setAlpha(0);
    scene.areaBanner.steady = true;
    scene.areaBannerTween = scene.tweens.add({
      targets: scene.areaBanner,
      alpha: 1,
      duration: 700,
      ease: "Sine.easeInOut",
      hold: 1500,
      yoyo: true,
    });
  },
};
