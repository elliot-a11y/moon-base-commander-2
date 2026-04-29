# Moon Base Commander 2 — Game Specification

## Summary
Turn-based lunar strategy game. One human player faces an AI opponent on a procedurally
generated moon surface. Each player starts with a Hub module and must build a network of
child modules to generate resources, defend against attacks, and destroy the enemy Hub.
Losing your Hub is an instant game-over. Child modules die when their parent is destroyed
(cascading destruction).

---

## Core Mechanics

### Turn Structure
- Players alternate turns. Human goes first.
- Each turn begins with an energy replenishment phase.
- On their turn the human may Launch modules and/or Fire missiles any number of times
  (limited only by energy), then clicks **End Turn**.
- The AI acts automatically after a short delay.

### Energy System
- Base replenishment: **+10 energy** per turn, capped at **20**.
- Energy Extractors placed on yellow Resource Pools grant an additional **+2 energy/turn**.
- Module costs: Hub 5 · Extractor 3 · Defense 4 · Missile Launcher 4.
- Firing a missile costs **2 energy**.

### Artillery Launching
- New modules are launched from the player's Hub using Angle + Power sliders.
- Physics: constant gravity applied each frame. Trajectory preview shown in real time.
- Maximum launch range per shot: **750 px** (no full-map shots).
- On landing the module bounces slightly before settling.
- Landing in a crater destroys the module immediately.
- Landing on top of another module is blocked.

### Hub-and-Spoke Network
- Every module (except the Hub itself) has a parent module it was launched from.
- Parents and children are connected by visible animated **energy cords**
  (neon blue for Player 1, neon red for AI).
- **Cascading destruction:** destroying a parent kills all of its descendants recursively.

### Cascading Destruction
- When a module's HP reaches 0 it triggers `cascade()`.
- All child modules are destroyed in the same cascade, recursively.
- Destroying the enemy Hub = instant win.

---

## Module Types

| Type | Cost | HP | Description |
|------|------|----|-------------|
| Hub | 5 | 70 | HQ. Game over if destroyed. Cannot be cascaded away. |
| Energy Extractor | 3 | 30 | Grants +2 energy/turn when landed on a yellow Resource Pool. |
| Defense Tower | 4 | 55 | Intercepts incoming projectiles within its range radius. |
| Missile Launcher | 4 | 35 | Enables firing projectiles at the enemy. |

---

## Terrain

- Procedurally generated lunar surface using layered sine waves.
- **Craters:** dips in the terrain marked with dashed red rings. Modules explode on landing.
- **Yellow Resource Pools:** glowing circles scattered across the map. Place an Extractor
  on one for bonus energy each turn.

---

## Visual Style
- Dark near-black space background with twinkling stars.
- Neon blue energy cords for Player 1; neon red for AI.
- Glowing module outlines with `shadowBlur`.
- Particle effects: dust puff on landing, explosion burst on destruction.
- Retro lo-fi UI using Courier New monospace, cyan-on-dark colour scheme.
- Animated pulsing dash pattern on energy cords.

---

## v1 Scope (done)

- [x] Procedural terrain with craters and resource pools
- [x] Hub-and-spoke module network with energy cords
- [x] Cascading destruction
- [x] Artillery launching with trajectory preview
- [x] Energy system with extractor bonus
- [x] Defense tower interception
- [x] Missile launcher + projectile physics
- [x] Turn-based Human vs AI
- [x] AI logic: build missiles, fire at hub, grab resource pools
- [x] Win/lose screen with restart

## Deferred (v2+)

- [ ] Multiple missile launchers firing in sequence
- [ ] Branching networks (launch from child modules, not just hub)
- [ ] Fog of war
- [ ] Different AI difficulty levels
- [ ] Sound effects
- [ ] Mobile / touch controls
- [ ] Multiplayer (same screen hot-seat)
- [ ] Save / load game state
