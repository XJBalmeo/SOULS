// Optional area/room art layers and sparse ambience (MAP_AREA1_V1 contract, ART_DIRECTION 5.1-5.7).
// - Area parallax strips (BG_FAR/MID1/MID2/NEAR), screen-fixed, shown only in rooms of that area.
// - Per-room FOREGROUND and LIGHT layers are attached by FamineRedesign.attachRoomArt.
// - Ambience: dust motes in light shafts, depth-scaled ash, LIGHT flicker, drifting fog.
//
// Which files exist is known from a manifest, so a missing optional file never causes a request.
// Normal play: the owner-approved art listed in INTEGRATED (LEVELS/FAMINE/ART/); rooms with no file listed look as before.
// Review preview: ?review=1&room=<id>&art=<SET> reads <SET> from /CANDIDATES/<SET>/ART/ (local server
// route in tests/serve.mjs), which also serves the generated ART_MANIFEST.json. A preview set replaces INTEGRATED.
// To integrate more approved art: copy it into LEVELS/FAMINE/ART/<FOLDER>/ and list each file below.
const AreaArt = (() => {
  const VIEW_W = 512;
  const VIEW_H = 288;
  // LEVEL_0 round 3, owner-approved 2026-12-16 (from MAP_AREA1_V2/ART).
  const INTEGRATED = {
    base: "LEVELS/FAMINE/ART/",
    manifest: {
      AREA_OUTSKIRTS: ["AMBIENCE_SPEC.json", "BG_FAR.png", "BG_MID1.png", "BG_NEAR.png", "FOG_BAND_FAR.png", "FOG_BAND_NEAR.png"],
      LEVEL_0: ["DECK.png", "DRESSING.png", "EDGE_WEST.png", "FOREGROUND.png", "FOREGROUND_FAST.png", "LIGHT.png", "LIGHT_SOURCES.json"],
      TILESET: ["EDGE_FILL.png"],
      // R4c (2026-12-16, owner asked to test it in game). DECK shares one canvas with LEVEL_0's ground.
      FAMINE_WITHERED_COURTYARD: ["DECK.png", "DRESSING.png", "FOREGROUND.png", "LIGHT.png", "LIGHT_SOURCES.json", "FOREGROUND_FAST.png"],
      // Room 2: the bridge over the acid moat and the castle gatehouse (tools/art/room2.py).
      FAMINE_THRESHING_BARN: ["DECK.png", "DRESSING.png", "FOREGROUND.png", "LIGHT.png", "LIGHT_SOURCES.json", "FOREGROUND_FAST.png",
        "ACID_SURFACE.png", "ACID_SPEW.png", "ACID_BURST.png", "ACID_ARC.png", "TRAP_WALL.png", "TRAP_RUBBLE.png", "TRAP_DUST.png", "TRAP_GRIT.png"],
      // Room 3: the village inside the castle, with its own parallax strips (tools/art/room3.py).
      FAMINE_STARVATION_MARKET: ["BG_FAR.png", "BG_MID1.png", "BG_MID2.png", "BG_NEAR.png", "DECK.png", "DRESSING.png", "FOREGROUND.png",
        "LIGHT.png", "LIGHT_SOURCES.json", "FOREGROUND_FAST.png", "TORCH_FLAME.png"],
      // Room 5: the cathedral's entrance hall and the shrine (tools/art/room5.py).
      FAMINE_PILGRIMS_REFUGE: ["ENTRANCE_FRONT.png", "DECK.png", "DRESSING.png", "FOREGROUND.png", "LIGHT.png", "LIGHT_BEAMS.png", "LIGHT_SOURCES.json", "FOREGROUND_FAST.png",
        "TORCH_FLAME.png"],
      // Room 6: the cathedral, final boss room (tools/art/room6.py). Its template is Level_4; see FOLDERS.
      FAMINE_CATHEDRAL_BOSS: ["ENTRANCE_FRONT.png", "DECK.png", "DRESSING.png", "FOREGROUND.png", "LIGHT.png", "LIGHT_BEAMS.png", "LIGHT_SOURCES.json", "FOREGROUND_FAST.png",
        "TORCH_FLAME.png"],
      // Room 4: the castle wall top; KEY_STATUE_KEY.png is the owner's 16x7 key, a code-placed sprite on the statue's hands.
      FAMINE_MARKET_ROOFWALK: ["BG_FAR.png", "BG_MID1.png", "BG_MID2.png", "BG_NEAR.png", "DECK.png", "DRESSING.png", "FOREGROUND.png", "LIGHT.png",
        "LIGHT_SOURCES.json", "FOREGROUND_FAST.png", "TORCH_FLAME.png", "KEY_STATUE_KEY.png"],
    },
  };

  // Area mapping (template ids). Strip specs follow ART_DIRECTION 5.1: sx = x scroll factor, sy = y factor.
  const AREAS = {
    AREA_OUTSKIRTS: {
      // Famine_ThreshingBarn is the bridge outside the castle wall, so it shares the outdoor sky.
      rooms: ["Level_0", "Famine_WitheredCourtyard", "Famine_ThreshingBarn", "Famine_ShatteredBridge", "Famine_GallowsOverlook"],
      strips: [
        { name: "BG_FAR", depth: -9, sx: 0.08, sy: 0.02, fillAbove: true },
        { name: "BG_MID1", depth: -8, sx: 0.22, sy: 0.06 },
        { name: "BG_MID2", depth: -7, sx: 0.45, sy: 0.12 },
        { name: "BG_NEAR", depth: -6, sx: 0.7, sy: 0.25 },
      ],
      refRoom: "Level_0",
      refLocal: { x: 224, y: 368 }, // LEVEL_0 checkpoint (room px): vertical reference for sy
      // The sky stops inside the castle gatehouse: east of this it belongs to room 3's castle wall.
      split: { template: "Famine_StarvationMarket", dx: -40, side: "west" },
      alsoIn: ["Famine_StarvationMarket"],
    },
    FAMINE_STARVATION_MARKET: {
      // Inside the castle: BG_FAR is the far side of the wall, so there is no sky at all.
      rooms: ["Famine_StarvationMarket"],
      strips: [
        { name: "BG_FAR", depth: -9, sx: 0.08, sy: 0.02, fillAbove: true },
        { name: "BG_MID1", depth: -8, sx: 0.2, sy: 0.06 },
        { name: "BG_MID2", depth: -7, sx: 0.4, sy: 0.12 },
        { name: "BG_NEAR", depth: -6, sx: 0.65, sy: 0.25 },
      ],
      refRoom: "Famine_StarvationMarket",
      refLocal: { x: 700, y: 416 },
      split: { template: "Famine_StarvationMarket", dx: -40, side: "east" },
      alsoIn: ["Famine_ThreshingBarn", "Famine_PilgrimsRefuge"], // seen past the gatehouse (room 2) and west of the cathedral (room 5)
      noFog: true,
    },
    // Room 4: the top of the castle wall, a ruined city and a beautiful sky past it (tools/art/room4.py).
    FAMINE_MARKET_ROOFWALK: {
      rooms: ["Famine_MarketRoofwalk"],
      strips: [
        { name: "BG_FAR", depth: -9, sx: 0.08, sy: 0.02, fillAbove: true, dy: -10 },
        { name: "BG_MID1", depth: -8, sx: 0.22, sy: 0.06 },
        { name: "BG_MID2", depth: -7, sx: 0.42, sy: 0.12 },
        { name: "BG_NEAR", depth: -6, sx: 0.65, sy: 0.25 },
      ],
      refRoom: "Famine_MarketRoofwalk",
      refLocal: { x: 112, y: 496 },
      noFog: true,
      // The wall's two ends are painted (DECK/DRESSING): GameScene.extendMasonry must not tile dark brick past the room edge.
      openEnds: true,
      // Owner 2026-12-20: standing on top of the castle wall must feel like the highest point: the whole backdrop sits lower,
      // so the clear dark blue at the top of BG_FAR (and its fill above) shows over the city.
      dropY: 64,
    },
  };

  let source = null; // { base, manifest } or null
  let sourceResolved = false;

  const FOLDERS = { Level_4: "FAMINE_CATHEDRAL_BOSS" }; // templates whose art folder is not their own name
  const folderOf = (id) => FOLDERS[id] || id.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toUpperCase();
  const areaOfTemplate = (template) => {
    for (const [name, area] of Object.entries(AREAS)) if (area.rooms.includes(template)) return name;
    return null;
  };

  function resolveSource() {
    if (sourceResolved) return source;
    sourceResolved = true;
    source = INTEGRATED;
    if (typeof EnvReviewMode === "undefined" || !EnvReviewMode.isEnabled()) return source;
    const set = new URLSearchParams(window.location.search).get("art");
    if (!set || !/^[A-Z0-9_]+$/.test(set)) return source;
    const base = "CANDIDATES/" + set + "/ART/";
    try {
      // Dev-only preview: a synchronous read keeps load order simple (the manifest must be known
      // before any texture is queued). Never reached in normal play.
      const xhr = new XMLHttpRequest();
      xhr.open("GET", base + "ART_MANIFEST.json?v=" + Date.now(), false);
      xhr.send();
      if (xhr.status === 200) source = { base, manifest: JSON.parse(xhr.responseText), preview: true };
    } catch (err) {
      console.warn("AreaArt: no candidate manifest", err);
    }
    return source;
  }

  const has = (folder, file) => {
    const s = resolveSource();
    return !!(s && s.manifest && Array.isArray(s.manifest[folder]) && s.manifest[folder].includes(file));
  };
  const url = (folder, file) => resolveSource().base + folder + "/" + file;
  const stripKey = (area, name) => "famine_area_" + area + "_" + name;
  const roomKey = (id, plane) => "famine_redesign_" + id + "_" + plane;
  const lightSrcKey = (id) => "famine_lightsrc_" + id;

  // Path override for DECK/DRESSING (candidate art wins when its file exists), or null.
  function planePath(roomId, plane) {
    const folder = folderOf(roomId);
    const file = plane.toUpperCase() + ".png";
    return has(folder, file) ? url(folder, file) : null;
  }

  // Frame sizes of the optional per-room animation sheets.
  const SHEETS = { acid_surface: [672, 96], acid_spew: [96, 96], acid_burst: [96, 96], acid_arc: [96, 96], trap_dust: [16, 16], trap_grit: [4, 4], torch_flame: [16, 24] };

  // Queue the optional per-room files (FOREGROUND, LIGHT, LIGHT_SOURCES.json) for a blueprint record.
  function queueRoom(scene, roomId) {
    if (!resolveSource()) return;
    const folder = folderOf(roomId);
    for (const [plane, [frameWidth, frameHeight]] of Object.entries(SHEETS)) {
      const key = roomKey(roomId, plane);
      if (has(folder, plane.toUpperCase() + ".png") && !scene.textures.exists(key)) {
        scene.load.spritesheet(key, url(folder, plane.toUpperCase() + ".png"), { frameWidth, frameHeight });
      }
    }
    for (const plane of ["foreground", "light", "light_beams", "foreground_fast", "edge_west", "trap_wall", "trap_rubble", "entrance_front", "key_statue_key"]) {
      const key = roomKey(roomId, plane);
      if (has(folder, plane.toUpperCase() + ".png") && !scene.textures.exists(key)) {
        scene.load.image(key, url(folder, plane.toUpperCase() + ".png"));
      }
    }
    if (has(folder, "LIGHT_SOURCES.json") && !scene.cache.json.exists(lightSrcKey(roomId))) {
      scene.load.json(lightSrcKey(roomId), url(folder, "LIGHT_SOURCES.json"));
    }
  }

  // The acid moat: a looping surface in front of the bridge, and now and then one spew. Scenery only.
  // Positions come from "acid" in the room's LIGHT_SOURCES.json.
  const SPEW_KINDS = [["acid_spew", 11], ["acid_burst", 9], ["acid_arc", 13]];
  // Wall torches: a looping flame per "torches" point (room px, foot of the flame) in the room's LIGHT_SOURCES.json.
  // The warm light itself is baked into LIGHT.png. Above LIGHT (9.5), below the actors (10).
  function addTorches(scene, roomId, x, top) {
    // The right wall of a room's side-on doorways: over everything in the room, its light (LIGHT_BEAMS, 11.6) and dust (11.7) included.
    const front = roomKey(roomId, "entrance_front");
    if (scene.textures.exists(front)) scene.add.image(x, top, front).setOrigin(0, 0).setDepth(12);
    const key = roomKey(roomId, "torch_flame");
    const data = scene.cache.json.exists(lightSrcKey(roomId)) ? scene.cache.json.get(lightSrcKey(roomId)) : null;
    if (!data || !data.torches || !scene.textures.exists(key)) return;
    if (!scene.anims.exists(key)) scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(key), frameRate: 9, repeat: -1 });
    data.torches.forEach(([tx, ty], i) => {
      scene.add.sprite(x + tx, top + ty, key).setOrigin(0.5, 1).setDepth(9.7).play({ key, startFrame: (i * 3) % 6 });
    });
  }

  function addAcid(scene, roomId, x, top) {
    addTorches(scene, roomId, x, top);
    const surface = roomKey(roomId, "acid_surface");
    const data = scene.cache.json.exists(lightSrcKey(roomId)) ? scene.cache.json.get(lightSrcKey(roomId)) : null;
    const acid = data && data.acid;
    if (!acid || !scene.textures.exists(surface)) return;
    const loop = (key, frameRate, repeat) => {
      if (!scene.anims.exists(key)) scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(key), frameRate, repeat });
      return key;
    };
    // Depths 11.6 / 11.7: over the covered ground (11, 11.5), so the bridge piers stand in it. It all lies below the floor.
    scene.add.sprite(x, top + acid.y, surface).setOrigin(0, 0).setDepth(11.6).play(loop(surface, 7, -1));
    const kinds = SPEW_KINDS.map(([plane, rate]) => [roomKey(roomId, plane), rate])
      .filter(([key]) => scene.textures.exists(key)).map(([key, rate]) => loop(key, rate, 0));
    if (!kinds.length || !acid.spews) return;
    // One spew at a time for the whole room, with long uneven quiet gaps. The sheets' surface line is 6 px up.
    const spew = scene.add.sprite(x, top + acid.spewBase + 6, kinds[0]).setOrigin(0.5, 1).setDepth(11.7).setVisible(false);
    let last = null;
    const wait = (min, max) => scene.time.delayedCall(Phaser.Math.Between(min, max), () => {
      const view = scene.cameras.main.worldView;
      const seen = acid.spews.filter((col) => x + col > view.x + 24 && x + col < view.right - 24);
      if (!seen.length) return wait(3000, 8000);
      last = Phaser.Utils.Array.GetRandom(kinds.filter((key) => key !== last || kinds.length === 1));
      spew.setX(x + Phaser.Utils.Array.GetRandom(seen)).setFlipX(Math.random() < 0.5).setVisible(true).play(last);
      const sfxKey = SPEW_KINDS.find(([plane]) => last === roomKey(roomId, plane))?.[0];
      if (sfxKey && typeof Sfx !== "undefined") Sfx.play(scene, sfxKey, 0.52);
    });
    spew.on("animationcomplete", () => {
      spew.setVisible(false);
      wait(7000, 24000);
    });
    wait(3000, 10000);
  }

  function preload(scene) {
    const s = resolveSource();
    if (!s) return;
    for (const [area, spec] of Object.entries(AREAS)) {
      for (const strip of spec.strips) {
        if (has(area, strip.name + ".png") && !scene.textures.exists(stripKey(area, strip.name))) {
          scene.load.image(stripKey(area, strip.name), url(area, strip.name + ".png"));
        }
      }
    }
    if (has("TILESET", "EDGE_FILL.png") && !scene.textures.exists("famine_edge_fill_src")) {
      scene.load.image("famine_edge_fill_src", url("TILESET", "EDGE_FILL.png"));
    }
    // Optional extras: fog band strips, AMBIENCE_SPEC.json (speeds, frame ms), flame sheets.
    for (const name of ["FOG_BAND_FAR", "FOG_BAND_NEAR"]) {
      if (has("AREA_OUTSKIRTS", name + ".png") && !scene.textures.exists(stripKey("AREA_OUTSKIRTS", name))) {
        scene.load.image(stripKey("AREA_OUTSKIRTS", name), url("AREA_OUTSKIRTS", name + ".png"));
      }
    }
    if (has("AREA_OUTSKIRTS", "AMBIENCE_SPEC.json") && !scene.cache.json.exists("famine_area_ambience")) {
      scene.load.json("famine_area_ambience", url("AREA_OUTSKIRTS", "AMBIENCE_SPEC.json"));
    }
    for (const name of ["FLAME_LANTERN_SHEET", "FLAME_BRAZIER_SHEET"]) {
      if (has("PROPS", name + ".png") && !scene.textures.exists("famine_" + name.toLowerCase())) {
        scene.load.image("famine_" + name.toLowerCase(), url("PROPS", name + ".png"));
      }
    }
    // Preview-only prop overrides (no atlas change on disk): ART/PROPS/<FRAME_NAME>.png
    if (s.preview && Array.isArray(s.manifest.PROPS)) {
      for (const file of s.manifest.PROPS) {
        if (!file.endsWith(".png")) continue;
        const key = "famine_propov_" + file.slice(0, -4).toLowerCase();
        if (!scene.textures.exists(key)) scene.load.image(key, url("PROPS", file));
      }
      scene.load.once("complete", () => patchProps(scene));
    }
  }

  // Draw candidate prop PNGs over the same-named frames of the famine_props atlas, in memory only.
  function patchProps(scene) {
    const atlas = scene.textures.exists("famine_props") ? scene.textures.get("famine_props") : null;
    if (!atlas || atlas.__areaPatched) return;
    const s = resolveSource();
    const patched = [];
    let canvas = null;
    for (const file of s.manifest.PROPS || []) {
      if (!file.endsWith(".png")) continue;
      const name = file.slice(0, -4).toLowerCase();
      const key = "famine_propov_" + name;
      if (!scene.textures.exists(key) || !atlas.has(name)) continue;
      const frame = atlas.get(name);
      const img = scene.textures.get(key).getSourceImage();
      if (img.width !== frame.cutWidth || img.height !== frame.cutHeight) {
        continue; // dressing props (e.g. CAGE_HANGING) are stamped into DRESSING; no atlas patch needed
      }
      if (!canvas) {
        const base = atlas.source[0].image;
        canvas = document.createElement("canvas");
        canvas.width = base.width;
        canvas.height = base.height;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(base, 0, 0);
      }
      const ctx = canvas.getContext("2d");
      ctx.clearRect(frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight);
      ctx.drawImage(img, frame.cutX, frame.cutY);
      patched.push(name);
    }
    if (canvas) {
      const src = atlas.source[0];
      src.image = canvas;
      // TextureSource.update() ignores HTMLImageElement sources, so upload the canvas into the existing GL texture.
      if (scene.renderer && scene.renderer.gl && scene.renderer.canvasToTexture) {
        src.glTexture = scene.renderer.canvasToTexture(canvas, src.glTexture);
        src.isCanvas = true;
      } else {
        src.isCanvas = true;
        src.update();
      }
      atlas.__areaPatched = true;
      console.info("AreaArt: patched props " + patched.join(","));
    }
  }

  // Candidate EDGE_FILL.png (512x512; frames wall = x 0..255, deep = x 256..511) for GameScene.extendMasonry, or null.
  function edgeFillTexture(scene) {
    return scene.textures.exists("famine_edge_fill_src") ? scene.textures.get("famine_edge_fill_src") : null;
  }

  // True for a room whose side ends are painted open air (room 4): extendMasonry adds no brick margin past its edges.
  function openEnds(template) {
    const area = areaOfTemplate(template);
    return !!(area && AREAS[area].openEnds);
  }

  // Optional painted west end of a wing (EDGE_WEST.png): replaces the tiled fill left of and above the room's first wall.
  // Contract: the image's right edge sits at room x + 48, its bottom edge at room bottom + 32. Null when not supplied.
  function edgeWestKey(scene, roomId) {
    const key = roomKey(roomId, "edge_west");
    return scene.textures.exists(key) ? key : null;
  }

  // True when an area strip exists for the room, so the procedural sky is skipped (BG_FAR rule).
  function coversRoom(scene, template) {
    const area = areaOfTemplate(template);
    if (!area || !resolveSource()) return false;
    return AREAS[area].strips.some((st) => scene.textures.exists(stripKey(area, st.name)));
  }

  // ---- runtime ----
  function dominantColour(img, row) {
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = 1;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, row, img.width, 1, 0, 0, img.width, 1);
    const d = ctx.getImageData(0, 0, img.width, 1).data;
    const counts = new Map();
    let best = 0;
    let bestN = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      const v = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      const n = (counts.get(v) || 0) + 1;
      counts.set(v, n);
      if (n > bestN) {
        bestN = n;
        best = v;
      }
    }
    return best;
  }

  function ensureTextures(scene) {
    if (!scene.textures.exists("famine_area_px")) {
      const px = scene.textures.createCanvas("famine_area_px", 2, 2);
      px.context.fillStyle = "#ffffff";
      px.context.fillRect(0, 0, 2, 2);
      px.refresh();
    }
    if (!scene.textures.exists("famine_area_fog")) {
      // Hard-edged two-step lens blobs of pale haze (engine VFX, kept faint).
      const w = 256;
      const h = 48;
      const fog = scene.textures.createCanvas("famine_area_fog", w, h);
      const ctx = fog.context;
      const blobs = [
        [44, 24, 36, 9],
        [128, 16, 30, 7],
        [196, 30, 40, 10],
      ];
      for (const [cx, cy, a, b] of blobs) {
        for (const [scale, alpha] of [[1, 0.07], [0.62, 0.06]]) {
          ctx.fillStyle = "rgba(196,214,206," + alpha + ")";
          for (let dy = -b * scale; dy <= b * scale; dy += 1) {
            const half = Math.round((a * scale * Math.sqrt(1 - (dy / (b * scale)) ** 2)) / 3) * 3;
            ctx.fillRect(cx - half, Math.round(cy + dy), half * 2, 1);
          }
        }
      }
      fog.refresh();
    }
  }

  function setup(scene) {
    scene.areaArt = null;
    if (!resolveSource() || !scene.viewport) return;
    ensureTextures(scene);
    const vp = scene.viewport;
    const entries = scene.roomEntries || [];
    const areas = [];
    for (const [areaName, spec] of Object.entries(AREAS)) {
      const strips = [];
      for (const st of spec.strips) {
        const key = stripKey(areaName, st.name);
        if (!scene.textures.exists(key)) continue;
        const img = scene.textures.get(key).getSourceImage();
        const W = img.width;
        const H = img.height;
        const sprite = scene.add
          .tileSprite(vp.x, vp.y, VIEW_W, H, key)
          .setOrigin(0, 0)
          .setScrollFactor(0)
          .setDepth(st.depth);
        const fillBelow = scene.add
          .rectangle(vp.x, vp.y + H, VIEW_W, VIEW_H, dominantColour(img, H - 1))
          .setOrigin(0, 0)
          .setScrollFactor(0)
          .setDepth(st.depth);
        let fillAbove = null;
        if (st.fillAbove) {
          fillAbove = scene.add
            .rectangle(vp.x, vp.y - VIEW_H, VIEW_W, VIEW_H, dominantColour(img, 0))
            .setOrigin(0, 0)
            .setScrollFactor(0)
            .setDepth(st.depth);
        }
        strips.push({ st, W, H, sprite, fillBelow, fillAbove });
      }
      if (!strips.length) continue;
      const objs = strips.flatMap((s) => [s.sprite, s.fillBelow, s.fillAbove]).filter(Boolean);
      let skyFill = null;
      if (!strips.some((s) => s.st.name === "BG_FAR")) {
        const rec = typeof FamineRedesign !== "undefined" ? FamineRedesign.getRecord(scene, spec.rooms[0]) : null;
        const hex = rec && rec.palette && rec.palette[0] ? parseInt(rec.palette[0].slice(1), 16) : 0x15131c;
        skyFill = scene.add.rectangle(vp.x, vp.y, VIEW_W, VIEW_H, hex).setOrigin(0, 0).setScrollFactor(0).setDepth(-9.5);
        objs.push(skyFill);
      }
      // Fog: FOG_BAND_FAR/NEAR strips when present (drift + their layer's parallax), else a faint procedural haze.
      const ambSpec = (scene.cache.json.exists("famine_area_ambience") && scene.cache.json.get("famine_area_ambience")) || {};
      const drift = ambSpec.drift || {};
      const fogs = [];
      // Real spec: px_per_s, direction, depth. sx/sy = scroll factors: the near band moves with the world (owner
      // 2026-12-16: the smoke stays on the ground, it does not follow the hero); the far band keeps the far city's horizontal parallax but stays at ground height.
      const addFog = (band, baseY, defDepth, sx, sy, defSpeed, defDir, alphaMul) => {
        const key = stripKey(areaName, band);
        const real = scene.textures.exists(key);
        const img = real ? scene.textures.get(key).getSourceImage() : null;
        const h = real ? img.height : 48;
        const d = drift[band] || {};
        const depth = typeof d.depth === "number" ? d.depth : defDepth;
        const pxs = typeof d.px_per_s === "number" ? d.px_per_s : defSpeed;
        const dir = (d.direction || defDir) === "right" ? -1 : 1;
        const spr = scene.add.tileSprite(vp.x, vp.y + baseY, VIEW_W, h, real ? key : "famine_area_fog").setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
        fogs.push({ spr, baseY, sx, sy, drift: (dir * pxs) / 1000, alphaMul, W: real ? img.width : 256 });
        objs.push(spr);
      };
      if (!spec.noFog) {
        addFog("FOG_BAND_FAR", 150, -7.5, 0.3, 1, 5, "left", 1); // sy 1: owner 2026-12-16, fog must not follow the hero up/down
        addFog("FOG_BAND_NEAR", 195, -4, 1, 1, 12, "right", 0.9);
      }
      // Two areas that meet in one view are each cut off at a world x (see clipToSplit).
      const splitAt = spec.split && entries.find((e) => e.template === spec.split.template);
      const split = splitAt ? { x: splitAt.minX + spec.split.dx, west: spec.split.side === "west" } : null;

      // Reference scroll (hero at the LEVEL_0 checkpoint), resolved lazily in update.
      const refEntry = entries.find((e) => e.template === spec.refRoom);
      const refArt = scene.famineRedesignRooms && scene.famineRedesignRooms.get(spec.refRoom);
      const refMidY = refEntry && refArt ? refArt.top + spec.refLocal.y - 24 : null; // hero centre ~24 px above floor
      areas.push({ name: areaName, spec, strips, objs, fogs, split, alpha: 0, refMidY, fogClock: 0 });
      objs.forEach((o) => o.setVisible(false));
    }

    // Light sources (world px) from every attached room's LIGHT_SOURCES.json.
    const sources = [];
    const dust = [];
    for (const [id, art] of scene.famineRedesignRooms || []) {
      art.lightPhase = (id.length * 1.7) % 6.28;
      const key = lightSrcKey(id);
      const data = scene.cache.json.exists(key) ? scene.cache.json.get(key) : null;
      art.noActorShade = !!data && data.actorShade === false;
      if (data && data.dust) dust.push(makeDust(scene, art, data.dust));
      const list = data && (Array.isArray(data) ? data : data.sources || data.lights);
      if (!Array.isArray(list)) continue;
      for (const l of list) {
        if (typeof l.x !== "number" || typeof l.y !== "number") continue;
        sources.push({ roomId: id, lx: l.x, ly: l.y, x: art.x + l.x, y: art.top + l.y, kind: l.kind || "lantern", radius: Number(l.radius) || 32, hue: l.hue || "amber" });
      }
    }

    // Animated flame overlays. The LIGHT_SOURCES point is only near the baked lantern/brazier in DRESSING, so the exact
    // stamp position is found by matching the prop PNG inside DRESSING (>= 85 percent of its opaque pixels equal).
    // No match means no overlay, so a flame can never be misaligned.
    const ambience = (scene.cache.json.exists("famine_area_ambience") && scene.cache.json.get("famine_area_ambience")) || {};
    const flameSpec = ambience.flames || {};
    const flames = [];
    const KINDS = [
      ["lantern", "FLAME_LANTERN_SHEET", "lantern_hanging", [8, 0], 0.5, 0, [120, 90, 140, 100]],
      ["brazier", "FLAME_BRAZIER_SHEET", "brazier_lit", [8, 23], 0.5, 1, [90, 110, 80, 100]],
    ];
    const canvases = new Map();
    for (const [kind, sheetName, propName, , ox, oy, defMs] of KINDS) {
      const sheet = "famine_" + sheetName.toLowerCase();
      const propKey = "famine_propov_" + propName;
      if (!scene.textures.exists(sheet) || !scene.textures.exists(propKey)) continue;
      const tex = scene.textures.get(sheet);
      const img = tex.getSourceImage();
      const fs = flameSpec[sheetName] || {};
      const fh = img.height;
      const nFrames = Number(fs.frames) || 4;
      const fw = Math.floor(img.width / nFrames);
      if (!tex.has("0")) for (let i = 0; i < nFrames; i++) tex.add(String(i), 0, i * fw, 0, fw, fh);
      const ms = Array.isArray(fs.frame_ms) && fs.frame_ms.length === nFrames ? fs.frame_ms : defMs;
      const depth = typeof fs.depth === "number" ? fs.depth + 0.1 : -1.9; // just above DRESSING (-2)
      const prop = scene.textures.get(propKey).getSourceImage();
      const pc = document.createElement("canvas");
      pc.width = prop.width;
      pc.height = prop.height;
      pc.getContext("2d").drawImage(prop, 0, 0);
      const pd = pc.getContext("2d").getImageData(0, 0, prop.width, prop.height).data;
      const opaque = [];
      for (let i = 0; i < pd.length; i += 4) if (pd[i + 3] === 255) opaque.push(i);
      if (!opaque.length) continue;
      for (const src of sources) {
        if (src.kind !== kind) continue;
        const art = scene.famineRedesignRooms.get(src.roomId);
        const dkey = "famine_redesign_" + src.roomId + "_dressing";
        if (!art || !scene.textures.exists(dkey)) continue;
        if (!canvases.has(src.roomId)) {
          const di = scene.textures.get(dkey).getSourceImage();
          const c = document.createElement("canvas");
          c.width = di.width;
          c.height = di.height;
          const cx = c.getContext("2d");
          cx.drawImage(di, 0, 0);
          canvases.set(src.roomId, { w: di.width, h: di.height, d: cx.getImageData(0, 0, di.width, di.height).data });
        }
        const dr = canvases.get(src.roomId);
        const margin = 48; // dressingMargin
        let best = 0;
        let bx = 0;
        let by = 0;
        const cxs = src.lx + margin - Math.floor(prop.width / 2);
        const cys = src.ly - Math.floor(prop.height / 2);
        for (let y = cys - 30; y <= cys + 30; y++) {
          for (let x = cxs - 30; x <= cxs + 30; x++) {
            if (x < 0 || y < 0 || x + prop.width > dr.w || y + prop.height > dr.h) continue;
            let hit = 0;
            for (const i of opaque) {
              const px = (i >> 2) % prop.width;
              const py = Math.floor((i >> 2) / prop.width);
              const j = ((y + py) * dr.w + x + px) * 4;
              if (dr.d[j] === pd[i] && dr.d[j + 1] === pd[i + 1] && dr.d[j + 2] === pd[i + 2] && dr.d[j + 3] === 255) hit++;
            }
            const score = hit / opaque.length;
            if (score > best) {
              best = score;
              bx = x;
              by = y;
            }
          }
        }
        if (best < 0.85) continue;
        const wx = art.x + bx - margin + prop.width * ox;
        const wy = art.top + by + prop.height * oy;
        const spr = scene.add.image(wx, wy, sheet, "0").setOrigin(ox, oy).setDepth(depth).setVisible(false);
        flames.push({ spr, x: wx, y: wy, ms, cycle: ms.reduce((a, b) => a + b, 0), off: Math.random() * 1000 });
      }
    }

    // Ash: per-depth, far = smaller and paler. Screen-fixed with parallax; behind the hero (depth < 10).
    const ashDefs = [
      { n: 2, depth: -8.5, par: 0.08, vx: -3, vy: 5, scale: 1, tint: 0xc4d6ce, alpha: 0.38 },
      { n: 2, depth: -6.5, par: 0.3, vx: -6, vy: 8, scale: 1, tint: 0x9bb5ac, alpha: 0.5 },
      { n: 2, depth: -1, par: 0.9, vx: -11, vy: 12, scale: 1.5, tint: 0xc9c29a, alpha: 0.55 },
    ];
    const ash = [];
    for (const d of ashDefs) {
      for (let i = 0; i < d.n; i++) {
        const sprite = scene.add.image(vp.x, vp.y, "famine_area_px").setScrollFactor(0).setDepth(d.depth).setScale(d.scale).setTint(d.tint).setAlpha(0).setVisible(false);
        ash.push({ d, sprite, lx: Math.random() * VIEW_W, ly: Math.random() * VIEW_H, phase: Math.random() * 6.28 });
      }
    }

    // Dust motes in light shafts: world space, depth 5 (behind DECK 6 and the hero 10, so never in front of the face).
    const motes = [];
    if (sources.length) {
      for (let i = 0; i < 5; i++) {
        const sprite = scene.add.image(0, 0, "famine_area_px").setDepth(5).setAlpha(0).setVisible(false);
        motes.push({ sprite, life: 0, age: 1, vx: 0, vy: 0 });
      }
    }

    scene.areaArt = { areas, sources, ash, motes, dust, flames, hidOldAsh: false };
  }

  // ---- dust in window beams ----
  // "dust" in a room's LIGHT_SOURCES.json: { count, beams: [[centre x, half width, top, bottom], ...] } in room px.
  // One-pixel motes, most inside the beams and the rest just beside them, sinking and swaying slowly. A third
  // drift in front of the actors (over LIGHT_BEAMS at 11.6), the others behind them.
  function makeDust(scene, art, spec) {
    const weight = spec.beams.reduce((n, b) => n + b[1], 0);
    const spawn = (m, age) => {
      let pick = Math.random() * weight;
      const b = spec.beams.find((q) => (pick -= q[1]) < 0) || spec.beams[0];
      const near = Math.random() < 0.16;
      const bright = !near && Math.random() < 0.12;
      const off = near ? (b[1] + 2 + Math.random() * 16) * (Math.random() < 0.5 ? -1 : 1) : (Math.random() * 2 - 1) * b[1];
      m.x = art.x + b[0] + off;
      m.y = art.top + b[2] + Math.random() * (b[3] - b[2] - 10);
      m.vx = (Math.random() - 0.5) * 1.6;
      m.vy = 0.8 + Math.random() * 3.2;
      m.sway = 1 + Math.random() * 3;
      m.freq = 0.0004 + Math.random() * 0.0007;
      m.phase = Math.random() * 6.28;
      m.life = 6 + Math.random() * 8;
      m.age = age ? Math.random() * m.life : 0;
      m.peak = near ? 0.25 + Math.random() * 0.22 : bright ? 1 : 0.5 + Math.random() * 0.4;
      m.sprite.setTint(bright || Math.random() < 0.3 ? 0xfffde6 : 0xe9e8a8);
    };
    const motes = [];
    for (let i = 0; i < spec.count; i++) {
      const sprite = scene.add.image(0, 0, "famine_area_px").setDepth(i % 3 ? 9.65 : 11.7).setScale(0.5).setAlpha(0).setVisible(false);
      const m = { sprite };
      spawn(m, true);
      motes.push(m);
    }
    return { art, motes, spawn, shown: false };
  }

  function updateDust(d, cam, time, dt) {
    const v = cam.worldView;
    const size = d.art.deck;
    const near = v.right > d.art.x && v.x < d.art.x + size.width && v.bottom > d.art.top && v.y < d.art.top + size.height;
    if (!near) {
      if (d.shown) d.motes.forEach((m) => m.sprite.setVisible(false));
      d.shown = false;
      return;
    }
    d.shown = true;
    for (const m of d.motes) {
      m.age += dt;
      if (m.age >= m.life) d.spawn(m, false);
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.sprite
        .setPosition(Math.round(m.x + Math.sin(time * m.freq + m.phase) * m.sway), Math.round(m.y))
        .setVisible(true)
        .setAlpha(Math.sin((Math.PI * m.age) / m.life) * m.peak * (0.8 + 0.2 * Math.sin(time * 0.0021 + m.phase * 3)));
    }
  }

  function currentTemplate(scene) {
    const p = scene.player;
    const entries = scene.roomEntries || [];
    if (!p) return null;
    // Rooms may be stacked (same x range, different height): match on y first, then fall back to x alone.
    for (const e of entries) if (p.x >= e.minX && p.x < e.maxX && p.y >= e.minY && p.y <= e.maxY) return e.template;
    for (const e of entries) if (p.x >= e.minX && p.x < e.maxX) return e.template;
    return scene.currentRoomEntry ? scene.currentRoomEntry.template : null;
  }

  // ---- actor shade ----
  // LIGHT lies below the actors (depth 9.5 < 10), so a hard shadow edge cannot cut a body in two. Instead each
  // moving physics sprite gets ONE colour multiply: LIGHT averaged over its body, eased so it fades in and out.
  const SHADE_EASE_PER_S = 8;
  const IDENTITY = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];

  function lightPixels(art) {
    if (art.lightPixels === undefined) {
      const img = art.light.texture.getSourceImage();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      art.lightPixels = { w: img.width, h: img.height, data: ctx.getImageData(0, 0, img.width, img.height).data };
    }
    return art.lightPixels;
  }

  // Multiply per channel that the NORMAL-blended LIGHT would give a white pixel at the body, or null outside LIGHT.
  function shadeAt(scene, body) {
    for (const [, art] of scene.famineRedesignRooms || []) {
      if (!art.light) continue;
      const L = lightPixels(art);
      const x0 = body.x - art.x;
      const y0 = body.y - art.top;
      if (x0 + body.width < 0 || y0 + body.height < 0 || x0 >= L.w || y0 >= L.h) continue;
      // A room that lights its actors with a layer over them (LIGHT_BEAMS) takes no multiply: it would darken them.
      if (art.noActorShade) return [1, 1, 1];
      const k = art.light.alpha;
      const sum = [0, 0, 0];
      let n = 0;
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 5; j++) {
          const x = Math.floor(x0 + ((i + 0.5) / 3) * body.width);
          const y = Math.floor(y0 + ((j + 0.5) / 5) * body.height);
          n++;
          if (x < 0 || y < 0 || x >= L.w || y >= L.h) { sum[0]++; sum[1]++; sum[2]++; continue; }
          const p = (y * L.w + x) * 4;
          const a = (L.data[p + 3] / 255) * k;
          for (let ch = 0; ch < 3; ch++) sum[ch] += 1 - a + (a * L.data[p + ch]) / 255;
        }
      }
      return sum.map((s) => s / n);
    }
    return null;
  }

  function shadeActors(scene, time, delta) {
    const A = scene.areaArt;
    if (!A.shadeList || time - A.shadeListAt > 500) {
      A.shadeListAt = time;
      A.shadeList = [];
      for (const body of scene.physics.world.bodies.entries) {
        const go = body.gameObject;
        if (go && go.type === "Sprite" && go.preFX) A.shadeList.push(go);
      }
    }
    const ease = Math.min(1, ((delta || 16) / 1000) * SHADE_EASE_PER_S);
    for (const go of A.shadeList) {
      if (!go.active || !go.body) continue;
      const target = go.visible ? shadeAt(scene, go.body) : null;
      if (!target && !go.__shade) continue;
      if (!go.__shade) {
        go.__shade = { rgb: target.slice(), fx: go.preFX.addColorMatrix() };
      }
      const s = go.__shade;
      const goal = target || [1, 1, 1];
      for (let ch = 0; ch < 3; ch++) s.rgb[ch] += (goal[ch] - s.rgb[ch]) * ease;
      const m = IDENTITY.slice();
      m[0] = s.rgb[0];
      m[6] = s.rgb[1];
      m[12] = s.rgb[2];
      s.fx.set(m);
    }
  }

  // Narrows one screen-fixed backdrop object to its area's side of the split (the split hides behind masonry).
  function clipToSplit(split, cam, vp, o, tiled) {
    const at = Math.max(vp.x, Math.min(vp.x + VIEW_W, Math.round(split.x - cam.scrollX)));
    const x = split.west ? vp.x : at;
    const w = split.west ? at - vp.x : vp.x + VIEW_W - at;
    o.setVisible(w > 0);
    if (w <= 0) return;
    o.x = x;
    o.setSize(w, o.height);
    if (tiled) o.tilePositionX += x - vp.x;
  }

  function update(scene, time, delta) {
    const A = scene.areaArt;
    if (!A) return;
    // Preview only: amber halos for checkpoints and branch portals (the lit shrine is amber).
    const s0 = resolveSource();
    if (s0 && s0.preview) {
      const halos = [];
      for (const cp of scene.checkpoints || []) if (cp.halo) halos.push(cp.halo);
      for (const bp of scene.branchPortals || []) if (bp.halo) halos.push(bp.halo);
      for (const h of halos) {
        if (!h.__amber) {
          h.setTint(0xe8b04a);
          h.__amber = true;
        }
      }
    }
    const cam = scene.cameras.main;
    const vp = scene.viewport;
    const dt = Math.min(delta, 100) / 1000;
    const template = currentTemplate(scene);
    let anyActive = false;

    for (const area of A.areas) {
      const target = template && (area.spec.rooms.includes(template) || (area.spec.alsoIn || []).includes(template)) ? 1 : 0;
      // The first frame of a scene shows the area at once; later room changes cross-fade.
      area.alpha += (target - area.alpha) * (area.started ? Math.min(1, dt * 5) : 1);
      area.started = true;
      if (Math.abs(target - area.alpha) < 0.01) area.alpha = target;
      const show = area.alpha > 0.01;
      area.objs.forEach((o) => o.setVisible(show));
      if (!show) continue;
      if (area.alpha > 0.5) anyActive = true;
      if (area.refMidY === null) area.refMidY = cam.midPoint.y; // no reference room in this world: use the first frame
      const b = cam.getBounds ? cam.getBounds() : null;
      let refMid = area.refMidY;
      if (b && b.height > 0) refMid = Math.max(b.y + VIEW_H / 2, Math.min(b.bottom - VIEW_H / 2, refMid));
      const scrollY = cam.midPoint.y - cam.height * 0.5;
      const refScrollY = refMid - cam.height * 0.5;
      for (const s of area.strips) {
        const tx = (cam.scrollX * s.st.sx) % s.W;
        s.sprite.tilePositionX = tx < 0 ? tx + s.W : tx;
        const y = vp.y - (s.H - VIEW_H) / 2 - (scrollY - refScrollY) * s.st.sy + (area.spec.dropY || 0) + (s.st.dy || 0); // dropY: the whole backdrop sits lower
        s.sprite.y = y;
        s.fillBelow.y = y + s.H;
        if (s.fillAbove) s.fillAbove.y = y - VIEW_H;
        s.sprite.setAlpha(area.alpha);
        s.fillBelow.setAlpha(area.alpha);
        if (s.fillAbove) s.fillAbove.setAlpha(area.alpha);
        if (area.split) {
          clipToSplit(area.split, cam, vp, s.sprite, true);
          clipToSplit(area.split, cam, vp, s.fillBelow, false);
          if (s.fillAbove) clipToSplit(area.split, cam, vp, s.fillAbove, false);
        }
      }
      const dy = scrollY - refScrollY;
      for (const f of area.fogs) {
        const tx = (time * f.drift + cam.scrollX * f.sx) % f.W;
        f.spr.tilePositionX = tx < 0 ? tx + f.W : tx;
        f.spr.y = vp.y + f.baseY - dy * f.sy;
        // No market fog inside the winch shaft (owner 2026-12-19).
        const inShaft = scene.currentRoomEntry && scene.currentRoomEntry.template === "Famine_ElevatorShaft";
        f.spr.setAlpha(inShaft ? 0 : area.alpha * f.alphaMul);
        if (area.split) clipToSplit(area.split, cam, vp, f.spr, true);
      }
    }

    // Replace the generic ash motes while an area is shown.
    if (A.areas.length && scene.ashMotes) {
      if (anyActive !== A.hidOldAsh) {
        scene.ashMotes.forEach((m) => m.sprite.setVisible(!anyActive));
        A.hidOldAsh = anyActive;
      }
    }

    for (const fl of A.flames) {
      const v = cam.worldView;
      const near = anyActive && fl.x > v.x - 20 && fl.x < v.right + 20 && fl.y > v.y - 40 && fl.y < v.bottom + 40;
      fl.spr.setVisible(near);
      if (near) {
        let t = (time + fl.off) % fl.cycle;
        let i = 0;
        while (i < fl.ms.length - 1 && t >= fl.ms[i]) t -= fl.ms[i++];
        fl.spr.setFrame(String(i));
      }
    }

    // Per-room LIGHT flicker (slow, 5-10 percent) and ash.
    for (const [, art] of scene.famineRedesignRooms || []) {
      if (!art.light) continue;
      const ph = art.lightPhase || 0;
      art.light.setAlpha(0.95 + 0.035 * Math.sin(time * 0.0009 + ph) + 0.015 * Math.sin(time * 0.0023 + ph * 2));
      if (art.lightFront) art.lightFront.setAlpha(art.light.alpha);
      if (art.lightBeams) art.lightBeams.setAlpha(art.light.alpha);
    }
    shadeActors(scene, time, delta);
    for (const d of A.dust) updateDust(d, cam, time, dt);

    for (const m of A.ash) {
      const sprite = m.sprite;
      if (!anyActive) {
        sprite.setVisible(false);
        continue;
      }
      m.lx += m.d.vx * dt;
      m.ly += (m.d.vy + Math.sin(time * 0.0015 + m.phase) * 3) * dt;
      const wrap = (v, n) => ((v % n) + n) % n;
      const x = wrap(m.lx - cam.scrollX * m.d.par, VIEW_W);
      const y = wrap(m.ly, VIEW_H);
      sprite.setPosition(Math.round(vp.x + x), Math.round(vp.y + y));
      sprite.setVisible(true).setAlpha(m.d.alpha);
    }

    // Dust motes: only near visible light sources, 3-5 at a time.
    if (A.motes.length) {
      const view = cam.worldView;
      const visible = anyActive
        ? A.sources.filter((s) => s.x > view.x - 30 && s.x < view.right + 30 && s.y > view.y - 30 && s.y < view.bottom + 30)
        : [];
      for (const m of A.motes) {
        m.age += dt;
        if (m.age >= m.life) {
          if (!visible.length) {
            m.sprite.setVisible(false);
            m.age = 0;
            m.life = 0.5;
            continue;
          }
          const pool = visible.flatMap((s) => (s.kind === "shaft" ? [s, s, s] : [s]));
          const src = pool[Math.floor(Math.random() * pool.length)];
          const r = Math.min(src.radius, 48) * 0.6;
          m.sprite.setPosition(src.x + (Math.random() - 0.5) * 2 * r, src.y + (Math.random() - 0.5) * 2 * r);
          m.sprite.setTint(src.hue === "frost" ? 0xbfe0ea : 0xf2d9a0);
          m.sprite.setScale(Math.random() < 0.3 ? 1 : 0.5);
          m.vx = 2 + Math.random() * 2.5; // shafts fall down-right
          m.vy = 3 + Math.random() * 3;
          m.life = 5 + Math.random() * 4;
          m.age = 0;
        }
        m.sprite.x += m.vx * dt;
        m.sprite.y += m.vy * dt + Math.sin(time * 0.001 + m.life) * 0.05;
        const t = m.age / m.life;
        m.sprite.setVisible(true).setAlpha(Math.sin(Math.PI * t) * 0.6);
      }
    }
  }

  return { preload, addAcid, openEnds, edgeFillTexture, edgeWestKey, queueRoom, planePath, coversRoom, areaOfTemplate, setup, update, resolveSource, has, folderOf };
})();
