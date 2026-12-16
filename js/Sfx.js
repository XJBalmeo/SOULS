// Sound effects (Famine Overhaul): mastered 22.05 kHz mono CC0 foley WAVs from tools/audio/build_cc0_sfx.py.
// Volume = Effects Volume setting; Master Volume is applied by the sound manager.
const SFX_KEYS = [
  "bow_draw", "bow_release", "arrow_hit", "enemy_hit", "player_hurt",
  "starved_rasp", "lunge_whoosh", "body_thud",
  "reaper_arrive", "reaper_telegraph", "scythe_swing", "parry_clang", "parry_death_shatter", "parry_death_stomp", "parry_fail", "revive",
  "sword_whoosh", "footstep_0", "footstep_1", "jump_whoosh", "land_stone",
  "roll_cloth", "block_thud", "crow_shriek", "crow_swoosh", "ui_move", "ui_confirm",
  "mechanism_click", "gate_release", "cache_open", "secret_reveal", "shrine_activate", "puzzle_solved", "arena_lock", "chapter_clear",
];

const Sfx = {
  _lastPlayedAt: {},

  preload(scene) {
    SFX_KEYS.forEach((key) => {
      if (!scene.cache.audio.exists(key)) scene.load.audio(key, "SPRITES/SFX/" + key.toUpperCase() + ".wav");
    });
  },

  volume() {
    try {
      return SoulsSettings.load().sfxVolume;
    } catch {
      return 0.8;
    }
  },

  // Fire-and-forget. Returns the sound (or null) so callers can stop long ones.
  play(scene, key, volume = 1, config = {}) {
    if (!SHOWCASE_CONFIG.audio) return null;
    if (!scene || !scene.cache || !scene.cache.audio || !scene.cache.audio.exists(key)) return null;
    const minIntervalMs = config.cooldownMs || 0;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (minIntervalMs > 0 && now - (Sfx._lastPlayedAt[key] || 0) < minIntervalMs) return null;
    Sfx._lastPlayedAt[key] = now;
    const sound = scene.sound.add(key, {
      volume: volume * Sfx.volume(),
      detune: config.detune || 0,
    });
    sound.once("complete", () => sound.destroy());
    sound.play();
    return sound;
  },

  // Subtle pitch jitter + cooldown to prevent listener fatigue on repeated combat foley.
  playVaried(scene, key, volume = 0.8, detuneRange = 140, cooldownMs = 70) {
    const detune = Math.round((Math.random() * 2 - 1) * detuneRange);
    return Sfx.play(scene, key, volume, { detune, cooldownMs });
  },
};
