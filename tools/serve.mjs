// Zero-dependency static server: `npm start` → http://localhost:8123
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
export function serve(port = 8123) {
  const s = http.createServer(async (q, r) => {
    let file; try { file = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')))); } catch { r.writeHead(400).end(); return; }
    if (file !== root && !file.startsWith(root + path.sep)) { r.writeHead(403).end(); return; }
    try { const b = await readFile(file); r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); } catch { r.writeHead(404).end('not found'); }
  });
  return new Promise(ok => s.listen(port, () => ok(s)));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const p = +process.env.PORT || 8123; await serve(p); console.log(`BAST OFF → http://localhost:${p}`); }
