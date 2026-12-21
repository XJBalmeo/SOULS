// Room 3.5 (owner 2026-12-19): a narrow, tall shaft between Blightward and the castle wall.
// An arch at the bottom left, a wooden elevator to its right, a ledge and a second arch at the top.
// The whole platform is the pressure plate: stepping on it dips it a few px, then it goes to the other end; a lever on each landing, hit with the
// sword, calls it to that floor. Rough look; art comes later.
const ELEVATOR_CONFIG = {
  template: "Famine_ElevatorShaft",
  cols: 32,
  rows: 64,
  bottomRow: 60, // floor rows; the platform's top is level with the floor it stops at
  topRow: 16,
  ceiling: 7, // the ceiling is the 7th block up, counting the one his feet are in as the 1st (owner)
  westCol: 6, // the rooms are [westCol, toCol), 21 wide; all the rest is solid
  fromCol: 20, // the shaft: [fromCol, toCol), 7 wide
  toCol: 27,
  speed: 240, // px/s
  easePx: 40, // slows over this distance at both ends
  dipPx: 2, // the platform dips this far when stepped on, to show it is live
  dipDownMs: 120, // time to go down
  dipHoldMs: 180, // the platform stays down this long (owner 2026-12-19)
  dipUpMs: 180, // then it rises back to where it was
  rideDelayMs: 700, // it waits at rest height this long, then the ride starts (owner 2026-12-19: was 1.0 s)
  dipUpPxPerS: 90, // the dip eases out as the ride begins
  leverGap: 24, // the call levers stand this far left of the platform
};

const ELEVATOR_ART = {
  dir: "SPRITES/ELEVATOR/",
  pulleyY: 181, // the cables hang from here (room px)
  torchCx: [171], // right of each door only (owner 2026-12-19)
  // Foreground chains over the shaft. x: left edge at rest, px from the shaft's left wall (room x 216 and 480: three tiles outside the shaft each side). camK/camKx: extra
  // movement against the camera (screen speed is 1 + k); liftK: px against each px of platform travel.
  chains: [
    { key: "elev_chain_heavy", x: -104, camK: 0.3, camKx: 0.1, liftK: 1.0 },
    { key: "elev_chain_thin", x: 160, camK: 0.15, camKx: 0.05, liftK: 0.6 },
  ],
  chainDriftPx: 4, // the most a chain drifts sideways (the images have 4 px of clear margin)
  chainPadPx: 48, // drawn this far above and below the view, so no edge ever shows
  chainDepth: 30, // first layer
  // One static door (38x59 wooden door) at each floor: left edge from the room's left, bottom from the floor.
  door: { x: 117, y: 0, depth: 4 }, // inside BACK's arch, under the torch glow
  // The static door (45x73) over the painted one on the Blightward side: bottom-centre from portal market_return_dest
  // (room px 122,343 to 167,416 in Famine_StarvationMarket).
  blightwardDoor: { dx: 0.5, dy: 0, depth: -1.85 }, // just above DRESSING and its flames, behind the hero
  // Lever sheet: frames 0..3, handle left to right. Frame x anchorX = the lever's x.
  lever: { w: 32, h: 56, anchorX: 16, frameMs: 53, hitW: 24, hitH: 36 },
  // Room px (top-left of each prop), drawn in this order: later ones in front. docs/ELEVATOR_ART_NOTES.md
  props: [
    ["WINE_CASK", 176, 936], ["SACK_SLUMPED", 178, 922], ["BARREL", 208, 936], ["BUCKET", 212, 926],
    ["PLANK_STACK", 240, 922], ["CRATE_STACK", 228, 930], ["HAY_PILE", 230, 947], ["BROKEN_CRATE", 236, 951],
    ["OPEN_CRATE", 236, 935], ["SACK_SPILLED", 200, 944], ["LAMP_FLOOR", 268, 947], ["LAMP_FLOOR", 268, 243], ["ROPE_COIL", 236, 920],
    ["BROKEN_CRATE", 216, 952], ["SHELF", 184, 884], ["TOOL_RACK", 230, 884],
    ["WALL_CHAIN", 108, 867], ["SHELF", 190, 186], ["TOOL_RACK", 228, 176],
    ["WALL_CHAIN", 108, 163], ["SPEARS", 210, 212], ["TABLE", 176, 234], ["ROPE_COIL", 186, 247],
    ["BARREL_TIPPED", 210, 238], ["HANDCART", 220, 230], ["CRATE_SMALL", 234, 220], ["SACK_LOW", 246, 244],
    ["BUCKET", 196, 246], ["BROKEN_PLANKS", 214, 248],
  ],
  // Centre of the orange glass inside each lit prop (measured on the sprite), for its small glow.
  glass: { LANTERN: [5.5, 31, 0.5], LAMP_FLOOR: [4, 6, 0.4] }, // [x, y, glow scale]
  flameY: 7.6, // the flame's centre in a torch frame (notes, fourth pass)
};

const ElevatorShaft = {
  // Loaded with the rest of the scene's assets (GameScene.preload).
  preload(scene) {
    const d = ELEVATOR_ART.dir, v = Date.now(); // fresh every load: the art is still being painted
    scene.load.spritesheet("elev_lever", d + "ELEVATOR_LEVER.png?v=" + v, { frameWidth: ELEVATOR_ART.lever.w, frameHeight: ELEVATOR_ART.lever.h });
    scene.load.image("elev_door", d + "ELEVATOR_DOOR.png?v=" + v);
    scene.load.image("blightward_door", d + "BLIGHTWARD_DOOR.png?v=" + v);
    ["BACK", "WALLS", "PLATFORM", "CABLE", "CHAIN_HEAVY", "CHAIN_THIN", "TORCH_GLOW", "PROPS", "WALLS_EXT"].forEach((n) => scene.load.image("elev_" + n.toLowerCase(), d + "ELEVATOR_" + n + ".png?v=" + v));
    scene.load.spritesheet("elev_dust", d + "ELEVATOR_DUST.png?v=" + v, { frameWidth: 128, frameHeight: 40 });
    scene.load.spritesheet("elev_torch", d + "ELEVATOR_TORCH.png?v=" + v, { frameWidth: 16, frameHeight: 32 });
    scene.load.json("elev_props_json", d + "ELEVATOR_PROPS.json?v=" + v);
  },
  // The room in the shape of an LDtk level, so the normal world builder makes its walls and arches.
  level() {
    const C = ELEVATOR_CONFIG;
    const cells = new Array(C.cols * C.rows).fill(1); // solid, then carved
    const open = (c0, c1, r0, r1) => {
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) cells[r * C.cols + c] = 0;
    };
    const air = C.ceiling - 1;
    open(C.westCol, C.fromCol, C.topRow - air, C.topRow); // the upper room
    open(C.westCol, C.fromCol, C.bottomRow - air, C.bottomRow); // the lower room
    open(C.fromCol, C.toCol, C.topRow - air, C.bottomRow + 1); // the shaft, with a one-tile well
    const arch = (portalId, targetPortal, label, direction, floorRow) => ({
      __identifier: "BranchPortal",
      px: [(C.westCol + 1) * 16, floorRow * 16 - 64],
      width: 48,
      height: 64,
      fieldInstances: Object.entries({ portalId, targetPortal, label, direction })
        .map(([__identifier, __value]) => ({ __identifier, __value })),
    });
    return {
      identifier: C.template,
      pxWid: C.cols * 16,
      pxHei: C.rows * 16,
      isLdtkAuthored: true,
      roomMeta: { displayName: "The Winch Shaft", district: "Blightward", wing: "shaft", outdoor: false },
      layerInstances: [
        { __identifier: "Collision", __cWid: C.cols, __cHei: C.rows, intGridCsv: cells },
        {
          __identifier: "Spawns",
          entityInstances: [
            arch("shaft_bottom", "market_return_dest", "Blightward", "down", C.bottomRow),
            arch("shaft_top", "market_return_src", "The High Walls", "up", C.topRow),
          ],
        },
      ],
    };
  },

  setup(scene) {
    scene.elevator = null;
    const room = (scene.roomEntries || []).find((e) => e.template === ELEVATOR_CONFIG.template);
    if (!room) return;
    const C = ELEVATOR_CONFIG;
    const x0 = room.minX + C.fromCol * 16;
    const w = (C.toCol - C.fromCol) * 16;
    const bottom = room.minY + C.bottomRow * 16;
    const top = room.minY + C.topRow * 16;

    // Art (SPRITES/ELEVATOR/): everything is anchored to the room's top-left corner.
    const A = ELEVATOR_ART;
    scene.add.image(room.minX, room.minY, "elev_back").setOrigin(0, 0).setDepth(1);
    scene.add.image(room.minX, room.minY, "elev_walls").setOrigin(0, 0).setDepth(6);
    scene.add.image(room.minX - 448, room.minY - 320, "elev_walls_ext").setOrigin(0, 0).setDepth(6); // beyond the room: no placeholder tile shows
    // A static door in both arches (it never opens); the placeholder portal door and its halo are hidden.
    ["shaft_top", "shaft_bottom"].forEach((id) => {
      const portal = (scene.branchPortals || []).find((p) => p.portalId === id);
      if (!portal) return;
      portal.sprite.setVisible(false);
      portal.halo.setVisible(false);
      portal.halo.setAlpha(0);
      const floor = id === "shaft_top" ? top : bottom;
      scene.add.image(room.minX + A.door.x, floor + A.door.y, "elev_door").setOrigin(0, 1).setFlipX(true).setDepth(A.door.depth);
    });
    const propTex = scene.textures.get("elev_props");
    const propJson = scene.cache.json.get("elev_props_json") || {};
    Object.entries(propJson).forEach(([name, f]) => { if (!propTex.has(name)) propTex.add(name, 0, f.x, f.y, f.w, f.h); });
    const glowOf = (cx, cy, scale, alpha, depth) => {
      const glow = scene.add.image(cx, cy, "elev_torch_glow").setDepth(depth).setBlendMode(Phaser.BlendModes.ADD).setScale(scale).setAlpha(alpha);
      scene.tweens.add({ targets: glow, alpha: { from: alpha * 0.8, to: alpha }, scale: { from: scale * 0.97, to: scale * 1.03 }, duration: 600 + Math.random() * 500, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      return glow;
    };
    A.props.forEach(([name, px, py]) => {
      scene.add.image(room.minX + px, room.minY + py, "elev_props", name).setOrigin(0, 0).setDepth(5);
      const glass = A.glass[name];
      if (glass) glowOf(room.minX + px + glass[0], room.minY + py + glass[1], glass[2], 0.5, 5.6); // on the glass itself
    });
    // One torch beside each door, with an additive glow.
    if (!scene.anims.exists("elev_torch")) {
      scene.anims.create({ key: "elev_torch", frames: scene.anims.generateFrameNumbers("elev_torch", { start: 0, end: 3 }), frameRate: 9, repeat: -1 });
    }
    [256, 960].forEach((floor) => A.torchCx.forEach((cx) => {
      scene.add.sprite(room.minX + cx - 8, room.minY + floor - 66, "elev_torch").setOrigin(0, 0).setDepth(6.2)
        .play({ key: "elev_torch", startFrame: Math.floor(Math.random() * 4) });
      glowOf(room.minX + cx, room.minY + floor - 66 + A.flameY, 1, 1, 6.3);
    }));
    // The platform is solid from every side and never one-way (owner: nothing may drop him through it).
    // The collision body is an invisible rectangle; the art hangs from lift.y (+ the dip).
    const plank = scene.add.rectangle(x0 + w / 2, bottom + 8, w, 16, 0x6b4a26).setVisible(false);
    scene.physics.add.existing(plank, true);
    plank.isPlatform = false; // S + jump must not drop him through it
    scene.ground.add(plank);
    const deck = scene.add.image(x0, bottom, "elev_platform").setOrigin(0, 0).setDepth(9);
    const cables = [x0 + 8, x0 + w - 8].map((x) =>
      scene.add.tileSprite(x - 4, room.minY + A.pulleyY, 8, 1, "elev_cable").setOrigin(0, 0).setDepth(8));
    // Foreground chains: in the world over the shaft, drawn past both edges of the view, with parallax (layChains).
    const chains = A.chains.map((c) => {
      const src = scene.textures.get(c.key).getSourceImage();
      const baseX = x0 + c.x;
      return { ...c, baseX, sprite: scene.add.tileSprite(baseX, room.minY, src.width, src.height, c.key).setOrigin(0, 0).setDepth(A.chainDepth) };
    });
    const camera = scene.cameras.main;
    // The dust burst when a ride starts.
    if (!scene.anims.exists("elev_dust")) {
      scene.anims.create({ key: "elev_dust", frames: scene.anims.generateFrameNumbers("elev_dust", { start: 0, end: 7 }), frameRate: 12.5, repeat: 0 });
    }

    // A lever rests leaning left. Hit while the elevator is elsewhere it calls it: handle right until it arrives.
    const L = A.lever;
    const leverX = x0 - C.leverGap;
    const levers = [top, bottom].map((floor) => {
      const sprite = scene.add.sprite(leverX - L.anchorX, floor - L.h, "elev_lever", 0).setOrigin(0, 0).setDepth(9);
      return { floor, sprite, pos: 0, ms: 0, called: false, rect: new Phaser.Geom.Rectangle(leverX - L.hitW / 2, floor - L.hitH, L.hitW, L.hitH) };
    });
    const drawLever = (l) => l.sprite.setFrame(l.pos);
    // The handle swings over ~160 ms.
    const swing = (delta) => levers.forEach((l) => {
      const want = l.called ? 3 : 0;
      if (l.pos === want) { l.ms = 0; return; }
      l.ms += delta;
      if (l.ms < L.frameMs) return;
      l.ms = 0;
      l.pos += Math.sign(want - l.pos);
      drawLever(l);
    });
    const lift = {
      room, plank, leverX, top, bottom,
      y: bottom, // the platform's rest top; the drawn/solid top is y + dip
      dip: 0,
      dipT: -1, // ms into the dip, -1 when not dipping
      dipTo: bottom,
      target: bottom,
      moving: false,
      armed: true, // fires once, then not until he has stepped off the platform
      lastStrike: -1,
      inside: false,
      place(y) {
        this.y = y;
        plank.y = y + this.dip + 8;
        plank.body.updateFromGameObject();
        deck.y = y + this.dip;
        cables.forEach((c) => c.setSize(8, Math.max(1, y + this.dip - c.y)));
      },
      send(to) {
        this.target = to;
        this.moving = to !== this.y;
        if (this.moving) {
          // Dust where the ride starts, after the dip hold; it stays there.
          scene.add.sprite(x0 + w / 2, this.y + 24, "elev_dust").setOrigin(0.5, 1).setDepth(8)
            .play("elev_dust").once("animationcomplete", (_a, _f, spr) => spr.destroy());
          if (this.inside) {
            Sfx.play(scene, "elev_start_clunk", 0.88);
            Sfx.loop(scene, "elev_winch_loop", 0.78);
          }
          scene.events.emit("elevatorstart", this);
        }
      },
    };
    scene.elevator = lift;
    // Owner 2026-12-20: dying does not send the platform back down. The end it last rested at is kept in the campaign's
    // flags (saved with it), so a respawn or a checkpoint reload starts the platform where it was left.
    const rememberRest = (at) => { if (typeof SaveManager !== "undefined") SaveManager.setFlag("elevator_at_top", at === top); };
    const startAt = typeof SaveManager !== "undefined" && SaveManager.getFlag("elevator_at_top") ? top : bottom;
    lift.place(startAt);
    lift.send(startAt);

    const surface = () => lift.y + lift.dip;
    const overPlatform = () => {
      const b = scene.player.body;
      return b.right > plank.body.left && b.left < plank.body.right;
    };
    // Feet on the top (or pushed a little into it, or just above it and not rising): he is carried.
    const rides = () => {
      const b = scene.player.body;
      if (!overPlatform() || scene.player.getData("isClimbing")) return false;
      const feet = b.bottom, top = surface();
      return feet > top + 0.5 ? feet <= top + 22 : feet >= top - 6 && b.velocity.y >= 0;
    };
    const carry = () => {
      const b = scene.player.body;
      b.position.y = surface() - b.height;
      b.velocity.y = 0;
      b.blocked.down = true;
    };
    // Moved inside the physics step, so it stands still whenever the world does (pause, hitstop, death).
    const step = (delta) => {
      if (!scene.player || !scene.player.body) return; // the scene is restarting (a death): the hero is already gone
      if (lift.dipT >= 0) {
        // The dip: down a few px, held, then the ride starts.
        const riding = rides();
        lift.dipT += delta * 1000;
        const upAt = C.dipDownMs + C.dipHoldMs;
        lift.dip = lift.dipT < upAt
          ? C.dipPx * Math.min(1, lift.dipT / C.dipDownMs)
          : C.dipPx * Math.max(0, 1 - (lift.dipT - upAt) / C.dipUpMs); // back up to the rest height, then the ride delay
        lift.place(lift.y);
        if (riding) carry();
        if (lift.dipT >= upAt + C.dipUpMs + C.rideDelayMs) {
          lift.dip = 0;
          lift.place(lift.y);
          lift.dipT = -1;
          lift.send(lift.dipTo);
        }
        return;
      }
      if (lift.dip > 0) lift.dip = Math.max(0, lift.dip - C.dipUpPxPerS * delta);
      if (!lift.moving) return;
      const riding = rides();
      const left = Math.abs(lift.target - lift.y);
      const travelled = Math.abs(lift.y - (lift.target === top ? bottom : top));
      const ease = Math.max(0.25, Math.min(1, Math.min(left, travelled) / C.easePx));
      const move = Math.min(left, C.speed * ease * delta);
      lift.place(lift.y + Math.sign(lift.target - lift.y) * move);
      if (move >= left) {
        lift.moving = false;
        Sfx.stop(scene, "elev_winch_loop");
        Sfx.play(scene, "elev_arrive_thud", 0.88);
        rememberRest(lift.target);
      }
      if (riding) carry();
    };
    const layChains = () => {
      const view = camera.worldView;
      const dx = camera.midPoint.x - (room.minX + room.maxX) / 2;
      const height = Math.ceil(view.height) + A.chainPadPx * 2;
      const y = Math.floor(view.y) - A.chainPadPx;
      chains.forEach((c) => {
        if (c.sprite.height !== height) c.sprite.setSize(c.sprite.width, height);
        c.sprite.x = c.baseX - Phaser.Math.Clamp(dx * c.camKx, -A.chainDriftPx, A.chainDriftPx);
        c.sprite.y = y;
        // Camera down: the links climb faster than the world. Platform down: they climb too.
        c.sprite.tilePositionY = y + (view.y - room.minY) * c.camK + (lift.y - bottom) * c.liftK;
      });
    };
    const here = (l) => !lift.moving && lift.y === l.floor;
    // Releases a lever once the elevator is at its floor, and answers a waiting call once it is free.
    const serveCalls = () => {
      levers.forEach((l) => { if (l.called && here(l)) { l.called = false; drawLever(l); } });
      if (lift.moving || lift.dipT >= 0) return;
      const next = levers.find((l) => l.called);
      if (next) lift.send(next.floor);
    };
    const update = (time, delta) => {
      const p = scene.player;
      if (!p || !p.body || scene.isDead) return;
      const inside = p.x >= room.minX && p.x <= room.maxX && p.y >= room.minY && p.y <= room.maxY;
      if (inside && !lift.inside) {
        // He came through an arch: the elevator is waiting at that end.
        const at = p.y > (top + bottom) / 2 ? bottom : top;
        lift.place(at);
        lift.send(at);
        rememberRest(at);
        lift.armed = !overPlatform();
        levers.forEach((l) => { l.called = false; l.pos = 0; drawLever(l); });
      }
      lift.inside = inside;
      chains.forEach((c) => c.sprite.setVisible(inside));
      if (!inside) {
        Sfx.stop(scene, "elev_winch_loop");
        return;
      }
      if (lift.moving) Sfx.loop(scene, "elev_winch_loop", 0.78);
      layChains();
      swing(delta);
      serveCalls();
      // Jumping on the spot is not stepping off: only leaving the platform sideways arms it again.
      if (!overPlatform()) lift.armed = true;
      else if (lift.armed && !lift.moving && lift.dipT < 0 && rides()) {
        lift.armed = false;
        lift.dipTo = lift.y === bottom ? top : bottom;
        lift.dipT = 0;
        Sfx.play(scene, "elev_plate_dip", 0.85);
      }
      // Never stranded: each landing's lever calls it to that floor.
      const hit = scene.attackHitbox;
      if (!hit.body.enable || scene.strikeId === lift.lastStrike) return;
      const lever = levers.find((l) => Phaser.Geom.Intersects.RectangleToRectangle(hit.getBounds(), l.rect));
      if (!lever) return;
      lift.lastStrike = scene.strikeId;
      if (lever.called || here(lever)) return;
      lever.called = true;
      drawLever(lever);
      Sfx.play(scene, "elev_lever_clang", 0.88);
      serveCalls();
    };
    const world = scene.physics.world; // gone from scene.physics by shutdown
    world.on("worldstep", step);
    scene.events.on("postupdate", update);
    camera.on("followupdate", layChains); // after the camera has moved, so the chains do not lag it
    scene.events.once("shutdown", () => {
      Sfx.stop(scene, "elev_winch_loop");
      world.off("worldstep", step);
      scene.events.off("postupdate", update);
      camera.off("followupdate", layChains);
    });
  },
};
