// Famine atmospheric layers (Option A): mid-ground ruined Gothic skyline parallax,
// RenderTexture-batched stratified stone interior walls, moonlit lancet windows with
// diagonal pixel light shafts, architectural reliefs/props, flickering braziers & torches,
// drifting ash/mist, and combat slash/parry/dust VFX.
const BiomeAtmosphere = {
  preload(scene) {
    const v = "?v=" + Date.now();
    scene.load.image("famine_mid_bg", "levels/famine/MIDBACKGROUND_LEVEL1.png" + v);
    scene.load.atlas(
      "famine_props",
      "levels/famine/FAMINE_PROPS.png" + v,
      "levels/famine/FAMINE_PROPS.json" + v,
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
      key: "hero_slash_arc",
      frames: [0, 1, 2].map((i) => ({ key: "famine_props", frame: "slash_arc_" + i })),
      frameRate: 24,
      repeat: 0,
    });

    const vp = scene.viewport;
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
    const stamp = scene.make.image({ key: "famine_props", frame: "bg_wall_q0", add: false });
    const rt = scene.add.renderTexture(offsetX, offsetY, roomW, roomH).setOrigin(0, 0).setDepth(-3);
    const drawFrame = (frameName, worldX, worldY, ox = 0, oy = 0, alpha = 1) => {
      stamp.setFrame(frameName);
      stamp.setOrigin(ox, oy);
      stamp.setAlpha(alpha);
      rt.draw(stamp, worldX - offsetX, worldY - offsetY);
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
      } else if (p.type === "mist_wisp") {
        const fy = offsetY + (padRows + p.floorRow) * 16;
        const m = scene.add
          .image(px, fy - 10, "famine_props", "mist_wisp")
          .setDepth(12)
          .setAlpha(0.24);
        scene.mistWisps.push({ sprite: m, baseX: px, phase: px * 0.02 });
      } else if (p.floorRow !== undefined) {
        const fy = offsetY + (padRows + p.floorRow) * 16 + yOff;
        drawFrame(p.type, px, fy, 0, 1, 1);
      } else if (p.topRow !== undefined) {
        const ty = offsetY + (padRows + p.topRow) * 16 + yOff;
        drawFrame(p.type, px, ty, 0, 0, 1);
      }
    }

    stamp.destroy();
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

  update(scene, time, delta) {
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
  },
};
