const TAU = Math.PI * 2;

export class SnowCornice {
  constructor({
    id,
    bridgeId,
    bounds,
    safeDurationSeconds,
    warningDurationSeconds,
    dangerousDurationSeconds,
    phaseOffsetSeconds = 0,
    onStateChange = () => {},
  }) {
    if (!id || !bridgeId) {
      throw new TypeError("A snow cornice requires an id and bridge id.");
    }

    if (typeof onStateChange !== "function") {
      throw new TypeError("Cornice state-change hook must be a function.");
    }

    for (const [name, value] of Object.entries({
      safeDurationSeconds,
      warningDurationSeconds,
      dangerousDurationSeconds,
      phaseOffsetSeconds,
    })) {
      if (!Number.isFinite(value) || value < 0 || (name !== "phaseOffsetSeconds" && value === 0)) {
        throw new RangeError(`${name} must be a positive finite duration.`);
      }
    }

    this.id = id;
    this.bridgeId = bridgeId;
    this.setBounds(bounds);
    this.safeDurationSeconds = safeDurationSeconds;
    this.warningDurationSeconds = warningDurationSeconds;
    this.dangerousDurationSeconds = dangerousDurationSeconds;
    this.cycleDurationSeconds =
      safeDurationSeconds + warningDurationSeconds + dangerousDurationSeconds;
    this.elapsedInCycle = phaseOffsetSeconds % this.cycleDurationSeconds;
    this.state = this.getStateAt(this.elapsedInCycle);
    this.onStateChange = onStateChange;
  }

  setBounds(bounds) {
    if (
      !bounds ||
      !Number.isFinite(bounds.x) ||
      !Number.isFinite(bounds.y) ||
      !Number.isFinite(bounds.width) ||
      !Number.isFinite(bounds.height) ||
      bounds.width <= 0 ||
      bounds.height <= 0
    ) {
      throw new RangeError("Cornice bounds must have finite coordinates and positive dimensions.");
    }

    this.bounds = { ...bounds };
  }

  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      throw new RangeError("Cornice delta time must be a non-negative number.");
    }

    let remaining = deltaTime;
    const transitions = [];

    while (remaining > 0) {
      const currentBoundary = this.getNextBoundary();
      const untilBoundary = currentBoundary - this.elapsedInCycle;
      const step = Math.min(remaining, untilBoundary);
      this.elapsedInCycle += step;
      remaining -= step;

      if (step < untilBoundary) {
        break;
      }

      if (this.elapsedInCycle >= this.cycleDurationSeconds) {
        this.elapsedInCycle = 0;
      }

      const nextState = this.getStateAt(this.elapsedInCycle);

      if (nextState !== this.state) {
        const previousState = this.state;
        this.state = nextState;
        transitions.push({ previousState, state: nextState });
        this.onStateChange(this, nextState, previousState);
      }
    }

    return transitions;
  }

  getNextBoundary() {
    if (this.elapsedInCycle < this.safeDurationSeconds) {
      return this.safeDurationSeconds;
    }

    if (this.elapsedInCycle <
      this.safeDurationSeconds + this.warningDurationSeconds) {
      return this.safeDurationSeconds + this.warningDurationSeconds;
    }

    return this.cycleDurationSeconds;
  }

  getStateAt(elapsed) {
    if (elapsed < this.safeDurationSeconds) {
      return "safe";
    }

    if (elapsed < this.safeDurationSeconds + this.warningDurationSeconds) {
      return "warning";
    }

    return "dangerous";
  }

  getSecondsUntilDanger() {
    if (this.state === "safe") {
      return this.safeDurationSeconds - this.elapsedInCycle;
    }

    if (this.state === "warning") {
      return this.safeDurationSeconds + this.warningDurationSeconds - this.elapsedInCycle;
    }

    const dangerousElapsed = this.elapsedInCycle -
      this.safeDurationSeconds - this.warningDurationSeconds;
    return this.dangerousDurationSeconds - dangerousElapsed +
      this.safeDurationSeconds + this.warningDurationSeconds;
  }

  getSecondsUntilSafe() {
    if (this.state !== "dangerous") {
      return 0;
    }

    return this.cycleDurationSeconds - this.elapsedInCycle;
  }

  getCollisionObstacle() {
    if (this.state !== "dangerous") {
      return null;
    }

    return {
      ...this.bounds,
      id: this.id,
      kind: "snow-cornice",
    };
  }

  intersectsCircle(circle) {
    const closestX = Math.max(
      this.bounds.x,
      Math.min(circle.x, this.bounds.x + this.bounds.width),
    );
    const closestY = Math.max(
      this.bounds.y,
      Math.min(circle.y, this.bounds.y + this.bounds.height),
    );
    const offsetX = circle.x - closestX;
    const offsetY = circle.y - closestY;

    return offsetX * offsetX + offsetY * offsetY < circle.radius * circle.radius;
  }

  moveCircleOut(circle) {
    if (!this.intersectsCircle(circle)) {
      return false;
    }

    const edges = [
      { distance: circle.x - (this.bounds.x - circle.radius), axis: "x", value: this.bounds.x - circle.radius - 1 },
      { distance: this.bounds.x + this.bounds.width + circle.radius - circle.x, axis: "x", value: this.bounds.x + this.bounds.width + circle.radius + 1 },
      { distance: circle.y - (this.bounds.y - circle.radius), axis: "y", value: this.bounds.y - circle.radius - 1 },
      { distance: this.bounds.y + this.bounds.height + circle.radius - circle.y, axis: "y", value: this.bounds.y + this.bounds.height + circle.radius + 1 },
    ];
    const nearestEdge = edges.reduce((nearest, edge) =>
      edge.distance < nearest.distance ? edge : nearest,
    );

    circle[nearestEdge.axis] = nearestEdge.value;
    return true;
  }

  draw(context, time, visibleState = this.state) {
    const { x, y, width, height } = this.bounds;
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    const pulse = 0.5 + Math.sin(time * 5 + this.elapsedInCycle) * 0.5;
    const isWarning = visibleState === "warning";
    const isDangerous = visibleState === "dangerous";
    const color = isDangerous ? "#ff786e" : isWarning ? "#ffd078" : "#c8f2f1";
    const alpha = visibleState === "safe" ? 0.34 : 0.45 + pulse * 0.3;

    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = isDangerous
      ? "rgba(201, 75, 79, 0.62)"
      : isWarning
        ? "rgba(242, 174, 85, 0.56)"
        : "rgba(222, 251, 247, 0.62)";
    context.strokeStyle = color;
    context.lineWidth = Math.max(1.2, Math.min(width, height) * 0.045);
    context.fillRect(x, y, width, height);
    context.strokeRect(x, y, width, height);

    if (isDangerous) {
      context.strokeStyle = "rgba(57, 25, 37, 0.85)";
      context.lineWidth = Math.max(1, Math.min(width, height) * 0.035);
      context.beginPath();
      context.moveTo(centerX - width * 0.34, centerY - height * 0.25);
      context.lineTo(centerX - width * 0.08, centerY + height * 0.04);
      context.lineTo(centerX - width * 0.2, centerY + height * 0.32);
      context.moveTo(centerX + width * 0.24, centerY - height * 0.38);
      context.lineTo(centerX + width * 0.06, centerY - height * 0.02);
      context.lineTo(centerX + width * 0.32, centerY + height * 0.25);
      context.stroke();
    }

    if (isWarning || isDangerous) {
      const indicatorY = y - Math.max(7, height * 0.45);
      const indicatorRadius = Math.max(5, Math.min(width, height) * 0.15);
      context.globalAlpha = 0.82 + pulse * 0.18;
      context.fillStyle = isDangerous ? "#ff7167" : "#ffd078";
      context.beginPath();
      context.arc(centerX, indicatorY, indicatorRadius, 0, TAU);
      context.fill();
      context.fillStyle = "#18303b";
      context.font = `700 ${Math.max(8, indicatorRadius * 1.35)}px sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(isDangerous ? "×" : "!", centerX, indicatorY + 0.5);
    }

    context.restore();
  }
}

class FallingParticles {
  constructor() {
    this.particles = [];
    this.width = 0;
    this.height = 0;
    this.spawnElapsed = 0;
    this.elapsed = 0;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.particles = this.particles.filter((particle) =>
      particle.x <= width && particle.y <= height,
    );
  }

  update(deltaTime) {
    this.elapsed += deltaTime;
    this.spawnElapsed += deltaTime;

    while (this.spawnElapsed >= 0.16 && this.particles.length < 72) {
      this.spawnElapsed -= 0.16;
      this.particles.push({
        x: Math.random() * this.width,
        y: -3,
        velocityX: (Math.random() - 0.5) * 16,
        velocityY: 18 + Math.random() * 32,
        size: 0.8 + Math.random() * 1.5,
        life: 3 + Math.random() * 4,
        age: 0,
        kind: "snow",
      });
    }

    for (const particle of this.particles) {
      particle.age += deltaTime;
      particle.x += (particle.velocityX + Math.sin(this.elapsed + particle.age) * 4) * deltaTime;
      particle.y += particle.velocityY * deltaTime;
      particle.velocityY += particle.kind === "ice" ? 110 * deltaTime : 0;
    }

    this.particles = this.particles.filter((particle) =>
      particle.age < particle.life &&
      particle.x > -12 &&
      particle.x < this.width + 12 &&
      particle.y < this.height + 16,
    );
  }

  burst(bounds, kind = "ice", count = 20) {
    const centerX = bounds.x + bounds.width / 2;
    const centerY = bounds.y + bounds.height / 2;

    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * TAU;
      const speed = 25 + Math.random() * (kind === "ice" ? 115 : 45);
      this.particles.push({
        x: centerX + (Math.random() - 0.5) * bounds.width,
        y: centerY + (Math.random() - 0.5) * bounds.height,
        velocityX: Math.cos(angle) * speed,
        velocityY: Math.sin(angle) * speed - (kind === "snow" ? 18 : 0),
        size: kind === "ice" ? 1.5 + Math.random() * 3 : 1 + Math.random() * 2,
        life: kind === "ice" ? 0.6 + Math.random() * 0.7 : 0.45 + Math.random() * 0.5,
        age: 0,
        kind,
      });
    }
  }

  draw(context) {
    context.save();

    for (const particle of this.particles) {
      const lifeRatio = Math.max(0, 1 - particle.age / particle.life);
      context.globalAlpha = lifeRatio * (particle.kind === "snow" ? 0.72 : 0.9);
      context.fillStyle = particle.kind === "snow" ? "#e4f7f7" : "#b9f4f2";

      if (particle.kind === "snow") {
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, TAU);
        context.fill();
      } else {
        context.save();
        context.translate(particle.x, particle.y);
        context.rotate(particle.age * 8);
        context.fillRect(-particle.size / 2, -particle.size, particle.size, particle.size * 2);
        context.restore();
      }
    }

    context.restore();
  }
}

export class HazardSystem {
  constructor({ onSound = () => {} } = {}) {
    if (typeof onSound !== "function") {
      throw new TypeError("Hazard sound hook must be a function.");
    }

    this.onSound = onSound;
    this.hazards = [];
    this.particles = new FallingParticles();
    this.enabled = false;
    this.elapsed = 0;
    this.collisionTimes = new Map();
  }

  configure(configuration, zones) {
    const {
      safeDurationSeconds,
      warningDurationSeconds,
      dangerousDurationSeconds,
      phaseOffsetsSeconds = {},
    } = configuration || {};

    for (const [name, value] of Object.entries({
      safeDurationSeconds,
      warningDurationSeconds,
      dangerousDurationSeconds,
    })) {
      if (!Number.isFinite(value) || value <= 0) {
        throw new RangeError(`${name} must be a positive finite duration.`);
      }
    }

    if (!Array.isArray(zones) || zones.length === 0) {
      throw new TypeError("Hazard configuration requires bridge zones.");
    }

    if (!phaseOffsetsSeconds || typeof phaseOffsetsSeconds !== "object" || Array.isArray(phaseOffsetsSeconds)) {
      throw new TypeError("Cornice phase offsets must be configured by bridge id.");
    }

    const zoneIds = zones.map((zone) => zone.id);

    if (zoneIds.some((id) => !id) || new Set(zoneIds).size !== zoneIds.length) {
      throw new RangeError("Cornice bridge zone ids must be present and unique.");
    }

    this.elapsed = 0;
    this.collisionTimes.clear();
    this.particles.particles = [];
    this.hazards = zones.map((zone) => new SnowCornice({
      id: `cornice-${zone.id}`,
      bridgeId: zone.id,
      bounds: zone,
      safeDurationSeconds,
      warningDurationSeconds,
      dangerousDurationSeconds,
      phaseOffsetSeconds: phaseOffsetsSeconds[zone.id] ?? 0,
      onStateChange: (hazard, state, previousState) =>
        this.handleStateChange(hazard, state, previousState),
    }));
  }

  setZones(zones) {
    const zonesById = new Map(zones.map((zone) => [zone.id, zone]));

    for (const hazard of this.hazards) {
      const zone = zonesById.get(hazard.bridgeId);

      if (zone) {
        hazard.setBounds(zone);
      }
    }
  }

  resize(width, height) {
    this.particles.resize(width, height);
  }

  update(deltaTime, bridgeActive, player) {
    this.elapsed += deltaTime;
    this.particles.update(deltaTime);
    this.enabled = bridgeActive;

    if (!bridgeActive) {
      return;
    }

    for (const hazard of this.hazards) {
      const transitions = hazard.update(deltaTime);

      if (
        hazard.state === "dangerous" &&
        transitions.some((transition) => transition.state === "dangerous") &&
        hazard.moveCircleOut(player)
      ) {
        this.handleCollision(hazard.id);
      }
    }
  }

  getObstacles(bridgeActive) {
    if (!bridgeActive) {
      return [];
    }

    return this.hazards
      .map((hazard) => hazard.getCollisionObstacle())
      .filter(Boolean);
  }

  handleStateChange(hazard, state) {
    if (state === "warning") {
      this.onSound("cornice-warning", { bridgeId: hazard.bridgeId });
      this.particles.burst(hazard.bounds, "snow", 9);
    } else if (state === "dangerous") {
      this.onSound("ice-collapse", { bridgeId: hazard.bridgeId });
      this.particles.burst(hazard.bounds, "ice", 28);
    }
  }

  handleCollision(hazardId) {
    const hazard = this.hazards.find((item) => item.id === hazardId);
    const lastCollisionTime = this.collisionTimes.has(hazardId)
      ? this.collisionTimes.get(hazardId)
      : -Infinity;

    if (!hazard || this.elapsed - lastCollisionTime < 0.45) {
      return;
    }

    this.collisionTimes.set(hazardId, this.elapsed);
    this.particles.burst(hazard.bounds, "ice", 12);
  }

  getSnapshot(bridgeActive = this.enabled) {
    return {
      enabled: bridgeActive,
      hazards: this.hazards.map((hazard) => ({
        id: hazard.id,
        bridgeId: hazard.bridgeId,
        state: bridgeActive ? hazard.state : "safe",
        secondsUntilDanger: hazard.getSecondsUntilDanger(),
        secondsUntilSafe: hazard.getSecondsUntilSafe(),
        bounds: { ...hazard.bounds },
      })),
    };
  }

  draw(context, bridgeActive = this.enabled) {
    for (const hazard of this.hazards) {
      const state = bridgeActive ? hazard.state : "safe";
      hazard.draw(context, this.elapsed, state);
    }

    this.particles.draw(context);
  }
}
