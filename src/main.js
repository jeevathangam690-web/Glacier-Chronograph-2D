import { GameEngine } from "./gameEngine.js";
import { GameStateManager } from "./gameState.js";
import { PlayerControls } from "./playerControls.js";
import { GlacierLevel } from "./levels.js";
import { Chronograph } from "./chronograph.js";
import { Collision } from "./collision.js";
import { GameUI } from "./ui.js";
import { RelayChronograph } from "./relayChronograph.js";
import { RELAY_LEVEL_CONFIGURATIONS } from "./relayConfigurations.js";

const canvas = document.querySelector("#game-canvas");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("The game canvas could not be found.");
}

const ui = new GameUI();
const controls = new PlayerControls(canvas);
const level = new GlacierLevel();
const chronograph = new Chronograph();
const relayChronograph = new RelayChronograph(RELAY_LEVEL_CONFIGURATIONS[0]);
const collision = new Collision();
ui.setRelayChronograph(relayChronograph);
const gameState = new GameStateManager({
  controls,
  level,
  chronograph,
  relayChronograph,
  relayConfigurations: RELAY_LEVEL_CONFIGURATIONS,
  collision,
});
const engine = new GameEngine({ canvas, gameState, ui, level });

ui.setPauseHandler(() => gameState.togglePause());
ui.setStartHandler((levelId) => gameState.start(levelId));
controls.setWorldClickHandler((position) => {
  const relayId = gameState.selectRelayAt(position.x, position.y);

  if (!relayId) {
    return false;
  }

  ui.selectRelay(relayId, true);
  return true;
});
controls.setRelayActionHandler(({ action, steps }) => {
  if (action === "adjust") {
    relayChronograph.adjustSelectedPhase(steps);
  } else {
    relayChronograph.cycleSelectedRelay(steps);
  }

  ui.refreshChronographPanel();
});
controls.setActiveHandler(() => ui.mode === "game" && gameState.status === "running");
controls.setPauseHandler(() => {
  if (ui.mode === "game") {
    gameState.togglePause();
  }
});

engine.start();
