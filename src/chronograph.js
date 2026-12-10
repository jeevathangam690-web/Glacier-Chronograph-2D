export class Chronograph {
  constructor() {
    this.elapsedSeconds = 0;
  }

  update(deltaTime) {
    this.elapsedSeconds += deltaTime;
  }

  reset() {
    this.elapsedSeconds = 0;
  }

  getDisplayTime() {
    const totalSeconds = Math.floor(this.elapsedSeconds);
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
    const seconds = (totalSeconds % 60).toString().padStart(2, "0");

    return `${minutes}:${seconds}`;
  }
}
