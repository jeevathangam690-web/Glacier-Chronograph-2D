export class Collision {
  constrainCircle(circle, bounds) {
    const minX = bounds.left + circle.radius;
    const maxX = bounds.right - circle.radius;
    const minY = bounds.top + circle.radius;
    const maxY = bounds.bottom - circle.radius;

    circle.x = maxX < minX
      ? (bounds.left + bounds.right) / 2
      : Math.min(Math.max(circle.x, minX), maxX);
    circle.y = maxY < minY
      ? (bounds.top + bounds.bottom) / 2
      : Math.min(Math.max(circle.y, minY), maxY);
  }

  moveCircle(circle, deltaX, deltaY, bounds, obstacles = []) {
    const maxStep = Math.max(1, circle.radius * 0.5);
    const steps = Math.max(1, Math.ceil(
      Math.max(Math.abs(deltaX), Math.abs(deltaY)) / maxStep,
    ));
    const stepX = deltaX / steps;
    const stepY = deltaY / steps;
    const minX = bounds.left + circle.radius;
    const maxX = bounds.right - circle.radius;
    const minY = bounds.top + circle.radius;
    const maxY = bounds.bottom - circle.radius;

    for (let index = 0; index < steps; index += 1) {
      const nextX = this.clamp(
        circle.x + stepX,
        minX,
        maxX,
        bounds.left,
        bounds.right,
      );

      if (!this.intersectsObstacle(circle, nextX, circle.y, obstacles)) {
        circle.x = nextX;
      }

      const nextY = this.clamp(
        circle.y + stepY,
        minY,
        maxY,
        bounds.top,
        bounds.bottom,
      );

      if (!this.intersectsObstacle(circle, circle.x, nextY, obstacles)) {
        circle.y = nextY;
      }
    }
  }

  clamp(value, minimum, maximum, lowerBound, upperBound) {
    if (maximum < minimum) {
      return (lowerBound + upperBound) / 2;
    }

    return Math.min(Math.max(value, minimum), maximum);
  }

  intersectsObstacle(circle, x, y, obstacles) {
    return obstacles.some((obstacle) => {
      const closestX = Math.max(obstacle.x, Math.min(x, obstacle.x + obstacle.width));
      const closestY = Math.max(obstacle.y, Math.min(y, obstacle.y + obstacle.height));
      const offsetX = x - closestX;
      const offsetY = y - closestY;

      return offsetX * offsetX + offsetY * offsetY < circle.radius * circle.radius;
    });
  }
}
