// SPDX-License-Identifier: Apache-2.0
// Share card (1200x630 PNG) for one page: the logo of og.png on top, the page title below in a small stroke font.
// shortcut: Latin capitals, digits and common punctuation only; extend G if a title needs more.
import { decodePng, encodePng } from '../../payload/scripts/png.mjs';

// each glyph is polylines on a 4x6 grid; a point is two digits, x then y
const G = {
  A: '0602204246 0444', B: '00063616052413 0313 00302112 ', C: '41301001051636 45', D: '00062645412000', E: '40000646 0333', F: '400006 0333', G: '41301001051636454323', H: '0006 4046 0343', I: '1030 2026 1636', J: '3035261605', K: '0006 400346', L: '000646', M: '0600234046', N: '06004640', O: '103041453616050110', P: '06003041423303', Q: '103041453616050110 2446', R: '06003041423303 2346', S: '413010010213334445361605', T: '0040 2026', U: '000516364540', V: '002640', W: '0016233640', X: '0046 4006', Y: '002340 2326', Z: '00400646',
  0: '103041453616050110 1431', 1: '112026 1636', 2: '01103041420646', 3: '0040224344361605', 4: '36300444', 5: '400002324344361605', 6: '3010010516364544330304', 7: '004016', 8: '13020110304142331304051636454433', 9: '4313020110304145361605',
  '-': '1333', ':': '2122 2425', ',': '2516', '.': '2526', '?': '01103041422324 2526', "'": '2021', '!': '2023 2526', '/': '0640', '(': '30212536', ')': '10212516', '&': '4613020110213213041636 4643', '+': '2125 0343', '#': '1016 3036 0242 0444',
};

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function wrap(title, max) {
  const lines = [''];
  for (const word of title.toUpperCase().split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + word).length > max) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines;
}

export function card(base, title, ink) {
  const { w, h, data } = decodePng(base);
  const out = Buffer.from(data);
  const bg = data.subarray(0, 4), color = rgb(ink);
  for (let y = 320; y < 600; y++) for (let x = 0; x < w; x++) bg.copy(out, (y * w + x) * 4);
  let unit = 13, lines = wrap(title, 17);
  for (const [u, max] of [[10, 22], [8, 28], [6, 37]]) if (lines.length > (unit === 13 ? 2 : 3) || lines.some((l) => l.length * unit * 6 > 1020)) { unit = u; lines = wrap(title, max); }
  const r = unit * 0.55;
  lines.forEach((line, row) => [...line].forEach((ch, col) => {
    for (const stroke of (G[ch] || '').trim().split(' ')) {
      const p = (stroke.match(/\d\d/g) || []).map((d) => [90 + col * unit * 6 + d[0] * unit, 350 + row * unit * 9 + d[1] * unit]);
      for (let i = 1; i < p.length; i++) {
        const [[ax, ay], [bx, by]] = [p[i - 1], p[i]];
        for (let y = Math.floor(Math.min(ay, by) - r - 1); y <= Math.max(ay, by) + r + 1; y++) for (let x = Math.floor(Math.min(ax, bx) - r - 1); x <= Math.max(ax, bx) + r + 1; x++) {
          const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          const a = Math.max(0, Math.min(1, r + 0.5 - Math.sqrt((x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2)));
          const at = (y * w + x) * 4;
          // the strongest coverage wins, so joints are not drawn twice
          for (let k = 0; a && k < 3; k++) out[at + k] = Math.round(Math.max(Math.min(bg[k], color[k]), Math.min(Math.max(bg[k], color[k]), color[k] > bg[k] ? Math.max(out[at + k], bg[k] + (color[k] - bg[k]) * a) : Math.min(out[at + k], bg[k] + (color[k] - bg[k]) * a))));
        }
      }
    }
  }));
  return encodePng(w, h, out);
}
