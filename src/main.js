import { GameEngine } from "./gameEngine.js";
import { GameStateManager } from "./gameState.js";
import { PlayerControls } from "./playerControls.js";
import { GlacierLevel } from "./levels.js";
import { Chronograph } from "./chronograph.js";
import { Collision } from "./collision.js";
import { GameUI } from "./ui.js";
import { RelayChronograph } from "./relayChronograph.js";
import { RELAY_LEVEL_CONFIGURATIONS } from "./relayConfigurations.js";
import { Spotlight } from "./spotlight.js";
import { HazardSystem } from "./hazards.js";
import { LevelManager } from "./levelManager.js";
import { AudioManager } from "./audioManager.js";

const canvas = document.querySelector("#game-canvas");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("The game canvas could not be found.");
}

const ui = new GameUI();
const controls = new PlayerControls(canvas);
const level = new GlacierLevel();
const chronograph = new Chronograph();
const relayChronograph = new RelayChronograph(RELAY_LEVEL_CONFIGURATIONS[0]);
const spotlight = new Spotlight(RELAY_LEVEL_CONFIGURATIONS[0].spotlight);
const levelManager = new LevelManager(RELAY_LEVEL_CONFIGURATIONS);
const audioManager = new AudioManager();
const emitSound = (cue, details = {}) => {
  window.dispatchEvent(new CustomEvent("glacier:sound", {
    detail: { cue, ...details },
  }));
};
const hazards = new HazardSystem({
  onSound: emitSound,
});
const collision = new Collision();
ui.setRelayChronograph(relayChronograph);
ui.setLevelManager(levelManager);
const gameState = new GameStateManager({
  controls,
  level,
  chronograph,
  relayChronograph,
  spotlight,
  hazards,
  levelManager,
  relayConfigurations: RELAY_LEVEL_CONFIGURATIONS,
  collision,
  onSound: emitSound,
});
const engine = new GameEngine({ canvas, gameState, ui, level });

ui.setPauseHandler(() => gameState.togglePause());
ui.setStartHandler((levelId) => gameState.start(levelId));
ui.setRestartHandler(() => gameState.restartCurrentLevel());
ui.setMenuHandler(() => gameState.returnToMenu());
ui.setRelayTestHandler((result) => gameState.handleRelayTestResult(result));
ui.setTutorialOpenHandler(() => gameState.notifyChronographOpened());
controls.setWorldClickHandler((position) => {
  const selection = gameState.selectLaneAt(position.x, position.y);

  if (!selection) {
    return false;
  }

  if (selection.laneId) {
    ui.selectLane(selection.laneId, true);
  }

  return true;
});
controls.setRelayActionHandler(({ action, steps }) => {
  if (action === "adjust") {
    if (!gameState.canAdjustLane(relayChronograph.selectedLaneId)) {
      return;
    }

    relayChronograph.adjustSelectedLane(steps);
  } else {
    relayChronograph.cycleSelectedLane(steps);
  }

  ui.refreshChronographPanel();
});
ui.setLaneInteractionHandler((laneId) => gameState.canAdjustLane(laneId));
controls.setActiveHandler(() => ui.mode === "game" && gameState.status === "running");
controls.setPauseHandler(() => {
  if (ui.mode === "game") {
    gameState.togglePause();
  }
});

engine.start();
