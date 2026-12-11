import { Player } from "./player.js";
import { TutorialGuide } from "./tutorialGuide.js";

export class GameStateManager {
  constructor({
    controls,
    level,
    chronograph,
    relayChronograph,
    spotlight,
    hazards,
    levelManager,
    relayConfigurations,
    collision,
    onSound = () => {},
  }) {
    this.controls = controls;
    this.level = level;
    this.chronograph = chronograph;
    this.relayChronograph = relayChronograph;
    this.spotlight = spotlight;
    this.hazards = hazards;
    this.levelManager = levelManager;
    this.relayConfigurations = new Map(
      relayConfigurations.map((configuration) => [configuration.id, configuration]),
    );
    this.collision = collision;
    this.onSound = onSound;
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
    this.spotlightEnabled = initialConfiguration.spotlight?.enabled !== false;
    this.exitRequired = false;
    this.completionSnapshot = null;
    this.tutorialGuide = null;
    this.lastMovementSoundTime = 0;
    this.successfulSynchronizations = 0;
    this.relayChronograph.configure(initialConfiguration);
    this.spotlight?.configure(initialConfiguration.spotlight || {});
  }

  update(deltaTime) {
    if (this.status !== "running") {
      return;
    }

    const previousBeatCount = this.relayChronograph.getSnapshot().beatCount;

    if (this.spotlightEnabled) {
      this.spotlight?.update(deltaTime);
    }
    const bridgeActive = this.relayChronograph.isBridgeActive();
    this.hazards?.update(deltaTime, bridgeActive, this.player);
    this.spotlight?.setVisibilityMultiplier(this.hazards?.getVisibilityMultiplier() || 1);
    const blockedHazards = new Set();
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
        if (obstacle.kind === "snow-cornice" || obstacle.kind === "moving-snow") {
          blockedHazards.add(obstacle.id);
        }
      },
    );
    for (const hazardId of blockedHazards) {
      this.hazards?.handleCollision(hazardId);
    }
    if (this.player.isWalking) {
      const movementElapsed = this.chronograph.elapsedSeconds -
        this.lastMovementSoundTime;

      if (movementElapsed >= 0.18) {
        this.lastMovementSoundTime = this.chronograph.elapsedSeconds;
        this.onSound("player-movement");
      }
    }
    this.chronograph.update(deltaTime);
    this.relayChronograph.update(deltaTime);
    const currentBeatCount = this.relayChronograph.getSnapshot().beatCount;

    if (currentBeatCount !== previousBeatCount) {
      this.onSound("master-beat");
    }

    if (this.relayChronograph.isSynchronizationWindowExpired()) {
      this.failCurrentLevel();
      return;
    }

    const bridgeActiveNow = this.relayChronograph.isBridgeActive();

    if (this.tutorialGuide) {
      this.updateTutorialGuide(bridgeActiveNow);

      if (this.tutorialGuide.stage === "complete") {
        this.completeCurrentLevel();
      }
    } else if (
      this.levelManager &&
      bridgeActiveNow &&
      (!this.exitRequired || this.hasReachedExit())
    ) {
      this.completeCurrentLevel();
    }
  }

  completeCurrentLevel() {
    if (this.status === "completed") {
      return;
    }

    const relaySnapshot = this.relayChronograph.getSnapshot();
    this.completionSnapshot = this.levelManager?.completeLevel(
      this.currentLevelId,
      {
        completionTimeSeconds: this.chronograph.elapsedSeconds,
        mistakes: relaySnapshot.mistakeCount,
        successfulSynchronizations: relaySnapshot.lastResult?.success
          ? this.successfulSynchronizations
          : 0,
      },
    ) || null;
    this.status = this.currentLevelId === "master-chronograph"
      ? "victory"
      : "completed";
    this.onSound("level-complete");
  }

  failCurrentLevel() {
    if (this.status === "failed") {
      return;
    }

    this.status = "failed";
    this.onSound("game-over");
  }

  updateTutorialGuide(bridgeActive) {
    const relaySnapshot = this.relayChronograph.getSnapshot();
    const relayNodes = this.level.getRelayNodes(
      this.width,
      this.height,
      relaySnapshot.relays,
    );
    const relayPosition = relayNodes.find((relay) => relay.id === this.tutorialGuide.relayId);

    this.tutorialGuide.update({
      player: this.player,
      relayPosition,
      exitPosition: this.level.getExitPosition(this.width, this.height),
      bridgeActive,
      worldScale: Math.min(this.width, this.height),
    });
  }

  getTutorialSnapshot() {
    if (this.tutorialGuide) {
      return this.tutorialGuide.getSnapshot();
    }

    if (this.currentLevelId === "shattered-corridors") {
      return this.getShatteredCorridorsHint();
    }

    if (this.currentLevelId === "frozen-divide") {
      return this.getFrozenDivideHint();
    }

    if (this.currentLevelId === "master-chronograph") {
      return this.getMasterChronographHint();
    }

    if (this.currentLevelId !== "split-icefields") {
      return null;
    }

    const snapshot = this.relayChronograph.getSnapshot();
    const result = snapshot.lastResult;

    if (snapshot.bridgeActive) {
      return {
        stage: "split-exit",
        label: "SPLIT ICEFIELDS · OBJECTIVE",
        instruction: "Both bridges are active. Cross either bridge and reach the EXIT beacon on the far shelf.",
      };
    }

    if (result?.success) {
      return {
        stage: "split-bridges",
        label: "SPLIT ICEFIELDS · OBJECTIVE",
        instruction: "Both relays match the master beat. Wait for the paired bridges to finish activating.",
      };
    }

    if (result?.synchronizedCount > 0) {
      const alignedLanes = result.lanes
        .filter((lane) => lane.required && lane.synchronized)
        .map((lane) => lane.name);
      const remainingLanes = result.lanes
        .filter((lane) => lane.required && !lane.synchronized)
        .map((lane) => lane.name);

      return {
        stage: "split-partial",
        label: "SPLIT ICEFIELDS · OBJECTIVE",
        instruction: `${alignedLanes.join(", ")} is aligned; ${remainingLanes.join(", ")} still needs tuning. Wait for its relay to enter the spotlight, then adjust it. Both lanes must match before the bridges activate.`,
      };
    }

    return {
      stage: "split-intro",
      label: "SPLIT ICEFIELDS · OBJECTIVE",
      instruction: "Two independent lanes share one master beat. Switch lanes in the panel, wait for the spotlight to reveal each relay, tune both within ±18°, then test synchronization.",
    };
  }

  getShatteredCorridorsHint() {
    const snapshot = this.relayChronograph.getSnapshot();
    const remainingSeconds = Math.ceil(
      snapshot.synchronizationWindowRemainingSeconds || 0,
    );
    const label = "SHATTERED CORRIDORS · SYNC WINDOW";

    if (snapshot.bridgeActive) {
      return {
        stage: "shattered-exit",
        label,
        instruction: "All three relays are aligned. Cross the western bridge to EXIT; the marked snow-drift paths are avoidable.",
      };
    }

    if (snapshot.bridgeActivationRequested) {
      return {
        stage: "shattered-bridges",
        label,
        instruction: "All three relays are aligned. The final bridges are activating; the synchronization window is held.",
      };
    }

    const result = snapshot.lastResult;

    if (result?.synchronizedCount > 0) {
      const alignedLanes = result.lanes
        .filter((lane) => lane.required && lane.synchronized)
        .map((lane) => lane.name);
      const remainingLanes = result.lanes
        .filter((lane) => lane.required && !lane.synchronized)
        .map((lane) => lane.name);

      return {
        stage: "shattered-partial",
        label,
        instruction: `${alignedLanes.join(", ")} aligned; ${remainingLanes.join(", ")} still need tuning. Watch the spotlight and drift paths. ${remainingSeconds}s remain in the synchronization window.`,
      };
    }

    return {
      stage: "shattered-intro",
      label,
      instruction: `Tune all three independent relays within ±${snapshot.toleranceDegrees}° before the ${remainingSeconds}s window closes. The spotlight and hazard paths follow predictable cycles; watch for the blizzard warning.`,
    };
  }

  getFrozenDivideHint() {
    const snapshot = this.relayChronograph.getSnapshot();
    const remainingSeconds = Math.ceil(
      snapshot.synchronizationWindowRemainingSeconds || 0,
    );
    const laneNames = new Map(snapshot.lanes.map((lane) => [lane.id, lane.name]));
    const sequenceNames = snapshot.synchronizationSequence
      ?.map((laneId) => laneNames.get(laneId))
      .filter(Boolean) || [];
    const sequenceLabel = sequenceNames.join(" → ");
    const label = "THE FROZEN DIVIDE · MASTER SEQUENCE";

    if (snapshot.bridgeActive) {
      return {
        stage: "divide-active",
        label,
        instruction: "All four relays are synchronized in the planned sequence. The final bridge is active.",
      };
    }

    if (snapshot.bridgeActivationRequested) {
      return {
        stage: "divide-activating",
        label,
        instruction: "The four-relay sequence is valid. The final bridge is activating; keep clear of the cornice zones.",
      };
    }

    const result = snapshot.lastResult;

    if (result?.sequenceViolationLaneId) {
      const violationName = laneNames.get(result.sequenceViolationLaneId);
      const expectedLaneId = snapshot.synchronizationSequence[
        result.sequenceProgress.length
      ];
      const expectedName = laneNames.get(expectedLaneId);

      return {
        stage: "divide-sequence",
        label,
        instruction: `${violationName} aligned out of order. Expected ${expectedName}. Take that relay out of phase, then restart the sequence: ${sequenceLabel}.`,
      };
    }

    if (result?.synchronizedCount > 0) {
      const alignedLanes = result.lanes
        .filter((lane) => lane.required && lane.synchronized)
        .map((lane) => lane.name);
      const remainingLanes = result.lanes
        .filter((lane) => lane.required && !lane.synchronized)
        .map((lane) => lane.name);

      return {
        stage: "divide-partial",
        label,
        instruction: `${alignedLanes.join(", ")} aligned; ${remainingLanes.join(", ")} remain. Follow ${sequenceLabel} and keep the four relays within ±${snapshot.toleranceDegrees}°. ${remainingSeconds}s remain.`,
      };
    }

    return {
      stage: "divide-intro",
      label,
      instruction: `Plan the relay order: ${sequenceLabel}. The spotlight reveals the lanes in that order. Align each relay within ±${snapshot.toleranceDegrees}°, then test before the ${remainingSeconds}s window closes. Four failed tests will restart the sequence.`,
    };
  }

  getMasterChronographHint() {
    const snapshot = this.relayChronograph.getSnapshot();
    const remainingSeconds = Math.ceil(
      snapshot.synchronizationWindowRemainingSeconds || 0,
    );
    const laneNames = new Map(snapshot.lanes.map((lane) => [lane.id, lane.name]));
    const initialSequence = snapshot.synchronizationSequence
      ?.map((laneId) => laneNames.get(laneId))
      .filter(Boolean) || [];
    const masterSequence = snapshot.masterSequence || [];
    const masterSequenceLabel = masterSequence
      .map((entry) => `${entry.laneName} ${entry.phaseOffsetDegrees > 0 ? "+" : ""}${entry.phaseOffsetDegrees}°`)
      .join(" → ");
    const label = "THE MASTER CHRONOGRAPH · FINAL SEQUENCE";

    if (snapshot.bridgeActive) {
      return {
        stage: "master-summit",
        label,
        instruction: "The final glacier bridge is active. Cross it and reach the summit beacon.",
      };
    }

    if (snapshot.masterSequenceActive) {
      const result = snapshot.lastResult;
      const violationName = masterSequence.find(
        (entry) => entry.laneId === result?.masterSequenceViolationLaneId,
      )?.laneName;
      const expectedEntry = masterSequence[snapshot.masterSequenceProgress.length];

      if (violationName) {
        return {
          stage: "master-sequence",
          label,
          instruction: `${violationName} reached the wrong master phase. Expected ${expectedEntry?.laneName} at ${expectedEntry?.phaseOffsetDegrees}°. Reset that relay, then repeat the sequence: ${masterSequenceLabel}.`,
        };
      }

      if (snapshot.masterSequenceSatisfied) {
        return {
          stage: "master-activating",
          label,
          instruction: "The master sequence is complete. The final glacier bridge is activating.",
        };
      }

      return {
        stage: "master-sequence",
        label,
        instruction: `Relays activated. Complete the master sequence in order: ${masterSequenceLabel}. Set each lane to its target phase, then test synchronization. ${remainingSeconds}s remain.`,
      };
    }

    const result = snapshot.lastResult;

    if (result?.sequenceViolationLaneId) {
      const violationName = laneNames.get(result.sequenceViolationLaneId);
      const expectedLaneId = snapshot.synchronizationSequence[
        result.sequenceProgress.length
      ];

      return {
        stage: "master-relays",
        label,
        instruction: `${violationName} aligned out of order. Expected ${laneNames.get(expectedLaneId)}. Reset that relay and align the five targets in order: ${initialSequence.join(" → ")}.`,
      };
    }

    if (result?.synchronizedCount > 0) {
      const alignedLanes = result.lanes
        .filter((lane) => lane.required && lane.synchronized)
        .map((lane) => lane.name);
      const remainingLanes = result.lanes
        .filter((lane) => lane.required && !lane.synchronized)
        .map((lane) => lane.name);

      return {
        stage: "master-relays",
        label,
        instruction: `${alignedLanes.join(", ")} aligned; ${remainingLanes.join(", ")} remain. Follow ${initialSequence.join(" → ")} and keep all five within ±${snapshot.toleranceDegrees}°. ${remainingSeconds}s remain.`,
      };
    }

    return {
      stage: "master-relays",
      label,
      instruction: `Synchronize five staggered relays in order: ${initialSequence.join(" → ")}. The spotlight reveals each lane. Keep all five within ±${snapshot.toleranceDegrees}° before the ${remainingSeconds}s window closes.`,
    };
  }

  hasReachedExit() {
    const exitPosition = this.level.getExitPosition(this.width, this.height);

    return exitPosition !== null &&
      Math.hypot(
        this.player.x - exitPosition.x,
        this.player.y - exitPosition.y,
      ) <= Math.max(26, Math.min(this.width, this.height) * 0.045);
  }

  notifyChronographOpened() {
    this.tutorialGuide?.chronographOpened();
  }

  get hazardEnabled() {
    return this.relayChronograph.isBridgeActive();
  }

  getHazardSnapshot() {
    return this.hazards?.getSnapshot(this.hazardEnabled) || {
      enabled: false,
      blizzard: { active: false, visibilityMultiplier: 1 },
      movingSnow: [],
      hazards: [],
    };
  }

  handleRelayTestResult(result) {
    this.tutorialGuide?.synchronizationTested(result);

    this.onSound(result.success ? "relay-success" : "relay-failure");

    if (result.success) {
      this.successfulSynchronizations += 1;
    }

    if (
      result.success &&
      (!result.masterSequenceActive || result.masterSequenceSatisfied)
    ) {
      this.onSound("bridge-activate");
    }

    if (result.limitReached) {
      this.failCurrentLevel();
    }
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
        !this.spotlightEnabled ||
          !this.spotlight ||
          this.spotlight.isIlluminated(node.x, node.y, this.width, this.height),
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

  getHudSnapshot() {
    const level = this.levelManager?.getLevel(this.currentLevelId);
    const relaySnapshot = this.getRelaySnapshot();
    const objectiveSnapshot = this.getTutorialSnapshot();
    const requiredLanes = relaySnapshot.lanes.filter((lane) => lane.required);
    const alignedLanes = requiredLanes.filter((lane) => lane.synchronized);
    const masterSequenceActive = relaySnapshot.masterSequenceActive;
    const masterSequenceTotal = relaySnapshot.masterSequence?.length || 0;
    const masterSequenceProgress = relaySnapshot.masterSequenceProgress.length;
    const objectiveProgress = masterSequenceActive
      ? masterSequenceTotal > 0
        ? masterSequenceProgress / masterSequenceTotal
        : 0
      : relaySnapshot.bridgeActive
        ? 1
        : requiredLanes.length > 0
          ? alignedLanes.length / requiredLanes.length
          : 0;
    const playerBounds = this.level.getBounds(this.width, this.height);
    const fieldWidth = playerBounds.right - playerBounds.left;
    const fieldHeight = playerBounds.bottom - playerBounds.top;
    const playerX = fieldWidth > 0
      ? Math.round((this.player.x - playerBounds.left) / fieldWidth * 100)
      : 0;
    const playerY = fieldHeight > 0
      ? Math.round((this.player.y - playerBounds.top) / fieldHeight * 100)
      : 0;

    return {
      levelNumber: level?.number || 1,
      levelName: level?.name || this.levelName,
      beatPhaseDegrees: relaySnapshot.beatPhaseDegrees,
      beatCount: relaySnapshot.beatCount,
      beatsPerMinute: relaySnapshot.beatsPerMinute,
      timer: this.chronograph.getDisplayTime(),
      mistakeCount: relaySnapshot.mistakeCount,
      mistakeLimit: relaySnapshot.mistakeLimit,
      playerPosition: {
        x: Math.max(0, Math.min(100, playerX)),
        y: Math.max(0, Math.min(100, playerY)),
      },
      relays: relaySnapshot.relays.map((relay) => ({
        id: relay.id,
        name: relay.name,
        phaseOffsetDegrees: relay.phaseOffsetDegrees,
        synchronized: relay.synchronized,
        illuminated: relay.illuminated,
      })),
      alignedRelayCount: alignedLanes.length,
      requiredRelayCount: requiredLanes.length,
      objective: {
        label: masterSequenceActive
          ? "MASTER SEQUENCE"
          : relaySnapshot.bridgeActive
            ? "SUMMIT OBJECTIVE"
            : "RELAY OBJECTIVE",
        title: objectiveSnapshot?.label || level?.name || "Current objective",
        text: objectiveSnapshot?.instruction ||
          (relaySnapshot.bridgeActive
            ? "Cross the activated bridge and reach the summit."
            : "Align every required relay with the master beat."),
        progress: objectiveProgress,
        progressText: masterSequenceActive
          ? `${masterSequenceProgress}/${masterSequenceTotal}`
          : relaySnapshot.bridgeActive
            ? "READY"
            : `${alignedLanes.length}/${requiredLanes.length}`,
      },
      notification: this.getRelayNotification(relaySnapshot.lastResult),
    };
  }

  getRelayNotification(result) {
    if (!result) {
      return null;
    }

    if (result.success) {
      if (result.phase === "relay-activation" && result.masterSequenceActive) {
        return {
          kind: "success",
          title: "RELAYS ACTIVATED",
          message: "All relays are aligned. Master sequence ready.",
        };
      }

      if (result.masterSequenceSatisfied) {
        return {
          kind: "success",
          title: "MASTER SEQUENCE COMPLETE",
          message: "The final bridge is activating.",
        };
      }

      return {
        kind: "success",
        title: "RELAYS SYNCHRONIZED",
        message: "The bridge sequence is ready.",
      };
    }

    if (result.phase === "master-sequence") {
      return {
        kind: "failure",
        title: "MASTER SEQUENCE ERROR",
        message: "Set the next relay to its required master phase.",
      };
    }

    if (!result.sequenceSatisfied) {
      if (result.sequenceViolationLaneId) {
        return {
          kind: "failure",
          title: "SEQUENCE ORDER ERROR",
          message: "A relay was aligned out of order.",
        };
      }

      return {
        kind: "failure",
        title: "SEQUENCE INCOMPLETE",
        message: "Align the next relay in the planned sequence.",
      };
    }

    return {
      kind: "failure",
      title: "ALIGNMENT FAILED",
      message: `${result.synchronizedCount}/${result.laneCount} relays are aligned.`,
    };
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
    if (this.status === "running") {
      this.status = "paused";
    } else if (this.status === "paused") {
      this.status = "running";
    }
  }

  pause() {
    if (this.status === "running") {
      this.status = "paused";
    }
  }

  resume() {
    if (this.status === "paused") {
      this.status = "running";
    }
  }

  restartCurrentLevel() {
    this.start(this.currentLevelId);
  }

  returnToMenu() {
    this.status = "paused";
    this.controls.clearKeys();
    this.closeChronograph();
  }

  closeChronograph() {
    this.relayChronograph.invalidateSynchronization();
  }

  start(levelId = this.currentLevelId) {
    const configuration = this.relayConfigurations.get(levelId);

    if (!configuration) {
      throw new RangeError(`Unknown expedition: ${levelId}`);
    }

    this.levelManager?.selectLevel(levelId);
    this.controls.clearKeys();
    this.relayChronograph.configure(configuration);
    this.level.configure(configuration.map);
    this.spotlightEnabled = configuration.spotlight?.enabled !== false;
    this.exitRequired = configuration.exitRequired;
    this.spotlight?.configure(configuration.spotlight || {});
    this.hazards?.configure(
      configuration.hazards,
      this.level.getHazardZones(this.width, this.height),
    );
    this.spotlight?.setVisibilityMultiplier(this.hazards?.getVisibilityMultiplier() || 1);
    this.chronograph.reset();
    this.currentLevelId = configuration.id;
    this.levelName = configuration.name;
    this.tutorialGuide = configuration.tutorial
      ? new TutorialGuide(configuration.tutorial)
      : null;
    this.completionSnapshot = null;
    this.successfulSynchronizations = 0;
    this.lastMovementSoundTime = this.chronograph.elapsedSeconds;
    this.player.setPosition(this.width * 0.56, this.height * 0.52);
    this.player.target = null;
    this.player.isWalking = false;
    this.collision.constrainCircle(this.player, this.level.getBounds(this.width, this.height));
    this.status = "running";
  }
}
