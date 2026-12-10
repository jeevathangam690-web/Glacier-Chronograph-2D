export class PlayerControls {
  constructor() {
    this.pressedKeys = new Set();
    this.pauseHandler = null;
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.clearKeys = this.clearKeys.bind(this);

    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.clearKeys);
  }

  setPauseHandler(handler) {
    this.pauseHandler = handler;
  }

  getDirection() {
    const x = Number(this.pressedKeys.has("d") || this.pressedKeys.has("arrowright"))
      - Number(this.pressedKeys.has("a") || this.pressedKeys.has("arrowleft"));
    const y = Number(this.pressedKeys.has("s") || this.pressedKeys.has("arrowdown"))
      - Number(this.pressedKeys.has("w") || this.pressedKeys.has("arrowup"));
    const magnitude = Math.hypot(x, y) || 1;

    return { x: x / magnitude, y: y / magnitude };
  }

  handleKeyDown(event) {
    const key = event.key.toLowerCase();

    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      event.preventDefault();
    }

    if (key === "escape" && !event.repeat && this.pauseHandler) {
      this.pauseHandler();
      return;
    }

    this.pressedKeys.add(key);
  }

  handleKeyUp(event) {
    this.pressedKeys.delete(event.key.toLowerCase());
  }

  clearKeys() {
    this.pressedKeys.clear();
  }
}
