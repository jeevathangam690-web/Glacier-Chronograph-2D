import { Player } from "./player.js";

export class GameStateManager {
  constructor({
    controls,
    level,
    chronograph,
    relayChronograph,
    spotlight,
    hazards,
    relayConfigurations,
    collision,
  }) {
    this.controls = controls;
    this.level = level;
    this.chronograph = chronograph;
    this.relayChronograph = relayChronograph;
    this.spotlight = spotlight;
    this.hazards = hazards;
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
    this.spotlight?.configure(initialConfiguration.spotlight || {});
  }

  update(deltaTime) {
    if (this.status !== "running") {
      return;
    }

    this.spotlight?.update(deltaTime);
    const bridgeActive = this.relayChronograph.isBridgeActive();
    this.hazards?.update(deltaTime, bridgeActive, this.player);
    const blockedCornices = new Set();
    this.player.update(
      deltaTime,
      this.controls,
      this.collision,
      this.level.getBounds(this.width, this.height),
      [
        ...this.level.getObstacles(this.width, this.height, bridgeActive),
        ...(this.hazards?.getObstacles(bridgeActive) || []),
      ],
      (obstacle) => {
        if (obstacle.kind === "snow-cornice") {
          blockedCornices.add(obstacle.id);
        }
      },
    );
    for (const hazardId of blockedCornices) {
      this.hazards?.handleCollision(hazardId);
    }
    this.chronograph.update(deltaTime);
    this.relayChronograph.update(deltaTime);
  }

  get hazardEnabled() {
    return this.relayChronograph.isBridgeActive();
  }

  getHazardSnapshot() {
    return this.hazards?.getSnapshot(this.hazardEnabled) || {
      enabled: false,
      hazards: [],
    };
  }

  selectLaneAt(x, y) {
    const nodes = this.level.getRelayNodes(
      this.width,
      this.height,
      this.getRelaySnapshot().relays,
    );
    const hitRadius = Math.max(18, Math.min(this.width, this.height) * 0.035);
    const selectedNode = nodes.find((node) => Math.hypot(node.x - x, node.y - y) <= hitRadius);

    if (!selectedNode) {
      return null;
    }

    if (!selectedNode.illuminated) {
      return { laneId: null, blocked: true };
    }

    return {
      laneId: this.relayChronograph.selectLane(selectedNode.laneId),
      blocked: false,
    };
  }

  getRelaySnapshot() {
    const snapshot = this.relayChronograph.getSnapshot();
    const nodes = this.level.getRelayNodes(this.width, this.height, snapshot.relays);
    const illuminationByTarget = new Map(
      nodes.map((node) => [
        node.id,
        !this.spotlight || this.spotlight.isIlluminated(node.x, node.y, this.width, this.height),
      ]),
    );

    for (const relay of snapshot.relays) {
      relay.illuminated = illuminationByTarget.get(relay.id) || false;
    }

    for (const lane of snapshot.lanes) {
      for (const target of lane.targets) {
        target.illuminated = illuminationByTarget.get(target.id) || false;
      }

      lane.illuminated = lane.targets.length > 0 &&
        lane.targets.every((target) => target.illuminated);
    }

    return snapshot;
  }

  canAdjustLane(laneId) {
    return this.getRelaySnapshot().lanes
      .some((lane) => lane.id === laneId && lane.illuminated);
  }

  resize(width, height) {
    this.width = width;
    this.height = height;

    if (!this.player.initialized) {
      this.player.setPosition(width * 0.56, height * 0.52);
    }

    this.hazards?.resize(width, height);
    this.hazards?.setZones(this.level.getHazardZones(width, height));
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
    this.spotlight?.configure(configuration.spotlight || {});
    this.hazards?.configure(
      configuration.hazards,
      this.level.getHazardZones(this.width, this.height),
    );
    this.chronograph.reset();
    this.currentLevelId = configuration.id;
    this.levelName = configuration.name;
    this.player.setPosition(this.width * 0.56, this.height * 0.52);
    this.collision.constrainCircle(this.player, this.level.getBounds(this.width, this.height));
    this.status = "running";
  }
}
