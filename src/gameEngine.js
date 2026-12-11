export class GameEngine {
  constructor({ canvas, gameState, ui, level }) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.gameState = gameState;
    this.ui = ui;
    this.level = level;
    this.width = 0;
    this.height = 0;
    this.previousTime = 0;
    this.frameId = null;
    this.dpr = 1;

    if (!this.context) {
      throw new Error("A 2D canvas context is not available.");
    }

    this.handleResize = this.resize.bind(this);
    this.frame = this.frame.bind(this);
  }

  start() {
    if (this.frameId !== null) {
      return;
    }

    this.resize();
    window.addEventListener("resize", this.handleResize);
    this.frameId = window.requestAnimationFrame(this.frame);
  }

  resize() {
    const bounds = this.canvas.getBoundingClientRect();
    this.width = bounds.width;
    this.height = bounds.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.context.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.gameState.resize(this.width, this.height);
    this.render();
  }

  frame(timestamp) {
    const deltaTime = this.previousTime === 0
      ? 0
      : Math.min((timestamp - this.previousTime) / 1000, 0.05);
    this.previousTime = timestamp;

    this.gameState.update(deltaTime);
    this.render();
    this.frameId = window.requestAnimationFrame(this.frame);
  }

  stop() {
    if (this.frameId !== null) {
      window.cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }

    this.previousTime = 0;
  }

  render() {
    this.context.clearRect(0, 0, this.width, this.height);
    const relayState = this.gameState.getRelaySnapshot();
    this.level.draw(this.context, this.width, this.height, relayState);
    this.gameState.hazards?.draw(this.context, this.gameState.hazardEnabled);
    if (this.gameState.spotlightEnabled) {
      this.gameState.spotlight?.draw(this.context, this.width, this.height);
    }
    this.drawPlayer();
    this.ui.update(this.gameState);
  }

  drawPlayer() {
    this.gameState.player.drawTarget(this.context);
    this.gameState.player.draw(this.context);
  }
}
