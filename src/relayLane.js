function normalizeSignedAngle(degrees) {
  return ((degrees + 180) % 360 + 360) % 360 - 180;
}

function normalizePositiveAngle(degrees) {
  return ((degrees % 360) + 360) % 360;
}

export class RelayTarget {
  constructor({
    id,
    name,
    position,
    phaseOffsetDegrees = 0,
    required = true,
    laneId,
  }) {
    if (!id || !name || !laneId) {
      throw new TypeError("Each relay target needs an id, name, and lane id.");
    }

    if (
      !position ||
      !Number.isFinite(position.x) ||
      !Number.isFinite(position.y) ||
      position.x < 0 ||
      position.x > 1 ||
      position.y < 0 ||
      position.y > 1
    ) {
      throw new RangeError(`Relay target ${id} must have a normalized map position.`);
    }

    if (!Number.isFinite(phaseOffsetDegrees)) {
      throw new TypeError(`Relay target ${id} needs a finite calibration offset.`);
    }

    this.id = id;
    this.name = name;
    this.laneId = laneId;
    this.position = { x: position.x, y: position.y };
    this.phaseOffsetDegrees = normalizeSignedAngle(phaseOffsetDegrees);
    this.required = required !== false;
  }

  getSnapshot(laneOffsetDegrees, toleranceDegrees) {
    const phaseOffsetDegrees = normalizeSignedAngle(
      laneOffsetDegrees + this.phaseOffsetDegrees,
    );
    const errorDegrees = Math.abs(phaseOffsetDegrees);

    return {
      id: this.id,
      name: this.name,
      laneId: this.laneId,
      position: { ...this.position },
      phaseOffsetDegrees,
      phaseDegrees: normalizePositiveAngle(phaseOffsetDegrees),
      errorDegrees,
      required: this.required,
      synchronized: errorDegrees <= toleranceDegrees,
    };
  }
}

export class ChronographLane {
  constructor({ id, name, phaseOffsetDegrees = 0, required = true, bridgeId, targets }) {
    if (!id || !name) {
      throw new TypeError("Each chronograph lane needs an id and name.");
    }

    if (!Number.isFinite(phaseOffsetDegrees)) {
      throw new TypeError(`Lane ${id} needs a finite phase offset.`);
    }

    if (!Array.isArray(targets) || targets.length === 0) {
      throw new RangeError(`Lane ${id} must contain at least one relay target.`);
    }

    this.id = id;
    this.name = name;
    this.phaseOffsetDegrees = normalizeSignedAngle(phaseOffsetDegrees);
    this.required = required !== false;
    this.bridgeId = bridgeId || null;
    this.targets = targets.map((target) => new RelayTarget({
      ...target,
      required: target.required === undefined ? this.required : target.required,
      laneId: id,
    }));

    if (this.required && !this.targets.some((target) => target.required)) {
      throw new RangeError(`Required lane ${id} must contain a required relay target.`);
    }
  }

  getSnapshot(toleranceDegrees) {
    const targets = this.targets.map((target) =>
      target.getSnapshot(this.phaseOffsetDegrees, toleranceDegrees));
    const requiredTargets = targets.filter((target) => target.required);

    return {
      id: this.id,
      name: this.name,
      phaseOffsetDegrees: this.phaseOffsetDegrees,
      phaseDegrees: normalizePositiveAngle(this.phaseOffsetDegrees),
      required: this.required,
      bridgeId: this.bridgeId,
      synchronized: requiredTargets.length > 0 &&
        requiredTargets.every((target) => target.synchronized),
      targets,
    };
  }
}
