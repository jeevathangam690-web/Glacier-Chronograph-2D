export class Collision {
  constrainCircle(circle, bounds) {
    circle.x = Math.min(
      Math.max(circle.x, bounds.left + circle.radius),
      bounds.right - circle.radius,
    );
    circle.y = Math.min(
      Math.max(circle.y, bounds.top + circle.radius),
      bounds.bottom - circle.radius,
    );
  }
}
