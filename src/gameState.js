import { Player } from "./player.js";

export class GameStateManager {
  constructor({ controls, level, chronograph, relayChronograph, collision }) {
    this.controls = controls;
    this.level = level;
    this.chronograph = chronograph;
    this.relayChronograph = relayChronograph;
    this.collision = collision;
    this.status = "paused";
    this.width = 0;
    this.height = 0;
    this.player = new Player();
  }

  update(deltaTime) {
    if (this.status !== "running") {
      return;
    }

    this.player.update(
      deltaTime,
      this.controls,
      this.collision,
      this.level.getBounds(this.width, this.height),
      this.level.getObstacles(this.width, this.height),
    );
    this.chronograph.update(deltaTime);
    this.relayChronograph.update(deltaTime);
  }

  resize(width, height) {
    this.width = width;
    this.height = height;

    if (!this.player.initialized) {
      this.player.setPosition(width * 0.56, height * 0.52);
    }

    this.collision.constrainCircle(this.player, this.level.getBounds(width, height));
  }

  togglePause() {
    this.status = this.status === "running" ? "paused" : "running";
  }

  start() {
    this.status = "running";
  }
}
