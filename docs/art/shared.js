// Draws the same 24-spoke chakra and lotus ornament the website uses.
function chakra(size, color = 'currentColor') {
  const r = size / 2;
  let s = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" stroke="${color}">`;
  s += `<circle cx="${r}" cy="${r}" r="${r - 2}" stroke-width="1.2"/>`;
  s += `<circle cx="${r}" cy="${r}" r="${r * 0.86}" stroke-width="1" stroke-dasharray="2 6"/>`;
  s += `<circle cx="${r}" cy="${r}" r="${r * 0.62}" stroke-width="1"/>`;
  s += `<circle cx="${r}" cy="${r}" r="${r * 0.12}" stroke-width="1.2"/>`;
  for (let i = 0; i < 24; i++) {
    const a = i * 15;
    s += `<line x1="${r}" y1="${r - r * 0.12}" x2="${r}" y2="${r - r * 0.86}" stroke-width="1" transform="rotate(${a} ${r} ${r})"/>`;
    s += `<circle cx="${r}" cy="${r - r * 0.93}" r="${Math.max(2, size / 220)}" fill="${color}" stroke="none" transform="rotate(${a + 7.5} ${r} ${r})"/>`;
  }
  return s + '</svg>';
}
function ornament(width = 168, color = '#ea6a12') {
  const side = ['M64 18 C54 18 50 10 42 11 C35 12 35 21 41 20 C45 19 44 14 41 15', 'M34 18 H6'];
  const p = (d) => `<path d="${d}"/>`;
  return `<svg viewBox="0 0 160 28" width="${width}" fill="none" stroke="${color}" stroke-width="1.2" stroke-linecap="round">
    ${p('M80 3 C85 10 85 16 80 23 C75 16 75 10 80 3Z')}${p('M80 23 C71 21 65 15 65 8 C72 10 77 15 80 23Z')}${p('M80 23 C89 21 95 15 95 8 C88 10 83 15 80 23Z')}
    ${side.map(p).join('')}<g transform="translate(160 0) scale(-1 1)">${side.map(p).join('')}</g>
    <circle cx="3" cy="18" r="1.4" fill="${color}"/><circle cx="157" cy="18" r="1.4" fill="${color}"/></svg>`;
}
document.querySelectorAll('[data-chakra]').forEach((el) => { el.innerHTML = chakra(Number(el.dataset.chakra), el.dataset.color); });
document.querySelectorAll('[data-ornament]').forEach((el) => { el.innerHTML = ornament(Number(el.dataset.ornament), el.dataset.color); });
