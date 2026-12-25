# BAST OFF

A first-person arcade ride through everything industrial hemp becomes. Fly, drive and blast through six worlds in the browser: a dawn field, a moonlit retting ground, a decorticator, a giant loom, a hempcrete city and a plastic-choked ocean.

No build step, no runtime dependencies to install, no downloaded audio. The whole game is the `game/` folder.

```sh
npm start            # http://localhost:8123
npm test             # save files, challenge links, facts, tilt maths, leaderboard server
npm run test:play    # plays the real game in headless Chromium (needs Playwright)
```

| | Keyboard | Phone |
|---|---|---|
| Steer | Arrow keys or WASD | Tilt, or drag on the left |
| Lock on, then lash | Hold and release Space | Hold and release a finger |
| Overdrive | Shift | Boost button |
| Pause, mute | P, M | Pause button |

You fire automatically at whatever is in the reticle, so the arrow keys alone are enough to play.

- [Architecture and how to add a world](docs/ARCHITECTURE.md)
- [Facts, sources and what still needs checking](docs/FACTS.md)
- [Hosting it publicly, with shared ranks](docs/DEPLOY.md)

three.js is MIT. Dela Gothic One and Barlow Condensed are under the SIL Open Font License. Licence texts sit beside the files.
