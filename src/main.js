import { GameEngine } from "./gameEngine.js";
import { GameStateManager } from "./gameState.js";
import { PlayerControls } from "./playerControls.js";
import { GlacierLevel } from "./levels.js";
import { Chronograph } from "./chronograph.js";
import { Collision } from "./collision.js";
import { GameUI } from "./ui.js";

const canvas = document.querySelector("#game-canvas");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("The game canvas could not be found.");
}

const ui = new GameUI();
const controls = new PlayerControls(canvas);
const level = new GlacierLevel();
const chronograph = new Chronograph();
const collision = new Collision();
const gameState = new GameStateManager({
  controls,
  level,
  chronograph,
  collision,
});
const engine = new GameEngine({ canvas, gameState, ui, level });

ui.setPauseHandler(() => gameState.togglePause());
ui.setStartHandler(() => gameState.start());
controls.setActiveHandler(() => ui.mode === "game" && gameState.status === "running");
controls.setPauseHandler(() => {
  if (ui.mode === "game") {
    gameState.togglePause();
  }
});

engine.start();
