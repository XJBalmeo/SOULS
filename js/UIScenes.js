// Menu, pause, settings and credits scenes for SOULS (Famine v0.1 Foundation).

// Animated title logo: SPRITES/TITLE.png, 5 frames of 177x39.
// Frames 1-3 loop on the menu. New Game / Continue (owner 2026-11-15):
// fullscreen, wait beamDelayMs, SPRITES/MENU_BEAM.png plays over the whole
// screen, then title frames 4-5, a pause of lastFrameHoldMs on frame 5, then
// the game starts (where the beam comes down on the same screen column).
const TITLE_CONFIG = {
  idleFrameMs: 200, // duration of each looping frame 1-3
  startFrameMs: 80, // duration of frames 4 and 5 after the menu beam
  beamDelayMs: 300, // from the press (fullscreen) until menu_beam starts
  // menu_beam frames use SPAWN_CONFIG.beamFrameMs, like the in-game beam
  lastFrameHoldMs: 300, // title frame 5 holds this long, then the game starts
  scale: 4, // on-screen size multiplier (177x39 -> 708x156)
  backgroundDim: 0.5892, // black over the menu background: 0 = no dim, 1 = full black
};

// Knight hit reaction (SPRITES/HERO/FACELESS_HURT.png, FACELESS_DOWN.png).
const HURT_CONFIG = {
  knockbackX: 90, // sideways push on a hit, px/s (was 200)
  knockbackUp: 90, // upward hop on a hit, px/s (was 200)
  hurtFrameRate: 14, // FACELESS_HURT: 7 frames -> 0.5 s
  downFrameRate: 5, // FACELESS_DOWN: 2 frames (0.2 s each), ends holding the ground frame
};

// YOU DIED screen (SPRITES/HERO/YOU DIED.png: 15 frames of 512x288, scaled to fill the screen).
const DEATH_CONFIG = {
  // Dim layer while the knight collapses: everything except the knight and
  // Death goes dark; the HUD bars darken by tint (owner 2026-11-14).
  dimAlpha: 0.8, // 80 % dark
  dimMs: 800, // fade-in time of the dim, starting with FACELESS_DOWN
  dimDepth: 30, // above every world object (foreground tiles are 20); knight and Death go above it
  toBlackMs: 1000, // on death: the knight lies on the last down frame while the dim goes 80 % -> black
  firstFramesMs: 150, // YOU DIED frames 1-6 last this long each
  firstFramesCount: 6,
  otherFramesMs: 80, // YOU DIED frames 7-15 last this long each
  holdMs: 1000, // last frame stays up this long before the respawn (owner 2026-11-15: 3 s was too long)
  backgroundColor: 0x000000, // behind the transparent parts of the sheet
};

// UI text is drawn from images (owner 2026-11-18), not from a font: the
// Knight Warrior font is personal-use only, so the game no longer loads it.
// tools/art/ui_text.py renders every UI string into SPRITES/UI_TEXT/UI_TEXT.png
// (a Phaser atlas whose frame names are "size|colour|text"). A new or changed
// string must be added there and the script run again.
class TextImage extends Phaser.GameObjects.Image {
  constructor(scene, x, y, content, size, color) {
    super(scene, x, y, "ui_text");
    this.size = size;
    this.color = color;
    this.text = null;
    this.set(content, color);
  }
  // Text and colour together: each pair is one image.
  set(content, color = this.color) {
    if (content === this.text && color === this.color) return this;
    this.text = content;
    this.color = color;
    return this.showFrame();
  }
  setText(content) {
    return this.set(content);
  }
  showFrame() {
    const name = `${this.size}|${this.color}|${this.text}`;
    if (this.text === "") return this.setVisible(false);
    if (!this.texture.has(name)) {
      console.warn("UI text image missing (run python tools/art/ui_text.py):", JSON.stringify(name));
      return this.setVisible(false);
    }
    return this.setFrame(name).setVisible(true);
  }
}

// Player settings, persisted independently of any future campaign save.
// Fullscreen is mandatory, so it is not a setting.
const SoulsSettings = {
  KEY: "souls.settings.v1",
  DEFAULTS: {
    masterVolume: 0.8,
    musicVolume: 0.8,
    sfxVolume: 0.8,
    showHitboxes: false,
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
    bone: "#ffffff",
    accent: "#a8d672",
    dim: "#7d8a6c",
    disabled: "#46503f",
    shadow: "#0a100c",
  },

  overlayVisible() {
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled()) return false;
    const overlay = document.getElementById("fullscreen-overlay");
    return !document.fullscreenElement || (!!overlay && overlay.style.display === "flex");
  },

  // Resolves true once fullscreen, false if the browser refused (for example
  // when the request did not come from a click or a non-Esc key press).
  enterFullscreen() {
    if (document.fullscreenElement) return Promise.resolve(true);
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

  // Centred text image (see TextImage). Line spacing is baked into the image.
  text(scene, x, y, content, size, color = UI.COLORS.bone) {
    return scene.add.existing(new TextImage(scene, x, y, content, size, color));
  },

  // Vertical menu driven by keyboard (arrows/WASD, Enter/Space/Z) and mouse.
  // Disabled items can be highlighted so their hint explains why.
  // item: { label: string|fn, onSelect, onLeft, onRight, disabled, hint }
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
    const texts = items.map((item, i) => {
      const t = UI.text(scene, x, y + i * spacing, "", size).setInteractive({ useHandCursor: true });
      t.on("pointerover", () => {
        if (!pointerMoved) return;
        index = i;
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
        t.set(selected ? `>  ${labelOf(item)}  <` : labelOf(item),
          item.disabled ? UI.COLORS.disabled : selected ? UI.COLORS.accent : UI.COLORS.bone);
      });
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
        Sfx.play(scene, "ui_confirm", 0.55, { cooldownMs: 80 });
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
          if (!event.repeat && onBack) onBack();
          break;
      }
    });
    render();
    return { render, get index() { return index; } };
  },

  // Opens settings above the calling scene, which sleeps until Back.
  openSettings(scene) {
    scene.scene.launch("SettingsScene", { from: scene.scene.key });
    scene.scene.sleep();
  },
};

// Loads the UI text images before any menu is drawn.
class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }
  preload() {
    const v = "?v=" + Date.now();
    this.load.atlas("ui_text", "SPRITES/UI_TEXT/UI_TEXT.png" + v, "SPRITES/UI_TEXT/UI_TEXT.json" + v);
    if (typeof Sfx !== "undefined") Sfx.preload(this);
  }
  create() {
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled()) {
      EnvReviewMode.bootReviewSession();
      this.scene.start("GameScene");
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
    this.load.image("menu_bg", "LEVELS/FAMINE/FARBACKGROUND_LEVEL1.png");
    this.load.spritesheet("title", "SPRITES/TITLE.png", { frameWidth: 177, frameHeight: 39 });
    this.load.spritesheet("menu_beam", "SPRITES/MENU_BEAM.png?v=" + Date.now(), { frameWidth: 512, frameHeight: 288 });
  }
  create() {
    const { width, height } = this.scale;
    this.input.enabled = true;
    this.input.keyboard.enabled = true;
    this.sound.volume = SoulsSettings.load().masterVolume;

    const bgTexture = this.textures.get("menu_bg").getSourceImage();
    const bgScale = height / bgTexture.height;
    this.bg = this.add
      .tileSprite(0, 0, width / bgScale, bgTexture.height, "menu_bg")
      .setOrigin(0)
      .setScale(bgScale);
    this.add.rectangle(0, 0, width, height, 0x000000, TITLE_CONFIG.backgroundDim).setOrigin(0);

    if (!this.anims.exists("title_idle")) {
      this.anims.create({
        key: "title_idle",
        frames: [0, 1, 2].map((frame) => ({ key: "title", frame, duration: TITLE_CONFIG.idleFrameMs })),
        repeat: -1,
      });
      this.anims.create({
        key: "title_start",
        frames: [3, 4].map((frame) => ({ key: "title", frame, duration: TITLE_CONFIG.startFrameMs })),
        repeat: 0, // holds on frame 5 when finished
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
    UI.text(this, width / 2, 270, "CHAPTER I  -  FAMINE", 24, UI.COLORS.accent);

    const save = SaveManager.inspect();
    const continueHint = {
      none: "No saved journey yet.",
      corrupt: "Your saved journey could not be read. It is kept, not deleted.",
      unavailable: "Saving is unavailable in this browser.",
    }[save.status];
    this.menu = UI.menu(this, width / 2, 360, [
      { label: "New Game", onSelect: () => this.newGame(save.status) },
      { label: "Continue", disabled: save.status !== "ok", hint: continueHint, onSelect: () => this.enterGame("continue") },
      { label: "Settings", onSelect: () => UI.openSettings(this) },
      { label: "Credits", onSelect: () => this.scene.start("CreditsScene") },
    ]);

    // Developer shortcut sits outside the campaign's baked text atlas.
    const explore = () => {
      if (!UI.overlayVisible()) location.assign("?review=1");
    };
    const tool = this.add.text(24, height - 24, "F2   EXPLORE", {
      fontFamily: "monospace", fontSize: "16px", fontStyle: "bold",
      color: "#dfc385", backgroundColor: "#192822", padding: { x: 16, y: 10 },
    }).setOrigin(0, 1).setInteractive({ useHandCursor: true });
    tool.on("pointerover", () => tool.setBackgroundColor("#344736"));
    tool.on("pointerout", () => tool.setBackgroundColor("#192822"));
    tool.on("pointerdown", explore);
    this.input.keyboard.on("keydown-F2", explore);
    UI.text(this, width - 90, height - 18, "build v0.3", 14, UI.COLORS.disabled);
    this.cameras.main.fadeIn(250, 0, 0, 0);
  }
  update(time, delta) {
    this.bg.tilePositionX += delta * 0.006;
  }
  // An existing (or unreadable) save is only replaced after confirmation.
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
      this.scene.restart(); // the save changed since the menu opened
      return;
    }
    if (mode === "new") SaveManager.startNewCampaign();
    // Lock the menu so no other item can be chosen mid-transition.
    this.input.enabled = false;
    this.input.keyboard.enabled = false;
    // Requested now, while the key press/click still counts as a user gesture.
    UI.enterFullscreen();
    const { width, height } = this.scale;
    this.time.delayedCall(TITLE_CONFIG.beamDelayMs, () => {
      // Full-screen 512x288 frames, scaled like the game view (x2.5).
      this.menuBeam = this.add.sprite(width / 2, height / 2, "menu_beam", 0)
        .setScale(width / 512, height / 288).setDepth(100).play("menu_beam");
      this.menuBeam.once("animationcomplete", () => {
        this.menuBeam.setVisible(false);
        this.title.play("title_start");
        this.title.once("animationcomplete", () => {
          this.time.delayedCall(TITLE_CONFIG.lastFrameHoldMs, () => this.scene.start("GameScene"));
        });
      });
    });
  }
}

// Yes/Cancel prompt above a sleeping scene. Cancel is selected first.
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
    this.add.rectangle(0, 0, width, height, 0x000000, 0.9).setOrigin(0);
    UI.text(this, width / 2, 250, message, 32);
    UI.menu(
      this,
      width / 2,
      380,
      [
        { label: "Cancel", onSelect: close },
        {
          label: confirmLabel,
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

// The owner's YOU DIED animation over the whole screen, then respawn at the
// checkpoint (owner decisions 2026-11-13 and 2026-11-14).
class DeathScene extends Phaser.Scene {
  constructor() {
    super("DeathScene");
  }
  // data.facingLeft: the knight went down facing left -> YOU_DIED_MIRROR.png.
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
    this.add.rectangle(0, 0, width, height, 0x050805, 0.72).setOrigin(0);
    UI.text(this, width / 2, 200, "PAUSED", 64);
    this.menu = UI.menu(
      this,
      width / 2,
      320,
      [
        { label: "Resume", onSelect: () => this.resumeGame() },
        { label: "Settings", onSelect: () => UI.openSettings(this) },
        {
          label: "Retry from Checkpoint",
          hint: "Back to the last checkpoint with full health. Enemies return.",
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
    // The game resumes in fullscreen. If the window left fullscreen and the
    // browser refuses to re-enter (Esc is not a user gesture), it waits behind
    // the PAUSE.png overlay, whose click re-enters fullscreen and resumes.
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
    this.add.rectangle(0, 0, width, height, 0x070b07, this.from === "MenuScene" ? 0.96 : 0.82).setOrigin(0);
    UI.text(this, width / 2, 130, "SETTINGS", 56);

    const percent = (key) => `${Math.round(this.settings[key] * 100)}%`;
    const onOff = (key) => (this.settings[key] ? "On" : "Off");
    const volume = (key, name, hint) => ({
      label: () => `${name}   ◂ ${percent(key)} ▸`,
      hint,
      onLeft: () => this.change(key, Math.max(0, this.settings[key] - 0.1)),
      onRight: () => this.change(key, Math.min(1, this.settings[key] + 0.1)),
      onSelect: () => this.change(key, this.settings[key] >= 1 ? 0 : Math.min(1, this.settings[key] + 0.1)),
    });
    const toggle = (key, name, hint) => ({
      label: () => `${name}   ${onOff(key)}`,
      hint,
      onLeft: () => this.change(key, !this.settings[key]),
      onRight: () => this.change(key, !this.settings[key]),
      onSelect: () => this.change(key, !this.settings[key]),
    });

    this.menu = UI.menu(
      this,
      width / 2,
      240,
      [
        volume("masterVolume", "Master Volume", "← → to adjust."),
        volume("musicVolume", "Music Volume", "Saved now; music is added in a later build."),
        volume("sfxVolume", "Effects Volume", "Enemy and Parry Death sounds. Menu sounds come later."),
        toggle("showHitboxes", "Show Hitboxes", "Debug view of collision and sword hitboxes (Tab in game)."),
        { label: "Back", onSelect: () => this.back() },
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
    if (key === "showHitboxes" && (this.scene.isActive("GameScene") || this.scene.isPaused("GameScene"))) {
      this.scene.get("GameScene").setHitboxDebug(value);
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
    this.add.rectangle(0, 0, width, this.scale.height, 0x070b07, 1).setOrigin(0);
    UI.text(this, width / 2, 130, "CREDITS", 56);
    UI.text(
      this,
      width / 2,
      300,
      "SOULS - an original dark-fantasy action platformer\n\n" +
        "Game, art and level design: the SOULS team\n" +
        "Engine: Phaser 3.80.1 (MIT License)\n" +
        "Levels authored with LDtk\n\n" +
        "Full credits roster to be confirmed by the owner.",
      22,
    );
    UI.menu(this, width / 2, 520, [{ label: "Back", onSelect: () => this.back() }], {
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
    this.add.rectangle(0, 0, width, height, 0x070b08, 1).setOrigin(0);

    const key = "victory_conclusion_card";
    if (this.textures.exists(key)) this.textures.remove(key);
    const w = 780;
    const h = 440;
    const tex = this.textures.createCanvas(key, w, h);
    const ctx = tex.getContext();

    ctx.fillStyle = "rgba(10, 16, 12, 0.96)";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#8ac4b2";
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.strokeStyle = "#d8c37a";
    ctx.lineWidth = 1;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    ctx.textAlign = "center";
    ctx.font = "bold 16px monospace";
    ctx.fillStyle = "#8ac4b2";
    ctx.fillText("CHAPTER I  -  FAMINE", w / 2, 54);

    ctx.font = "bold 36px monospace";
    ctx.fillStyle = "#e8eedc";
    ctx.fillText("THE HOLLOW KING FALLS", w / 2, 108);

    ctx.font = "16px monospace";
    ctx.fillStyle = "#c4d1bd";
    const lines = [
      "The starved sovereign crumbles to ash upon the empty dais.",
      "Though the granaries stand bare, the first Seal of the Blight is broken.",
      "War stirs beyond the eastern gate, awaiting a future journey.",
    ];
    lines.forEach((ln, idx) => ctx.fillText(ln, w / 2, 174 + idx * 30));

    const st = typeof SaveManager !== "undefined" && SaveManager.campaign ? SaveManager.chapterState() : null;
    const secrets = st && st.claimedRewards ? Object.keys(st.claimedRewards).length : 0;
    const parryUsed = typeof SaveManager !== "undefined" && SaveManager.campaign ? SaveManager.campaign.parryDeathUsed : false;
    ctx.font = "bold 15px monospace";
    ctx.fillStyle = "#d8c37a";
    ctx.fillText(
      `PROGRESS SAVED   |   RELICS & LOCKS: ${secrets}   |   PARRY DEATH: ${parryUsed ? "TRIGGERED" : "UNBROKEN"}`,
      w / 2,
      300,
    );

    ctx.fillStyle = "rgba(26, 44, 34, 0.95)";
    ctx.fillRect(w / 2 - 170, 344, 340, 48);
    ctx.strokeStyle = "#a8d672";
    ctx.lineWidth = 2;
    ctx.strokeRect(w / 2 - 170, 344, 340, 48);

    ctx.font = "bold 18px monospace";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(">  RETURN TO MAIN MENU  <", w / 2, 374);
    tex.refresh();

    const card = this.add.image(width / 2, height / 2, key).setOrigin(0.5);
    card.setInteractive({ useHandCursor: true });
    const leave = () => {
      if (this._leaving) return;
      this._leaving = true;
      Sfx.play(this, "ui_confirm", 0.55);
      this.scene.start("MenuScene");
    };
    card.on("pointerdown", leave);
    this.input.keyboard.once("keydown-ENTER", leave);
    this.input.keyboard.once("keydown-SPACE", leave);
    this.input.keyboard.once("keydown-ESC", leave);
  }
}
