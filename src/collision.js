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

  moveCircle(circle, deltaX, deltaY, bounds, obstacles = [], onBlocked = null) {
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

      const horizontalObstacle = obstacles.find((obstacle) =>
        this.intersectsRectangle(circle, nextX, circle.y, obstacle),
      );

      if (!horizontalObstacle) {
        circle.x = nextX;
      } else {
        onBlocked?.(horizontalObstacle);
      }

      const nextY = this.clamp(
        circle.y + stepY,
        minY,
        maxY,
        bounds.top,
        bounds.bottom,
      );

      const verticalObstacle = obstacles.find((obstacle) =>
        this.intersectsRectangle(circle, circle.x, nextY, obstacle),
      );

      if (!verticalObstacle) {
        circle.y = nextY;
      } else {
        onBlocked?.(verticalObstacle);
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
    return obstacles.some((obstacle) =>
      this.intersectsRectangle(circle, x, y, obstacle),
    );
  }

  intersectsRectangle(circle, x, y, rectangle) {
    const closestX = Math.max(rectangle.x, Math.min(x, rectangle.x + rectangle.width));
    const closestY = Math.max(rectangle.y, Math.min(y, rectangle.y + rectangle.height));
    const offsetX = x - closestX;
    const offsetY = y - closestY;

    return offsetX * offsetX + offsetY * offsetY < circle.radius * circle.radius;
  }
}
