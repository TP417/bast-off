# Hosting

`game/` is a static site. Upload the folder to any host with HTTPS (phones only expose motion sensors over HTTPS). Nothing needs building.

Set `shareUrl` in `game/config.js` to the public address so challenge links always point there.

## Tilt steering

Off by default: phones steer by dragging. Set `tilt: true` in `game/config.js` to offer it. On claude.ai the page must also declare the `motion` capability, and public sharing may then be refused.

## Shared ranks

Without a server the game keeps scores on the device, and challenge links still work. For public ranks, deploy `server/`:

```sh
cd server
npx wrangler d1 create bast-off               # paste the id into wrangler.toml
npx wrangler d1 execute bast-off --remote --file schema.sql
npx wrangler secret put SECRET                # any long random string
npx wrangler deploy
```

Put your site's address in `ORIGINS` in `wrangler.toml` and the Worker's address in `api` in `game/config.js`.

The Worker signs single-use run tokens, enforces a minimum run time and a ceiling per world, rate-limits by a salted hash of the address and cleans names. A game that runs on the player's machine can't *prove* a score, so a determined cheat can still post a plausible fake. There is no swear filter.
