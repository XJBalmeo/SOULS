const TouchControls = (() => {
  const CFG = {
    lowerAlpha: 0.7,
    minHoldMs: 70,
    stickSide: 0.3,
    stickUpDown: 0.55,
  };
  const ART = "SPRITES/UI_TOUCH/";
  const KEYS = {
    left: ["KeyA", 65], right: ["KeyD", 68], up: ["KeyW", 87], down: ["KeyS", 83],
    jump: ["Space", 32], attack: ["KeyK", 75], parry: ["KeyJ", 74], roll: ["KeyX", 88],
    interact: ["KeyE", 69], map: ["Tab", 9], menu: ["KeyP", 80],
  };
  const BUTTONS = [
    { key: "attack", art: "ATTACK", size: 44, right: 230, bottom: 150 },
    { key: "jump", art: "JUMP", size: 40, right: 90, bottom: 96 },
    { key: "parry", art: "PARRY", size: 36, right: 84, bottom: 244 },
    { key: "roll", art: "ROLL", size: 36, right: 212, bottom: 286 },
    { key: "interact", art: "INTERACT", size: 36, right: 100, bottom: 384 },
    { key: "menu", art: "MENU", size: 28, right: 62, top: 62 },
    { key: "map", art: "MAP", size: 28, right: 158, top: 62 },
  ];
  const STICK = { left: 144, bottom: 150, size: 64, knob: 30 };
  const MENUS = ["PauseScene", "SettingsScene", "ConfirmScene", "DeathScene", "VictoryScene"];

  const down = new Map();
  const releasers = [];
  let game, root, rotate, stickDirs = {};

  const active = () => window.matchMedia("(pointer: coarse)").matches && navigator.maxTouchPoints > 0;
  const portrait = () => window.innerHeight > window.innerWidth;
  const reviewing = () => typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled();

  function send(type, name) {
    const [code, keyCode] = KEYS[name];
    const event = new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true });
    Object.defineProperty(event, "keyCode", { get: () => keyCode });
    window.dispatchEvent(event);
  }

  function press(name) {
    const held = down.get(name);
    if (held) {
      if (!held.timer) return;
      clearTimeout(held.timer);
      send("keyup", name);
    }
    down.set(name, { at: performance.now(), timer: null });
    send("keydown", name);
  }

  function release(name) {
    const held = down.get(name);
    if (!held || held.timer) return;
    const up = () => {
      down.delete(name);
      send("keyup", name);
    };
    const left = CFG.minHoldMs - (performance.now() - held.at);
    if (left > 0) held.timer = setTimeout(up, left);
    else up();
  }

  const releaseAll = () => releasers.forEach((fn) => fn());

  function image(src, className) {
    const img = document.createElement("img");
    img.src = ART + src + ".png";
    img.className = className;
    img.draggable = false;
    img.alt = "";
    return img;
  }

  function track(el, { start, move, end }) {
    let id = null;
    const finish = () => {
      if (id === null) return;
      id = null;
      end();
    };
    el.addEventListener("pointerdown", (e) => {
      if (id !== null) return;
      id = e.pointerId;
      try { el.setPointerCapture(id); } catch { }
      start(e);
    });
    if (move) el.addEventListener("pointermove", (e) => e.pointerId === id && move(e));
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      el.addEventListener(type, (e) => e.pointerId === id && finish());
    }
    releasers.push(finish);
  }

  function makeButton(b) {
    const el = document.createElement("div");
    el.className = "touch-button";
    el.dataset.key = b.key;
    if (b.top === undefined) el.style.opacity = CFG.lowerAlpha;
    el.append(image(b.art + "_IDLE", ""), image(b.art + "_PRESSED", "touch-pressed"));
    track(el, {
      start: () => { el.classList.add("on"); press(b.key); },
      end: () => { el.classList.remove("on"); release(b.key); },
    });
    return el;
  }

  function makeStick() {
    const el = document.createElement("div");
    el.className = "touch-stick";
    el.style.opacity = CFG.lowerAlpha;
    const knob = document.createElement("div");
    knob.className = "touch-knob";
    knob.append(image("JOYSTICK_KNOB_IDLE", ""), image("JOYSTICK_KNOB_PRESSED", "touch-pressed"));
    el.append(image("JOYSTICK_BASE_IDLE", ""), image("JOYSTICK_BASE_PRESSED", "touch-pressed"), knob);

    const set = (dirs) => {
      for (const name of ["left", "right", "up", "down"]) {
        if (dirs[name] && !stickDirs[name]) press(name);
        else if (!dirs[name] && stickDirs[name]) release(name);
      }
      stickDirs = dirs;
    };
    const move = (e) => {
      const box = el.getBoundingClientRect();
      const r = box.width / 2;
      let x = (e.clientX - box.left - r) / r;
      let y = (e.clientY - box.top - r) / r;
      const length = Math.max(1, Math.hypot(x, y));
      x /= length;
      y /= length;
      knob.style.transform = `translate(${x * r * 0.6}px, ${y * r * 0.6}px)`;
      set({ left: x < -CFG.stickSide, right: x > CFG.stickSide, up: y < -CFG.stickUpDown, down: y > CFG.stickUpDown });
    };
    track(el, {
      start: (e) => { el.classList.add("on"); move(e); },
      move,
      end: () => { el.classList.remove("on"); knob.style.transform = ""; set({}); },
    });
    return el;
  }

  function layout() {
    const k = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    const place = (el, spec, size) => {
      const px = size * 3 * k;
      el.style.width = el.style.height = px + "px";
      for (const side of ["left", "right", "top", "bottom"]) {
        if (spec[side] !== undefined) el.style[side] = spec[side] * k - px / 2 + "px";
      }
    };
    BUTTONS.forEach((b) => place(root.querySelector(`[data-key="${b.key}"]`), b, b.size));
    place(root.querySelector(".touch-stick"), STICK, STICK.size);
    const knob = root.querySelector(".touch-knob");
    knob.style.width = knob.style.height = STICK.knob * 3 * k + "px";
  }

  function makeRotateScreen() {
    const el = document.createElement("div");
    el.id = "rotate-screen";
    const label = "Rotate your phone";
    const canvas = document.createElement("canvas");
    canvas.width = UITheme.lineWidth(label) + 2;
    canvas.height = UITheme.LINE;
    UITheme.line(canvas.getContext("2d"), label, 1, 1);
    canvas.style.width = canvas.width * 2 + "px";
    el.append(canvas);
    return el;
  }

  const inRun = () => game.scene.isActive("GameScene") || game.scene.isPaused("GameScene");
  const menuOpen = () => MENUS.some((k) => game.scene.isActive(k) || game.scene.isSleeping(k));

  function pauseRun() {
    releaseAll();
    if (!game.scene.isActive("GameScene") || menuOpen()) return;
    if (!game.scene.getScene("GameScene").requestPause()) game.scene.pause("GameScene");
  }

  function resumeRun() {
    if (game.scene.isPaused("GameScene") && !menuOpen()) game.scene.resume("GameScene");
  }

  function canInteract(scene) {
    const item = scene._activityState && scene._activityState.activeItem;
    const shrine = scene.shrinePrompt && scene.shrinePrompt.visible;
    return !!(item && ActivitySystem.promptForItem(item)) || !!scene.activePortal || !!shrine;
  }

  function frame() {
    const playing = !portrait() && !reviewing() && game.scene.isActive("GameScene") && !menuOpen();
    if (playing !== (root.style.display === "block")) {
      if (!playing) releaseAll();
      root.style.display = playing ? "block" : "none";
    }
    if (playing) {
      const show = canInteract(game.scene.getScene("GameScene"));
      const el = root.querySelector('[data-key="interact"]');
      if (show !== (el.style.display !== "none")) el.style.display = show ? "" : "none";
    }
    requestAnimationFrame(frame);
  }

  function init(theGame) {
    game = theGame;
    document.documentElement.classList.add("touch");

    root = document.createElement("div");
    root.id = "touch-controls";
    root.append(makeStick(), ...BUTTONS.map(makeButton));
    root.querySelector('[data-key="interact"]').style.display = "none";
    for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"]) {
      root.addEventListener(type, (e) => {
        e.stopPropagation();
        e.preventDefault();
      }, { passive: false });
    }
    rotate = makeRotateScreen();
    document.body.append(root, rotate);

    const overlay = document.getElementById("fullscreen-overlay");
    const unlockAudio = () => {
      if (game.sound.locked) game.sound.unlock();
      const context = game.sound.context;
      if (context && context.state === "suspended") context.resume().catch(() => {});
    };
    overlay.addEventListener("click", () => {
      overlay.style.display = "none";
      unlockAudio();
      const page = document.documentElement;
      Promise.resolve(page.requestFullscreen && !document.fullscreenElement ? page.requestFullscreen() : null)
        .then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock("landscape"))
        .catch(() => {});
      resumeRun();
    });
    document.addEventListener("fullscreenchange", () => {
      if (document.fullscreenElement) return;
      overlay.style.display = "flex";
      if (inRun()) pauseRun();
    });
    window.addEventListener("touchend", unlockAudio, { capture: true, passive: true });
    document.addEventListener("visibilitychange", () => document.hidden && pauseRun());
    window.addEventListener("blur", releaseAll);
    for (const type of ["contextmenu", "gesturestart", "dblclick"]) {
      document.addEventListener(type, (e) => e.preventDefault());
    }

    const resized = () => {
      rotate.style.display = portrait() ? "flex" : "none";
      if (portrait() && inRun()) pauseRun();
      layout();
      game.scale.refresh();
    };
    window.addEventListener("resize", resized);
    resized();
    requestAnimationFrame(frame);
  }

  const blocked = () => portrait() || document.getElementById("fullscreen-overlay").style.display !== "none";

  return { active, blocked, init };
})();
