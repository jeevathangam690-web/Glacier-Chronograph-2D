# Glacier Chronograph

Glacier Chronograph is a responsive HTML5 Canvas strategy expedition set across a frozen alpine frontier. It uses vanilla JavaScript, CSS3 and the Web Audio API with no runtime frameworks or backend.

## Features

- Five independently playable levels with sequential unlocking
- Split-lane chronograph synchronization and staggered relay sequences
- Rotating spotlight visibility and blizzard restrictions
- Moving snow hazards and dangerous, timing-based snow cornices
- Responsive Canvas environment, player movement and collision detection
- Pause, resume, restart confirmation and main-menu navigation
- Per-level completion time, mistakes, score and up to three stars
- Persistent local progress, high scores and statistics
- Original synthesized ambient music and gameplay sound effects
- Local audio volume and mute controls
- GitHub Pages-compatible static deployment

## Controls

| Action | Control |
| --- | --- |
| Move | `W`, `A`, `S`, `D` or arrow keys |
| Move to a point | Left-click the ice |
| Open relay controls | Click **Relay lanes** or a visible relay |
| Decrease relay phase | `Q` or `−` |
| Increase relay phase | `E` or `+` |
| Cycle relay lane | `R` |
| Pause / resume | `Esc` or the HUD pause button |

## Play locally

Because the game uses JavaScript modules, serve the project over HTTP rather than opening `index.html` directly.

```powershell
cd "C:\Users\Karthikeyan\Desktop\Glacier chronograph 2d game"
python -m http.server 8000
```

Then open `http://localhost:8000`.

You can use any static HTTP server. No package installation or backend is required.

## GitHub Pages

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Choose the repository's main branch and `/ (root)` folder.
4. Save. The game will be available from the Pages URL.

The project uses relative paths and includes `.nojekyll`, so it can be served directly from the repository root.

## Progress and audio storage

Progress and high scores are stored in `localStorage` under `glacier-chronograph-progress-v1`. Audio preferences are stored under `glacier-chronograph-audio-v1`.

Use **Reset progress** on the level-selection screen to clear expedition progress. The reset requires confirmation.

## Project structure

- `index.html` — application markup and menu/HUD panels
- `styles.css` — responsive icy interface and animations
- `src/main.js` — application composition and event wiring
- `src/gameEngine.js` — animation loop and rendering
- `src/gameState.js` — central gameplay state and transitions
- `src/player.js`, `src/playerControls.js`, `src/collision.js` — player movement and collision
- `src/levels.js`, `src/relayConfigurations.js` — maps and five level configurations
- `src/relayChronograph.js`, `src/relayLane.js` — timing and synchronization
- `src/spotlight.js` — rotating visibility cone
- `src/hazards.js` — moving snow, blizzards and cornice timing
- `src/levelManager.js` — progression, scoring and local persistence
- `src/audioManager.js` — original synthesized Web Audio effects and ambient score
- `src/ui.js` — HUD, menus, notifications and settings
