export class GameUI {
  constructor() {
    this.status = document.querySelector("#game-status");
    this.clock = document.querySelector("#game-clock");
    this.pauseButton = document.querySelector("#pause-button");
    this.pauseLabel = document.querySelector("#pause-label");
    this.pauseOverlay = document.querySelector("#pause-overlay");
    this.resumeButton = document.querySelector("#resume-button");
    this.pauseHandler = null;

    this.pauseButton.addEventListener("click", () => this.pauseHandler?.());
    this.resumeButton.addEventListener("click", () => this.pauseHandler?.());
  }

  setPauseHandler(handler) {
    this.pauseHandler = handler;
  }

  update(gameState) {
    const isPaused = gameState.status === "paused";
    this.status.textContent = isPaused ? "Expedition paused" : "Expedition active";
    this.clock.textContent = gameState.chronograph.getDisplayTime();
    this.pauseLabel.textContent = isPaused ? "Resume" : "Pause";
    this.pauseButton.setAttribute("aria-pressed", String(isPaused));
    this.pauseOverlay.hidden = !isPaused;
  }
}
