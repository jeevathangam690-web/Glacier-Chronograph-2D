function createLane(id, name, phaseOffsetDegrees, bridgeId, center) {
  const targets = [
    { suffix: "a", x: center.x - 0.04, y: center.y - 0.045 },
    { suffix: "b", x: center.x + 0.04, y: center.y + 0.045 },
  ].map(({ suffix, x, y }) => ({
    id: `${id}-${suffix}`,
    name: `${name} relay ${suffix.toUpperCase()}`,
    position: { x, y },
  }));

  return {
    id,
    name: `${name} lane`,
    phaseOffsetDegrees,
    bridgeId,
    required: true,
    targets,
  };
}

function createLevel({
  id,
  name,
  beatPeriodSeconds,
  positions,
  phaseOffsets,
  spotlightRotationSpeedDegreesPerSecond,
  spotlightStartAngleDegrees,
}) {
  return {
    id,
    name,
    beatPeriodSeconds,
    toleranceDegrees: 15,
    stepDegrees: 15,
    spotlight: {
      rotationSpeedDegreesPerSecond: spotlightRotationSpeedDegreesPerSecond,
      initialAngleDegrees: spotlightStartAngleDegrees,
      coneAngleDegrees: 72,
      softEdgeDegrees: 9,
      rangeFraction: 0.9,
      darkness: 0.84,
      tintStrength: 0.12,
      origin: { x: 0.5, y: 0.52 },
    },
    requiredLaneIds: ["north", "east", "south"],
    lanes: [
      createLane("north", "North", phaseOffsets.north, "western-crossing", positions.north),
      createLane("east", "East", phaseOffsets.east, "eastern-crossing", positions.east),
      createLane("south", "South", phaseOffsets.south, "upper-crossing", positions.south),
    ],
  };
}

export const RELAY_LEVEL_CONFIGURATIONS = [
  createLevel({
    id: "blue-expanse",
    name: "The Blue Expanse",
    beatPeriodSeconds: 1,
    spotlightRotationSpeedDegreesPerSecond: 18,
    spotlightStartAngleDegrees: 195,
    phaseOffsets: { north: -60, east: 120, south: -150 },
    positions: {
      north: { x: 0.34, y: 0.47 },
      east: { x: 0.71, y: 0.47 },
      south: { x: 0.64, y: 0.31 },
    },
  }),
  createLevel({
    id: "white-silence",
    name: "The White Silence",
    beatPeriodSeconds: 1.1,
    spotlightRotationSpeedDegreesPerSecond: 24,
    spotlightStartAngleDegrees: 170,
    phaseOffsets: { north: 90, east: -135, south: 45 },
    positions: {
      north: { x: 0.27, y: 0.49 },
      east: { x: 0.78, y: 0.48 },
      south: { x: 0.67, y: 0.29 },
    },
  }),
  createLevel({
    id: "last-meridian",
    name: "The Last Meridian",
    beatPeriodSeconds: 0.9,
    spotlightRotationSpeedDegreesPerSecond: 16,
    spotlightStartAngleDegrees: 190,
    phaseOffsets: { north: 150, east: -45, south: 100 },
    positions: {
      north: { x: 0.31, y: 0.5 },
      east: { x: 0.73, y: 0.51 },
      south: { x: 0.64, y: 0.34 },
    },
  }),
  createLevel({
    id: "aurora-shelf",
    name: "The Aurora Shelf",
    beatPeriodSeconds: 1.2,
    spotlightRotationSpeedDegreesPerSecond: 28,
    spotlightStartAngleDegrees: 200,
    phaseOffsets: { north: -120, east: 75, south: -30 },
    positions: {
      north: { x: 0.39, y: 0.46 },
      east: { x: 0.8, y: 0.49 },
      south: { x: 0.68, y: 0.28 },
    },
  }),
  createLevel({
    id: "polar-night",
    name: "The Polar Night",
    beatPeriodSeconds: 0.8,
    spotlightRotationSpeedDegreesPerSecond: 34,
    spotlightStartAngleDegrees: 185,
    phaseOffsets: { north: 45, east: -90, south: 165 },
    positions: {
      north: { x: 0.28, y: 0.5 },
      east: { x: 0.71, y: 0.5 },
      south: { x: 0.67, y: 0.3 },
    },
  }),
];
