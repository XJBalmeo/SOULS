// Phaser owns decoding, master volume and gesture unlock. Submixes live on the
// sound manager so a scene pause can still fade the score and filter the room.
const AudioDirector = {
  beds: ["outskirts_wind", "acid_moat", "blightward_alley", "roofwalk_gale",
    "refuge_sanctuary", "cathedral_drone", "torch_crackle"],
  loops: new Map(),
  preload(scene) {
    const queue = (key, file) => {
      if (!scene.cache.audio.exists(key)) scene.load.audio(key, "SPRITES/AUDIO/" + file + ".ogg");
    };
    for (const k of ["explore","miniboss","boss","boss_p2"]) queue("music_famine_" + k, "FAMINE_" + k.toUpperCase());
    queue("music_menu", "MENU_THEME");
    for (const k of this.beds) queue("amb_" + k, "AMBIENCE/amb_" + k);
    for (const k of ["knight_conquered","lord_conquered"]) queue(k,k);
  },
  buses(scene) {
    const manager = scene.sound, ctx = manager.context;
    if (!ctx || manager.famineMix) return manager.famineMix;
    const make = () => {
      const gain = ctx.createGain(), filter = ctx.createBiquadFilter();
      filter.frequency.value = 20000;
      filter.Q.value = -3;
      gain.connect(filter).connect(manager.destination);
      return { gain, filter };
    };
    const music = make(), environment = make();
    const accent = ctx.createGain();
    accent.connect(music.gain);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 70;
    const cut = ctx.createBiquadFilter();
    cut.type = "peaking";
    cut.frequency.value = 2400;
    cut.gain.value = -3;
    hp.connect(cut).connect(environment.gain);
    // Early stone reflections extend the short cathedral samples to ~420 ms.
    const hall = ctx.createGain();
    hall.connect(manager.destination);
    for (const [seconds,level] of [[.069,.27],[.146,.15],[.24,.07]]) {
      const delay = ctx.createDelay(), reflection = ctx.createGain();
      delay.delayTime.value = seconds;
      reflection.gain.value = level;
      hall.connect(delay).connect(reflection).connect(manager.destination);
    }
    return manager.famineMix = { ctx, music, environment, accent, hp, hall };
  },
  route(scene, sound, bus) {
    const mix = this.buses(scene);
    if (!mix || !sound.volumeNode) return;
    const out = sound.pannerNode || sound.spatialNode || sound.volumeNode;
    out.disconnect();
    out.connect(bus === "music" ? mix.accent : bus === "hall" ? mix.hall : mix.hp);
  },
  accents: {
      parry_clang: [4,.02,.16,.32], hk_phase2_roar: [5,.025,.25,.45],
      gate_cathedral_slam: [5,.025,.25,.45], key_pickup: [3,.04,.5,.5], shrine_activate: [3,.04,.5,.5],
  },
  accent(key) {
    const shape = this.accents[key];
    if (!shape || !this.mix) return;
    const [db, a, h, r] = shape, g = this.mix.accent.gain, t = this.mix.ctx.currentTime;
    const low = 10 ** (-db / 20);
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value,t).linearRampToValueAtTime(low,t+a).setValueAtTime(low,t+a+h)
      .linearRampToValueAtTime(1,t+a+h+r);
  },
  filter(ms) {
    if (!this.mix) return;
    const t = this.mix.ctx.currentTime;
    const ramp = (p,v) => {
      p.cancelScheduledValues(t);
      p.setValueAtTime(p.value,t).exponentialRampToValueAtTime(v,t+ms/1000);
    };
    for (const bus of [this.mix.music,this.mix.environment]) {
      const death = bus === this.mix.music && this.duckFactor < 1;
      ramp(bus.gain.gain, (this.paused ? 10 ** (-8/20) : 1) * (death ? this.duckFactor : 1));
      ramp(bus.filter.frequency, this.paused || death ? 800 : bus === this.mix.environment ? (this.cleared ? 450 : 4200) : 20000);
    }
  },
  pauseMusic() { this.paused = true; this.filter(120); },
  resumeMusic() { this.paused = false; this.filter(120); },
  duck(factor = 10 ** (-10/20)) { this.duckFactor = factor; this.filter(60); },
  unduck() { this.duckFactor = 1; this.filter(320); },
  syncVolume(scene) {
    this.settings = SoulsSettings.load();
    scene.sound.volume = this.settings.masterVolume;
    for (const v of Sfx.voices) v.sound.setVolume(v.gain * this.settings.sfxVolume);
    if (this.menuSound && !this.menuSound.pendingRemove) {
      this.menuSound.setVolume((this.menuLevel ?? 0) * this.settings.musicVolume);
    }
    this.tick();
  },
  // Menu music starts softly (0) and swells smoothly to a gentle level (0.34, below gameplay music)
  // so button hover/press SFX remain clearly audible.
  MENU_TARGET_LEVEL: 0.34,
  playMenu(scene, fadeInMs = 2800) {
    if (!SHOWCASE_CONFIG.audio || !scene?.cache.audio.exists("music_menu")) return;
    this.settings = SoulsSettings.load();
    scene.sound.volume = this.settings.masterVolume;
    if (this.menuSound && !this.menuSound.pendingRemove && (this.menuSound.isPlaying || this.menuSound.isPaused)) {
      if (this.menuSound.isPaused) this.menuSound.resume();
      this.fadeMenuTo(scene, this.MENU_TARGET_LEVEL, 900);
      return;
    }
    this.stopMenu();
    this.menuLevel = 0;
    const sound = scene.sound.add("music_menu", { loop: true, volume: 0 });
    this.menuSound = sound;
    const start = () => {
      if (this.menuSound !== sound || sound.pendingRemove) return;
      if (!sound.isPlaying) sound.play();
      this.fadeMenuTo(scene, this.MENU_TARGET_LEVEL, fadeInMs);
    };
    if (scene.sound.locked) scene.sound.once("unlocked", start);
    else start();
  },
  fadeMenuTo(scene, target, ms = 1200, stopOnZero = false) {
    const sound = this.menuSound;
    if (!sound || sound.pendingRemove) return;
    if (this.menuTween) {
      try { this.menuTween.stop(); } catch {}
      this.menuTween = null;
    }
    const proxy = { v: this.menuLevel ?? 0 };
    this.menuTween = scene.tweens.add({
      targets: proxy,
      v: target,
      duration: ms,
      ease: "Sine.easeInOut",
      onUpdate: () => {
        if (this.menuSound === sound && !sound.pendingRemove) {
          this.menuLevel = proxy.v;
          sound.setVolume(proxy.v * (this.settings?.musicVolume ?? SoulsSettings.load().musicVolume));
        }
      },
      onComplete: () => {
        if (this.menuTween) this.menuTween = null;
        if (stopOnZero && target === 0 && this.menuSound === sound) this.stopMenu();
      },
    });
  },
  fadeOutMenu(scene, ms = 1600) {
    this.fadeMenuTo(scene, 0, ms, true);
  },
  stopMenu() {
    if (this.menuTween) {
      try { this.menuTween.stop(); } catch {}
      this.menuTween = null;
    }
    if (this.menuSound) {
      try { this.menuSound.stop(); this.menuSound.destroy(); } catch {}
    }
    this.menuSound = null;
    this.menuLevel = 0;
  },
  start(scene) {
    const hadMenu = !!(this.menuSound && !this.menuSound.pendingRemove && this.menuSound.isPlaying);
    for (const l of this.loops.values()) l.sound.destroy();
    this.loops.clear();
    this.track = null;
    this.exploreSeek = 0;
    // Finish fading out any lingering menu theme smoothly into the in-game score instead of hard-cutting.
    if (hadMenu) this.fadeOutMenu(scene, 650);
    else this.stopMenu();
    this.mix = this.buses(scene);
    this.cleared = this.paused = false;
    this.room = null;
    this.unduck();
    this.syncVolume(scene);
    this.enter(scene, hadMenu ? 2200 : 1400);
    scene.game.events.on("step",this.tick,this);
    scene.events.once("shutdown", () => {
      scene.game.events.off("step",this.tick,this);
      Sfx.cleanup(scene);
      this.stopMusic();
    });
  },
  stopMusic() {
    this.stopMenu();
    for (const l of this.loops.values()) l.sound.destroy();
    this.loops.clear();
    this.track = null;
    this.exploreSeek = 0;
  },
  // Keep the same sound when adjacent rooms share a bed. A reversed fade starts
  // at its current level even when the player doubles back through a doorway.
  fade(scene,key,to,ms,seek=0,curve="linear") {
    let l = this.loops.get(key);
    if (!l) {
      if (!to || !SHOWCASE_CONFIG.audio || !scene.cache.audio.exists(key)) return;
      const music = key.startsWith("music");
      const sound = scene.sound.add(key,{loop:true,volume:0});
      this.route(scene,sound,music ? "music" : "environment");
      l = {sound,music,value:0,spatial:1};
      this.loops.set(key,l);
      const play = () => { if (this.loops.get(key) === l) sound.play({seek}); };
      if (scene.sound.locked) scene.sound.once("unlocked",play);
      else play();
    }
    if (to !== l.to) Object.assign(l,{from:l.value,to,ms,start:performance.now(),curve});
  },
  tick() {
    const now = performance.now();
    for (const [key,l] of this.loops) {
      const t = Math.min(1,(now-l.start)/l.ms);
      if (t === 1 && !l.to) {
        if (key === "music_famine_explore") this.exploreSeek = l.sound.seek || 0;
        l.sound.destroy();
        this.loops.delete(key);
        continue;
      }
      const f = l.curve === "power" ? (l.to ? Math.sin(t*Math.PI/2) : 1-Math.cos(t*Math.PI/2))
        : l.curve === "exp" ? 1-Math.exp(-6*t) : t;
      l.value = l.from + (l.to-l.from)*f;
      const v = l.value * l.spatial * (l.music ? this.settings.musicVolume : this.settings.sfxVolume);
      if (v !== l.output) l.sound.setVolume(l.output = v);
    }
  },
  // All music levels reduced by 20% (explore: 0.48 -> 0.384, boss/miniboss: 0.56 -> 0.448)
  // and all score transitions use smooth equal-power crossfades by default.
  score(scene,name,ms=1200,curve="power") {
    const key = name && "music_famine_" + name;
    if (key === this.track) return;
    const fadeMs = Math.max(900, ms || 1200);
    const prev = this.loops.get(this.track);
    const seek = name === "boss_p2" ? (prev?.sound.seek || 0) % 90 : name === "explore" ? this.exploreSeek % 112.941 : 0;
    if (prev) this.fade(scene,this.track,0,fadeMs,0,curve);
    this.track = key;
    if (key) this.fade(scene,key,name === "explore" ? .384 : .448,fadeMs,seek,curve);
  },
  enter(scene, introMs) {
    const room = scene.currentRoomEntry?.isBoss ? 6 : scene.currentRoomEntry?.roomIndex ?? 0;
    if (room === this.room) return;
    if (this.room === 2) Sfx.stop(scene,"trap_wall_grind");
    this.room = room;
    const levels = [[.38],[.42],[.30,.34],[0,0,.36,0,0,0,.28],[0,0,0,.46],
      [0,0,0,0,.32,0,.24],[0,0,0,0,0,.38,.20]][room] || [];
    this.beds.forEach((name,i) => this.fade(scene,"amb_"+name,levels[i] || 0,room === 3 ? 600 : 750));
    if (room === 6) {
      if (!scene.hollowKing?.engaged) this.score(scene,null,1200,"power");
    } else if (room !== 2 || !scene.minibosses.some(m => m.engaged)) this.score(scene,"explore",introMs || 1400,"power");
    Sfx.stop(scene,"shrine_hum");
    this.nextRandom = 0;
  },
  spatial(scene,time,torch,shrine) {
    const r = this.room, p = scene.player.body.center;
    const fire = this.loops.get("amb_torch_crackle");
    if (fire && fire.to) {
      fire.spatial = torch ? Phaser.Math.Clamp((140-torch.dist)/116,0,1) : 0;
      if (torch) fire.sound.setPan?.(Phaser.Math.Clamp((torch.x-p.x)/140,-1,1));
    }
    const acid = this.loops.get("amb_acid_moat");
    if (acid && acid.to && scene.moatY) acid.spatial = Phaser.Math.Clamp(1-Math.max(0,scene.moatY-p.y-80)/240,0,1);
    if (shrine?.dist < 140) Sfx.loop(scene,"shrine_hum",(r === 5 ? .26 : .22)*(1-shrine.dist/140)**2,
      (shrine.x-p.x)/140);
    else Sfx.stop(scene,"shrine_hum");
    if (time < this.nextRandom) return;
    const event = this.randomEvents[r];
    if (!event) return;
    const [key,lo,hi,v] = event;
    if (this.nextRandom) Sfx.play(scene,key,v,{pan:(Math.random()*2-1)*(r === 1 ? .8 : .75)});
    this.nextRandom = time + Phaser.Math.Between(lo*1000,hi*1000);
  },
  randomEvents: [
      ["amb_creak_metal",11,18,.18],["amb_crow_caw",9,16,.20],["amb_creak_metal",11,18,.18],
      ["amb_stone_drip",5,11,.22],null,["amb_stone_drip",12,20,.14],
  ],
  engage(scene) {
    this.enter(scene);
    this.score(scene,null,900,"power");
    this.fade(scene,"amb_cathedral_drone",.14,350);
  },
  boss(scene) { this.score(scene,"boss",1200,"power"); },
  phase2(scene) { this.score(scene,"boss_p2",1200,"power"); },
  playMusic(scene, key) {
    if (key === "music_menu") return this.playMenu(scene);
    const name = key?.startsWith("music_famine_") ? key.slice("music_famine_".length) : key;
    return this.score(scene, name, 1200, "power");
  },
  defeat(scene) {
    this.score(scene,null,1200,"exp");
    this.fade(scene,"amb_cathedral_drone",.24,600);
    this.cleared = true;
    this.filter(450);
    scene.time.delayedCall(1150,()=>this.fade(scene,"amb_cathedral_drone",.20,500));
  },
  sting(scene,key,volume) {
    if (!SHOWCASE_CONFIG.audio || !scene.cache.audio.exists(key)) return;
    const sound = scene.sound.add(key,{volume:volume*0.8*this.settings.musicVolume});
    this.route(scene,sound,"music");
    sound.once("complete",()=>sound.destroy());
    sound.play();
  },
};
