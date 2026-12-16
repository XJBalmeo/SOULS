// AudioDirector: manages original looping exploration music honoring SoulsSettings,
// user-gesture WebAudio unlock, pause/resume/ducking, and zero duplicate loops on restart.
const AudioDirector = {
  _musicKey: null,
  _musicSound: null,
  _duckFactor: 1,

  preload(scene) {
    if (!scene.cache.audio.exists("music_famine_explore")) {
      scene.load.audio("music_famine_explore", "SPRITES/AUDIO/FAMINE_EXPLORE.ogg");
    }
    if (!scene.cache.audio.exists("music_famine_boss")) {
      scene.load.audio("music_famine_boss", "SPRITES/AUDIO/FAMINE_BOSS.ogg");
    }
  },

  musicVolume() {
    try {
      return SoulsSettings.load().musicVolume;
    } catch {
      return 0.8;
    }
  },

  playMusic(scene, key = "music_famine_explore") {
    if (!SHOWCASE_CONFIG.audio) return null;
    if (!scene || !scene.cache.audio.exists(key)) return null;
    // Reuse single active loop cleanly without spawning overlapping tracks on restart
    if (AudioDirector._musicSound && AudioDirector._musicKey === key && AudioDirector._musicSound.isPlaying) {
      AudioDirector.syncVolume(scene);
      return AudioDirector._musicSound;
    }
    AudioDirector.stopMusic();
    const targetVol = AudioDirector.musicVolume() * 0.55 * AudioDirector._duckFactor;
    const snd = scene.sound.add(key, { loop: true, volume: targetVol });
    const startLoop = () => {
      if (!snd.pendingRemove && !snd.isPlaying && AudioDirector._musicSound === snd) {
        snd.play();
      }
    };
    AudioDirector._musicKey = key;
    AudioDirector._musicSound = snd;
    if (scene.sound.locked) {
      scene.sound.once("unlocked", startLoop);
    } else {
      startLoop();
    }
    return snd;
  },

  syncVolume(scene) {
    if (!AudioDirector._musicSound || AudioDirector._musicSound.pendingRemove) return;
    AudioDirector._musicSound.setVolume(AudioDirector.musicVolume() * 0.55 * AudioDirector._duckFactor);
    if (scene && scene.sound) {
      try {
        scene.sound.volume = SoulsSettings.load().masterVolume;
      } catch {
        // Ignore storage error
      }
    }
  },

  duck(factor = 0.25) {
    AudioDirector._duckFactor = factor;
    AudioDirector.syncVolume();
  },

  unduck() {
    AudioDirector._duckFactor = 1;
    AudioDirector.syncVolume();
  },

  pauseMusic() {
    if (AudioDirector._musicSound && AudioDirector._musicSound.isPlaying) {
      AudioDirector._musicSound.pause();
    }
  },

  resumeMusic() {
    if (AudioDirector._musicSound && AudioDirector._musicSound.isPaused) {
      AudioDirector._musicSound.resume();
    }
  },

  stopMusic() {
    if (AudioDirector._musicSound) {
      try {
        AudioDirector._musicSound.stop();
        AudioDirector._musicSound.destroy();
      } catch {
        // Safe cleanup
      }
    }
    AudioDirector._musicSound = null;
    AudioDirector._musicKey = null;
    AudioDirector._duckFactor = 1;
  },
};
