// [priority, minimum interval in ms, pitch variation in percent]. Lower numbers win.
const FAMINE_CUES = {
  chapter_clear: [2, 0, 0],
  amb_creak_metal: [4, 9000, 5],
  amb_crow_caw: [4, 8000, 5],
  amb_stone_drip: [4, 3500, 5],
  shrine_hum: [4, 0, 0],
  shrine_activate: [3, 1000, 0],
  acid_spew: [3, 280, 5],
  acid_burst: [3, 220, 5],
  acid_arc: [3, 300, 5],
  arena_lock: [2, 1000, 0],
  trap_wall_grind: [2, 100, 0],
  trap_wall_jolt: [2, 110, 6],
  trap_wall_settle: [1, 350, 4],
  gate_release: [1, 900, 0],
  gate_locked_rattle: [2, 350, 4],
  gate_cathedral_unseal: [0, 900, 0],
  gate_cathedral_slam: [0, 900, 0],
  key_shimmer_ping: [3, 3600, 5],
  key_pickup: [0, 900, 0],
  portal_climb_cue: [4, 4500, 5],
  portal_enter: [2, 400, 4],
  step_stone: [3, 140, 5],
  step_bridge: [3, 140, 5],
  step_cathedral: [3, 140, 5],
  land_stone: [3, 160, 5],
  land_bridge: [3, 160, 5],
  land_cathedral: [3, 160, 5],
  sword_whoosh: [1, 80, 5],
  parry_clang: [0, 100, 3],
  parry_death_stomp: [0, 500, 0],
  rat_bite: [1, 85, 4],
  starved_rasp: [1, 140, 0],
  starved_lunge: [1, 90, 4],
  body_thud: [1, 80, 4],
  crawler_warn: [1, 140, 0],
  crawler_rush: [1, 90, 4],
  rot_swell: [1, 140, 0],
  rot_burst: [1, 95, 4],
  crow_shriek: [1, 220, 3],
  bow_draw: [1, 60, 0],
  arrow_hit: [1, 45, 4],
  lunge_whoosh: [1, 60, 4],
  bow_release: [1, 140, 5],
  arrow_glint_cue: [0, 250, 0],
  crow_dive_screech: [0, 350, 0],
  ck_chain_step: [2, 260, 5],
  ck_fall_whoosh: [1, 300, 0],
  ck_land_slam: [0, 400, 0],
  ck_throw_windup: [0, 350, 0],
  ck_sword_throw: [1, 250, 3],
  ck_sword_impact: [1, 250, 3],
  ck_chain_taut: [0, 250, 2],
  ck_chain_dash: [1, 250, 3],
  ck_sword_catch: [1, 250, 3],
  elev_plate_dip: [2, 180, 3],
  elev_lever_clang: [2, 180, 4],
  elev_start_clunk: [2, 250, 3],
  elev_winch_loop: [2, 0, 0],
  elev_arrive_thud: [2, 250, 3],
  ck_rasp_idle: [3, 2800, 5],
  ck_windup_telegraph: [0, 400, 0],
  ck_lunge_roar: [2, 350, 5],
  ck_armor_thud: [1, 70, 5],
  ck_flesh_flinch: [1, 70, 5],
  ck_parry_groan: [2, 800, 5],
  ck_defeat_collapse: [2, 1000, 0],
  hk_engage_aura: [2, 1000, 0],
  hk_step_spectral: [2, 240, 5],
  hk_cleave_telegraph: [0, 350, 0],
  hk_cleave_slash: [2, 350, 5],
  hk_thrust_telegraph: [0, 350, 0],
  hk_thrust_dash: [2, 350, 5],
  hk_skull_cast: [2, 400, 5],
  hk_skull_hum: [3, 0, 0],
  hk_skull_impact: [1, 80, 5],
  hk_judge_charge: [0, 600, 0],
  hk_judge_erupt: [2, 500, 0],
  hk_phase2_roar: [0, 1000, 0],
  hk_parry_break: [2, 500, 5],
  hk_hazard_dissipate: [3, 200, 5],
  hk_death_collapse: [2, 1000, 0],
  reaper_telegraph: [0, 0, 0],
  ui_move: [3, 0, 0],
  ui_confirm: [3, 0, 0],
  ui_back: [3, 0, 0],
  ui_start: [0, 0, 0],
  ui_title_slice: [0, 0, 0],
  scythe_swing: [0, 0, 0],
  parry_death_shatter: [0, 0, 0],
};
// All takes share the event's cooldown, priority and cancellation key.
const ENEMY_TAKES = {
  rat_bite: 3, starved_rasp: 3, starved_lunge: 3, body_thud: 3,
  crawler_rush: 3, rot_burst: 3, crow_shriek: 3,
  bow_draw: 3, bow_release: 3, arrow_hit: 3, lunge_whoosh: 3,
  ck_chain_step: 3, ck_rasp_idle: 3, ck_lunge_roar: 3, ck_armor_thud: 3,
  ck_flesh_flinch: 3, ck_parry_groan: 2, hk_step_spectral: 3,
  hk_cleave_slash: 3, hk_thrust_dash: 3, hk_skull_impact: 3,
};
for (const kind of ["rat", "starved", "archer", "crow", "crawler", "rot", "hk"]) {
  FAMINE_CUES[kind + "_hit"] = [1, 40, 3];
  ENEMY_TAKES[kind + "_hit"] = 3;
  if (kind !== "hk") {
    FAMINE_CUES[kind + "_death"] = [1, 55, 2];
    ENEMY_TAKES[kind + "_death"] = 2;
  }
}
const SFX_KEYS = [
  "enemy_hit", "footstep_0", "footstep_1",
  "player_hurt", "reaper_arrive", "parry_fail", "revive", "jump_whoosh", "roll_cloth", "block_thud",
  ...Object.entries(ENEMY_TAKES).flatMap(([k,n]) => Array.from({length:n-1}, (_,i) => k + "_" + (i+2))),
  "crow_swoosh", "mechanism_click", "cache_open", "secret_reveal", "puzzle_solved",
  ...Object.keys(FAMINE_CUES).flatMap(k => k.startsWith("step_") ? [1,2,3].map(n => k + "_0" + n) : [k]),
];

const Sfx = {
  voices: new Set(),
  preload(scene) {
    for (const key of SFX_KEYS) {
      if (!scene.cache.audio.exists(key)) scene.load.audio(key, "SPRITES/SFX/" + key.toUpperCase() + ".wav");
    }
  },
  volume() {
    try { return SoulsSettings.load().sfxVolume; } catch { return 0.8; }
  },
  play(scene, key, volume = 1, config = {}) {
    if (!SHOWCASE_CONFIG.audio || !scene?.cache.audio.exists(key)) return null;
    const family = key.replace(/_0[123]$/, "");
    const [priority, cooldown, jitter] = FAMINE_CUES[family] || [1, config.cooldownMs || 0, 0];
    const now = performance.now();
    scene.cueTimes ??= {};
    if (now - (scene.cueTimes[family] ?? -Infinity) < Math.max(cooldown,config.cooldownMs || 0)) return null;
    if (this.voices.size >= 14) {
      if (priority >= 3) return null;
      // Set iteration is chronological. Evict the oldest of the least important tier.
      let victim;
      for (const v of this.voices) {
        if (v.priority > (victim?.priority || 0)) victim = v;
      }
      if (!victim || victim.priority < priority) return null;
      victim.sound.destroy();
    }
    const gain = Math.min(volume, [0.96,0.78,0.88,0.55,0.46][priority]);
    let clip = key;
    if (ENEMY_TAKES[key]) {
      scene.lastTake ??= {};
      const count = ENEMY_TAKES[key];
      const previous = scene.lastTake[key];
      // Random first take, then choose uniformly among the remaining takes.
      const take = previous == null ? Math.floor(Math.random() * count)
        : (previous + 1 + Math.floor(Math.random() * (count - 1))) % count;
      scene.lastTake[key] = take;
      if (take && scene.cache.audio.exists(key + "_" + (take + 1))) clip += "_" + (take + 1);
    }
    const sound = scene.sound.add(clip, {
      volume: gain * this.volume(), loop: !!config.loop, pan: config.pan || 0,
      rate: 1 + (Math.random() * 2 - 1) * jitter / 100,
      detune: FAMINE_CUES[family] ? 0 : config.detune || 0,
    });
    const voice = { scene, key, sound, priority, gain, loop: !!config.loop };
    this.voices.add(voice);
    sound.once("destroy", () => this.voices.delete(voice));
    if (!config.loop) sound.once("complete", () => sound.destroy());
    if (priority === 4) AudioDirector.route(scene, sound, "environment");
    if (family === "step_cathedral" || family === "land_cathedral") AudioDirector.route(scene,sound,"hall");
    if (!sound.play() && !scene.sound.locked) { sound.destroy(); return null; }
    if (family === "step_stone" && scene.currentRoomEntry?.roomIndex === 4 && sound.volumeNode) {
      const t = scene.sound.context.currentTime;
      const g = sound.volumeNode.gain;
      g.setValueAtTime(g.value,t+.055).linearRampToValueAtTime(0,t+.10);
    }
    scene.cueTimes[family] = now;
    AudioDirector.accent(key);
    return sound;
  },
  enemy(scene, actor, key, volume) {
    const offset = actor.x - scene.player.x;
    return this.play(scene, key, volume, { pan: Phaser.Math.Clamp(offset / 256, -.68, .68) });
  },
  hit(scene, actor, lethal) {
    const kind = actor.getData("kind") || "rat";
    const rig = actor.getData("mbRef")?.rig;
    const voice = { gut_crawler: "crawler", rot_carrier: "rot", boss: "hk",
      miniboss: rig === "rot" ? "rot" : "starved" }[kind] || kind;
    this.enemy(scene, actor, voice + (lethal ? "_death" : "_hit"), lethal ? .78 : .72);
  },
  playVaried(scene, key, volume = 0.8, detuneRange = 84, cooldownMs = 70) {
    return this.play(scene, key, volume, { detune: Math.round((Math.random()*2-1)*detuneRange), cooldownMs });
  },
  loop(scene, key, volume, pan = 0) {
    for (const v of this.voices) {
      if (v.scene !== scene || v.key !== key) continue;
      if (v.gain !== volume) v.sound.setVolume((v.gain = volume) * AudioDirector.settings.sfxVolume);
      v.sound.setPan?.(pan);
      return v.sound;
    }
    return this.play(scene, key, volume, { loop: true, pan });
  },
  stop(scene, key) {
    for (const v of this.voices) if (v.scene === scene && v.key === key) v.sound.destroy();
  },
  cleanup(scene) {
    for (const v of this.voices) if (v.scene === scene && v.loop) v.sound.destroy();
    scene.cueTimes = {};
  },
};
