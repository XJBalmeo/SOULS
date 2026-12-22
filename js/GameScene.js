const DEBUG_CONFIG = {
  instantDeathKey: false,
};

const SHOWCASE_CONFIG = {
  hollowArcher: true,
  starved: true,
  carrionCrow: true,
  rotCarrier: true,
  gutCrawler: true,
  audio: true,
};

const FEEL_CONFIG = {
  jumpBufferMs: 90,
  actionBufferMs: 120,
  coyoteMs: 80,
  hitstopLightMs: 45,
  hitstopHeavyMs: 70,
  hitstopParryMs: 70,
  shakeLightIntensity: 0.0022,
  shakeHeavyIntensity: 0.0036,
  shakeParryIntensity: 0.004,
};

const animMs = (scene, key) => scene.anims.get(key).frames.reduce((a, f) => a + f.duration, 0);
const framesAt = (frames, duration) => frames.map((f) => ({ ...f, duration }));

const CULL_MARGIN_PX = 128;

function cullOffscreen(scene) {
  const cam = scene.cameras.main;
  const preRender = cam.preRender;
  cam.preRender = function () {
    preRender.call(this);
    const view = this.worldView;
    const left = view.x - CULL_MARGIN_PX, right = view.right + CULL_MARGIN_PX;
    const top = view.y - CULL_MARGIN_PX, bottom = view.bottom + CULL_MARGIN_PX;
    const list = scene.children.list;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      let off;
      if (o.type === "Rectangle" && o.fillAlpha === 0 && !o.isStroked) off = true;
      else if (o.type === "Image" || o.type === "Sprite") {
        if (o.scrollFactorX !== 1 || o.scrollFactorY !== 1) continue;
        if (typeof TextureBudget !== "undefined" && TextureBudget.managed(o)) continue;
        const reach = (o.width + o.height) * Math.max(Math.abs(o.scaleX), Math.abs(o.scaleY));
        off = o.x + reach < left || o.x - reach > right || o.y + reach < top || o.y - reach > bottom;
      } else continue;
      if (off) o.cameraFilter |= this.id;
      else o.cameraFilter &= ~this.id;
    }
  };
}

class GameScene extends Phaser.Scene {
  constructor() {
    super("GameScene");
  }
  preload() {
    ElevatorShaft.preload(this);
    this.load.spritesheet("hero_idle", "SPRITES/HERO/FACELESS_IDLE.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet("hero_run", "SPRITES/HERO/FACELESS_RUN.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet("hero_jump", "SPRITES/HERO/FACELESS_JUMP.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet("hero_roll", "SPRITES/HERO/FACELESS_ROLL.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet("hero_attack", "SPRITES/HERO/FACELESS_ATTACK.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet("hero_climb", "SPRITES/HERO/FACELESS_CLIMB.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet("hero_crouch", "SPRITES/HERO/FACELESS_CROUCH.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet("hero_stand", "SPRITES/HERO/FACELESS_STAND.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet("hero_hurt", "SPRITES/HERO/FACELESS_HURT.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    Spawn.preload(this);
    this.load.spritesheet("hero_parry", "SPRITES/HERO/FACELESS_PARRY.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet("hero_down", "SPRITES/HERO/FACELESS_DOWN.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet("you_died", "SPRITES/HERO/YOU_DIED.png?v=" + Date.now(), {
      frameWidth: 512,
      frameHeight: 288,
    });
    this.load.spritesheet("you_died_mirror", "SPRITES/HERO/YOU_DIED_MIRROR.png?v=" + Date.now(), {
      frameWidth: 512,
      frameHeight: 288,
    });
    this.load.spritesheet("rat_walk", "SPRITES/ENEMIES/FAMINE/RAT_WALK.png", {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet("rat_run", "SPRITES/ENEMIES/FAMINE/RAT_RUN.png", {
      frameWidth: 100,
      frameHeight: 100,
    });
    this.load.spritesheet(
      "rat_attack",
      "SPRITES/ENEMIES/FAMINE/RAT_ATTACK.png",
      { frameWidth: 100, frameHeight: 100 },
    );
    this.load.spritesheet("rat_death", "SPRITES/ENEMIES/FAMINE/RAT_DEATH.png?v=" + Date.now(), {
      frameWidth: 100,
      frameHeight: 100,
    });
    HollowArcher.preload(this);
    Starved.preload(this);
    CarrionCrow.preload(this);
    RotCarrier.preload(this);
    GutCrawler.preload(this);
    if (typeof HollowKingBoss !== "undefined") HollowKingBoss.preload(this);
    if (typeof ChainedKnight !== "undefined") ChainedKnight.preload(this);
    ParryDeath.preload(this);
    Sfx.preload(this);
    if (typeof AudioDirector !== "undefined") AudioDirector.preload(this);
    RoomBlueprints.preload(this);
    BiomeAtmosphere.preload(this);
    if (typeof FamineRedesign !== "undefined") FamineRedesign.preload(this);
    this.load.json("famine_ldtk", "LEVELS/FAMINE/FAMINE.ldtk?v=" + Date.now());
    this.load.spritesheet(
      "famine_tiles",
      "LEVELS/FAMINE/TILES_LEVEL1.png?v=" + Date.now(),
      { frameWidth: 16, frameHeight: 16, spacing: 1 },
    );
    this.load.spritesheet(
      "famine_terrain",
      "LEVELS/FAMINE/TILES_FAMINE_TERRAIN.png?v=" + Date.now(),
      { frameWidth: 16, frameHeight: 16, spacing: 1 },
    );
    this.load.spritesheet(
      "famine_ledges",
      "LEVELS/FAMINE/LEDGES_LEVEL1.png?v=" + Date.now(),
      { frameWidth: 16, frameHeight: 16, spacing: 1 }
    );
    this.load.spritesheet(
      "famine_ropes",
      "LEVELS/FAMINE/ROPES_LEVEL1.png?v=" + Date.now(),
      { frameWidth: 16, frameHeight: 16, spacing: 1 }
    );
    this.load.image(
      "famine_far_bg",
      "LEVELS/FAMINE/FARBACKGROUND_LEVEL1.png?v=" + Date.now(),
    );
    this.load.image("hud_bar", "SPRITES/HERO/HEALTH_BAR.png?v=" + Date.now());
    this.load.image("hud_hp", "SPRITES/HERO/HEALTH.png?v=" + Date.now());
    this.load.image("hud_delay", "SPRITES/HERO/DELAY.png?v=" + Date.now());
    this.load.image("hud_stamina", "SPRITES/HERO/STAMINA.png?v=" + Date.now());
    this.load.image("knight_conquered", "SPRITES/UI/KNIGHT_CONQUERED.png");
    this.load.image("lord_conquered", "SPRITES/UI/LORD_CONQUERED.png");
    this.load.image("shrine_lit", "SPRITES/UI_TEXT/SHRINE_LIT.png");
    UITheme.loadingScreen(this);
  }
  create(data = {}) {
    this.respawnAfterDeath = !!data.respawn;
    this.sys.settings.data = {};
    window.gameScene = this;
    this.rats = null;
    this.archers = null;
    this.arrows = null;
    this.starved = null;
    this.crows = null;
    this.rotCarriers = null;
    this.sporeClouds = null;
    this.gutCrawlers = null;
    this.roomEntries = [];
    this.portalSpawns = [];
    this.branchPortals = [];
    this.activePortal = null;
    this.portalPrompt = null;
    this.shrinePrompt = null;
    this.isPortalTransitioning = false;
    this.wingBounds = {};
    this.waterBasins = [];
    this.minibosses = [];
    this.currentWing = "main";
    this.currentRoomEntry = null;
    this.parryDeath = null;
    this.vaultTween = null;
    this.vaultTimer = null;
    this.vaultEnd = null;
    this.vaultGraceUntil = 0;
    this.isDead = false;
    this.devGodMode = false;
    this.devInfiniteStamina = false;
    this.deathDim = null;
    this.deathCrack = null;
    this.isSpawning = false;
    this.spawnBeam = null;
    this.strikeId = 0;
    if (!SaveManager.campaign) SaveManager.startNewCampaign();
    this.hpDelayTween = null;
    this.stamDelayTween = null;
    this.heroConfig = {
      hitboxes: {
        idle:   { w: 10, h: 50, x: 49, y: 50 },
        run:    { w: 10, h: 50, x: 45, y: 50 },
        jump:   { w: 10, h: 50, x: 49, y: 50 },
        roll:   { w: 10, h: 30, x: 44, y: 70 },
        attack: { w: 10, h: 50, x: 55, y: 50 },
        attack2: { w: 10, h: 50, x: 55, y: 50 },
        climb:  { w: 10, h: 50, x: 43, y: 50 },
        crouch: { w: 10, h: 30, x: 49, y: 70 },
        stand:  { w: 10, h: 50, x: 49, y: 50 },
        hurt:   { w: 10, h: 50, x: 49, y: 50 },
        parry:  { w: 10, h: 50, x: 48, y: 50 },
        block:  { w: 10, h: 50, x: 48, y: 50 },
        down:   { w: 10, h: 50, x: 49, y: 50 },
      },

      attackBodyX: [
        ...Array(14).fill(55),
        52,
        ...Array(9).fill(51),
      ],

      spriteOffsets: {
        idle:   0,
        run:    0,
        jump:   0,
        roll:   0,
        climb:  0,
        crouch: 0,
        stand:  0,
      },

      attackFrameOffsets: [
        ...Array(15).fill(0.2),
        ...Array(9).fill(0.19),
      ],
      attackBladeEnd: [71, 100, 82, 84, 89, 82, 53, 53, 53, 53, 53, 65, 100, 98, 99, 99, 89, 92, 52, 54, 57, 60, 55, 52],

      attackBladeTop: [45, 73, 43, 51, 49, 51, 53, 55, 56, 56, 51, 53, 53, 42, 63, 44, 52, 43, 44, 44, 44, 44, 44, 44],

      attackHitbox: {
        width: 70,
        height: 50,
        backX: -5,
      },

      roll: {
        frameMs: 22.22,
        skipFrames: [15, 16, 17, 18, 19, 20],
        skipToFrame: 21,
        stopVelocityOnSkip: true,
      },

      rope: {
        attachRangeX: 8,
        visualOffsetRight: 0,
        visualOffsetLeft: 0,
        vaultThreshold: 16,
        vaultDownHeight: 64,
        climbDownThreshold: 20,
        climbFrameMs: [50, 50, 40, 35, 40, 35, 50, 50, 40, 35, 40, 35],
        detachBottomOffset: 4,
      },
    };

    this.createAnimOnce({
      key: "idle",
      frames: framesAt(this.anims.generateFrameNumbers("hero_idle"), 125),
      repeat: -1,
    });
    this.createAnimOnce({
      key: "run",
      frames: framesAt(this.anims.generateFrameNumbers("hero_run"), 41.67),
      repeat: -1,
    });
    const jumpFrames = framesAt(this.anims.generateFrameNumbers("hero_jump"), 33.33);
    jumpFrames[15].duration = 100;
    this.createAnimOnce({
      key: "jump",
      frames: jumpFrames,
      repeat: 0,
    });
    this.createAnimOnce({
      key: "roll",
      frames: framesAt(this.anims.generateFrameNumbers("hero_roll"), this.heroConfig.roll.frameMs),
      repeat: 0,
    });
    this.createAnimOnce({
      key: "attack",
      frames: framesAt(this.anims.generateFrameNumbers("hero_attack", { start: 0, end: 9 }), 22.22),
      repeat: 0,
    });
    this.createAnimOnce({
      key: "attack2",
      frames: framesAt(this.anims.generateFrameNumbers("hero_attack", { start: 10, end: 23 }), 22.22),
      repeat: 0,
    });

    this.createAnimOnce({
      key: "climb",
      frames: this.heroConfig.rope.climbFrameMs.map((duration, frame) => (
        { key: "hero_climb", frame, duration }
      )),
      repeat: -1,
    });

    this.createAnimOnce({
      key: "crouch",
      frames: [15, 15, 15, 15, 15, 15, 30].map((duration, frame) => ({ key: "hero_crouch", frame, duration })),
      repeat: 0,
    });
    this.createAnimOnce({
      key: "stand",
      frames: [17, 17, 17, 17, 17, 17].map((duration, frame) => ({ key: "hero_stand", frame, duration })),
      repeat: 0,
    });
    this.createAnimOnce({
      key: "hurt",
      frames: framesAt(this.anims.generateFrameNumbers("hero_hurt"), HURT_CONFIG.hurtFrameMs),
      repeat: 0,
    });
    this.createAnimOnce({
      key: "down",
      frames: HURT_CONFIG.downFrameMs.map((duration, frame) => ({ key: "hero_down", frame, duration })),
      repeat: 0,
    });
    ["you_died", "you_died_mirror"].forEach((key) => this.createAnimOnce({
      key,
      frames: this.anims.generateFrameNumbers(key).map((f, i) => ({
        ...f,
        duration: i < DEATH_CONFIG.firstFramesCount ? DEATH_CONFIG.firstFramesMs : DEATH_CONFIG.otherFramesMs,
      })),
      repeat: 0,
    }));
    const authoredLdtk = this.cache.json.get("famine_ldtk_authored");
    this.usingLdtkAuthoring = !!(
      authoredLdtk &&
      Array.isArray(authoredLdtk.levels) &&
      authoredLdtk.levels.length >= 29
    );
    const ldtkData = RoomBlueprints.mergeIntoLdtk(
      this.cache.json.get("famine_ldtk"),
      this.cache.json.get("famine_blueprints"),
      authoredLdtk,
    );
    const zoom = 2.5;
    const screenW = this.sys.game.config.width;
    const screenH = this.sys.game.config.height;
    const viewportX = (screenW - screenW / zoom) / 2;
    const viewportY = (screenH - screenH / zoom) / 2;
    this.viewport = { x: viewportX, y: viewportY, w: screenW / zoom, h: screenH / zoom };
    const viewW = screenW / zoom;
    const viewH = screenH / zoom;
    this.cameras.main.setBackgroundColor(
      this.usingLdtkAuthoring ? "#15131c" : "#324031",
    );
    const bgImageHeight = 720 * 0.4;
    const verticalShift = 30;
    const imageBottomY = viewportY + verticalShift + bgImageHeight;
    this.bgBottomFill = this.add
      .rectangle(viewportX, imageBottomY, viewW, viewH, 0x0a100c)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-12);
    this.farBg = this.add.tileSprite(
      viewportX,
      viewportY,
      8000,
      288,
      "famine_far_bg",
    );
    this.farBg.setOrigin(0, 0);
    this.farBg.setScrollFactor(0);
    this.farBg.setDepth(-10);
    this.farBg.tileScaleX = 0.4;
    this.farBg.tileScaleY = 0.4;
    this.farBg.y = viewportY + verticalShift;
    BiomeAtmosphere.setup(this);
    if (this.usingLdtkAuthoring && typeof FamineRedesign !== "undefined") {
      [this.bgBottomFill, this.farBg, this.skyBg, this.cloudLayer, this.spireBg, this.midBg].forEach(
        (layerObj) => {
          if (layerObj && layerObj.setVisible) layerObj.setVisible(false);
        },
      );
    }
    this.ground = this.physics.add.staticGroup();
    this.ratSpawns = [];
    this.archerSpawns = [];
    this.starvedSpawns = [];
    this.crowSpawns = [];
    this.rotSpawns = [];
    this.crawlerSpawns = [];
    this.checkpointSpawns = [];
    this.checkpoints = [];
    this.activitySpawns = [];
    this.activities = [];
    this.minibossSpawns = [];
    this.bossSpawns = [];
    const playerSpawn = this.generateWorld(ldtkData);
    this.setupBranchPortals();
    if (typeof ActivitySystem !== "undefined") ActivitySystem.setup(this);
    this.player = this.physics.add.sprite(
      playerSpawn.x,
      playerSpawn.y,
      "hero_idle",
    );
    this.player.setDepth(10);
    this.player.setData("hitboxes", this.heroConfig.hitboxes);
    this.player.body.setSize(
      this.heroConfig.hitboxes.idle.w,
      this.heroConfig.hitboxes.idle.h,
    );
    this.player.body.setOffset(
      this.heroConfig.hitboxes.idle.x,
      this.heroConfig.hitboxes.idle.y,
    );
    this.physics.add.collider(
      this.player,
      this.ground,
      null,
      (player, block) => {
        if (
          block.isPlatform &&
          (player.getData("isDroppingDown") ||
            player.getData("isVaulting") ||
            player.getData("isClimbing"))
        ) {
          return false;
        }
        return true;
      },
      this,
    );
    this.setupCheckpoints();
    const settleDrawing = () => this.player && this.player.body && this.keepDrawingOutOfWalls(false);
    this.events.on("postupdate", settleDrawing);
    this.events.once("shutdown", () => this.events.off("postupdate", settleDrawing));
    this.attackHitbox = this.add.rectangle(
      0,
      0,
      this.heroConfig.attackHitbox.width,
      this.heroConfig.attackHitbox.height,
      0xff0000,
      0.5,
    );
    this.physics.add.existing(this.attackHitbox);
    this.attackHitbox.body.allowGravity = false;
    this.attackHitbox.body.enable = false;
    this.createAnimOnce({
      key: "rat_walk",
      frames: this.anims.generateFrameNumbers("rat_walk"),
      frameRate: 20,
      repeat: -1,
    });
    this.createAnimOnce({
      key: "rat_run",
      frames: this.anims.generateFrameNumbers("rat_run"),
      frameRate: 30,
      repeat: -1,
    });
    this.createAnimOnce({
      key: "rat_attack",
      frames: this.anims.generateFrameNumbers("rat_attack"),
      frameRate: 36,
      repeat: 0,
    });
    this.createAnimOnce({
      key: "rat_death",
      frames: this.anims.generateFrameNumbers("rat_death"),
      frameRate: 40,
      repeat: 0,
    });
    if (!this.rats) this.rats = this.add.group();
    HollowArcher.setup(this);
    Starved.setup(this);
    CarrionCrow.setup(this);
    RotCarrier.setup(this);
    GutCrawler.setup(this);
    this.spawnCommonEnemies();
    if (typeof MinibossSystem !== "undefined") MinibossSystem.setup(this);
    if (typeof HollowKingBoss !== "undefined") HollowKingBoss.setup(this);
    this.parryDeath = new ParryDeathEncounter(this);
    Guard.setup(this);
    this.setHitboxDebug(new URLSearchParams(window.location.search).get("hitbox") === "1");
    this.input.keyboard.on("keydown-F3", (e) => { e.preventDefault && e.preventDefault(); this.setHitboxDebug(!this.hitboxDebugOn); });
    const openPause = (event) => {
      if (!event.repeat) this.requestPause();
    };
    this.input.keyboard.on("keydown-P", openPause);
    this.input.keyboard.on("keydown-ESC", openPause);
    if (DEBUG_CONFIG.instantDeathKey) {
      this.input.keyboard.on("keydown-O", (event) => {
        if (!event.repeat) this.debugInstantDeath();
      });
    }
    this.input.mouse.disableContextMenu();
    const showCursor = () => this.input.setDefaultCursor("default");
    const hideCursor = () => this.input.setDefaultCursor("none");
    hideCursor();
    this.events.on("pause", showCursor);
    this.events.on("resume", hideCursor);
    this.events.once("shutdown", () => {
      showCursor();
      this.events.off("pause", showCursor);
      this.events.off("resume", hideCursor);
      this.clearHitstop();
      this.clearInputBuffers();
      if (typeof ActivitySystem !== "undefined") ActivitySystem.cleanup(this);
      if (typeof MinibossSystem !== "undefined") MinibossSystem.cleanup(this);
      if (typeof HollowKingBoss !== "undefined") HollowKingBoss.cleanup(this);
      if (typeof FamineRedesign !== "undefined") FamineRedesign.cleanup(this);
    });
    this.ignorePointerUntilUp = true;
    this.mousePressed = false;
    this.comboQueued = false;
    const onAttackClick = (pointer) => {
      if (pointer.leftButtonDown() && !this.ignorePointerUntilUp) this.mousePressed = true;
    };
    this.input.on("pointerdown", onAttackClick);
    this.events.once("shutdown", () => this.input.off("pointerdown", onAttackClick));
    this.pauseRequested = false;
    this.hitstopRemaining = 0;
    this.isInHitstop = false;
    this.lastOnGroundAt = -Infinity;
    this.wasOnGround = false;
    this.jumpBufferedUntil = -Infinity;
    this.attackBufferedUntil = -Infinity;
    this.rollBufferedUntil = -Infinity;
    this.interactQueued = false;
    this.lastFootstepAt = 0;
    this.footstepToggle = 0;
    if (typeof AudioDirector !== "undefined") AudioDirector.start(this);
    const onPause = () => {
      this.clearHitstop();
      this.clearInputBuffers();
      if (typeof AudioDirector !== "undefined") AudioDirector.pauseMusic();
    };
    const onResume = () => {
      this.pauseRequested = false;
      this.interactQueued = false;
      this.input.keyboard.resetKeys();
      this.ignorePointerUntilUp = true;
      this.clearInputBuffers();
      if (typeof AudioDirector !== "undefined") AudioDirector.resumeMusic();
    };
    this.events.on("pause", onPause);
    this.events.on("resume", onResume);
    this.events.once("shutdown", () => {
      this.events.off("pause", onPause);
      this.events.off("resume", onResume);
    });
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({
      w: Phaser.Input.Keyboard.KeyCodes.W,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      s: Phaser.Input.Keyboard.KeyCodes.S,
      d: Phaser.Input.Keyboard.KeyCodes.D,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      attack: Phaser.Input.Keyboard.KeyCodes.Z,
      attackAlt: Phaser.Input.Keyboard.KeyCodes.K,
      guardAlt: Phaser.Input.Keyboard.KeyCodes.J,
      roll: Phaser.Input.Keyboard.KeyCodes.X,
      shift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
      interact: Phaser.Input.Keyboard.KeyCodes.E,
    });
    const onInteractKey = (ev) => {
      if (ev.repeat) return;
      this.interactQueued = true;
      this.interactFromW = ev.keyCode === Phaser.Input.Keyboard.KeyCodes.W;
    };
    this.input.keyboard.on("keydown-E", onInteractKey);
    this.input.keyboard.on("keydown-W", onInteractKey);
    this.events.once("shutdown", () => {
      this.input.keyboard.off("keydown-E", onInteractKey);
      this.input.keyboard.off("keydown-W", onInteractKey);
    });
    this.isAttacking = false;
    this.isRolling = false;
    this.player.on("animationcomplete", (anim) => {
      if (anim.key === "attack" || anim.key === "attack2") {
        this.attackEndTimer = this.time.delayedCall(150, () => {
          this.isAttacking = false;
        });
      }
      if (anim.key === "roll") {
        this.isRolling = false;
        this.player.setData("isRollInvulnerable", false);
      }
    });
    const HUD_X = viewportX + 10;
    const HUD_Y = viewportY + 10;
    const HP_OFFSET_X = 30;
    const HP_OFFSET_Y = 9;
    const STAM_OFFSET_X = 30;
    const STAM_OFFSET_Y = 17;
    this.hudBar = this.add
      .image(HUD_X, HUD_Y, "hud_bar")
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(1000);
    this.hudDelay = this.add
      .image(HUD_X + HP_OFFSET_X, HUD_Y + HP_OFFSET_Y, "hud_delay")
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(1001);
    this.hudStamDelay = this.add
      .image(HUD_X + STAM_OFFSET_X, HUD_Y + STAM_OFFSET_Y, "hud_delay")
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(1001);
    this.hudHp = this.add
      .image(HUD_X + HP_OFFSET_X, HUD_Y + HP_OFFSET_Y, "hud_hp")
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(1002);
    this.hudStamina = this.add
      .image(HUD_X + STAM_OFFSET_X, HUD_Y + STAM_OFFSET_Y, "hud_stamina")
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(1002);
    for (const o of [this.hudBar, this.hudDelay, this.hudStamDelay, this.hudHp, this.hudStamina]) o.steady = true;
    this.player.setData("maxHp", 100);
    this.player.setData("hp", 100);
    this.player.setData("maxStamina", 100);
    this.player.setData("stamina", 100);
    this.STAMINA_COST_ATTACK = 15;
    this.STAMINA_COST_ROLL = 25;
    this.SWORD_DAMAGE = 1;
    this.STAMINA_REGEN = 20;
    this.HUD_MAX_WIDTH = 124;
    this.JUMP_VELOCITY_SINGLE = -253;
    this.JUMP_VELOCITY_DOUBLE = -339;
    this.player.setData("canDoubleJump", false);
    this.hudDelay.displayWidth = this.HUD_MAX_WIDTH;
    this.hudStamDelay.displayWidth = this.HUD_MAX_WIDTH;
    if (typeof WorldMapHUD !== "undefined") WorldMapHUD.setup(this);
    this.cameras.main.setZoom(2.5);
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    this.player.setCollideWorldBounds(true);
    const armSteadyUI = UITheme.steadyUI(this);
    if (typeof RoomZoom !== "undefined") RoomZoom.setup(this);
    ElevatorShaft.setup(this);
    armSteadyUI();
    cullOffscreen(this);
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled()) {
      this.isSpawning = false;
      this.player.anims.play("idle", true);
      EnvReviewMode.setupScene(this);
    } else {
      Spawn.start(this);
      if (UI.overlayVisible()) this.scene.pause();
    }
  }
  generateWorld(ldtkData) {
    let playerSpawn = { x: 400, y: 300 };
    this.lastPlayerSpawn = null;
    this.roomEntries = [];
    this.portalSpawns = [];
    this.wingBounds = {};
    this.famineRedesignRooms = new Map();
    this.famineRedesignByRoomId = new Map();
    this.famineRedesignSeams = [];
    this.famineRedesignSeamKeys = [];

    ldtkData = { ...ldtkData, levels: [...ldtkData.levels, ElevatorShaft.level()] };
    const state = SaveManager.chapterState();
    this.roomPlan = this.planRooms(ldtkData, state);
    const roomEntriesCfg =
      state && state.rooms && state.rooms.length
        ? state.rooms
        : this.roomPlan.map((template, i) => ({ id: "famine-room-" + i, template, wing: "main" }));
    this.isMap7 = WorldGraph.isMap7(roomEntriesCfg);
    if (this.isMap7) ldtkData = { ...ldtkData, levels: ldtkData.levels.map(WorldGraph.map7Level) };

    const layout = WorldGraph.layoutWorld(ldtkData, roomEntriesCfg);
    this.wingBounds = layout.wingBounds;
    if (this.usingLdtkAuthoring) this.extendMasonry(layout);

    for (const pl of layout.placements) {
      const prevSpawn = this.lastPlayerSpawn;
      this.buildRoom(pl.level, pl.offsetX, pl.offsetY, pl.id);
      if (pl.roomIndex === 0 && this.lastPlayerSpawn && this.lastPlayerSpawn !== prevSpawn) {
        playerSpawn = { ...this.lastPlayerSpawn };
      }

      if (pl.roomIndex >= 0) {
        const meta = pl.level.roomMeta || {};
        const leftDoor = pl.leftDoor;
        let entryX = pl.offsetX + pl.width * 0.2;
        let entryFloorY = pl.offsetY + pl.height * 0.6;
        if (leftDoor) {
          entryX = pl.offsetX + leftDoor.px[0] + (leftDoor.width || 32) + 28;
          entryFloorY = pl.offsetY + leftDoor.px[1] + (leftDoor.height || 32);
        } else {
          const roomPortal = this.portalSpawns.find((p) => p.roomId === pl.id);
          if (roomPortal) {
            entryX = roomPortal.x;
            entryFloorY = roomPortal.floorY;
          }
        }
        this.roomEntries.push({
          id: pl.roomIndex === 0 ? "famine-start" : pl.id + ":entry",
          roomId: pl.id,
          template: pl.template,
          wing: pl.wing,
          roomIndex: pl.roomIndex,
          displayName: meta.displayName || pl.template,
          district: meta.district || "Outskirts of Famine",
          outdoor: !!meta.outdoor,
          isBoss: pl.template === "Level_4",
          hasShrine: !!meta.hasCheckpoint,
          minX: pl.offsetX,
          maxX: pl.offsetX + pl.width,
          minY: pl.offsetY,
          maxY: pl.offsetY + pl.height,
          x: entryX,
          floorY: entryFloorY,
          padRows:
            pl.level.blueprintDecor && pl.level.blueprintDecor.padRows !== undefined
              ? pl.level.blueprintDecor.padRows
              : 12,
          roomHeight: (pl.level.blueprintDecor && pl.level.blueprintDecor.roomHeight) || 24,
          traversalRoutes: (pl.level.blueprintDecor && pl.level.blueprintDecor.traversalRoutes) || null,
          collisionLayer: (pl.level.layerInstances && pl.level.layerInstances.find((l) => l.__identifier === "Collision")) || null,
        });
      }
    }

    if (typeof FamineRedesign !== "undefined") {
      FamineRedesign.applySeams(this);
    }

    if (this.isMap7) {
      const roof = layout.placements.find((pl) => pl.template === "Famine_MarketRoofwalk");
      for (const x of [roof.offsetX - 8, roof.offsetX + roof.width + 8]) {
        const wall = this.add.rectangle(x, roof.offsetY + roof.height / 2, 16, roof.height, 0x000000, 0);
        this.physics.add.existing(wall, true);
        wall.isPlatform = false;
        this.ground.add(wall);
      }
      for (const p of this.portalSpawns) {
        p.wing = (this.roomEntries.find((re) => re.roomId === p.roomId) || p).wing;
      }
    }

    let spawnWing = "main";
    const activeCpId = state && state.checkpointId;
    let spawnRoom = this.roomEntries[0] || null;
    if (activeCpId && activeCpId !== "famine-start") {
      const matchedCp =
        this.checkpointSpawns.find((cp) => cp.id === activeCpId) ||
        this.roomEntries.find((re) => re.roomIndex > 0 && re.id === activeCpId);
      if (matchedCp) {
        playerSpawn = { x: matchedCp.x, y: matchedCp.floorY - 50 };
        const matchedRoom = this.roomEntries.find(
          (re) => matchedCp.x >= re.minX && matchedCp.x <= re.maxX && matchedCp.floorY >= re.minY && matchedCp.floorY <= re.maxY,
        );
        if (matchedRoom) {
          spawnWing = matchedRoom.wing || "main";
          spawnRoom = matchedRoom;
        }
      }
    }
    this.currentWing = spawnWing;
    this.currentRoomEntry = spawnRoom;
    this.applyWingCameraBounds(spawnWing);
    const gb = layout.globalBounds;
    this.physics.world.setBounds(
      gb.minX,
      gb.minY,
      gb.maxX - gb.minX,
      gb.maxY - gb.minY,
    );
    return playerSpawn;
  }
  extendMasonry(layout) {
    const key = "famine_masonry_fill";
    const tile = 16;
    const size = 512;
    if (!this.textures.exists(key)) {
      const patch = this.textures.createCanvas(key, size, size);
      const ctx = patch.getContext();
      const sheet = this.textures.get("famine_shared_masonry");
      for (let y = 0; y < size / tile; y++) {
        for (let x = 0; x < size / tile; x++) {
          const v = (x * 13 + y * 19 + Math.floor(x / 5) * 7) % 12;
          const f = sheet.get(v < 8 ? v % 4 : 0);
          ctx.drawImage(f.source.image, f.cutX, f.cutY, tile, tile, x * tile, y * tile, tile, tile);
        }
      }
      patch.refresh();
    }
    const texture = this.textures.get(key);
    const edgeArt = typeof AreaArt !== "undefined" ? AreaArt.edgeFillTexture(this) : null;
    let edge = null;
    const fill = (left, top, right, bottom, kind = "deep") => {
      if (edge) {
        const cutX = kind === "wall" ? 0 : 256;
        for (let y = top; y < bottom; y += 512) {
          for (let x = left; x < right; x += 256) {
            const w = Math.min(256, right - x);
            const h = Math.min(512, bottom - y);
            const frame = kind + "_" + w + "x" + h;
            if (!edge.has(frame)) edge.add(frame, 0, cutX, 0, w, h);
            this.add.image(x, y, edge.key, frame).setOrigin(0).setDepth(5);
          }
        }
        return;
      }
      for (let y = top; y < bottom; y += size) {
        for (let x = left; x < right; x += size) {
          const w = Math.min(size, right - x);
          const h = Math.min(size, bottom - y);
          const frame = w + "x" + h;
          if (!texture.has(frame)) texture.add(frame, 0, 0, 0, w, h);
          this.add.image(x, y, key, frame).setOrigin(0).setDepth(5);
        }
      }
    };
    const runs = (count, isSolid, draw) => {
      for (let i = 0; i < count;) {
        if (!isSolid(i)) { i++; continue; }
        const start = i++;
        while (i < count && isSolid(i)) i++;
        draw(start * tile, i * tile);
      }
    };

    const cam = this.cameras.main;
    const minZoom = typeof EnvReviewMode === "undefined" ? cam.zoom : EnvReviewMode.MIN_ZOOM;
    const overscan = (view, span) => tile * (2 + Math.ceil(Math.max(0, view / minZoom - span) / tile));
    for (const { level, wing, offsetX: x, offsetY: y, width, height } of layout.placements) {
      if (!level.isLdtkAuthored) continue;
      const layer = level.layerInstances.find(l => l.__identifier === "Collision");
      if (!layer) continue;
      edge = edgeArt && AreaArt.areaOfTemplate(level.identifier) ? edgeArt : null;
      const { __cWid: cols, __cHei: rows, intGridCsv: cells } = layer;
      const bounds = layout.wingBounds[wing];
      const dx = SPAWN_CONFIG.cameraEdgeMarginPx + overscan(cam.width, bounds.maxX - bounds.minX);
      const dy = overscan(cam.height, bounds.maxY - bounds.minY);
      const openEnds = typeof AreaArt !== "undefined" && AreaArt.openEnds(level.identifier);
      const west = !openEnds && x === bounds.minX ? dx : 0;
      const east = !openEnds && x + width === bounds.maxX ? dx : 0;
      const right = x + width;
      const bottom = y + height;
      const westArt = west && typeof AreaArt !== "undefined" ? AreaArt.edgeWestKey(this, level.identifier) : null;
      if (westArt) this.add.image(x + 48, bottom + 32, westArt).setOrigin(1, 1).setDepth(5);
      if (west && !westArt) runs(rows, i => cells[i * cols] === 1, (a, b) => fill(x - west, y + a, x, y + b, "wall"));
      if (east) runs(rows, i => cells[(i + 1) * cols - 1] === 1, (a, b) => fill(right, y + a, right + east, y + b, "wall"));
      const cap = (row, top, base) => runs(cols, i => cells[row * cols + i] === 1, (a, b) => {
        if (westArt && a === 0 && row === 0) return;
        fill(x + a - (a === 0 ? west : 0), top, x + b + (b === width ? east : 0), base);
      });
      if (level.identifier !== "Famine_PilgrimsRefuge") cap(0, bounds.minY - dy, y);
      cap(rows - 1, bottom, bounds.maxY + dy);
    }
  }
  applyWingCameraBounds(wing) {
    const camMargin = SPAWN_CONFIG.cameraEdgeMarginPx;
    const wb = (this.wingBounds && (this.wingBounds[wing] || this.wingBounds.main)) || {
      minX: 0,
      minY: 0,
      maxX: 800,
      maxY: 800,
    };
    this.cameras.main.setBounds(
      wb.minX - camMargin,
      wb.minY,
      wb.maxX - wb.minX + camMargin * 2,
      wb.maxY - wb.minY,
    );
  }
  planRooms(ldtkData, state) {
    if (state.rooms && state.rooms.some((room) => room.template === "Famine_ShatteredBridge")) {
      state.rooms = null;
      state.checkpointId = "famine-start";
      state.flags = {};
      state.claimedRewards = {};
      state.visitedRooms = [];
    }
    const added = WorldGraph.MAP7.length - 1;
    if (state.rooms && state.rooms.length === added && state.rooms.every((r, i) => r.template === WorldGraph.MAP7[i][0])) {
      const [template, wing] = WorldGraph.MAP7[added];
      state.rooms.push({ id: "famine-room-" + added, template, wing });
      SaveManager.write();
    }
    const exists = (template) => ldtkData.levels.some((l) => l.identifier === template);
    if (state.rooms && state.rooms.every((room) => exists(room.template))) {
      return state.rooms.map((room) => room.template);
    }
    if (state.rooms) {
      console.warn("Saved rooms are missing from FAMINE.ldtk; regenerating the layout from the seed.");
      state.checkpointId = "famine-start";
    }
    const built = WorldGraph.buildCoreWorldPlan(ldtkData, state.seed);
    state.rooms = built.entries;
    SaveManager.write();
    return built.templates;
  }
  buildRoom(level, offsetX, offsetY, roomId = "") {
    const collisionLayer = level.layerInstances.find(
      (l) => l.__identifier === "Collision",
    );
    const spawnsLayer = level.layerInstances.find(
      (l) => l.__identifier === "Spawns",
    );
    const gridSize = 16;
    if (collisionLayer) {
      const cWidth = collisionLayer.__cWid;
      const cHeight = Math.floor(collisionLayer.intGridCsv.length / cWidth);
      const gridData = collisionLayer.intGridCsv;

      const visitedSolids = new Uint8Array(cWidth * cHeight);
      for (let row = 0; row < cHeight; row++) {
        for (let col = 0; col < cWidth; col++) {
          const idx = row * cWidth + col;
          if (gridData[idx] !== 1 || visitedSolids[idx]) continue;
          let colEnd = col + 1;
          while (
            colEnd < cWidth &&
            gridData[row * cWidth + colEnd] === 1 &&
            !visitedSolids[row * cWidth + colEnd]
          ) {
            colEnd++;
          }
          let rowEnd = row + 1;
          while (rowEnd < cHeight) {
            let fullRow = true;
            for (let cc = col; cc < colEnd; cc++) {
              const rIdx = rowEnd * cWidth + cc;
              if (gridData[rIdx] !== 1 || visitedSolids[rIdx]) {
                fullRow = false;
                break;
              }
            }
            if (!fullRow) break;
            rowEnd++;
          }
          for (let rr = row; rr < rowEnd; rr++) {
            for (let cc = col; cc < colEnd; cc++) {
              visitedSolids[rr * cWidth + cc] = 1;
            }
          }
          const w = gridSize * (colEnd - col);
          const h = gridSize * (rowEnd - row);
          const cx = offsetX + col * gridSize + w / 2;
          const cy = offsetY + row * gridSize + h / 2;
          const block = this.add.rectangle(cx, cy, w, h, 0x000000, 0);
          this.physics.add.existing(block, true);
          block.isPlatform = false;
          this.ground.add(block);
        }
      }

      const visitedRopes = new Set();
      for (let row = 0; row < cHeight; row++) {
        let col = 0;
        while (col < cWidth) {
          const i = row * cWidth + col;
          const val = gridData[i];

          if (val === 2) {
            let runEnd = col + 1;
            while (runEnd < cWidth && gridData[row * cWidth + runEnd] === 2) {
              runEnd++;
            }
            const runLen = runEnd - col;
            const w = gridSize * runLen;
            const h = gridSize;
            const cx = offsetX + col * gridSize + w / 2;
            const cy = offsetY + row * gridSize + h / 2;
            const block = this.add.rectangle(cx, cy, w, h, 0x000000, 0);
            this.physics.add.existing(block, true);
            block.body.checkCollision.up = true;
            block.body.checkCollision.down = false;
            block.body.checkCollision.left = false;
            block.body.checkCollision.right = false;
            block.isPlatform = true;
            this.ground.add(block);
            col = runEnd;
          } else if (val === 3 && !visitedRopes.has(i)) {
            let rowEnd = row + 1;
            while (rowEnd < cHeight && gridData[rowEnd * cWidth + col] === 3) {
              visitedRopes.add(rowEnd * cWidth + col);
              rowEnd++;
            }
            const runLen = rowEnd - row;
            const w = gridSize;
            const h = gridSize * runLen;
            const cx = offsetX + col * gridSize + w / 2;
            const cy = offsetY + row * gridSize + h / 2;
            const block = this.add.rectangle(cx, cy, w, h, 0x000000, 0);
            this.physics.add.existing(block, true);
            block.body.checkCollision.none = true;
            block.isRope = true;
            this.ground.add(block);
            col++;
          } else {
            col++;
          }
        }
      }
    }
    const roomW = level.pxWid || (collisionLayer ? collisionLayer.__cWid * 16 : 800);
    const roomH = level.pxHei || (collisionLayer ? collisionLayer.__cHei * 16 : 800);
    const useRedesignArt =
      typeof FamineRedesign !== "undefined" &&
      FamineRedesign.hasRoomArt(this, level.identifier);

    if (useRedesignArt) {
      FamineRedesign.attachRoomArt(this, level, offsetX, offsetY, roomId);
      if (level.blueprintDecor) {
        BiomeAtmosphere.renderWaterBasins(this, level.blueprintDecor, offsetX, offsetY);
      }
    } else if (level.isLdtkAuthored) {
      const layerTexMap = {
        Terrain: "famine_shared_masonry",
        Platforms: "famine_shared_platforms",
        Climbables: "famine_shared_climbables",
      };
      const layerMap = new Map((level.layerInstances || []).map((l) => [l.__identifier, l]));
      const blockoutRt = this.add.renderTexture(offsetX, offsetY, roomW, roomH).setOrigin(0, 0).setDepth(5);
      const stamp = this.make.image({ key: "famine_shared_masonry", frame: 0, add: false }).setOrigin(0.5, 0.5);

      blockoutRt.beginDraw();
      for (const layerName of ["Terrain", "Platforms", "Climbables"]) {
        const layer = layerMap.get(layerName);
        const texKey = layerTexMap[layerName];
        if (!layer || !texKey || !layer.gridTiles || !layer.gridTiles.length) continue;
        for (const tile of layer.gridTiles) {
          stamp.setTexture(texKey, tile.t);
          stamp.setFlip(tile.f === 1 || tile.f === 3, tile.f === 2 || tile.f === 3);
          stamp.setAlpha(tile.a !== undefined ? tile.a : 1);
          blockoutRt.batchDraw(stamp, tile.px[0] + 8, tile.px[1] + 8);
        }
      }
      blockoutRt.endDraw();
      stamp.destroy();
    } else {
      const useOptionATraversal = !!(level.blueprintDecor && level.blueprintDecor.useOptionATraversal);
      const propsTex = this.textures.exists("famine_props") ? this.textures.get("famine_props") : null;
      const archTex = this.textures.exists("famine_arch") ? this.textures.get("famine_arch") : null;
      const isStonePlatform = !!(level.blueprintDecor && level.blueprintDecor.platformStyle === "stone" && archTex && archTex.has("stone_ledge_left"));
      const colWid = collisionLayer ? collisionLayer.__cWid : 0;
      const colGrid = collisionLayer ? collisionLayer.intGridCsv : null;

      const tileRt = this.add.renderTexture(offsetX, offsetY, roomW, roomH).setOrigin(0, 0).setDepth(20);
      const travRt = this.add.renderTexture(offsetX, offsetY, roomW, roomH).setOrigin(0, 0).setDepth(5);
      const tileStamp = this.make.image({ key: "famine_tiles", frame: 0, add: false });
      const propStamp = propsTex ? this.make.image({ key: "famine_props", frame: "particle_dot", add: false }) : null;
      const stoneLedgeStamp = isStonePlatform ? this.make.image({ key: "famine_arch", frame: "stone_ledge_left", add: false }) : null;

      level.layerInstances.forEach((layer) => {
        if (layer.gridTiles && layer.gridTiles.length > 0) {
          let textureKey = level.tilesetKey || "famine_tiles";
          if (layer.__identifier === "Ledges") textureKey = "famine_ledges";
          if (layer.__identifier === "Ropes") textureKey = "famine_ropes";
          const isSolidLayer = layer.__identifier === "Tiles";
          const isModularTerrain = textureKey === "famine_terrain";
          const targetRt = isSolidLayer ? tileRt : travRt;
          targetRt.beginDraw();

          layer.gridTiles.forEach((tile) => {
            const lx = tile.px[0] + 8;
            const ly = tile.px[1] + 8;
            let drewOptionA = false;
            if (useOptionATraversal && propStamp && propsTex.has("ledge_left")) {
              if (isSolidLayer && !isModularTerrain && colGrid && colWid) {
                const tc = Math.floor(tile.px[0] / 16);
                const tr = Math.floor(tile.px[1] / 16);
                const isSolidHere = colGrid[tr * colWid + tc] === 1;
                const isAirAbove = tr > 0 && colGrid[(tr - 1) * colWid + tc] !== 1;
                const isAirBelow = tr + 1 < Math.floor(colGrid.length / colWid) && colGrid[(tr + 1) * colWid + tc] === 1;
                if (isSolidHere && isAirAbove && isAirBelow && (tile.t === 6 || tile.t === 7 || tile.t === 8)) {
                  propStamp.setFrame("floor_rim_" + (tc % 5));
                  propStamp.setFlip(false, false);
                  targetRt.batchDraw(propStamp, lx, ly);
                  drewOptionA = true;
                }
              } else if (layer.__identifier === "Ledges") {
                if (stoneLedgeStamp) {
                  if (tile.t <= 4) {
                    drewOptionA = true;
                  } else {
                    const smap = { 5: "stone_ledge_left", 9: "stone_ledge_right", 6: "stone_ledge_mid_0", 7: "stone_ledge_mid_1", 8: "stone_ledge_mid_0" };
                    const sfName = smap[tile.t] || "stone_ledge_mid_0";
                    stoneLedgeStamp.setFrame(sfName);
                    stoneLedgeStamp.setFlip(false, false);
                    targetRt.batchDraw(stoneLedgeStamp, lx, ly);
                    drewOptionA = true;
                  }
                } else {
                  const map = { 5: "ledge_left", 9: "ledge_right", 6: "ledge_mid_0", 7: "ledge_mid_1", 8: "ledge_mid_2", 0: "ledge_moss_0", 1: "ledge_moss_0", 2: "ledge_moss_1", 3: "ledge_moss_2", 4: "ledge_moss_1" };
                  const fName = map[tile.t];
                  if (fName) {
                    propStamp.setFrame(fName);
                    propStamp.setFlip(false, false);
                    targetRt.batchDraw(propStamp, lx, ly);
                    drewOptionA = true;
                  }
                }
              } else if (layer.__identifier === "Ropes") {
                propStamp.setFrame(tile.t === 0 ? "rope_0" : "rope_1");
                propStamp.setFlip(false, false);
                targetRt.batchDraw(propStamp, lx, ly);
                drewOptionA = true;
              }
            }
            if (!drewOptionA) {
              tileStamp.setTexture(textureKey, tile.t);
              tileStamp.setFlip(tile.f === 1 || tile.f === 3, tile.f === 2 || tile.f === 3);
              targetRt.batchDraw(tileStamp, lx, ly);
            }
          });
          targetRt.endDraw();
        }
      });
      tileStamp.destroy();
      if (propStamp) propStamp.destroy();
      if (stoneLedgeStamp) stoneLedgeStamp.destroy();
      if (level.blueprintDecor) {
        BiomeAtmosphere.renderRoomDecor(this, level.blueprintDecor, offsetX, offsetY, roomW, roomH);
      }
    }
    if (level.blueprintDecor) {
      const padRows = level.blueprintDecor.padRows || 0;
      for (const act of level.blueprintDecor.activities || []) {
        const enriched = {
          ...act,
          roomId: roomId || level.identifier,
          template: level.identifier,
          x: offsetX + act.col * 16 + 8,
          floorY: offsetY + (padRows + act.row) * 16,
          offsetX,
          offsetY,
          padRows,
          roomW,
          roomH,
        };
        if (act.kind === "miniboss") {
          this.minibossSpawns.push(enriched);
        } else if (act.kind === "boss") {
          this.bossSpawns.push(enriched);
        } else {
          this.activitySpawns.push(enriched);
        }
      }
    }
    if (spawnsLayer) {
      spawnsLayer.entityInstances.forEach((ent) => {
        const spawnX = offsetX + ent.px[0] + ent.width / 2;
        const spawnY = offsetY + (ent.px[1] + ent.height) - 50;
        if (ent.__identifier === "PlayerStart") {
          this.lastPlayerSpawn = { x: spawnX, y: spawnY };
        } else if (ent.__identifier === "Rat") {
          this.ratSpawns.push({ x: spawnX, y: spawnY });
        } else if (ent.__identifier === "HollowArcher") {
          this.archerSpawns.push({ x: spawnX, y: spawnY });
        } else if (ent.__identifier === "Starved") {
          this.starvedSpawns.push({ x: spawnX, y: spawnY });
        } else if (ent.__identifier === "CarrionCrow") {
          this.crowSpawns.push({ x: spawnX, y: offsetY + ent.px[1] + ent.height / 2 });
        } else if (ent.__identifier === "RotCarrier") {
          this.rotSpawns.push({ x: spawnX, y: spawnY });
        } else if (ent.__identifier === "GutCrawler") {
          this.crawlerSpawns.push({ x: spawnX, y: spawnY });
        } else if (ent.__identifier === "Checkpoint") {
          const cpId = (roomId || level.identifier) + ":" + (ent.iid || "cp");
          this.checkpointSpawns.push({
            id: cpId,
            x: offsetX + ent.px[0] + ent.width / 2,
            floorY: offsetY + ent.px[1] + ent.height,
          });
        } else if (ent.__identifier === "BranchPortal") {
          const gf = (n, d) => {
            const f = ent.fieldInstances.find((fi) => fi.__identifier === n);
            return f && f.__value !== undefined ? f.__value : d;
          };
          this.portalSpawns.push({
            portalId: gf("portalId", ""),
            targetRoom: gf("targetRoom", ""),
            targetPortal: gf("targetPortal", ""),
            direction: gf("direction", "up"),
            label: gf("label", "Passage"),
            requiredFlag: gf("requiredFlag", "") || null,
            roomId: roomId || level.identifier,
            template: level.identifier,
            wing: (level.roomMeta && level.roomMeta.wing) || "main",
            x: offsetX + ent.px[0] + ent.width / 2,
            floorY: offsetY + ent.px[1] + ent.height,
          });
        }
      });
    }
  }
  setupCheckpoints() {
    if (!this.checkpointSpawns || !this.checkpointSpawns.length || !this.textures.exists("famine_props")) return;
    const activeCpId = SaveManager.chapterState() ? SaveManager.chapterState().checkpointId : "famine-start";
    this.checkpoints = this.checkpointSpawns.map((cpData) => {
      const st = SaveManager.chapterState();
      if (st && activeCpId === cpData.id) (st.flags = st.flags || {})["shrine_lit:" + cpData.id] = true;
      const lit = SaveManager.getFlag("shrine_lit:" + cpData.id);
      const sprite = this.add
        .image(cpData.x, cpData.floorY, "famine_props", lit ? "checkpoint_lit" : "checkpoint_unlit")
        .setOrigin(0.5, 1)
        .setDepth(9.7);
      const halo = this.add
        .image(cpData.x, cpData.floorY - 36, "famine_props", "glow_teal")
        .setDepth(9.6)

        .setScale(1.1)
        .setAlpha(lit ? 0.34 : 0)
        .setVisible(lit)
        .setBlendMode(Phaser.BlendModes.ADD);
      if (lit && this.lightHalos) {
        this.lightHalos.push({ sprite: halo, baseAlpha: 0.34, amp: 0.06, baseScale: 1.1, phase: cpData.x * 0.02 });
      }
      return {
        id: cpData.id,
        x: cpData.x,
        floorY: cpData.floorY,
        sprite,
        halo,
        lit,
        lastTriggerAt: -Infinity,
      };
    });
  }
  updateShrines(wantsInteract) {
    const body = this.player && this.player.body;
    const blocked = !body || this.isDead || this.isSpawning || this.isPortalTransitioning ||
      (this.parryDeath && this.parryDeath.isActive());
    const cp = !blocked && (this.checkpoints || []).find((c) =>
      Math.abs(body.center.x - c.x) <= 24 && body.bottom >= c.floorY - 40 && body.bottom <= c.floorY + 8);
    if (!cp) {
      if (this.shrinePrompt && this.shrinePrompt.scene) this.shrinePrompt.setVisible(false);
      return false;
    }
    const texKey = this.getPortalPromptTexture(cp.lit ? "Rest" : "Light Shrine");
    if (!this.shrinePrompt || !this.shrinePrompt.scene) {
      this.shrinePrompt = this.add.image(0, 0, texKey).setDepth(36).setScale(0.8);
    } else if (this.shrinePrompt.texture.key !== texKey) {
      this.shrinePrompt.setTexture(texKey);
    }
    this.shrinePrompt.setPosition(cp.x, cp.floorY - 72).setVisible(true);
    if (!wantsInteract) return false;
    this.shrinePrompt.setVisible(false);
    if (cp.lit) this.activateCheckpoint(cp);
    else this.lightShrine(cp);
    return true;
  }
  lightShrine(cp) {
    cp.lit = true;
    SaveManager.setFlag("shrine_lit:" + cp.id, true);
    cp.sprite.setFrame("checkpoint_lit");
    cp.halo.setVisible(true).setAlpha(0.34);
    if (this.lightHalos) {
      this.lightHalos.push({ sprite: cp.halo, baseAlpha: 0.34, amp: 0.06, baseScale: 1.1, phase: cp.x * 0.02 });
    }
    WorldMapHUD.showConquered(this, "shrine_lit");
    Sfx.play(this, "shrine_activate", 0.72);
  }
  activateCheckpoint(cp) {
    if (!cp || !cp.lit || this.isDead || this.isSpawning) return;
    if (this.parryDeath && this.parryDeath.isActive()) return;
    const now = this.time.now;
    if (now - cp.lastTriggerAt < 1200) return;
    const st = SaveManager.chapterState();
    cp.lastTriggerAt = now;

    this.player.setData("hp", this.player.getData("maxHp"));
    this.player.setData("stamina", this.player.getData("maxStamina"));
    this.player.setData("staminaRegenDelayUntil", 0);
    if (this.hpDelayTween) this.hpDelayTween.stop();
    if (this.stamDelayTween) this.stamDelayTween.stop();
    if (this.hudDelay) this.hudDelay.displayWidth = this.HUD_MAX_WIDTH;
    if (this.hudStamDelay) this.hudStamDelay.displayWidth = this.HUD_MAX_WIDTH;

    if (st) st.checkpointId = cp.id;
    SaveManager.rest();
    this.spawnCommonEnemies();
    Sfx.play(this, "shrine_activate", 0.72);
  }
  setupBranchPortals() {
    this.branchPortals = [];
    if (!this.portalSpawns || !this.portalSpawns.length || !this.textures.exists("famine_props")) return;
    const byPortalId = {};
    for (const p of this.portalSpawns) {
      if (p.portalId) byPortalId[p.portalId] = p;
    }
    const hasArchTex = this.textures.exists("famine_arch");
    for (const p of this.portalSpawns) {
      const target = byPortalId[p.targetPortal];
      if (!target) continue;
      let sprite;
      if (p.portalId === "market_down" && hasArchTex && this.textures.get("famine_arch").has("crypt_drain_arch")) {
        sprite = this.add.image(p.x, p.floorY, "famine_arch", "crypt_drain_arch").setOrigin(0.5, 1).setDepth(3);
      } else {
        const frameName = p.direction === "down" ? "branch_archway_down" : "branch_archway_up";
        sprite = this.add.image(p.x, p.floorY, "famine_props", frameName).setOrigin(0.5, 1).setDepth(3);
      }
      const halo = this.add
        .image(p.x, p.floorY - 36, "famine_props", "glow_teal")
        .setDepth(4)
        .setScale(0.75)
        .setAlpha(0.28)
        .setBlendMode(Phaser.BlendModes.ADD);
      const hideStamp = !this.isMap7 && typeof FamineRedesign !== "undefined" && FamineRedesign.shouldHidePortalStamp(this, p.portalId);
      const paintedDoor = p.portalId === "market_return_dest" && typeof AreaArt !== "undefined" && AreaArt.has("FAMINE_STARVATION_MARKET", "DRESSING.png");
      if (paintedDoor) {
        sprite.setVisible(false);
        const d = ELEVATOR_ART.blightwardDoor;
        this.add.image(p.x + d.dx, p.floorY + d.dy, "blightward_door").setOrigin(0.5, 1).setDepth(d.depth);
      }
      const bakedDoor = p.portalId === "market_return_src" && typeof AreaArt !== "undefined" && AreaArt.has("FAMINE_MARKET_ROOFWALK", "DRESSING.png");
      if (hideStamp || paintedDoor || bakedDoor) {
        sprite.setVisible(false);
        halo.setVisible(false);
      } else if (this.lightHalos) {
        this.lightHalos.push({ sprite: halo, baseAlpha: 0.28, amp: 0.08, baseScale: 0.75, phase: p.x * 0.02 });
      }
      this.branchPortals.push({
        ...p,
        target,
        sprite,
        halo,
        rect: new Phaser.Geom.Rectangle(p.x - 22, p.floorY - 58, 44, 58),
      });
    }
  }
  getPortalPromptTexture(text) {
    const key = "portal_prompt_" + text;
    return UITheme.cardKey(this, key, { title: text, minWidth: 60, maxWidth: 420 });
  }
  updateBranchPortals(wantsActivate) {
    this.activePortal = null;
    if (!this.branchPortals || !this.branchPortals.length || !this.player || !this.player.body) return;
    if (this.isPortalTransitioning) return;
    for (const bp of this.branchPortals) {
      if (Phaser.Geom.Intersects.RectangleToRectangle(this.player.body, bp.rect)) {
        this.activePortal = bp;
        break;
      }
    }
    if (this.activePortal) {
      const locked = !!(this.activePortal.requiredFlag && !SaveManager.getFlag(this.activePortal.requiredFlag));
      const label = locked ? "Locked Passage" : this.activePortal.label;
      const texKey = this.getPortalPromptTexture(label);
      if (!this.portalPrompt || !this.portalPrompt.scene) {
        this.portalPrompt = this.add.image(0, 0, texKey).setDepth(35).setScale(0.8);
      } else if (this.portalPrompt.texture.key !== texKey) {
        this.portalPrompt.setTexture(texKey);
      }
      this.portalPrompt.setPosition(this.activePortal.x, this.activePortal.floorY - 72).setVisible(true);
      if (wantsActivate) {
        if (locked) {
          Sfx.play(this, "gate_locked", 0.72);
        } else {
          this.useBranchPortal(this.activePortal);
        }
      }
    } else if (this.portalPrompt && this.portalPrompt.scene) {
      this.portalPrompt.setVisible(false);
    }
  }
  useBranchPortal(portal) {
    if (!portal || !portal.target || this.isPortalTransitioning || this.isDead || this.isSpawning) return;
    this.interactQueued = false;
    const dst = portal.target;
    Sfx.play(this, "roll_cloth", 0.72);
    this.player.body.reset(dst.x, dst.floorY - 50);
    this.player.setVelocity(0, 0);
    this.currentWing = dst.wing || "main";
    this.applyWingCameraBounds(this.currentWing);
    this.cameras.main.centerOn(dst.x, dst.floorY - 40);
    this.updateRoomEntryCheckpoint();
    if (typeof Sfx !== "undefined") Sfx.play(this, "portal_enter", 0.78);
    this.isPortalTransitioning = true;
    this.time.delayedCall(180, () => { this.isPortalTransitioning = false; });
  }
  updateRoomEntryCheckpoint() {
    if (!this.roomEntries || !this.roomEntries.length || !this.player || !this.player.body) return;
    if (this.isDead || this.isSpawning || this.isPortalTransitioning) return;
    if (this.parryDeath && this.parryDeath.isActive()) return;
    const st = SaveManager.chapterState();
    if (!st) return;
    const px = this.player.body.center.x;
    const py = this.player.body.bottom;
    let activeEntry = null;
    for (let i = 0; i < this.roomEntries.length; i++) {
      const entry = this.roomEntries[i];
      if (px >= entry.minX + 8 && px <= entry.maxX - 8 && py >= entry.minY && py <= entry.maxY + 16) {
        activeEntry = entry;
        break;
      }
    }
    if (!activeEntry) return;
    if (activeEntry.wing && activeEntry.wing !== this.currentWing) {
      this.currentWing = activeEntry.wing;
      this.applyWingCameraBounds(this.currentWing);
    }
    const prevRoomId = this.currentRoomEntry ? this.currentRoomEntry.roomId : null;
    this.currentRoomEntry = activeEntry;
    if (prevRoomId !== activeEntry.roomId) {
      if (typeof WorldMapHUD !== "undefined") WorldMapHUD.onRoomChanged(this, activeEntry);
      if (typeof AudioDirector !== "undefined") AudioDirector.enter(this);
    }
    if (activeEntry.roomIndex === 0 || this.isMap7) return;
    const shrineInSameRoom =
      st.checkpointId &&
      activeEntry.roomId &&
      st.checkpointId.startsWith(activeEntry.roomId + ":") &&
      st.checkpointId !== activeEntry.id;
    if (shrineInSameRoom) return;
    if (st.checkpointId !== activeEntry.id) {
      st.checkpointId = activeEntry.id;
      SaveManager.write();
    }
  }
  spawnCommonEnemies() {
    if (typeof EnvReviewMode !== "undefined" && !EnvReviewMode.isCombatEnabled()) return;
    const alive = new Set(this.getEnemySprites().filter((e) => e.getData("hp") > 0).map((e) => e.getData("spawnId")));
    const fill = (kind, spawns, create) => spawns.forEach((spawn) => {
      const id = kind + ":" + spawn.x + "," + spawn.y;
      if (alive.has(id) || SaveManager.isSlain(id)) return;
      create(spawn).setData("spawnId", id);
    });
    fill("rat", this.ratSpawns.length ? this.ratSpawns : [{ x: 600, y: 300 }], (s) => this.spawnRat(s.x, s.y, true));
    if (SHOWCASE_CONFIG.hollowArcher) fill("archer", this.archerSpawns, (s) => HollowArcher.spawn(this, s.x, s.y));
    if (SHOWCASE_CONFIG.starved) fill("starved", this.starvedSpawns, (s) => Starved.spawn(this, s.x, s.y));
    if (SHOWCASE_CONFIG.carrionCrow) fill("crow", this.crowSpawns, (s) => CarrionCrow.spawn(this, s.x, s.y));
    if (SHOWCASE_CONFIG.rotCarrier) fill("rot_carrier", this.rotSpawns, (s) => RotCarrier.spawn(this, s.x, s.y));
    if (SHOWCASE_CONFIG.gutCrawler) fill("gut_crawler", this.crawlerSpawns, (s) => GutCrawler.spawn(this, s.x, s.y));
  }
  spawnRat(x, y, faceRight) {
    if (!this.rats) this.rats = this.add.group();
    const rat = this.physics.add.sprite(x, y, "rat_walk");
    rat.setDepth(10);
    rat.setScale(1);
    rat.setData("baseSize", { w: 25, h: 10 });
    rat.setData("baseOffset", { x: 45, y: 90 });
    rat.body.setSize(25, 10);
    rat.body.setOffset(45, 90);
    rat.setCollideWorldBounds(true);
    this.physics.add.collider(rat, this.ground);
    rat.anims.play("rat_walk", true);
    if (faceRight) {
      rat.setVelocityX(50);
      rat.setFlipX(false);
    } else {
      rat.setVelocityX(-50);
      rat.setFlipX(true);
    }
    rat.setData("hp", 1);
    rat.setData("deathAnim", "rat_death");
    rat.setData("state", "patrol");
    rat.setData("visionRange", 300);
    rat.setData("attackRange", 50);
    rat.setData("attackCooldown", 2000);
    rat.setData("lastAttackTime", 0);
    rat.setData("recoverTime", 500);
    rat.on("animationcomplete", (anim) => {
      if (anim.key === "rat_attack" && rat.getData("hp") > 0) {
        rat.setData("state", "recover");
        rat.setData("recoverUntil", this.time.now + rat.getData("recoverTime"));
        rat.setData("lastAttackTime", this.time.now);
        rat.setVelocityX(0);
        rat.anims.stop();
        rat.setTexture("rat_walk", 0);
      }
    });
    this.physics.add.overlap(this.attackHitbox, rat, (hitbox, ratHit) => {
      if (
        !this.hasWallBetween(
          this.player.body.center.x,
          this.player.body.center.y,
          ratHit.body.center.x,
          ratHit.body.center.y,
        )
      ) {
        this.damageEnemy(ratHit, this.SWORD_DAMAGE);
      }
    });
    this.physics.add.overlap(this.player, rat, (player, ratHit) => {
      if (
        ratHit.getData("hp") > 0 &&
        ratHit.getData("state") === "attack" &&
        ratHit.getData("hitStrike") !== ratHit.getData("strike") &&
        !this.isPlayerInvulnerable()
      ) {
        ratHit.setData("hitStrike", ratHit.getData("strike"));
        if (this.hurtPlayer(20, player.x < ratHit.x ? -1 : 1, ratHit)) {
          ratHit.setData("ignorePlayerUntil", this.time.now + 1000);
        }
      }
    });
    this.rats.add(rat);
    return rat;
  }
  isPlayerInvulnerable() {
    return (
      this.devGodMode ||
      this.isDead ||
      this.isSpawning ||
      (this.parryDeath && this.parryDeath.isActive()) ||
      this.player.getData("isRollInvulnerable") ||
      this.time.now < (this.player.getData("hitInvulnerableUntil") || 0)
    );
  }
  hurtPlayer(amount, knockbackDirection, source = null) {
    if (this.devGodMode) return true;
    const player = this.player;
    const guard = Guard.intercept(this, knockbackDirection, source);
    if (guard === "parry") return true;
    this.takeDamage(guard === "block" ? Guard.blockedHpDamage(amount) : amount, source);
    if (this.isDead || (this.parryDeath && this.parryDeath.isActive())) return false;
    if (guard === "block") {
      Guard.payBlock(this, amount);
      Sfx.playVaried(this, "block_thud", 0.78, 90, 60);
      player.setData("hitInvulnerableUntil", this.time.now + GUARD_CONFIG.blockInvulnerableMs);
      return true;
    }
    Sfx.play(this, "player_hurt", 0.8);
    if (!this.isAttacking && !this.isRolling) player.anims.play("hurt", true);
    player.setData("hitInvulnerableUntil", this.time.now + 1000);
    player.setData("knockbackUntil", this.time.now + 200);
    player.setData("isClimbing", false);
    this.cancelAfterClimb();
    player.setData("isVaulting", false);
    player.body.allowGravity = true;
    const body = player.body;
    const probeX = body.center.x + knockbackDirection * (body.halfWidth + 30);
    const wallBehind = this.hasWallBetween(body.center.x, body.center.y, probeX, body.center.y);
    player.setVelocity(wallBehind ? 0 : knockbackDirection * HURT_CONFIG.knockbackX, -HURT_CONFIG.knockbackUp);
    return true;
  }
  cancelAfterClimb() {
    if (this.vaultTween) {
      this.vaultTween.stop();
      this.vaultTween = null;
    }
    this.clearVaultAnimWait();
    if (this.player && this.player.anims && this.player.anims.isPaused) this.player.anims.resume();
  }
  cancelVaultOnInput(time, mouseAttack) {
    const k = this.keys;
    const c = this.cursors;
    const now = {
      left: k.a.isDown || c.left.isDown,
      right: k.d.isDown || c.right.isDown,
      up: k.w.isDown || c.up.isDown,
      down: k.s.isDown || c.down.isDown,
      guard: this.input.activePointer.rightButtonDown() || this.keys.guardAlt.isDown,
    };
    const was = this.vaultKeys || now;
    this.vaultKeys = now;
    const p = this.player;
    if (!p.getData("isVaulting") || !this.vaultInfo) return;
    const pressed = (key) => now[key] && !was[key];
    const goingDown = p.getData("isVaultingDown") === true;
    const stamina = p.getData("stamina");
    const jump = time <= this.jumpBufferedUntil;
    const roll = time <= this.rollBufferedUntil && stamina >= this.STAMINA_COST_ROLL;
    const attack = stamina >= this.STAMINA_COST_ATTACK &&
      (k.attack.isDown || (mouseAttack && !this.ignorePointerUntilUp) || time <= this.attackBufferedUntil);
    const reverse = pressed(goingDown ? "up" : "down");
    if (!(jump || roll || attack || reverse || pressed("left") || pressed("right") || pressed("guard"))) return;

    const { ledgeTop, ropeTop, ropeX } = this.vaultInfo;
    this.cancelAfterClimb();
    p.setData("isVaulting", false);
    p.setData("isVaultingDown", false);
    p.body.allowGravity = true;
    p.setVelocity(0, 0);
    const soles = p.y + 50;
    const onRope = soles > ropeTop + 0.5;
    this.vaultGraceUntil = onRope || jump ? 0 : this.time.now + 150;
    if (!onRope && soles > ledgeTop) p.body.reset(p.x, ledgeTop - 50);
    p.setData("isClimbing", roll || (onRope && reverse));
    if (!reverse) p.setData("ropeRegrabBlockX", ropeX);
    if (jump) {
      this.jumpBufferedUntil = -Infinity;
      this.lastOnGroundAt = -Infinity;
      p.setData("isClimbing", false);
      p.setData("canDoubleJump", true);
      p.setVelocityY(this.JUMP_VELOCITY_SINGLE);
      Sfx.playVaried(this, "jump_whoosh", 0.55, 100, 90);
    }
  }
  clearVaultAnimWait() {
    if (this.vaultTimer) {
      this.vaultTimer.remove(false);
      this.vaultTimer = null;
    }
    if (this.vaultEnd) {
      this.player.off(this.vaultEnd.event, this.vaultEnd.fn);
      this.vaultEnd = null;
    }
  }
  playVaultAnim(key, done) {
    this.clearVaultAnimWait();
    const event = "animationcomplete-" + key;
    const fn = () => {
      this.clearVaultAnimWait();
      done();
    };
    this.vaultEnd = { event, fn };
    this.player.once(event, fn);
    this.vaultTimer = this.time.delayedCall(animMs(this, key) + 400, fn);
    this.player.anims.play(key);
  }
  tweenVault(y, done, duration = animMs(this, "stand"), ease = "Sine.easeInOut") {
    this.vaultTween = this.tweens.add({
      targets: this.player,
      y,
      duration,
      ease,
      onComplete: () => {
        this.vaultTween = null;
        done();
      },
    });
  }
  createAnimOnce(config) {
    if (!this.anims.exists(config.key)) this.anims.create(config);
  }
  setHitboxDebug(on) {
    this.hitboxDebugOn = on;
    this.physics.world.drawDebug = on;
    if (!on) this.physics.world.debugGraphic.clear();
    if (this.attackHitbox) this.attackHitbox.setVisible(on);
  }
  clearInputBuffers() {
    this.jumpBufferedUntil = -Infinity;
    this.attackBufferedUntil = -Infinity;
    this.rollBufferedUntil = -Infinity;
    this.mousePressed = false;
    this.comboQueued = false;
  }
  startSwing(key) {
    if (this.player.getData("stamina") < this.STAMINA_COST_ATTACK) return false;
    if (this.attackEndTimer) this.attackEndTimer.remove();
    this.attackBufferedUntil = -Infinity;
    this.comboQueued = false;
    this.isAttacking = true;
    this.strikeId++;
    this.consumeStamina(this.STAMINA_COST_ATTACK);
    this.player.anims.play(key, true);
    Sfx.playVaried(this, "sword_whoosh", 0.72, 120, 90);
    return true;
  }
  clearHitstop() {
    this.hitstopRemaining = 0;
    if (this.isInHitstop) {
      this.isInHitstop = false;
      if (this.physics && this.physics.world && !this.isDead && !(this.parryDeath && this.parryDeath.isActive())) {
        this.physics.world.resume();
      }
    }
  }
  triggerHitstop(ms) {
    if (this.isDead || this.isSpawning || (this.parryDeath && this.parryDeath.isActive())) return;
    this.hitstopRemaining = Math.max(this.hitstopRemaining || 0, ms);
    if (!this.isInHitstop && this.physics && this.physics.world && !this.physics.world.isPaused) {
      this.isInHitstop = true;
      this.physics.world.pause();
    }
  }
  shakeCamera(duration, intensity) {
    try {
      if (typeof SoulsSettings !== "undefined" && SoulsSettings.load().reducedMotion) return;
    } catch {}
    if (this.cameras && this.cameras.main) {
      this.cameras.main.shake(duration, intensity);
    }
  }
  damageEnemy(enemy, amount, hitKey = this.strikeId) {
    if (enemy.getData("hp") <= 0 || enemy.getData("lastHitStrike") === hitKey) return;
    enemy.setData("lastHitStrike", hitKey);
    const hp = Math.max(0, enemy.getData("hp") - amount);
    enemy.setData("hp", hp);
    const hitDir = enemy.x < this.player.x ? -1 : 1;
    Sfx.playVaried(this, "enemy_hit", hp === 0 ? 0.96 : 0.85, 110, 40);
    this.triggerHitstop(hp === 0 ? (FEEL_CONFIG.hitstopHeavyMs || 65) : FEEL_CONFIG.hitstopLightMs);
    this.shakeCamera(hp === 0 ? 90 : 65, hp === 0 ? (FEEL_CONFIG.shakeHeavyIntensity || 0.004) : FEEL_CONFIG.shakeLightIntensity);
    const baseScale = enemy.getData("baseScale") || 1;
    const baseTint = enemy.getData("baseTint") || null;
    if (enemy.getData("kind") === "boss") {
      HollowKingBoss.onDamaged(this, enemy, hp);
      return;
    }
    const kind = enemy.getData("kind");
    if (kind !== "miniboss") {
      if (enemy.__hitTween) {
        enemy.__hitTween.stop();
        enemy.setScale(baseScale, baseScale);
      }
      enemy.__hitTween = this.tweens.add({
        targets: enemy,
        scaleX: baseScale * (hp === 0 ? 1.12 : 0.88),
        scaleY: baseScale * (hp === 0 ? 0.9 : 1.0),
        duration: 55,
        yoyo: true,
        ease: "Back.easeOut",
        onComplete: () => {
          if (enemy.active) enemy.setScale(baseScale, baseScale);
        },
      });
    }
    if (kind === "archer") {
      HollowArcher.onDamaged(this, enemy, hp);
    } else if (kind === "rot_carrier") {
      RotCarrier.onDamaged(this, enemy, hp, hitDir);
    } else if (kind === "starved") {
      Starved.onDamaged(this, enemy, hp, hitDir);
    } else if (kind === "gut_crawler") {
      GutCrawler.onDamaged(this, enemy, hp, hitDir);
    } else if (kind === "crow") {
      CarrionCrow.onDamaged(this, enemy, hp, hitDir);
    } else if (kind === "miniboss" && typeof MinibossSystem !== "undefined") {
      MinibossSystem.onDamaged(this, enemy, hp);
    } else if (hp > 0 && enemy.body && enemy.getData("state") !== "stunned") {
      enemy.setDragX(650);
      enemy.setVelocityX(hitDir * 68);
    }
    if (hp > 0) {
      enemy.setTintFill(0xffffff);
      this.time.delayedCall(80, () => {
        if (!enemy.active) return;
        if (baseTint) enemy.setTint(baseTint);
        else enemy.clearTint();
      });
      return;
    }
    SaveManager.markSlain(enemy.getData("spawnId"));
    const mbRef = enemy.getData("mbRef");
    if (kind === "miniboss" && mbRef && mbRef.rig === "knight") return;
    enemy.setVelocityX(0);
    if (enemy.setAngle) enemy.setAngle(0);
    const deathAnim = enemy.getData("deathAnim");
    if (deathAnim) {
      enemy.setTintFill(0xffffff);
      this.time.delayedCall(80, () => enemy.active && enemy.clearTint());
      enemy.anims.play(deathAnim);
      Sfx.play(this, "body_thud", 0.7);
      enemy.once("animationcomplete", () => {
        this.tweens.add({ targets: enemy, alpha: 0, delay: 500, duration: 500, onComplete: () => enemy.destroy() });
      });
      return;
    }
    enemy.setTint(0xff0000);
    this.time.delayedCall(200, () => enemy.destroy());
  }
  die({ knightDown = false } = {}) {
    if (this.isDead) return;
    this.cancelAfterClimb();
    this.clearHitstop();
    this.clearInputBuffers();
    if (typeof AudioDirector !== "undefined") AudioDirector.duck(0.2);
    this.isDead = true;
    SaveManager.clearSlain();
    this.isAttacking = false;
    this.isRolling = false;
    this.attackHitbox.body.enable = false;
    this.physics.pause();
    const p = this.player;
    p.clearTint();
    p.setAngle(0);
    p.setAlpha(1);
    const toYouDied = () => this.fadeDimToBlack(() =>
      this.scene.launch("DeathScene", { facingLeft: this.player.flipX }));
    if (knightDown) {
      toYouDied();
      return;
    }
    this.shakeCamera(200, 0.004);
    this.playCollapse(toYouDied);
  }
  startDeathDim() {
    if (this.deathDim) return;
    const p = this.player;
    this.deathDim = this.add.rectangle(p.x, p.y, 20000, 20000, 0x000000).setDepth(DEATH_CONFIG.dimDepth).setAlpha(0);
    p.setDepth(DEATH_CONFIG.dimDepth + 1);
    this.deathDimTween = this.tweenDim(this.deathDim, DEATH_CONFIG.dimAlpha, DEATH_CONFIG.dimMs);
  }
  tweenDim(dim, alpha, duration, onComplete) {
    return this.tweens.add({
      targets: dim, alpha, duration, onComplete,
      onUpdate: () => this.setHudDim(dim.alpha),
    });
  }
  setHudDim(amount) {
    const v = Math.round(255 * (1 - amount));
    const bossParts = [this._hkHud, this._minibossHud]
      .flatMap((hud) => (hud && hud.container.scene ? hud.container.list : []));
    [this.hudBar, this.hudDelay, this.hudStamDelay, this.hudHp, this.hudStamina, ...bossParts].forEach((o) => {
      if (!o) return;
      if (!o.setTint) {
        if (o.litColor === undefined) o.litColor = o.fillColor;
        const c = Phaser.Display.Color.IntegerToRGB(o.litColor);
        const k = v / 255;
        o.setFillStyle(Phaser.Display.Color.GetColor(c.r * k, c.g * k, c.b * k));
      } else if (amount <= 0) o.clearTint();
      else o.setTint(Phaser.Display.Color.GetColor(v, v, v));
    });
  }
  fadeDimToBlack(onBlack) {
    this.startDeathDim();
    const dim = this.deathDim;
    const toBlack = () => this.tweenDim(dim, 1, DEATH_CONFIG.toBlackMs, onBlack);
    if (this.deathDimTween && this.deathDimTween.isPlaying()) this.deathDimTween.once("complete", toBlack);
    else toBlack();
  }
  replaceDimWithCrack() {
    if (this.deathDimTween) this.deathDimTween.stop();
    if (this.deathDim) this.deathDim.destroy();
    this.deathDim = null;
    if (this.deathCrack) return;
    const v = this.viewport;
    this.deathCrack = this.add.image(v.x + v.w / 2, v.y + v.h / 2, "death_crack")
      .setScrollFactor(0).setDisplaySize(v.w, v.h).setDepth(DEATH_CONFIG.dimDepth);
    this.deathCrack.steady = true;
    this.player.setDepth(DEATH_CONFIG.dimDepth + 1);
    this.setHudDim(DEATH_CONFIG.dimAlpha);
  }
  clearDeathDimNow() {
    if (this.deathDimTween) this.deathDimTween.stop();
    [this.deathDim, this.deathCrack].forEach((o) => o && o.destroy());
    this.deathDim = null;
    this.deathCrack = null;
    this.setHudDim(0);
    this.player.setDepth(10);
  }
  playCollapse(onDown) {
    const p = this.player;
    p.anims.stop();
    p.anims.play("hurt");
    p.anims.chain("down");
    const onComplete = (anim) => {
      if (anim.key === "hurt") this.startDeathDim();
      if (anim.key !== "down") return;
      p.off("animationcomplete", onComplete);
      if (onDown) onDown();
    };
    p.on("animationcomplete", onComplete);
    this.events.once("shutdown", () => p.off("animationcomplete", onComplete));
  }
  debugInstantDeath() {
    if (this.isSpawning || this.isDead || (this.parryDeath && this.parryDeath.isActive()) || !this.sys.isActive()) return;
    if (SaveManager.campaign) SaveManager.campaign.parryDeathUsed = false;
    this.player.setData("hitInvulnerableUntil", 0);
    this.takeDamage(this.player.getData("hp"));
  }
  requestPause() {
    if (this.pauseRequested || this.isDead) return false;
    this.pauseRequested = true;
    this.scene.launch("PauseScene");
    this.scene.pause();
    return true;
  }
  restartFromCheckpoint({ afterDeath = false } = {}) {
    this.scene.stop("PauseScene");
    if (!afterDeath) this.scene.stop("DeathScene");
    this.scene.restart({ respawn: afterDeath });
  }
  takeDamage(amount, source = null) {
    if (this.devGodMode || this.player.getData("hp") <= 0) return;
    const currentHp = this.player.getData("hp");
    const newHp = Math.max(0, currentHp - amount);
    this.player.setData("hp", newHp);
    if (this.hpDelayTween) {
      this.hpDelayTween.stop();
    }
    this.hudDelay.displayWidth =
      (currentHp / this.player.getData("maxHp")) * this.HUD_MAX_WIDTH;
    const targetWidth =
      (newHp / this.player.getData("maxHp")) * this.HUD_MAX_WIDTH;
    this.hpDelayTween = this.tweens.add({
      targets: this.hudDelay,
      displayWidth: targetWidth,
      delay: 500,
      duration: 300,
      ease: "Sine.easeInOut",
    });
    if (newHp === 0) this.onFatalDamage(source);
  }
  onFatalDamage(source) {
    if (this.parryDeath && this.parryDeath.canTrigger()) this.parryDeath.trigger(source);
    else this.die();
  }
  getEnemySprites() {
    const all = [];
    [this.rats, this.archers, this.starved, this.crows, this.rotCarriers, this.gutCrawlers, this.minibossGroup, this.bossGroup].forEach((group) => {
      if (group) group.getChildren().forEach((e) => e.active && all.push(e));
    });
    return all;
  }
  consumeStamina(amount) {
    if (this.devInfiniteStamina) return;
    const currentStam = this.player.getData("stamina");
    const newStam = Math.max(0, currentStam - amount);
    this.player.setData("stamina", newStam);
    this.player.setData("staminaRegenDelayUntil", this.time.now + 800);
    if (this.stamDelayTween) {
      this.stamDelayTween.stop();
    }
    this.hudStamDelay.displayWidth =
      (currentStam / this.player.getData("maxStamina")) * this.HUD_MAX_WIDTH;
    const targetWidth =
      (newStam / this.player.getData("maxStamina")) * this.HUD_MAX_WIDTH;
    this.stamDelayTween = this.tweens.add({
      targets: this.hudStamDelay,
      displayWidth: targetWidth,
      delay: 500,
      duration: 300,
      ease: "Sine.easeInOut",
    });
  }
  frameArtBounds(texKey, frameName) {
    this._artBounds = this._artBounds || {};
    const id = texKey + ":" + frameName;
    if (this._artBounds[id]) return this._artBounds[id];
    const frame = this.textures.get(texKey).get(frameName);
    const c = document.createElement("canvas");
    c.width = frame.cutWidth; c.height = frame.cutHeight;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(frame.source.image, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, frame.cutWidth, frame.cutHeight);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, x1 = -1, y0 = c.height, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      if (d[(y * c.width + x) * 4 + 3] < 16) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return (this._artBounds[id] = x1 < 0 ? null : { x0, x1, y0, y1, w: c.width });
  }
  playerPosition() {
    const p = this.player;
    const body = p.body;
    if (!this.physics.world.stepsLastFrame) return { x: p.x, y: p.y };
    return { x: p.x + body.position.x - body.prevFrame.x, y: p.y + body.position.y - body.prevFrame.y };
  }
  keepDrawingOutOfWalls(moveSword = true) {
    const p = this.player;
    const at = this.playerPosition();
    const base = p.getData("baseOriginX");
    if (base === undefined || !p.anims.currentFrame) return;
    const anim = p.anims.currentAnim?.key;
    const frame = p.anims.currentFrame;
    let art = anim === "roll" ? this.frameArtBounds(frame.textureKey, frame.textureFrame) : null;
    if (anim === "run" || anim === "idle") {
      const all = p.anims.currentAnim.frames.map((f) => this.frameArtBounds(f.textureKey, f.textureFrame)).filter(Boolean);
      const min = (k) => Math.min(...all.map((b) => b[k])), max = (k) => Math.max(...all.map((b) => b[k]));
      if (all.length) art = { x0: min("x0"), x1: max("x1"), y0: min("y0"), y1: max("y1"), w: all[0].w };
    }
    let shift = 0;
    if (art) {
      const flip = p.flipX;
      const left = flip ? art.w - 1 - art.x1 : art.x0;
      const right = flip ? art.w - 1 - art.x0 : art.x1;
      const rect = new Phaser.Geom.Rectangle(0, at.y - 50 + art.y0, right - left + 1, Math.max(1, art.y1 - art.y0 + 1 - 3));
      const place = (sh) => { rect.x = at.x - 100 * (base - sh / 100) + left; return rect; };
      if (this.isRectBlockedBySolid(place(0))) {
        const body = p.body;
        const toward = (body.x + body.width / 2) - (rect.x + rect.width / 2) >= 0 ? 1 : -1;
        search: for (let d = 1; d <= 60; d++) {
          for (const side of [toward, -toward]) {
            if (!this.isRectBlockedBySolid(place(side * d))) { shift = side * d; break search; }
          }
        }
      }
    }
    if (shift === (p.getData("artShift") || 0)) {
      if (moveSword && this.attackHitbox.body.enable) this.attackHitbox.x += shift;
      return;
    }
    p.setData("artShift", shift);
    const originX = base - shift / 100;
    p.setOrigin(originX, 0.5);
    p.body.setOffset((p.getData("bodyRelX") ?? 0) + 100 * originX, p.getData("boxY") ?? p.body.offset.y);
    if (moveSword && this.attackHitbox.body.enable) this.attackHitbox.x += shift;
  }
  getPlayerBodyRectAt(spriteX, spriteY, key, flipX, box) {
    const hitboxes = this.heroConfig.hitboxes;
    box = box || hitboxes[key] || hitboxes.idle;
    const originOffset =
      (this.heroConfig.spriteOffsets && this.heroConfig.spriteOffsets[key]) || 0;
    const originX = flipX ? 0.5 + originOffset : 0.5 - originOffset;
    const offsetX = flipX
      ? 100 - (box.x + box.w) + originOffset * 100
      : box.x - originOffset * 100;
    return new Phaser.Geom.Rectangle(
      spriteX - 100 * originX + offsetX,
      spriteY - 50 + box.y,
      box.w,
      box.h,
    );
  }
  isRectBlockedBySolid(rect) {
    const EPS = 0.5;
    const blocks = this.ground.getChildren();
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      if (block.isPlatform || block.isRope) continue;
      const b = block.body;
      if (!b || !b.enable || !block.active) continue;
      if (
        rect.right - EPS > b.x &&
        rect.x + EPS < b.x + b.width &&
        rect.bottom - EPS > b.y &&
        rect.y + EPS < b.y + b.height
      ) {
        return true;
      }
    }
    return false;
  }
  hasWallBetween(x1, y1, x2, y2) {
    const line = new Phaser.Geom.Line(x1, y1, x2, y2);
    const blocks = this.ground.getChildren();
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      if (block.isPlatform || block.isRope) continue;
      const b = block.body;
      if (!b || !b.enable || !block.active) continue;
      const rect = new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height);
      if (Phaser.Geom.Intersects.LineToRectangle(line, rect)) return true;
    }
    return false;
  }
  snapPlayerXToward(targetX, key) {
    const p = this.player;
    let x = p.x;
    const dir = Math.sign(targetX - x);
    while (dir !== 0 && (targetX - x) * dir > 0) {
      const nx = x + dir * Math.min(1, (targetX - x) * dir);
      if (
        this.isRectBlockedBySolid(
          this.getPlayerBodyRectAt(nx, p.y, key, p.flipX),
        )
      ) {
        break;
      }
      x = nx;
    }
    p.x = x;
  }
  update(time, delta) {
    const speed = 160;
    if (this.hudHp && this.hudStamina) {
      const MAX_BAR_WIDTH = 124;
      const hpRatio = this.player.getData("hp") / this.player.getData("maxHp");
      const stamRatio =
        this.player.getData("stamina") / this.player.getData("maxStamina");
      this.hudHp.displayWidth = Math.max(0, hpRatio * MAX_BAR_WIDTH);
      this.hudStamina.displayWidth = Math.max(0, stamRatio * MAX_BAR_WIDTH);
    }
    if (this.farBg) {
      this.farBg.tilePositionX = this.cameras.main.scrollX * 0.2;
    }
    if (this.parryDeath && this.parryDeath.isActive()) {
      this.parryDeath.update(delta);
      return;
    }
    if (this.isDead) return;
    if (this.isSpawning) {
      Spawn.update(this);
      BiomeAtmosphere.update(this, time, delta);
      return;
    }
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled()) {
      EnvReviewMode.update(this, delta);
      if (EnvReviewMode._state.freeCam) {
        BiomeAtmosphere.update(this, time, delta);
        return;
      }
    }
    if (this.isInHitstop) {
      this.hitstopRemaining -= delta;
      if (this.hitstopRemaining <= 0) this.clearHitstop();
      else return;
    }
    const releaseInput = Guard.lockInput(this);
    const mouseAttack = !releaseInput && this.input.activePointer.leftButtonDown();
    if (!mouseAttack) this.ignorePointerUntilUp = false;
    if (Phaser.Input.Keyboard.JustDown(this.keys.space)) {
      this.jumpBufferedUntil = time + FEEL_CONFIG.jumpBufferMs;
    }
    const keyPressed = Phaser.Input.Keyboard.JustDown(this.keys.attack) || Phaser.Input.Keyboard.JustDown(this.keys.attackAlt);
    const attackPressed = keyPressed || this.mousePressed;
    this.mousePressed = false;
    if (keyPressed || (mouseAttack && !this.ignorePointerUntilUp)) {
      this.attackBufferedUntil = time + FEEL_CONFIG.actionBufferMs;
    }
    if (attackPressed && this.isAttacking) this.comboQueued = true;
    if (
      Phaser.Input.Keyboard.JustDown(this.keys.roll) ||
      Phaser.Input.Keyboard.JustDown(this.keys.shift)
    ) {
      this.rollBufferedUntil = time + FEEL_CONFIG.actionBufferMs;
    }
    this.cancelVaultOnInput(time, mouseAttack);
    if (
      (this.keys.attack.isDown || this.keys.attackAlt.isDown ||
        (mouseAttack && !this.ignorePointerUntilUp) ||
        time <= this.attackBufferedUntil) &&
      !Guard.isGuarding(this) &&
      !this.isAttacking &&
      !this.isRolling
    ) {
      this.startSwing("attack");
    }
    const attackHeld = this.keys.attack.isDown || this.keys.attackAlt.isDown || (mouseAttack && !this.ignorePointerUntilUp);
    if (this.isAttacking && !this.player.anims.isPlaying && (this.comboQueued || attackHeld)) {
      const next = this.player.anims.currentAnim?.key === "attack" ? "attack2" : "attack";
      if (!this.startSwing(next)) this.comboQueued = false;
    }
    const isClimbingNow = this.player.getData("isClimbing") || false;
    if (
      time <= this.rollBufferedUntil &&
      !this.isRolling &&
      !this.isAttacking &&
      (this.player.body.blocked.down || isClimbingNow)
    ) {
      if (this.player.getData("stamina") >= this.STAMINA_COST_ROLL) {
        this.rollBufferedUntil = -Infinity;
        this.isRolling = true;
        this.consumeStamina(this.STAMINA_COST_ROLL);
        this.player.setData("isRollInvulnerable", true);
        this.player.setData("isClimbing", false);
        this.player.body.allowGravity = true;
        this.player.anims.play("roll", true);
        Sfx.playVaried(this, "roll_cloth", 0.72, 90, 100);
        const rollDirection = this.player.flipX ? -1 : 1;
        this.player.setVelocityX(rollDirection * 300);
      }
    }

    if (this.isRolling) {
      const rollCfg = this.heroConfig.roll;
      const isHoldingHorizontal =
        this.keys.a.isDown ||
        this.keys.d.isDown ||
        this.cursors.left.isDown ||
        this.cursors.right.isDown;
      const currentAnim = this.player.anims.currentAnim;
      const currentFrame = this.player.anims.currentFrame;

      if (currentAnim && currentAnim.key === "roll" && currentFrame && rollCfg) {
        if (!isHoldingHorizontal) {
          const skipList = rollCfg.skipFrames || [15, 16, 17, 18, 19, 20];
          const skipTarget = rollCfg.skipToFrame;
          if (
            skipList.includes(currentFrame.textureFrame) &&
            currentFrame.textureFrame !== skipTarget
          ) {
            if (skipTarget !== null && skipTarget !== undefined) {
              const targetFrame = currentAnim.frames.find(
                (f) => f.textureFrame === skipTarget,
              );
              if (targetFrame) {
                this.player.anims.setCurrentFrame(targetFrame);
                this.player.anims.accumulator = 0;
                this.player.anims.nextTick =
                  targetFrame.duration || this.player.anims.msPerFrame;
                if (rollCfg.stopVelocityOnSkip) {
                  this.player.setVelocityX(0);
                }
              }
            } else {
              this.isRolling = false;
              this.player.setData("isRollInvulnerable", false);
              this.player.anims.play("idle", true);
              if (rollCfg.stopVelocityOnSkip) {
                this.player.setVelocityX(0);
              }
            }
          }
        }
      }
    }
    const regenDelayUntil = this.player.getData("staminaRegenDelayUntil") || 0;
    if (!this.isAttacking && !this.isRolling && time >= regenDelayUntil) {
      const currentStam = this.player.getData("stamina");
      const maxStam = this.player.getData("maxStamina");
      if (currentStam < maxStam) {
        const newStam = Math.min(
          maxStam,
          currentStam + this.STAMINA_REGEN * (delta / 1000),
        );
        this.player.setData("stamina", newStam);
      }
    }
    let isMoving = false;
    const inKnockback = time < (this.player.getData("knockbackUntil") || 0);
    const onGround = this.player.body.blocked.down;
    if (onGround) {
      if (!this.wasOnGround && this.player.body.velocity.y >= 0) {
        Sfx.playVaried(this, "land_stone", 0.55, 80, 120);
      }
      this.lastOnGroundAt = time;
    }
    this.wasOnGround = onGround;
    const isDown = this.cursors.down.isDown || this.keys.s.isDown;
    const isUp = this.cursors.up.isDown || this.keys.w.isDown;
    const jumpPressed = time <= this.jumpBufferedUntil;

    let touchingRope = false;
    let ropeX = null;
    let ropeTop = null;
    let ropeBottom = null;
    let ropeBelow = null;
    let minRopeBelowDist = Infinity;
    
    const ropeCfg = this.heroConfig.rope;
    const ROPE_ATTACH_RANGE_X = ropeCfg.attachRangeX;
    const ROPE_ATTACH_RANGE_Y = 0;
    const ROPE_VISUAL_OFFSET_RIGHT = ropeCfg.visualOffsetRight;
    const ROPE_VISUAL_OFFSET_LEFT = ropeCfg.visualOffsetLeft;
    const VAULT_THRESHOLD = ropeCfg.vaultThreshold;
    const VAULT_DOWN_HEIGHT = ropeCfg.vaultDownHeight || 16;
    const CLIMB_DOWN_THRESHOLD = ropeCfg.climbDownThreshold || 20;
    const DETACH_BOTTOM_OFFSET = ropeCfg.detachBottomOffset !== undefined ? ropeCfg.detachBottomOffset : 4;
    
    const pBody = this.player.body;
    let isVaulting = this.player.getData("isVaulting") || false;
    
    const columnRopes = [];
    const touchingBlocks = [];

    this.ground.getChildren().forEach((block) => {
      if (block.isRope) {
        const bBody = block.body;
        const inX = pBody.right > bBody.center.x - ROPE_ATTACH_RANGE_X && pBody.left < bBody.center.x + ROPE_ATTACH_RANGE_X;
        const inY = pBody.bottom > bBody.top - ROPE_ATTACH_RANGE_Y && pBody.top < bBody.bottom;
        if (inX) {
          columnRopes.push(block);
          if (inY) {
            touchingRope = true;
            ropeX = block.x;
            touchingBlocks.push(block);
          }
          const distBelow = bBody.top - pBody.bottom;
          if (distBelow >= -6 && distBelow <= CLIMB_DOWN_THRESHOLD) {
            if (distBelow < minRopeBelowDist) {
              minRopeBelowDist = distBelow;
              ropeBelow = block;
            }
          }
        }
      }
    });

    if (columnRopes.length > 0) {
      columnRopes.sort((a, b) => a.body.top - b.body.top);
      const refBlock = touchingBlocks.length > 0 ? touchingBlocks[0] : ropeBelow;
      if (refBlock) {
        ropeTop = refBlock.body.top;
        ropeBottom = refBlock.body.bottom;
        const refIdx = columnRopes.indexOf(refBlock);
        for (let i = refIdx - 1; i >= 0; i--) {
          if (Math.abs(columnRopes[i].body.bottom - ropeTop) <= 2) {
            ropeTop = columnRopes[i].body.top;
          } else {
            break;
          }
        }
        for (let i = refIdx + 1; i < columnRopes.length; i++) {
          if (Math.abs(columnRopes[i].body.top - ropeBottom) <= 2) {
            ropeBottom = columnRopes[i].body.bottom;
          } else {
            break;
          }
        }
      }
    }

    let wasClimbing = this.player.getData("isClimbing") || false;
    let isClimbing = wasClimbing;

    if (!isUp && !isDown) {
      this.player.setData("ropeRegrabBlockX", null);
    }
    const ropeRegrabBlockX = this.player.getData("ropeRegrabBlockX");
    const ropeRegrabBlocked =
      ropeRegrabBlockX !== null &&
      ropeRegrabBlockX !== undefined &&
      ropeX !== null &&
      Math.abs(ropeX - ropeRegrabBlockX) < 8;

    const isNearRopeBottom = ropeBottom !== null && pBody.bottom >= ropeBottom - 24;
    const atRopeEndGoingDown =
      isDown &&
      ((onGround && isNearRopeBottom) || (ropeBottom !== null && pBody.bottom >= ropeBottom - DETACH_BOTTOM_OFFSET));

    if (this.isAttacking || this.isRolling) {
      isClimbing = false;
      if (this.vaultTween || this.vaultEnd) {
        this.cancelAfterClimb();
        this.player.body.allowGravity = true;
      }
      isVaulting = false;
      this.player.setData("isVaulting", false);
      this.player.setData("isVaultingDown", false);
    } else if (isClimbing && atRopeEndGoingDown && !isVaulting) {
      isClimbing = false;
      this.player.setData("isClimbing", false);
      this.player.body.allowGravity = true;
    } else if (!touchingRope && !isVaulting) {
      isClimbing = false;
    }

    const canVaultDown =
      isDown &&
      onGround &&
      !this.isAttacking &&
      !this.isRolling &&
      !isVaulting &&
      !wasClimbing &&
      !isUp;

    const downBlockX = this.player.getData("ropeRegrabBlockX");
    if (canVaultDown && ropeBelow && !(downBlockX != null && Math.abs(ropeBelow.x - downBlockX) < 8)) {
      this.vaultInfo = { ledgeTop: this.player.y + 50, ropeTop, ropeX: ropeBelow.x };
      isVaulting = true;
      this.player.setData("isVaulting", true);
      this.player.setData("isVaultingDown", true);
      this.player.body.allowGravity = false;
      this.player.setVelocity(0, 0);

      this.snapPlayerXToward(
        ropeBelow.x +
          (this.player.flipX
            ? ROPE_VISUAL_OFFSET_LEFT
            : ROPE_VISUAL_OFFSET_RIGHT),
        "climb",
      );

      let dropDistance = 0;
      while (dropDistance < VAULT_DOWN_HEIGHT) {
        const nextDrop = Math.min(dropDistance + 1, VAULT_DOWN_HEIGHT);
        if (
          this.isRectBlockedBySolid(
            this.getPlayerBodyRectAt(
              this.player.x,
              this.player.y + nextDrop,
              "climb",
              this.player.flipX,
            ),
          )
        ) {
          break;
        }
        dropDistance = nextDrop;
      }
      const targetY = this.player.y + dropDistance;

      this.player.anims.resume();
      this.playVaultAnim("crouch", () => {
        this.player.anims.play("climb", true);
        this.tweenVault(targetY, () => {
          this.player.setData("isVaulting", false);
          this.player.setData("isVaultingDown", false);
          this.player.setData("isClimbing", true);
          this.player.body.allowGravity = false;
        }, (targetY - this.player.y) * 10, "Linear");
      });
    } else if (
      (isUp || (isDown && !onGround && !atRopeEndGoingDown)) &&
      touchingRope &&
      !ropeRegrabBlocked &&
      !this.isAttacking &&
      !this.isRolling &&
      !isVaulting
    ) {
      if (isUp && pBody.bottom <= ropeTop + 2) {
      } else {
        isClimbing = true;
      }
    }

    if (isClimbing && isUp && ropeTop !== null && !isVaulting) {
      if (pBody.bottom <= ropeTop + VAULT_THRESHOLD) {
        isClimbing = false;
        isVaulting = true;
        this.player.setData("isVaulting", true);
        this.player.setData("isVaultingDown", false);
        this.player.body.allowGravity = false;
        this.player.setVelocity(0, 0);

        let ledgeTop = ropeTop - 16;
        this.ground.getChildren().forEach((b) => {
          if (b.isRope || !b.body || !b.body.enable) return;
          if (b.body.left < ropeX + 8 && b.body.right > ropeX - 8 && Math.abs(b.body.bottom - ropeTop) <= 2) {
            ledgeTop = Math.min(ledgeTop, b.body.top);
          }
        });
        const hb = this.heroConfig.hitboxes.stand;
        const footOff = hb.y + hb.h - this.player.height * this.player.originY;
        this.vaultInfo = { ledgeTop, ropeTop, ropeX };
        this.player.anims.resume();
        this.player.anims.play("stand");
        this.player.anims.pause();
        this.tweenVault(ledgeTop - footOff, () => {
          this.player.anims.resume();
          this.playVaultAnim("stand", () => {
            this.player.setData("isVaulting", false);
            this.player.body.allowGravity = true;
            this.vaultGraceUntil = this.time.now + 150;
          });
        });
      }
    }

    this.player.setData("isClimbing", isClimbing);
    if (this.ropeLogOn === undefined) this.ropeLogOn = new URLSearchParams(window.location.search).get("ropelog") === "1";
    if (this.ropeLogOn && ropeTop !== null && (isClimbing || isVaulting) && pBody.bottom < ropeTop + 40) {
      console.log("ROPELOG", JSON.stringify({ t: Math.round(this.time.now), soles: +pBody.bottom.toFixed(1), ropeTop, up: pBody.blocked.up, dn: pBody.blocked.down, climbing: isClimbing, vault: isVaulting, grav: pBody.allowGravity, vy: Math.round(pBody.velocity.y), grace: this.vaultGraceUntil > this.time.now, regrabBlockX: this.player.getData("ropeRegrabBlockX") }));
    }

    const guardState = Guard.update(this);
    let isCrouching = false;
    if (
      guardState === "none" &&
      isDown &&
      onGround &&
      !isClimbing &&
      !this.isAttacking &&
      !this.isRolling &&
      !isVaulting
    ) {
      isCrouching = true;
    }

    if (isClimbing) {
      this.player.body.allowGravity = false;
      this.player.setVelocityX(0);

      if (this.cursors.left.isDown || this.keys.a.isDown) {
        this.player.setFlipX(true);
      } else if (this.cursors.right.isDown || this.keys.d.isDown) {
        this.player.setFlipX(false);
      }

      const activeRopeX =
        ropeX !== null ? ropeX : ropeBelow ? ropeBelow.x : null;
      if (activeRopeX !== null) {
        this.snapPlayerXToward(
          activeRopeX +
            (this.player.flipX
              ? ROPE_VISUAL_OFFSET_LEFT
              : ROPE_VISUAL_OFFSET_RIGHT),
          "climb",
        );
      }

      if (!isVaulting) {
        if (isUp) {
          this.player.setVelocityY(-100);
        } else if (isDown && !onGround) {
          this.player.setVelocityY(100);
        } else {
          this.player.setVelocityY(0);
        }
      }
    } else if (!isVaulting) {
      this.player.body.allowGravity = true;

      if (inKnockback) {
        if (this.player.body.blocked.left || this.player.body.blocked.right) {
          this.player.setVelocityX(0);
        }
      } else if (guardState !== "none") {
        if (onGround) this.player.setVelocityX(0);
        if (guardState === "block") {
          if (this.cursors.left.isDown || this.keys.a.isDown) this.player.setFlipX(true);
          else if (this.cursors.right.isDown || this.keys.d.isDown) this.player.setFlipX(false);
        }
      } else if (isCrouching) {
        this.player.setVelocityX(0);
      } else if (this.cursors.left.isDown || this.keys.a.isDown) {
        if (!this.isRolling && !this.isAttacking) this.player.setFlipX(true);
        if (!this.isAttacking && !this.isRolling) {
          this.player.setVelocityX(-speed);
          isMoving = true;
        }
      } else if (this.cursors.right.isDown || this.keys.d.isDown) {
        if (!this.isRolling && !this.isAttacking) this.player.setFlipX(false);
        if (!this.isAttacking && !this.isRolling) {
          this.player.setVelocityX(speed);
          isMoving = true;
        }
      } else {
        if (!this.isAttacking && !this.isRolling) {
          this.player.setVelocityX(0);
        }
      }
    }

    if (!this.isAttacking && !this.isRolling && !isVaulting && guardState === "none") {
      const canCoyoteJump = !onGround && !isClimbing && time <= this.lastOnGroundAt + FEEL_CONFIG.coyoteMs && this.player.getData("canDoubleJump");
      if (isClimbing && jumpPressed) {
        this.jumpBufferedUntil = -Infinity;
        this.lastOnGroundAt = -Infinity;
        this.player.setData(
          "ropeRegrabBlockX",
          ropeX !== null ? ropeX : this.player.x,
        );
        this.player.setData("isClimbing", false);
        this.player.body.allowGravity = true;
        this.player.setVelocityY(this.JUMP_VELOCITY_SINGLE);
        this.player.setData("canDoubleJump", true);
        Sfx.playVaried(this, "jump_whoosh", 0.55, 100, 90);
      } else if (onGround || canCoyoteJump) {
        this.player.setData("canDoubleJump", true);
        if (jumpPressed) {
          this.jumpBufferedUntil = -Infinity;
          this.lastOnGroundAt = -Infinity;
          if (isDown && onGround) {
            this.player.setData("isDroppingDown", true);
            this.time.delayedCall(250, () => {
              if (this.player) this.player.setData("isDroppingDown", false);
            });
          } else {
            this.player.setVelocityY(this.JUMP_VELOCITY_SINGLE);
            Sfx.playVaried(this, "jump_whoosh", 0.55, 100, 90);
          }
        }
      } else if (!isClimbing) {
        if (jumpPressed && this.player.getData("canDoubleJump")) {
          this.jumpBufferedUntil = -Infinity;
          this.player.setVelocityY(this.JUMP_VELOCITY_DOUBLE);
          this.player.setData("canDoubleJump", false);
          Sfx.playVaried(this, "jump_whoosh", 0.65, 120, 90);
        }
      }
    } else if (this.isAttacking && !inKnockback) {
      this.player.setVelocityX(0);
    }

    let attackActive = false;
    if (this.isAttacking) {
      const atkAnim = this.player.anims.currentAnim;
      const atkFrame = this.player.anims.currentFrame;
      const frameIdx = atkFrame ? atkFrame.textureFrame : -1;
      if (atkAnim && atkAnim.key === "attack") attackActive = frameIdx >= 1 && frameIdx <= 5;
      if (atkAnim && atkAnim.key === "attack2") attackActive = frameIdx >= 10 && frameIdx <= 17;
    }
    if (this.isAttacking) {
      this.attackHitbox.body.enable = attackActive;
      const atkCfg = this.heroConfig.attackHitbox;
      if (attackActive) {
        const f = this.player.anims.currentFrame.textureFrame;
        const front = this.heroConfig.attackBladeEnd[f] - 50 + this.heroConfig.attackFrameOffsets[f] * 100;
        const top = Math.min(this.heroConfig.attackBladeTop[f], 100 - atkCfg.height);
        this.attackHitbox.setSize(front - atkCfg.backX, 100 - top).updateDisplayOrigin();
        this.attackHitbox.body.setSize(front - atkCfg.backX, 100 - top);
        const center = (front + atkCfg.backX) / 2;
        this.attackHitbox.x = this.player.x + (this.player.flipX ? -center : center);
      }
      this.attackHitbox.y = this.player.y + 50 - this.attackHitbox.height / 2;
    } else {
      this.attackHitbox.body.enable = false;
      this.attackHitbox.x = -1000;
      this.attackHitbox.y = -1000;
    }
    this.attackHitbox.body.debugShowBody = this.attackHitbox.body.enable;

    const hurtPlaying = this.player.anims.isPlaying && this.player.anims.currentAnim?.key === "hurt";
    if (!this.isAttacking && !this.isRolling && !hurtPlaying && guardState === "none") {
      if (isVaulting) {
      } else if (isClimbing) {
        if (this.player.anims.currentAnim?.key !== "climb") {
          this.player.anims.play("climb", true);
        }
        if (this.player.body.velocity.y === 0) {
          if (!this.player.anims.isPaused) {
            this.player.anims.pause();
          }
        } else {
          if (this.player.anims.isPaused) {
            this.player.anims.resume();
          }
        }
      } else {
        if (this.player.anims.isPaused) {
          this.player.anims.resume();
        }
        if (!onGround) {
          if (time >= this.vaultGraceUntil) this.player.anims.play("jump", true);
        } else if (isCrouching) {
          const anims = this.player.anims;
          const cur = anims.currentAnim?.key;
          if (cur !== "crouch") {
            let startFrame = 0;
            if (cur === "stand" && anims.isPlaying && anims.currentFrame) {
              startFrame = [4, 4, 2, 1, 0, 0][anims.currentFrame.index - 1] ?? 0;
            }
            anims.play({ key: "crouch", startFrame }, true);
          }
        } else {
          const anims = this.player.anims;
          const cur = anims.currentAnim?.key;
          if (isMoving) {
            anims.play("run", true);
            if (time - this.lastFootstepAt >= 260) {
              this.lastFootstepAt = time;
              this.footstepToggle = 1 - this.footstepToggle;
              Sfx.playVaried(this, "footstep_" + this.footstepToggle, 0.34, 90, 120);
            }
          } else if (cur === "crouch" && anims.currentFrame) {
            const startFrame = [4, 3, 2, 1, 0, 0, 0][anims.currentFrame.index - 1] ?? 0;
            anims.play({ key: "stand", startFrame }, true);
          } else if (cur === "stand" && anims.isPlaying) {
          } else {
            anims.play("idle", true);
          }
        }
      }
    }
    BiomeAtmosphere.update(this, time, delta);
    const wantsInteract = !!this.interactQueued;
    const interactFromW = wantsInteract && !!this.interactFromW;
    this.interactFromW = false;
    this.interactQueued = false;
    const activityConsumedInteract =
      typeof ActivitySystem !== "undefined" ? ActivitySystem.update(this, time, wantsInteract) : false;
    const shrineConsumedInteract = this.updateShrines(wantsInteract && !activityConsumedInteract);
    const wantsPortal =
      !isClimbing &&
      !activityConsumedInteract && !shrineConsumedInteract &&
      ((wantsInteract && !interactFromW) ||
        (!touchingRope &&
          (Phaser.Input.Keyboard.JustDown(this.keys.w) ||
            Phaser.Input.Keyboard.JustDown(this.cursors.up))));
    this.updateBranchPortals(wantsPortal);
    if (releaseInput) releaseInput();
    this.updateRoomEntryCheckpoint();
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isCombatDisabled()) {
      return;
    }
    HollowArcher.update(this, time);
    Guard.updateDeflected(this);
    if (this.starved) Starved.update(this, time, delta);
    if (this.crows) CarrionCrow.update(this, time);
    if (this.rotCarriers || this.sporeClouds) RotCarrier.update(this, time);
    if (this.gutCrawlers) GutCrawler.update(this, time);
    if (typeof MinibossSystem !== "undefined") MinibossSystem.update(this, time);
    if (typeof HollowKingBoss !== "undefined") HollowKingBoss.update(this, time);
    if (this.rats) {
      this.rats.getChildren().forEach((rat) => {
        if (!rat.active || rat.getData("hp") <= 0) return;
        const state = rat.getData("state");
        if (state === "patrol" && (Math.abs(rat.y - this.player.y) > 960 || Math.abs(rat.x - this.player.x) > 1100)) {
          if (rat.body && rat.body.velocity.x !== 0) rat.setVelocityX(0);
          return;
        }
        if (state === "stunned") {
          if (rat.body.blocked.down) rat.setVelocityX(0);
          if (!Guard.isStunned(rat, this.time.now)) {
            Guard.endStun(rat);
            rat.setData({ state: "recover", recoverUntil: this.time.now + 300 });
          }
          return;
        }
        const vision = rat.getData("visionRange");
        const attackRange = rat.getData("attackRange");
        const attackCooldown = rat.getData("attackCooldown");
        const lastAttack = rat.getData("lastAttackTime");
        const now = this.time.now;
        const distToPlayer = Phaser.Math.Distance.Between(
          rat.x,
          rat.y,
          this.player.x,
          this.player.y,
        );
        const playerInFront = rat.flipX
          ? this.player.x < rat.x
          : this.player.x > rat.x;
        const verticalDist = Math.abs(this.player.y - rat.y);
        if (
          (state === "patrol" || state === "pursue") &&
          rat.body.blocked.down
        ) {
          const dirMult = rat.flipX ? -1 : 1;
          const feelerX = rat.x + dirMult * 15;
          const feelerY = rat.body.bottom + 5;
          const groundAhead = this.physics
            .overlapRect(feelerX - 2, feelerY - 2, 4, 4, true, true)
            .some((b) => b.gameObject && this.ground.contains(b.gameObject));
          if (!groundAhead) {
            rat.setFlipX(!rat.flipX);
            if (state === "patrol") {
              rat.setVelocityX(rat.flipX ? -50 : 50);
            } else {
              rat.setVelocityX(rat.flipX ? -50 : 50);
              rat.setData("state", "patrol");
            }
          }
        }
        let hasLineOfSight = false;
        if (distToPlayer <= vision && verticalDist < 80) {
          hasLineOfSight = true;
          const sightLine = new Phaser.Geom.Line(
            rat.x,
            rat.y,
            this.player.x,
            this.player.y,
          );
          const minX = Math.min(rat.x, this.player.x);
          const maxX = Math.max(rat.x, this.player.x);
          const minY = Math.min(rat.y, this.player.y);
          const maxY = Math.max(rat.y, this.player.y);
          const groundBlocks = this.ground.getChildren();
          for (let i = 0; i < groundBlocks.length; i++) {
            const block = groundBlocks[i];
            if (block.isPlatform || block.isRope) continue;
            if (
              block.x + block.width / 2 >= minX &&
              block.x - block.width / 2 <= maxX &&
              block.y + block.height / 2 >= minY &&
              block.y - block.height / 2 <= maxY
            ) {
              const rect = new Phaser.Geom.Rectangle(
                block.body.x,
                block.body.y,
                block.body.width,
                block.body.height,
              );
              if (Phaser.Geom.Intersects.LineToRectangle(sightLine, rect)) {
                hasLineOfSight = false;
                break;
              }
            }
          }
        }
        if (state === "patrol") {
          if (
            distToPlayer <= vision &&
            playerInFront &&
            verticalDist < 32 &&
            hasLineOfSight
          ) {
            rat.setData("state", "pursue");
          } else {
            if ((rat.flipX && rat.body.blocked.left) || (!rat.flipX && rat.body.blocked.right)) {
              rat.setFlipX(!rat.flipX);
            }
            if (rat.body.blocked.down) rat.setVelocityX(rat.flipX ? -50 : 50);
            if (rat.anims.currentAnim?.key !== "rat_walk")
              rat.anims.play("rat_walk", true);
          }
        } else if (state === "pursue") {
          const ignoreUntil = rat.getData("ignorePlayerUntil") || 0;
          const isIgnoring = now < ignoreUntil;
          if (distToPlayer > vision || verticalDist > 80 || !hasLineOfSight) {
            rat.setData("state", "patrol");
          } else if (
            !isIgnoring &&
            distToPlayer <= attackRange &&
            now - lastAttack >= attackCooldown
          ) {
            rat.setVelocityX(0);
            rat.setData("state", "attack");
            rat.setData("strike", (rat.getData("strike") || 0) + 1);
            rat.setData("lastAttackTime", now);
            rat.anims.play("rat_attack", true);
            const dir = this.player.x < rat.x ? -1 : 1;
            rat.setVelocity(dir * 250, -200);
          } else {
            if (!isIgnoring && distToPlayer <= 15) {
            } else {
              const dir = isIgnoring
                ? rat.flipX
                  ? -1
                  : 1
                : this.player.x < rat.x
                  ? -1
                  : 1;
              if ((dir === -1 && rat.body.blocked.left) || (dir === 1 && rat.body.blocked.right)) {
                rat.setFlipX(dir === 1);
                rat.setVelocityX(-dir * 50);
                rat.setData("state", "patrol");
              } else {
                rat.setFlipX(dir === -1);
                rat.setVelocityX(dir * 120);
              }
            }
            if (rat.anims.currentAnim?.key !== "rat_run")
              rat.anims.play("rat_run", true);
          }
        } else if (state === "recover") {
          rat.setVelocityX(0);
          rat.setFlipX(this.player.x < rat.x);
          if (now >= rat.getData("recoverUntil")) {
            rat.setData("state", "pursue");
          }
        } else if (state === "attack") {
        }
        rat.setOrigin(0.5, 0.5);
        const rBase = rat.getData("baseOffset");
        const rSize = rat.getData("baseSize");
        if (rat.flipX) {
          rat.body.setOffset(100 - (rBase.x + rSize.w), rBase.y);
        } else {
          rat.body.setOffset(rBase.x, rBase.y);
        }
      });
    }
    const currentAnim = this.player.anims.currentAnim?.key;
    const originOffset =
      currentAnim === "attack" || currentAnim === "attack2"
        ? this.heroConfig.attackFrameOffsets[this.player.anims.currentFrame.textureFrame]
        : (this.heroConfig.spriteOffsets && this.heroConfig.spriteOffsets[currentAnim]) || 0;
    const hitboxes = this.heroConfig.hitboxes;
    const hitboxKey = hitboxes[currentAnim] ? currentAnim : "idle";
    let pBox = hitboxes[hitboxKey];
    if (hitboxKey === "attack" || hitboxKey === "attack2") {
      pBox = { ...pBox, x: this.heroConfig.attackBodyX[this.player.anims.currentFrame.textureFrame] };
    }
    const currentStateHash = `${hitboxKey}_${this.player.flipX}_${originOffset}_${pBox.x}_${pBox.y}_${pBox.w}_${pBox.h}`;
    if (currentStateHash !== this.player.getData("lastHitboxState")) {
      const { x, y } = this.playerPosition();
      const flipX = this.player.flipX;
      let box = pBox;
      let rect = this.getPlayerBodyRectAt(x, y, hitboxKey, flipX, box);
      let blocked = rect.y < this.player.body.y - 0.5 && this.isRectBlockedBySolid(rect);
      if (blocked) {
        box = this.player.getData("appliedHitbox") || hitboxes.idle;
        rect = this.getPlayerBodyRectAt(x, y, hitboxKey, flipX, box);
      }
      let relX = rect.x - x;
      let drawShift = 0;
      const prevRelX = this.player.getData("bodyRelX") ?? relX;
      if (this.isRectBlockedBySolid(rect)) {
        const wanted = relX;
        const toward = Math.sign(prevRelX - wanted) || 1;
        search: for (let d = 1; d <= box.w; d++) {
          for (const side of [toward, -toward]) {
            rect.x = x + wanted + side * d;
            if (this.isRectBlockedBySolid(rect)) continue;
            relX = wanted + side * d;
            break search;
          }
        }
        rect.x = x + relX;
        drawShift = relX - wanted;
        blocked = true;
      }
      this.player.setData("drawShift", drawShift);
      this.player.setData("lastHitboxState", blocked ? null : currentStateHash);
      this.player.setData("appliedHitbox", box);
      this.player.setData("bodyRelX", relX);
      const originX = (flipX ? 0.5 + originOffset : 0.5 - originOffset) - drawShift / 100;
      this.player.body.setSize(box.w, box.h);
      this.player.setOrigin(originX, 0.5);
      this.player.body.setOffset(relX + 100 * originX, box.y);
      this.player.setData({ baseOriginX: originX, bodyRelX: relX, boxY: box.y, artShift: 0 });
    }
    this.keepDrawingOutOfWalls();
    if (this.attackHitbox.body.enable) this.attackHitbox.x += this.player.getData("drawShift") || 0;
  }
}
