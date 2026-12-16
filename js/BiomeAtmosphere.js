// Famine atmospheric layers (Option A): mid-ground ruined Gothic skyline parallax,
// RenderTexture-batched stratified stone interior walls, moonlit lancet windows with
// diagonal pixel light shafts, architectural reliefs/props, flickering braziers & torches,
// drifting ash/mist, and combat slash/parry/dust VFX.
const BiomeAtmosphere = {
  preload(scene) {
    const v = "?v=" + Date.now();
    scene.load.image("famine_mid_bg", "LEVELS/FAMINE/MIDBACKGROUND_LEVEL1.png" + v);
    scene.load.atlas(
      "famine_props",
      "LEVELS/FAMINE/FAMINE_PROPS.png" + v,
      "LEVELS/FAMINE/FAMINE_PROPS.json" + v,
    );
    scene.load.atlas(
      "famine_arch",
      "LEVELS/FAMINE/FAMINE_ARCH.png" + v,
      "LEVELS/FAMINE/FAMINE_ARCH.json" + v,
    );
    scene.load.atlas(
      "famine_v2_props",
      "LEVELS/FAMINE/FAMINE_V2_PROPS.png" + v,
      "LEVELS/FAMINE/FAMINE_V2_PROPS.json" + v,
    );
  },

  setup(scene) {
    scene.createAnimOnce({
      key: "brazier_burn",
      frames: [0, 1, 2, 3].map((i) => ({ key: "famine_props", frame: "brazier_" + i })),
      frameRate: 8,
      repeat: -1,
    });
    scene.createAnimOnce({
      key: "torch_burn",
      frames: [0, 1, 2, 3].map((i) => ({ key: "famine_props", frame: "torch_" + i })),
      frameRate: 9,
      repeat: -1,
    });
    scene.createAnimOnce({
      key: "lamp_burn",
      frames: [0, 1, 2, 3].map((i) => ({ key: "famine_props", frame: "lamp_post_" + i })),
      frameRate: 8,
      repeat: -1,
    });
    scene.createAnimOnce({
      key: "hero_slash_arc",
      frames: [0, 1, 2].map((i) => ({ key: "famine_props", frame: "slash_arc_" + i })),
      frameRate: 24,
      repeat: 0,
    });

    const vp = scene.viewport;
    BiomeAtmosphere.ensureSkyTextures(scene);
    scene.skyBg = scene.add
      .image(vp.x, vp.y, "famine_sky_bg")
      .setOrigin(0, 0)
      .setDisplaySize(vp.w, vp.h)
      .setScrollFactor(0)
      .setDepth(-9);
    scene.cloudLayer = scene.add
      .tileSprite(vp.x, vp.y + 18, vp.w, 128, "famine_sky_clouds")
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-8)
      .setAlpha(0.52);
    scene.spireBg = scene.add
      .tileSprite(vp.x, vp.y + 38, vp.w, 220, "famine_far_spires")
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-7)
      .setAlpha(0.82);

    scene.midBg = scene.add
      .tileSprite(vp.x, vp.y + 42, 8000, 288, "famine_mid_bg")
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-6)
      .setAlpha(0.92);
    scene.midBg.tileScaleX = 0.72;
    scene.midBg.tileScaleY = 0.72;

    scene.lightHalos = [];
    scene.emberSources = [];
    scene.mistWisps = [];
    scene.waterBasins = [];
    scene.nextEmberAt = 0;

    // Lightweight drifting ash/spore motes in viewport space
    scene.ashMotes = [];
    for (let i = 0; i < 24; i++) {
      const mote = scene.add
        .image(
          vp.x + Math.random() * vp.w,
          vp.y + Math.random() * vp.h,
          "famine_props",
          "particle_dot",
        )
        .setScrollFactor(0)
        .setDepth(15)
        .setScale(Math.random() < 0.3 ? 0.8 : 0.5)
        .setTint(Math.random() < 0.25 ? 0xd9e8b8 : 0x7e9678)
        .setAlpha(0.18 + Math.random() * 0.28);
      scene.ashMotes.push({
        sprite: mote,
        vx: -8 - Math.random() * 14,
        vy: -3 + Math.random() * 7,
        phase: Math.random() * Math.PI * 2,
      });
    }
  },

  // Batches static interior brick walls, pilasters, arches, windows, and static stone props
  // into a single RenderTexture per room to cut display-object count dramatically.
  renderRoomDecor(scene, decor, offsetX, offsetY, roomW = 800, roomH = 800) {
    if (!decor) return;
    const padRows = decor.padRows || 0;
    const windows = decor.windows || [];
    const hasTopDado = scene.textures.get("famine_props").has("bg_wall_top_0");

    const inWindow = (col, row) =>
      windows.some(
        (w) => col >= w.col && col < w.col + w.wCols && row >= w.row && row < w.row + w.hRows,
      );

    // Scratch sprite reused across RenderTexture stamps (never added to scene display list)
    const hasArch = scene.textures.exists("famine_arch");
    const hasV2 = scene.textures.exists("famine_v2_props");
    const stamp = scene.make.image({ key: "famine_props", frame: "bg_wall_q0", add: false });
    const archStamp = hasArch ? scene.make.image({ key: "famine_arch", frame: "market_house_a", add: false }) : null;
    const v2Stamp = hasV2 ? scene.make.image({ key: "famine_v2_props", frame: "outdoor_stall_canvas", add: false }) : null;
    const rt = scene.add.renderTexture(offsetX, offsetY, roomW, roomH).setOrigin(0, 0).setDepth(-3);
    rt.beginDraw();
    const drawFrame = (frameName, worldX, worldY, ox = 0, oy = 0, alpha = 1) => {
      stamp.setFrame(frameName);
      stamp.setOrigin(ox, oy);
      stamp.setAlpha(alpha);
      rt.batchDraw(stamp, worldX - offsetX, worldY - offsetY);
    };
    const drawArchFrame = (frameName, worldX, worldY, ox = 0, oy = 0, alpha = 1) => {
      if (!archStamp || !scene.textures.get("famine_arch").has(frameName)) return false;
      archStamp.setFrame(frameName);
      archStamp.setOrigin(ox, oy);
      archStamp.setAlpha(alpha);
      rt.batchDraw(archStamp, worldX - offsetX, worldY - offsetY);
      return true;
    };
    const drawV2Frame = (frameName, worldX, worldY, ox = 0.5, oy = 1, alpha = 1, flipX = false) => {
      if (!v2Stamp || !scene.textures.get("famine_v2_props").has(frameName)) return false;
      v2Stamp.setFrame(frameName);
      v2Stamp.setOrigin(ox, oy);
      v2Stamp.setFlipX(!!flipX);
      v2Stamp.setAlpha(alpha);
      rt.batchDraw(v2Stamp, Math.round(worldX - offsetX), Math.round(worldY - offsetY));
      return true;
    };

    // 1. Stratified interior stone walls (dark vault ceiling -> mid ashlar -> chamfered dado plinth)
    for (const [c0, r0, c1, r1] of decor.bgRects || []) {
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          if (inWindow(c, r)) continue;
          let frame;
          if (hasTopDado && r <= r0 + 1) {
            frame = "bg_wall_top_" + (c & 1);
          } else if (hasTopDado && r >= r1 - 1) {
            frame = "bg_wall_dado_" + (c & 1);
          } else {
            frame = "bg_wall_q" + ((r & 1) * 2 + (c & 1));
          }
          drawFrame(frame, offsetX + c * 16, offsetY + (padRows + r) * 16, 0, 0, 1);
        }
      }
      // Optional Gothic pilaster ribs along tall halls (strictly opaque)
      if (decor.pilasterCols) {
        for (const pc of decor.pilasterCols) {
          if (pc < c0 || pc > c1) continue;
          for (let r = r0; r <= r1; r++) {
            drawFrame("bg_pilaster", offsetX + pc * 16, offsetY + (padRows + r) * 16, 0, 0, 1);
          }
        }
      }
    }

    // 1b. Recessed Gothic blind arches stamped flush onto interior stone walls
    if (scene.textures.get("famine_props").has("wall_arch_recess")) {
      for (const wa of decor.wallArches || []) {
        const wx = offsetX + wa.col * 16;
        const wy = offsetY + (padRows + wa.floorRow) * 16;
        drawFrame("wall_arch_recess", wx, wy, 0, 1, 1);
      }
    }

    // 1c. Sealed vestibule doorway backing behind left/right room transitions
    if (scene.textures.get("famine_props").has("portal_backing")) {
      for (const pt of decor.portals || []) {
        const px = offsetX + pt.col * 16;
        const py = offsetY + (padRows + pt.floorRow) * 16;
        drawFrame("portal_backing", px, py, 0, 1, 1);
      }
    }

    // 1d. High-craft FAMINE_ARCH large landmarks, facades, stained glass, niche bays & belfry piers
    if (hasArch && decor.archFeatures && decor.archFeatures.length) {
      const sortedArch = [...decor.archFeatures].sort((a, b) => (a.depth ?? -2) - (b.depth ?? -2));
      for (const af of sortedArch) {
        const ax = offsetX + af.col * 16 + (af.ox === 0.5 ? 8 : 0);
        const ay = offsetY + (padRows + af.floorRow) * 16;
        if (af.additive) {
          if (scene.textures.get("famine_arch").has(af.frame)) {
            scene.add
              .image(ax, ay, "famine_arch", af.frame)
              .setOrigin(af.ox ?? 0.5, af.oy ?? 1)
              .setDepth(af.depth || 13)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setAlpha(0.75);
          }
          continue;
        }
        drawArchFrame(af.frame, ax, ay, af.ox ?? 0, af.oy ?? 1, 1);
        if (af.halo) {
          const texFrame = scene.textures.get("famine_arch").get(af.frame);
          const haloY = ay - (af.oy === 0.5 ? 0 : (texFrame ? texFrame.height * 0.55 : 48));
          const haloX = ax + (af.ox === 0.5 ? 0 : (texFrame ? texFrame.width * 0.5 : 32));
          const halo = scene.add
            .image(haloX, haloY, "famine_props", "glow_teal")
            .setDepth(-1)
            .setScale(af.frame === "cathedral_rose_window" ? 1.8 : 1.25)
            .setAlpha(0.24)
            .setBlendMode(Phaser.BlendModes.ADD);
          scene.lightHalos.push({ sprite: halo, baseAlpha: 0.24, amp: 0.04, baseScale: halo.scaleX, phase: ax * 0.01 });
        }
      }
    }

    // 1e. Overhanging vault ribs & ceiling corbels (Ossuary / Crypt ceilings)
    if (hasArch && decor.ceilingCorbels && decor.ceilingCorbels.length) {
      for (const cc of decor.ceilingCorbels) {
        const cx = offsetX + cc.col * 16 + 8;
        const cy = offsetY + (padRows + cc.topRow) * 16;
        drawArchFrame(cc.frame || "ossuary_vault_rib", cx, cy, 0.5, 0, 1);
      }
    }

    // 1f. Structural platform supports & diagonal braces underneath one-way ledges
    if (hasArch && decor.platformSupports && decor.platformSupports.length) {
      for (const ps of decor.platformSupports) {
        const sx = offsetX + ps.col * 16 + 8;
        const topY = offsetY + (padRows + ps.topRow) * 16 + (ps.style === "stone" ? 11 : 9);
        const botY = offsetY + (padRows + ps.bottomRow) * 16;
        if (ps.style === "stone") {
          if (ps.kind === "post") {
            for (let yy = topY; yy < botY - 8; yy += 28) {
              drawArchFrame("stone_gallery_col", sx, Math.min(yy, botY - 32), 0.5, 0, 1);
            }
          }
          drawArchFrame("stone_corbel_l", sx - 6, topY - 2, 1, 0, 1);
          drawArchFrame("stone_corbel_r", sx + 6, topY - 2, 0, 0, 1);
        } else {
          if (ps.kind === "post") {
            for (let yy = topY; yy < botY - 8; yy += 28) {
              drawArchFrame("timber_post_seg", sx, Math.min(yy, botY - 32), 0.5, 0, 1);
            }
          }
          drawArchFrame("timber_brace_l", sx - 2, topY - 2, 1, 0, 1);
          drawArchFrame("timber_brace_r", sx + 2, topY - 2, 0, 0, 1);
        }
      }
    }

    // 2. Gothic window frames (baked into room backdrop) + live moonlight shafts & glow halos
    for (const w of windows) {
      const wx = offsetX + w.col * 16;
      const wy = offsetY + (padRows + w.row) * 16;
      drawFrame("bg_window_gothic", wx, wy, 0, 0, 1);

      const halo = scene.add
        .image(wx + 24, wy + 34, "famine_props", "glow_teal")
        .setDepth(-1)
        .setScale(1.16)
        .setAlpha(0.22)
        .setBlendMode(Phaser.BlendModes.ADD);
      scene.lightHalos.push({ sprite: halo, baseAlpha: 0.22, amp: 0.04, baseScale: 1.16, phase: wx * 0.01 });

      if (decor.moonbeams && scene.textures.get("famine_props").has("moonbeam")) {
        scene.add
          .image(wx + 2, wy + 4, "famine_props", "moonbeam")
          .setOrigin(0, 0)
          .setDepth(13)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.5);
      }
    }

    // 2b. Full ceiling-to-floor fluted Gothic columns (no floating shafts)
    if (scene.textures.get("famine_props").has("pillar_shaft")) {
      for (const fp of decor.fullPillars || []) {
        const px = offsetX + fp.col * 16 - 2;
        const topY = offsetY + (padRows + fp.topRow) * 16;
        const floorY = offsetY + (padRows + fp.floorRow) * 16;
        for (let sy = topY + 14; sy < floorY - 14; sy += 28) {
          drawFrame("pillar_shaft", px + 2, Math.min(sy, floorY - 32), 0, 0, 1);
        }
        drawFrame("pillar_capital", px, topY, 0, 0, 1);
        drawFrame("pillar_base", px, floorY, 0, 1, 1);
      }
    }

    // 2c. Carved Gothic transition portals framing entrance/exit thresholds
    if (scene.textures.get("famine_props").has("portal_arch_l")) {
      for (const pt of decor.portals || []) {
        if (pt.jamb === false) continue;
        const px = offsetX + pt.col * 16;
        const py = offsetY + (padRows + pt.floorRow) * 16;
        drawFrame(pt.side === "right" ? "portal_arch_r" : "portal_arch_l", px, py, 0, 1, 1);
      }
    }

    // 3. Static architectural props (stamped into backdrop) vs animated braziers/torches/foreground props
    for (const p of decor.props || []) {
      const px = offsetX + p.col * 16;
      const yOff = p.yOffset || 0;
      if (p.type === "brazier") {
        const fy = offsetY + (padRows + p.floorRow) * 16;
        const spr = scene.add.sprite(px + 12, fy, "famine_props", "brazier_0").setOrigin(0.5, 1).setDepth(4);
        spr.play("brazier_burn");
        const halo = scene.add
          .image(px + 12, fy - 22, "famine_props", "glow_warm")
          .setDepth(14)
          .setScale(1.2)
          .setAlpha(0.36)
          .setBlendMode(Phaser.BlendModes.ADD);
        scene.lightHalos.push({ sprite: halo, baseAlpha: 0.36, amp: 0.08, baseScale: 1.2, phase: px * 0.03 });
        scene.emberSources.push({ x: px + 12, y: fy - 24 });
      } else if (p.type === "torch") {
        const ty = offsetY + (padRows + p.topRow) * 16;
        const spr = scene.add.sprite(px + 8, ty, "famine_props", "torch_0").setOrigin(0.5, 0).setDepth(4);
        spr.play("torch_burn");
        const halo = scene.add
          .image(px + 8, ty + 8, "famine_props", "glow_warm")
          .setDepth(14)
          .setScale(0.9)
          .setAlpha(0.28)
          .setBlendMode(Phaser.BlendModes.ADD);
        scene.lightHalos.push({ sprite: halo, baseAlpha: 0.28, amp: 0.07, baseScale: 0.9, phase: px * 0.05 });
        scene.emberSources.push({ x: px + 8, y: ty + 6 });
      } else if (p.type === "lamp_post") {
        const fy = offsetY + (padRows + p.floorRow) * 16;
        const spr = scene.add.sprite(px + 12, fy, "famine_props", "lamp_post_0").setOrigin(0.5, 1).setDepth(4);
        spr.play("lamp_burn");
        const halo = scene.add
          .image(px + 17, fy - 48, "famine_props", "glow_warm")
          .setDepth(14)
          .setScale(1.1)
          .setAlpha(0.32)
          .setBlendMode(Phaser.BlendModes.ADD);
        scene.lightHalos.push({ sprite: halo, baseAlpha: 0.32, amp: 0.06, baseScale: 1.1, phase: px * 0.04 });
        scene.emberSources.push({ x: px + 17, y: fy - 48 });
      } else if (p.type === "mist_wisp") {
        const fy = offsetY + (padRows + p.floorRow) * 16;
        const m = scene.add
          .image(px, fy - 10, "famine_props", "mist_wisp")
          .setDepth(12)
          .setAlpha(0.24);
        scene.mistWisps.push({ sprite: m, baseX: px, phase: px * 0.02 });
      } else if (p.arch && hasArch) {
        const ox = p.center ? 0.5 : 0;
        const ax = px + (p.center ? 8 : 0);
        if (p.floorRow !== undefined) {
          const fy = offsetY + (padRows + p.floorRow) * 16 + yOff;
          drawArchFrame(p.type, ax, fy, ox, 1, 1);
          if (p.type === "altar_empty_offerings" || p.type === "catacomb_lantern_post") {
            const hy = p.type === "altar_empty_offerings" ? fy - 46 : fy - 48;
            const halo = scene.add
              .image(ax, hy, "famine_props", "glow_warm")
              .setDepth(14)
              .setScale(1.05)
              .setAlpha(0.32)
              .setBlendMode(Phaser.BlendModes.ADD);
            scene.lightHalos.push({ sprite: halo, baseAlpha: 0.32, amp: 0.06, baseScale: 1.05, phase: ax * 0.04 });
            scene.emberSources.push({ x: ax, y: hy });
          }
        } else if (p.topRow !== undefined) {
          const ty = offsetY + (padRows + p.topRow) * 16 + yOff;
          drawArchFrame(p.type, ax, ty, ox, 0, 1);
        }
      } else if (p.floorRow !== undefined) {
        const fy = offsetY + (padRows + p.floorRow) * 16 + yOff;
        drawFrame(p.type, px, fy, 0, 1, 1);
      } else if (p.topRow !== undefined) {
        const ty = offsetY + (padRows + p.topRow) * 16 + yOff;
        drawFrame(p.type, px, ty, 0, 0, 1);
      }
    }

    // 3b. Native FAMINE_V2_PROPS dressing stamped directly onto static room RenderTexture
    if (hasV2 && decor.v2Props && decor.v2Props.length) {
      for (const vp of decor.v2Props) {
        const ox = vp.ox ?? 0.5;
        const vx = offsetX + vp.col * 16 + (ox === 0.5 ? 8 : 0) + (vp.xOffset || 0);
        if (vp.floorRow !== undefined) {
          const fy = offsetY + (padRows + vp.floorRow) * 16 + (vp.yOffset || 0);
          drawV2Frame(vp.frame, vx, fy, ox, vp.oy ?? 1, vp.alpha ?? 1, vp.flipX);
          if (vp.glow) {
            const halo = scene.add
              .image(vx, fy - (vp.glowY || 44), "famine_props", "glow_warm")
              .setDepth(14)
              .setScale(vp.glowScale || 0.9)
              .setAlpha(0.28)
              .setBlendMode(Phaser.BlendModes.ADD);
            scene.lightHalos.push({ sprite: halo, baseAlpha: 0.28, amp: 0.06, baseScale: vp.glowScale || 0.9, phase: vx * 0.04 });
          }
        } else if (vp.topRow !== undefined) {
          const ty = offsetY + (padRows + vp.topRow) * 16 + (vp.yOffset || 0);
          drawV2Frame(vp.frame, vx, ty, ox, vp.oy ?? 0, vp.alpha ?? 1, vp.flipX);
        }
      }
    }

    rt.endDraw();
    if (v2Stamp) v2Stamp.destroy();
    if (archStamp) archStamp.destroy();
    stamp.destroy();

    // 4. Flooded water basins (layered dark teal body + sunlit/moonlit ripple crest at depth 12)
    BiomeAtmosphere.renderWaterBasins(scene, decor, offsetX, offsetY);
  },

  renderWaterBasins(scene, decor, offsetX, offsetY) {
    if (!decor || !decor.waterRects || !decor.waterRects.length) return;
    const padRows = decor.padRows || 0;
    if (!scene.waterBasins) scene.waterBasins = [];
    for (const wr of decor.waterRects) {
      const arr = Array.isArray(wr) ? wr : [wr.col, wr.row, wr.wCols, wr.hRows];
      const col = arr[0] ?? 0;
      const row = arr[1] ?? 0;
      const wCols = arr[2] ?? 1;
      const hRows = arr[3] ?? 2;
      const drainFlag = Array.isArray(wr) ? (wr[4] || null) : (wr.drainFlag || null);
      const wx = offsetX + col * 16;
      const wy = offsetY + (padRows + row) * 16;
      const ww = wCols * 16;
      const wh = hRows * 16;
      const gfx = scene.add.graphics().setDepth(12);
      gfx.fillStyle(0x16322f, 0.72);
      gfx.fillRect(wx, wy + 2, ww, wh - 2);
      gfx.fillStyle(0x285852, 0.52);
      gfx.fillRect(wx, wy + 2, ww, Math.min(8, wh - 2));
      gfx.fillStyle(0x7cc8ba, 0.75);
      gfx.fillRect(wx, wy, ww, 2);
      for (let sx = 6; sx < ww - 10; sx += 22) {
        gfx.fillStyle(0xaef2e2, 0.55);
        gfx.fillRect(wx + sx, wy + 5 + (sx % 4), 10, 1);
      }
      const drained = !!(drainFlag && typeof SaveManager !== "undefined" && SaveManager.getFlag(drainFlag));
      gfx.setVisible(!drained);
      scene.waterBasins.push({ gfx, drainFlag, drained });
    }
  },

  syncWater(scene) {
    if (!scene || !scene.waterBasins || typeof SaveManager === "undefined") return;
    for (const basin of scene.waterBasins) {
      if (!basin || !basin.gfx || !basin.gfx.scene) continue;
      const shouldDrain = !!(basin.drainFlag && SaveManager.getFlag(basin.drainFlag));
      if (shouldDrain !== basin.drained) {
        basin.drained = shouldDrain;
        basin.gfx.setVisible(!shouldDrain);
      }
    }
  },

  spawnSlashArc(scene, player) {
    if (!scene.textures.exists("famine_props")) return;
    const dir = player.flipX ? -1 : 1;
    const arc = scene.add
      .sprite(player.x + dir * 24, player.y + 4, "famine_props", "slash_arc_0")
      .setDepth(player.depth + 2)
      .setFlipX(player.flipX)
      .setAlpha(0.95);
    arc.play("hero_slash_arc");
    arc.once("animationcomplete", () => arc.destroy());
  },

  spawnParryRing(scene, x, y) {
    if (!scene.textures.exists("famine_props")) return;
    const ring = scene.add
      .image(x, y, "famine_props", "parry_ring")
      .setDepth(18)
      .setScale(0.45)
      .setAlpha(0.95)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({
      targets: ring,
      scale: 1.35,
      alpha: 0,
      duration: 210,
      ease: "Quad.easeOut",
      onComplete: () => ring.destroy(),
    });
    BiomeAtmosphere.burstSparks(scene, x, y, 0xffe48a, 10);
  },

  spawnDustPuff(scene, x, y, count = 4) {
    if (!scene.textures.exists("famine_props")) return;
    for (let i = 0; i < count; i++) {
      const vx = (Math.random() - 0.5) * 26;
      const dot = scene.add
        .image(x + (Math.random() - 0.5) * 8, y - 2, "famine_props", "particle_dot")
        .setDepth(12)
        .setTint(0x9ab299)
        .setScale(0.85)
        .setAlpha(0.65);
      scene.tweens.add({
        targets: dot,
        x: dot.x + vx,
        y: dot.y - (5 + Math.random() * 8),
        alpha: 0,
        scale: 0.25,
        duration: 280,
        onComplete: () => dot.destroy(),
      });
    }
  },

  burstSparks(scene, x, y, tint = 0xffe4a0, count = 6) {
    if (!scene.textures.exists("famine_props")) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const dist = 14 + Math.random() * 20;
      const dot = scene.add
        .image(x, y, "famine_props", "particle_dot")
        .setDepth(16)
        .setTint(tint)
        .setScale(0.95)
        .setBlendMode(Phaser.BlendModes.ADD);
      scene.tweens.add({
        targets: dot,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist - 4,
        alpha: 0,
        scale: 0.2,
        duration: 240,
        onComplete: () => dot.destroy(),
      });
    }
  },

  burstDirectionalSparks(scene, x, y, dir = 1, tint = 0xffe4a0, count = 8) {
    if (!scene.textures.exists("famine_props")) return;
    const baseAngle = dir >= 0 ? 0 : Math.PI;
    for (let i = 0; i < count; i++) {
      const ang = baseAngle + (Math.random() - 0.5) * 1.15;
      const dist = 16 + Math.random() * 24;
      const dot = scene.add
        .image(x + dir * 4, y, "famine_props", "particle_dot")
        .setDepth(16)
        .setTint(i % 3 === 0 ? 0xffffff : tint)
        .setScale(1.0)
        .setBlendMode(Phaser.BlendModes.ADD);
      scene.tweens.add({
        targets: dot,
        x: dot.x + Math.cos(ang) * dist,
        y: dot.y + Math.sin(ang) * dist - 5,
        alpha: 0,
        scale: 0.18,
        duration: 210,
        onComplete: () => dot.destroy(),
      });
    }
  },

  ensureSkyTextures(scene) {
    if (!scene.textures.exists("famine_sky_bg")) {
      const w = 512, h = 288;
      const tex = scene.textures.createCanvas("famine_sky_bg", w, h);
      const ctx = tex.getContext();
      // Banded twilight sky (no mushy blur) + pale harvest moon + faint stars
      const bands = [
        [0, 64, "#0b1210"], [64, 128, "#111e1a"], [128, 192, "#192a23"],
        [192, 240, "#23392e"], [240, 288, "#2c4637"],
      ];
      for (const [y0, y1, col] of bands) {
        ctx.fillStyle = col;
        ctx.fillRect(0, y0, w, y1 - y0);
      }
      // Clean stepped twilight transitions between sky bands (no harsh dotted scanline)
      const bandTransitions = [
        [63, 2, "#0e1815"],
        [127, 2, "#15241e"],
        [191, 2, "#1e3229"],
        [239, 2, "#284033"],
      ];
      for (const [yy, hh, col] of bandTransitions) {
        ctx.fillStyle = col;
        ctx.fillRect(0, yy, w, hh);
      }
      // Distant pale stars
      for (let i = 0; i < 48; i++) {
        const sx = (i * 97 + 31) % w;
        const sy = (i * 53 + 17) % 142;
        ctx.fillStyle = i % 3 === 0 ? "#c8dec0" : "#6c876e";
        ctx.fillRect(sx, sy, 1, 1);
      }
      // Giant Pale Moon + subtle ringed aureole + pixel craters
      const mx = 392, my = 72;
      for (const [r, col] of [
        [52, "rgba(130, 174, 146, 0.14)"],
        [39, "rgba(156, 200, 168, 0.24)"],
        [30, "#a8c6ad"],
        [27, "#d4e6cf"],
        [24, "#e6f2de"],
      ]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(mx, my, r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const [cx, cy, cr, col] of [
        [mx - 8, my - 6, 5, "#b7ceb4"], [mx + 9, my + 4, 6, "#b7ceb4"], [mx - 3, my + 10, 4, "#c5dac0"],
      ]) {
        ctx.fillStyle = col;
        ctx.fillRect(cx - cr, cy - cr + 1, cr * 2, cr * 2 - 2);
      }
      tex.refresh();
    }
    if (!scene.textures.exists("famine_sky_clouds")) {
      const w = 512, h = 128;
      const tex = scene.textures.createCanvas("famine_sky_clouds", w, h);
      const ctx = tex.getContext();
      const puffs = [
        [48, 44, 34, 10], [82, 40, 26, 12], [180, 74, 42, 11], [218, 70, 28, 12],
        [330, 36, 48, 12], [372, 34, 30, 10], [450, 82, 36, 10],
      ];
      for (const [cx, cy, rx, ry] of puffs) {
        for (let y = cy - ry; y <= cy + ry; y++) {
          for (let x = cx - rx; x <= cx + rx; x++) {
            const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
            if (d <= 1.0) {
              const wx = ((x % w) + w) % w;
              ctx.fillStyle = y < cy - 2 ? "#2d4539" : "#1c2d25";
              ctx.fillRect(wx, y, 1, 1);
            }
          }
        }
      }
      tex.refresh();
    }
    if (!scene.textures.exists("famine_far_spires")) {
      const w = 512, h = 220;
      const tex = scene.textures.createCanvas("famine_far_spires", w, h);
      const ctx = tex.getContext();
      ctx.fillStyle = "#111b15";
      const towers = [
        [16, 42, 72], [58, 28, 56], [108, 64, 96], [182, 36, 68],
        [236, 54, 88], [304, 34, 64], [348, 70, 112], [430, 44, 78], [478, 32, 62],
      ];
      for (const [x, bw, th] of towers) {
        const y0 = h - th;
        ctx.fillRect(x, y0 + 26, bw, th - 26);
        // Pointed Gothic gable + thin belfry lancet
        const mid = x + bw / 2;
        for (let row = 0; row < 26; row++) {
          const span = Math.max(1, Math.floor((row / 26) * (bw * 0.45)));
          ctx.fillRect(mid - span, y0 + row, span * 2, 1);
        }
        ctx.fillStyle = "#294036";
        ctx.fillRect(mid - 1, y0 + 30, 2, 14);
        ctx.fillStyle = "#111b15";
      }
      // Leave 2px transparent bottom margin so GL_REPEAT vertical sampling
      // on tileSprite never wraps the solid base band into row 0 at the top.
      ctx.fillRect(0, h - 36, w, 34);
      tex.refresh();
    }
  },

  update(scene, time, delta) {
    if (scene.cloudLayer) {
      scene.cloudLayer.tilePositionX = scene.cameras.main.scrollX * 0.08 + time * 0.008;
    }
    if (scene.spireBg) {
      scene.spireBg.tilePositionX = scene.cameras.main.scrollX * 0.2;
    }
    if (scene.midBg) {
      scene.midBg.tilePositionX = scene.cameras.main.scrollX * 0.42;
    }
    const dt = delta / 1000;
    const vp = scene.viewport;
    if (scene.ashMotes && vp) {
      for (const m of scene.ashMotes) {
        const s = m.sprite;
        s.x += m.vx * dt;
        s.y += (m.vy + Math.sin(time * 0.002 + m.phase) * 4) * dt;
        if (s.x < vp.x - 8) s.x = vp.x + vp.w + 4;
        if (s.y < vp.y - 8) s.y = vp.y + vp.h + 4;
        else if (s.y > vp.y + vp.h + 8) s.y = vp.y - 4;
      }
    }
    if (scene.lightHalos) {
      for (const h of scene.lightHalos) {
        const wave = Math.sin(time * 0.007 + h.phase);
        h.sprite.setAlpha(h.baseAlpha + wave * h.amp);
        h.sprite.setScale(h.baseScale + wave * 0.04);
      }
    }
    if (scene.mistWisps) {
      for (const w of scene.mistWisps) {
        w.sprite.x = w.baseX + Math.sin(time * 0.0009 + w.phase) * 14;
      }
    }
    if (scene.emberSources && scene.emberSources.length && time >= scene.nextEmberAt) {
      scene.nextEmberAt = time + 140;
      const cam = scene.cameras.main.worldView;
      const visible = scene.emberSources.filter(
        (s) => s.x >= cam.x - 40 && s.x <= cam.right + 40 && s.y >= cam.y - 40 && s.y <= cam.bottom + 40,
      );
      if (visible.length) {
        const src = visible[Math.floor(Math.random() * visible.length)];
        const ember = scene.add
          .image(src.x + (Math.random() - 0.5) * 8, src.y, "famine_props", "particle_dot")
          .setDepth(15)
          .setTint(Math.random() < 0.5 ? 0xffb84a : 0xff6e2e)
          .setScale(0.65);
        scene.tweens.add({
          targets: ember,
          x: ember.x + (Math.random() - 0.5) * 14,
          y: ember.y - (16 + Math.random() * 18),
          alpha: 0,
          duration: 550,
          onComplete: () => ember.destroy(),
        });
      }
    }
    if (typeof AreaArt !== "undefined") AreaArt.update(scene, time, delta);
  },
};
