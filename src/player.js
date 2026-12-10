export class Player {
  constructor({ x = 0, y = 0, radius = 12, speed = 205 } = {}) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.speed = speed;
    this.facing = { x: 0, y: -1 };
    this.isWalking = false;
    this.walkTime = 0;
    this.idleTime = 0;
    this.target = null;
    this.initialized = false;
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
    this.initialized = true;
  }

  update(deltaTime, controls, collision, bounds, obstacles, onCollision = null) {
    const keyboardDirection = controls.getDirection();
    let direction = keyboardDirection;
    const hasKeyboardInput = Math.hypot(direction.x, direction.y) > 0;

    if (hasKeyboardInput) {
      controls.clearPointerTarget();
      this.target = null;
    } else {
      this.target = controls.getPointerTarget();

      if (this.target) {
        const targetX = this.target.x - this.x;
        const targetY = this.target.y - this.y;
        const distance = Math.hypot(targetX, targetY);

        if (distance <= 2) {
          controls.clearPointerTarget();
          this.target = null;
          direction = { x: 0, y: 0 };
        } else {
          direction = { x: targetX / distance, y: targetY / distance };
        }
      }
    }

    const previousX = this.x;
    const previousY = this.y;

    if (direction.x !== 0 || direction.y !== 0) {
      this.facing = { x: direction.x, y: direction.y };
      collision.moveCircle(
        this,
        direction.x * this.speed * deltaTime,
        direction.y * this.speed * deltaTime,
        bounds,
        obstacles,
        onCollision,
      );
    }

    const distanceMoved = Math.hypot(this.x - previousX, this.y - previousY);
    this.isWalking = distanceMoved > 0.01;

    if (this.isWalking) {
      this.walkTime = (this.walkTime + deltaTime) % (Math.PI * 2);
    } else if (this.target && !hasKeyboardInput && distanceMoved === 0) {
      controls.clearPointerTarget();
      this.target = null;
    }

    this.idleTime = (this.idleTime + deltaTime) % (Math.PI * 2);
  }

  drawTarget(context) {
    if (!this.target) {
      return;
    }

    const pulse = 1 + Math.sin(this.idleTime * 2) * 0.12;
    context.save();
    context.strokeStyle = "rgba(201, 246, 245, 0.76)";
    context.lineWidth = 1.4;
    context.setLineDash([3, 4]);
    context.beginPath();
    context.arc(this.target.x, this.target.y, 9 * pulse, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = "rgba(217, 251, 247, 0.8)";
    context.beginPath();
    context.arc(this.target.x, this.target.y, 1.8, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  draw(context) {
    const step = this.isWalking ? Math.sin(this.walkTime * 13) : 0;
    const bob = this.isWalking
      ? Math.abs(Math.sin(this.walkTime * 13)) * 1.15
      : Math.sin(this.idleTime * 2.2) * 0.45;
    const angle = Math.atan2(this.facing.y, this.facing.x) + Math.PI / 2;

    context.save();
    context.translate(this.x, this.y);
    context.fillStyle = "rgba(5, 23, 35, 0.34)";
    context.beginPath();
    context.ellipse(0, 9, 10, 4.5, 0, 0, Math.PI * 2);
    context.fill();
    context.translate(0, -bob);
    context.rotate(angle);

    context.lineCap = "round";
    context.lineJoin = "round";

    const legSwing = step * 2.2;
    context.strokeStyle = "#173b4c";
    context.lineWidth = 3.6;
    context.beginPath();
    context.moveTo(-3.3, 7);
    context.lineTo(-3.3 + legSwing, 11);
    context.moveTo(3.3, 7);
    context.lineTo(3.3 - legSwing, 11);
    context.stroke();

    context.strokeStyle = "#bedbda";
    context.lineWidth = 2.2;
    context.beginPath();
    context.moveTo(-3.3 + legSwing, 11);
    context.lineTo(-4 + legSwing, 12);
    context.moveTo(3.3 - legSwing, 11);
    context.lineTo(2.6 - legSwing, 12);
    context.stroke();

    context.fillStyle = "#173f51";
    context.beginPath();
    context.ellipse(-6, 2, 2.5, 5.2, -0.22, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#327c91";
    context.strokeStyle = "#a9d8da";
    context.lineWidth = 1.15;
    context.beginPath();
    context.ellipse(0, 2, 7.5, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.fillStyle = "#76bfca";
    context.beginPath();
    context.ellipse(0, 5.1, 5.2, 4.3, 0, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "#d4eeea";
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(-6, 0);
    context.lineTo(-7.3 - step * 0.65, 4);
    context.moveTo(6, 0);
    context.lineTo(7.3 + step * 0.65, 4);
    context.stroke();

    context.fillStyle = "#d9ece7";
    context.strokeStyle = "#f4ffff";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(0, -5, 7.1, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.fillStyle = "#173f52";
    context.beginPath();
    context.ellipse(0, -6.1, 4.2, 4.4, 0, Math.PI, Math.PI * 2);
    context.lineTo(3.8, -4.4);
    context.quadraticCurveTo(0, -1.5, -3.8, -4.4);
    context.closePath();
    context.fill();

    context.fillStyle = "rgba(209, 250, 245, 0.85)";
    context.beginPath();
    context.arc(0, -9.3, 1.1, 0, Math.PI * 2);
    context.fill();

    context.restore();
  }
}
