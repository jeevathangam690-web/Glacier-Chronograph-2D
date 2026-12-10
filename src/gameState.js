export class GameStateManager {
  constructor({ controls, level, chronograph, collision }) {
    this.controls = controls;
    this.level = level;
    this.chronograph = chronograph;
    this.collision = collision;
    this.status = "paused";
    this.width = 0;
    this.height = 0;
    this.player = {
      x: 0,
      y: 0,
      radius: 11,
      speed: 220,
    };
  }

  update(deltaTime) {
    if (this.status !== "running") {
      return;
    }

    const direction = this.controls.getDirection();
    this.player.x += direction.x * this.player.speed * deltaTime;
    this.player.y += direction.y * this.player.speed * deltaTime;
    this.collision.constrainCircle(this.player, this.level.getBounds(this.width, this.height));
    this.chronograph.update(deltaTime);
  }

  resize(width, height) {
    this.width = width;
    this.height = height;

    if (this.player.x === 0 && this.player.y === 0) {
      this.player.x = width * 0.56;
      this.player.y = height * 0.52;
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
