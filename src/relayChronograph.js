import { ChronographLane } from "./relayLane.js";

const DEFAULT_LANES = [
  {
    id: "north",
    name: "North lane",
    phaseOffsetDegrees: -60,
    bridgeId: "western-crossing",
    targets: [{
      id: "north-relay",
      name: "North relay",
      position: { x: 0.34, y: 0.47 },
    }],
  },
  {
    id: "east",
    name: "East lane",
    phaseOffsetDegrees: 120,
    bridgeId: "eastern-crossing",
    targets: [{
      id: "east-relay",
      name: "East relay",
      position: { x: 0.71, y: 0.47 },
    }],
  },
  {
    id: "south",
    name: "South lane",
    phaseOffsetDegrees: -150,
    bridgeId: "upper-crossing",
    targets: [{
      id: "south-relay",
      name: "South relay",
      position: { x: 0.64, y: 0.31 },
    }],
  },
];

const DEFAULT_TARGET_POSITIONS = [
  { x: 0.34, y: 0.47 },
  { x: 0.71, y: 0.47 },
  { x: 0.64, y: 0.31 },
];

export class RelayChronograph {
  constructor(configuration = {}) {
    this.elapsedSeconds = 0;
    this.lastResult = null;
    this.lanes = [];
    this.targetLaneIds = new Map();
    this.requiredLaneIds = [];
    this.selectedLaneId = null;
    this.bridgeActivationRequested = false;
    this.bridgeActivationProgress = 0;
    this.synchronizationWindowSeconds = null;
    this.synchronizationWindowRemainingSeconds = null;
    this.synchronizationWindowExpired = false;
    this.configure(configuration);
  }

  configure({
    beatPeriodSeconds = 1,
    toleranceDegrees = 15,
    toleranceAdjustable = true,
    stepDegrees = 15,
    mistakeLimit = null,
    synchronizationWindowSeconds = null,
    synchronizationSequence = null,
    lanes,
    relays,
    requiredLaneIds,
    requiredRelayIds,
  } = {}) {
    if (!Number.isFinite(beatPeriodSeconds) || beatPeriodSeconds <= 0) {
      throw new RangeError("Beat period must be a positive number of seconds.");
    }

    if (!Number.isFinite(stepDegrees) || stepDegrees <= 0 || stepDegrees > 180) {
      throw new RangeError("Phase step must be greater than 0 and no more than 180 degrees.");
    }

    if (!Number.isFinite(toleranceDegrees) || toleranceDegrees < 0 || toleranceDegrees > 180) {
      throw new RangeError("Synchronization tolerance must be between 0 and 180 degrees.");
    }

    if (typeof toleranceAdjustable !== "boolean") {
      throw new TypeError("Tolerance adjustability must be a boolean.");
    }

    if (mistakeLimit !== null && (!Number.isInteger(mistakeLimit) || mistakeLimit < 1)) {
      throw new RangeError("Mistake limit must be a positive whole number or null.");
    }

    if (
      synchronizationWindowSeconds !== null &&
      (!Number.isFinite(synchronizationWindowSeconds) || synchronizationWindowSeconds <= 0)
    ) {
      throw new RangeError("Synchronization window must be a positive number of seconds or null.");
    }

    if (
      synchronizationSequence !== null &&
      (!Array.isArray(synchronizationSequence) ||
        synchronizationSequence.length === 0 ||
        synchronizationSequence.some((laneId) => typeof laneId !== "string"))
    ) {
      throw new TypeError("Synchronization sequence must be a non-empty array of lane ids or null.");
    }

    const configuredLanes = lanes || this.createLegacyLanes(relays || DEFAULT_LANES);

    if (!Array.isArray(configuredLanes) || configuredLanes.length === 0) {
      throw new TypeError("A chronograph configuration must contain at least one lane.");
    }

    const laneIds = new Set();
    const targetLaneIds = new Map();
    for (const lane of configuredLanes) {
      if (!lane || !lane.id || laneIds.has(lane.id)) {
        throw new RangeError(`Lane ids must be present and unique: ${lane && lane.id}`);
      }

      if (!Array.isArray(lane.targets) || lane.targets.length === 0) {
        throw new RangeError(`Lane ${lane.id} must contain at least one relay target.`);
      }

      laneIds.add(lane.id);
      for (const target of lane.targets) {
        if (!target || !target.id || targetLaneIds.has(target.id)) {
          throw new RangeError(
            `Relay target ids must be present and unique: ${target && target.id}`,
          );
        }

        targetLaneIds.set(target.id, lane.id);
      }
    }

    const legacyRequiredIds = requiredRelayIds?.map((id) =>
      targetLaneIds.get(id) || id);
    const requiredIds = requiredLaneIds
      ? [...requiredLaneIds]
      : legacyRequiredIds || configuredLanes
        .filter((lane) => lane.required !== false)
        .map((lane) => lane.id);

    if (
      requiredIds.length === 0 ||
      requiredIds.some((id) => !laneIds.has(id)) ||
      new Set(requiredIds).size !== requiredIds.length
    ) {
      throw new RangeError("Required lane ids must be unique and present in the configuration.");
    }

    const explicitRequiredIds = requiredLaneIds !== undefined || requiredRelayIds !== undefined;
    const requiredIdSet = new Set(requiredIds);
    const normalizedSequence = synchronizationSequence
      ? [...synchronizationSequence]
      : null;

    if (
      normalizedSequence &&
      (
        normalizedSequence.length !== requiredIds.length ||
        new Set(normalizedSequence).size !== normalizedSequence.length ||
        normalizedSequence.some((laneId) => !requiredIdSet.has(laneId))
      )
    ) {
      throw new RangeError(
        "Synchronization sequence must contain every required lane exactly once.",
      );
    }

    const normalizedLanes = configuredLanes.map((lane, laneIndex) => {
      const laneRequired = explicitRequiredIds
        ? requiredIdSet.has(lane.id)
        : lane.required !== false;
      const targets = lane.targets.map((target, targetIndex) => {
        return {
          ...target,
          position: target.position || DEFAULT_TARGET_POSITIONS[
            (laneIndex + targetIndex) % DEFAULT_TARGET_POSITIONS.length
          ],
        };
      });

      return new ChronographLane({ ...lane, required: laneRequired, targets });
    });

    this.beatPeriodSeconds = beatPeriodSeconds;
    this.stepDegrees = stepDegrees;
    this.toleranceDegrees = toleranceDegrees;
    this.toleranceAdjustable = toleranceAdjustable;
    this.mistakeLimit = mistakeLimit;
    this.synchronizationWindowSeconds = synchronizationWindowSeconds;
    this.synchronizationWindowRemainingSeconds = synchronizationWindowSeconds;
    this.synchronizationWindowExpired = false;
    this.synchronizationSequence = normalizedSequence;
    this.sequenceProgress = [];
    this.sequenceViolationLaneId = null;
    this.mistakeCount = 0;
    this.elapsedSeconds = 0;
    this.lastResult = null;
    this.lanes = normalizedLanes;
    this.targetLaneIds = targetLaneIds;
    this.requiredLaneIds = requiredIds;
    this.selectedLaneId = normalizedLanes[0].id;
    this.bridgeActivationRequested = false;
    this.bridgeActivationProgress = 0;
  }

  createLegacyLanes(relays) {
    if (!Array.isArray(relays) || relays.length === 0) {
      return DEFAULT_LANES;
    }

    if (relays.every((relay) => Array.isArray(relay.targets))) {
      return relays;
    }

    return relays.map((relay) => ({
      id: relay.id,
      name: relay.laneName || relay.name,
      phaseOffsetDegrees: relay.phaseOffsetDegrees,
      required: relay.required,
      bridgeId: relay.bridgeId,
      targets: [{
        id: relay.targetId || relay.id,
        name: relay.name,
        position: relay.position,
      }],
    }));
  }

  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      throw new RangeError("Chronograph delta time must be a non-negative number.");
    }

    this.elapsedSeconds += deltaTime;

    if (
      this.synchronizationWindowRemainingSeconds !== null &&
      !this.synchronizationWindowExpired &&
      !this.bridgeActivationRequested
    ) {
      this.synchronizationWindowRemainingSeconds = Math.max(
        0,
        this.synchronizationWindowRemainingSeconds - deltaTime,
      );
      this.synchronizationWindowExpired =
        this.synchronizationWindowRemainingSeconds === 0;
    }

    if (this.bridgeActivationRequested) {
      this.bridgeActivationProgress = Math.min(1, this.bridgeActivationProgress + deltaTime / 0.8);
    }
  }

  adjustLane(laneId, steps) {
    if (!Number.isInteger(steps)) {
      throw new TypeError("Phase adjustment must be a whole number of steps.");
    }

    const lane = this.getLane(laneId);
    this.setLaneOffset(laneId, lane.phaseOffsetDegrees + steps * this.stepDegrees);
    return lane.phaseOffsetDegrees;
  }

  adjustSelectedLane(steps) {
    return this.adjustLane(this.selectedLaneId, steps);
  }

  selectLane(laneId) {
    this.getLane(laneId);
    this.selectedLaneId = laneId;

    return laneId;
  }

  cycleSelectedLane(direction = 1) {
    if (!Number.isInteger(direction) || direction === 0) {
      throw new TypeError("Lane cycle direction must be a non-zero whole number.");
    }

    const currentIndex = this.lanes.findIndex((lane) => lane.id === this.selectedLaneId);
    const nextIndex = (currentIndex + direction % this.lanes.length + this.lanes.length)
      % this.lanes.length;
    this.selectedLaneId = this.lanes[nextIndex].id;

    return this.selectedLaneId;
  }

  setLaneOffset(laneId, degrees) {
    if (!Number.isFinite(degrees)) {
      throw new TypeError("Lane phase offset must be a finite number.");
    }

    const lane = this.getLane(laneId);
    const wasSynchronized = lane.getSnapshot(this.toleranceDegrees).synchronized;
    lane.phaseOffsetDegrees = this.normalizeSignedAngle(degrees);
    this.invalidateSynchronization();
    const isSynchronized = lane.getSnapshot(this.toleranceDegrees).synchronized;
    this.updateSequenceProgress(laneId, wasSynchronized, isSynchronized);
  }

  setTolerance(degrees) {
    if (!this.toleranceAdjustable) {
      throw new RangeError("Synchronization tolerance is fixed for this expedition.");
    }

    if (!Number.isFinite(degrees) || degrees < 0 || degrees > 180) {
      throw new RangeError("Synchronization tolerance must be between 0 and 180 degrees.");
    }

    this.toleranceDegrees = degrees;
    this.invalidateSynchronization();
  }

  selectTarget(targetId) {
    const laneId = this.targetLaneIds.get(targetId);

    if (!laneId) {
      throw new RangeError(`Unknown relay target: ${targetId}`);
    }

    return this.selectLane(laneId);
  }

  testSynchronization() {
    const lanes = this.lanes.map((lane) => lane.getSnapshot(this.toleranceDegrees));
    const requiredLanes = lanes.filter((lane) => this.requiredLaneIds.includes(lane.id));
    const synchronizedCount = requiredLanes.filter((lane) => lane.synchronized).length;
    const requiredTargetCount = requiredLanes.reduce(
      (count, lane) => count + lane.targets.filter((target) => target.required).length,
      0,
    );
    const sequenceSatisfied = this.isSequenceSatisfied();

    this.lastResult = {
      success: synchronizedCount === requiredLanes.length && sequenceSatisfied,
      synchronizedCount,
      laneCount: requiredLanes.length,
      relayCount: requiredTargetCount,
      toleranceDegrees: this.toleranceDegrees,
      mistakeCount: this.mistakeCount + Number(synchronizedCount !== requiredLanes.length),
      mistakeLimit: this.mistakeLimit,
      synchronizationSequence: this.synchronizationSequence
        ? [...this.synchronizationSequence]
        : null,
      sequenceProgress: [...this.sequenceProgress],
      sequenceViolationLaneId: this.sequenceViolationLaneId,
      sequenceSatisfied,
      lanes,
    };

    if (this.lastResult.success) {
      if (!this.bridgeActivationRequested) {
        this.bridgeActivationProgress = 0;
      }

      this.bridgeActivationRequested = true;
    } else {
      this.mistakeCount += 1;
      this.lastResult.mistakeCount = this.mistakeCount;
      this.lastResult.limitReached = this.mistakeLimit !== null &&
        this.mistakeCount >= this.mistakeLimit;
      this.bridgeActivationRequested = false;
      this.bridgeActivationProgress = 0;
    }

    return this.getLastResult();
  }

  getSnapshot() {
    const beatProgress = (this.elapsedSeconds % this.beatPeriodSeconds) / this.beatPeriodSeconds;
    const lanes = this.lanes.map((lane) => lane.getSnapshot(this.toleranceDegrees));
    const relays = lanes.flatMap((lane) => lane.targets.map((target) => ({
      ...target,
      laneName: lane.name,
      laneRequired: lane.required,
      laneSynchronized: lane.synchronized,
    })));
    const selectedLane = lanes.find((lane) => lane.id === this.selectedLaneId);

    return {
      beatProgress,
      beatPhaseDegrees: beatProgress * 360,
      beatCount: Math.floor(this.elapsedSeconds / this.beatPeriodSeconds),
      beatsPerMinute: 60 / this.beatPeriodSeconds,
      stepDegrees: this.stepDegrees,
      toleranceDegrees: this.toleranceDegrees,
      toleranceAdjustable: this.toleranceAdjustable,
      mistakeCount: this.mistakeCount,
      mistakeLimit: this.mistakeLimit,
      selectedLaneId: this.selectedLaneId,
      selectedRelayId: selectedLane?.targets[0]?.id || null,
      bridgeActivationProgress: this.bridgeActivationProgress,
      bridgeActivationRequested: this.bridgeActivationRequested,
      bridgeActive: this.isBridgeActive(),
      synchronizationWindowSeconds: this.synchronizationWindowSeconds,
      synchronizationWindowRemainingSeconds: this.synchronizationWindowRemainingSeconds,
      synchronizationWindowExpired: this.synchronizationWindowExpired,
      synchronizationSequence: this.synchronizationSequence
        ? [...this.synchronizationSequence]
        : null,
      sequenceProgress: [...this.sequenceProgress],
      sequenceViolationLaneId: this.sequenceViolationLaneId,
      sequenceSatisfied: this.isSequenceSatisfied(),
      lanes,
      relays,
      lastResult: this.getLastResult(),
    };
  }

  getLastResult() {
    if (!this.lastResult) {
      return null;
    }

    return {
      ...this.lastResult,
      lanes: this.lastResult.lanes.map((lane) => ({
        ...lane,
        targets: lane.targets.map((target) => ({
          ...target,
          position: { ...target.position },
        })),
      })),
    };
  }

  getLane(laneId) {
    const lane = this.lanes.find((item) => item.id === laneId);

    if (!lane) {
      throw new RangeError(`Unknown lane: ${laneId}`);
    }

    return lane;
  }

  getLaneForTarget(targetId) {
    const laneId = this.targetLaneIds.get(targetId);

    if (!laneId) {
      throw new RangeError(`Unknown relay target: ${targetId}`);
    }

    return this.getLane(laneId);
  }

  isBridgeActive() {
    return this.bridgeActivationRequested && this.bridgeActivationProgress >= 1;
  }

  isSynchronizationWindowExpired() {
    return this.synchronizationWindowExpired;
  }

  isSequenceSatisfied() {
    return this.synchronizationSequence === null ||
      (
        this.sequenceProgress.length === this.synchronizationSequence.length &&
        this.sequenceViolationLaneId === null
      );
  }

  updateSequenceProgress(laneId, wasSynchronized, isSynchronized) {
    if (!this.synchronizationSequence) {
      return;
    }

    if (wasSynchronized && !isSynchronized) {
      const progressIndex = this.sequenceProgress.indexOf(laneId);

      if (progressIndex >= 0) {
        this.sequenceProgress.splice(progressIndex);
      }

      if (this.sequenceViolationLaneId === laneId) {
        this.sequenceViolationLaneId = null;
      }

      return;
    }

    if (
      wasSynchronized ||
      !isSynchronized ||
      this.sequenceProgress.includes(laneId) ||
      this.sequenceViolationLaneId !== null
    ) {
      return;
    }

    const expectedLaneId = this.synchronizationSequence[this.sequenceProgress.length];

    if (laneId === expectedLaneId) {
      this.sequenceProgress.push(laneId);
    } else {
      this.sequenceViolationLaneId = laneId;
    }
  }

  invalidateSynchronization() {
    this.lastResult = null;
    this.bridgeActivationRequested = false;
    this.bridgeActivationProgress = 0;
  }

  normalizeSignedAngle(degrees) {
    return ((degrees + 180) % 360 + 360) % 360 - 180;
  }
}
