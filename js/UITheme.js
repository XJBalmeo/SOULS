const UI_GLYPHS = {
  A: "...#.../...#.../..#.#../..#.#../.#...#./.#####./.#...#./#.....#/##...##",
  B: "#####./.#...#/.#...#/.#..#./.####./.#...#/.#...#/.#...#/#####.",
  C: "..####./.#...##/#.....#/#....../#....../#....../#.....#/.#...#./..###..",
  D: "#####../.#...#./.#....#/.#....#/.#....#/.#....#/.#....#/.#...#./#####..",
  E: "######/.#...#/.#..../.#..#./.####./.#..#./.#..../.#...#/######",
  F: "######/.#...#/.#..../.#..#./.####./.#..#./.#..../.#..../###...",
  G: "..####./.#...##/#.....#/#....../#....../#...###/#.....#/.#....#/..####.",
  H: "###.###/.#...#./.#...#./.#...#./.#####./.#...#./.#...#./.#...#./###.###",
  I: "###/.#./.#./.#./.#./.#./.#./.#./###",
  J: "..###/...#./...#./...#./...#./...#./#..#./#..#./.##..",
  K: "###.###/.#...#./.#..#../.#.#.../.##..../.#.#.../.#..#../.#...#./###.###",
  L: "###.../.#..../.#..../.#..../.#..../.#..../.#..../.#...#/######",
  M: "##.....##/.#.....#./.##...##./.##...##./.#.#.#.#./.#.#.#.#./.#..#..#./.#..#..#./###...###",
  N: "##...###/.#....#./.##...#./.#.#..#./.#..#.#./.#...##./.#....#./.#....#./###...#.",
  O: "..###../.#...#./#.....#/#.....#/#.....#/#.....#/#.....#/.#...#./..###..",
  P: "#####./.#...#/.#...#/.#...#/.####./.#..../.#..../.#..../###...",
  Q: "..###.../.#...#../#.....#./#.....#./#.....#./#.....#./#.....#./.#...#../..###.../....##../.....###",
  R: "#####../.#...#./.#...#./.#...#./.####../.#.#.../.#..#../.#...#./###..##",
  S: ".####./#...##/#....#/#...../.###../....#./#....#/##...#/.####.",
  T: "#######/#..#..#/...#.../...#.../...#.../...#.../...#.../...#.../..###..",
  U: "###.###/.#...#./.#...#./.#...#./.#...#./.#...#./.#...#./.#...#./..###..",
  V: "##...##/#.....#/.#...#./.#...#./.#...#./..#.#../..#.#../...#.../...#...",
  W: "##...#...##/#....#....#/.#..#.#..#./.#..#.#..#./.#..#.#..#./..##...##../..##...##../..#.....#../..#.....#..",
  X: "###.###/.#...#./..#.#../..#.#../...#.../..#.#../..#.#../.#...#./###.###",
  Y: "###.###/.#...#./.#...#./..#.#../...#.../...#.../...#.../...#.../..###..",
  Z: "######/#...#./....#./...#../...#../..#.../.#..../.#...#/######",
  a: "3:.###./....#/.####/#...#/#...#/.####",
  b: "0:##.../.#.../.#.../.###./.#..#/.#..#/.#..#/.#..#/####.",
  c: "3:.###./#...#/#..../#..../#...#/.###.",
  d: "0:...##/....#/....#/.####/#...#/#...#/#...#/#...#/.####",
  e: "3:.###./#...#/#####/#..../#...#/.###.",
  f: "0:..##/.#../.#../###./.#../.#../.#../.#../###.",
  g: "3:.####/#..#./#..#./.##../#..../.###./#...#/.###.",
  h: "0:##.../.#.../.#.../.#.#./.##.#/.#..#/.#..#/.#..#/###.#",
  i: "1:.#./.../##./.#./.#./.#./.#./###",
  j: "1:..#/.../.##/..#/..#/..#/..#/..#/#.#/.#.",
  k: "0:##.../.#.../.#.../.#..#/.#.#./.##../.#.#./.#..#/##.##",
  l: "0:##./.#./.#./.#./.#./.#./.#./.#./###",
  m: "3:##.#.#./.##.#.#/.#..#.#/.#..#.#/.#..#.#/###.###",
  n: "3:##.#./.##.#/.#..#/.#..#/.#..#/###.#",
  ñ: "0:.##.#/#.##./...../##.#./.##.#/.#..#/.#..#/.#..#/###.#",
  o: "3:.###./#...#/#...#/#...#/#...#/.###.",
  p: "3:####./.#..#/.#..#/.#..#/.#..#/.###./.#.../###..",
  q: "3:.####/#..#./#..#./#..#./#..#./.###./...#./..###",
  r: "3:##.#/.##./.#../.#../.#../###.",
  s: "3:.####/#..../.##../...#./....#/####.",
  t: "1:.#../.#../####/.#../.#../.#../.#.#/..#.",
  u: "3:##.##/.#..#/.#..#/.#..#/.#..#/..###",
  v: "3:##.##/#...#/.#.#./.#.#./..#../..#..",
  w: "3:##.#.##/#..#..#/.#.#.#./.#.#.#./..#.#../..#.#..",
  x: "3:##.##/.#.#./..#../..#../.#.#./##.##",
  y: "3:##.##/.#..#/.#..#/..#.#/..##./...#./#..#./.##..",
  z: "3:#####/#..#./..#../.#.../#...#/#####",
  0: ".###./#...#/#...#/#...#/#...#/#...#/#...#/#...#/.###.",
  1: "..#../.##../..#../..#../..#../..#../..#../..#../.###.",
  2: ".###./#...#/....#/....#/...#./..#../.#.../#...#/#####",
  3: ".###./#...#/....#/....#/..##./....#/....#/#...#/.###.",
  4: "...#./..##./..##./.#.#./#..#./#..#./#####/...#./..###",
  5: "#####/#..../#..../####./....#/....#/....#/#...#/.###.",
  6: "..##./.#.../#..../#..../####./#...#/#...#/#...#/.###.",
  7: "#####/#...#/....#/...#./...#./..#../..#../..#../..#..",
  8: ".###./#...#/#...#/#...#/.###./#...#/#...#/#...#/.###.",
  9: ".###./#...#/#...#/#...#/.####/....#/....#/...#./.##..",
  " ": "0:...",
  ".": "7:##/##",
  ",": "7:##/##/.#/#.",
  ":": "3:##/##/../../##/##",
  ";": "3:##/##/../../##/##/.#/#.",
  "!": "0:#/#/#/#/#/#/./#/#",
  "?": ".###./#...#/....#/...#./..#../..#../...../..#../..#..",
  "'": "0:#/#/#",
  "’": "0:#/#/#",
  '"': "0:#.#/#.#/#.#",
  "-": "5:###",
  "—": "5:#########",
  "+": "3:..#../..#../#####/..#../..#..",
  "%": "0:##...#/##..#./....#./...#../...#../..#.../.#..../.#..##/#...##",
  "(": "0:..#/.#./#../#../#../#../#../.#./..#",
  ")": "0:#../.#./..#/..#/..#/..#/..#/.#./#..",
  "[": "0:###/#../#../#../#../#../#../#../###",
  "]": "0:###/..#/..#/..#/..#/..#/..#/..#/###",
  "/": "0:....#/....#/...#./...#./..#../.#.../.#.../#..../#....",
  "|": "0:#/#/#/#/#/#/#/#/#",
  "&": ".##.../#..#../#..#../.##.../.#..../#.#..#/#..##./#...#./.###.#",
  "=": "4:####/..../####",
  "_": "8:#####",
  "<": "2:...#/..#./.#../#.../.#../..#./...#",
  ">": "2:#.../.#../..#./...#/..#./.#../#...",
  "#": "1:.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.",
  "←": "3:..#..../.#...../#######/.#...../..#....",
  "→": "3:....#../.....#./#######/.....#./....#..",
  "◂": "2:...#/..##/.###/####/.###/..##/...#",
  "▸": "2:#.../##../###./####/###./##../#...",
};

const UITheme = {
  C: {
    void: "#0a100c",
    iron: "#1a1a14",
    bronzeDark: "#2c1c0d",
    bronze: "#4b3118",
    bronzeLight: "#7a5a2e",
    gilt: "#b18232",
    giltBright: "#e8c877",
    text: "#ffffff",
    textOff: "#6e6e6e",
    blood: "#a04445",
    bloodDark: "#581416",
    sage: "#87a08d",
    stone: "#2b342a",
    stoneLight: "#3d4a3a",
  },
  LINE: 13,
  missing: new Set(),

  glyph(ch) {
    let data = UI_GLYPHS[ch];
    if (data === undefined) {
      if (!this.missing.has(ch)) {
        this.missing.add(ch);
        console.warn("UI glyph missing (add it to js/UITheme.js):", JSON.stringify(ch));
      }
      data = UI_GLYPHS["?"];
    }
    this.parsed = this.parsed || new Map();
    let g = this.parsed.get(data);
    if (!g) {
      const m = /^(\d+):(.*)$/.exec(data);
      const rows = (m ? m[2] : data).split("/");
      g = { top: m ? Number(m[1]) : 0, rows, width: rows[0].length };
      this.parsed.set(data, g);
    }
    return g;
  },

  lineWidth(line, track = 1) {
    let w = 0;
    for (const ch of line) w += this.glyph(ch).width + (ch === " " ? 1 : track);
    return Math.max(0, w - track);
  },

  wrap(content, maxWidth = Infinity, track = 1) {
    const out = [];
    for (const paragraph of String(content).split("\n")) {
      let line = "";
      for (const word of paragraph.split(" ")) {
        const next = line ? line + " " + word : word;
        if (line && this.lineWidth(next, track) > maxWidth) {
          out.push(line);
          line = word;
        } else line = next;
      }
      out.push(line);
    }
    return out;
  },

  line(ctx, text, x, y, color = this.C.text, track = 1) {
    ctx.fillStyle = color;
    let gx = x;
    for (const ch of text) {
      const g = this.glyph(ch);
      g.rows.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
          if (row[c] === "#") ctx.fillRect(gx + c, y + g.top + r, 1, 1);
        }
      });
      gx += g.width + (ch === " " ? 1 : track);
    }
  },

  centred(ctx, text, cx, y, color, track = 1) {
    this.line(ctx, text, Math.round(cx - this.lineWidth(text, track) / 2), y, color, track);
  },

  texture(scene, key, w, h, draw) {
    if (!scene.textures.exists(key)) {
      const tex = scene.textures.createCanvas(key, Math.ceil(w), Math.ceil(h));
      draw(tex.getContext(), tex.width, tex.height);
      tex.refresh();
    }
    return key;
  },

  textKey(scene, content, color = this.C.text, { track = 1, maxWidth = Infinity } = {}) {
    const key = ["ui_t", color, track, maxWidth, content].join("|");
    if (scene.textures.exists(key)) return key;
    const lines = this.wrap(content, maxWidth, track);
    const w = Math.max(1, ...lines.map((l) => this.lineWidth(l, track)));
    return this.texture(scene, key, w + 3, lines.length * this.LINE + 1, (ctx) => {
      lines.forEach((l, i) => this.centred(ctx, l, (w + 2) / 2, 1 + i * this.LINE, color, track));
    });
  },

  divider(ctx, cx, y, w, color = this.C.gilt) {
    const half = Math.floor(w / 2);
    ctx.fillStyle = color;
    for (let i = 5; i < half; i++) {
      ctx.globalAlpha = i < half * 0.55 ? 1 : i < half * 0.8 ? 0.6 : 0.3;
      ctx.fillRect(cx + i, y, 1, 1);
      ctx.fillRect(cx - i, y, 1, 1);
    }
    ctx.globalAlpha = 1;
    this.diamond(ctx, cx, y, 3, color);
  },

  diamond(ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    for (let i = -r; i <= r; i++) {
      const s = r - Math.abs(i);
      ctx.fillRect(cx - s, cy + i, s * 2 + 1, 1);
    }
  },

  panel(ctx, x, y, w, h, { accent = this.C.bronzeLight, alpha = 0.95 } = {}) {
    const C = this.C;
    const cut = (inset, color) => {
      const i = inset;
      ctx.fillStyle = color;
      ctx.fillRect(x + i + 3, y + i, w - 2 * i - 6, h - 2 * i);
      ctx.fillRect(x + i + 1, y + i + 1, w - 2 * i - 2, h - 2 * i - 2);
      ctx.fillRect(x + i, y + i + 3, w - 2 * i, h - 2 * i - 6);
    };
    cut(0, C.void);
    cut(1, C.bronze);
    cut(2, C.bronzeDark);
    ctx.clearRect(x + 4, y + 4, w - 8, h - 8);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = C.iron;
    ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
    ctx.globalAlpha = 1;
    ctx.fillStyle = accent;
    for (const [ax, ay, dx, dy] of [[x + 3, y + 3, 1, 1], [x + w - 4, y + 3, -1, 1], [x + 3, y + h - 4, 1, -1], [x + w - 4, y + h - 4, -1, -1]]) {
      ctx.fillRect(Math.min(ax, ax + dx * 4), ay, 5, 1);
      ctx.fillRect(ax, Math.min(ay, ay + dy * 4), 1, 5);
    }
  },

  cardKey(scene, key, { title = "", lines = [], minWidth = 120, maxWidth = 380 } = {}) {
    if (scene.textures.exists(key)) return key;
    const body = lines.flatMap((l) => this.wrap(l, maxWidth));
    const w = Math.max(minWidth, this.lineWidth(title) + 36, ...body.map((l) => this.lineWidth(l) + 28));
    const titleH = title ? (body.length ? 20 : this.LINE) : 0;
    const h = 14 + titleH + body.length * this.LINE;
    return this.texture(scene, key, w, h, (ctx, tw, th) => {
      this.panel(ctx, 0, 0, tw, th);
      if (title) this.centred(ctx, title, tw / 2, 8, this.C.text);
      if (title && body.length) this.divider(ctx, Math.floor(tw / 2), 21, Math.floor(tw * 0.7), this.C.bronzeLight);
      body.forEach((l, i) => this.centred(ctx, l, tw / 2, 8 + titleH + i * this.LINE, this.C.text));
    });
  },

  KEY_MS: [600, 50, 220, 90],

  promptKey(scene, key, title) {
    if (TouchControls.active()) return this.cardKey(scene, key, { title, minWidth: 60, maxWidth: 420 });
    const input = Controls.get().interact.key;
    const cap = Controls.icon(scene, input, this.keyFrame(scene.time.now));
    return this.texture(scene, key + "|" + cap.frame, this.lineWidth(title) + cap.w + 26, 14 + this.LINE, (ctx, w, h) => {
      this.panel(ctx, 0, 0, w, h);
      ctx.drawImage(scene.textures.get(cap.key).getSourceImage(), cap.x, cap.y, cap.w, cap.h, 8, 4, cap.w, cap.h);
      this.line(ctx, title, cap.w + 14, 8);
    });
  },

  keyFrame(now) {
    let t = now % this.KEY_MS.reduce((a, b) => a + b);
    let frame = 0;
    while (t >= this.KEY_MS[frame]) t -= this.KEY_MS[frame++];
    return frame;
  },

  shadeKey(scene, w, h) {
    return this.texture(scene, "ui_shade_" + w + "x" + h, w, h, (ctx) => {
      ctx.fillStyle = this.C.void;
      ctx.globalAlpha = 0.13;
      for (let i = 0; i < 5; i++) ctx.fillRect(i * 9, i * 2, w - i * 18, h - i * 4);
    });
  },

  barKey(scene, barW, barH) {
    return this.texture(scene, "ui_bar_" + barW + "x" + barH, barW + 28, barH + 8, (ctx, w, h) => {
      const C = this.C;
      const mid = Math.floor(h / 2);
      for (const x of [5, w - 6]) {
        this.diamond(ctx, x, mid, 5, C.void);
        this.diamond(ctx, x, mid, 4, C.bronzeLight);
        this.diamond(ctx, x, mid, 2, C.bronzeDark);
      }
      ctx.fillStyle = C.void;
      ctx.fillRect(10, 0, w - 20, h);
      ctx.fillStyle = C.bronze;
      ctx.fillRect(11, 1, w - 22, h - 2);
      ctx.fillStyle = C.bronzeDark;
      ctx.fillRect(12, 2, w - 24, h - 4);
      ctx.fillStyle = C.iron;
      ctx.fillRect(14, 4, barW, barH);
    });
  },

  steadyUI(scene) {
    const cam = scene.cameras.main;
    const moved = [];
    const shift = () => {
      const fx = cam.shakeEffect;
      if (!fx.isRunning) return;
      for (const o of scene.children.list) {
        if (!o.steady || !o.visible) continue;
        moved.push([o, o.x, o.y]);
        o.x -= fx._offsetX;
        o.y -= fx._offsetY;
      }
    };
    const restore = () => {
      for (const [o, x, y] of moved) {
        o.x = x;
        o.y = y;
      }
      moved.length = 0;
    };
    scene.events.on("render", restore);
    scene.events.once("shutdown", () => {
      scene.events.off("prerender", shift);
      scene.events.off("render", restore);
      restore();
    });
    return () => scene.events.on("prerender", shift);
  },

  loadingScreen(scene) {
    if (!scene.load.list.size) return;
    const { width, height } = scene.scale;
    const C = this.C;
    const hex = (c) => Phaser.Display.Color.HexStringToColor(c).color;
    const back = scene.add.rectangle(0, 0, width, height, hex(C.void)).setOrigin(0).setScrollFactor(0).setDepth(5000);
    const label = scene.add.image(width / 2, height / 2 - 30, this.textKey(scene, "LOADING", C.text, { track: 3 }))
      .setScale(3).setScrollFactor(0).setDepth(5001);
    const rim = scene.add.rectangle(width / 2, height / 2 + 14, 366, 10, hex(C.bronzeDark)).setStrokeStyle(2, hex(C.bronze))
      .setScrollFactor(0).setDepth(5001);
    const fill = scene.add.rectangle(width / 2 - 180, height / 2 + 14, 360, 4, hex(C.gilt)).setOrigin(0, 0.5).setScrollFactor(0).setDepth(5002);
    fill.scaleX = 0;
    const progress = (v) => { fill.scaleX = v; };
    scene.load.on("progress", progress);
    scene.load.once("complete", () => {
      scene.load.off("progress", progress);
      [back, label, rim, fill].forEach((o) => o.destroy());
    });
  },
};
