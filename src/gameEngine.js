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

  render() {
    this.context.clearRect(0, 0, this.width, this.height);
    this.level.draw(this.context, this.width, this.height);
    this.drawPlayer();
    this.ui.update(this.gameState);
  }

  drawPlayer() {
    const { x, y, radius } = this.gameState.player;
    const context = this.context;

    context.save();
    context.shadowColor = "rgba(155, 234, 239, 0.8)";
    context.shadowBlur = 22;
    context.fillStyle = "#d8f6f5";
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = "rgba(255, 255, 255, 0.85)";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, radius + 5, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }
}
