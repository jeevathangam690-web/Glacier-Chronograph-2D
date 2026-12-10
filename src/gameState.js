import { Player } from "./player.js";

export class GameStateManager {
  constructor({
    controls,
    level,
    chronograph,
    relayChronograph,
    relayConfigurations,
    collision,
  }) {
    this.controls = controls;
    this.level = level;
    this.chronograph = chronograph;
    this.relayChronograph = relayChronograph;
    this.relayConfigurations = new Map(
      relayConfigurations.map((configuration) => [configuration.id, configuration]),
    );
    this.collision = collision;
    this.status = "paused";
    this.width = 0;
    this.height = 0;
    this.player = new Player();
    const initialConfiguration = relayConfigurations[0];

    if (!initialConfiguration) {
      throw new Error("At least one relay level configuration is required.");
    }

    this.currentLevelId = initialConfiguration.id;
    this.levelName = initialConfiguration.name;
    this.relayChronograph.configure(initialConfiguration);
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
      this.level.getObstacles(
        this.width,
        this.height,
        this.relayChronograph.isBridgeActive(),
      ),
    );
    this.chronograph.update(deltaTime);
    this.relayChronograph.update(deltaTime);
  }

  selectLaneAt(x, y) {
    const nodes = this.level.getRelayNodes(
      this.width,
      this.height,
      this.relayChronograph.getSnapshot().relays,
    );
    const hitRadius = Math.max(18, Math.min(this.width, this.height) * 0.035);
    const selectedNode = nodes.find((node) => Math.hypot(node.x - x, node.y - y) <= hitRadius);

    if (!selectedNode) {
      return null;
    }

    return this.relayChronograph.selectLane(selectedNode.laneId);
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

  start(levelId = this.currentLevelId) {
    const configuration = this.relayConfigurations.get(levelId);

    if (!configuration) {
      throw new RangeError(`Unknown expedition: ${levelId}`);
    }

    this.relayChronograph.configure(configuration);
    this.chronograph.reset();
    this.currentLevelId = configuration.id;
    this.levelName = configuration.name;
    this.player.setPosition(this.width * 0.56, this.height * 0.52);
    this.collision.constrainCircle(this.player, this.level.getBounds(this.width, this.height));
    this.status = "running";
  }
}
