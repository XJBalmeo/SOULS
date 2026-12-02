// Famine atmospheric layers: mid-ground ruined aqueduct parallax, brick interior
// walls with recessed Gothic windows, architectural props, flickering braziers
// & torches with additive light halos, ambient ash motes, and hit spark bursts.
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

  renderRoomDecor(scene, decor, offsetX, offsetY) {
    if (!decor) return;
    const padRows = decor.padRows || 0;
    const windows = decor.windows || [];

    const inWindow = (col, row) =>
      windows.some(
        (w) => col >= w.col && col < w.col + w.wCols && row >= w.row && row < w.row + w.hRows,
      );

    // 1. Interior brick wall panels (16x16 sub-tiles), leaving Gothic window footprints clear
    for (const [c0, r0, c1, r1] of decor.bgRects || []) {
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          if (inWindow(c, r)) continue;
          const q = "bg_wall_q" + ((r & 1) * 2 + (c & 1));
          scene.add
            .image(offsetX + c * 16, offsetY + (padRows + r) * 16, "famine_props", q)
            .setOrigin(0, 0)
            .setDepth(-3)
            .setAlpha(0.82);
        }
      }
    }

    // 2. Gothic window frames + cool ruined-city moonlight wash
    for (const w of windows) {
      const wx = offsetX + w.col * 16;
      const wy = offsetY + (padRows + w.row) * 16;
      scene.add
        .image(wx, wy, "famine_props", "bg_window_gothic")
        .setOrigin(0, 0)
        .setDepth(-2);
      const halo = scene.add
        .image(wx + 24, wy + 34, "famine_props", "glow_teal")
        .setDepth(-1)
        .setScale(1.15)
        .setAlpha(0.18)
        .setBlendMode(Phaser.BlendModes.ADD);
      scene.lightHalos.push({ sprite: halo, baseAlpha: 0.18, amp: 0.04, baseScale: 1.15, phase: wx * 0.01 });
    }

    // 3. Architectural props & animated light sources
    for (const p of decor.props || []) {
      const px = offsetX + p.col * 16;
      if (p.type === "brazier") {
        const fy = offsetY + (padRows + p.floorRow) * 16;
        const spr = scene.add.sprite(px + 12, fy, "famine_props", "brazier_0").setOrigin(0.5, 1).setDepth(4);
        spr.play("brazier_burn");
        const halo = scene.add
          .image(px + 12, fy - 20, "famine_props", "glow_warm")
          .setDepth(14)
          .setScale(1.25)
          .setAlpha(0.36)
          .setBlendMode(Phaser.BlendModes.ADD);
        scene.lightHalos.push({ sprite: halo, baseAlpha: 0.36, amp: 0.09, baseScale: 1.25, phase: px * 0.03 });
        scene.emberSources.push({ x: px + 12, y: fy - 22 });
      } else if (p.type === "torch") {
        const ty = offsetY + (padRows + p.topRow) * 16;
        const spr = scene.add.sprite(px + 8, ty, "famine_props", "torch_0").setOrigin(0.5, 0).setDepth(4);
        spr.play("torch_burn");
        const halo = scene.add
          .image(px + 8, ty + 8, "famine_props", "glow_warm")
          .setDepth(14)
          .setScale(0.95)
          .setAlpha(0.30)
          .setBlendMode(Phaser.BlendModes.ADD);
        scene.lightHalos.push({ sprite: halo, baseAlpha: 0.30, amp: 0.08, baseScale: 0.95, phase: px * 0.05 });
        scene.emberSources.push({ x: px + 8, y: ty + 6 });
      } else if (p.floorRow !== undefined) {
        const fy = offsetY + (padRows + p.floorRow) * 16;
        const depth = p.type === "grate_sewer" ? -1 : 3;
        scene.add.image(px, fy, "famine_props", p.type).setOrigin(0, 1).setDepth(depth);
      } else if (p.topRow !== undefined) {
        const ty = offsetY + (padRows + p.topRow) * 16;
        const depth = p.type === "bg_arch_wide" ? -2 : 3;
        scene.add.image(px, ty, "famine_props", p.type).setOrigin(0, 0).setDepth(depth);
      }
    }
  },

  burstSparks(scene, x, y, tint = 0xffe4a0) {
    if (!scene.textures.exists("famine_props")) return;
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.6;
      const dist = 14 + Math.random() * 18;
      const dot = scene.add
        .image(x, y, "famine_props", "particle_dot")
        .setDepth(16)
        .setTint(tint)
        .setScale(0.9);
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
