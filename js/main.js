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
  // Order is render order: PauseScene and SettingsScene draw above the game.
  scene: [BootScene, MenuScene, GameScene, TrailerScene, DeathScene, PauseScene, SettingsScene, ConfirmScene, CreditsScene, VictoryScene],
};
const game = new Phaser.Game(config);

// Tab holds the map open (js/WorldMapHUD.js); it must never move the browser's focus. The exploration tools keep
// it for their own panel.
window.addEventListener("keydown", (event) => {
  if (event.code === "Tab" && !(typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled())) event.preventDefault();
});

// The game is only played in fullscreen. Whenever the window is not
// fullscreen (at load, on the menu, in a run, on the death screen) the
// SPRITES/PAUSE.png overlay covers the page; clicking it enters fullscreen.
// Leaving fullscreen mid-run opens the pause menu under the overlay (or just
// pauses the game when the menu can't open, for example while dying); the
// click then returns to the pause menu, or resumes if no menu was opened.
// index.html loads this script after the page is parsed, so run at once then.
const setupFullscreenOverlay = () => {
  const overlay = document.getElementById("fullscreen-overlay");
  const inRun = () => game.scene.isActive("GameScene") || game.scene.isPaused("GameScene");
  const pauseMenuOpen = () => game.scene.isActive("PauseScene") || game.scene.isSleeping("PauseScene");
  const syncOverlay = () => {
    if ((typeof EnvReviewMode !== "undefined" && EnvReviewMode.isEnabled()) ||
        (typeof TrailerScene !== "undefined" && TrailerScene.isEnabled())) {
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
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setupFullscreenOverlay);
else setupFullscreenOverlay();
