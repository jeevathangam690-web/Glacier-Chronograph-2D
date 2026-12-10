export class GlacierLevel {
  getBounds(width, height) {
    return {
      left: 18,
      top: 18,
      right: Math.max(18, width - 18),
      bottom: Math.max(18, height - 18),
    };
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
    this.drawSnow(context, width, height);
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
