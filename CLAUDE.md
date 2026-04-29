# Moon Base Commander 2

## Project Overview
Turn-based lunar strategy game. Human vs AI. Rendered on an HTML5 Canvas element.

## Tech Stack
- **Bundler:** Vite
- **Language:** Vanilla JavaScript (ES modules)
- **Rendering:** Canvas API
- **Hosting:** Vercel (connected to GitHub)

## Commands
- **Dev server:** `npm run dev`
- **Build:** `npm run build`
- Always run `npm run build` to check for errors before reporting done.

## Project Structure Rules
- All game logic lives in `src/game/`
- Particle effects live in `src/systems/ParticleSystem.js`
- **Never** use frameworks like React or Vue — vanilla JS only
- **Never** combine all code into one file — keep classes in separate files
- Entry point is `src/main.js`; it imports `Game.js` and mounts to the canvas

## Architecture
- `src/game/Game.js` — main game loop, turn management, collision detection
- `src/game/Player.js` — player state (energy, modules, AI/human flag)
- `src/game/Module.js` — module types (Hub, Extractor, Defense, Missile)
- `src/game/Projectile.js` — ballistic projectile with gravity
- `src/systems/ParticleSystem.js` — particles, dust puffs, explosions, flash effects

## Canvas
The game renders on a single `<canvas id="gameCanvas">` element.
Canvas dimensions are set to `window.innerWidth` × `window.innerHeight` at game start.
