// Loads FAMINE_AUTHORING.ldtk (the authoritative 29-room construction source) and
// merges non-geometry campaign metadata (checkpoints, activities, water basins,
// wing/miniboss config) from LEVELS/FAMINE/ROOMS.json without overwriting LDtk
// tiles, collision IntGrids, or entity spawns. Also handles optional per-room
// background PNGs with clean fallback to the plain LDtk backdrop.
const RoomBlueprints = {
  preload(scene) {
    const v = "?v=" + Date.now();
    scene.load.json("famine_blueprints", "LEVELS/FAMINE/ROOMS.json" + v);
    scene.load.json("famine_ldtk_authored", "LEVELS/FAMINE/FAMINE_AUTHORING.ldtk" + v);

    scene.load.spritesheet("famine_shared_masonry", "LEVELS/FAMINE/CONSTRUCTION/SHARED_MASONRY.png" + v, {
      frameWidth: 16,
      frameHeight: 16,
      margin: 0,
      spacing: 0,
    });
    scene.load.spritesheet("famine_shared_platforms", "LEVELS/FAMINE/CONSTRUCTION/SHARED_PLATFORMS.png" + v, {
      frameWidth: 16,
      frameHeight: 16,
      margin: 0,
      spacing: 0,
    });
    scene.load.spritesheet("famine_shared_climbables", "LEVELS/FAMINE/CONSTRUCTION/SHARED_CLIMBABLES.png" + v, {
      frameWidth: 16,
      frameHeight: 16,
      margin: 0,
      spacing: 0,
    });
  },

  _rng(seedStr) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return () => {
      h += 0x6d2b79f5;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },

  _makeTile(col, row, t, tsCWid, cWid) {
    return {
      px: [col * 16, row * 16],
      src: [(t % tsCWid) * 17, Math.floor(t / tsCWid) * 17],
      f: 0,
      t,
      d: [row * cWid + col],
      a: 1,
    };
  },

  compileRoom(room, padTop = 12, padBot = 12) {
    const w = room.width;
    const h = room.height;
    const fullH = padTop + h + padBot;
    const grid = Array.from({ length: h }, () => Array(w).fill("#"));

    const set = (c, r, ch) => {
      if (c >= 0 && c < w && r >= 0 && r < h) grid[r][c] = ch;
    };
    const fillRect = (c0, r0, c1, r1, ch) => {
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) set(c, r, ch);
      }
    };

    for (const [c0, r0, c1, r1] of room.carves || []) fillRect(c0, r0, c1, r1, ".");
    for (const [c0, r0, c1, r1] of room.solids || []) fillRect(c0, r0, c1, r1, "#");
    for (const [c, r, cw, rh] of room.ceilingRects || []) fillRect(c, r, c + cw - 1, r + rh - 1, "#");
    for (const [c0, r, len] of room.ledges || []) {
      for (let i = 0; i < len; i++) set(c0 + i, r, "-");
    }
    for (const [c, rTop, rBot] of room.ropes || []) {
      for (let r = rTop; r <= rBot; r++) set(c, r, "|");
    }

    // Standard or outdoor left/right doorway openings (supports closed wing ends)
    if (!room.closedLeft) {
      if (room.outdoor || room.openSky) {
        fillRect(0, 0, 2, room.floorL - 1, ".");
      } else {
        fillRect(0, room.floorL - 6, 2, room.floorL - 1, ".");
        fillRect(0, 0, 2, room.floorL - 7, "#");
      }
      fillRect(0, room.floorL, 2, h - 1, "#");
    } else {
      fillRect(0, 0, 2, h - 1, "#");
    }

    if (!room.closedRight) {
      if (room.outdoor || room.openSky) {
        fillRect(w - 3, 0, w - 1, room.floorR - 1, ".");
      } else {
        fillRect(w - 3, room.floorR - 6, w - 1, room.floorR - 1, ".");
        fillRect(w - 3, 0, w - 1, room.floorR - 7, "#");
      }
      fillRect(w - 3, room.floorR, w - 1, h - 1, "#");
    } else {
      fillRect(w - 3, 0, w - 1, h - 1, "#");
    }

    const isOpenSky = !!(room.outdoor || room.openSky);
    const full = Array.from({ length: fullH }, (_, r) =>
      r < padTop
        ? Array(w).fill(isOpenSky ? "." : "#")
        : r >= padTop + h
          ? Array(w).fill("#")
          : [...grid[r - padTop]],
    );

    const at = (r, c) =>
      r < 0 ? (isOpenSky ? "." : "#") : r >= fullH || c < 0 || c >= w ? "#" : full[r][c];
    const isSolid = (r, c) => at(r, c) === "#";
    const isAir = (r, c) => at(r, c) !== "#";
    const hasAir4 = (r, c) =>
      isAir(r - 1, c) || isAir(r + 1, c) || isAir(r, c - 1) || isAir(r, c + 1);
    const hasAir8 = (r, c) => {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if ((dr !== 0 || dc !== 0) && isAir(r + dr, c + dc)) return true;
        }
      }
      return false;
    };

    const rng = RoomBlueprints._rng(room.id + "-tiles");
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];

    const intGridCsv = new Array(fullH * w).fill(0);
    const tilesGrid = [];
    const ropesGrid = [];
    const ledgesGrid = [];

    for (let r = 0; r < fullH; r++) {
      for (let c = 0; c < w; c++) {
        const ch = full[r][c];
        const idx = r * w + c;
        if (ch === "#") {
          if (hasAir8(r, c)) intGridCsv[idx] = 1;
          const u = isSolid(r - 1, c);
          const d = isSolid(r + 1, c);
          const l = isSolid(r, c - 1);
          const ri = isSolid(r, c + 1);
          const ul = isSolid(r - 1, c - 1);
          const ur = isSolid(r - 1, c + 1);
          const dl = isSolid(r + 1, c - 1);
          const dr = isSolid(r + 1, c + 1);

          let tid;
          if (!u && !d && !l && !ri) tid = 30;
          else if (!u && !d) tid = !l ? 26 : !ri ? 29 : pick([27, 28]);
          else if (!u && !l) tid = 4;
          else if (!u && !ri) tid = 5;
          else if (!d && !l) tid = 16;
          else if (!d && !ri) tid = 17;
          else if (!u) tid = pick([0, 1, 2, 3, 31, 32]);
          else if (!d) tid = pick([18, 19, 20, 21]);
          else if (!l) tid = pick([6, 7]);
          else if (!ri) tid = pick([11, 12]);
          else if (!ul) tid = 22;
          else if (!ur) tid = 23;
          else if (!dl) tid = 24;
          else if (!dr) tid = 25;
          else if (r >= padTop + 1 && r < fullH - padBot - 1) tid = pick([8, 9, 10, 13, 14, 15]);
          else tid = pick([34, 35]);

          tilesGrid.push(RoomBlueprints._makeTile(c, r, tid, 6, w));
        } else if (ch === "-") {
          intGridCsv[idx] = 2;
          const leftLedge = at(r, c - 1) === "-";
          const rightLedge = at(r, c + 1) === "-";
          let t;
          if (!leftLedge && (isSolid(r, c - 1) || rightLedge)) t = 5;
          else if (!rightLedge && (isSolid(r, c + 1) || leftLedge)) t = 9;
          else t = pick([6, 7, 8]);
          ledgesGrid.push(RoomBlueprints._makeTile(c, r, t, 5, w));
          if (at(r + 1, c) === "|") ropesGrid.push(RoomBlueprints._makeTile(c, r, 1, 1, w));
        } else if (ch === "|") {
          intGridCsv[idx] = 3;
          ropesGrid.push(RoomBlueprints._makeTile(c, r, (r + c) % 2 === 0 ? 0 : 1, 1, w));
        } else if (at(r + 1, c) === "-") {
          ledgesGrid.push(RoomBlueprints._makeTile(c, r, pick([1, 2, 3, 0, 4]), 5, w));
        }
      }
    }

    const mkDoor = (col, floorRow, dir) => ({
      __identifier: "Door",
      __grid: [col, padTop + floorRow - 2],
      width: 32,
      height: 32,
      px: [col * 16, (padTop + floorRow - 2) * 16],
      fieldInstances: [{ __identifier: "direction", __value: dir }],
    });

    const entityInstances = [];
    if (room.playerStart) {
      const psCol = Array.isArray(room.playerStart) ? room.playerStart[0] : room.playerStart.col;
      const psFloorRow = Array.isArray(room.playerStart) ? room.playerStart[1] : room.playerStart.floorRow;
      const gy = padTop + psFloorRow - 4;
      entityInstances.push({
        __identifier: "PlayerStart",
        __grid: [psCol, gy],
        width: 32,
        height: 64,
        px: [psCol * 16, gy * 16],
        fieldInstances: [],
      });
    }
    if (!room.closedLeft) entityInstances.push(mkDoor(0, room.floorL, "left"));
    if (!room.closedRight) entityInstances.push(mkDoor(w - 2, room.floorR, "right"));
    for (const bp of room.branchPortals || []) {
      const gy = padTop + bp.floorRow - 4;
      entityInstances.push({
        __identifier: "BranchPortal",
        __grid: [bp.col, gy],
        width: 48,
        height: 64,
        px: [bp.col * 16, gy * 16],
        fieldInstances: [
          { __identifier: "portalId", __value: bp.portalId },
          { __identifier: "targetRoom", __value: bp.targetRoom },
          { __identifier: "targetPortal", __value: bp.targetPortal },
          { __identifier: "direction", __value: bp.direction || "up" },
          { __identifier: "label", __value: bp.label || "Passage" },
          { __identifier: "requiredFlag", __value: bp.requiredFlag || "" },
        ],
      });
    }
    for (const e of room.enemies || []) {
      const gy = e.floorRow !== undefined ? padTop + e.floorRow - 2 : padTop + (e.row || 8);
      entityInstances.push({
        __identifier: e.type,
        __grid: [e.col, gy],
        width: 32,
        height: 32,
        px: [e.col * 16, gy * 16],
        fieldInstances: [],
      });
    }
    for (const cp of room.checkpoints || []) {
      const gy = padTop + cp.floorRow - 4;
      entityInstances.push({
        __identifier: "Checkpoint",
        iid: cp.iid || "shrine",
        __grid: [cp.col, gy],
        width: 48,
        height: 64,
        px: [cp.col * 16, gy * 16],
        fieldInstances: [],
      });
    }

    return {
      identifier: room.id,
      pxWid: w * 16,
      pxHei: fullH * 16,
      tilesetKey: "famine_terrain",
      roomMeta: {
        role: room.role || "standard",
        difficulty: room.difficulty || 1,
        hasCheckpoint: !!(room.checkpoints && room.checkpoints.length),
        displayName: room.displayName || room.id,
        district: room.district || "Famine",
        outdoor: !!(room.outdoor || room.openSky),
        wing: room.wing || "main",
        platformStyle: room.platformStyle || "timber",
        backdropStyle: room.backdropStyle || null,
      },
      blueprintDecor: {
        padRows: padTop,
        outdoor: !!(room.outdoor || room.openSky),
        platformStyle: room.platformStyle || "timber",
        backdropStyle: room.backdropStyle || null,
        roomPalette: room.roomPalette || null,
        roomHeight: h,
        roomWidth: w,
        floorSegments: room.floorSegments || null,
        ceilingCorbels: room.ceilingCorbels || [],
        archFeatures: room.archFeatures || [],
        platformSupports: room.platformSupports || [],
        waterRects: room.waterRects || [],
        notes: room.notes || [],
        traversalRoutes: room.traversalRoutes || null,
        bgRects: room.bgRects || [],
        windows: room.windows || [],
        wallArches: room.wallArches || [],
        fullPillars: room.fullPillars || [],
        portals: room.portals || [],
        props: room.props || [],
        v2Props: room.v2Props || [],
        activities: room.activities || [],
        waterRects: room.waterRects || (room.water ? [room.water] : []),
        miniboss: room.miniboss || null,
        pilasterCols: room.pilasterCols || null,
        moonbeams: !!room.moonbeams,
        useOptionATraversal: !!room.useOptionATraversal,
      },
      layerInstances: [
        { __identifier: "Spawns", __type: "Entities", __cWid: w, __cHei: fullH, gridTiles: [], intGridCsv: [], entityInstances },
        { __identifier: "Tiles", __type: "Tiles", __cWid: w, __cHei: fullH, gridTiles: tilesGrid, intGridCsv: [], entityInstances: [] },
        { __identifier: "Ropes", __type: "Tiles", __cWid: w, __cHei: fullH, gridTiles: ropesGrid, intGridCsv: [], entityInstances: [] },
        { __identifier: "Ledges", __type: "Tiles", __cWid: w, __cHei: fullH, gridTiles: ledgesGrid, intGridCsv: [], entityInstances: [] },
        { __identifier: "Collision", __type: "IntGrid", __cWid: w, __cHei: fullH, gridTiles: [], intGridCsv, entityInstances: [] },
      ],
    };
  },

  mergeIntoLdtk(ldtkData, blueprintData, authoredLdtk) {
    if (!authoredLdtk && !blueprintData) return ldtkData;
    const roomsList = (blueprintData && blueprintData.rooms) || [];
    const roomById = Object.fromEntries(roomsList.map((r) => [r.id, r]));
    const decorMap = (blueprintData && blueprintData.ldtkDecor) || {};
    const recordMap = Object.fromEntries(((blueprintData && blueprintData.records) || []).map((rec) => [rec.id, rec]));

    // Primary path: FAMINE_AUTHORING.ldtk is the authoritative source of truth for
    // all 29 Famine rooms (geometry, collision, tiles, spawns). Legacy ROOMS.json
    // only contributes non-geometry metadata (activities, water basins, wing meta).
    if (authoredLdtk && Array.isArray(authoredLdtk.levels) && authoredLdtk.levels.length > 0) {
      const defaultBg = authoredLdtk.defaultLevelBgColor || "#282F2C";
      const authoredById = new Set(authoredLdtk.levels.map((l) => l.identifier));

      const authoredLevels = authoredLdtk.levels.map((lvl) => {
        const room = roomById[lvl.identifier] || {};
        const w = Math.floor((lvl.pxWid || 0) / 16) || room.width || 24;
        const h = Math.floor((lvl.pxHei || 0) / 16) || room.height || 24;
        return {
          ...lvl,
          isLdtkAuthored: true,
          plainBgColor: lvl.__bgColor || defaultBg,
          roomMeta: {
            role: room.role || "standard",
            difficulty: room.difficulty || 1,
            hasCheckpoint: !!(room.checkpoints && room.checkpoints.length),
            displayName: room.displayName || lvl.identifier,
            district: room.district || "Famine",
            outdoor: !!(room.outdoor || room.openSky),
            wing: room.wing || "main",
            platformStyle: room.platformStyle || "timber",
            backdropStyle: room.backdropStyle || null,
          },
          blueprintDecor: {
            padRows: 0,
            outdoor: !!(room.outdoor || room.openSky),
            platformStyle: room.platformStyle || "timber",
            backdropStyle: room.backdropStyle || null,
            roomPalette: room.roomPalette || null,
            roomHeight: h,
            roomWidth: w,
            traversalRoutes: room.traversalRoutes || null,
            waterRects: room.waterRects || (room.water ? [room.water] : []),
            activities: room.activities || [],
            miniboss: room.miniboss || null,
            redesignRecord: recordMap[lvl.identifier] || null,
          },
        };
      });

      // Keep legacy FAMINE.ldtk templates absent from FamineAuthoring (e.g. Level_1..Level_3)
      // so focused 5-room unit tests keep passing unchanged.
      const preservedLegacy = ((ldtkData && ldtkData.levels) || [])
        .filter((lvl) => !authoredById.has(lvl.identifier))
        .map((lvl) =>
          decorMap[lvl.identifier] ? { ...lvl, blueprintDecor: decorMap[lvl.identifier] } : lvl,
        );

      return {
        ...ldtkData,
        defaultLevelBgColor: defaultBg,
        isLdtkAuthored: true,
        levels: [...preservedLegacy, ...authoredLevels],
      };
    }

    // Legacy fallback when authoredLdtk is not passed
    const padTop = blueprintData.padTop ?? 12;
    const padBot = blueprintData.padBottom ?? 12;
    const compiled = roomsList.map((r) => {
      const c = RoomBlueprints.compileRoom(r, padTop, padBot);
      if (recordMap[r.id]) {
        c.blueprintDecor.redesignRecord = recordMap[r.id];
      }
      return c;
    });
    const compiledById = Object.fromEntries(compiled.map((c) => [c.identifier, c]));
    const existingLevels = ldtkData.levels
      .filter((lvl) => !compiledById[lvl.identifier])
      .map((lvl) => {
        const next = decorMap[lvl.identifier] ? { ...lvl, blueprintDecor: decorMap[lvl.identifier] } : lvl;
        if (recordMap[lvl.identifier]) {
          next.blueprintDecor = { ...(next.blueprintDecor || {}), redesignRecord: recordMap[lvl.identifier] };
        }
        return next;
      });
    return { ...ldtkData, levels: [...existingLevels, ...compiled] };
  },
};
