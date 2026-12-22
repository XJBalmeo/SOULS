const TextureBudget = {
  MIN_BYTES: 1.5e6,
  IDLE_MS: 3000,
  WARM_PX: 640,
  DRAW_PX: 96,
  GROUPS: ["fb_", "ck_"],
  PARRY_DEATH: ["death_scythe", "death_crack", "death_defied_"],
  list: new Set(),

  install(game) {
    if (!TouchControls.active() || !Phaser.Renderer.WebGL) return;
    const T = TextureBudget;
    T.game = game;
    T.patchWrapper(Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper.prototype);
    T.patchFilter(Phaser.Renderer.WebGL.WebGLRenderer.prototype);
    game.events.once("ready", () => {
      if (!game.renderer.gl) return;
      T.patchFxTargets(game.renderer.pipelines);
      game.events.on("prerender", T.tick);
    });
  },

  now: () => TextureBudget.game.loop.time,

  patchWrapper(proto) {
    const T = TextureBudget;
    const { createResource, destroy, _processTexture } = proto;
    proto.createResource = function () {
      const big = !!this.pixels && !this.isRenderTexture && !(this.pixels instanceof proto.constructor) &&
        this.width * this.height * 4 >= T.MIN_BYTES;
      if (!big) return createResource.call(this);
      if (!this.budget) {
        this.budget = { texture: null, cold: true, used: 0 };
        Object.defineProperty(this, "webGLTexture", {
          configurable: true,
          get() { return T.use(this); },
          set(v) { this.budget.texture = v; },
        });
      }
      this.budget.texture = null;
      this.budget.cold = true;
      T.list.add(this);
    };
    proto._processTexture = function () {
      if (this.budget && this.budget.cold) return;
      _processTexture.call(this);
    };
    proto.destroy = function () {
      if (this.budget) {
        T.evict(this);
        T.list.delete(this);
        delete this.webGLTexture;
        this.webGLTexture = null;
        this.budget = null;
      }
      destroy.call(this);
    };
    T.upload = (w) => {
      const gl = w.gl;
      if (!w.budget.cold || !gl || gl.isContextLost()) return;
      const unit = gl.getParameter(gl.ACTIVE_TEXTURE);
      w.budget.cold = false;
      createResource.call(w);
      gl.activeTexture(unit);
    };
  },

  patchFilter(proto) {
    const set = proto.setTextureFilter;
    proto.setTextureFilter = function (w, mode) {
      if (!w.budget || !w.budget.cold) return set.call(this, w, mode);
      w.minFilter = w.magFilter = mode === 0 ? this.gl.LINEAR : this.gl.NEAREST;
      return this;
    };
  },

  use(w) {
    w.budget.used = TextureBudget.now();
    if (w.budget.cold) TextureBudget.upload(w);
    return w.budget.texture;
  },

  evict(w) {
    if (w.budget.cold || !w.gl || w.gl.isContextLost()) return;
    w.gl.deleteTexture(w.budget.texture);
    w.budget.texture = null;
    w.budget.cold = true;
  },

  patchFxTargets(pipelines) {
    const renderer = pipelines.renderer;
    const small = new Map();
    pipelines.renderTargets.forEach((rt) => {
      small.set(rt, [rt.width, rt.height]);
      TextureBudget.resizeTarget(rt, 1, 1);
    });
    const get = pipelines.getRenderTarget;
    pipelines.getRenderTarget = function (size) {
      const first = get.call(this, size);
      if (small.has(first)) {
        const bound = renderer.currentFramebuffer;
        for (let i = 0; i < 3; i++) {
          const rt = this.renderTargets[this.targetIndex + i];
          TextureBudget.resizeTarget(rt, ...small.get(rt));
          small.delete(rt);
        }
        renderer.currentFramebuffer = bound;
        renderer.gl.bindFramebuffer(renderer.gl.FRAMEBUFFER, bound ? bound.webGLFramebuffer : null);
      }
      return first;
    };
  },

  resizeTarget(rt, width, height) {
    const auto = rt.autoResize;
    rt.autoResize = true;
    rt.resize(width, height);
    rt.autoResize = auto;
  },

  tick() {
    const T = TextureBudget;
    const now = T.now();
    const pipelines = T.game.renderer.pipelines;
    pipelines.pipelines.entries && Object.values(pipelines.pipelines.entries).forEach((p) => { p.activeTextures.length = 0; });
    const scene = T.game.scene.getScene("GameScene");
    const wanted = new Set();
    if (scene && scene.sys.settings.visible && scene.cameras.main) {
      T.cullCamera(scene, scene.cameras.main);
      T.findWanted(scene, wanted);
    }
    let uploaded = false;
    for (const w of T.list) {
      if (wanted.has(w)) {
        if (w.budget.cold) {
          if (uploaded) continue;
          uploaded = true;
          T.upload(w);
        }
        w.budget.used = now;
      } else if (now - w.budget.used > T.IDLE_MS) {
        T.evict(w);
      }
    }
  },

  near(obj, cam, margin) {
    const b = obj.getBounds();
    const w = cam.width / cam.zoom;
    const h = cam.height / cam.zoom;
    const x = cam.scrollX * obj.scrollFactorX + (cam.width - w) / 2;
    const y = cam.scrollY * obj.scrollFactorY + (cam.height - h) / 2;
    return b.right > x - margin && b.x < x + w + margin && b.bottom > y - margin && b.y < y + h + margin;
  },

  managed(obj) {
    if (obj.type !== "Image" && obj.type !== "Sprite") return null;
    const source = obj.frame && obj.frame.source;
    const w = source && source.glTexture;
    return w && w.budget ? w : null;
  },

  findWanted(scene, wanted) {
    const T = TextureBudget;
    const cam = scene.cameras.main;
    const groups = new Set();
    for (const obj of scene.children.list) {
      if (obj.type !== "Image" && obj.type !== "Sprite") continue;
      const group = T.GROUPS.find((g) => obj.texture.key.startsWith(g));
      const w = T.managed(obj);
      if ((!group && !w) || !T.near(obj, cam, T.WARM_PX)) continue;
      if (group) groups.add(group);
      if (w) wanted.add(w);
    }
    if (scene.parryDeath && scene.parryDeath.isActive()) T.PARRY_DEATH.forEach((g) => groups.add(g));
    if (!groups.size) return;
    const prefixes = [...groups];
    for (const key of scene.textures.getTextureKeys()) {
      if (!prefixes.some((g) => key.startsWith(g))) continue;
      for (const source of scene.textures.get(key).source) {
        if (source.glTexture && source.glTexture.budget) wanted.add(source.glTexture);
      }
    }
  },

  cullCamera(scene, cam) {
    if (cam.budgetCull) return;
    cam.budgetCull = true;
    const preRender = cam.preRender;
    cam.preRender = function () {
      preRender.call(this);
      for (const obj of scene.children.list) {
        if (!TextureBudget.managed(obj)) continue;
        if (TextureBudget.near(obj, this, TextureBudget.DRAW_PX)) obj.cameraFilter &= ~this.id;
        else obj.cameraFilter |= this.id;
      }
    };
  },
};
