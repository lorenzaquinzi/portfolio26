// Dolls em pixel art, estilo anos 2000. As formas são vetores pintados pixel a pixel,
// sem suavização, com contorno escuro e sombra pontilhada. Centro do corpo em x=55, pés em y=192.
const W = 120, H = 216, OX = 5, OY = 20, INK = '#1c0f24';
export const U = 2.5, DOLL_W = W * U, DOLL_H = H * U, CX = (55 + OX) * U, FEET = (192 + OY) * U;

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const lum = h => { const [r, g, b] = hex(h); return r * .3 + g * .59 + b * .11; };
const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
const cx = cv.getContext('2d', { willReadFrequently: true });
const small = Object.assign(document.createElement('canvas'), { width: W, height: H });
const big = Object.assign(document.createElement('canvas'), { width: W * 2, height: H * 2 });

let buf, wide = 1;
const wx = (x, y) => wide === 1 ? x : 55 + (x - 55) * (1 + (wide - 1) * Math.max(0, Math.min(1, (y - 45) / 10)));
function dot(x, y, c) {
  x += OX; y += OY;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const [r, g, b] = hex(c), i = (y * W + x) * 4;
  buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255;
}
// Pinta uma forma (só coordenadas absolutas). w = traço em vez de preenchimento.
function part(d, c, { w = 0, dash = 0, out, flat, pat } = {}) {
  if (wide !== 1) d = d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${wx(+x, +y).toFixed(2)} ${y}`);
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number), pad = w / 2 + 2;
  let x0 = 1e3, y0 = 1e3, x1 = -1e3, y1 = -1e3;
  for (let i = 0; i < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
  x0 = Math.max(0, Math.floor(x0 + OX - pad)); y0 = Math.max(0, Math.floor(y0 + OY - pad));
  x1 = Math.min(W, Math.ceil(x1 + OX + pad)); y1 = Math.min(H, Math.ceil(y1 + OY + pad));
  const bw = x1 - x0, bh = y1 - y0;
  if (bw <= 0 || bh <= 0) return;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(x0, y0, bw, bh); cx.translate(OX, OY);
  const p = new Path2D(d);
  if (w) { cx.lineWidth = w; cx.lineCap = dash ? 'butt' : 'round'; cx.lineJoin = 'round'; cx.setLineDash(dash ? [dash, 999] : []); cx.stroke(p); } else cx.fill(p);
  const data = cx.getImageData(x0, y0, bw, bh).data;
  const m = (x, y) => x >= 0 && y >= 0 && x < bw && y < bh && data[(y * bw + x) * 4 + 3] > 127;
  const edge = out ?? mix(c, INK, lum(c) > 200 ? .6 : .68), sh = mix(c, '#4a1a70', .26), li = mix(c, '#ffffff', .38);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    if (!m(x, y)) continue;
    const X = x + x0 - OX, Y = y + y0 - OY;
    let k = c;
    if (edge && !(m(x - 1, y) && m(x + 1, y) && m(x, y - 1) && m(x, y + 1))) k = edge;
    else {
      const o = pat?.(X, Y);
      if (o) k = o;
      else if (!flat) {
        if (!m(x + 2, y) || (!w && !m(x + 3, y)) || !m(x, y + 2)) k = sh;
        else if (!w && !m(x + 5, y) && (X + Y) & 1) k = sh;
        else if (!m(x - 2, y)) k = li;
      }
    }
    dot(X, Y, k);
  }
}
const line = (d, c, w = 1) => part(d, c, { w, out: false, flat: 1 });
function sprite(rows, x, y, map, flip) {
  if (wide !== 1) x = Math.round(wx(x + rows[0].length / 2, y) - rows[0].length / 2);
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (map[ch]) dot(x + (flip ? r.length - 1 - i : i), y + j, map[ch]); }));
}
const circ = (x, y, r) => { const k = r * .5523; return `M${x - r} ${y}C${x - r} ${y - k} ${x - k} ${y - r} ${x} ${y - r}C${x + k} ${y - r} ${x + r} ${y - k} ${x + r} ${y}C${x + r} ${y + k} ${x + k} ${y + r} ${x} ${y + r}C${x - k} ${y + r} ${x - r} ${y + k} ${x - r} ${y}Z`; };
const puffs = l => l.map(p => circ(...p)).join('');
// espelha um caminho em torno de x=55
const flip = d => { let i = 0; return d.replace(/-?\d+(\.\d+)?/g, n => (i++ % 2 ? n : 110 - n)); };
const both = (d, c, o) => { part(d, c, o); part(flip(d), c, o); };

export const SKIN = ['#ffe3cf', '#f8c9a4', '#e8a878', '#c98350', '#985a34', '#613722', '#fff0e4', '#f0b98d', '#d9966a', '#b06c40', '#7a4527', '#472616'];
export const HAIR_COLORS = ['#2b1d2b', '#6b3a22', '#b3562a', '#ffd95e', '#f7efc4', '#c9c6d6', '#ff5fb4', '#4a7dff', '#9b4dff', '#5d565f', '#96643c', '#e3202f', '#ff8a3c', '#2fae7a', '#43c6f0', '#ffb3d9', '#ffffff', '#7a1f3d'];
export const COLORS = ['#ff4fa8', '#e3202f', '#ff8a1f', '#ffe03a', '#2fae4e', '#43c6f0', '#2b4fd0', '#8a3fd6', '#ffffff', '#2e2833', '#ffb3d9', '#b4ecd0', '#c9b3ff', '#7a1f3d', '#8a5a34', '#8f8a99', '#f0dfba', '#14706f'];
const IRIS = ['#5b3417', '#2f8f4a', '#2f7fe0', '#8a4fe0', '#7d8794', '#c98a2a', '#ff5fb4', '#e3202f', '#17c0b0'];

/* ---------- cabelo: [nome, atrás, frente] ---------- */
const PULLED = 'M41 26C39 9 46 4 55 4C64 4 71 9 69 26C66 17 61 11 53 11C47 13 44 18 41 26Z';
const SWOOP = 'M47 6C57 1 71 5 70 24L71 44L67 41C67 29 62 19 51 11C46 17 44 27 43 41L39 44C37 25 39 10 47 6Z';
const LONG = 'M40 22C38 1 72 1 70 22L75 76L64 79L61 46L49 46L46 79L35 76Z';
const WAVY = 'M40 22C38 1 72 1 70 22C77 32 70 40 76 50C81 60 73 68 76 78C70 84 65 80 62 76L61 46L49 46L48 76C45 80 40 84 34 78C37 68 29 60 34 50C40 40 33 32 40 22Z';
const shine = c => { const l = mix(c, '#ffffff', .5), s = mix(c, INK, .4); line('M46 9C50 7 54 6 59 7', l); line('M44 14C46 11 48 10 50 9', l); line('M66 14C68 18 68 24 68 32', s); };
const strands = c => { const s = mix(c, INK, .35), l = mix(c, '#ffffff', .4); line('M39 50L38 74M43 52L42 76M67 52L69 76', s); line('M41 48L40 72M70 50L72 70', l); };
const front = (d, c) => { part(d, c); shine(c); };
const HAIR = [
  ['Sem cabelo'],
  ['Espetado', null, c => { part('M41 25L38 14L43 13L42 5L49 8L53 0L58 7L65 2L65 9L72 10L69 25C67 18 63 15 55 16C47 15 44 18 41 25Z', c); shine(c); }],
  ['Curtinho', null, c => front('M41 26C36 9 47 3 56 3C67 3 73 10 69 26C68 19 65 16 61 14C54 18 48 16 45 15C43 18 42 21 41 26Z', c)],
  ['Raspado', null, c => part('M42 22C41 11 47 8 55 8C63 8 69 11 68 22C66 16 62 14 55 14C48 14 44 16 42 22Z', c, { pat: (x, y) => (x + y) & 1 ? mix(c, '#ffffff', .18) : null })],
  ['Lisão', c => { part(LONG, c); strands(c); }, c => front(SWOOP, c)],
  ['Lisão com mechas', c => { part(LONG, c); strands(c); }, c => { front(SWOOP, c); const m = lum(c) > 150 ? '#ff5fb4' : '#ffe27a'; line('M43 12C41 20 40 30 40 42M67 13C69 22 69 32 69 42', m, 2); line('M40 50L39 74M70 50L71 74', m, 2); }],
  ['Ondulado', c => { part(WAVY, c); strands(c); }, c => front(SWOOP, c)],
  ['Rabo alto', c => part('M57 6C62 -10 82 -6 82 14C83 32 79 44 71 52C75 36 72 22 64 13Z', c), c => { front(PULLED, c); part(circ(64, 3, 4), '#ff4fa8'); line('M41 24L40 40', c, 2); }],
  ['Coque com fios', c => part(puffs([[49, 1, 7], [60, 0, 7], [55, -4, 7]]), c), c => { front(PULLED, c); line('M42 20C40 28 40 34 42 42M68 20C70 28 70 34 68 42', mix(c, INK, .3), 3); line('M42 20C40 28 40 34 42 42M68 20C70 28 70 34 68 42', c); }],
  ['Maria-chiquinha', c => both('M43 9C32 -4 24 8 26 24C26 36 28 46 33 54C37 44 35 28 42 18Z', c), c => { front('M41 26C39 9 46 4 55 4C64 4 71 9 69 26C67 17 62 12 55 7C48 12 43 17 41 26Z', c); both(circ(41, 11, 3), '#ff4fa8'); }],
  ['Tranças', c => { for (const [a, b] of [[41, 34], [44, 39], [47, 44], [69, 76], [66, 71], [63, 66]]) part(`M${a} 14L${b} 82`, c, { w: 5, pat: (x, y) => y % 4 === 0 ? mix(c, INK, .5) : null }); }, c => { front('M41 30C37 8 46 3 55 3C64 3 73 8 69 30C68 20 63 14 55 8C47 14 42 20 41 30Z', c); line('M45 13L42 22M50 9L46 15M65 13L68 22M60 9L64 15', mix(c, INK, .5)); }],
  ['Cacheado', c => part(puffs([[40, 18, 8], [36, 30, 8], [35, 43, 8], [36, 56, 8], [42, 64, 6], [70, 18, 8], [74, 30, 8], [75, 43, 8], [74, 56, 8], [68, 64, 6], [55, 6, 9], [46, 9, 9], [64, 9, 9]]), c, { pat: (x, y) => (x * 3 + y * 2) % 11 === 0 ? mix(c, '#ffffff', .4) : (x * 2 + y * 5) % 13 === 0 ? mix(c, INK, .4) : null }), c => part(puffs([[43, 16, 5], [49, 11, 5], [56, 9, 5], [62, 11, 5], [67, 16, 5]]), c)],
  ['Black power', c => part(puffs([[55, 10, 20], [38, 20, 12], [72, 20, 12], [42, 6, 12], [68, 6, 12], [40, 32, 8], [70, 32, 8]]), c, { pat: (x, y) => ((x + 40) * (x + 7) * 3 + (y + 40) * (y + 3) * 5 + x * y) % 13 === 0 ? mix(c, '#ffffff', .25) : null }), c => part(puffs([[44, 15, 4], [50, 12, 4], [56, 11, 4], [62, 12, 4], [66, 15, 4]]), c)],
  ['Chanel com franja', c => part('M40 22C37 1 73 1 70 22L73 48L63 49L61 44L49 44L47 49L37 48Z', c), c => { front('M41 25C38 7 46 3 55 3C64 3 72 7 69 25C67 22 66 20 66 18C60 20 50 20 44 18C44 20 43 22 41 25Z', c); both('M42 18L42 42L38 45L39 20Z', c); }],
  ['Cachinho curto', null, c => {
    both('M41 29L40 18L46 12L47 17C44 20 43 24 43 29Z', mix(c, INK, .3));
    part(puffs([[43, 14, 5], [46, 7, 5], [52, 3, 5], [59, 3, 5], [65, 7, 5], [68, 14, 5], [55, 9, 7], [49, 12, 5], [57, 13, 4], [63, 13, 4]]), c);
    // cada cacho: um arquinho claro com miolo escuro
    const l = mix(c, '#ffffff', .55), d = mix(c, INK, .55);
    for (const [x, y] of [[42, 13], [47, 6], [53, 2], [60, 4], [65, 8], [67, 15], [48, 12], [54, 8], [60, 10], [57, 14]]) sprite(['.ll.', 'l..l', 'l.d.', '.dd.'], x - 1, y - 1, { l, d }, x % 2);
  }],
  ['Pontas loiras', null, c => {
    part('M41 25L40 14L44 11L44 4L50 7L53 0L58 6L64 1L66 8L70 12L69 25C67 18 63 15 55 15C47 15 44 18 41 25Z', c);
    part('M44 10L44 4L50 7L53 0L58 6L64 1L66 9C60 11 50 11 44 10Z', '#ffe27a', { out: '#b8862a' });
  }],
  ['Franja de lado', null, c => { front('M40 32C36 8 46 2 57 2C68 2 73 10 70 32L67 30C67 22 66 18 63 14C58 21 50 26 43 28Z', c); line('M52 6C50 14 47 20 43 25M60 5C58 12 54 18 49 23', mix(c, '#ffffff', .35)); }],
  ['Tigelinha', null, c => { front('M40 32C36 8 45 3 55 3C65 3 74 8 70 32L66 31C67 22 62 15 55 8C48 15 43 22 44 31Z', c); }],
  ['Moicano', null, c => { part('M42 22C41 11 47 8 55 8C63 8 69 11 68 22C66 16 62 14 55 14C48 14 44 16 42 22Z', mix(c, '#ffffff', .15), { pat: (x, y) => (x + y) & 1 ? mix(c, INK, .25) : null }); part('M49 16L47 4L50 -2L50 -10L54 -6L57 -13L59 -6L63 -8L62 0L64 5L61 16C57 13 53 13 49 16Z', c); line('M53 12L52 -3M58 12L59 -4', mix(c, '#ffffff', .45)); }],
  ['Mullet', c => { part('M41 22L69 22L73 50L70 60L66 54L63 62L59 55L55 61L51 55L47 62L44 54L40 60L37 50Z', c); strands(c); }, c => front('M41 27C36 9 47 2 56 2C67 2 74 10 69 27L66 20L62 14L58 19L54 14L50 19L46 15Z', c)],
  ['Dreads', c => { for (const [a, b, y] of [[41, 33, 66], [44, 38, 78], [48, 43, 84], [69, 77, 66], [66, 72, 78], [62, 67, 84]]) part(`M${a} 14L${b} ${y}`, c, { w: 6, pat: (X, Y) => Y % 6 === 0 ? mix(c, INK, .4) : (X + Y) % 5 === 0 ? mix(c, '#ffffff', .25) : null }); line('M37 60L40 60M70 60L73 60', '#ffe03a', 2); }, c => { front('M41 28C37 8 46 2 55 2C64 2 73 8 69 28C67 18 62 13 55 9C48 13 43 18 41 28Z', c); line('M47 5L43 16M52 3L48 10M58 3L62 10M63 5L67 16', mix(c, INK, .45)); }],
  ['Dois coques', c => both(circ(41, 3, 8), c), c => { front('M41 26C39 9 46 4 55 4C64 4 71 9 69 26C67 17 62 12 55 7C48 12 43 17 41 26Z', c); for (const f of [d => d, flip]) line(f('M37 3C38 -2 44 -2 45 3C44 7 40 7 40 4'), mix(c, INK, .4)); line('M42 20L41 40M68 20L69 40', c, 2); }],
  ['Meio preso', c => { part(LONG, c); strands(c); part(circ(55, -3, 7), c); }, c => { front(PULLED, c); part('M50 3L60 3L59 6L51 6Z', '#ff4fa8'); line('M50 -5C53 -8 58 -7 59 -3', mix(c, '#ffffff', .4)); }],
  ['Trança de lado', null, c => { front('M41 30C37 8 46 2 56 3C67 4 72 10 69 30C68 20 63 13 52 10C47 15 43 21 41 30Z', c); part('M66 26C71 32 71 40 68 46L62 46C64 38 65 32 66 26Z', c); for (let y = 46; y < 78; y += 6) part(puffs([[63, y, 3.6], [67, y + 2, 3.6]]), c); part('M62 80L68 80L67 89L65 86L63 89Z', c); line('M62 80L68 80', '#43c6f0', 2); }],
  ['Pixie', null, c => { front('M42 32L40 22C37 7 47 2 56 2C68 2 73 10 69 28L67 33L66 22C61 21 56 17 53 12C51 18 47 22 43 23Z', c); line('M54 5C53 9 51 13 47 17M59 6C61 11 63 15 66 17', mix(c, '#ffffff', .4)); }],
  ['Franja emo', c => part('M41 20L69 20L72 48L67 45L65 54L61 46L49 46L45 54L43 45L38 48Z', c), c => { front('M40 36C35 8 45 1 56 1C68 1 74 9 70 32L68 24L65 14C62 24 56 31 44 35Z', c); line('M60 5C57 15 51 24 43 30', '#ff4fa8', 2); }],
  ['Topete', null, c => { part('M42 23C41 12 46 9 55 9C64 9 69 12 68 23C66 17 62 14 55 14C48 14 44 17 42 23Z', c, { pat: (x, y) => (x + y) & 1 ? mix(c, '#ffffff', .18) : null }); part('M44 14C41 4 46 -5 58 -5C68 -5 72 2 67 13C62 10 50 10 44 14Z', c); line('M48 6C49 0 54 -2 60 -2M53 7C54 3 58 1 63 2', mix(c, '#ffffff', .45)); }],
  ['Afro puffs', c => both(puffs([[36, 6, 9], [31, 0, 6], [40, -2, 6], [30, 10, 6]]), c, { pat: (x, y) => ((x + 40) * 7 + (y + 40) * 11 + x * y) % 9 === 0 ? mix(c, '#ffffff', .3) : null }), c => { front('M41 26C39 9 46 4 55 4C64 4 71 9 69 26C67 17 62 12 55 7C48 12 43 17 41 26Z', c); both(circ(42, 10, 2.5), '#ffe03a'); }],
  ['Pontas viradas', c => { part('M40 22C38 1 72 1 70 22L71 46C72 53 78 54 81 50C81 60 72 64 65 57L61 46L49 46L45 57C38 64 29 60 29 50C32 54 38 53 39 46Z', c); line('M40 30L41 50M70 30L69 50', mix(c, INK, .35)); }, c => { front(SWOOP, c); line('M44 14C42 22 42 30 42 40M67 15C69 22 69 30 69 40', mix(c, '#ffffff', .55), 2); }],
  ['Coque samurai', c => part(circ(55, 0, 6), c), c => { front(PULLED, c); part('M51 4L59 4L58 7L52 7Z', INK, { flat: 1 }); line('M46 8L43 17M50 6L47 11M64 8L67 17M60 6L63 11', mix(c, INK, .35)); }],
  ['Cacheado com franja', c => part(puffs([[39, 22, 8], [37, 34, 8], [40, 46, 7], [71, 22, 8], [73, 34, 8], [70, 46, 7], [55, 5, 10], [45, 9, 9], [65, 9, 9]]), c, { pat: (x, y) => (x * 3 + y * 2) % 11 === 0 ? mix(c, '#ffffff', .4) : null }), c => { part(puffs([[43, 17, 5], [48, 14, 5], [54, 13, 5], [60, 13, 5], [66, 16, 5]]), c); for (const [x, y] of [[43, 16], [49, 13], [55, 12], [61, 13], [66, 16]]) sprite(['.l.', 'l.l', '.d.'], x - 1, y - 1, { l: mix(c, '#ffffff', .5), d: mix(c, INK, .4) }); }],
];

/* ---------- rosto (desenhado pixel a pixel) ---------- */
const EYES = [
  ['Delineado', ['.kkkkk.', 'kkwiikk', '.kwikk.', '..ddd..']],
  ['Com sombra', ['..sss..', 'sssssss', 'kkkkkkk', 'kkwiikk', '.kwikk.', '..ddd..']],
  ['Cílios', ['k.k....', '.kkkkk.', 'kkwiikk', 'k.wiik.', '..wii..', '...dd..']],
  ['Piscada', null],
  ['Feliz', ['.......', '..kkk..', '.kk.kk.', 'kk...kk']],
  ['Olhar 43', ['ddddddd', 'kkkkkkk', '.kwiik.', '..ddd..']],
  ['Natural', ['.kkkkk.', 'kwwiiw.', '.wwiiw.', '..ddd..']],
  ['Sem maquiagem', ['.kkkkk.', '..wiw..', '..wiw..', '.......']],
  ['Gatinho', ['k......', 'kkkkkkk', '.kwiikk', '..wiik.', '..ddd..']],
  ['Glitter', ['.y.w.y.', 'yyyyyyy', 'kkkkkkk', 'kkwiikk', '.kwikk.', '..ddd..']],
  ['Olhão', ['.kkkkk.', 'kwwwwwk', 'kwwiiwk', 'kwwiiwk', '.kkkkk.']],
  ['Dormindo', ['k.....k', '.kkkkk.', '.k.k.k.']],
  ['Coração', ['.rr.rr.', 'rrwrrrr', '.rrrrr.', '..rrr..', '...r...']],
  ['Estrela', ['...y...', '..yyy..', 'yyyyyyy', '.yyyyy.', '.yy.yy.']],
];
const MOUTHS = [
  ['Sorrisinho', ['l.....l', '.LLLLL.', '..lll..']],
  ['Gloss', ['.LL.LL.', 'LLLwLLL', '.lLwLl.', '..lll..']],
  ['Risada', ['kkkkkkkkk', 'kwwwwwwwk', '.kwwwwwk.', '..kLLLk..', '...kkk...']],
  ['De lado', ['.......l', '.LLLLLL.', '..lll...']],
  ['Língua', ['lLLLLLl', '..kpk..', '..ppp..', '..ppp..']],
  ['Sério', ['.dddd.']],
  ['Batom vermelho', ['.rr.rr.', 'rrrwrrr', '.rrrrr.', '..rrr..']],
  ['Batom escuro', ['.bb.bb.', 'bbbwbbb', '.bbbbb.', '..bbb..']],
  ['Beijinho', ['.L.L.', 'LLwLL', '.LLL.', '..l..']],
  ['Surpresa', ['.kkk.', 'kpppk', 'kpppk', '.kkk.']],
  ['Aparelho', ['kkkkkkkkk', 'kwwwwwwwk', 'kcwcwcwck', '.kwwwwwk.', '..kkkkk..']],
  ['Piercing', ['l.....l', '.LLLLL.', '..lsl..', '..s.s..', '...s...']],
];
const BEARDS = [
  ['Sem barba'],
  ['Bigode', c => sprite(['..cc.cc..', '.ccccccc.', 'cc.....cc'], 51, 33, { c }) ],
  ['Barba', c => { part('M42 26L45 32C49 35 51 33 55 33C59 33 61 35 65 32L68 26C69 38 62 46 55 46C48 46 41 38 42 26Z', c); part('M50 36L60 36L58 40L52 40Z', mix(c, '#ffffff', .1), { out: false, flat: 1 }); }],
  ['Cavanhaque', c => part('M52 40L58 40L57 46L53 46Z', c)],
  ['Por fazer', (c, skin) => part('M43 28L46 33C50 34 60 34 64 33L67 28C67 37 61 43 55 43C49 43 43 37 43 28Z', mix(skin, c, .22), { out: false, flat: 1, pat: (x, y) => (x + y) & 1 ? mix(skin, c, .5) : null })],
  ['Barbão', c => { part('M42 26L45 32C49 35 51 33 55 33C59 33 61 35 65 32L68 26C70 40 65 50 60 56L55 60L50 56C45 50 40 40 42 26Z', c); part('M50 36L60 36L58 40L52 40Z', mix(c, '#ffffff', .1), { out: false, flat: 1 }); line('M50 46L52 54M60 46L58 54', mix(c, INK, .35)); }],
  ['Bigodão', c => sprite(['..ccc.ccc..', '.ccccccccc.', 'ccc.....ccc', 'cc.......cc', 'cc.......cc'], 50, 32, { c })],
  ['Costeletas', c => both('M42 21L45 21L46 34L42 32Z', c)],
];
const GLASSES = [
  ['Sem óculos'],
  ['Lente rosa', () => tinted('#ff6fc0')], ['Lente azul', () => tinted('#5fb8ff')],
  ['De grau', () => { sprite(['kkkkkkkkk', 'k.......k', 'k.......k', 'k.......k', 'kkkkkkkkk'], 44, 23, { k: INK }); sprite(['kkkkkkkkk', 'k.......k', 'k.......k', 'k.......k', 'kkkkkkkkk'], 57, 23, { k: INK }); line('M53 24L57 24', INK, 1); }],
  ['Escuro', () => { sprite(['kkkkkkkkkk', 'kkwwkkkkkk', 'kwkkkkkkkk', '.kkkkkkkk.', '..kkkkkk..'], 43, 23, { k: INK, w: '#8f7fb0' }); sprite(['kkkkkkkkkk', 'kkwwkkkkkk', 'kwkkkkkkkk', '.kkkkkkkk.', '..kkkkkk..'], 57, 23, { k: INK, w: '#8f7fb0' }); line('M52 24L58 24', INK, 2); }],
  ['Transparente', () => { const m = { k: '#a8894f', c: '#f7ecc8', w: '#ffffff' }, rows = ['.kccccck.', 'kw.....ck', 'c.......c', 'c.......c', 'kc.....ck', '.kccccck.']; sprite(rows, 44, 23, m); sprite(rows, 57, 23, m); line('M53 25L57 25', m.k); dot(43, 24, m.k); dot(66, 24, m.k); }],
  ['Redondo', () => { pair(['..kkkkk..', '.k.....k.', 'k.......k', 'k.......k', '.k.....k.', '..kkkkk..'], { k: '#8a5a34' }); line('M53 25L57 25', '#8a5a34'); }],
  ['Gatinho', () => { pair(['kk.......', 'kkkkkkkkk', '.k.....kk', '.k.....k.', '..kkkkk..'], { k: '#c2185b' }, 22); line('M53 23L57 23', '#c2185b'); }],
  ['Coração', () => { pair(['.kk...kk.', 'krrk.krrk', 'krwrkrrrk', '.krrrrrk.', '..krrrk..', '...kkk...'], { k: '#8f1240', r: '#ff4f8f', w: '#ffffff' }, 22); line('M53 24L57 24', '#8f1240'); }],
  ['Aviador', () => { pair(['kkkkkkkkk', 'kcwccccck', 'kwcccccck', 'kccccccck', '.kcccckk.', '..kkkk...'], { k: '#c99a2e', c: '#6b5a4a', w: '#d8c4a0' }); line('M52 23L58 23', '#c99a2e'); }],
  ['Juliet', () => part('M42 22L68 22L67 28C63 32 58 31 55 27C52 31 47 32 43 28Z', '#ff8a1f', { out: INK, pat: (x, y) => y < 25 ? '#ffe03a' : y > 27 ? '#e3202f' : null })],
  ['Lente amarela', () => tinted('#ffd23a')], ['Lente verde', () => tinted('#4fc878')],
  ['Estrela', () => { pair(['....k....', '...kyk...', 'kkkyyykkk', 'kyywyyyyk', '.kyyyyyk.', '.kyykyyk.', '.kkk.kkk.'], { k: '#a8701a', y: '#ffd23a', w: '#ffffff' }, 21); line('M53 24L57 24', '#a8701a'); }],
];
function pair(rows, map, y = 23) { sprite(rows, 44, y, map); sprite(rows, 57, y, map, true); }
function tinted(c) {
  const map = { k: mix(c, INK, .55), c, w: '#ffffff' }, r = ['.kkkkkkk.', 'kcwccccck', 'kwcccccck', 'kccccccck', '.kkkkkkk.'];
  sprite(r, 44, 23, map); sprite(r, 57, 23, map); line('M53 25L57 25', map.k, 1);
}
const HATS = [
  ['Nada'],
  ['Chapéu de festa', c => { part('M44 10C50 14 60 14 66 10L56 -17Z', c, { pat: (x, y) => (x + y * 2) % 9 < 2 ? '#ffffff' : null }); part(circ(56, -16, 3), '#ffe03a'); }],
  ['Boné', c => { part('M40 17C38 2 47 -2 56 -2C66 -2 72 4 70 17C60 13 50 13 40 17Z', c); part('M47 14L50 1C54 -1 58 -1 61 1L64 14C58 12 52 12 47 14Z', '#ffffff'); part('M54 13C64 11 78 13 80 19C72 22 62 20 54 18Z', c); }],
  ['Bucket', c => { part('M43 9C43 -2 48 -3 55 -3C62 -3 67 -2 67 9Z', c); part('M43 7L67 7L75 18C62 14 48 14 35 18Z', c); }],
  ['Tiara de princesa', () => { part('M44 10L43 -1L49 5L55 -5L61 5L67 -1L66 10C60 7 50 7 44 10Z', '#ffe9a0'); part(circ(55, 3, 2), '#ff4fa8'); }],
  ['Bandana', c => part('M41 18C39 4 47 1 55 1C63 1 71 4 69 18C62 11 48 11 41 18Z', c, { pat: (x, y) => x % 5 === 0 && y % 4 === 0 ? '#ffffff' : null })],
  ['Presilhas', () => { for (const [x, y, c] of [[44, 13, '#ff4fa8'], [47, 9, '#43c6f0'], [64, 11, '#ffe03a']]) { part(circ(x, y, 2.6), c); dot(x, y, '#ffffff'); } }],
  ['Chapéu de cowboy', c => { part('M43 9C41 -5 46 -9 51 -6C53 -5 57 -5 59 -6C64 -9 69 -5 67 9Z', c); line('M44 6L66 6', mix(c, INK, .5), 3); part('M29 3C36 9 46 8 55 8C64 8 74 9 81 3C79 14 67 16 55 16C43 16 31 14 29 3Z', c); }],
  ['Gorro', c => { part(circ(55, -7, 4), '#ffffff'); part('M41 14C39 -2 47 -5 55 -5C63 -5 71 -2 69 14Z', c, { pat: x => x % 4 === 0 ? mix(c, INK, .25) : null }); part('M40 10L70 10L70 18C62 15 48 15 40 18Z', mix(c, '#ffffff', .25)); }],
  ['Boina', c => { part('M39 13C33 4 43 -6 58 -5C72 -4 79 4 71 10C62 8 48 9 39 13Z', c); line('M57 -5L58 -8', mix(c, INK, .4), 2); }],
  ['Flor', c => { part(puffs([[65, 6, 3.5], [70, 10, 3.5], [68, 16, 3.5], [62, 16, 3.5], [60, 10, 3.5]]), c); part(circ(65, 11, 2.5), '#ffe03a'); }],
  ['Fone de ouvido', c => { part('M41 24C37 0 73 0 69 24', c, { w: 4 }); both('M37 19L43 19L43 32L37 32Z', c); both('M42 20L44 20L44 31L42 31Z', INK, { flat: 1 }); }],
  ['Orelhas de gato', c => { both('M42 13L40 -5L52 5Z', c); both('M44 8L43 0L48 5Z', '#ffb3d9', { out: false, flat: 1 }); part('M42 14C46 5 64 5 68 14', c, { w: 2, flat: 1 }); }],
  ['Faixa esportiva', c => { part('M41 20C47 14 63 14 69 20L69 13C63 7 47 7 41 13Z', c); line('M42 16C48 11 62 11 68 16', contrast(c)); }],
  ['Laço', c => { part('M55 2L42 -6L43 9Z', c); part('M55 2L68 -6L67 9Z', c); part(circ(55, 2, 3), mix(c, '#ffffff', .3)); }],
  ['Boné para trás', c => { part('M40 19C38 2 47 -2 55 -2C63 -2 72 2 70 19C62 14 48 14 40 19Z', c); line('M55 -1L55 7', mix(c, INK, .4)); line('M47 15C48 7 62 7 63 15', contrast(c), 2); }],
  ['Coroa', () => { part('M42 11L39 -6L48 2L55 -9L62 2L71 -6L68 11C60 8 50 8 42 11Z', '#ffd23a'); for (const [x, c] of [[48, '#e3202f'], [55, '#43c6f0'], [62, '#2fae4e']]) part(circ(x, 6, 1.8), c); }],
  ['Chifrinhos', () => both('M43 10C38 4 38 -3 42 -8C43 -2 47 2 51 5Z', '#e3202f')],
  ['Auréola', () => part('M41 -9C41 -14 69 -14 69 -9C69 -4 41 -4 41 -9Z', '#ffe03a', { w: 3 })],
];

/* ---------- roupas ---------- */
const DENIM = '#3f63a8';
const heart = ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'], star = ['...s...', '..sss..', 'sssssss', '.sssss.', '.ss.ss.'];
const contrast = c => lum(c) > 150 ? '#ff2f92' : '#ffffff';
const tee = (g, hem) => `M50 47L${g.s} 49L${g.s - 1} 58L${g.b} 60L${g.w} ${hem}C52 ${hem + 2} 58 ${hem + 2} ${110 - g.w} ${hem}L${110 - g.b} 60L${111 - g.s} 58L${110 - g.s} 49L60 47C58 52 52 52 50 47Z`;
const long = g => tee(g, 100).replaceAll(`${g.w} 100`, `${g.h - 2} 101`).replaceAll(`${110 - g.w} 100`, `${112 - g.h} 101`);
const TOPS = [
  { n: 'Baby look coração', sl: 9, d: (c, g) => { part(tee(g, 78), c); sprite(heart, 53, 60, { r: contrast(c) }); } },
  { n: 'Tomara que caia', d: (c, g) => { part(`M${g.b} 57C50 60 60 60 ${110 - g.b} 57L${110 - g.w} 78L${g.w} 78Z`, c); line(`M${g.b + 2} 60C50 62 60 62 ${108 - g.b} 60`, mix(c, '#ffffff', .5)); } },
  { n: 'Frente única', d: (c, g) => { part(`M52 47L58 47L${110 - g.b} 62L${110 - g.w} 80L55 86L${g.w} 80L${g.b} 62Z`, c, { pat: (x, y) => (x * 5 + y * 3) % 17 === 0 ? '#ffffff' : null }); } },
  { n: 'Regatinha', d: (c, g) => { part(`M48 48L50 48L52 56L58 56L60 48L62 48L${110 - g.b} 60L${110 - g.w} 82L${g.w} 82L${g.b} 60Z`, c); sprite(star, 52, 63, { s: contrast(c) }); } },
  { n: 'Ciganinha', sl: 12, off: 1, d: (c, g) => { part(`M${g.s - 1} 55C48 58 62 58 ${111 - g.s} 55L${110 - g.b} 64L${110 - g.w} 76L${g.w} 76L${g.b} 64Z`, c); line(`M${g.s + 1} 60C48 63 62 63 ${109 - g.s} 60`, mix(c, INK, .35)); } },
  { n: 'Time 06', sl: 14, trim: 1, d: (c, g) => { part(tee(g, 80), '#ffffff'); line('M50 48C52 53 58 53 60 48', c, 2); sprite(['ccc.ccc', 'c.c.c..', 'c.c.ccc', 'c.c.c.c', 'ccc.ccc'], 52, 61, { c }); } },
  { n: 'Camisetão', sl: 17, d: (c, g) => { part(long(g), c); sprite(star, 52, 62, { s: contrast(c) }); } },
  { n: 'Moletom com zíper', sl: 99, d: (c, g) => { part(tee(g, 90), c); part('M47 47C46 53 50 55 55 56C60 55 64 53 63 47L59 45L51 45Z', c); line('M55 56L55 90', '#f0e8ff'); line(`M${g.w + 2} 80L51 76M${108 - g.w} 80L59 76`, mix(c, INK, .45)); } },
  { n: 'Xadrez aberta', sl: 99, d: (c, g) => { part(tee(g, 84), '#ffffff'); const p = (x, y) => x % 5 === 0 ? mix(c, INK, .45) : y % 5 === 0 ? mix(c, '#ffffff', .45) : null; both(`M50 47L${g.s} 49L${g.s - 1} 58L${g.b} 60L${g.h - 1} 98L50 98L51 60Z`, c, { pat: p }); } },
  { n: 'Casacão', sl: 99, over: 1, d: (c, g) => { both(`M50 46L${g.s - 1} 49L${g.b} 64L${g.w - 1} 80L${g.h - 5} 166L49 166L51 80L52 56Z`, c); part('M48 47L52 56L52 68L45 56Z', mix(c, '#ffffff', .2)); part('M62 47L58 56L58 68L65 56Z', mix(c, '#ffffff', .2)); }, under: '#ff4fa8' },
  { n: 'Vestidinho', dress: 1, d: (c, g) => { part(`M48 48L50 48L52 56L58 56L60 48L62 48L${110 - g.b} 60L${110 - g.w} 78L${112 - g.h} 98L72 126C62 130 48 130 38 126L${g.h - 2} 98L${g.w} 78L${g.b} 60Z`, c, { pat: (x, y) => x % 7 === 3 && y % 7 === 2 ? contrast(c) : null }); line('M40 123C50 127 60 127 70 123', mix(c, '#ffffff', .55), 2); } },
  { n: 'Gola alta sem manga', d: (c, g) => { const rib = mix(c, '#ffffff', .13); part(`M50 45L60 45L61 48L${108 - g.s} 50L${110 - g.b} 62L${110 - g.w} 78L${111 - g.h} 94C60 96 50 96 ${g.h - 1} 94L${g.w} 78L${g.b} 62L${g.s + 2} 50L49 48Z`, c, { pat: x => x % 3 === 0 ? rib : null }); part('M50 42L60 42L61 47C58 49 52 49 49 47Z', c, { pat: x => x % 2 ? rib : null }); } },
  { n: 'Polo listrada', sl: 14, d: (c, g) => { const w = lum(c) > 220 ? '#43c6f0' : '#ffffff'; part(long(g), c, { pat: (x, y) => y > 56 && y % 9 < 3 ? w : null }); part('M48 46L55 53L62 46L64 51L55 59L46 51Z', w); line('M55 55L55 66', mix(c, INK, .5)); } },
  { n: 'Regata de basquete', d: (c, g) => { const w = lum(c) > 200 ? '#e3202f' : '#ffffff'; part(`M${g.s + 3} 49L49 47C50 57 60 57 61 47L${107 - g.s} 49L${109 - g.b} 64L${112 - g.h} 101L${g.h - 2} 101L${g.b + 1} 64Z`, c); line('M49 49C51 58 59 58 61 49', w, 1); sprite(['www.www', '..w...w', 'www..ww', 'w.....w', 'www.www'], 52, 66, { w }); line(`M${g.h} 98L${110 - g.h} 98`, w, 2); } },
  { n: 'Camisa havaiana', sl: 17, d: (c, g) => { const f = lum(c) > 200 ? '#ff4fa8' : '#fff3b0'; part(long(g), c, { pat: (x, y) => { const X = ((x + (Math.floor(y / 9) % 2) * 5) % 10 + 10) % 10, Y = y % 9; return (X === 3 && Y > 1 && Y < 5) || (Y === 3 && X > 1 && X < 5) ? (X === 3 && Y === 3 ? '#ff8a1f' : f) : null; } }); part('M48 46L55 57L46 55ZM62 46L55 57L64 55Z', mix(c, '#ffffff', .3)); line('M55 58L55 100', mix(c, INK, .45)); } },
  { n: 'Corselet', d: (c, g) => { part(`M${g.b} 57C50 54 53 58 55 60C57 58 60 54 ${110 - g.b} 57L${110 - g.w} 78L${112 - g.h} 92L55 96L${g.h - 2} 92L${g.w} 78Z`, c); for (let y = 63; y < 90; y += 5) line(`M52 ${y}L58 ${y + 3}M58 ${y}L52 ${y + 3}`, contrast(c)); } },
  { n: 'Cropped listrado', sl: 99, d: (c, g) => part(tee(g, 76), c, { pat: (x, y) => y % 6 < 2 ? contrast(c) : null }) },
  { n: 'Biquíni', d: (c, g) => { line('M51 47L49 58M59 47L61 58', c); line(`M${g.b} 67L${110 - g.b} 67`, c, 2); part(`M49 54L54 68L${g.b + 1} 68Z`, c); part(`M61 54L${109 - g.b} 68L56 68Z`, c); } },
  { n: 'Jaqueta de couro', sl: 99, d: (c, g) => { part(tee(g, 84), '#ffffff'); both(`M49 47L${g.s} 49L${g.s - 1} 58L${g.b} 60L${g.h - 1} 90L51 90L52 62Z`, c); both('M48 46L53 62L45 60L46 52Z', mix(c, '#ffffff', .22)); line('M51 66L51 88', '#e6e0f0'); both('M44 76L48 74', '#e6e0f0', { w: 1, out: false, flat: 1 }); } },
  { n: 'Tie-dye', sl: 15, d: (c, g) => part(tee(g, 86), c, { pat: (x, y) => { const k = Math.floor(Math.hypot(x - 55, y - 66) + Math.atan2(y - 66, x - 55) * 3) % 12; return k < 3 ? '#ffffff' : k < 6 ? '#ffe03a' : k < 9 ? '#43c6f0' : null; } }) },
  { n: 'Tricô com coração', sl: 99, d: (c, g) => { part(tee(g, 88), c, { pat: (x, y) => y > 83 ? (x % 2 ? mix(c, INK, .3) : null) : (x + y * 2) % 6 === 0 ? mix(c, '#ffffff', .25) : null }); sprite(['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], 52, 62, { r: contrast(c) }); } },
  { n: 'Vestido longo', dress: 1, d: (c, g) => { part(`M48 48L50 48L52 58L58 58L60 48L62 48L${110 - g.b} 60L${110 - g.w} 78L${112 - g.h} 98L77 184C64 188 46 188 33 184L${g.h - 2} 98L${g.w} 78L${g.b} 60Z`, c); line('M50 104L44 182M60 104L66 182M55 110L55 184', mix(c, INK, .25)); line(`M${g.w + 1} 79L${109 - g.w} 79`, contrast(c), 2); } },
  { n: 'Vestido de festa', dress: 1, d: (c, g) => { part(`M${g.w} 78L${110 - g.w} 78C72 88 80 104 82 126C78 130 74 126 70 130C65 126 60 131 55 127C50 131 45 126 40 130C36 126 32 130 28 126C30 104 38 88 ${g.w} 78Z`, c, { pat: (x, y) => (x * 7 + y * 13) % 29 === 0 ? '#ffffff' : null }); part(`M${g.b} 57C50 60 60 60 ${110 - g.b} 57L${110 - g.w} 80L${g.w} 80Z`, mix(c, INK, .15)); part('M55 80L48 76L48 85ZM55 80L62 76L62 85Z', contrast(c)); } },
  { n: 'Jardineira', sl: 13, d: (c, g) => { part(tee(g, 90), '#ffffff', { pat: (x, y) => y % 6 < 2 ? c : null }); part(`M48 62L62 62L63 78L${111 - g.h} 94L${g.h - 1} 94L47 78Z`, DENIM); line('M49 62L48 48M61 62L62 48', DENIM, 3); part('M51 67L59 67L59 74L51 74Z', DENIM); dot(49, 63, '#ffe9a0'); dot(61, 63, '#ffe9a0'); } },
  { n: 'Camisa com gravata', sl: 99, d: (c, g) => { part(long(g), c); part('M48 46L55 53L62 46L64 52L58 57L55 54L52 57L46 52Z', mix(c, '#ffffff', .45)); part('M53 54L57 54L58 78L55 83L52 78Z', lum(c) < 90 ? '#e3202f' : INK, { pat: (x, y) => (x + y) % 6 === 0 ? '#ffffff' : null }); } },
  { n: 'Blazer', sl: 99, d: (c, g) => { part(tee(g, 90), '#ffffff'); both(`M49 46L${g.s - 1} 49L${g.s - 1} 58L${g.b} 62L${g.w - 1} 78L${g.h - 2} 104L55 104L55 76Z`, c); both('M49 46L55 76L46 62L47 56L45 55Z', mix(c, '#ffffff', .2)); dot(56, 82, '#ffe9a0'); dot(56, 89, '#ffe9a0'); } },
  { n: 'Colete puffer', sl: 13, d: (c, g) => { part(tee(g, 90), '#ffffff'); both(`M48 45L${g.s + 1} 50L${g.b - 1} 62L${g.w - 2} 78L${g.h - 1} 94L54 94L54 54Z`, c, { pat: (x, y) => y % 8 === 0 ? mix(c, INK, .45) : y % 8 === 1 ? mix(c, '#ffffff', .4) : null }); line('M55 54L55 93', '#e6e0f0'); } },
  { n: 'Um ombro só', d: (c, g) => { part(`M50 47L${g.s} 49L${g.s - 1} 58L${g.b} 62L${g.w} 80L${110 - g.w} 80L${110 - g.b} 62Z`, c); line(`M51 49L${108 - g.b} 63`, mix(c, '#ffffff', .5)); } },
  { n: 'Camiseta raio', sl: 15, d: (c, g) => { part(long(g), c); part('M57 58L49 72L54 72L51 84L62 68L57 68L61 58Z', lum(c) > 180 ? '#8a3fd6' : '#ffe03a'); } },
];
const FLARE = 'M42 91L55 93L55 106L53 142L56 187L35 187C40 170 43 155 43 142C42 122 41 106 42 91Z';
const seam = c => { const l = mix(c, '#ffffff', .4); both('M47 108L47 138', l, { w: 2, out: false, flat: 1 }); line('M44 94L51 97M66 94L59 97', mix(c, INK, .4)); };
const BOTTOMS = [
  ['Boca de sino', c => { both(FLARE, c); seam(c); }],
  ['Boca de sino estrelada', c => { both(FLARE, c); seam(c); for (const [x, y] of [[41, 176], [46, 164], [49, 178], [63, 170], [68, 180], [60, 181], [44, 150], [65, 154]]) sprite(['.s.', 'sss', '.s.'], x - 1, y - 1, { s: '#ffffff' }); }],
  ['Boca de sino em chamas', c => { both(FLARE, c); both('M36 186L39 172L42 178L45 164L48 176L51 168L55 186Z', '#ff8a1f', { out: '#e3202f' }); both('M41 186L45 175L50 186Z', '#ffe03a', { out: false, flat: 1 }); }],
  ['Cargo largona', c => { both('M41 91L55 93L55 108L54 188L33 188C36 160 39 130 41 91Z', c); both('M38 128L46 128L46 142L37 142Z', c); both('M43 96L41 104', '#ffffff', { w: 1, out: false, flat: 1 }); }],
  ['Calça de ginástica', c => { both('M42 91L55 93L55 108L53 188L36 188C40 160 41 125 42 91Z', c); both('M44 94C43 125 42 155 39 186', '#ffffff', { w: 2, out: false, flat: 1 }); line('M53 95L51 103M57 95L59 103', '#ffffff'); }],
  ['Corsário', c => { both('M42 91L55 93L55 106L53 154L43 154C43 130 41 108 42 91Z', c); both('M43 151L53 151', '#ffffff', { w: 2, out: false, flat: 1 }); }],
  ['Minissaia', c => { part('M42 91L68 91L71 119C62 122 48 122 39 119Z', c); line('M55 94L55 119', mix(c, INK, .4)); line('M41 116C50 119 60 119 69 116', mix(c, '#ffffff', .5)); }],
  ['Saia longa', c => { part('M42 91L68 91C70 120 73 155 75 184C62 188 48 188 35 184C37 155 40 120 42 91Z', c); for (const [x, y] of [[42, 172], [50, 178], [60, 172], [68, 178], [47, 160], [64, 158], [55, 165]]) sprite(['.s.', 'sss', '.s.'], x - 1, y - 1, { s: mix(c, '#ffffff', .65) }); }],
  ['Bermudão', c => { both('M41 91L55 93L55 108L54 146L37 146C38 128 40 108 41 91Z', c); both('M39 122L46 122L46 133L38 133Z', c); }],
  ['Jeans largo', c => { both('M41 91L55 93L55 110L54 188L34 188C35 160 38 125 41 91Z', c); both('M44 104L43 150', mix(c, '#ffffff', .4), { w: 3, out: false, flat: 1 }); both('M36 184L53 184', mix(c, INK, .4), { w: 1, out: false, flat: 1 }); line('M44 95L50 99M66 95L60 99', mix(c, INK, .4)); }],
  ['Legging', c => { both('M42 91L55 93L54 140L52 187L44 187L43 142C42 122 41 106 42 91Z', c); both('M45 98L46 180', mix(c, '#ffffff', .35), { w: 1, out: false, flat: 1 }); }],
  ['Shortinho', c => { both('M42 91L55 93L55 108L54 114L40 114C40 106 41 98 42 91Z', c); both('M41 113L53 113', mix(c, '#ffffff', .6), { w: 2, out: false, flat: 1 }); line('M44 95L50 99M66 95L60 99', mix(c, INK, .4)); }, 1],
  ['Saia xadrez', c => { part('M42 91L68 91L75 122L70 125L65 122L60 125L55 122L50 125L45 122L40 125L35 122Z', c, { pat: (x, y) => y % 8 === 0 ? '#ffffff' : (x + 60) % 6 === 0 ? mix(c, INK, .5) : null }); }, 1],
  ['Tutu', c => { for (const [y, w, t] of [[126, 26, .5], [119, 23, .3], [112, 20, .1]]) part(`M43 91L67 91L${55 + w} ${y}L${50 + w} ${y + 3}L${43 + w} ${y}L${36 + w} ${y + 3}L55 ${y}L${74 - w} ${y + 3}L${67 - w} ${y}L${60 - w} ${y + 3}L${55 - w} ${y}Z`, mix(c, '#ffffff', t), { pat: (x, Y) => (x * 5 + Y * 3) % 19 === 0 ? '#ffffff' : null }); }, 1],
  ['Calça camuflada', c => both('M41 91L55 93L55 108L54 188L35 188C37 160 39 130 41 91Z', c, { pat: (x, y) => { const n = Math.sin(x * .45 + y * .13) + Math.sin(y * .33 - x * .2); return n > .8 ? mix(c, INK, .5) : n < -.8 ? mix(c, '#ffffff', .4) : null; } })],
  ['Calça xadrez', c => both('M41 91L55 93L55 110L54 188L35 188C36 160 38 125 41 91Z', c, { pat: (x, y) => x % 6 === 0 && y % 6 === 0 ? '#ffffff' : x % 6 === 0 || y % 6 === 0 ? mix(c, INK, .4) : null })],
  ['Jeans rasgado', (c, skin) => { both('M42 91L55 93L55 108L53 187L39 187C41 160 41 122 42 91Z', c); both('M42 134L51 132L52 141L42 142Z', skin, { out: '#e8f0ff' }); both('M45 116L51 115L51 119L45 120Z', skin, { out: '#e8f0ff' }); both('M43 138L51 137', '#e8f0ff', { w: 1, out: false, flat: 1 }); line('M44 95L50 99M66 95L60 99', mix(c, INK, .4)); }],
  ['Saia de babados', c => { part('M39 114L71 114L77 134C62 138 48 138 33 134Z', mix(c, '#ffffff', .3)); part('M41 102L69 102L73 118C62 122 48 122 37 118Z', mix(c, '#ffffff', .12)); part('M42 91L68 91L70 105C62 108 48 108 40 105Z', c); }, 1],
  ['Jogger', c => { both('M41 91L55 93L55 108L53 178L42 178C36 160 38 120 41 91Z', c); both('M42 177L53 177L52 184L43 184Z', mix(c, INK, .3), { pat: x => x % 2 ? mix(c, '#ffffff', .1) : null }); line('M54 95L52 105M56 95L58 105', '#ffffff'); }],
  ['Short de futebol', c => { both('M41 91L55 93L55 108L56 128L37 128C38 114 40 102 41 91Z', c); both('M42 96L39 126', '#ffffff', { w: 2, out: false, flat: 1 }); }, 1],
];
const SHORT = b => (b > 4 && b < 9) || !!BOTTOMS[b][2];
const SHOES = [
  ['Plataforma', c => { both('M43 181C46 178 52 178 53 182L53 186L40 186Z', c); both('M39 186L54 186L54 192L39 192Z', mix(c, '#ffffff', .45)); }],
  ['Tênis de skate', c => { both('M43 178L53 178L54 189L37 189C36 184 40 183 43 178Z', c); both('M37 189L54 189L54 192L37 192Z', '#ffffff'); both('M42 184L48 182', '#ffffff', { w: 1, out: false, flat: 1 }); }],
  ['Bota de cano alto', c => { both('M43 146L54 146L53 180L54 189L40 189C40 183 45 180 45 172Z', c); both('M40 189L54 189L54 192L49 192L48 190L40 191Z', INK, { flat: 1 }); }],
  ['Chinelo plataforma', (c, skin) => { both('M43 180L53 180L53 187L41 187Z', skin); both('M42 183L53 182', c, { w: 3 }); both('M39 187L54 187L54 192L39 192Z', c); }],
  ['Salto alto', (c, skin) => { both('M44 177L52 177L52 186L43 187Z', skin); both('M42 184L52 181L54 192L52 192L50 187L44 192L38 192Z', c); }],
  ['Tênis cano alto', c => { both('M44 168L53 168L54 189L38 189C38 184 43 182 44 176Z', c); both('M37 188L54 188L54 192L37 192Z', '#ffffff'); both('M38 187L43 185L43 189L37 189Z', '#ffffff'); both('M44 173L49 173M44 177L49 177M43 181L48 181', '#ffffff', { w: 1, out: false, flat: 1 }); }],
  ['Coturno', c => { both('M43 156L54 156L53 180L54 188L39 188C39 182 44 180 44 172Z', c); both('M45 161L50 161M45 166L50 166M45 171L50 171M44 176L49 176', '#ffffff', { w: 1, out: false, flat: 1 }); both('M38 186L54 186L54 192L38 192Z', INK, { flat: 1 }); }],
  ['Patins', c => { both('M43 164L54 164L54 186L38 186C38 181 43 180 44 172Z', '#ffffff'); both('M43 164L54 164L54 169L43 169Z', c); both('M38 185L54 185L54 188L38 188Z', c); both(circ(41, 191, 2.8) + circ(51, 191, 2.8), c); }],
  ['Bota de pelo', c => { both('M43 162L54 162L54 190L39 190C38 184 42 181 43 174Z', c); both('M42 158L55 158L55 165L42 165Z', '#f7ecd8', { pat: (x, y) => (x * 3 + y * 5) % 7 === 0 ? '#d8c4a0' : null }); both('M38 189L55 189L55 192L38 192Z', '#d8c4a0'); }],
  ['Sapatilha', (c, skin) => { both('M44 178L53 178L53 189L40 190Z', skin); both('M38 187L44 185L53 184L54 192L38 192Z', c); both(circ(43, 187, 1.6), '#ffffff'); }],
  ['Sandália', (c, skin) => { both('M43 178L53 178L54 189L38 189Z', skin); both('M43 181L53 181M40 187L53 185', c, { w: 2 }); both('M37 189L54 189L54 192L37 192Z', '#8a5a34'); }],
  ['Crocs', c => both('M43 181L54 181L54 192L37 192C36 186 39 182 43 181Z', c, { pat: (x, y) => (x + 90) % 4 === 0 && y % 3 === 0 && y < 189 ? INK : null })],
  ['Descalço', (c, skin) => both('M44 176L53 176L53 191L39 191C38 187 43 186 44 176Z', skin)],
];

/* ---------- poses ---------- */
const HIP = s => [`M${s} 53L${s - 9} 70L${s + 2} 86`, s + 3, 87], DOWN = s => [`M${s} 53L${s - 4} 72L${s - 6} 93`, s - 6, 95];
const UP = s => [`M${s} 53L${s - 11} 42L${s - 12} 24`, s - 12, 21], HOLD = s => [`M${s} 53L${s - 6} 71L${s - 18} 62`, s - 19, 61];
const FRONT = s => [`M${s} 53L${s - 5} 72L${s + 6} 82`, s + 7, 82];
const POCKET = s => [`M${s} 53L${s - 6} 74L${s} 93`, s + 1, 95], CARRY = s => [`M${s} 53L${s - 13} 68L${s - 9} 84`, s - 7, 87];
const mir = ([d, x, y]) => [flip(d), 110 - x, y];
const POSES = [
  { n: 'Mão na cintura', l: DOWN, r: HIP },
  { n: 'Poderosa', l: HIP, r: HIP },
  { n: 'Tchauzinho', l: HIP, r: UP },
  { n: 'Uhul', l: UP, r: UP },
  { n: 'Balão', l: HIP, r: HOLD, back: (c, x, y) => { for (let j = 14; j <= y; j++) dot(Math.round(x + Math.sin((j - 14) / 8)), j, INK); part(`M${x} 16C${x - 13} 7 ${x - 12} -14 ${x} -14C${x + 12} -14 ${x + 13} 7 ${x} 16Z`, c); line(`M${x - 5} -6L${x - 6} 0`, '#ffffff', 2); } },
  { n: 'Celular de flip', l: HIP, r: HOLD, item: (c, x, y) => { part(`M${x - 3} ${y - 14}L${x + 4} ${y - 14}L${x + 4} ${y}L${x - 3} ${y}Z`, c); part(`M${x - 2} ${y - 13}L${x + 3} ${y - 13}L${x + 3} ${y - 7}L${x - 2} ${y - 7}Z`, '#a8f0ff', { flat: 1 }); line(`M${x + 3} ${y - 15}L${x + 3} ${y - 19}`, INK); } },
  { n: 'Drink', l: HIP, r: HOLD, item: (c, x, y) => { part(`M${x - 5} ${y - 13}L${x + 6} ${y - 13}L${x + 3} ${y}L${x - 2} ${y}Z`, c); line(`M${x} ${y - 12}L${x + 5} ${y - 20}`, '#ff2f92', 2); } },
  { n: 'Presente', l: FRONT, r: FRONT, front: 1, item: c => { part('M44 74L66 74L66 90L44 90Z', c); line('M55 75L55 89M45 80L65 80', '#ffffff', 2); part(circ(51, 71, 3) + circ(59, 71, 3), '#ffffff'); } },
  { n: 'Bolo', l: FRONT, r: FRONT, front: 1, item: () => { part('M43 78L67 78L67 90L43 90Z', '#ff9ad0'); part('M43 76L67 76L67 82L63 84L59 81L55 85L51 81L47 84L43 82Z', '#ffffff'); for (const x of [48, 55, 62]) { line(`M${x} 70L${x} 75`, '#43c6f0', 2); dot(x, 67, '#ff8a1f'); dot(x, 68, '#ffe03a'); } } },
  { n: 'Mãos no bolso', l: POCKET, r: POCKET },
  { n: 'Skate', l: POCKET, r: DOWN, item: (c, x) => {
    part(`M${x - 2} 74C${x - 2} 67 ${x + 10} 67 ${x + 10} 74L${x + 10} 141C${x + 10} 148 ${x - 2} 148 ${x - 2} 141Z`, c);
    sprite(['..w..', '.www.', 'wwwww', '.www.', '..w..'], x + 2, 107, { w: contrast(c) });
    for (const y of [82, 130]) { line(`M${x} ${y}L${x + 8} ${y}`, '#c9c6d6', 2); part(circ(x - 2, y, 3) + circ(x + 10, y, 3), '#ffe9a0'); }
  } },
  { n: 'Raquete de tênis', l: HIP, r: HOLD, item: (c, x, y) => {
    part(`M${x} ${y + 6}L${x} ${y - 14}`, '#6b3a22', { w: 4 });
    part(`M${x} ${y - 14}C${x - 13} ${y - 20} ${x - 12} ${y - 44} ${x} ${y - 44}C${x + 12} ${y - 44} ${x + 13} ${y - 20} ${x} ${y - 14}Z`, c, { flat: 1 });
    part(`M${x} ${y - 18}C${x - 9} ${y - 22} ${x - 8} ${y - 41} ${x} ${y - 41}C${x + 8} ${y - 41} ${x + 9} ${y - 22} ${x} ${y - 18}Z`, '#ffffff', { out: mix(c, INK, .5), flat: 1, pat: (X, Y) => X % 3 === 0 || Y % 3 === 0 ? '#b9b3cc' : null });
    part(circ(x + 10, y - 8, 4), '#d8f03a'); line(`M${x + 8} ${y - 10}C${x + 10} ${y - 8} ${x + 10} ${y - 7} ${x + 9} ${y - 5}`, '#ffffff');
  } },
  { n: 'Bola de futebol', l: POCKET, r: CARRY, hidden: 1, item: (c, x, y) => { const X = x + 1, Y = y - 4; part(circ(X, Y, 9), '#ffffff', { pat: (a, b) => { const p = a - X, q = b - Y; return p * p + q * q < 8 || [[0, -8], [7, -2], [5, 6], [-5, 6], [-7, -2]].some(([i, j]) => (p - i) ** 2 + (q - j) ** 2 < 6) ? INK : null; } }); } },
  { n: 'Bola de basquete', l: POCKET, r: CARRY, hidden: 1, item: (c, x, y) => { const X = x + 1, Y = y - 4; part(circ(X, Y, 9), '#f0802a', { pat: (a, b) => { const p = a - Math.round(X), q = b - Math.round(Y); return p === 0 || q === 0 || Math.round(Math.hypot(p - 11, q)) === 8 || Math.round(Math.hypot(p + 11, q)) === 8 ? '#5c2410' : null; } }); } },
  { n: 'Câmera digital', l: HIP, r: HOLD, item: (c, x, y) => { part(`M${x - 8} ${y - 12}L${x + 9} ${y - 12}L${x + 9} ${y}L${x - 8} ${y}Z`, c); part(circ(x, y - 6, 4), '#d8d4e6'); part(circ(x, y - 6, 2), INK, { flat: 1 }); part(`M${x + 4} ${y - 11}L${x + 8} ${y - 11}L${x + 8} ${y - 8}L${x + 4} ${y - 8}Z`, '#ffffff'); } },
  { n: 'Buquê', l: HIP, r: HOLD, item: (c, x, y) => { line(`M${x} ${y + 5}L${x - 4} ${y - 8}M${x} ${y + 5}L${x} ${y - 10}M${x} ${y + 5}L${x + 5} ${y - 8}`, '#2fae4e', 2); for (const [a, b] of [[-6, -11], [6, -11], [0, -17], [-1, -9]]) { part(circ(x + a, y + b, 5), a ? c : mix(c, '#ffffff', .45)); part(circ(x + a, y + b, 1.6), '#ffe03a', { flat: 1 }); } } },
  { n: 'Bolsinha', l: HIP, r: DOWN, item: (c, x, y) => { part(`M${x - 5} ${y + 9}C${x - 5} ${y - 3} ${x + 6} ${y - 3} ${x + 6} ${y + 9}`, c, { w: 2, flat: 1 }); part(`M${x - 8} ${y + 7}L${x + 9} ${y + 7}L${x + 11} ${y + 21}L${x - 10} ${y + 21}Z`, c); part(circ(x, y + 12, 2), '#ffe9a0'); } },
  { n: 'Cachorrinho', l: FRONT, r: FRONT, front: 1, item: c => { part('M46 78C46 72 64 72 64 78L66 92L44 92Z', '#d9a066'); part(circ(55, 70, 8), '#e8b880'); part('M47 65L43 68L44 78L49 73Z', '#8a5a34'); part('M63 65L67 68L66 78L61 73Z', '#8a5a34'); dot(52, 69, INK); dot(58, 69, INK); sprite(['kkk', '.k.', '.p.'], 54, 72, { k: INK, p: '#ff6f92' }); line('M50 79L60 79', c, 2); } },
  { n: 'Gatinho', l: FRONT, r: FRONT, front: 1, item: c => { const f = '#5d565f'; part('M46 78C46 72 64 72 64 78L66 92L44 92Z', f); part('M47 71L47 59L53 64L57 64L63 59L63 71C63 80 47 80 47 71Z', f); sprite(['yk..ky'], 52, 69, { y: '#b8f03a', k: INK }); sprite(['p'], 55, 72, { p: '#ff9ab8' }); line('M44 72L49 73M61 73L66 72', '#ffffff'); line('M50 79L60 79', c, 2); } },
  { n: 'Violão', l: FRONT, r: HOLD, item: (c, x, y) => { part(`M52 82L${x + 2} ${y - 2}`, '#6b3a22', { w: 4 }); part(`M${x - 1} ${y - 5}L${x + 6} ${y - 10}L${x + 9} ${y - 5}L${x + 2} ${y}Z`, '#6b3a22'); part(circ(58, 80, 9) + circ(46, 87, 12), c); part(circ(54, 82, 3.5), INK, { flat: 1 }); line(`M42 89L${x} ${y}`, '#ffffff'); part('M39 87L43 93L45 91L41 86Z', '#6b3a22'); } },
  { n: 'Microfone', l: HIP, r: HOLD, item: (c, x, y) => { part(`M${x - 2} ${y + 5}L${x - 1} ${y - 9}L${x + 2} ${y - 9}L${x + 3} ${y + 5}Z`, c); part(circ(x, y - 13, 5), '#c9c6d6', { pat: (a, b) => (a + b) & 1 ? '#8f8a99' : null }); } },
  { n: 'Prancha de surfe', l: POCKET, r: DOWN, item: (c, x) => { part(`M${x + 5} 34C${x + 17} 56 ${x + 17} 150 ${x + 5} 184C${x - 7} 150 ${x - 7} 56 ${x + 5} 34Z`, c); line(`M${x + 5} 40L${x + 5} 178`, '#ffffff', 2); part(`M${x - 3} 117L${x + 13} 105L${x + 13} 113L${x - 3} 125Z`, contrast(c), { out: false, flat: 1 }); } },
  { n: 'Bola de vôlei', l: POCKET, r: CARRY, hidden: 1, item: (c, x, y) => { const X = Math.round(x) + 1, Y = Math.round(y) - 4; part(circ(X, Y, 9), '#ffffff', { pat: (a, b) => { const p = a - X, q = b - Y, t = (Math.atan2(q, p) + Math.PI) / (Math.PI * 2 / 3), k = Math.floor(t + Math.hypot(p, q) * .05) % 3; return Math.abs((t + Math.hypot(p, q) * .05) % 1) < .12 ? '#2b4fd0' : k === 0 ? '#ffe03a' : k === 1 ? '#7fb8ff' : null; } }); } },
  { n: 'Beach tennis', l: HIP, r: HOLD, item: (c, x, y) => { part(`M${x} ${y + 6}L${x} ${y - 10}`, INK, { w: 4 }); part(`M${x - 3} ${y - 9}C${x - 14} ${y - 18} ${x - 12} ${y - 36} ${x} ${y - 36}C${x + 12} ${y - 36} ${x + 14} ${y - 18} ${x + 3} ${y - 9}Z`, c, { pat: (a, b) => { const p = Math.abs(a - Math.round(x)), q = b - Math.round(y); return p < 8 && p % 3 === 0 && q < -16 && q > -32 && q % 3 === 0 ? INK : null; } }); part(circ(Math.min(x + 14, 109), y - 4, 4), '#ff8a1f'); } },
  { n: 'Pompons', l: UP, r: UP, pom: 1 },
  { n: 'Pizza', l: HIP, r: HOLD, item: (c, x, y) => { part(`M${x - 9} ${y - 16}L${x + 10} ${y - 16}L${x} ${y + 3}Z`, '#ffd23a'); part(`M${x - 10} ${y - 19}L${x + 11} ${y - 19}L${x + 11} ${y - 14}L${x - 10} ${y - 14}Z`, '#c98350'); for (const [a, b] of [[-3, -10], [4, -11], [0, -5]]) part(circ(x + a, y + b, 2), '#e3202f', { flat: 1 }); } },
  { n: 'Paz e amor', l: HIP, r: UP, peace: 1 },
  { n: 'Luvas de boxe', l: FRONT, r: HOLD, gloves: 1 },
  { n: 'Bola de futebol americano', l: POCKET, r: CARRY, hidden: 1, item: (c, x, y) => { part(`M${x - 10} ${y - 3}C${x - 5} ${y - 13} ${x + 7} ${y - 13} ${x + 12} ${y - 3}C${x + 7} ${y + 6} ${x - 5} ${y + 6} ${x - 10} ${y - 3}Z`, '#8a4a24'); line(`M${x - 3} ${y - 4}L${x + 5} ${y - 4}M${x - 1} ${y - 6}L${x - 1} ${y - 2}M${x + 3} ${y - 6}L${x + 3} ${y - 2}`, '#ffffff'); } },
];

/* ---------- extras: [nome, atrás do corpo, na frente] ---------- */
const GOLD = '#ffd23a';
const EXTRAS = [
  ['Nada'],
  ['Argolas', null, () => { for (const x of [41, 69]) part(circ(x, 34, 3.5), GOLD, { w: 1, out: false, flat: 1 }); }],
  ['Colar de pérolas', null, () => { for (const [x, y] of [[49, 48], [51, 51], [54, 53], [57, 53], [60, 51], [62, 48]]) part(circ(x, y, 2.2), '#ffffff', { out: '#8f7fa0', flat: 1 }); }],
  ['Gargantilha', null, () => { line('M51 44C54 46 57 46 59 44', INK, 2); part(circ(55, 47, 1.7), '#ff4fa8'); }],
  ['Corrente', null, () => { line('M49 48C50 60 60 60 61 48', GOLD, 2); part(circ(55, 60, 2.8), GOLD); }],
  ['Piercing no nariz', null, () => { dot(58, 31, GOLD); dot(58, 32, '#a8701a'); }],
  ['Cachecol', null, c => { part('M58 48L64 48L65 74L59 74Z', c, { pat: (x, y) => y % 6 < 2 ? '#ffffff' : null }); part('M46 43C50 47 60 47 64 43L65 51C60 55 50 55 45 51Z', c, { pat: x => x % 6 < 2 ? '#ffffff' : null }); }],
  ['Asas de fada', c => { both('M50 58C40 28 14 22 8 34C6 48 22 62 48 66Z', mix(c, '#ffffff', .55), { pat: (x, y) => (x * 3 + y * 7) % 23 === 0 ? '#ffffff' : null }); both('M50 66C36 64 18 74 20 90C28 100 44 88 51 74Z', mix(c, '#ffffff', .35)); }],
  ['Asas de anjo', () => { both('M50 58C42 34 22 26 9 32C10 40 13 44 17 47C15 50 18 55 23 57C22 62 28 66 33 66C36 70 44 70 50 66Z', '#ffffff'); both('M46 58C38 46 28 40 18 39M46 63C38 56 32 53 26 52', '#d8cfe8', { w: 1, out: false, flat: 1 }); }],
  ['Capa de super-herói', c => part('M44 49L66 49L84 150C76 156 70 148 63 154C58 148 52 148 47 154C40 148 34 156 26 150Z', c), () => { for (const x of [47, 63]) part(circ(x, 50, 2), GOLD); }],
  ['Mochila', c => part('M37 54C37 46 73 46 73 54L75 88L35 88Z', c), c => both('M47 49C44 56 44 66 45 76', c, { w: 3 })],
  ['Faixa de aniversário', null, () => { part('M46 49L51 47L69 86L63 91Z', '#ff4fa8', { out: '#a31560' }); line('M50 52L64 84', '#ffe03a'); }],
];

export const PARTS = {
  skin: { label: 'Pele', colors: SKIN, byTone: 1 },
  body: { label: 'Corpo', names: ['Cinturinha', 'Reto', 'Ombros largos', 'Curvilíneo', 'Grandão'], box: '30 120 240 420' },
  hair: { label: 'Cabelo', names: HAIR.map(h => h[0]), color: 'hairColor' },
  hairColor: { label: 'Cor do cabelo', colors: HAIR_COLORS, sub: 1 },
  eyes: { label: 'Olhos', names: EYES.map(h => h[0]), color: 'iris', box: '100 85 100 80' },
  iris: { label: 'Cor dos olhos', colors: IRIS, sub: 1 },
  mouth: { label: 'Boca', names: MOUTHS.map(h => h[0]), box: '100 90 100 80' },
  tattoo: { label: 'Tatuagem', names: ['Sem tatuagem', 'Braço direito', 'Braço esquerdo', 'Os dois braços', 'Estrelas', 'Corações', 'Faixas tribais'], box: '30 110 240 200' },
  beard: { label: 'Barba', names: BEARDS.map(h => h[0]) },
  glasses: { label: 'Óculos', names: GLASSES.map(h => h[0]), box: '95 70 110 100' },
  hat: { label: 'Chapéu', names: HATS.map(h => h[0]), color: 'hatColor', colorIf: [1, 2, 3, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15] },
  hatColor: { label: 'Cor do chapéu', colors: COLORS, sub: 1 },
  top: { label: 'Blusa', names: TOPS.map(o => o.n), color: 'topColor', box: '65 140 170 170' },
  topColor: { label: 'Cor da blusa', colors: COLORS, sub: 1 },
  bottom: { label: 'Calça e saia', names: BOTTOMS.map(o => o[0]), color: 'bottomColor', box: '60 265 180 275' },
  bottomColor: { label: 'Cor da calça ou saia', colors: [DENIM, '#9cc4ee', ...COLORS], sub: 1 },
  shoes: { label: 'Sapato', names: SHOES.map(o => o[0]), box: '75 385 150 155' },
  pose: { label: 'Pose e acessório', names: POSES.map(o => o.n), color: 'itemColor', colorIf: [4, 5, 6, 7, 10, 11, 14, 15, 16, 17, 18, 19, 20, 21, 23, 24, 27], box: '30 40 260 350' },
  itemColor: { label: 'Cor do acessório', colors: COLORS, sub: 1 },
  // 20ª chave: é o máximo que a planilha aceita por doll. Usa a mesma cor do acessório.
  extra: { label: 'Extras', names: EXTRAS.map(o => o[0]), color: 'itemColor', colorIf: [6, 7, 9, 10], box: '15 40 270 290' },
};
const size = k => (PARTS[k].colors ?? PARTS[k].names).length;

export function normalize(a = {}) {
  const out = {};
  for (const k of Object.keys(PARTS)) out[k] = Number.isInteger(a[k]) && a[k] >= 0 && a[k] < size(k) ? a[k] : 0;
  return out;
}
export function randomAvatar(rnd = Math.random) {
  const a = {};
  for (const k of Object.keys(PARTS)) a[k] = Math.floor(rnd() * size(k));
  // dois climas de sorteio, para as peças combinarem; no montador tudo se mistura à vontade
  const pick = l => l[Math.floor(rnd() * l.length)];
  if (rnd() < .5) Object.assign(a, { body: pick([1, 2, 2, 2, 4]), hair: pick([1, 2, 2, 3, 10, 12, 14, 15, 16, 17, 18, 19, 20, 26, 29]), eyes: pick([4, 7, 7, 7]), mouth: pick([0, 0, 2, 3, 4, 5, 10]), beard: rnd() < .5 ? 0 : pick([1, 2, 2, 3, 4, 4, 5, 6, 7]), top: pick([5, 6, 7, 8, 12, 13, 14, 18, 19, 24, 25, 26, 28]), bottom: pick([3, 4, 8, 9, 9, 14, 15, 16, 18, 19]), shoes: pick([1, 1, 1, 3, 5, 6, 11]), hat: rnd() < .6 ? 0 : pick([1, 2, 3, 5, 7, 8, 11, 13, 15]) });
  else { Object.assign(a, { body: pick([0, 0, 1, 3]), hair: pick([4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 21, 22, 23, 24, 25, 27, 28, 30]), eyes: pick([0, 1, 2, 3, 4, 5, 6, 8, 9]), beard: 0, top: pick([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 15, 16, 18, 19, 20, 21, 22, 23, 27, 28]) }); if (rnd() < .6) a.hat = 0; }
  if (rnd() < .65) a.extra = 0;
  if (rnd() < .65) a.glasses = 0;
  if (rnd() < .7) a.tattoo = 0;
  return a;
}
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* ---------- montagem ---------- */
function render(draw) {
  buf = new Uint8ClampedArray(W * H * 4); draw();
  small.getContext('2d').putImageData(new ImageData(buf, W, H), 0, 0);
  const g = big.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, W * 2, H * 2); g.drawImage(small, 0, 0, W * 2, H * 2);
  // área realmente pintada, para a cena não cortar balão, chapéu nem raquete
  let x0 = W, x1 = 0, y0 = H;
  for (let i = 3; i < buf.length; i += 4) if (buf[i]) { const p = i >> 2, x = p % W; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, Math.floor(p / W)); }
  const url = big.toDataURL();
  return { url, left: x0 * U - CX, right: x1 * U - CX, top: y0 * U };
}
const wx2 = (x, y, k) => { wide = k; const v = Math.round(wx(x, y)); wide = 1; return v; };
function doll(a) {
  const skin = SKIN[a.skin], hc = HAIR_COLORS[a.hairColor], tc = COLORS[a.topColor], bc = PARTS.bottomColor.colors[a.bottomColor];
  const guy = a.body === 2 || a.body === 4, fat = a.body > 2, k = fat ? (guy ? 1.18 : 1.24) : 1, g = guy ? { s: 38, b: 40, w: 42, h: 42 } : a.body === 1 ? { s: 40, b: 42, w: 44, h: 43 } : { s: 44, b: 45, w: 48, h: 43 }; // ombro, busto, cintura, quadril
  const body = f => { wide = k; f(); wide = 1; };
  const top = TOPS[a.top], pose = POSES[a.pose], ic = COLORS[a.itemColor];
  const arms = [pose.l(g.s), mir(pose.r(g.s))];
  const hands = arms.map(([, x, y]) => [wx2(x, y, k), y]);
  const inked = mix(skin, '#22343c', .72), flower = ['.t.t.', 'tt.tt', '..t..', 'tt.tt', '.t.t.'], wave = ['tt.', '.tt', 'tt.', 't.t', '.tt'];
  const motif = { 4: ['..t...', 'ttttt.', '.ttt..', '.t.t..', '......'], 5: ['tt.tt.', 'ttttt.', '.ttt..', '..t...', '......'], 6: ['tttttt', 'tttttt', '......', 't.t.t.', '......'] }[a.tattoo];
  const arm = ([d, x, y], side) => {
    // tatuagens: florzinhas e ondas alternadas, sempre dentro do contorno do braço
    const pat = motif ? (X, Y) => motif[((Y % 6) + 6) % 6]?.[((X % 6) + 6) % 6] === 't' ? inked : null : a.tattoo & (side + 1) ? (X, Y) => { const j = Math.floor(Y / 6), row = ((Y % 6) + 6) % 6; return row < 5 && ((j + side) & 1 ? flower : wave)[row][((X + j) % (((j + side) & 1) ? 5 : 3) + 5) % (((j + side) & 1) ? 5 : 3)] === 't' ? inked : null; } : null;
    part(d, skin, { w: (guy ? 7 : 6) + (fat ? 2 : 0), pat });
    if (top.sl) part(d, tc, { w: (top.sl > 20 ? 8 : 9) + (guy ? 1 : 0) + (fat ? 2 : 0), dash: Math.min(top.sl, 38) });
    part(circ(x, y, 3), skin);
  };
  const [hl, hr] = hands;
  pose.back?.(ic, ...hr);
  body(() => EXTRAS[a.extra][1]?.(ic));
  HAIR[a.hair][1]?.(hc);
  wide = k; // daqui até o rosto, o corpo pode ser mais largo
  if (!pose.front) arms.forEach(arm);
  // corpo
  if (top.dress || SHORT(a.bottom)) both('M42 92L55 94L54 140L52 184L45 184L44 142Z', skin);
  part(`M${guy ? 50 : 51} 40L${guy ? 50 : 51} 47L${g.s + 1} 49C${g.s - 2} 50 ${g.s - 2} 54 ${g.s - 1} 57L${g.b} 64L${g.w} 78L${g.h - 1} 94L${111 - g.h} 94L${110 - g.w} 78L${110 - g.b} 64L${111 - g.s} 57C${112 - g.s} 54 ${112 - g.s} 50 ${109 - g.s} 49L${guy ? 60 : 59} 47L${guy ? 60 : 59} 40Z`, skin);
  dot(55, 86, mix(skin, INK, .5)); line('M52 44C54 46 57 46 58 44', mix(skin, INK, .3));
  const sc = lum(tc) > 235 ? '#ff9ad0' : tc, boot = a.shoes === 2;
  if (!boot || !SHORT(a.bottom) || a.bottom === 7) SHOES[a.shoes][1](sc, skin);
  if (!top.dress) { BOTTOMS[a.bottom][1](bc, skin); line('M43 93L67 93', mix(bc, INK, .55), 2); dot(55, 93, '#ffe9a0'); dot(56, 93, '#ffe9a0'); }
  if (boot && (top.dress || (SHORT(a.bottom) && a.bottom !== 7))) SHOES[2][1](sc, skin);
  if (top.under) TOPS[1].d(top.under === tc ? '#ffffff' : top.under, g);
  top.d(tc, g);
  if (pose.front) arms.forEach(arm);
  wide = 1;
  const bare = a.eyes === 7, lip = mix(skin, '#e0245e', (lum(skin) < 115 ? .42 : .6) * (bare ? .35 : 1)), dk = mix(skin, INK, .38);
  both(circ(42, 28, 2.5), skin);
  part(guy ? 'M42 23C41 12 47 9 55 9C63 9 69 12 68 23L67 35C65 40 60 43 55 43C50 43 45 40 43 35Z' : 'M42 23C41 12 47 9 55 9C63 9 69 12 68 23C68 33 61 42 55 43C49 42 42 33 42 23Z', skin);
  if (!bare) for (const [x, y] of [[45, 32], [47, 32], [46, 33], [48, 33], [62, 33], [64, 33], [63, 32], [65, 32]]) dot(x, y, mix(skin, '#ff4f7f', .35));
  BEARDS[a.beard][1]?.(hc, skin);
  const map = { k: INK, w: '#ffffff', i: IRIS[a.iris], d: dk, s: mix('#7fc8ff', tc, .3), l: mix(lip, INK, .25), L: lip, p: '#ff6f92', r: '#e3204f', y: GOLD, b: '#6b1238', c: '#8fa8d8' };
  const eye = (rows, x, f) => sprite(rows, x, 28 - rows.length + (a.eyes === 4 ? 0 : a.eyes > 9 && a.eyes !== 11 ? 2 : 1), map, f);
  if (a.eyes === 3) { eye(EYES[0][1], 45); eye(['.......', 'k.....k', '.kkkkk.', '.......'], 58, true); } else { eye(EYES[a.eyes][1], 45); eye(EYES[a.eyes][1], 58, true); }
  const brow = mix(hc, INK, .45), by = a.eyes === 1 ? 20 : 21;
  const br = bare ? ['.bbbbbb', 'bbbbbb.'] : ['..bbbbb', 'bb.....']; sprite(br, 45, by - 1, { b: brow }); sprite(br, 58, by - 1, { b: brow }, true);
  sprite(['.d', 'd.', 'dd'], 55, 29, { d: dk });
  const m = MOUTHS[a.mouth][1]; sprite(m, 55 - Math.floor(m[0].length / 2), 35, map);
  EXTRAS[a.extra][2]?.(ic);
  HAIR[a.hair][2]?.(hc);
  GLASSES[a.glasses][1]?.();
  if (a.hat) HATS[a.hat][1](COLORS[a.hatColor]);
  if (pose.item) {
    pose.item(ic, ...hr);
    if (pose.front) hands.forEach(([x, y], i) => part(circ(x + (i ? 5 : -5), y, 3), skin));
    else if (!pose.hidden) part(circ(...hr, 3), skin); // bolas cobrem a mão
  }
  if (pose.pom) for (const [x, y] of hands) part(puffs([[x, y - 4, 7], [x - 6, y, 5], [x + 6, y, 5], [x, y + 3, 6]]), ic, { pat: (X, Y) => (X * 3 + Y * 5) % 7 < 2 ? '#ffffff' : null });
  if (pose.peace) { const [x, y] = hr; line(`M${x - 1} ${y - 2}L${x - 4} ${y - 9}M${x + 1} ${y - 2}L${x + 4} ${y - 9}`, mix(skin, INK, .6), 4); line(`M${x - 1} ${y - 2}L${x - 4} ${y - 9}M${x + 1} ${y - 2}L${x + 4} ${y - 9}`, skin, 2); }
  if (pose.gloves) for (const [x, y] of [hl, hr]) { part(circ(x, y - 4, 7), ic); part(circ(x + (x < 55 ? 5 : -5), y - 3, 3), ic); part(`M${x - 5} ${y + 2}L${x + 5} ${y + 2}L${x + 5} ${y + 6}L${x - 5} ${y + 6}Z`, '#ffffff'); }
}

const cache = new Map();
function memo(key, make) {
  if (!cache.has(key)) { if (cache.size > 600) cache.clear(); cache.set(key, make()); }
  return cache.get(key);
}
const img = ({ url }) => `<image href="${url}" width="${DOLL_W}" height="${DOLL_H}" class="px"/>`;

const ruler = document.createElement('canvas').getContext('2d');
function tagSize(name) {
  let fs = 34;
  const width = () => { ruler.font = `400 ${fs}px "Jersey 10", monospace`; return ruler.measureText(name).width; };
  while (width() > 140 && fs > 18) fs--;
  return { fs, w: Math.round(Math.max(56, width() + 22) / U) * U };
}
export const tagWidth = name => tagSize(name).w + 2 * U;
export function tag(name, host, ghost) {
  const { fs, w } = tagSize(name), h = 32.5, x = CX - w / 2, y = 277.5;
  const b = (X, Y, ww, hh, f) => `<rect x="${X}" y="${Y}" width="${ww}" height="${hh}" fill="${f}"/>`;
  return `<g shape-rendering="crispEdges">${b(x, y - U, w, h + 2 * U, INK)}${b(x - U, y, w + 2 * U, h, INK)}${b(x, y, w, h, host ? '#ff4fa8' : ghost ? '#e6ebff' : '#fff')}${b(x, y, w, U, host ? '#ffb3dc' : '#ffffff')}${b(x, y + h - U, w, U, host ? '#c21f78' : ghost ? '#c3cdf0' : '#d9c6f5')}</g>` +
    `<text x="${CX}" y="${y + h / 2 + fs * .3}" text-anchor="middle" font-size="${fs}" fill="${host ? '#fff' : ghost ? '#5a5f96' : '#6a1fb0'}" class="tag">${esc(name)}</text>`;
}

const solid = raw => { const a = normalize(raw); return memo(Object.values(a).join('.'), () => render(() => doll(a))); };
// Contorno da cabeça com cabelo e chapéu, sem braços nem acessórios. O queixo fica em CHIN
export const CHIN = (43 + OY) * U;
export const head = raw => {
  const a = { ...normalize(raw), pose: 0, extra: 0 };
  return memo('h' + Object.values(a).join('.'), () => {
    buf = new Uint8ClampedArray(W * H * 4); doll(a);
    let x0 = W, x1 = 0, y0 = H;
    for (let y = 0; y < 43 + OY; y++) for (let x = 0; x < W; x++) if (buf[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); }
    return { left: x0 * U - CX, right: x1 * U - CX, top: y0 * U };
  });
};
// Devolve o conteúdo SVG (sem a tag <svg>) de uma doll
export function drawAvatar(raw, name = '', host = false) {
  return img(solid(raw)) + (name ? tag(name, host) : '');
}

/* ---------- fantasmas: quem respondeu que não vai ---------- */
// Tons claros e translúcidos, com as pernas sumindo em pontinhos
function haunt() {
  const from = 118 + OY, to = 186 + OY, dither = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const src = buf.slice();
  buf.fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = Math.max(0, (y - from) / (to - from)); // 0 no quadril, 1 perto do chão
    if (t * 16 > dither[(y & 3) * 4 + (x & 3)] + 1) continue;
    const sx = x - Math.round(Math.sin((y - from) / 8) * 5 * Math.min(1, t * 2));
    if (sx < 0 || sx >= W) continue;
    const j = (y * W + sx) * 4, i = (y * W + x) * 4;
    if (!src[j + 3]) continue;
    const l = (src[j] * .3 + src[j + 1] * .59 + src[j + 2] * .11) / 255, k = Math.min(1, l * 1.15);
    buf[i] = 74 + 172 * k; buf[i + 1] = 78 + 172 * k; buf[i + 2] = 158 + 97 * k; buf[i + 3] = 222;
  }
}
const spirit = raw => { const a = normalize(raw); return memo('g' + Object.values(a).join('.'), () => render(() => { doll(a); haunt(); })); };
export const drawGhost = raw => img(spirit(raw));
export const bounds = (raw, ghost) => ghost ? spirit(raw) : solid(raw);
