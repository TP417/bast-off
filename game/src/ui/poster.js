// Turns the run's best frame into a shareable seed-packet poster.
const fmt = (n) => Math.floor(n).toLocaleString('en');
export function drawPoster(cv, { frame, name, score, world, grade, line }) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#170d08'; g.fillRect(0, 0, W, H); const ih = 860;
  if (frame?.width) { const k = Math.max(W / frame.width, ih / frame.height), w = frame.width * k, h = frame.height * k; g.save(); g.beginPath(); g.rect(0, 0, W, ih); g.clip(); g.drawImage(frame, (W - w) / 2, (ih - h) / 2, w, h); g.restore(); }
  const gr = g.createLinearGradient(0, ih - 330, 0, ih); gr.addColorStop(0, '#170d0800'); gr.addColorStop(1, '#170d08'); g.fillStyle = gr; g.fillRect(0, ih - 330, W, 331);
  const top = g.createLinearGradient(0, 0, 0, 230); top.addColorStop(0, '#170d08cc'); top.addColorStop(1, '#170d0800'); g.fillStyle = top; g.fillRect(0, 0, W, 230);
  const fit = (t, size, max, f = 'Dela, Impact') => { do { g.font = `${size}px ${f}`; size -= 4; } while (g.measureText(t).width > max && size > 20); };
  g.textBaseline = 'alphabetic'; g.fillStyle = '#ffd998'; g.font = '84px Dela, Impact'; g.fillText('BAST OFF', 60, 132); g.fillStyle = '#f7ead0'; fit(world.toUpperCase(), 58, W - 120); g.fillText(world.toUpperCase(), 60, ih - 26);
  g.fillStyle = '#f6ab2f'; fit(fmt(score), 210, W - 120); g.fillText(fmt(score), 54, 1056); g.fillStyle = '#f7ead0'; fit(name, 74, W - 120); g.fillText(name, 60, 1156); g.fillStyle = '#a4d65a'; g.font = '600 46px Barlow, sans-serif'; g.fillText(grade + (line ? ' · ' + line : ''), 60, 1222); g.fillStyle = '#e23d1b'; g.fillRect(0, 1262, W, 88); g.fillStyle = '#fff6e4'; g.font = '44px Dela, Impact'; g.fillText('Beat that.', 60, 1322);
  g.strokeStyle = '#f7ead066'; g.lineWidth = 4; g.setLineDash([22, 14]); g.strokeRect(24, 24, W - 48, H - 48); g.setLineDash([]);
}
