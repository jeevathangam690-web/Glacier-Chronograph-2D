const DEFAULT_RELAYS = [
  { id: "north", name: "North relay", phaseOffsetDegrees: -60 },
  { id: "east", name: "East relay", phaseOffsetDegrees: 120 },
  { id: "south", name: "South relay", phaseOffsetDegrees: -150 },
];

export class RelayChronograph {
  constructor({
    beatPeriodSeconds = 1,
    toleranceDegrees = 15,
    stepDegrees = 15,
    relays = DEFAULT_RELAYS,
  } = {}) {
    if (!Number.isFinite(beatPeriodSeconds) || beatPeriodSeconds <= 0) {
      throw new RangeError("Beat period must be a positive number of seconds.");
    }

    if (!Number.isFinite(stepDegrees) || stepDegrees <= 0 || stepDegrees > 180) {
      throw new RangeError("Phase step must be greater than 0 and no more than 180 degrees.");
    }

    this.beatPeriodSeconds = beatPeriodSeconds;
    this.stepDegrees = stepDegrees;
    this.toleranceDegrees = 0;
    this.elapsedSeconds = 0;
    this.lastResult = null;
    this.relays = relays.map((relay) => ({
      id: relay.id,
      name: relay.name,
      phaseOffsetDegrees: this.normalizeSignedAngle(relay.phaseOffsetDegrees),
    }));

    this.setTolerance(toleranceDegrees);
  }

  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      throw new RangeError("Chronograph delta time must be a non-negative number.");
    }

    this.elapsedSeconds += deltaTime;
  }

  adjustPhase(relayId, steps) {
    if (!Number.isInteger(steps)) {
      throw new TypeError("Phase adjustment must be a whole number of steps.");
    }

    const relay = this.getRelay(relayId);
    this.setPhaseOffset(relayId, relay.phaseOffsetDegrees + steps * this.stepDegrees);
  }

  setPhaseOffset(relayId, degrees) {
    if (!Number.isFinite(degrees)) {
      throw new TypeError("Relay phase offset must be a finite number.");
    }

    const relay = this.getRelay(relayId);
    relay.phaseOffsetDegrees = this.normalizeSignedAngle(degrees);
    this.lastResult = null;
  }

  setTolerance(degrees) {
    if (!Number.isFinite(degrees) || degrees < 0 || degrees > 180) {
      throw new RangeError("Synchronization tolerance must be between 0 and 180 degrees.");
    }

    this.toleranceDegrees = degrees;
    this.lastResult = null;
  }

  testSynchronization() {
    const relays = this.relays.map((relay) => {
      const errorDegrees = Math.abs(relay.phaseOffsetDegrees);

      return {
        id: relay.id,
        name: relay.name,
        phaseOffsetDegrees: relay.phaseOffsetDegrees,
        errorDegrees,
        synchronized: errorDegrees <= this.toleranceDegrees,
      };
    });
    const synchronizedCount = relays.filter((relay) => relay.synchronized).length;

    this.lastResult = {
      success: synchronizedCount === relays.length,
      synchronizedCount,
      relayCount: relays.length,
      toleranceDegrees: this.toleranceDegrees,
      relays,
    };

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
      relays: this.relays.map((relay) => ({
        ...relay,
        phaseDegrees: this.normalizePositiveAngle(relay.phaseOffsetDegrees),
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

  normalizeSignedAngle(degrees) {
    return ((degrees + 180) % 360 + 360) % 360 - 180;
  }

  normalizePositiveAngle(degrees) {
    return ((degrees % 360) + 360) % 360;
  }
}
