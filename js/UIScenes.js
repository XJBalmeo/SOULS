const TITLE_CONFIG = {
  idleFrameMs: 200,
  startFrameMs: 80,
  beamDelayMs: 300,
  lastFrameHoldMs: 300,
  scale: 4,
};

const HURT_CONFIG = {
  knockbackX: 90,
  knockbackUp: 90,
  hurtFrameMs: 23.81,
  downFrameRate: 5,
  downFrameMs: [80, 60, 50, 40, 35, 35, 100],
};

const DEATH_CONFIG = {
  dimAlpha: 0.8,
  dimMs: 800,
  dimDepth: 30,
  toBlackMs: 1000,
  firstFramesMs: 150,
  firstFramesCount: 6,
  otherFramesMs: 80,
  holdMs: 1000,
  backgroundColor: 0x000000,
};

class TextImage extends Phaser.GameObjects.Image {
  constructor(scene, x, y, content, size, color) {
    super(scene, x, y, "__DEFAULT");
    this.color = color;
    this.text = null;
    this.track = size >= 56 ? 3 : 1;
    this.setScale(size >= 56 ? 5 : size >= 28 ? 3 : 2);
    this.set(content, color);
  }
  set(content, color = this.color) {
    if (content === this.text && color === this.color) return this;
    this.text = content;
    this.color = color;
    if (content === "") return this.setVisible(false);
    const maxWidth = Math.floor((this.scene.scale.width - 120) / this.scaleX);
    return this.setTexture(UITheme.textKey(this.scene, content, color, { track: this.track, maxWidth })).setVisible(true);
  }
  setText(content) {
    return this.set(content);
  }
}

const SoulsSettings = {
  KEY: "souls.settings.v1",
  DEFAULTS: {
    masterVolume: 0.8,
    musicVolume: 0.8,
    sfxVolume: 0.8,
  },
  load() {
    const settings = { ...this.DEFAULTS };
    let stored = null;
    try {
      stored = JSON.parse(localStorage.getItem(this.KEY));
    } catch (e) {
      console.warn("Settings unreadable, using defaults:", e);
    }
    if (stored && typeof stored === "object") {
      for (const key of Object.keys(this.DEFAULTS)) {
        if (typeof stored[key] === typeof this.DEFAULTS[key]) settings[key] = stored[key];
      }
    }
    for (const key of ["masterVolume", "musicVolume", "sfxVolume"]) {
      settings[key] = Phaser.Math.Clamp(Math.round(settings[key] * 10) / 10, 0, 1);
    }
    return settings;
  },
  save(settings) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(settings));
    } catch (e) {
      console.warn("Settings could not be saved:", e);
    }
  },
};

const UI = {
  COLORS: {
    bone: UITheme.C.text,
    accent: UITheme.C.text,
    dim: UITheme.C.text,
    disabled: UITheme.C.textOff,
  },

  overlayVisible() {
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled()) return false;
    if (TouchControls.active()) return TouchControls.blocked();
    const overlay = document.getElementById("fullscreen-overlay");
    return !document.fullscreenElement || (!!overlay && overlay.style.display === "flex");
  },

  enterFullscreen() {
    if (document.fullscreenElement) return Promise.resolve(true);
    if (!document.documentElement.requestFullscreen) return Promise.resolve(true);
    return document.documentElement.requestFullscreen().then(
      () => true,
      (e) => {
        console.warn("Could not enter fullscreen:", e);
        return false;
      },
    );
  },

  showFullscreenOverlay() {
    const overlay = document.getElementById("fullscreen-overlay");
    if (overlay) overlay.style.display = "flex";
  },

  text(scene, x, y, content, size, color = UI.COLORS.bone) {
    return scene.add.existing(new TextImage(scene, x, y, content, size, color));
  },

  panel(scene, x, y, w, h) {
    const lw = Math.round(w / 3);
    const lh = Math.round(h / 3);
    const key = UITheme.texture(scene, "ui_panel_" + lw + "x" + lh, lw, lh, (ctx) => UITheme.panel(ctx, 0, 0, lw, lh, { alpha: 0.92 }));
    return scene.add.image(x, y, key).setScale(3);
  },

  divider(scene, x, y, w) {
    const lw = Math.round(w / 3) | 1;
    const key = UITheme.texture(scene, "ui_divider_" + lw, lw, 7, (ctx) => UITheme.divider(ctx, (lw - 1) / 2, 3, lw - 1));
    return scene.add.image(x, y, key).setScale(3);
  },

  heading(scene, x, y, content, width = 420) {
    this.text(scene, x, y, content, 56);
    this.divider(scene, x, y + 46, width);
  },

  embers(scene, count = 26) {
    const { width, height } = scene.scale;
    const colour = Phaser.Display.Color.HexStringToColor(UITheme.C.gilt).color;
    for (let i = 0; i < count; i++) {
      const size = i % 3 === 0 ? 4 : 2;
      const x = Phaser.Math.Between(0, width);
      const ember = scene.add.rectangle(x, height + 10, size, size, colour).setAlpha(0);
      scene.tweens.add({
        targets: ember,
        y: Phaser.Math.Between(160, 460),
        x: x + Phaser.Math.Between(-70, 70),
        alpha: { from: 0.75, to: 0 },
        duration: Phaser.Math.Between(4000, 9000),
        delay: Phaser.Math.Between(0, 6000),
        repeat: -1,
      });
    }
  },

  selectBand(scene, width, h = 17, ornaments = true) {
    const w = width | 1;
    const key = "ui_select_" + w + (h === 17 && ornaments ? "" : "_" + h + (ornaments ? "" : "_plain"));
    return UITheme.texture(scene, key, w, h, (ctx) => {
      const C = UITheme.C;
      const mid = (w - 1) / 2;
      for (let x = 0; x < w; x++) {
        const k = 1 - Math.abs(x - mid) / mid;
        ctx.globalAlpha = k > 0.6 ? 0.55 : k > 0.3 ? 0.4 : 0.22;
        ctx.fillStyle = C.bronze;
        ctx.fillRect(x, 1, 1, h - 2);
        ctx.globalAlpha = k > 0.3 ? 1 : 0.5;
        ctx.fillStyle = C.gilt;
        ctx.fillRect(x, 0, 1, 1);
        ctx.fillRect(x, h - 1, 1, 1);
      }
      ctx.globalAlpha = 1;
      if (!ornaments) return;
      UITheme.diamond(ctx, 4, h >> 1, 3, C.giltBright);
      UITheme.diamond(ctx, w - 5, h >> 1, 3, C.giltBright);
    });
  },

  menu(scene, x, y, items, { spacing = 52, size = 32, onBack = null } = {}) {
    let index = Math.max(0, items.findIndex((item) => !item.disabled));
    let pointerMoved = true;
    const onMove = () => { pointerMoved = true; };
    const onWake = () => { pointerMoved = false; };
    scene.input.on("pointermove", onMove);
    scene.events.on("wake", onWake);
    scene.events.once("shutdown", () => {
      scene.input.off("pointermove", onMove);
      scene.events.off("wake", onWake);
    });
    const labelOf = (item) => (typeof item.label === "function" ? item.label() : item.label);
    const band = scene.add.image(x, y, "__DEFAULT");
    const texts = items.map((item, i) => {
      const t = UI.text(scene, x, y + i * spacing, "", size).setInteractive({ useHandCursor: true });
      t.on("pointerover", () => {
        if (!pointerMoved || i === index) return;
        index = i;
        Sfx.play(scene, "ui_move", 0.45, { cooldownMs: 50 });
        render();
      });
      t.on("pointerdown", (pointer) => (items[i].onLeft ? arrow(i, pointer.x) : activate(i)));
      return t;
    });
    const hint = UI.text(scene, x, y + items.length * spacing + 8, "", 18, UI.COLORS.dim);

    function render() {
      texts.forEach((t, i) => {
        const item = items[i];
        const selected = i === index;
        t.set(labelOf(item), item.disabled ? UI.COLORS.disabled : selected ? UI.COLORS.accent : UI.COLORS.bone);
      });
      const t = texts[index];
      band.setTexture(UI.selectBand(scene, t.width + 44)).setScale(t.scaleX).setPosition(x, t.y);
      hint.setText(items[index].hint || "");
    }
    function activate(i) {
      if (UI.overlayVisible()) return;
      index = i;
      const item = items[i];
      if (item.disabled) {
        Sfx.play(scene, "parry_fail", 0.35, { cooldownMs: 120 });
        const t = texts[i];
        scene.tweens.killTweensOf(t);
        t.x = x;
        scene.tweens.add({ targets: t, x: x + 6, duration: 40, yoyo: true, repeat: 2 });
      } else if (item.onSelect) {
        const sfxKey = item.sfx !== undefined ? item.sfx : "ui_confirm";
        if (sfxKey) Sfx.play(scene, sfxKey, 0.58, { cooldownMs: 80 });
        item.onSelect();
      }
      if (scene.sys.isActive()) render();
    }
    function arrow(i, px) {
      if (UI.overlayVisible()) return;
      index = i;
      const t = texts[i], label = labelOf(items[i]);
      const at = (upTo) => t.x - t.displayWidth / 2 + t.displayWidth * UITheme.lineWidth(label.slice(0, upTo)) / UITheme.lineWidth(label);
      const left = label.indexOf("\u25c2"), right = label.indexOf("\u25b8");
      if (px >= at(left) - 16) adjust(px < (at(left + 1) + at(right)) / 2 ? items[i].onLeft : items[i].onRight);
      render();
    }
    function adjust(fn) {
      if (fn && !items[index].disabled) {
        Sfx.play(scene, "ui_move", 0.45, { cooldownMs: 50 });
        fn();
        render();
      }
    }

    scene.input.keyboard.on("keydown", (event) => {
      if (UI.overlayVisible()) return;
      switch (event.code) {
        case "ArrowUp":
        case "KeyW":
          index = (index - 1 + items.length) % items.length;
          Sfx.play(scene, "ui_move", 0.45, { cooldownMs: 50 });
          render();
          break;
        case "ArrowDown":
        case "KeyS":
          index = (index + 1) % items.length;
          Sfx.play(scene, "ui_move", 0.45, { cooldownMs: 50 });
          render();
          break;
        case "ArrowLeft":
        case "KeyA":
          adjust(items[index].onLeft);
          break;
        case "ArrowRight":
        case "KeyD":
          adjust(items[index].onRight);
          break;
        case "Enter":
        case "Space":
        case "KeyZ":
          if (!event.repeat) activate(index);
          break;
        case "Escape":
        case "Backspace":
        case "KeyP":
          if (!event.repeat && onBack) {
            Sfx.play(scene, "ui_back", 0.55, { cooldownMs: 80 });
            onBack();
          }
          break;
      }
    });
    render();
    return { render, get index() { return index; } };
  },

  openSettings(scene) {
    scene.scene.launch("SettingsScene", { from: scene.scene.key });
    scene.scene.sleep();
  },
};

class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }
  preload() {
    if (typeof Sfx !== "undefined") Sfx.preload(this);
    Controls.preload(this);
    if (!this.cache.audio.exists("music_menu")) this.load.audio("music_menu", "SPRITES/AUDIO/MENU_THEME.ogg");
  }
  create() {
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled()) {
      EnvReviewMode.bootReviewSession();
      this.scene.start("GameScene");
      return;
    }
    if (HollowKingBoss.testMode()) {
      HollowKingBoss.bootTestSession();
      this.scene.start("GameScene");
      return;
    }
    if (new URLSearchParams(window.location.search).get("knight") === "1") {
      SaveManager.write = () => true;
      SaveManager.inspect = () => ({ status: "none" });
      SaveManager.startNewCampaign();
      SaveManager.inspect = () => ({ status: "ok", data: SaveManager.campaign });
      this.scene.start("GameScene");
      const goto = () => {
        const gs = typeof game !== "undefined" ? game.scene.getScene("GameScene") : null;
        const mb = gs && gs.minibosses && gs.minibosses[0];
        if (mb && gs.player && gs.player.body && !gs.isSpawning) { gs.player.body.reset(mb.homeX - 330, mb.floorY - 50); }
        else window.setTimeout(goto, 400);
      };
      window.setTimeout(goto, 1200);
      return;
    }
    this.scene.start("MenuScene");
  }
}

class MenuScene extends Phaser.Scene {
  constructor() {
    super("MenuScene");
  }
  preload() {
    this.load.image("menu_bg", "SPRITES/UI/MENU_BG.png?v=" + Date.now());
    this.load.spritesheet("title", "SPRITES/TITLE.png", { frameWidth: 177, frameHeight: 39 });
    this.load.spritesheet("menu_beam", "SPRITES/MENU_BEAM.png?v=" + Date.now(), { frameWidth: 512, frameHeight: 288 });
    UITheme.loadingScreen(this);
  }
  create() {
    const { width, height } = this.scale;
    this.input.enabled = true;
    this.input.keyboard.enabled = true;
    this.sound.volume = SoulsSettings.load().masterVolume;
    if (typeof AudioDirector !== "undefined") AudioDirector.playMenu(this);

    this.add.image(0, 0, "menu_bg").setOrigin(0).setScale(2);
    UI.embers(this);
    this.add.image(width / 2, 400, UITheme.shadeKey(this, 170, 100)).setScale(3);

    if (!this.anims.exists("title_idle")) {
      this.anims.create({
        key: "title_idle",
        frames: [0, 1, 2].map((frame) => ({ key: "title", frame, duration: TITLE_CONFIG.idleFrameMs })),
        repeat: -1,
      });
      this.anims.create({
        key: "title_start",
        frames: [3, 4].map((frame) => ({ key: "title", frame, duration: TITLE_CONFIG.startFrameMs })),
        repeat: 0,
      });
    }
    if (!this.anims.exists("menu_beam")) {
      this.anims.create({
        key: "menu_beam",
        frames: this.anims.generateFrameNumbers("menu_beam"),
        frameRate: 1000 / SPAWN_CONFIG.beamFrameMs,
        repeat: 0,
      });
    }
    this.title = this.add.sprite(width / 2, 170, "title").setScale(TITLE_CONFIG.scale).play("title_idle");
    UI.text(this, width / 2, 272, "CHAPTER I  —  FAMINE", 24, UI.COLORS.accent);
    UI.divider(this, width / 2, 298, 480);

    const save = SaveManager.inspect();
    const continueHint = {
      none: "No saved journey yet.",
      corrupt: "Your saved journey could not be read. It is kept, not deleted.",
      unavailable: "Saving is unavailable in this browser.",
    }[save.status];
    this.menu = UI.menu(this, width / 2, 360, [
      { label: "New Game", sfx: save.status === "ok" || save.status === "corrupt" ? "ui_confirm" : null, onSelect: () => this.newGame(save.status) },
      { label: "Continue", disabled: save.status !== "ok", sfx: null, hint: continueHint, onSelect: () => this.enterGame("continue") },
      { label: "Settings", onSelect: () => UI.openSettings(this) },
      { label: "Credits", onSelect: () => this.scene.start("CreditsScene") },
    ]);

    const explore = () => {
      if (!UI.overlayVisible()) location.assign("?review=1");
    };
    this.input.keyboard.on("keydown-F2", explore);
    this.cameras.main.fadeIn(250, 0, 0, 0);
  }
  newGame(saveStatus) {
    if (saveStatus !== "ok" && saveStatus !== "corrupt") {
      this.enterGame("new");
      return;
    }
    const message =
      saveStatus === "ok"
        ? "Begin a new journey?\nYour saved progress will be lost."
        : "Begin a new journey?\nThe unreadable save will be set aside as a backup.";
    this.scene.launch("ConfirmScene", {
      from: this.scene.key,
      message,
      confirmLabel: "Begin Anew",
      onConfirm: () => this.enterGame("new"),
    });
    this.scene.sleep();
  }
  enterGame(mode) {
    if (mode === "continue" && !SaveManager.continueCampaign()) {
      this.scene.restart();
      return;
    }
    if (mode === "new") SaveManager.startNewCampaign();
    this.input.enabled = false;
    this.input.keyboard.enabled = false;
    Sfx.play(this, "ui_start", 0.85);
    if (typeof AudioDirector !== "undefined") AudioDirector.fadeOutMenu(this, 1600);
    UI.enterFullscreen();
    const { width, height } = this.scale;
    this.time.delayedCall(TITLE_CONFIG.beamDelayMs, () => {
      this.menuBeam = this.add.sprite(width / 2, height / 2, "menu_beam", 0)
        .setScale(width / 512, height / 288).setDepth(100).play("menu_beam");
      this.menuBeam.once("animationcomplete", () => {
        this.menuBeam.setVisible(false);
        Sfx.play(this, "ui_title_slice", 0.9);
        this.title.play("title_start");
        this.title.once("animationcomplete", () => {
          this.time.delayedCall(TITLE_CONFIG.lastFrameHoldMs, () => this.scene.start("GameScene"));
        });
      });
    });
  }
}

class ConfirmScene extends Phaser.Scene {
  constructor() {
    super("ConfirmScene");
  }
  init(data) {
    this.request = data;
  }
  create() {
    const { width, height } = this.scale;
    const { from, message, confirmLabel, onConfirm } = this.request;
    const close = () => {
      this.scene.stop();
      this.scene.wake(from);
    };
    this.add.rectangle(0, 0, width, height, 0x000000, 0.86).setOrigin(0);
    UI.panel(this, width / 2, 345, 1140, 300);
    UI.text(this, width / 2, 260, message, 32);
    UI.divider(this, width / 2, 320, 600);
    UI.menu(
      this,
      width / 2,
      380,
      [
        { label: "Cancel", sfx: "ui_back", onSelect: close },
        {
          label: confirmLabel,
          sfx: null,
          onSelect: () => {
            close();
            onConfirm();
          },
        },
      ],
      { onBack: close },
    );
  }
}

class DeathScene extends Phaser.Scene {
  constructor() {
    super("DeathScene");
  }
  create(data = {}) {
    const { width, height } = this.scale;
    const key = data.facingLeft ? "you_died_mirror" : "you_died";
    this.add.rectangle(0, 0, width, height, DEATH_CONFIG.backgroundColor, 1).setOrigin(0);
    const anim = this.add.sprite(width / 2, height / 2, key, 0);
    anim.setScale(width / 512, height / 288);
    anim.play(key);
    anim.once("animationcomplete", () => {
      this.time.delayedCall(DEATH_CONFIG.holdMs, () => this.scene.get("GameScene").restartFromCheckpoint({ afterDeath: true }));
    });
  }
}

class PauseScene extends Phaser.Scene {
  constructor() {
    super("PauseScene");
  }
  create() {
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x050805, 0.66).setOrigin(0);
    UI.panel(this, width / 2, 385, 600, 510);
    UI.heading(this, width / 2, 190, "PAUSED", 450);
    this.menu = UI.menu(
      this,
      width / 2,
      320,
      [
        { label: "Resume", onSelect: () => this.resumeGame() },
        { label: "Settings", onSelect: () => UI.openSettings(this) },
        {
          label: "Retry from Checkpoint",
          onSelect: () => {
            UI.enterFullscreen();
            this.scene.get("GameScene").restartFromCheckpoint();
          },
        },
        { label: "Quit to Main Menu", onSelect: () => this.quitToMenu() },
      ],
      { onBack: () => this.resumeGame() },
    );
  }
  resumeGame() {
    this.scene.stop();
    UI.enterFullscreen().then((ok) => {
      if (!game.scene.isPaused("GameScene")) return;
      if (ok) game.scene.resume("GameScene");
      else UI.showFullscreenOverlay();
    });
  }
  quitToMenu() {
    if (typeof AudioDirector !== "undefined") AudioDirector.stopMusic();
    this.scene.stop("GameScene");
    this.scene.start("MenuScene");
  }
}

class SettingsScene extends Phaser.Scene {
  constructor() {
    super("SettingsScene");
  }
  init(data) {
    this.from = (data && data.from) || "MenuScene";
  }
  create() {
    const { width, height } = this.scale;
    this.settings = SoulsSettings.load();
    this.add.rectangle(0, 0, width, height, 0x070b07, this.from === "MenuScene" ? 0.9 : 0.82).setOrigin(0);
    const touch = TouchControls.active();
    UI.panel(this, width / 2, touch ? 306 : 331, 780, touch ? 381 : 432);
    UI.heading(this, width / 2, 170, "SETTINGS");

    const percent = (key) => `${Math.round(this.settings[key] * 100)}%`;
    const volume = (key, name) => ({
      label: () => `${name}   ◂ ${percent(key)} ▸`,
      onLeft: () => this.change(key, Math.max(0, this.settings[key] - 0.1)),
      onRight: () => this.change(key, Math.min(1, this.settings[key] + 0.1)),
      onSelect: () => this.change(key, this.settings[key] >= 1 ? 0 : Math.min(1, this.settings[key] + 0.1)),
    });
    this.menu = UI.menu(
      this,
      width / 2,
      300,
      [
        volume("masterVolume", "Master Volume"),
        volume("musicVolume", "Music Volume"),
        volume("sfxVolume", "Effects Volume"),
        ...(touch ? [] : [{ label: "Controls", onSelect: () => this.openControls() }]),
        { label: "Back", sfx: "ui_back", onSelect: () => this.back() },
      ],
      { spacing: 50, size: 28, onBack: () => this.back() },
    );
  }
  change(key, value) {
    this.settings[key] = typeof value === "number" ? Math.round(value * 10) / 10 : value;
    SoulsSettings.save(this.settings);
    if (key === "masterVolume") this.sound.volume = this.settings.masterVolume;
    if ((key === "masterVolume" || key === "musicVolume") && typeof AudioDirector !== "undefined") {
      AudioDirector.syncVolume(this);
    }
  }
  openControls() {
    this.scene.launch("ControlsScene");
    this.scene.sleep();
  }
  back() {
    this.scene.stop();
    this.scene.wake(this.from);
  }
}

const CONTROLS_LAYOUT = {
  nameX: 320,
  columns: [744, 936],
  headTop: 130,
  firstTop: 200,
  pitch: 50,
  viewTop: 194,
  visible: 9,
  dragStart: 8,
  footer: [125, 1155],
  footerY: 654,
};

class ControlsScene extends Phaser.Scene {
  constructor() {
    super("ControlsScene");
  }
  preload() {
    Controls.preload(this);
  }
  create() {
    const { width, height } = this.scale;
    const L = CONTROLS_LAYOUT;
    const C = UITheme.C;
    Controls.reload();
    this.row = 0;
    this.col = 0;
    this.armed = null;
    this.waiting = null;
    this.scroll = 0;
    this.drag = null;
    this.input.mouse.disableContextMenu();
    this.input.setDefaultCursor("default");

    this.add.image(0, 0, "menu_bg").setOrigin(0).setScale(2);
    this.add.rectangle(0, 0, width, height, 0x070b07, 0.9).setOrigin(0);
    UI.panel(this, width / 2, 394, 780, 564);
    const title = UITheme.textKey(this, "CONTROLS", C.text, { track: 3 });
    this.add.image(width / 2 + 2, 28, title).setOrigin(0.5, 0).setScale(4);
    const underline = UITheme.texture(this, "ui_divider_139", 139, 7, (ctx) => UITheme.divider(ctx, 69, 3, 139));
    this.add.image(width / 2, 76, underline).setOrigin(0.5, 0).setScale(2);
    this.label(L.nameX, L.headTop + 8, "Action", C.giltBright);
    this.add.image(L.columns[0], L.headTop, "ctl_header_keyboard").setOrigin(0.5, 0).setScale(2);
    this.add.image(L.columns[1], L.headTop, "ctl_header_mouse").setOrigin(0.5, 0).setScale(2);
    const rule = UITheme.texture(this, "ui_rule_233", 233, 1, (ctx) => {
      ctx.fillStyle = C.bronzeLight;
      for (let i = 0; i <= 116; i++) {
        ctx.globalAlpha = i < 64 ? 1 : i < 93 ? 0.6 : 0.3;
        ctx.fillRect(116 + i, 0, 1, 1);
        if (i) ctx.fillRect(116 - i, 0, 1, 1);
      }
      ctx.globalAlpha = 1;
    });
    this.add.image(width / 2, L.headTop + 48, rule).setScale(3);

    this.band = this.add.image(0, 0, "__DEFAULT");
    const gilt = Phaser.Display.Color.HexStringToColor(C.gilt).color;
    this.cellGlow = this.add.rectangle(0, 0, 10, 46, gilt, 0.3);
    this.footBand = this.add.image(0, 0, "__DEFAULT").setVisible(false);
    this.list = this.add.container(0, 0, [this.band, this.cellGlow]);
    const viewHeight = L.visible * L.pitch;
    const clip = this.make.graphics({ add: false }).fillRect(0, L.viewTop, width, viewHeight);
    this.list.setMask(clip.createGeometryMask());

    this.cells = Controls.ACTIONS.map(([id, name], row) => {
      const top = L.firstTop + row * L.pitch;
      this.list.add(this.label(L.nameX, top + 8, name));
      this.list.add(this.zone(L.nameX - 30, top - 6, 360, L.pitch, row, 0));
      return L.columns.map((x, col) => {
        const hit = this.zone(x - 90, top - 6, 180, L.pitch, row, col);
        const icon = this.add.image(x, top, "__DEFAULT").setOrigin(0.5, 0).setScale(2);
        const none = this.label(x, top + 6, "-", C.textOff).setOrigin(0.5, 0).setX(x + 1);
        this.list.add([hit, icon, none]);
        return { id, icon, none };
      });
    });

    this.footer = ["Restore Defaults", "Back"].map((text, col) => {
      const t = UI.text(this, L.footer[col], L.footerY, text, 22);
      this.zone(t.x - 122, t.y - 24, 244, 48, Controls.ACTIONS.length, col);
      return t;
    });

    const chevron = (y, flip) => {
      const key = UITheme.texture(this, "ui_chevron", 11, 6, (ctx) => {
        ctx.fillStyle = C.giltBright;
        for (let i = 0; i < 6; i++) {
          ctx.fillRect(i, i, 1, 1);
          ctx.fillRect(10 - i, i, 1, 1);
          if (i) {
            ctx.fillRect(i, i - 1, 1, 1);
            ctx.fillRect(10 - i, i - 1, 1, 1);
          }
        }
      });
      return this.add.image(width / 2, y, key).setScale(2).setFlipY(flip);
    };
    this.more = [chevron(L.viewTop - 7, true), chevron(L.viewTop + viewHeight + 11, false)];
    const track = this.add.rectangle(1012, L.viewTop, 4, viewHeight, Phaser.Display.Color.HexStringToColor(C.bronzeDark).color).setOrigin(0.5, 0);
    const rows = Controls.ACTIONS.length;
    this.thumb = this.add.rectangle(track.x, L.viewTop, 4, viewHeight * L.visible / rows, gilt).setOrigin(0.5, 0);
    this.maxScroll = (rows - L.visible) * L.pitch;
    this.input.on("pointermove", (pointer) => this.onDrag(pointer));
    this.input.on("pointerup", () => { this.drag = null; });
    this.input.on("pointerupoutside", () => { this.drag = null; });
    this.input.keyboard.on("keydown", (event) => this.onKey(event));
    this.input.on("pointerdown", (pointer) => this.onPointer(pointer));
    this.input.on("pointerdownoutside", (pointer) => this.onPointer(pointer));
    this.input.on("wheel", (pointer, over, dx, dy) => {
      if (!dy) return;
      if (!this.waiting) this.scrollTo(this.scroll + dy * 0.5);
      else if (this.col === 1) this.take("mouse", dy < 0 ? "WHEEL_UP" : "WHEEL_DOWN");
    });
    this.refresh();
    this.select(0, 0);
    this.scrollTo(0);
  }
  scrollTo(value) {
    const L = CONTROLS_LAYOUT;
    this.scroll = Phaser.Math.Clamp(Math.round(value), 0, this.maxScroll);
    this.list.y = -this.scroll;
    this.thumb.y = L.viewTop + this.scroll * L.visible / Controls.ACTIONS.length;
    this.more[0].setVisible(this.scroll > 0);
    this.more[1].setVisible(this.scroll < this.maxScroll);
  }
  reveal(row) {
    const L = CONTROLS_LAYOUT;
    if (row >= Controls.ACTIONS.length) return;
    this.scrollTo(Phaser.Math.Clamp(this.scroll, (row + 1 - L.visible) * L.pitch, row * L.pitch));
  }
  inView(y) {
    const L = CONTROLS_LAYOUT;
    return y >= L.viewTop && y < L.viewTop + L.visible * L.pitch;
  }
  onDrag(pointer) {
    if (!this.drag || this.waiting || !pointer.isDown) return;
    const moved = this.drag.y - pointer.y;
    if (!this.drag.active && Math.abs(moved) < CONTROLS_LAYOUT.dragStart) return;
    this.drag.active = true;
    this.armed = null;
    this.scrollTo(this.drag.scroll + moved);
  }
  label(x, y, content, color = UITheme.C.text) {
    return this.add.image(x - 2, y - 2, UITheme.textKey(this, content, color)).setOrigin(0).setScale(2);
  }
  zone(x, y, w, h, row, col) {
    const zone = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    const id = row + ":" + col;
    const listed = row < Controls.ACTIONS.length;
    const hover = (pointer) => {
      if (this.waiting || this.drag?.active || (listed && !this.inView(pointer.y))) return;
      if (this.row === row && this.col === col) return;
      Sfx.play(this, "ui_move", 0.45, { cooldownMs: 50 });
      this.select(row, col);
    };
    zone.on("pointerover", hover);
    zone.on("pointermove", hover);
    zone.on("pointerdown", (pointer) => {
      this.armed = !this.waiting && pointer.button === 0 && (!listed || this.inView(pointer.y)) ? id : null;
    });
    zone.on("pointerup", (pointer) => {
      if (this.waiting || pointer.button !== 0 || this.armed !== id || UI.overlayVisible()) return;
      if (listed && !this.inView(pointer.y)) return;
      this.armed = null;
      this.select(row, col);
      this.activate();
    });
    return zone;
  }
  refresh() {
    const bindings = Controls.get();
    this.cells.forEach((row) => row.forEach((cell, col) => {
      const name = bindings[cell.id][col ? "mouse" : "key"];
      cell.icon.setVisible(!!name);
      cell.none.setVisible(!name);
      if (!name) return;
      const art = Controls.icon(this, name);
      cell.icon.setTexture(art.key, art.frame);
    }));
  }
  select(row, col) {
    const L = CONTROLS_LAYOUT;
    this.row = row;
    this.col = col;
    const onFooter = row === Controls.ACTIONS.length;
    this.cellGlow.setVisible(!onFooter);
    this.band.setVisible(!onFooter);
    this.footBand.setVisible(onFooter);
    if (onFooter) {
      const t = this.footer[col];
      this.footBand.setTexture(UI.selectBand(this, t.width + 22, 17, false)).setScale(2).setPosition(t.x, t.y);
      return;
    }
    const top = L.firstTop + row * L.pitch;
    const cell = this.cells[row][col];
    const iconWidth = cell.icon.visible ? cell.icon.displayWidth : 14;
    this.band.setTexture(UI.selectBand(this, 365, 25, false)).setScale(2).setPosition(this.scale.width / 2, top + 19);
    this.cellGlow.setSize(iconWidth + 24, 46).setPosition(L.columns[col], top + 19).setOrigin(0.5);
  }
  activate() {
    if (this.row < Controls.ACTIONS.length) {
      Sfx.play(this, "ui_confirm", 0.58, { cooldownMs: 80 });
      this.openWaiting();
      return;
    }
    if (this.col === 1) {
      this.back();
      return;
    }
    Sfx.play(this, "ui_confirm", 0.58, { cooldownMs: 80 });
    Controls.restore();
    this.refresh();
  }
  onKey(event) {
    if (UI.overlayVisible()) return;
    if (this.waiting) {
      if (event.repeat) return;
      if (event.keyCode === 13 || event.keyCode === 27) this.cancelWaiting();
      else if (this.col === 0 && Controls.keyName(event.keyCode)) this.take("key", Controls.keyName(event.keyCode));
      return;
    }
    const rows = Controls.ACTIONS.length + 1;
    const move = (row, col) => {
      Sfx.play(this, "ui_move", 0.45, { cooldownMs: 50 });
      this.select(row, col);
      this.reveal(row);
    };
    switch (event.code) {
      case "ArrowUp":
      case "KeyW":
        move((this.row - 1 + rows) % rows, this.col);
        break;
      case "ArrowDown":
      case "KeyS":
        move((this.row + 1) % rows, this.col);
        break;
      case "ArrowLeft":
      case "KeyA":
        move(this.row, 0);
        break;
      case "ArrowRight":
      case "KeyD":
        move(this.row, 1);
        break;
      case "Enter":
      case "Space":
      case "KeyZ":
        if (!event.repeat) {
          this.reveal(this.row);
          this.activate();
        }
        break;
      case "Escape":
      case "Backspace":
      case "KeyP":
        if (!event.repeat) this.back();
        break;
    }
  }
  onPointer(pointer) {
    if (!this.waiting) {
      if (pointer.button === 0 && this.inView(pointer.y)) this.drag = { y: pointer.y, scroll: this.scroll, active: false };
      return;
    }
    if (UI.overlayVisible()) return;
    if (pointer.button === 0 && this.waiting.cancel.contains(pointer.x, pointer.y)) {
      this.cancelWaiting();
      return;
    }
    const name = Controls.buttonName(pointer.button);
    if (this.col === 1 && name) this.take("mouse", name);
  }
  openWaiting() {
    const { width, height } = this.scale;
    const frame = UITheme.texture(this, "ui_rebind_window", 220, 80, (ctx, w, h) => {
      UITheme.panel(ctx, 0, 0, w, h);
      ctx.fillStyle = UITheme.C.iron;
      ctx.fillRect(4, 4, w - 8, h - 8);
    });
    const shade = this.add.rectangle(0, 0, width, height, 0x070b07, 210 / 255).setOrigin(0);
    const panel = this.add.image(width / 2, height / 2, frame).setScale(3);
    const title = this.add.image(width / 2, 287, UITheme.textKey(this, "Choose a new input")).setOrigin(0.5, 0).setScale(3);
    const art = Controls.icon(this, "ENTER");
    const total = (art.w + 6 + UITheme.lineWidth("Cancel")) * 3;
    const left = Math.round((width - total) / 2);
    const enter = this.add.image(left, 368, art.key, art.frame).setOrigin(0).setScale(3);
    const word = this.add.image(left + (art.w + 6) * 3 - 3, 374, UITheme.textKey(this, "Cancel")).setOrigin(0).setScale(3);
    this.waiting = {
      parts: [shade, panel, title, enter, word],
      enter,
      cancel: new Phaser.Geom.Rectangle(left, 368, total, art.h * 3),
    };
  }
  cancelWaiting() {
    Sfx.play(this, "ui_back", 0.55, { cooldownMs: 80 });
    this.closeWaiting();
  }
  closeWaiting() {
    this.waiting.parts.forEach((part) => part.destroy());
    this.waiting = null;
    this.armed = null;
  }
  take(column, input) {
    if (!Controls.bind(Controls.ACTIONS[this.row][0], column, input)) return;
    Sfx.play(this, "ui_confirm", 0.58, { cooldownMs: 80 });
    this.closeWaiting();
    this.refresh();
    this.select(this.row, this.col);
  }
  update(time) {
    if (!this.waiting) return;
    this.waiting.enter.setFrame(Controls.icon(this, "ENTER", UITheme.keyFrame(time)).frame);
  }
  back() {
    Sfx.play(this, "ui_back", 0.55, { cooldownMs: 80 });
    this.scene.stop();
    this.scene.wake("SettingsScene");
  }
}

class CreditsScene extends Phaser.Scene {
  constructor() {
    super("CreditsScene");
  }
  create() {
    const { width } = this.scale;
    this.add.image(0, 0, "menu_bg").setOrigin(0).setScale(2);
    this.add.rectangle(0, 0, width, this.scale.height, 0x070b07, 0.7).setOrigin(0);
    UI.embers(this, 16);
    UI.panel(this, width / 2, 360, 960, 570);
    UI.heading(this, width / 2, 140, "CREDITS");
    UI.text(
      this,
      width / 2,
      350,
      "SOULS - an original dark-fantasy action platformer\n\n" +
        "Game, art and level design: the SOULS team\n" +
        "Engine: Phaser 3.80.1 (MIT License)\n" +
        "Levels authored with LDtk\n\n" +
        "Elijah Paul B. Veriña\n" +
        "Xeon Jamir S. Balmeo\n" +
        "Nathanielle V. Paz\n" +
        "Xeander L. Mirafuentes\n" +
        "Yonkan L. Leosala",
      22,
    );
    UI.menu(this, width / 2, 560, [{ label: "Back", sfx: "ui_back", onSelect: () => this.back() }], {
      onBack: () => this.back(),
    });
  }
  back() {
    this.scene.start("MenuScene");
  }
}

class VictoryScene extends Phaser.Scene {
  constructor() {
    super("VictoryScene");
  }
  create() {
    const { width, height } = this.scale;
    if (typeof AudioDirector !== "undefined") AudioDirector.stopMusic();
    this.add.image(0, 0, "menu_bg").setOrigin(0).setScale(2);
    this.add.rectangle(0, 0, width, height, 0x070b08, 0.72).setOrigin(0);
    UI.embers(this);
    UI.panel(this, width / 2, height / 2, 1020, 540);
    UI.text(this, width / 2, 160, "CHAPTER I  —  FAMINE", 24, UI.COLORS.dim);
    UI.divider(this, width / 2, 212, 700);
    [
      "The starved sovereign crumbles to ash upon the empty dais.",
      "Though the granaries stand bare, the first Seal of the Blight is broken.",
      "War stirs beyond the eastern gate, awaiting a future journey.",
    ].forEach((line, i) => UI.text(this, width / 2, 284 + i * 44, line, 22));
    UI.divider(this, width / 2, 438, 500);

    const leave = () => {
      if (this._leaving) return;
      this._leaving = true;
      Sfx.play(this, "ui_confirm", 0.55);
      this.scene.start("MenuScene");
    };
    this._leaving = false;
    UI.menu(this, width / 2, 540, [{ label: "Return to Main Menu", onSelect: leave }]);
    this.input.on("pointerdown", leave);
    this.input.keyboard.once("keydown-ENTER", leave);
    this.input.keyboard.once("keydown-SPACE", leave);
    this.input.keyboard.once("keydown-ESC", leave);
  }
}
