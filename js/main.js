const config = {
  type: Phaser.AUTO,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    parent: "game-container",
    width: 1280,
    height: 720,
  },
  backgroundColor: "#000000",
  pixelArt: true,
  physics: {
    default: "arcade",
    arcade: {
      gravity: { y: 800 },
      debug: true,
    },
  },
  scene: [BootScene, MenuScene, GameScene, DeathScene, PauseScene, SettingsScene, ControlsScene, ConfirmScene, CreditsScene, VictoryScene],
};
const game = new Phaser.Game(config);
TextureBudget.install(game);
window.addEventListener("keydown", (event) => {
  if (event.code === "Tab" && !(typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled())) event.preventDefault();
});

const setupFullscreenOverlay = () => {
  const overlay = document.getElementById("fullscreen-overlay");
  const inRun = () => game.scene.isActive("GameScene") || game.scene.isPaused("GameScene");
  const pauseMenuOpen = () => game.scene.isActive("PauseScene") || game.scene.isSleeping("PauseScene");
  const syncOverlay = () => {
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled()) {
      overlay.style.display = "none";
      return;
    }
    overlay.style.display = document.fullscreenElement ? "none" : "flex";
  };

  overlay.addEventListener("click", () => {
    if (game.sound && game.sound.locked) game.sound.unlock();
    UI.enterFullscreen().then((ok) => {
      if (ok && game.scene.isPaused("GameScene") && !pauseMenuOpen()) game.scene.resume("GameScene");
    });
  });

  document.addEventListener("fullscreenchange", () => {
    syncOverlay();
    if (typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled()) return;
    if (document.fullscreenElement || !inRun() || pauseMenuOpen()) return;
    const gameScene = game.scene.getScene("GameScene");
    if (game.scene.isActive("GameScene") && gameScene.requestPause()) return;
    if (game.scene.isActive("GameScene")) game.scene.pause("GameScene");
  });
  syncOverlay();
};
const startPageControls = () => (TouchControls.active() ? TouchControls.init(game) : setupFullscreenOverlay());
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startPageControls);
else startPageControls();
