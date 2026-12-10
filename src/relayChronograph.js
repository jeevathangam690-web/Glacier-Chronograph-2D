const DEFAULT_RELAYS = [
  { id: "north", name: "North relay", phaseOffsetDegrees: -60 },
  { id: "east", name: "East relay", phaseOffsetDegrees: 120 },
  { id: "south", name: "South relay", phaseOffsetDegrees: -150 },
];

export class RelayChronograph {
  constructor(configuration = {}) {
    this.elapsedSeconds = 0;
    this.lastResult = null;
    this.relays = [];
    this.requiredRelayIds = [];
    this.selectedRelayId = null;
    this.bridgeActivationRequested = false;
    this.bridgeActivationProgress = 0;
    this.configure(configuration);
  }

  configure({
    beatPeriodSeconds = 1,
    toleranceDegrees = 15,
    stepDegrees = 15,
    relays = DEFAULT_RELAYS,
    requiredRelayIds,
  } = {}) {
    if (!Number.isFinite(beatPeriodSeconds) || beatPeriodSeconds <= 0) {
      throw new RangeError("Beat period must be a positive number of seconds.");
    }

    if (!Number.isFinite(stepDegrees) || stepDegrees <= 0 || stepDegrees > 180) {
      throw new RangeError("Phase step must be greater than 0 and no more than 180 degrees.");
    }

    if (!Array.isArray(relays) || relays.length === 0) {
      throw new TypeError("A relay configuration must contain at least one relay.");
    }

    const relayIds = new Set();
    const defaultPositions = [
      { x: 0.34, y: 0.47 },
      { x: 0.71, y: 0.47 },
      { x: 0.64, y: 0.31 },
    ];
    const configuredRelays = relays.map((relay, index) => {
      if (!relay.id || !relay.name || !Number.isFinite(relay.phaseOffsetDegrees)) {
        throw new TypeError("Each relay needs an id, name, and finite phase offset.");
      }

      if (relayIds.has(relay.id)) {
        throw new RangeError(`Relay ids must be unique: ${relay.id}`);
      }

      const position = relay.position || defaultPositions[index % defaultPositions.length];

      if (
        !position ||
        !Number.isFinite(position.x) ||
        !Number.isFinite(position.y) ||
        position.x < 0 ||
        position.x > 1 ||
        position.y < 0 ||
        position.y > 1
      ) {
        throw new RangeError(`Relay ${relay.id} must have a normalized map position.`);
      }

      relayIds.add(relay.id);

      return {
        id: relay.id,
        name: relay.name,
        phaseOffsetDegrees: this.normalizeSignedAngle(relay.phaseOffsetDegrees),
        position: { x: position.x, y: position.y },
      };
    });
    const requiredIds = requiredRelayIds ? [...requiredRelayIds] : [...relayIds];

    if (
      requiredIds.length === 0 ||
      requiredIds.some((id) => !relayIds.has(id)) ||
      new Set(requiredIds).size !== requiredIds.length
    ) {
      throw new RangeError("Required relay ids must be unique and present in the configuration.");
    }

    if (!Number.isFinite(toleranceDegrees) || toleranceDegrees < 0 || toleranceDegrees > 180) {
      throw new RangeError("Synchronization tolerance must be between 0 and 180 degrees.");
    }

    this.beatPeriodSeconds = beatPeriodSeconds;
    this.stepDegrees = stepDegrees;
    this.toleranceDegrees = toleranceDegrees;
    this.elapsedSeconds = 0;
    this.lastResult = null;
    this.relays = configuredRelays;
    this.requiredRelayIds = requiredIds;
    this.selectedRelayId = configuredRelays[0].id;
    this.bridgeActivationRequested = false;
    this.bridgeActivationProgress = 0;
  }

  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      throw new RangeError("Chronograph delta time must be a non-negative number.");
    }

    this.elapsedSeconds += deltaTime;

    if (this.bridgeActivationRequested) {
      this.bridgeActivationProgress = Math.min(1, this.bridgeActivationProgress + deltaTime / 0.8);
    }
  }

  adjustPhase(relayId, steps) {
    if (!Number.isInteger(steps)) {
      throw new TypeError("Phase adjustment must be a whole number of steps.");
    }

    const relay = this.getRelay(relayId);
    this.setPhaseOffset(relayId, relay.phaseOffsetDegrees + steps * this.stepDegrees);
    return relay.phaseOffsetDegrees;
  }

  adjustSelectedPhase(steps) {
    return this.adjustPhase(this.selectedRelayId, steps);
  }

  selectRelay(relayId) {
    this.getRelay(relayId);
    this.selectedRelayId = relayId;

    return relayId;
  }

  cycleSelectedRelay(direction = 1) {
    if (!Number.isInteger(direction) || direction === 0) {
      throw new TypeError("Relay cycle direction must be a non-zero whole number.");
    }

    const currentIndex = this.relays.findIndex((relay) => relay.id === this.selectedRelayId);
    const nextIndex = (currentIndex + direction % this.relays.length + this.relays.length)
      % this.relays.length;
    this.selectedRelayId = this.relays[nextIndex].id;

    return this.selectedRelayId;
  }

  setPhaseOffset(relayId, degrees) {
    if (!Number.isFinite(degrees)) {
      throw new TypeError("Relay phase offset must be a finite number.");
    }

    const relay = this.getRelay(relayId);
    relay.phaseOffsetDegrees = this.normalizeSignedAngle(degrees);
    this.invalidateSynchronization();
  }

  setTolerance(degrees) {
    if (!Number.isFinite(degrees) || degrees < 0 || degrees > 180) {
      throw new RangeError("Synchronization tolerance must be between 0 and 180 degrees.");
    }

    this.toleranceDegrees = degrees;
    this.invalidateSynchronization();
  }

  testSynchronization() {
    const relays = this.relays.map((relay) => {
      const errorDegrees = Math.abs(relay.phaseOffsetDegrees);

      return {
        id: relay.id,
        name: relay.name,
        phaseOffsetDegrees: relay.phaseOffsetDegrees,
        errorDegrees,
        required: this.requiredRelayIds.includes(relay.id),
        synchronized: errorDegrees <= this.toleranceDegrees,
      };
    });
    const requiredRelays = relays.filter((relay) => relay.required);
    const synchronizedCount = requiredRelays.filter((relay) => relay.synchronized).length;

    this.lastResult = {
      success: synchronizedCount === requiredRelays.length,
      synchronizedCount,
      relayCount: requiredRelays.length,
      toleranceDegrees: this.toleranceDegrees,
      relays,
    };

    if (this.lastResult.success) {
      if (!this.bridgeActivationRequested) {
        this.bridgeActivationProgress = 0;
      }

      this.bridgeActivationRequested = true;
    } else {
      this.bridgeActivationRequested = false;
      this.bridgeActivationProgress = 0;
    }

    return this.getLastResult();
  }

  getSnapshot() {
    const beatProgress = (this.elapsedSeconds % this.beatPeriodSeconds) / this.beatPeriodSeconds;

    return {
      beatProgress,
      beatPhaseDegrees: beatProgress * 360,
      beatCount: Math.floor(this.elapsedSeconds / this.beatPeriodSeconds),
      beatsPerMinute: 60 / this.beatPeriodSeconds,
      toleranceDegrees: this.toleranceDegrees,
      selectedRelayId: this.selectedRelayId,
      bridgeActivationProgress: this.bridgeActivationProgress,
      bridgeActive: this.isBridgeActive(),
      relays: this.relays.map((relay) => ({
        ...relay,
        phaseDegrees: this.normalizePositiveAngle(relay.phaseOffsetDegrees),
        required: this.requiredRelayIds.includes(relay.id),
        synchronized: Math.abs(relay.phaseOffsetDegrees) <= this.toleranceDegrees,
      })),
      lastResult: this.getLastResult(),
    };
  }

  getLastResult() {
    if (!this.lastResult) {
      return null;
    }

    return {
      ...this.lastResult,
      relays: this.lastResult.relays.map((relay) => ({ ...relay })),
    };
  }

  getRelay(relayId) {
    const relay = this.relays.find((item) => item.id === relayId);

    if (!relay) {
      throw new RangeError(`Unknown relay: ${relayId}`);
    }

    return relay;
  }

  isBridgeActive() {
    return this.bridgeActivationRequested && this.bridgeActivationProgress >= 1;
  }

  invalidateSynchronization() {
    this.lastResult = null;
    this.bridgeActivationRequested = false;
    this.bridgeActivationProgress = 0;
  }

  normalizeSignedAngle(degrees) {
    return ((degrees + 180) % 360 + 360) % 360 - 180;
  }

  normalizePositiveAngle(degrees) {
    return ((degrees % 360) + 360) % 360;
  }
}
