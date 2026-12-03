// Manages the non-linear 20-room Famine world topology, 3 vertical strata
// (Main Causeway, High Ramparts, Sunken Bone Crypts), seamless door stitching,
// and bidirectional branch portals. Also supports legacy linear room lists
// for backward-compatible 5-room test fixtures.
const WorldGraph = {
  WING_OFFSET_Y: {
    main: 0,
    ramparts: -1400,
    crypts: 1400,
  },

  build20RoomPlan(ldtkData, seed) {
    const exists = (id) => ldtkData.levels.some((l) => l.identifier === id);
    const rng = new Phaser.Math.RandomDataGenerator([String(seed)]);
    const shufflePair = (a, b) => (rng.integerInRange(0, 1) === 0 ? [a, b] : [b, a]);

    // Check whether expanded 20-room blueprints are present
    const expandedReady = [
      "Famine_WitheredCourtyard",
      "Famine_ShatteredBridge",
      "Famine_GallowsOverlook",
      "Famine_WeepingRamparts",
      "Famine_SunkenCistern",
      "Famine_PenitentCloister",
    ].every(exists);

    if (!expandedReady) {
      const legacy = ["Level_1", "Level_2", "Level_3"].filter(exists);
      const templates = ["Level_0", ...legacy, "Level_4"].filter(exists);
      return {
        entries: templates.map((template, i) => ({ id: "famine-room-" + i, template, wing: "main" })),
        templates,
      };
    }

    const outskirts = shufflePair("Famine_WitheredCourtyard", "Famine_ShatteredBridge");
    const rampartMid = shufflePair("Famine_BellTower", "Famine_SkybridgeSpire");

    // 12 Main Causeway rooms (including Level_0 start & Level_4 Hollow King boss hall)
    const mainList = [
      "Level_0",
      outskirts[0],
      outskirts[1],
      "Famine_GallowsOverlook",
      "Famine_BlightedOrchard",
      "Famine_StarvationMarket",
      "Famine_CollapsedCloister",
      "Famine_SealedGranary",
      "Famine_Aqueduct",
      "Famine_Cathedral",
      "Famine_PenitentCloister",
      "Level_4",
    ];

    // 4 High Outdoor Ramparts rooms (Y = -1400)
    const rampartsList = [
      "Famine_WeepingRamparts",
      rampartMid[0],
      rampartMid[1],
      "Famine_WatchersParapet",
    ];

    // 4 Subterranean Sunken Crypts rooms (Y = +1400)
    const cryptsList = [
      "Famine_SunkenCistern",
      "Famine_PilgrimsRefuge",
      "Famine_OssuaryPassage",
      "Famine_CharnelVault",
    ];

    const entries = [];
    let idx = 0;
    for (const [wing, list] of [["main", mainList], ["ramparts", rampartsList], ["crypts", cryptsList]]) {
      for (const template of list) {
        if (!exists(template)) continue;
        entries.push({ id: "famine-room-" + idx, template, wing });
        idx++;
      }
    }
    return {
      entries,
      templates: entries.map((e) => e.template),
    };
  },

  findDoor(level, dir) {
    const spawns = level.layerInstances.find((ly) => ly.__identifier === "Spawns");
    if (!spawns) return null;
    return spawns.entityInstances.find((e) => {
      if (e.__identifier !== "Door") return false;
      const f = e.fieldInstances.find((fi) => fi.__identifier === "direction");
      return f && f.__value && f.__value.toLowerCase() === dir;
    }) || null;
  },

  layoutWorld(ldtkData, roomEntries) {
    const placements = [];
    const byWing = { main: [], ramparts: [], crypts: [] };
    roomEntries.forEach((entry, index) => {
      const wing = entry.wing || "main";
      if (!byWing[wing]) byWing[wing] = [];
      byWing[wing].push({ ...entry, roomIndex: index, wing });
    });

    const globalBounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    const wingBounds = {};
    const byTemplate = {};

    const layoutWing = (wingName, list, initialX, initialY) => {
      if (!list || !list.length) return;
      const wb = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
      let currentRightDoor = null;

      for (let k = 0; k < list.length; k++) {
        const entry = list[k];
        const level = ldtkData.levels.find((l) => l.identifier === entry.template);
        if (!level) continue;
        const leftDoor = WorldGraph.findDoor(level, "left");
        const rightDoor = WorldGraph.findDoor(level, "right");

        let offsetX = initialX;
        let offsetY = initialY;
        if (k > 0 && currentRightDoor && leftDoor) {
          offsetX = currentRightDoor.absX + currentRightDoor.width - leftDoor.px[0];
          offsetY = currentRightDoor.absY - leftDoor.px[1];
        } else if (k > 0 && currentRightDoor) {
          offsetX = currentRightDoor.absX + currentRightDoor.width;
          offsetY = currentRightDoor.absY - 256;
        }

        const w = level.pxWid || 800;
        const h = level.pxHei || 800;
        const placement = {
          ...entry,
          level,
          offsetX,
          offsetY,
          width: w,
          height: h,
          leftDoor,
          rightDoor,
        };
        placements.push(placement);
        byTemplate[entry.template] = placement;

        wb.minX = Math.min(wb.minX, offsetX);
        wb.minY = Math.min(wb.minY, offsetY);
        wb.maxX = Math.max(wb.maxX, offsetX + w);
        wb.maxY = Math.max(wb.maxY, offsetY + h);

        globalBounds.minX = Math.min(globalBounds.minX, offsetX);
        globalBounds.minY = Math.min(globalBounds.minY, offsetY);
        globalBounds.maxX = Math.max(globalBounds.maxX, offsetX + w);
        globalBounds.maxY = Math.max(globalBounds.maxY, offsetY + h);

        currentRightDoor = rightDoor
          ? {
              absX: offsetX + rightDoor.px[0],
              absY: offsetY + rightDoor.px[1],
              width: rightDoor.width || 32,
              height: rightDoor.height || 32,
            }
          : null;
      }

      if (wb.minX < Infinity) wingBounds[wingName] = wb;
    };

    // Stitch main causeway first so upper & lower wings align directly above/below their portal hubs
    layoutWing("main", byWing.main, 0, WorldGraph.WING_OFFSET_Y.main);

    const gallowsPl = byTemplate["Famine_GallowsOverlook"];
    const rampartsStartX = gallowsPl ? gallowsPl.offsetX : 1200;
    layoutWing("ramparts", byWing.ramparts, rampartsStartX, WorldGraph.WING_OFFSET_Y.ramparts);

    const marketPl = byTemplate["Famine_StarvationMarket"];
    const cryptsStartX = marketPl ? marketPl.offsetX : 2200;
    layoutWing("crypts", byWing.crypts, cryptsStartX, WorldGraph.WING_OFFSET_Y.crypts);

    // Extra custom wings if any
    for (const [wingName, list] of Object.entries(byWing)) {
      if (wingName === "main" || wingName === "ramparts" || wingName === "crypts") continue;
      layoutWing(wingName, list, 0, WorldGraph.WING_OFFSET_Y[wingName] || 2800);
    }

    if (globalBounds.minX === Infinity) {
      globalBounds.minX = 0;
      globalBounds.minY = 0;
      globalBounds.maxX = 800;
      globalBounds.maxY = 800;
    }

    return { placements, wingBounds, globalBounds };
  },
};
