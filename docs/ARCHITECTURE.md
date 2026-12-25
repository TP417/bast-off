# Architecture

```
game/
  index.html  style.css  config.js     page shell, all screens, two deploy settings
  src/main.js                          state machine: load → title ⇄ menus → run ⇄ pause → results
  src/core/   engine  input  audio  save  boards
  src/gfx/    shared (uniforms, GLSL, geometry builder)  nature  fx  logo
  src/play/   run (all rules)  entities (enemies, pickups)  bot (demo + autopilot)
  src/worlds/ base (props, shells, bosses)  field ret mill loom city ocean  index
  src/content/facts.js                 every factual line, with its source
  vendor/  fonts/  img/
server/       optional public leaderboard (Cloudflare Worker + D1)
tests/  tools/
```

**Rail space.** Everything lives at `(s, x, y)`: metres along the track, sideways, up. `world.at(s, x, y)` turns that into 3D, so the same rules work in open sky, on cloth and round the inside of a tube.

**One light rig.** All materials share the uniforms in `gfx/shared.js`. A world sets a palette once and sky, fog, props, enemies and cockpit follow.

**Speed.** Props are instanced, so a frame is about 15 to 25 draw calls. `engine.adapt()` watches frame time and trades resolution first, then scenery.

**Saves.** `sanitise()` rebuilds stored data field by field. Nothing read from storage, the network or a link is trusted, and names only ever reach the page as text.

## Add a world

1. Copy the closest file in `src/worlds/`. Set `meta` (name, mode `fly`/`drive`/`tube`, length, speed, bounds, `par`).
2. `build()`: call `this.palette(...)`, then `this.strip(...)` for repeating props.
3. `script()`: place `wave`, `hazard`, `find`, `fork`, `ring` and `seedsAt` by fraction of the track. Add `finale()` for a boss.
4. Add it to `worlds/index.js`, its id to `IDS` in `core/save.js`, `CAPS` in `server/worker.js` and the pattern in `parseChallenge`, and a card image to `img/`.
5. Add four entries and two forks to `content/facts.js`.

## Look at things quickly

Open `/?dev` and use `__game` in the console. `__game.autoplay = true; __game.begin('mill', { from: .9 })` lets the bot fly you to the boss. Autoplayed runs never save or post a score. `__game.manual = true` stops the clock; `__game.step(1/60)` and `__game.draw(1/60)` move it by hand.
