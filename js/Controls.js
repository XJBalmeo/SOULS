const Controls = (() => {
  const STORE = "souls.controls.v1";
  const ACTIONS = [
    ["left", "Move Left", "A", null],
    ["right", "Move Right", "D", null],
    ["up", "Up / Climb", "W", null],
    ["down", "Down / Drop", "S", null],
    ["jump", "Jump", "SPACE", null],
    ["attack", "Attack", "K", "MOUSE_LEFT"],
    ["guard", "Guard / Parry", "J", "MOUSE_RIGHT"],
    ["roll", "Roll", "SHIFT", null],
    ["interact", "Interact", "E", null],
    ["map", "World Map", "TAB", null],
    ["pause", "Pause", "P", null],
  ];
  const IDS = ACTIONS.map((a) => a[0]);

  const KEYS = {
    SPACE: { codes: [32], dom: "Space" },
    SHIFT: { codes: [16], dom: "ShiftLeft" },
    CTRL: { codes: [17], dom: "ControlLeft" },
    ALT: { codes: [18], dom: "AltLeft" },
    TAB: { codes: [9], dom: "Tab" },
    CAPS: { codes: [20], dom: "CapsLock" },
    BACKSPACE: { codes: [8], dom: "Backspace" },
    UP: { codes: [38], dom: "ArrowUp" },
    DOWN: { codes: [40], dom: "ArrowDown" },
    LEFT: { codes: [37], dom: "ArrowLeft" },
    RIGHT: { codes: [39], dom: "ArrowRight" },
    BACKTICK: { codes: [192], dom: "Backquote" },
    MINUS: { codes: [189, 173], dom: "Minus" },
    EQUALS: { codes: [187, 61], dom: "Equal" },
    BRACKET_LEFT: { codes: [219], dom: "BracketLeft" },
    BRACKET_RIGHT: { codes: [221], dom: "BracketRight" },
    BACKSLASH: { codes: [220], dom: "Backslash" },
    SEMICOLON: { codes: [186, 59], dom: "Semicolon" },
    QUOTE: { codes: [222], dom: "Quote" },
    COMMA: { codes: [188], dom: "Comma" },
    PERIOD: { codes: [190], dom: "Period" },
    SLASH: { codes: [191], dom: "Slash" },
  };
  for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") KEYS[c] = { codes: [c.charCodeAt(0)], dom: "Key" + c };
  for (const c of "0123456789") KEYS[c] = { codes: [c.charCodeAt(0)], dom: "Digit" + c };

  const BY_CODE = new Map();
  Object.entries(KEYS).forEach(([name, key]) => key.codes.forEach((code) => BY_CODE.set(code, name)));

  const BUTTONS = ["MOUSE_LEFT", "MOUSE_MIDDLE", "MOUSE_RIGHT", "MOUSE_BACK", "MOUSE_FORWARD"];
  const MICE = [...BUTTONS, "WHEEL_UP", "WHEEL_DOWN"];
  const WHEEL_HOLD_MS = 80;
  const ICONS = "control_icons";

  let bindings = null;

  const defaults = () => Object.fromEntries(ACTIONS.map(([id, , key, mouse]) => [id, { key, mouse }]));

  function valid(data) {
    if (!data || typeof data !== "object") return false;
    const used = new Set();
    return IDS.every((id) => {
      const b = data[id];
      if (!b || typeof b.key !== "string" || !Object.hasOwn(KEYS, b.key) || used.has(b.key)) return false;
      used.add(b.key);
      if (b.mouse === null) return true;
      if (!MICE.includes(b.mouse) || used.has(b.mouse)) return false;
      used.add(b.mouse);
      return true;
    });
  }

  function reload() {
    let stored = null;
    try {
      stored = JSON.parse(localStorage.getItem(STORE));
    } catch (e) {
      console.warn("Controls unreadable, using defaults:", e);
    }
    bindings = valid(stored) ? Object.fromEntries(IDS.map((id) => [id, { key: stored[id].key, mouse: stored[id].mouse }])) : defaults();
    return bindings;
  }

  const get = () => bindings || reload();

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(bindings));
    } catch (e) {
      console.warn("Controls could not be saved:", e);
    }
  }

  function bind(action, column, input) {
    const map = get();
    if (column === "key" ? !Object.hasOwn(KEYS, input) : !MICE.includes(input)) return false;
    const holder = IDS.find((id) => map[id][column] === input);
    if (holder) map[holder][column] = map[action][column];
    map[action][column] = input;
    save();
    return true;
  }

  function restore() {
    bindings = defaults();
    save();
  }

  const boundTo = (input) => IDS.find((id) => get()[id].key === input || get()[id].mouse === input) || null;

  function attach(scene) {
    reload();
    const kb = scene.input.keyboard;
    const keys = {};
    const held = {};
    for (const id of IDS) {
      keys[id] = new Phaser.Input.Keyboard.Key(kb, 0);
      held[id] = new Set();
    }

    const press = (column, input, source, event) => {
      const id = IDS.find((a) => get()[a][column] === input);
      if (!id) return;
      held[id].add(source);
      keys[id].onDown(event);
    };
    const release = (source, event) => {
      for (const id of IDS) {
        if (held[id].delete(source) && !held[id].size) keys[id].onUp(event);
      }
    };
    const reset = () => {
      for (const id of IDS) {
        held[id].clear();
        keys[id].reset();
      }
    };
    const capture = () => kb.addCapture(IDS.flatMap((id) => KEYS[get()[id].key].codes));

    const onKeyDown = (event) => {
      const name = BY_CODE.get(event.keyCode);
      if (name) press("key", name, "key " + name, event);
    };
    const onKeyUp = (event) => release("key " + BY_CODE.get(event.keyCode), event);
    const onOverlay = (pointer) => {
      const overlay = document.getElementById("fullscreen-overlay");
      return !!overlay && overlay.contains(pointer.event.target);
    };
    const onPointerDown = (pointer) => {
      const name = BUTTONS[pointer.button];
      if (name) press("mouse", name, name, pointer.event);
    };
    const onPointerDownOutside = (pointer) => {
      if (!onOverlay(pointer)) onPointerDown(pointer);
    };
    const onPointerUp = (pointer) => release(BUTTONS[pointer.button], pointer.event);
    const onWheel = (pointer, over, dx, dy) => {
      if (!dy) return;
      const name = dy < 0 ? "WHEEL_UP" : "WHEEL_DOWN";
      const event = pointer.event;
      press("mouse", name, name, event);
      scene.time.delayedCall(WHEEL_HOLD_MS, () => release(name, event));
    };
    const onResume = () => {
      reload();
      reset();
      capture();
    };

    kb.on("keydown", onKeyDown);
    kb.on("keyup", onKeyUp);
    scene.input.on("pointerdown", onPointerDown);
    scene.input.on("pointerdownoutside", onPointerDownOutside);
    scene.input.on("pointerup", onPointerUp);
    scene.input.on("pointerupoutside", onPointerUp);
    scene.input.on("wheel", onWheel);
    scene.events.on("resume", onResume);
    scene.game.events.on("blur", reset);
    scene.events.once("shutdown", () => {
      kb.off("keydown", onKeyDown);
      kb.off("keyup", onKeyUp);
      scene.input.off("pointerdown", onPointerDown);
      scene.input.off("pointerdownoutside", onPointerDownOutside);
      scene.input.off("pointerup", onPointerUp);
      scene.input.off("pointerupoutside", onPointerUp);
      scene.input.off("wheel", onWheel);
      scene.events.off("resume", onResume);
      scene.game.events.off("blur", reset);
    });
    capture();
    scene.resetControls = reset;
    return keys;
  }

  function preload(scene) {
    if (scene.textures.exists("ctl_header_keyboard")) return;
    scene.load.json(ICONS, "SPRITES/UI/CONTROL_ICONS.json");
    for (const group of ["LETTERS", "DIGITS", "ARROWS", "PUNCT", "WIDE"]) {
      scene.load.image("ctl_KEYS_" + group + ".png", "SPRITES/UI/KEYS_" + group + ".png");
    }
    scene.load.image("ctl_MOUSE.png", "SPRITES/UI/MOUSE.png");
    scene.load.image("ctl_header_keyboard", "SPRITES/UI/HEADER_KEYBOARD.png");
    scene.load.image("ctl_header_mouse", "SPRITES/UI/HEADER_MOUSE.png");
  }

  function icon(scene, name, frame = 0) {
    const spec = scene.cache.json.get(ICONS)[name];
    const key = "ctl_" + spec.sheet;
    const texture = scene.textures.get(key);
    const id = name + "_" + frame;
    if (!texture.has(id)) texture.add(id, 0, spec.x, spec.y + frame * spec.h, spec.w, spec.h);
    return { key, frame: id, x: spec.x, y: spec.y + frame * spec.h, w: spec.w, h: spec.h };
  }

  for (const type of ["mousedown", "mouseup", "auxclick"]) {
    window.addEventListener(type, (event) => {
      if (event.button === 1 || event.button > 2) event.preventDefault();
    });
  }

  return {
    ACTIONS,
    get,
    reload,
    bind,
    restore,
    boundTo,
    attach,
    preload,
    icon,
    keyName: (keyCode) => BY_CODE.get(keyCode) || null,
    keyCode: (name) => KEYS[name].codes[0],
    domCode: (name) => KEYS[name].dom,
    buttonName: (button) => BUTTONS[button] || null,
  };
})();
