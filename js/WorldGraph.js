// Manages the non-linear Famine world topology (29-room core world + 20-room & 5-room
// backward-compatible layouts), 4 vertical strata (Main Causeway, High Ramparts,
// Sunken Bone Crypts, Side Ration Hall), seamless door stitching, and branch portals.
const WorldGraph = {
  WING_OFFSET_Y: {
    main: 0,
    ramparts: -2800,
    crypts: 2800,
    side: 5400,
  },

  // The Famine map (owner, 2026-12-16; docs/MAP_PLAN.md): rooms 0-6 in order.
  // The other rooms stay in the data but are not part of the map.
  MAP7: [
    ["Level_0", "main"], // 0 start, shrine
    ["Famine_WitheredCourtyard", "main"], // 1
    ["Famine_ThreshingBarn", "main"], // 2 miniboss, gate behind it
    ["Famine_StarvationMarket", "main"], // 3
    ["Famine_MarketRoofwalk", "ramparts"], // 4 above room 3, Cathedral Key
    ["Famine_PilgrimsRefuge", "main"], // 5 shrine, locked cathedral gate
    ["Level_4", "main"], // 6 cathedral, final boss
  ],

  isMap7(entries) {
    return !!entries && entries.length === WorldGraph.MAP7.length &&
      entries.every((e, i) => e.template === WorldGraph.MAP7[i][0]);
  },

  buildCoreWorldPlan(ldtkData, seed) {
    if (!WorldGraph.MAP7.every(([t]) => ldtkData.levels.some((l) => l.identifier === t))) {
      return WorldGraph.build20RoomPlan(ldtkData, seed);
    }
    const entries = WorldGraph.MAP7.map(([template, wing], i) => ({ id: "famine-room-" + i, template, wing }));
    return { entries, templates: entries.map((e) => e.template) };
  },

  // What the 7-room map changes in those rooms. Returns a copy; the loaded data is untouched.
  map7Level(level) {
    const id = level.identifier;
    if (!WorldGraph.MAP7.some(([t]) => t === id)) return level;
    const decor = { ...(level.blueprintDecor || {}) };
    const meta = { ...(level.roomMeta || {}) };
    const layers = level.layerInstances.map((ly) =>
      ly.__identifier === "Spawns" ? { ...ly, entityInstances: ly.entityInstances.map((e) => ({ ...e })) } : ly);
    const spawns = layers.find((ly) => ly.__identifier === "Spawns");
    const setPortal = (portalId, label, col, floorRow) => {
      const portal = spawns.entityInstances.find((e) => e.__identifier === "BranchPortal" &&
        e.fieldInstances.some((f) => f.__identifier === "portalId" && f.__value === portalId));
      if (!portal) return;
      portal.fieldInstances = portal.fieldInstances.map((f) => (f.__identifier === "label" ? { ...f, __value: label } : f));
      if (col !== undefined) portal.px = [col * 16, floorRow * 16 - portal.height];
    };
    const addActivity = (act) => { decor.activities = [...(decor.activities || []), act]; };

    if (id === "Famine_ThreshingBarn") {
      // No shrine here; the exit gate is sealed to the roof so a double jump cannot clear it.
      spawns.entityInstances = spawns.entityInstances.filter((e) => e.__identifier !== "Checkpoint");
      meta.hasCheckpoint = false;
      decor.activities = (decor.activities || []).map((a) => (a.kind === "gate" ? { ...a, blockHeight: 200 } : a));
    } else if (id === "Famine_StarvationMarket") {
      setPortal("market_return_dest", "Up to the Roofwalk");
    } else if (id === "Famine_MarketRoofwalk") {
      // Arrive at the west end, so the key at the far east end has to be reached. The stair the
      // room came with (col 82) stays as a second way down, beside the key.
      const east = spawns.entityInstances.find((e) => e.__identifier === "BranchPortal");
      spawns.entityInstances.push({
        ...east,
        fieldInstances: east.fieldInstances.map((f) =>
          f.__identifier === "portalId" ? { ...f, __value: "roof_east_down" }
            : f.__identifier === "label" ? { ...f, __value: "Down to the Market" } : f),
      });
      setPortal("market_return_src", "Down to the Market", 6, 31);
      addActivity({ id: "Famine_MarketRoofwalk:key", kind: "key", name: "Cathedral Key", col: 92, row: 17, flag: "cathedral_key" });
    } else if (id === "Famine_PilgrimsRefuge") {
      addActivity({
        id: "Famine_PilgrimsRefuge:gate:cathedral", kind: "gate", name: "Cathedral Gate", col: 55, row: 23,
        keyFlag: "cathedral_key", requiredFlag: "cathedral_unlocked", blockHeight: 200,
        lockHint: "You need the Cathedral Key: search above the market.",
      });
    } else if (id === "Level_4") {
      meta.displayName = "Cathedral of Empty Prayers";
    }
    return { ...level, roomMeta: meta, blueprintDecor: decor, layerInstances: layers };
  },

  build20RoomPlan(ldtkData, seed) {
    const exists = (id) => ldtkData.levels.some((l) => l.identifier === id);
    const rng = new Phaser.Math.RandomDataGenerator([String(seed)]);
    const shufflePair = (a, b) => (rng.integerInRange(0, 1) === 0 ? [a, b] : [b, a]);

    // Check whether full 29-room Atlas V2 core topology is present
    const core29Ready = [
      "Famine_Millworks",
      "Famine_ThreshingBarn",
      "Famine_MarketRoofwalk",
      "Famine_SiloStack",
      "Famine_GrainVault",
      "Famine_PumpStation",
      "Famine_ConfessionHall",
      "Famine_RoyalApproach",
      "Famine_RationHall",
    ].every(exists);

    if (core29Ready) {
      const mainList = [
        "Level_0",
        "Famine_WitheredCourtyard",
        "Famine_ShatteredBridge",
        "Famine_GallowsOverlook",
        "Famine_BlightedOrchard",
        "Famine_Millworks",
        "Famine_ThreshingBarn",
        "Famine_StarvationMarket",
        "Famine_MarketRoofwalk",
        "Famine_CollapsedCloister",
        "Famine_SealedGranary",
        "Famine_SiloStack",
        "Famine_GrainVault",
        "Famine_Aqueduct",
        "Famine_PumpStation",
        "Famine_Cathedral",
        "Famine_ConfessionHall",
        "Famine_PenitentCloister",
        "Famine_RoyalApproach",
        "Level_4",
      ];
      const rampartsList = [
        "Famine_WeepingRamparts",
        "Famine_BellTower",
        "Famine_SkybridgeSpire",
        "Famine_WatchersParapet",
      ];
      const cryptsList = [
        "Famine_SunkenCistern",
        "Famine_PilgrimsRefuge",
        "Famine_OssuaryPassage",
        "Famine_CharnelVault",
      ];
      const sideList = ["Famine_RationHall"];

      const entries = [];
      let idx = 0;
      for (const [wing, list] of [
        ["main", mainList],
        ["ramparts", rampartsList],
        ["crypts", cryptsList],
        ["side", sideList],
      ]) {
        for (const template of list) {
          if (!exists(template)) continue;
          entries.push({ id: "famine-room-" + idx, template, wing });
          idx++;
        }
      }
      return { entries, templates: entries.map((e) => e.template) };
    }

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

    // 4 High Outdoor Ramparts rooms (Y = -2800)
    const rampartsList = [
      "Famine_WeepingRamparts",
      rampartMid[0],
      rampartMid[1],
      "Famine_WatchersParapet",
    ];

    // 4 Subterranean Sunken Crypts rooms (Y = +2800)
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
    const byWing = { main: [], ramparts: [], crypts: [], side: [] };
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

    const gallowsPl = byTemplate["Famine_GallowsOverlook"] || byTemplate["Famine_StarvationMarket"];
    const rampartsStartX = gallowsPl ? gallowsPl.offsetX : 1200;
    layoutWing("ramparts", byWing.ramparts, rampartsStartX, WorldGraph.WING_OFFSET_Y.ramparts);

    const marketPl = byTemplate["Famine_StarvationMarket"];
    const cryptsStartX = marketPl ? marketPl.offsetX : 2200;
    layoutWing("crypts", byWing.crypts, cryptsStartX, WorldGraph.WING_OFFSET_Y.crypts);

    const sideStartX = marketPl ? marketPl.offsetX + 400 : 2600;
    layoutWing("side", byWing.side, sideStartX, WorldGraph.WING_OFFSET_Y.side);

    // Extra custom wings if any
    for (const [wingName, list] of Object.entries(byWing)) {
      if (wingName === "main" || wingName === "ramparts" || wingName === "crypts" || wingName === "side") continue;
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
