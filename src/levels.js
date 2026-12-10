export class GlacierLevel {
  constructor() {
    this.obstacleLayout = null;
  }

  getBounds(width, height) {
    return {
      left: 18,
      top: 18,
      right: Math.max(18, width - 18),
      bottom: Math.max(18, height - 18),
    };
  }

  getObstacles(width, height) {
    if (this.obstacleLayout?.width === width && this.obstacleLayout?.height === height) {
      return this.obstacleLayout.obstacles;
    }

    const scale = Math.min(width, height);

    const obstacles = [
      {
        x: width * 0.33,
        y: height * 0.57,
        width: scale * 0.13,
        height: scale * 0.075,
      },
      {
        x: width * 0.75,
        y: height * 0.39,
        width: scale * 0.12,
        height: scale * 0.095,
      },
    ];

    this.obstacleLayout = { width, height, obstacles };

    return obstacles;
  }

  draw(context, width, height) {
    const background = context.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, "#173d50");
    background.addColorStop(0.52, "#276078");
    background.addColorStop(1, "#173748");
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    context.save();
    context.globalAlpha = 0.16;
    context.fillStyle = "#a9dce1";
    this.drawRidge(context, width * 0.68, height * 0.24, width * 0.4, height * 0.2);
    this.drawRidge(context, width * 0.84, height * 0.29, width * 0.36, height * 0.15);
    context.restore();

    this.drawIceLines(context, width, height);
    this.drawIceObstacles(context, width, height);
    this.drawSnow(context, width, height);
  }

  drawIceObstacles(context, width, height) {
    for (const obstacle of this.getObstacles(width, height)) {
      const { x, y, width: obstacleWidth, height: obstacleHeight } = obstacle;
      const ice = context.createLinearGradient(x, y, x + obstacleWidth, y + obstacleHeight);
      ice.addColorStop(0, "#c8eef0");
      ice.addColorStop(0.42, "#75b5c3");
      ice.addColorStop(1, "#39758a");

      context.save();
      context.shadowColor = "rgba(142, 221, 231, 0.18)";
      context.shadowBlur = 18;
      context.fillStyle = ice;
      context.strokeStyle = "rgba(217, 250, 250, 0.58)";
      context.lineWidth = 1.2;
      context.beginPath();
      context.moveTo(x + obstacleWidth * 0.12, y + obstacleHeight * 0.24);
      context.lineTo(x + obstacleWidth * 0.34, y + obstacleHeight * 0.04);
      context.lineTo(x + obstacleWidth * 0.76, y + obstacleHeight * 0.1);
      context.lineTo(x + obstacleWidth * 0.98, y + obstacleHeight * 0.35);
      context.lineTo(x + obstacleWidth * 0.88, y + obstacleHeight * 0.82);
      context.lineTo(x + obstacleWidth * 0.57, y + obstacleHeight * 0.98);
      context.lineTo(x + obstacleWidth * 0.12, y + obstacleHeight * 0.85);
      context.lineTo(x + obstacleWidth * 0.02, y + obstacleHeight * 0.42);
      context.closePath();
      context.fill();
      context.stroke();
      context.shadowBlur = 0;

      context.fillStyle = "rgba(225, 251, 250, 0.4)";
      context.beginPath();
      context.moveTo(x + obstacleWidth * 0.34, y + obstacleHeight * 0.04);
      context.lineTo(x + obstacleWidth * 0.56, y + obstacleHeight * 0.43);
      context.lineTo(x + obstacleWidth * 0.12, y + obstacleHeight * 0.24);
      context.closePath();
      context.fill();

      context.fillStyle = "rgba(32, 92, 113, 0.3)";
      context.beginPath();
      context.moveTo(x + obstacleWidth * 0.56, y + obstacleHeight * 0.43);
      context.lineTo(x + obstacleWidth * 0.98, y + obstacleHeight * 0.35);
      context.lineTo(x + obstacleWidth * 0.88, y + obstacleHeight * 0.82);
      context.closePath();
      context.fill();
      context.restore();
    }
  }

  drawRidge(context, x, y, width, height) {
    context.beginPath();
    context.moveTo(x - width / 2, y + height);
    context.lineTo(x - width * 0.1, y - height * 0.45);
    context.lineTo(x + width * 0.05, y - height * 0.05);
    context.lineTo(x + width * 0.22, y - height * 0.58);
    context.lineTo(x + width / 2, y + height);
    context.closePath();
    context.fill();
  }

  drawIceLines(context, width, height) {
    context.save();
    context.strokeStyle = "rgba(190, 235, 239, 0.12)";
    context.lineWidth = 1;

    for (let index = 0; index < 8; index += 1) {
      const startX = width * (0.32 + index * 0.095);
      const startY = height * (0.58 + (index % 3) * 0.065);
      context.beginPath();
      context.moveTo(startX, startY);
      context.lineTo(startX - width * 0.12, startY + height * 0.23);
      context.lineTo(startX - width * 0.18, startY + height * 0.3);
      context.stroke();
    }

    context.restore();
  }

  drawSnow(context, width, height) {
    const flakes = [
      [0.24, 0.31, 1.4], [0.38, 0.2, 1], [0.51, 0.38, 1.6],
      [0.62, 0.19, 1], [0.76, 0.44, 1.2], [0.88, 0.35, 1.5],
      [0.32, 0.67, 1], [0.71, 0.72, 1.4], [0.91, 0.61, 1],
    ];

    context.save();
    context.fillStyle = "rgba(224, 248, 249, 0.63)";

    for (const [x, y, radius] of flakes) {
      context.beginPath();
      context.arc(width * x, height * y, radius, 0, Math.PI * 2);
      context.fill();
    }

    context.restore();
  }
}
