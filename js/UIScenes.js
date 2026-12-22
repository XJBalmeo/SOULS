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

  selectBand(scene, width) {
    const w = width | 1;
    return UITheme.texture(scene, "ui_select_" + w, w, 17, (ctx) => {
      const C = UITheme.C;
      const mid = (w - 1) / 2;
      for (let x = 0; x < w; x++) {
        const k = 1 - Math.abs(x - mid) / mid;
        ctx.globalAlpha = k > 0.6 ? 0.55 : k > 0.3 ? 0.4 : 0.22;
        ctx.fillStyle = C.bronze;
        ctx.fillRect(x, 1, 1, 15);
        ctx.globalAlpha = k > 0.3 ? 1 : 0.5;
        ctx.fillStyle = C.gilt;
        ctx.fillRect(x, 0, 1, 1);
        ctx.fillRect(x, 16, 1, 1);
      }
      ctx.globalAlpha = 1;
      UITheme.diamond(ctx, 4, 8, 3, C.giltBright);
      UITheme.diamond(ctx, w - 5, 8, 3, C.giltBright);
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
      t.on("pointerdown", () => activate(i));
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
    UI.panel(this, width / 2, 306, 780, 381);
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
  back() {
    this.scene.stop();
    this.scene.wake(this.from);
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
