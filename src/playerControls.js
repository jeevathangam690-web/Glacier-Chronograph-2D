export class PlayerControls {
  constructor(canvas) {
    this.pressedKeys = new Set();
    this.canvas = canvas;
    this.pointerTarget = null;
    this.isActiveHandler = () => true;
    this.pauseHandler = null;
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.clearKeys = this.clearKeys.bind(this);

    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.clearKeys);
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
  }

  setPauseHandler(handler) {
    this.pauseHandler = handler;
  }

  setActiveHandler(handler) {
    this.isActiveHandler = handler;
  }

  getDirection() {
    const x = Number(this.pressedKeys.has("d") || this.pressedKeys.has("arrowright"))
      - Number(this.pressedKeys.has("a") || this.pressedKeys.has("arrowleft"));
    const y = Number(this.pressedKeys.has("s") || this.pressedKeys.has("arrowdown"))
      - Number(this.pressedKeys.has("w") || this.pressedKeys.has("arrowup"));
    const magnitude = Math.hypot(x, y) || 1;

    return { x: x / magnitude, y: y / magnitude };
  }

  getPointerTarget() {
    return this.pointerTarget;
  }

  clearPointerTarget() {
    this.pointerTarget = null;
  }

  handleKeyDown(event) {
    const key = event.key.toLowerCase();

    if (key === "escape" && !event.repeat && this.pauseHandler) {
      this.pauseHandler();
      return;
    }

    if (!this.isActiveHandler()) {
      return;
    }

    if (event.target instanceof Element && event.target.closest("#chronograph-panel")) {
      return;
    }

    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      event.preventDefault();
    }

    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      this.clearPointerTarget();
    }

    this.pressedKeys.add(key);
  }

  handleKeyUp(event) {
    this.pressedKeys.delete(event.key.toLowerCase());
  }

  handlePointerDown(event) {
    if (!this.isActiveHandler() || event.button !== 0) {
      return;
    }

    const bounds = this.canvas.getBoundingClientRect();
    this.pointerTarget = {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };
  }

  clearKeys() {
    this.pressedKeys.clear();
    this.clearPointerTarget();
  }
}
