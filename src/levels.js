const DEFAULT_MAP_CONFIGURATION = {
  variant: "default",
  bridgeCount: 3,
  crossingY: 0.64,
  westernBridgeX: 0.34,
  easternBridgeX: 0.71,
  upperBridgeX: 0.77,
  upperBridgeY: 0.31,
  fissureWidthFraction: 0.038,
  bridgeWidthFraction: 0.095,
  exit: null,
};

export class GlacierLevel {
  constructor() {
    this.mapLayout = null;
    this.mapConfiguration = { ...DEFAULT_MAP_CONFIGURATION };
    this.staticCanvas = typeof document === "undefined"
      ? null
      : document.createElement("canvas");
    this.staticContext = this.staticCanvas?.getContext("2d") || null;
    this.staticSignature = "";
  }

  configure(configuration = {}) {
    const nextConfiguration = { ...DEFAULT_MAP_CONFIGURATION, ...configuration };

    if (!Number.isInteger(nextConfiguration.bridgeCount) ||
      nextConfiguration.bridgeCount < 1 ||
      nextConfiguration.bridgeCount > 3) {
      throw new RangeError("A glacier map must contain one to three bridge crossings.");
    }

    for (const key of [
      "crossingY",
      "westernBridgeX",
      "easternBridgeX",
      "upperBridgeX",
      "upperBridgeY",
      "fissureWidthFraction",
      "bridgeWidthFraction",
    ]) {
      if (!Number.isFinite(nextConfiguration[key]) || nextConfiguration[key] <= 0 ||
        nextConfiguration[key] >= 1) {
        throw new RangeError(`Map setting ${key} must be a positive normalized value below 1.`);
      }
    }

    if (nextConfiguration.exit !== null && (
      !nextConfiguration.exit ||
      !Number.isFinite(nextConfiguration.exit.x) ||
      !Number.isFinite(nextConfiguration.exit.y) ||
      nextConfiguration.exit.x < 0 ||
      nextConfiguration.exit.x > 1 ||
      nextConfiguration.exit.y < 0 ||
      nextConfiguration.exit.y > 1
    )) {
      throw new RangeError("An exit must use normalized map coordinates between 0 and 1.");
    }

    this.mapConfiguration = nextConfiguration;
    this.mapLayout = null;
    this.staticSignature = "";
  }

  getBounds(width, height) {
    const horizontalInset = Math.min(42, Math.max(26, width * 0.035));
    const verticalInset = Math.min(42, Math.max(26, height * 0.05));

    return {
      left: horizontalInset,
      top: verticalInset,
      right: Math.max(horizontalInset, width - horizontalInset),
      bottom: Math.max(verticalInset, height - verticalInset),
    };
  }

  getMapLayout(width, height) {
    if (this.mapLayout?.width === width && this.mapLayout?.height === height) {
      return this.mapLayout;
    }

    const bounds = this.getBounds(width, height);
    const scale = Math.min(width, height);
    const mapConfiguration = this.mapConfiguration;
    const fieldWidth = bounds.right - bounds.left;
    const fieldHeight = bounds.bottom - bounds.top;
    const fissureWidth = Math.max(16, scale * mapConfiguration.fissureWidthFraction);
    const crossFissureY = bounds.top +
      (bounds.bottom - bounds.top) * mapConfiguration.crossingY;
    const bridgeOne = {
      id: "western-crossing",
      x: width * mapConfiguration.westernBridgeX,
      y: crossFissureY,
      width: scale * mapConfiguration.bridgeWidthFraction,
      height: scale * 0.12,
      orientation: "vertical",
    };
    const bridgeTwo = {
      id: "eastern-crossing",
      x: width * mapConfiguration.easternBridgeX,
      y: crossFissureY,
      width: scale * mapConfiguration.bridgeWidthFraction,
      height: scale * 0.12,
      orientation: "vertical",
    };
    const upperFissureX = width * mapConfiguration.upperBridgeX;
    const upperFissureTop = bounds.top + scale * 0.08;
    const upperFissureBottom = crossFissureY - fissureWidth * 0.8;
    const upperBridge = {
      id: "upper-crossing",
      x: upperFissureX,
      y: height * mapConfiguration.upperBridgeY,
      width: scale * 0.14,
      height: scale * 0.085,
      orientation: "horizontal",
    };
    const bridgeGap = upperBridge.height;
    const fissures = [];
    const bridges = [bridgeOne, bridgeTwo, upperBridge]
      .slice(0, mapConfiguration.bridgeCount);

    const horizontalStart = bounds.left + scale * 0.02;
    const horizontalEnd = bounds.right - scale * 0.02;
    const horizontalGaps = bridges
      .filter((bridge) => bridge.orientation === "vertical")
      .map((bridge) => ({
        start: bridge.x - bridge.width / 2,
        end: bridge.x + bridge.width / 2,
      }))
      .sort((first, second) => first.start - second.start);
    let segmentStart = horizontalStart;

    for (const gap of horizontalGaps) {
      fissures.push({
        x: segmentStart,
        y: crossFissureY - fissureWidth / 2,
        width: Math.max(0, gap.start - segmentStart),
        height: fissureWidth,
        kind: "crevasse",
        orientation: "horizontal",
      });
      segmentStart = gap.end;
    }

    fissures.push({
      x: segmentStart,
      y: crossFissureY - fissureWidth / 2,
      width: Math.max(0, horizontalEnd - segmentStart),
      height: fissureWidth,
      kind: "crevasse",
      orientation: "horizontal",
    });

    const verticalGaps = bridges
      .filter((bridge) => bridge.orientation === "horizontal")
      .map((bridge) => ({
        start: bridge.y - bridgeGap / 2,
        end: bridge.y + bridgeGap / 2,
      }));
    segmentStart = upperFissureTop;

    for (const gap of verticalGaps) {
      fissures.push({
        x: upperFissureX - fissureWidth / 2,
        y: segmentStart,
        width: fissureWidth,
        height: Math.max(0, gap.start - segmentStart),
        kind: "crevasse",
        orientation: "vertical",
      });
      segmentStart = gap.end;
    }

    fissures.push({
      x: upperFissureX - fissureWidth / 2,
      y: segmentStart,
      width: fissureWidth,
      height: Math.max(0, upperFissureBottom - segmentStart),
      kind: "crevasse",
      orientation: "vertical",
    });

    const rocks = this.getRockFormations(width, height, scale, mapConfiguration.variant);
    const obstacles = [...fissures, ...rocks];
    const hazardZones = bridges.map((bridge) => bridge.orientation === "vertical"
      ? {
        id: bridge.id,
        x: bridge.x - bridge.width * 0.34,
        y: bridge.y - fissureWidth * 0.7,
        width: bridge.width * 0.68,
        height: fissureWidth * 1.4,
      }
      : {
        id: bridge.id,
        x: bridge.x - fissureWidth * 0.7,
        y: bridge.y - bridge.height * 0.34,
        width: fissureWidth * 1.4,
        height: bridge.height * 0.68,
      });
    const bridgeBlockers = bridges.map((bridge) => bridge.orientation === "vertical"
      ? {
        x: bridge.x - bridge.width / 2,
        y: crossFissureY - fissureWidth / 2,
        width: bridge.width,
        height: fissureWidth,
        kind: "inactive-bridge",
      }
      : {
        x: upperFissureX - fissureWidth / 2,
        y: bridge.y - bridge.height / 2,
        width: fissureWidth,
        height: bridge.height,
        kind: "inactive-bridge",
      });

    this.mapLayout = {
      width,
      height,
      scale,
      variant: mapConfiguration.variant,
      bounds,
      exit: mapConfiguration.exit
        ? {
          x: bounds.left + fieldWidth * mapConfiguration.exit.x,
          y: bounds.top + fieldHeight * mapConfiguration.exit.y,
        }
        : null,
      fissures,
      rocks,
      bridges,
      hazardZones,
      crystals: this.getCrystalFormations(
        width,
        height,
        scale,
        mapConfiguration.variant,
      ),
      obstacles,
      closedBridgeObstacles: [...obstacles, ...bridgeBlockers],
    };

    return this.mapLayout;
  }

  getObstacles(width, height, bridgeActive = false) {
    const layout = this.getMapLayout(width, height);

    return bridgeActive ? layout.obstacles : layout.closedBridgeObstacles;
  }

  getHazardZones(width, height) {
    return this.getMapLayout(width, height).hazardZones;
  }

  getExitPosition(width, height) {
    return this.getMapLayout(width, height).exit;
  }

  getRelayNodes(width, height, relays) {
    const { bounds } = this.getMapLayout(width, height);
    const fieldWidth = bounds.right - bounds.left;
    const fieldHeight = bounds.bottom - bounds.top;

    return relays.map((relay) => ({
      ...relay,
      x: bounds.left + fieldWidth * relay.position.x,
      y: bounds.top + fieldHeight * relay.position.y,
    }));
  }

  draw(context, width, height, relayState = null, dpr = 1) {
    const layout = this.getMapLayout(width, height);

    this.ensureStaticScene(width, height, layout, dpr);

    if (this.staticContext) {
      context.drawImage(this.staticCanvas, 0, 0, width, height);
    } else {
      this.drawStaticScene(context, width, height, layout);
    }

    this.drawBridges(context, layout, relayState?.bridgeActivationProgress || 0);
    if (relayState) {
      this.drawRelayConnections(context, layout, relayState);
    }
    this.drawExit(context, layout, relayState?.bridgeActive || false);
    if (relayState) {
      this.drawRelayNodes(context, layout, relayState);
    }
  }

  ensureStaticScene(width, height, layout, dpr) {
    if (!this.staticContext) {
      return;
    }

    const signature = [
      width,
      height,
      dpr,
      JSON.stringify(this.mapConfiguration),
    ].join(":");

    if (signature === this.staticSignature) {
      return;
    }

    const pixelWidth = Math.ceil(width * dpr);
    const pixelHeight = Math.ceil(height * dpr);
    this.staticCanvas.width = pixelWidth;
    this.staticCanvas.height = pixelHeight;
    this.staticContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.staticContext.clearRect(0, 0, width, height);
    this.drawStaticScene(this.staticContext, width, height, layout);
    this.staticSignature = signature;
  }

  drawStaticScene(context, width, height, layout) {
    this.drawGlacialVoid(context, width, height, layout);
    this.drawIcefield(context, layout);
    this.drawSnowDrifts(context, layout);
    this.drawContours(context, layout);
    this.drawCrevasses(context, layout);
    this.drawRockFormations(context, layout);
    this.drawCrystals(context, layout);
    this.drawMapBoundary(context, layout);
  }

  drawExit(context, layout, bridgeActive) {
    if (!layout.exit) {
      return;
    }

    const { x, y } = layout.exit;
    const radius = Math.max(13, layout.scale * 0.022);
    const color = bridgeActive ? "#a5f2d4" : "#c2dfe0";
    const exitLabel = layout.variant === "master-icefall" ? "SUMMIT" : "EXIT";

    context.save();
    context.globalAlpha = bridgeActive ? 1 : 0.5;
    context.strokeStyle = color;
    context.fillStyle = "rgba(8, 35, 48, 0.76)";
    context.lineWidth = Math.max(1.5, layout.scale * 0.0025);
    context.shadowColor = bridgeActive ? "rgba(113, 245, 212, 0.8)" : "transparent";
    context.shadowBlur = bridgeActive ? radius * 1.1 : 0;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;
    context.beginPath();
    context.moveTo(x, y + radius * 0.58);
    context.lineTo(x, y - radius * 0.5);
    context.stroke();
    context.beginPath();
    context.moveTo(x, y - radius * 0.48);
    context.lineTo(x + radius * 0.55, y - radius * 0.2);
    context.lineTo(x, y + radius * 0.02);
    context.closePath();
    context.fillStyle = color;
    context.fill();
    context.font = `700 ${Math.max(8, layout.scale * 0.011)}px Segoe UI, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "top";
    context.fillText(exitLabel, x, y + radius + 4);
    context.restore();
  }

  drawRelayNodes(context, layout, relayState) {
    const nodes = this.getRelayNodes(layout.width, layout.height, relayState.relays);

    for (const relay of nodes) {
      const radius = Math.max(10, layout.scale * 0.019);
      const pulse = 0.96 + Math.sin(relayState.beatPhaseDegrees * Math.PI / 180) * 0.055;
      const aligned = relay.laneSynchronized;
      const illuminated = relay.illuminated;
      const color = aligned ? "#9de8d0" : "#f0b879";
      const glow = aligned ? "rgba(102, 237, 199, 0.5)" : "rgba(239, 169, 104, 0.42)";
      const selected = relay.laneId === relayState.selectedLaneId;

      context.save();
      context.shadowColor = glow;
      context.shadowBlur = illuminated ? selected ? radius * 1.4 : radius * 0.75 : 0;
      context.fillStyle = "rgba(6, 28, 43, 0.86)";
      context.beginPath();
      context.arc(relay.x, relay.y, radius * 1.25, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
      context.strokeStyle = illuminated && selected ? "#e4fff5" : color;
      context.lineWidth = selected ? 2 : 1.3;
      context.beginPath();
      context.arc(relay.x, relay.y, radius * pulse, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = illuminated ? aligned ? 0.9 : 0.82 : 0.35;
      context.fillStyle = color;
      context.beginPath();
      context.arc(relay.x, relay.y, radius * 0.42 * pulse, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;

      if (selected) {
        context.setLineDash([2.5, 3.5]);
        context.strokeStyle = "rgba(223, 255, 246, 0.78)";
        context.lineWidth = 1;
        context.beginPath();
        context.arc(relay.x, relay.y, radius * 1.6, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);
      }

      context.fillStyle = illuminated
        ? selected ? "#e4f8f2" : "rgba(205, 232, 232, 0.88)"
        : "rgba(156, 185, 190, 0.42)";
      context.font = `600 ${Math.max(7, layout.scale * 0.009)}px Segoe UI, sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "top";
      context.fillText(
        relay.name.replace(/\s+relay\b/i, "").toUpperCase(),
        relay.x,
        relay.y + radius * 1.8,
      );
      context.restore();
    }
  }

  drawRelayConnections(context, layout, relayState) {
    const nodes = this.getRelayNodes(layout.width, layout.height, relayState.relays);

    for (const lane of relayState.lanes) {
      const bridge = layout.bridges.find((component) => component.id === lane.bridgeId);

      if (!bridge) {
        continue;
      }

      const anchor = bridge.orientation === "vertical"
        ? { x: bridge.x, y: bridge.y - bridge.height * 0.42 }
        : { x: bridge.x - bridge.width * 0.42, y: bridge.y };

      context.save();
      context.strokeStyle = lane.synchronized
        ? "rgba(128, 244, 212, 0.74)"
        : "rgba(246, 190, 132, 0.55)";
      context.fillStyle = lane.synchronized ? "#a5f2d4" : "#efc38e";
      context.lineWidth = Math.max(1, layout.scale * 0.002);
      context.setLineDash([layout.scale * 0.008, layout.scale * 0.009]);

      for (const target of lane.targets) {
        const node = nodes.find((relay) => relay.id === target.id);

        if (!node) {
          continue;
        }

        context.beginPath();
        context.moveTo(node.x, node.y);
        context.quadraticCurveTo(
          (node.x + anchor.x) / 2,
          (node.y + anchor.y) / 2 - layout.scale * 0.018,
          anchor.x,
          anchor.y,
        );
        context.stroke();
      }

      context.setLineDash([]);
      context.shadowColor = context.fillStyle;
      context.shadowBlur = layout.scale * 0.012;
      context.beginPath();
      context.arc(anchor.x, anchor.y, Math.max(3, layout.scale * 0.006), 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  drawGlacialVoid(context, width, height, layout) {
    const background = context.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, "#071522");
    background.addColorStop(0.52, "#102d3d");
    background.addColorStop(1, "#071a29");
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    const light = context.createRadialGradient(
      width * 0.5,
      height * 0.45,
      0,
      width * 0.5,
      height * 0.45,
      layout.scale * 0.85,
    );
    light.addColorStop(0, "rgba(91, 177, 194, 0.2)");
    light.addColorStop(1, "rgba(35, 90, 112, 0)");
    context.fillStyle = light;
    context.fillRect(0, 0, width, height);

    context.save();
    context.fillStyle = "rgba(207, 240, 242, 0.35)";

    for (let index = 0; index < 38; index += 1) {
      const x = ((index * 127 + 41) % 997) / 997 * width;
      const y = ((index * 193 + 17) % 991) / 991 * height;
      const radius = index % 5 === 0 ? 1.2 : 0.65;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }

    context.restore();
  }

  drawIcefield(context, layout) {
    const { bounds, scale } = layout;
    const fieldWidth = bounds.right - bounds.left;
    const fieldHeight = bounds.bottom - bounds.top;

    context.save();
    context.shadowColor = "rgba(2, 13, 23, 0.62)";
    context.shadowBlur = scale * 0.055;
    context.shadowOffsetY = scale * 0.018;
    context.fillStyle = "#183c4d";
    context.fillRect(bounds.left, bounds.top, fieldWidth, fieldHeight);
    context.restore();

    const isMasterIcefall = layout.variant === "master-icefall";
    const ground = context.createLinearGradient(
      bounds.left,
      bounds.top,
      bounds.right,
      bounds.bottom,
    );
    ground.addColorStop(0, isMasterIcefall ? "#9bd2d5" : "#85bac4");
    ground.addColorStop(0.42, isMasterIcefall ? "#558ca2" : "#6599a8");
    ground.addColorStop(1, isMasterIcefall ? "#274f70" : "#3e7184");
    context.fillStyle = ground;
    context.fillRect(bounds.left, bounds.top, fieldWidth, fieldHeight);

    const aurora = context.createRadialGradient(
      bounds.left + fieldWidth * 0.4,
      bounds.top + fieldHeight * 0.28,
      scale * 0.04,
      bounds.left + fieldWidth * 0.4,
      bounds.top + fieldHeight * 0.28,
      scale * 0.72,
    );
    aurora.addColorStop(0, isMasterIcefall
      ? "rgba(190, 255, 239, 0.38)"
      : "rgba(216, 248, 243, 0.28)");
    aurora.addColorStop(1, "rgba(164, 222, 227, 0)");
    context.fillStyle = aurora;
    context.fillRect(bounds.left, bounds.top, fieldWidth, fieldHeight);

    context.save();
    context.beginPath();
    context.rect(bounds.left, bounds.top, fieldWidth, fieldHeight);
    context.clip();
    this.drawIceVeins(context, layout);
    context.restore();
  }

  drawIceVeins(context, layout) {
    const { bounds, scale } = layout;
    context.save();
    context.lineWidth = Math.max(0.7, scale * 0.0012);
    context.strokeStyle = "rgba(221, 249, 246, 0.1)";

    for (let index = 0; index < 18; index += 1) {
      const startX = bounds.left + ((index * 83 + 31) % 997) / 997 * (bounds.right - bounds.left);
      const startY = bounds.top + ((index * 149 + 61) % 991) / 991 * (bounds.bottom - bounds.top);
      const span = scale * (0.035 + (index % 4) * 0.009);
      context.beginPath();
      context.moveTo(startX, startY);
      context.lineTo(startX + span * 0.35, startY + span * 0.25);
      context.lineTo(startX + span * 0.18, startY + span * 0.58);
      context.lineTo(startX + span * 0.62, startY + span * 0.94);
      context.stroke();
    }

    context.restore();
  }

  drawSnowDrifts(context, layout) {
    const { bounds, scale } = layout;
    const drifts = layout.variant === "master-icefall"
      ? [
        [0.14, 0.17, 0.12, 0.065],
        [0.47, 0.14, 0.22, 0.06],
        [0.86, 0.19, 0.1, 0.072],
        [0.18, 0.44, 0.14, 0.06],
        [0.54, 0.42, 0.16, 0.06],
        [0.88, 0.47, 0.1, 0.07],
        [0.13, 0.81, 0.13, 0.07],
        [0.42, 0.86, 0.15, 0.06],
        [0.72, 0.83, 0.18, 0.065],
        [0.86, 0.78, 0.11, 0.07],
      ]
      : [
        [0.18, 0.19, 0.14, 0.07],
        [0.47, 0.16, 0.2, 0.055],
        [0.84, 0.21, 0.11, 0.08],
        [0.22, 0.45, 0.16, 0.065],
        [0.58, 0.46, 0.13, 0.055],
        [0.87, 0.48, 0.1, 0.065],
        [0.16, 0.82, 0.13, 0.07],
        [0.57, 0.83, 0.18, 0.06],
        [0.83, 0.81, 0.13, 0.075],
      ];

    context.save();

    for (const [x, y, width, height] of drifts) {
      const centerX = bounds.left + (bounds.right - bounds.left) * x;
      const centerY = bounds.top + (bounds.bottom - bounds.top) * y;
      const drift = context.createRadialGradient(
        centerX,
        centerY,
        scale * 0.01,
        centerX,
        centerY,
        scale * width,
      );
      drift.addColorStop(0, "rgba(228, 249, 244, 0.19)");
      drift.addColorStop(0.7, "rgba(211, 240, 238, 0.075)");
      drift.addColorStop(1, "rgba(205, 235, 236, 0)");
      context.fillStyle = drift;
      context.beginPath();
      context.ellipse(centerX, centerY, scale * width, scale * height, -0.12, 0, Math.PI * 2);
      context.fill();
    }

    context.restore();
  }

  drawContours(context, layout) {
    const { bounds, scale } = layout;
    context.save();
    context.beginPath();
    context.rect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
    context.clip();
    context.lineWidth = Math.max(0.65, scale * 0.001);
    context.strokeStyle = "rgba(214, 244, 242, 0.12)";

    for (let index = 0; index < 7; index += 1) {
      const centerX = bounds.left + (bounds.right - bounds.left) * (0.13 + index * 0.13);
      const centerY = bounds.top + (bounds.bottom - bounds.top) * (0.23 + (index % 3) * 0.25);
      context.beginPath();
      context.ellipse(
        centerX,
        centerY,
        scale * (0.08 + (index % 2) * 0.025),
        scale * (0.028 + (index % 3) * 0.009),
        -0.18,
        Math.PI * 0.08,
        Math.PI * 1.78,
      );
      context.stroke();
      context.beginPath();
      context.ellipse(
        centerX,
        centerY,
        scale * (0.105 + (index % 2) * 0.025),
        scale * (0.045 + (index % 3) * 0.009),
        -0.18,
        Math.PI * 0.12,
        Math.PI * 1.8,
      );
      context.stroke();
    }

    context.restore();
  }

  drawCrevasses(context, layout) {
    for (const fissure of layout.fissures) {
      if (fissure.width <= 0 || fissure.height <= 0) {
        continue;
      }

      this.drawCrevasse(context, fissure, layout.scale);
    }
  }

  drawCrevasse(context, fissure, scale) {
    const { x, y, width, height, orientation } = fissure;
    const horizontal = orientation === "horizontal";
    const gradient = horizontal
      ? context.createLinearGradient(x, y, x, y + height)
      : context.createLinearGradient(x, y, x + width, y);
    gradient.addColorStop(0, "#214c63");
    gradient.addColorStop(0.48, "#082337");
    gradient.addColorStop(1, "#356a7d");

    context.save();
    context.shadowColor = "rgba(2, 17, 30, 0.6)";
    context.shadowBlur = scale * 0.012;
    context.fillStyle = gradient;
    context.beginPath();

    if (horizontal) {
      context.moveTo(x, y + height * 0.45);
      context.lineTo(x + width * 0.13, y + height * 0.12);
      context.lineTo(x + width * 0.29, y + height * 0.38);
      context.lineTo(x + width * 0.46, y);
      context.lineTo(x + width * 0.63, y + height * 0.3);
      context.lineTo(x + width * 0.81, y + height * 0.08);
      context.lineTo(x + width, y + height * 0.52);
      context.lineTo(x + width * 0.84, y + height * 0.88);
      context.lineTo(x + width * 0.65, y + height * 0.61);
      context.lineTo(x + width * 0.48, y + height);
      context.lineTo(x + width * 0.31, y + height * 0.66);
      context.lineTo(x + width * 0.14, y + height * 0.92);
    } else {
      context.moveTo(x + width * 0.48, y);
      context.lineTo(x + width * 0.89, y + height * 0.13);
      context.lineTo(x + width * 0.62, y + height * 0.31);
      context.lineTo(x + width, y + height * 0.49);
      context.lineTo(x + width * 0.65, y + height * 0.67);
      context.lineTo(x + width * 0.9, y + height * 0.86);
      context.lineTo(x + width * 0.52, y + height);
      context.lineTo(x + width * 0.12, y + height * 0.82);
      context.lineTo(x + width * 0.39, y + height * 0.63);
      context.lineTo(x, y + height * 0.48);
      context.lineTo(x + width * 0.37, y + height * 0.29);
      context.lineTo(x + width * 0.13, y + height * 0.1);
    }

    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = "rgba(197, 237, 238, 0.52)";
    context.lineWidth = Math.max(1, scale * 0.002);
    context.stroke();

    context.strokeStyle = "rgba(125, 193, 205, 0.43)";
    context.lineWidth = Math.max(0.7, scale * 0.001);
    context.beginPath();

    if (horizontal) {
      context.moveTo(x + width * 0.08, y + height * 0.47);
      context.lineTo(x + width * 0.27, y + height * 0.54);
      context.lineTo(x + width * 0.38, y + height * 0.42);
      context.moveTo(x + width * 0.74, y + height * 0.52);
      context.lineTo(x + width * 0.89, y + height * 0.44);
    } else {
      context.moveTo(x + width * 0.48, y + height * 0.09);
      context.lineTo(x + width * 0.55, y + height * 0.32);
      context.moveTo(x + width * 0.47, y + height * 0.68);
      context.lineTo(x + width * 0.56, y + height * 0.91);
    }

    context.stroke();
    context.restore();
  }

  drawBridges(context, layout, activationProgress) {
    for (const bridge of layout.bridges) {
      this.drawBridge(context, bridge, layout.scale, activationProgress);
    }
  }

  drawBridge(context, bridge, scale, activationProgress) {
    const { x, y, width, height, orientation } = bridge;
    const left = x - width / 2;
    const top = y - height / 2;
    const vertical = orientation === "vertical";
    const padWidth = vertical ? width : width * 0.18;
    const padHeight = vertical ? height * 0.18 : height;

    context.save();
    context.fillStyle = "#b5d8d9";
    context.strokeStyle = "rgba(227, 251, 246, 0.7)";
    context.lineWidth = Math.max(1, scale * 0.002);

    if (vertical) {
      context.fillRect(left, top, width, padHeight);
      context.fillRect(left, top + height - padHeight, width, padHeight);
      context.strokeRect(left, top, width, padHeight);
      context.strokeRect(left, top + height - padHeight, width, padHeight);
    } else {
      context.fillRect(left, top, padWidth, height);
      context.fillRect(left + width - padWidth, top, padWidth, height);
      context.strokeRect(left, top, padWidth, height);
      context.strokeRect(left + width - padWidth, top, padWidth, height);
    }

    if (activationProgress <= 0) {
      context.setLineDash([3, 5]);
      context.strokeStyle = "rgba(219, 239, 234, 0.58)";
      context.beginPath();

      if (vertical) {
        context.moveTo(x, top + padHeight);
        context.lineTo(x, top + height - padHeight);
      } else {
        context.moveTo(left + padWidth, y);
        context.lineTo(left + width - padWidth, y);
      }

      context.stroke();
      context.restore();
      return;
    }

    context.globalAlpha = activationProgress;
    context.shadowColor = "rgba(110, 235, 220, 0.78)";
    context.shadowBlur = scale * 0.022 * activationProgress;
    context.shadowOffsetY = scale * 0.008;
    context.fillStyle = "#274d5e";
    context.fillRect(left - 2, top - 2, width + 4, height + 4);
    context.shadowBlur = 0;
    context.shadowOffsetY = 0;

    const deck = context.createLinearGradient(
      left,
      top,
      left + width,
      top + height,
    );
    deck.addColorStop(0, "#c8f2e8");
    deck.addColorStop(0.16, "#4f9ba3");
    deck.addColorStop(0.82, "#347b8b");
    deck.addColorStop(1, "#d4fff0");
    context.fillStyle = deck;
    context.fillRect(left, top, width, height);

    context.strokeStyle = "rgba(225, 255, 246, 0.9)";
    context.lineWidth = Math.max(1.2, scale * 0.0025);
    context.strokeRect(left, top, width, height);

    context.strokeStyle = "rgba(11, 39, 54, 0.72)";
    context.lineWidth = Math.max(1.4, scale * 0.003);
    context.beginPath();

    if (vertical) {
      context.moveTo(left + width * 0.18, top);
      context.lineTo(left + width * 0.18, top + height);
      context.moveTo(left + width * 0.82, top);
      context.lineTo(left + width * 0.82, top + height);
    } else {
      context.moveTo(left, top + height * 0.22);
      context.lineTo(left + width, top + height * 0.22);
      context.moveTo(left, top + height * 0.78);
      context.lineTo(left + width, top + height * 0.78);
    }

    context.stroke();
    context.strokeStyle = "rgba(224, 255, 242, 0.65)";
    context.lineWidth = Math.max(0.7, scale * 0.0013);
    context.beginPath();

    const plankCount = vertical ? 7 : 9;

    for (let index = 1; index < plankCount; index += 1) {
      const ratio = index / plankCount;

      if (vertical) {
        const plankY = top + height * ratio;
        context.moveTo(left + width * 0.2, plankY);
        context.lineTo(left + width * 0.8, plankY);
      } else {
        const plankX = left + width * ratio;
        context.moveTo(plankX, top + height * 0.24);
        context.lineTo(plankX, top + height * 0.76);
      }
    }

    context.stroke();
    context.fillStyle = "rgba(223, 255, 246, 0.8)";

    if (vertical) {
      context.fillRect(left - 2, top, width * 0.22, height);
      context.fillRect(left + width * 0.8, top, width * 0.22, height);
    } else {
      context.fillRect(left, top - 2, width, height * 0.24);
      context.fillRect(left, top + height * 0.78, width, height * 0.24);
    }

    context.restore();
  }

  getRockFormations(width, height, scale, variant) {
    const bounds = this.getBounds(width, height);
    const placements = variant === "tutorial-basin"
      ? [
        [0.16, 0.22, 0.058, 0.046],
        [0.87, 0.2, 0.052, 0.05],
        [0.84, 0.78, 0.045, 0.046],
      ]
      : variant === "split-shelf"
        ? [
          [0.16, 0.22, 0.058, 0.046],
          [0.43, 0.38, 0.05, 0.042],
          [0.87, 0.2, 0.052, 0.05],
        ]
        : variant === "shattered-ridge"
          ? [
            [0.13, 0.19, 0.058, 0.046],
            [0.49, 0.38, 0.05, 0.042],
            [0.88, 0.18, 0.052, 0.05],
            [0.87, 0.82, 0.045, 0.046],
          ]
      : variant === "divide-cliffs"
        ? [
          [0.12, 0.18, 0.058, 0.046],
          [0.42, 0.36, 0.05, 0.042],
          [0.87, 0.18, 0.052, 0.05],
          [0.45, 0.78, 0.056, 0.043],
          [0.86, 0.78, 0.045, 0.046],
          [0.18, 0.57, 0.04, 0.04],
        ]
      : variant === "master-icefall"
        ? [
          [0.12, 0.18, 0.058, 0.046],
          [0.42, 0.36, 0.05, 0.042],
          [0.88, 0.18, 0.052, 0.05],
          [0.86, 0.82, 0.045, 0.046],
          [0.16, 0.58, 0.04, 0.04],
          [0.82, 0.58, 0.044, 0.04],
          [0.52, 0.16, 0.043, 0.04],
        ]
      : [
        [0.16, 0.22, 0.058, 0.046],
        [0.43, 0.38, 0.05, 0.042],
        [0.87, 0.2, 0.052, 0.05],
        [0.52, 0.79, 0.056, 0.043],
        [0.86, 0.78, 0.045, 0.046],
      ];

    return placements.map(([x, y, rockWidth, rockHeight]) => ({
      x: bounds.left + (bounds.right - bounds.left) * x,
      y: bounds.top + (bounds.bottom - bounds.top) * y,
      width: scale * rockWidth,
      height: scale * rockHeight,
      kind: "rock",
    }));
  }

  drawRockFormations(context, layout) {
    for (const rock of layout.rocks) {
      const { x, y, width, height } = rock;
      const stone = context.createLinearGradient(x, y, x + width, y + height);
      stone.addColorStop(0, "#c7e4e3");
      stone.addColorStop(0.35, "#7299a3");
      stone.addColorStop(1, "#345b6d");

      context.save();
      context.shadowColor = "rgba(4, 25, 39, 0.45)";
      context.shadowBlur = layout.scale * 0.012;
      context.shadowOffsetY = layout.scale * 0.006;
      context.fillStyle = stone;
      context.strokeStyle = "rgba(214, 241, 239, 0.58)";
      context.lineWidth = Math.max(1, layout.scale * 0.0018);
      context.beginPath();
      context.moveTo(x + width * 0.06, y + height * 0.58);
      context.lineTo(x + width * 0.22, y + height * 0.19);
      context.lineTo(x + width * 0.48, y + height * 0.03);
      context.lineTo(x + width * 0.84, y + height * 0.16);
      context.lineTo(x + width * 0.98, y + height * 0.58);
      context.lineTo(x + width * 0.78, y + height * 0.91);
      context.lineTo(x + width * 0.31, y + height * 0.98);
      context.closePath();
      context.fill();
      context.stroke();
      context.shadowBlur = 0;
      context.shadowOffsetY = 0;

      context.fillStyle = "rgba(230, 249, 244, 0.46)";
      context.beginPath();
      context.moveTo(x + width * 0.22, y + height * 0.19);
      context.lineTo(x + width * 0.48, y + height * 0.03);
      context.lineTo(x + width * 0.57, y + height * 0.48);
      context.lineTo(x + width * 0.06, y + height * 0.58);
      context.closePath();
      context.fill();

      context.fillStyle = "rgba(26, 72, 90, 0.28)";
      context.beginPath();
      context.moveTo(x + width * 0.57, y + height * 0.48);
      context.lineTo(x + width * 0.98, y + height * 0.58);
      context.lineTo(x + width * 0.78, y + height * 0.91);
      context.closePath();
      context.fill();
      context.restore();
    }
  }

  getCrystalFormations(width, height, scale, variant) {
    const bounds = this.getBounds(width, height);
    const placements = variant === "master-icefall"
      ? [
        [0.16, 0.3, 0.8],
        [0.38, 0.22, -0.4],
        [0.68, 0.18, 0.45],
        [0.88, 0.4, -0.65],
        [0.18, 0.72, -0.65],
        [0.42, 0.84, 0.25],
        [0.68, 0.72, -0.25],
        [0.86, 0.72, 0.5],
      ]
      : [
        [0.29, 0.29, 0.8],
        [0.61, 0.2, -0.4],
        [0.91, 0.43, 0.45],
        [0.24, 0.73, -0.65],
        [0.67, 0.83, 0.25],
        [0.39, 0.51, -0.25],
      ];

    return placements.map(([x, y, angle], index) => ({
      x: bounds.left + (bounds.right - bounds.left) * x,
      y: bounds.top + (bounds.bottom - bounds.top) * y,
      size: scale * (index % 3 === 0 ? 0.026 : 0.019),
      angle,
    }));
  }

  drawCrystals(context, layout) {
    for (const crystal of layout.crystals) {
      const { x, y, size, angle } = crystal;
      context.save();
      context.translate(x, y);
      context.rotate(angle);
      context.shadowColor = "rgba(178, 246, 246, 0.58)";
      context.shadowBlur = size * 0.9;
      context.fillStyle = "rgba(203, 246, 244, 0.82)";
      context.strokeStyle = "rgba(232, 255, 248, 0.72)";
      context.lineWidth = Math.max(0.7, layout.scale * 0.001);

      for (let index = 0; index < 3; index += 1) {
        const offset = (index - 1) * size * 0.24;
        const shardHeight = size * (index === 1 ? 1 : 0.72);
        context.beginPath();
        context.moveTo(offset, -shardHeight);
        context.lineTo(offset + size * 0.15, -shardHeight * 0.4);
        context.lineTo(offset + size * 0.11, shardHeight * 0.58);
        context.lineTo(offset, shardHeight);
        context.lineTo(offset - size * 0.12, shardHeight * 0.53);
        context.closePath();
        context.fill();
        context.stroke();
      }

      context.restore();
    }
  }

  drawMapBoundary(context, layout) {
    const { bounds, scale } = layout;
    const fieldWidth = bounds.right - bounds.left;
    const fieldHeight = bounds.bottom - bounds.top;

    context.save();
    context.strokeStyle = "rgba(204, 241, 240, 0.78)";
    context.lineWidth = Math.max(1.3, scale * 0.0026);
    context.strokeRect(bounds.left, bounds.top, fieldWidth, fieldHeight);

    context.strokeStyle = "rgba(14, 49, 66, 0.58)";
    context.lineWidth = Math.max(1, scale * 0.0016);
    context.strokeRect(
      bounds.left + scale * 0.009,
      bounds.top + scale * 0.009,
      fieldWidth - scale * 0.018,
      fieldHeight - scale * 0.018,
    );

    context.fillStyle = "rgba(233, 255, 248, 0.88)";
    const markerSize = Math.max(2, scale * 0.004);

    for (const [x, y] of [
      [bounds.left, bounds.top],
      [bounds.right, bounds.top],
      [bounds.left, bounds.bottom],
      [bounds.right, bounds.bottom],
    ]) {
      context.beginPath();
      context.arc(x, y, markerSize, 0, Math.PI * 2);
      context.fill();
    }

    context.restore();
  }
}
