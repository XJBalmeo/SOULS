// Runtime loader, room art attacher, and seamless world-coordinate stitcher
// for the 29-room Famine environmental redesign.
const FamineRedesign = (() => {
  const BLEND_DISTANCE = 176;
  const DECK_DISTANCE = 64;
  const MARKET_PORTAL_INSETS = new Set(["market_down", "market_ration", "market_return_dest"]);
  const GATE_SPECS = {
    "Famine_GrainVault:gate:exit": {
      prefix: "famine_gate_vault_",
      dir: "LEVELS/FAMINE/ART/FAMINE_GRAIN_VAULT/GATE/",
      layers: {
        rear: "REAR.png",
        fixed: "FRAME.png",
        closed: "LEAF-CLOSED.png",
        open: "LEAF-OPEN.png",
        moving: "LEAF.png",
      },
      canvas: { width: 136, height: 192, originX: 0.5, originY: 1 },
      depths: { rear: 1, leaf: 6, fixed: 7 },
      animation: {
        x: 31,
        y: 78,
        width: 74,
        height: 114,
        travel: 105,
        clip: { x: 31, y: 79, width: 74, height: 113 },
      },
    },
    "Famine_ThreshingBarn:gate:exit": {
      prefix: "famine_gate_barn_",
      dir: "LEVELS/FAMINE/ART/FAMINE_THRESHING_BARN/GATE/",
      layers: {
        rear: "REAR.png",
        fixed: "FRAME.png",
        closed: "LEAF-CLOSED.png",
        open: "LEAF-OPEN.png",
        moving: "LEAF.png",
        front: "FRONT.png", // near jamb, arch, and the east wall up to the top of the room
      },
      // The castle gatehouse (tools/art/room2.py).
      canvas: { width: 144, height: 208, originX: 0.5, originY: 1 },
      depths: { rear: 1, leaf: 6, fixed: 7, front: 10.6, frontUpper: 9.9, rim: 4.4 },
      // West of this canvas column FRAME is the jamb that sticks out: drawn under the fog (4.5), so it drifts over it.
      rimRight: 61,
      // From this canvas column east, FRONT is over the hero top to bottom, whatever he does (owner). West of
      // it (the masonry over the opening) FRONT stays behind him, and the ceiling keeps his head out of it.
      frontLeft: 103,
      // Solid masonry over the walkway, canvas px [left, right, underside]: the arch's intrados plus the 6 px his
      // hood is drawn above his hitbox, up to the LDtk roof at ceilingTop. East of the opening he is behind the wall.
      ceilingTop: 32,
      ceiling: [[35, 49, 125], [49, 53, 114], [53, 57, 105], [57, 61, 98], [61, 65, 93], [65, 69, 89], [69, 73, 86],
        [73, 77, 85], [77, 81, 84], [81, 85, 83], [85, 89, 84], [89, 93, 86], [93, 97, 90], [97, 101, 97],
        [101, 103, 108], [103, 144, 110]],
      animation: {
        shake: true, // jolts up like the trap wall (ArenaWall.lift)
        delay: 300,
        duration: 1300,
        x: 52,
        y: 74,
        width: 62,
        height: 134,
        travel: 130,
        clip: { x: 52, y: 74, width: 62, height: 134 },
      },
    },
  };

  // The cathedral gate of the 7-room map (tools/art/room5.py): iron-bound doors under a pointed arch.
  GATE_SPECS["Famine_PilgrimsRefuge:gate:cathedral"] = {
    prefix: "famine_gate_cathedral_",
    dir: "LEVELS/FAMINE/ART/FAMINE_PILGRIMS_REFUGE/GATE/",
    layers: { rear: "REAR.png", fixed: "FRAME.png", closed: "LEAF-CLOSED.png", open: "LEAF-OPEN.png", moving: "LEAF.png" },
    canvas: { width: 144, height: 208, originX: 0.5, originY: 1 },
    // The wall beside the doorway is the east half of the entrance's ENTRANCE_FRONT.png. Until the gate has
    // trapped him, it and the gate are behind the actors (10); afterwards they are over him, and he stops at faceX
    // (from the gate's x), just inside the room, past the end of the wall, rather than hidden behind it (owner 2026-12-18).
    wall: "famine_redesign_Famine_PilgrimsRefuge_entrance_front",
    depths: { rear: 1, leaf: 6, fixed: 7, wall: 12 }, // the right wall is always over him (owner)
    trap: { leaf: 10.4, fixed: 10.5, wall: 12, dust: 12.1, faceX: 96 },
    // Solid masonry over the walkway, as on the castle gate: this arch's intrados plus the 6 px of hood, up to the
    // LDtk roof at ceilingTop, and on east over the end wall. Open or closed; only the leaf's blocker goes.
    ceilingTop: 0,
    ceiling: [[37, 50, 138], [50, 54, 118], [54, 58, 105], [58, 62, 96], [62, 66, 89], [66, 70, 83], [70, 74, 78],
      [74, 78, 74], [78, 82, 75], [82, 86, 78], [86, 90, 81], [90, 94, 86], [94, 98, 93], [98, 102, 106], [102, 160, 126]],
    // The open west arch is the same doorway this many px west of the gate, so it gets the same ceiling.
    ceilingTwins: [-536],
    animation: { dust: "Famine_ThreshingBarn", duration: 850, x: 58, y: 64, width: 56, height: 144, travel: 74, clip: { x: 58, y: 64, width: 56, height: 144 } },
  };

  const smooth = (t) => {
    const v = Math.max(0, Math.min(1, t));
    return v * v * (3 - 2 * v);
  };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const parseRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const rgbCss = (v) =>
    "rgb(" + v.map((x) => Math.max(0, Math.min(255, Math.round(x)))).join(",") + ")";

  const DECK_WEIGHTS = (() => {
    const arr = new Float32Array(DECK_DISTANCE * 2);
    for (let col = 0; col < arr.length; col++) {
      const across = col >= DECK_DISTANCE;
      const dist = across ? col - DECK_DISTANCE : DECK_DISTANCE - 1 - col;
      const t = Math.max(0, Math.min(1, dist / (DECK_DISTANCE - 1)));
      arr[col] = 1 - t * t * (3 - 2 * t);
    }
    return arr;
  })();

  let backdropScratchCanvas = null;
  let backdropScratchCtx = null;

  function getBackdropScratch(sw, sh) {
    if (!backdropScratchCanvas) {
      backdropScratchCanvas = document.createElement("canvas");
      backdropScratchCanvas.width = sw;
      backdropScratchCanvas.height = sh;
      backdropScratchCtx = backdropScratchCanvas.getContext("2d");
    } else if (backdropScratchCanvas.width < sw || backdropScratchCanvas.height < sh) {
      backdropScratchCanvas.width = Math.max(backdropScratchCanvas.width, sw);
      backdropScratchCanvas.height = Math.max(backdropScratchCanvas.height, sh);
    }
    return backdropScratchCtx;
  }

  function texKey(roomTemplateId, plane) {
    return "famine_redesign_" + roomTemplateId + "_" + plane;
  }

  function getPackData(scene) {
    return (scene && scene.cache && scene.cache.json && scene.cache.json.get("famine_blueprints")) || null;
  }

  function getRecord(scene, templateId) {
    const pack = getPackData(scene);
    if (!pack || !Array.isArray(pack.records)) return null;
    return pack.records.find((r) => r.id === templateId) || null;
  }

  function queueArtFromData(scene, data) {
    if (!scene || !data || !Array.isArray(data.records)) return;
    for (const rec of data.records) {
      if (!rec || !rec.id) continue;
      if (!WorldGraph.MAP7.some(([t]) => t === rec.id)) continue; // only rooms on the map ship their art
      for (const plane of ["dressing", "deck"]) {
        const key = texKey(rec.id, plane);
        if (!scene.textures.exists(key)) {
          const override = typeof AreaArt !== "undefined" ? AreaArt.planePath(rec.id, plane) : null;
          scene.load.image(key, override || "LEVELS/FAMINE/ART/" + rec.id.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toUpperCase() + "/" + plane.toUpperCase() + ".png");
        }
      }
      if (typeof AreaArt !== "undefined") AreaArt.queueRoom(scene, rec.id); // optional FOREGROUND/LIGHT, manifest-gated
    }
  }

  function preload(scene) {
    if (!scene || !scene.load) return;
    for (const spec of Object.values(GATE_SPECS)) {
      for (const [layer, file] of Object.entries(spec.layers)) {
        const key = spec.prefix + layer;
        if (!scene.textures.exists(key)) {
          scene.load.image(key, spec.dir + file);
        }
      }
    }
    if (typeof AreaArt !== "undefined") AreaArt.preload(scene);
    const cached = getPackData(scene);
    if (cached) queueArtFromData(scene, cached);
    scene.load.once("filecomplete-json-famine_blueprints", (_key, _type, data) => {
      queueArtFromData(scene, data);
    });
  }

  function getGateSpec(activityId) {
    return GATE_SPECS[activityId] || null;
  }

  function shouldHidePortalStamp(scene, portalId) {
    return !!(MARKET_PORTAL_INSETS.has(portalId) && hasRoomArt(scene, "Famine_StarvationMarket"));
  }

  function hasRoomArt(scene, templateId) {
    if (!scene || !templateId) return false;
    return (
      !!getRecord(scene, templateId) &&
      scene.textures.exists(texKey(templateId, "dressing")) &&
      scene.textures.exists(texKey(templateId, "deck"))
    );
  }

  // Painted grass may rise this far above a ground top, and wall paint may reach this far past a wall face (px).
  const FRONT_GRASS_PX = 8;
  const FRONT_SIDE_PX = 4;

  // The hero walks behind solid ground and walls (Collision 1) but in front of platforms (2) and ropes (3),
  // as the old tile renderer did (solid tiles at depth 20, traversal at 5). DECK holds all of them, so a copy
  // of DECK at depth 11 is masked to the solid cells plus a thin band beside their open sides.
  function attachFront(scene, level, offsetX, offsetY, top, id, deck, light) {
    const col = (level.layerInstances || []).find((l) => l.__identifier === "Collision");
    if (!col || !col.intGridCsv) return {};
    const { __cWid: cols, __cHei: rows, intGridCsv: cells } = col;
    const at = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? -1 : cells[r * cols + c]);
    const shape = scene.make.graphics({ add: false });
    shape.fillStyle(0xffffff);
    // One rectangle per horizontal run, for each of: solid cells, the grass band above open tops.
    const runs = (r, test, draw) => {
      for (let c = 0; c < cols;) {
        if (!test(c)) { c++; continue; }
        const start = c;
        while (c < cols && test(c)) c++;
        draw(offsetX + start * 16, (c - start) * 16);
      }
    };
    for (let r = 0; r < rows; r++) {
      const y = offsetY + r * 16;
      runs(r, (c) => at(c, r) === 1, (x, w) => shape.fillRect(x, y, w, 16));
      runs(r, (c) => at(c, r) === 1 && at(c, r - 1) === 0, (x, w) => shape.fillRect(x, y - FRONT_GRASS_PX, w, FRONT_GRASS_PX));
      for (let c = 0; c < cols; c++) {
        if (at(c, r) !== 1) continue;
        if (at(c - 1, r) === 0) shape.fillRect(offsetX + c * 16 - FRONT_SIDE_PX, y, FRONT_SIDE_PX, 16);
        if (at(c + 1, r) === 0) shape.fillRect(offsetX + c * 16 + 16, y, FRONT_SIDE_PX, 16);
      }
    }
    const mask = shape.createGeometryMask();
    const deckFront = scene.add.image(offsetX, top, deck.texture.key).setOrigin(0, 0).setDepth(11).setMask(mask);
    let lightFront = null;
    if (light) {
      // The lit look of the covered ground: LIGHT kept only where DECK has paint (else it would shade the actor too).
      const key = texKey(id, "light_front");
      if (!scene.textures.exists(key)) {
        const src = light.texture.getSourceImage();
        const tex = scene.textures.createCanvas(key, src.width, src.height);
        const ctx = tex.getContext();
        ctx.drawImage(src, 0, 0);
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(deck.texture.getSourceImage(), 0, 0);
        tex.refresh();
      }
      lightFront = scene.add.image(offsetX, top, key).setOrigin(0, 0).setDepth(11.5).setBlendMode(light.blendMode).setMask(mask);
    }
    return { deckFront, lightFront, frontShape: shape };
  }

  function attachRoomArt(scene, level, offsetX, offsetY, roomId) {
    const id = level.identifier;
    const record =
      (level.blueprintDecor && level.blueprintDecor.redesignRecord) || getRecord(scene, id);
    if (!record) return null;

    const padRows = (level.blueprintDecor && level.blueprintDecor.padRows) || 0;
    const top = offsetY + padRows * 16;
    const xMargin = Number(record.dressingMargin) || 0;
    const dressing = scene.add
      .image(offsetX - xMargin, top, texKey(id, "dressing"))
      .setOrigin(0, 0)
      // The cathedral entrance's own wall overlaps both neighbours: its buttress closes the end of the market street.
      .setDepth(id === "Famine_PilgrimsRefuge" ? -1.9 : -2);
    // Its vault is painted on above the room, as far as the camera can look up.
    if (id === "Famine_PilgrimsRefuge") dressing.y -= Math.max(0, dressing.height - level.pxHei);
    const deck = scene.add
      .image(offsetX, top, texKey(id, "deck"))
      .setOrigin(0, 0)
      .setDepth(6);

    // Optional layers (only present when a manifest listed them): LIGHT adds at 16, FOREGROUND covers the hero at 25.
    let light = null;
    let foreground = null;
    if (scene.textures.exists(texKey(id, "light"))) {
      // Blend from LIGHT_SOURCES.json "blend" (NORMAL | SCREEN | ADD); ADD when absent (V1 candidates).
      const lsKey = "famine_lightsrc_" + id;
      const ls = scene.cache.json.exists(lsKey) ? scene.cache.json.get(lsKey) : null;
      const blendName = ls && typeof ls.blend === "string" ? ls.blend.toUpperCase() : "ADD";
      const blend = Phaser.BlendModes[blendName] !== undefined && ["NORMAL", "SCREEN", "ADD"].includes(blendName) ? Phaser.BlendModes[blendName] : Phaser.BlendModes.ADD;
      // Below the actors (10): ActorShade gives each actor one even shade instead, so a hard shadow edge never cuts a body.
      light = scene.add.image(offsetX, top, texKey(id, "light")).setOrigin(0, 0).setDepth(9.5).setBlendMode(blend);
    }
    const front = attachFront(scene, level, offsetX, offsetY, top, id, deck, light);
    // Optional window daylight drawn over the actors and the covered ground: SCREEN, so it only ever brightens.
    let lightBeams = null;
    if (scene.textures.exists(texKey(id, "light_beams"))) {
      lightBeams = scene.add.image(offsetX, top, texKey(id, "light_beams")).setOrigin(0, 0).setDepth(11.6).setBlendMode(Phaser.BlendModes.SCREEN);
    }
    if (typeof AreaArt !== "undefined") AreaArt.addAcid(scene, id, offsetX, top);
    if (scene.textures.exists(texKey(id, "foreground"))) {
      foreground = scene.add.image(offsetX, top, texKey(id, "foreground")).setOrigin(0, 0).setDepth(25);
    }

    // Optional second foreground (FOREGROUND_FAST.png) scrolling faster than the camera; factor from LIGHT_SOURCES.json
    // "fastForeground" (default 1.18). It lines up with the room when the camera is centred on the room.
    if (scene.textures.exists(texKey(id, "foreground_fast"))) {
      const fastSpec = scene.cache.json.exists("famine_lightsrc_" + id) ? scene.cache.json.get("famine_lightsrc_" + id) : null;
      const f = Math.max(1, Math.min(1.5, Number(fastSpec && fastSpec.fastForeground) || 1.18));
      const fast = scene.add.sprite(offsetX, top, texKey(id, "foreground_fast")).setOrigin(0, 0).setDepth(26).setScrollFactor(f, 1);
      // "fastAcid" in the same file: the image is a sheet of frames stacked top to bottom, drawn from room row "y".
      const sheet = fastSpec && fastSpec.fastAcid;
      if (sheet) {
        const key = texKey(id, "foreground_fast");
        const texture = scene.textures.get(key);
        const width = texture.getSourceImage().width;
        const frames = [];
        for (let i = 0; i < sheet.frames; i++) {
          if (!texture.has("f" + i)) texture.add("f" + i, 0, 0, i * sheet.h, width, sheet.h);
          frames.push({ key, frame: "f" + i });
        }
        if (!scene.anims.exists(key)) scene.anims.create({ key, frames, frameRate: sheet.rate, repeat: -1 });
        fast.play(key);
        fast.y = top + sheet.y;
      }
      // Art wider than the room hangs over both ends equally, so the layer still covers the screen at the edges
      // and overlaps the neighbouring room's.
      fast.x -= (fast.width - deck.width) / 2;
      fast.x += (offsetX + deck.width / 2 - scene.cameras.main.width / 2) * (f - 1);
    }

    const art = { x: offsetX, top, id, roomId: roomId || id, dressing, rear: dressing, deck, light, lightBeams, foreground, ...front };
    if (!scene.famineRedesignRooms) scene.famineRedesignRooms = new Map();
    if (!scene.famineRedesignByRoomId) scene.famineRedesignByRoomId = new Map();
    scene.famineRedesignRooms.set(id, art);
    if (roomId) scene.famineRedesignByRoomId.set(roomId, art);
    return art;
  }

  function fieldAt(room, x) {
    const left = room.left;
    const right = room.right;
    const x1 = room.entry.minX;
    const x2 = room.entry.maxX;
    const previous = left && x - x1 < BLEND_DISTANCE;
    const next = right && x2 - x < BLEND_DISTANCE;
    const neighbor = previous ? left : next ? right : null;
    const amount = neighbor
      ? 0.5 * (1 - smooth((previous ? x - x1 : x2 - x) / BLEND_DISTANCE))
      : 0;
    return {
      grade: room.grade.map((value, i) =>
        neighbor ? mix(value, neighbor.grade[i], amount) : value,
      ),
      outside: room.outside + (neighbor ? neighbor.outside - room.outside : 0) * amount,
    };
  }

  function addLayer(scene, keys, key, x, y, w, h, depth, paint) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const texture = scene.textures.createCanvas(key, w, h);
    keys.push(key);
    const ctx = texture.context;
    ctx.imageSmoothingEnabled = false;
    paint(ctx);
    texture.refresh();
    return scene.add.image(x, y, key).setOrigin(0, 0).setDepth(depth);
  }

  function drawBackdrop(ctx, room, top, height, datum, phase, xStart = room.entry.minX, drawWidth = room.entry.maxX - room.entry.minX) {
    const width = drawWidth;
    const sw = Math.ceil(width / 4);
    const sh = Math.ceil(height / 4);
    const tmpCtx = getBackdropScratch(sw, sh);
    const img = tmpCtx.createImageData(sw, sh);
    const px = img.data;

    const left = room.left;
    const right = room.right;
    const x1 = room.entry.minX;
    const x2 = room.entry.maxX;
    const g0r = room.grade[0][0], g0g = room.grade[0][1], g0b = room.grade[0][2];
    const g1r = room.grade[1][0], g1g = room.grade[1][1], g1b = room.grade[1][2];
    const g2r = room.grade[2][0], g2g = room.grade[2][1], g2b = room.grade[2][2];

    let prevMortarBucket = -1;
    const mortarYStart = Math.ceil(top / 16) * 16;
    const mortarYEnd = top + height;

    for (let sx = 0; sx < sw; sx++) {
      const loc = sx * 4;
      const x = xStart + loc;
      const fx = x + 2;
      const previous = left && fx >= x1 && fx - x1 < BLEND_DISTANCE;
      const next = right && fx <= x2 && x2 - fx < BLEND_DISTANCE;
      const neighbor = previous ? left : next ? right : null;
      const amount = neighbor
        ? 0.5 * (1 - smooth((previous ? fx - x1 : x2 - fx) / BLEND_DISTANCE))
        : 0;

      const ng = neighbor ? neighbor.grade : null;
      const skyR = ng ? g0r + (ng[0][0] - g0r) * amount : g0r;
      const skyG = ng ? g0g + (ng[0][1] - g0g) * amount : g0g;
      const skyB = ng ? g0b + (ng[0][2] - g0b) * amount : g0b;
      const horR = ng ? g1r + (ng[1][0] - g1r) * amount : g1r;
      const horG = ng ? g1g + (ng[1][1] - g1g) * amount : g1g;
      const horB = ng ? g1b + (ng[1][2] - g1b) * amount : g1b;
      const stnR = ng ? g2r + (ng[2][0] - g2r) * amount : g2r;
      const stnG = ng ? g2g + (ng[2][1] - g2g) * amount : g2g;
      const stnB = ng ? g2b + (ng[2][2] - g2b) * amount : g2b;
      const outside = room.outside + (neighbor ? neighbor.outside - room.outside : 0) * amount;
      const invOut = 1 - outside;

      const crR = (skyR + (stnR - skyR) * 0.56) * 0.85 + 15 * 0.15;
      const crG = (skyG + (stnG - skyG) * 0.56) * 0.85 + 19 * 0.15;
      const crB = (skyB + (stnB - skyB) * 0.56) * 0.85 + 25 * 0.15;

      const h0 = datum - 163 + Math.round(18 * Math.sin(x / 154 + phase) + 12 * Math.sin(x / 65 + phase));
      const h1 = datum - 116 + Math.round(18 * Math.sin(x / 174 + phase + 1) + 12 * Math.sin(x / 73 + phase));
      const h2 = datum - 69 + Math.round(18 * Math.sin(x / 194 + phase + 2) + 12 * Math.sin(x / 81 + phase));

      const d0r = horR + (stnR - horR) * 0.25, d0g = horG + (stnG - horG) * 0.25, d0b = horB + (stnB - horB) * 0.25;
      const d1r = horR + (stnR - horR) * 0.47, d1g = horG + (stnG - horG) * 0.47, d1b = horB + (stnB - horB) * 0.47;
      const d2r = horR + (stnR - horR) * 0.70, d2g = horG + (stnG - horG) * 0.70, d2b = horB + (stnB - horB) * 0.70;

      // Ruin 0
      const lot0 = Math.floor(x / 180);
      const cen0 = lot0 * 180 + Math.round(180 * (0.43 + Math.sin(lot0 * 5 + phase) * 0.14));
      const off0 = Math.abs(x - cen0);
      let r0Top = 1e9, r0Bot = -1e9;
      if (off0 <= 14 + Math.round(7 * (1 + Math.sin(lot0 * 3 + phase))) && Math.sin(lot0 * 14 + phase) >= -0.54) {
        r0Bot = datum - 143 + Math.round(18 * Math.sin(cen0 / 154 + phase) + 12 * Math.sin(cen0 / 65 + phase));
        r0Top = r0Bot - 52 - Math.round(Math.sin(lot0 * 2.5 + phase) * 10) + Math.round(off0 * 0.7);
      }

      // Ruin 1
      const lot1 = Math.floor((x + 53) / 253);
      const cen1 = lot1 * 253 - 53 + Math.round(253 * (0.43 + Math.sin(lot1 * 5 + phase) * 0.14));
      const off1 = Math.abs(x - cen1);
      let r1Top = 1e9, r1Bot = -1e9;
      if (off1 <= 14 + Math.round(7 * (1 + Math.sin(lot1 * 3 + 1 + phase))) && Math.sin(lot1 * 14 + phase + 1) >= -0.54) {
        r1Bot = datum - 96 + Math.round(18 * Math.sin(cen1 / 174 + phase + 1) + 12 * Math.sin(cen1 / 73 + phase));
        r1Top = r1Bot - 68 - Math.round(Math.sin(lot1 * 2.5 + phase) * 10) + Math.round(off1 * 0.46);
      }

      for (let sy = 0; sy < sh; sy++) {
        const y = top + sy * 4;
        const glow = smooth((y - datum + 326) / 393);
        let airR = skyR + (horR - skyR) * glow;
        let airG = skyG + (horG - skyG) * glow;
        let airB = skyB + (horB - skyB) * glow;

        if (y >= h0) {
          airR = d0r; airG = d0g; airB = d0b;
        } else if (y >= r0Top && y < r0Bot) {
          airR = d0r + (stnR - d0r) * 0.16;
          airG = d0g + (stnG - d0g) * 0.16;
          airB = d0b + (stnB - d0b) * 0.16;
        }
        if (y >= h1) {
          airR = d1r; airG = d1g; airB = d1b;
        } else if (y >= r1Top && y < r1Bot) {
          airR = d1r + (stnR - d1r) * 0.16;
          airG = d1g + (stnG - d1g) * 0.16;
          airB = d1b + (stnB - d1b) * 0.16;
        }
        if (y >= h2) {
          airR = d2r; airG = d2g; airB = d2b;
        }

        const wt = 0.1 + 0.1 * glow;
        const wallR = crR + (stnR - crR) * wt;
        const wallG = crG + (stnG - crG) * wt;
        const wallB = crB + (stnB - crB) * wt;

        const idx = (sy * sw + sx) * 4;
        px[idx] = Math.round(wallR * invOut + airR * outside);
        px[idx + 1] = Math.round(wallG * invOut + airG * outside);
        px[idx + 2] = Math.round(wallB * invOut + airB * outside);
        px[idx + 3] = 255;
      }
    }

    tmpCtx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(backdropScratchCanvas, 0, 0, sw, sh, 0, 0, sw * 4, sh * 4);

    for (let loc = 0; loc < width; loc += 4) {
      const x = xStart + loc;
      const fx = x + 2;
      const previous = left && fx >= x1 && fx - x1 < BLEND_DISTANCE;
      const next = right && fx <= x2 && x2 - fx < BLEND_DISTANCE;
      const neighbor = previous ? left : next ? right : null;
      const amount = neighbor
        ? 0.5 * (1 - smooth((previous ? fx - x1 : x2 - fx) / BLEND_DISTANCE))
        : 0;
      const outside = room.outside + (neighbor ? neighbor.outside - room.outside : 0) * amount;
      if (outside >= 0.98) continue;
      const alpha = (1 - outside) * 0.28;
      const bucket = Math.round(alpha * 1000);
      if (bucket !== prevMortarBucket) {
        prevMortarBucket = bucket;
        ctx.fillStyle = "rgba(6,10,13," + alpha + ")";
      }
      const w = Math.min(4, width - loc);
      for (let y = mortarYStart; y < mortarYEnd; y += 16) {
        const row = Math.floor(y / 16);
        ctx.fillRect(loc, y - top, w, 1);
        const joint = ((row & 1) * 24 + 48) % 48;
        const offsetMod = ((x % 48) + 48) % 48;
        const aligned = x + ((joint - offsetMod + 48) % 48);
        if (aligned < x + w) ctx.fillRect(aligned - xStart, y - top, 1, 15);
      }
    }
  }

  function drawDeckJoin(ctx, left, right, y) {
    const w = DECK_DISTANCE * 2;
    const h = ctx.canvas.height;
    const add = (part, offset) => {
      const image = part.art.deck.texture.source[0].image;
      const clipWidth = Math.min(DECK_DISTANCE, image.width);
      ctx.drawImage(
        image,
        offset === 0 ? image.width - clipWidth : 0,
        0,
        clipWidth,
        image.height,
        offset,
        part.art.top - y,
        clipWidth,
        image.height,
      );
    };
    add(left, 0);
    add(right, DECK_DISTANCE);
    const data = ctx.getImageData(0, 0, w, h);
    const pixels = data.data;
    for (let row = 0; row < h; row++) {
      const a = (row * w + DECK_DISTANCE - 1) * 4;
      const b = a + 4;
      if (pixels[a + 3] !== 255 || pixels[b + 3] !== 255) continue;
      const s0 = (pixels[b] - pixels[a]) * 0.5;
      const s1 = (pixels[b + 1] - pixels[a + 1]) * 0.5;
      const s2 = (pixels[b + 2] - pixels[a + 2]) * 0.5;
      for (let col = 0; col < w; col++) {
        const cell = (row * w + col) * 4;
        if (pixels[cell + 3] !== 255) continue;
        const signedWeight = col >= DECK_DISTANCE ? -DECK_WEIGHTS[col] : DECK_WEIGHTS[col];
        pixels[cell] += s0 * signedWeight;
        pixels[cell + 1] += s1 * signedWeight;
        pixels[cell + 2] += s2 * signedWeight;
      }
    }
    ctx.putImageData(data, 0, 0);
  }

  function drawThreshold(ctx, left, right) {
    const stone = mix(left.grade[2], right.grade[2], 0.5);
    const shadow = mix(stone, [8, 12, 18], 0.65);
    const trim = mix(stone, [174, 162, 133], 0.25);
    const x = ctx.canvas.width / 2;
    const y = ctx.canvas.height;
    function archPath(half, base, spring, rise) {
      const points = [];
      for (let i = 0; i <= 20; i++) {
        const a = (i * Math.PI) / 20;
        points.push([x + Math.round(Math.cos(a) * half), spring - Math.round(Math.sin(a) * rise)]);
      }
      return [[x + half, base], ...points, [x - half, base]];
    }
    function polygon(points, fill) {
      ctx.beginPath();
      points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    polygon(archPath(55, y, 49, 38), rgbCss(shadow));
    polygon(archPath(49, y, 50, 35), rgbCss(stone));
    const tunnel = ctx.createLinearGradient(0, 21, 0, y);
    tunnel.addColorStop(0, rgbCss(mix(stone, [8, 12, 18], 0.78)));
    tunnel.addColorStop(1, rgbCss(mix(stone, [8, 12, 18], 0.43)));
    polygon(archPath(38, y, 52, 31), tunnel);
    for (const side of [-1, 1]) {
      const p = x + side * 43;
      ctx.fillStyle = rgbCss(trim);
      ctx.fillRect(p - 9, 47, 18, 3);
      ctx.fillRect(p - 11, y - 10, 22, 2);
      ctx.fillRect(p - 2, 53, 2, y - 53);
      ctx.fillRect(p - 7, y - 6, 14, 2);
      for (let yy = 56; yy < y - 7; yy += 13) {
        ctx.fillStyle = rgbCss(shadow);
        ctx.fillRect(p - 5, yy, 10, 1);
      }
    }
    for (let i = 1; i < 10; i++) {
      const a = (i * Math.PI) / 10;
      ctx.fillStyle = rgbCss(trim);
      ctx.fillRect(x + Math.round(Math.cos(a) * 45) - 1, 50 - Math.round(Math.sin(a) * 34), 3, 2);
    }
  }

  function applySeams(scene) {
    cleanup(scene);
    const pack = getPackData(scene);
    if (!pack || !Array.isArray(pack.rooms) || !Array.isArray(pack.records)) return [];
    const authored = new Map(pack.rooms.map((r) => [r.id, r]));
    const profile = new Map(pack.records.map((r) => [r.id, r]));
    const wings = new Map();
    const keys = [];

    for (const entry of scene.roomEntries || []) {
      const art =
        (scene.famineRedesignByRoomId && scene.famineRedesignByRoomId.get(entry.roomId)) ||
        (scene.famineRedesignRooms && scene.famineRedesignRooms.get(entry.template));
      const spec = authored.get(entry.template);
      const record = profile.get(entry.template);
      if (!art || !spec || !record) continue;
      const row = {
        entry,
        art,
        spec,
        grade: record.palette.map(parseRgb),
        outside: Number(record.openSky),
      };
      if (!wings.has(entry.wing)) wings.set(entry.wing, []);
      wings.get(entry.wing).push(row);
    }

    scene.famineRedesignSeams = [];
    for (const [wing, list] of wings) {
      list.sort((a, b) => a.entry.minX - b.entry.minX);
      for (let i = 1; i < list.length; i++) {
        const left = list[i - 1];
        const right = list[i];
        const x = right.entry.minX;
        const floorY = right.art.top + right.spec.floorL * 16;
        if (
          left.entry.maxX !== x ||
          left.spec.closedRight ||
          right.spec.closedLeft ||
          left.art.top + left.spec.floorR * 16 !== floorY
        ) {
          continue;
        }
        left.right = right;
        right.left = left;
        const kind = left.outside !== right.outside ? "threshold" : left.outside ? "outdoor" : "indoor";
        scene.famineRedesignSeams.push({
          x,
          floorY,
          from: left.entry.template,
          to: right.entry.template,
          wing,
          kind,
        });
      }
      const datum = list[0].art.top + list[0].spec.floorL * 16;
      const phase = wing.length * 0.63;
      const wingMinY = Math.min(...list.map((r) => r.entry.minY));
      const wingMaxY = Math.max(...list.map((r) => r.entry.maxY));
      for (let i = 0; i < list.length; i++) {
        const room = list[i];
        const { entry, art } = room;
        const westPad = i === 0 ? 560 : 0;
        const eastPad = i === list.length - 1 ? 560 : 0;
        const xStart = entry.minX - westPad;
        const drawWidth = entry.maxX - entry.minX + westPad + eastPad;
        const top = Math.max(wingMinY - 256, entry.minY - 320);
        const height = Math.min(wingMaxY + 256, entry.maxY + 320) - top;
        const skipSky = typeof AreaArt !== "undefined" && AreaArt.coversRoom(scene, entry.template);
        if (!skipSky) art.backdrop = addLayer(scene, keys, "famine_sky_" + entry.roomId, xStart, top, drawWidth, height, -4, (ctx) =>
          drawBackdrop(ctx, room, top, height, datum, phase, xStart, drawWidth),
        );
        if (!room.right) continue;
        const next = room.right;
        const xJoin = entry.maxX;
        const floorY = art.top + room.spec.floorR * 16;
        const y = floorY - 304;
        // The castle wall stands on this seam: blending the two decks would smear its stones.
        const atWall = entry.template === "Famine_ThreshingBarn" && next.entry.template === "Famine_StarvationMarket";
        if (!atWall) addLayer(scene, keys, "famine_join_" + entry.roomId, xJoin - DECK_DISTANCE, y, DECK_DISTANCE * 2, 528, 7, (ctx) =>
          drawDeckJoin(ctx, room, next, y),
        );
        const suppressThreshold =
          (entry.template === "Famine_GrainVault" && next.entry.template === "Famine_Aqueduct") ||
          (entry.template === "Famine_ThreshingBarn" && next.entry.template === "Famine_StarvationMarket") ||
          // The cathedral entrance paints its own pointed arches at both ends.
          entry.template === "Famine_PilgrimsRefuge" || next.entry.template === "Famine_PilgrimsRefuge";
        if ((!room.outside || !next.outside) && !suppressThreshold) {
          addLayer(scene, keys, "famine_threshold_" + entry.roomId, xJoin - 56, floorY - 112, 112, 112, -1, (ctx) =>
            drawThreshold(ctx, room, next),
          );
        }
      }
    }
    scene.famineRedesignSeamKeys = keys;
    if (typeof AreaArt !== "undefined") AreaArt.setup(scene);
    return scene.famineRedesignSeams;
  }

  function cleanup(scene) {
    if (!scene) return;
    if (Array.isArray(scene.famineRedesignSeamKeys)) {
      for (const key of scene.famineRedesignSeamKeys) {
        if (scene.textures && scene.textures.exists(key)) {
          scene.textures.remove(key);
        }
      }
    }
    scene.famineRedesignSeamKeys = [];
  }

  return {
    preload,
    getRecord,
    getGateSpec,
    shouldHidePortalStamp,
    hasRoomArt,
    attachRoomArt,
    applySeams,
    cleanup,
  };
})();
