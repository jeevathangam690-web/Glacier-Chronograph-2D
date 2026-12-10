const TAU = Math.PI * 2;
const CONE_SOFT_EDGE_LAYERS = 16;
const CONE_EDGE_SEGMENTS = 24;

export class Spotlight {
  constructor(configuration = {}) {
    this.maskCanvas = document.createElement("canvas");
    this.maskContext = this.maskCanvas.getContext("2d");
    this.coneCanvas = document.createElement("canvas");
    this.coneContext = this.coneCanvas.getContext("2d");
    this.maskWidth = 0;
    this.maskHeight = 0;
    this.coneSize = 0;
    this.angleRadians = 0;
    this.configure(configuration);

    if (!this.maskContext || !this.coneContext) {
      throw new Error("Spotlight canvases could not create 2D contexts.");
    }
  }

  configure({
    rotationSpeedDegreesPerSecond = 20,
    initialAngleDegrees = -90,
    coneAngleDegrees = 72,
    softEdgeDegrees = 9,
    rangeFraction = 0.9,
    darkness = 0.84,
    tintStrength = 0.12,
    origin = { x: 0.5, y: 0.52 },
  } = {}) {
    if (
      !Number.isFinite(rotationSpeedDegreesPerSecond) ||
      rotationSpeedDegreesPerSecond <= 0 ||
      rotationSpeedDegreesPerSecond > 360
    ) {
      throw new RangeError("Spotlight rotation speed must be greater than 0 and no more than 360 degrees per second.");
    }

    if (!Number.isFinite(initialAngleDegrees)) {
      throw new TypeError("Spotlight initial angle must be a finite number.");
    }

    if (
      !Number.isFinite(coneAngleDegrees) ||
      coneAngleDegrees <= 0 ||
      coneAngleDegrees >= 180
    ) {
      throw new RangeError("Spotlight cone angle must be greater than 0 and less than 180 degrees.");
    }

    if (
      !Number.isFinite(softEdgeDegrees) ||
      softEdgeDegrees < 0 ||
      softEdgeDegrees >= coneAngleDegrees / 2
    ) {
      throw new RangeError("Spotlight soft edge must be non-negative and narrower than half the cone angle.");
    }

    if (!Number.isFinite(rangeFraction) || rangeFraction <= 0 || rangeFraction > 1.5) {
      throw new RangeError("Spotlight range must be a positive fraction no greater than 1.5.");
    }

    if (!Number.isFinite(darkness) || darkness < 0 || darkness > 1) {
      throw new RangeError("Spotlight darkness must be between 0 and 1.");
    }

    if (!Number.isFinite(tintStrength) || tintStrength < 0 || tintStrength > 1) {
      throw new RangeError("Spotlight tint strength must be between 0 and 1.");
    }

    if (
      !origin ||
      !Number.isFinite(origin.x) ||
      !Number.isFinite(origin.y) ||
      origin.x < 0 ||
      origin.x > 1 ||
      origin.y < 0 ||
      origin.y > 1
    ) {
      throw new RangeError("Spotlight origin must use normalized map coordinates.");
    }

    this.rotationSpeedRadiansPerSecond = rotationSpeedDegreesPerSecond * Math.PI / 180;
    this.initialAngleDegrees = initialAngleDegrees;
    this.angleRadians = initialAngleDegrees * Math.PI / 180;
    this.coneAngleDegrees = coneAngleDegrees;
    this.softEdgeDegrees = softEdgeDegrees;
    this.rangeFraction = rangeFraction;
    this.darkness = darkness;
    this.tintStrength = tintStrength;
    this.origin = { x: origin.x, y: origin.y };
    this.visibilityMultiplier = 1;
    this.maskWidth = 0;
    this.maskHeight = 0;
    this.coneSize = 0;
  }

  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      throw new RangeError("Spotlight delta time must be a non-negative number.");
    }

    this.angleRadians = (
      this.angleRadians + this.rotationSpeedRadiansPerSecond * deltaTime
    ) % TAU;

    if (this.angleRadians < 0) {
      this.angleRadians += TAU;
    }
  }

  setVisibilityMultiplier(multiplier) {
    if (!Number.isFinite(multiplier) || multiplier <= 0 || multiplier > 1) {
      throw new RangeError("Spotlight visibility multiplier must be greater than 0 and no greater than 1.");
    }

    this.visibilityMultiplier = multiplier;
  }

  isIlluminated(x, y, width, height) {
    const originX = width * this.origin.x;
    const originY = height * this.origin.y;
    const deltaX = x - originX;
    const deltaY = y - originY;
    const distance = Math.hypot(deltaX, deltaY);
    const range = Math.min(width, height) * this.rangeFraction * this.visibilityMultiplier;
    const targetAngle = Math.atan2(deltaY, deltaX);
    const angleDifference = Math.atan2(
      Math.sin(targetAngle - this.angleRadians),
      Math.cos(targetAngle - this.angleRadians),
    );
    const fullConeHalfAngle = (this.coneAngleDegrees / 2) * Math.PI / 180;

    return distance <= range * 0.82 && Math.abs(angleDifference) <= fullConeHalfAngle;
  }

  draw(context, width, height) {
    if (width <= 0 || height <= 0) {
      return;
    }

    const range = Math.min(width, height) * this.rangeFraction * this.visibilityMultiplier;
    this.ensureCanvases(width, height, range);

    const originX = width * this.origin.x;
    const originY = height * this.origin.y;
    const mask = this.maskContext;
    mask.clearRect(0, 0, width, height);
    mask.globalCompositeOperation = "source-over";
    mask.globalAlpha = 1;
    mask.fillStyle = `rgba(2, 8, 16, ${this.darkness})`;
    mask.fillRect(0, 0, width, height);
    mask.globalCompositeOperation = "destination-out";
    mask.save();
    mask.translate(originX, originY);
    mask.rotate(this.angleRadians);
    mask.drawImage(this.coneCanvas, -range, -range, range * 2, range * 2);
    mask.restore();

    context.drawImage(this.maskCanvas, 0, 0, width, height);

    if (this.tintStrength > 0) {
      context.save();
      context.globalCompositeOperation = "lighter";
      context.globalAlpha = this.tintStrength;
      context.translate(originX, originY);
      context.rotate(this.angleRadians);
      context.drawImage(this.coneCanvas, -range, -range, range * 2, range * 2);
      context.restore();
    }
  }

  ensureCanvases(width, height, range) {
    const maskWidth = Math.ceil(width);
    const maskHeight = Math.ceil(height);
    const coneSize = Math.ceil(range * 2);

    if (this.maskWidth !== maskWidth || this.maskHeight !== maskHeight) {
      this.maskCanvas.width = maskWidth;
      this.maskCanvas.height = maskHeight;
      this.maskWidth = maskWidth;
      this.maskHeight = maskHeight;
    }

    if (this.coneSize !== coneSize) {
      this.coneCanvas.width = coneSize;
      this.coneCanvas.height = coneSize;
      this.coneSize = coneSize;
      this.renderCone(range);
    }
  }

  renderCone(range) {
    const cone = this.coneContext;
    const center = this.coneSize / 2;
    cone.clearRect(0, 0, this.coneSize, this.coneSize);

    const radialLight = cone.createRadialGradient(center, center, 0, center, center, range);
    radialLight.addColorStop(0, "rgba(141, 226, 238, 1)");
    radialLight.addColorStop(0.82, "rgba(141, 226, 238, 0.94)");
    radialLight.addColorStop(1, "rgba(141, 226, 238, 0)");

    const nominalHalfAngle = (this.coneAngleDegrees / 2) * Math.PI / 180;
    const feather = this.softEdgeDegrees * Math.PI / 180;
    const outerHalfAngle = nominalHalfAngle + feather;
    const innerHalfAngle = nominalHalfAngle - feather;

    cone.fillStyle = radialLight;
    for (let layer = 0; layer < CONE_SOFT_EDGE_LAYERS; layer += 1) {
      const progress = layer / (CONE_SOFT_EDGE_LAYERS - 1);
      const halfAngle = outerHalfAngle - (outerHalfAngle - innerHalfAngle) * progress;
      cone.globalAlpha = 0.08 + progress * 0.92;
      cone.beginPath();
      cone.moveTo(center, center);

      for (let segment = 0; segment <= CONE_EDGE_SEGMENTS; segment += 1) {
        const angle = -halfAngle + (halfAngle * 2 * segment) / CONE_EDGE_SEGMENTS;
        cone.lineTo(
          center + Math.cos(angle) * range,
          center + Math.sin(angle) * range,
        );
      }

      cone.closePath();
      cone.fill();
    }

    cone.globalAlpha = 1;
  }
}
