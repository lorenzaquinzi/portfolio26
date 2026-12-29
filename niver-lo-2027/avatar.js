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

let buf;
function dot(x, y, c) {
  x += OX; y += OY;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const [r, g, b] = hex(c), i = (y * W + x) * 4;
  buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255;
}
// Pinta uma forma (só coordenadas absolutas). w = traço em vez de preenchimento.
function part(d, c, { w = 0, dash = 0, out, flat, pat } = {}) {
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
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (map[ch]) dot(x + (flip ? r.length - 1 - i : i), y + j, map[ch]); }));
}
const circ = (x, y, r) => { const k = r * .5523; return `M${x - r} ${y}C${x - r} ${y - k} ${x - k} ${y - r} ${x} ${y - r}C${x + k} ${y - r} ${x + r} ${y - k} ${x + r} ${y}C${x + r} ${y + k} ${x + k} ${y + r} ${x} ${y + r}C${x - k} ${y + r} ${x - r} ${y + k} ${x - r} ${y}Z`; };
const puffs = l => l.map(p => circ(...p)).join('');
// espelha um caminho em torno de x=55
const flip = d => { let i = 0; return d.replace(/-?\d+(\.\d+)?/g, n => (i++ % 2 ? n : 110 - n)); };
const both = (d, c, o) => { part(d, c, o); part(flip(d), c, o); };

export const SKIN = ['#ffe3cf', '#f8c9a4', '#e8a878', '#c98350', '#985a34', '#613722'];
export const HAIR_COLORS = ['#2b1d2b', '#6b3a22', '#b3562a', '#ffd95e', '#f7efc4', '#c9c6d6', '#ff5fb4', '#4a7dff', '#9b4dff', '#5d565f'];
export const COLORS = ['#ff4fa8', '#e3202f', '#ff8a1f', '#ffe03a', '#2fae4e', '#43c6f0', '#2b4fd0', '#8a3fd6', '#ffffff', '#2e2833'];
const IRIS = ['#5b3417', '#2f8f4a', '#2f7fe0', '#8a4fe0', '#7d8794'];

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
];
const MOUTHS = [
  ['Sorrisinho', ['l.....l', '.LLLLL.', '..lll..']],
  ['Gloss', ['.LL.LL.', 'LLLwLLL', '.lLwLl.', '..lll..']],
  ['Risada', ['kkkkkkkkk', 'kwwwwwwwk', '.kwwwwwk.', '..kLLLk..', '...kkk...']],
  ['De lado', ['.......l', '.LLLLLL.', '..lll...']],
  ['Língua', ['lLLLLLl', '..kpk..', '..ppp..', '..ppp..']],
  ['Sério', ['.dddd.']],
];
const BEARDS = [
  ['Sem barba'],
  ['Bigode', c => sprite(['..cc.cc..', '.ccccccc.', 'cc.....cc'], 51, 33, { c }) ],
  ['Barba', c => { part('M42 26L45 32C49 35 51 33 55 33C59 33 61 35 65 32L68 26C69 38 62 46 55 46C48 46 41 38 42 26Z', c); part('M50 36L60 36L58 40L52 40Z', mix(c, '#ffffff', .1), { out: false, flat: 1 }); }],
  ['Cavanhaque', c => part('M52 40L58 40L57 46L53 46Z', c)],
];
const GLASSES = [
  ['Sem óculos'],
  ['Lente rosa', () => tinted('#ff6fc0')], ['Lente azul', () => tinted('#5fb8ff')],
  ['De grau', () => { sprite(['kkkkkkkkk', 'k.......k', 'k.......k', 'k.......k', 'kkkkkkkkk'], 44, 23, { k: INK }); sprite(['kkkkkkkkk', 'k.......k', 'k.......k', 'k.......k', 'kkkkkkkkk'], 57, 23, { k: INK }); line('M53 24L57 24', INK, 1); }],
  ['Escuro', () => { sprite(['kkkkkkkkkk', 'kkwwkkkkkk', 'kwkkkkkkkk', '.kkkkkkkk.', '..kkkkkk..'], 43, 23, { k: INK, w: '#8f7fb0' }); sprite(['kkkkkkkkkk', 'kkwwkkkkkk', 'kwkkkkkkkk', '.kkkkkkkk.', '..kkkkkk..'], 57, 23, { k: INK, w: '#8f7fb0' }); line('M52 24L58 24', INK, 2); }],
  ['Transparente', () => { const m = { k: '#a8894f', c: '#f7ecc8', w: '#ffffff' }, rows = ['.kccccck.', 'kw.....ck', 'c.......c', 'c.......c', 'kc.....ck', '.kccccck.']; sprite(rows, 44, 23, m); sprite(rows, 57, 23, m); line('M53 25L57 25', m.k); dot(43, 24, m.k); dot(66, 24, m.k); }],
];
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
];
const SHORT = b => b > 4 && b !== 9;
const SHOES = [
  ['Plataforma', c => { both('M43 181C46 178 52 178 53 182L53 186L40 186Z', c); both('M39 186L54 186L54 192L39 192Z', mix(c, '#ffffff', .45)); }],
  ['Tênis de skate', c => { both('M43 178L53 178L54 189L37 189C36 184 40 183 43 178Z', c); both('M37 189L54 189L54 192L37 192Z', '#ffffff'); both('M42 184L48 182', '#ffffff', { w: 1, out: false, flat: 1 }); }],
  ['Bota de cano alto', c => { both('M43 146L54 146L53 180L54 189L40 189C40 183 45 180 45 172Z', c); both('M40 189L54 189L54 192L49 192L48 190L40 191Z', INK, { flat: 1 }); }],
  ['Chinelo plataforma', (c, skin) => { both('M43 180L53 180L53 187L41 187Z', skin); both('M42 183L53 182', c, { w: 3 }); both('M39 187L54 187L54 192L39 192Z', c); }],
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
];

export const PARTS = {
  skin: { label: 'Pele', colors: SKIN },
  body: { label: 'Corpo', names: ['Cinturinha', 'Reto', 'Ombros largos'], box: '30 120 240 420' },
  hair: { label: 'Cabelo', names: HAIR.map(h => h[0]), color: 'hairColor' },
  hairColor: { label: 'Cor do cabelo', colors: HAIR_COLORS, sub: 1 },
  eyes: { label: 'Olhos', names: EYES.map(h => h[0]), color: 'iris', box: '100 85 100 80' },
  iris: { label: 'Cor dos olhos', colors: IRIS, sub: 1 },
  mouth: { label: 'Boca', names: MOUTHS.map(h => h[0]), box: '100 90 100 80' },
  tattoo: { label: 'Tatuagem', names: ['Sem tatuagem', 'Braço direito', 'Braço esquerdo', 'Os dois braços'], box: '30 110 240 200' },
  beard: { label: 'Barba', names: BEARDS.map(h => h[0]) },
  glasses: { label: 'Óculos', names: GLASSES.map(h => h[0]), box: '95 70 110 100' },
  hat: { label: 'Chapéu', names: HATS.map(h => h[0]), color: 'hatColor', colorIf: [1, 2, 3, 5] },
  hatColor: { label: 'Cor do chapéu', colors: COLORS, sub: 1 },
  top: { label: 'Blusa', names: TOPS.map(o => o.n), color: 'topColor', box: '65 140 170 170' },
  topColor: { label: 'Cor da blusa', colors: COLORS, sub: 1 },
  bottom: { label: 'Calça e saia', names: BOTTOMS.map(o => o[0]), color: 'bottomColor', box: '60 265 180 275' },
  bottomColor: { label: 'Cor da calça ou saia', colors: [DENIM, '#9cc4ee', ...COLORS], sub: 1 },
  shoes: { label: 'Sapato', names: SHOES.map(o => o[0]), box: '85 410 130 130' },
  pose: { label: 'Pose e acessório', names: POSES.map(o => o.n), color: 'itemColor', colorIf: [4, 5, 6, 7, 10, 11], box: '35 40 250 340' },
  itemColor: { label: 'Cor do acessório', colors: COLORS, sub: 1 },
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
  if (rnd() < .5) Object.assign(a, { body: pick([1, 2, 2, 2]), hair: pick([1, 2, 2, 3, 10, 12, 14, 15, 16, 17]), eyes: pick([4, 7, 7, 7]), mouth: pick([0, 0, 2, 3, 4, 5]), beard: rnd() < .55 ? 0 : pick([1, 2, 2, 3]), top: pick([5, 6, 7, 8, 12, 13, 14]), bottom: pick([3, 4, 8, 9, 9]), shoes: pick([1, 1, 1, 3]), hat: rnd() < .6 ? 0 : pick([1, 2, 3, 5]) });
  else { Object.assign(a, { body: pick([0, 0, 1]), hair: 1 + Math.floor(rnd() * 14), eyes: Math.floor(rnd() * 7), beard: 0, top: Math.floor(rnd() * 12) }); if (rnd() < .6) a.hat = 0; }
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
  return big.toDataURL();
}
function doll(a) {
  const skin = SKIN[a.skin], hc = HAIR_COLORS[a.hairColor], tc = COLORS[a.topColor], bc = PARTS.bottomColor.colors[a.bottomColor];
  const guy = a.body === 2, g = guy ? { s: 38, b: 40, w: 42, h: 42 } : a.body ? { s: 40, b: 42, w: 44, h: 43 } : { s: 44, b: 45, w: 48, h: 43 }; // ombro, busto, cintura, quadril
  const top = TOPS[a.top], pose = POSES[a.pose], ic = COLORS[a.itemColor];
  const arms = [pose.l(g.s), mir(pose.r(g.s))];
  const inked = mix(skin, '#22343c', .72), flower = ['.t.t.', 'tt.tt', '..t..', 'tt.tt', '.t.t.'], wave = ['tt.', '.tt', 'tt.', 't.t', '.tt'];
  const arm = ([d, x, y], side) => {
    // tatuagens: florzinhas e ondas alternadas, sempre dentro do contorno do braço
    const pat = a.tattoo & (side + 1) ? (X, Y) => { const j = Math.floor(Y / 6), row = ((Y % 6) + 6) % 6; return row < 5 && ((j + side) & 1 ? flower : wave)[row][((X + j) % (((j + side) & 1) ? 5 : 3) + 5) % (((j + side) & 1) ? 5 : 3)] === 't' ? inked : null; } : null;
    part(d, skin, { w: guy ? 7 : 6, pat });
    if (top.sl) part(d, tc, { w: (top.sl > 20 ? 8 : 9) + (guy ? 1 : 0), dash: Math.min(top.sl, 38) });
    part(circ(x, y, 3), skin);
  };
  const [, r] = arms;
  pose.back?.(ic, r[1], r[2]);
  HAIR[a.hair][1]?.(hc);
  if (!pose.front) arms.forEach(arm);
  // corpo
  if (top.dress || SHORT(a.bottom)) both('M42 92L55 94L54 140L52 184L45 184L44 142Z', skin);
  part(`M${guy ? 50 : 51} 40L${guy ? 50 : 51} 47L${g.s + 1} 49C${g.s - 2} 50 ${g.s - 2} 54 ${g.s - 1} 57L${g.b} 64L${g.w} 78L${g.h - 1} 94L${111 - g.h} 94L${110 - g.w} 78L${110 - g.b} 64L${111 - g.s} 57C${112 - g.s} 54 ${112 - g.s} 50 ${109 - g.s} 49L${guy ? 60 : 59} 47L${guy ? 60 : 59} 40Z`, skin);
  dot(55, 86, mix(skin, INK, .5)); line('M52 44C54 46 57 46 58 44', mix(skin, INK, .3));
  const sc = lum(tc) > 235 ? '#ff9ad0' : tc, boot = a.shoes === 2;
  if (!boot || !SHORT(a.bottom) || a.bottom === 7) SHOES[a.shoes][1](sc, skin);
  if (!top.dress) { BOTTOMS[a.bottom][1](bc); line('M43 93L67 93', mix(bc, INK, .55), 2); dot(55, 93, '#ffe9a0'); dot(56, 93, '#ffe9a0'); }
  if (boot && (top.dress || (SHORT(a.bottom) && a.bottom !== 7))) SHOES[2][1](sc, skin);
  if (top.under) TOPS[1].d(top.under === tc ? '#ffffff' : top.under, g);
  top.d(tc, g);
  if (pose.front) arms.forEach(arm);
  const bare = a.eyes === 7, lip = mix(skin, '#e0245e', (a.skin > 3 ? .42 : .6) * (bare ? .35 : 1)), dk = mix(skin, INK, .38);
  both(circ(42, 28, 2.5), skin);
  part(guy ? 'M42 23C41 12 47 9 55 9C63 9 69 12 68 23L67 35C65 40 60 43 55 43C50 43 45 40 43 35Z' : 'M42 23C41 12 47 9 55 9C63 9 69 12 68 23C68 33 61 42 55 43C49 42 42 33 42 23Z', skin);
  if (!bare) for (const [x, y] of [[45, 32], [47, 32], [46, 33], [48, 33], [62, 33], [64, 33], [63, 32], [65, 32]]) dot(x, y, mix(skin, '#ff4f7f', .35));
  BEARDS[a.beard][1]?.(hc);
  const map = { k: INK, w: '#ffffff', i: IRIS[a.iris], d: dk, s: mix('#7fc8ff', tc, .3), l: mix(lip, INK, .25), L: lip, p: '#ff6f92' };
  const eye = (rows, x, f) => sprite(rows, x, 28 - rows.length + (a.eyes === 4 ? 0 : 1), map, f);
  if (a.eyes === 3) { eye(EYES[0][1], 45); eye(['.......', 'k.....k', '.kkkkk.', '.......'], 58, true); } else { eye(EYES[a.eyes][1], 45); eye(EYES[a.eyes][1], 58, true); }
  const brow = mix(hc, INK, .45), by = a.eyes === 1 ? 20 : 21;
  const br = bare ? ['.bbbbbb', 'bbbbbb.'] : ['..bbbbb', 'bb.....']; sprite(br, 45, by - 1, { b: brow }); sprite(br, 58, by - 1, { b: brow }, true);
  sprite(['.d', 'd.', 'dd'], 55, 29, { d: dk });
  const m = MOUTHS[a.mouth][1]; sprite(m, 55 - Math.floor(m[0].length / 2), 35, map);
  HAIR[a.hair][2]?.(hc);
  GLASSES[a.glasses][1]?.();
  if (a.hat) HATS[a.hat][1](COLORS[a.hatColor]);
  if (pose.item) { pose.item(ic, r[1], r[2]); if (pose.hidden) { /* a bola cobre a mão */ } else if (!pose.front) part(circ(r[1], r[2], 3), skin); else arms.forEach(([, x, y], i) => part(circ(x + (i ? 5 : -5), y, 3), skin)); }
}

const cache = new Map();
function memo(key, make) {
  if (!cache.has(key)) { if (cache.size > 600) cache.clear(); cache.set(key, make()); }
  return cache.get(key);
}
const img = href => `<image href="${href}" width="${DOLL_W}" height="${DOLL_H}" class="px"/>`;

const ruler = document.createElement('canvas').getContext('2d');
export function tag(name, host) {
  let fs = 34;
  const width = () => { ruler.font = `400 ${fs}px "Jersey 10", monospace`; return ruler.measureText(name).width; };
  while (width() > 140 && fs > 18) fs--;
  const w = Math.round(Math.max(56, width() + 22) / U) * U, h = 32.5, x = CX - w / 2, y = 277.5;
  const b = (X, Y, ww, hh, f) => `<rect x="${X}" y="${Y}" width="${ww}" height="${hh}" fill="${f}"/>`;
  return `<g shape-rendering="crispEdges">${b(x, y - U, w, h + 2 * U, INK)}${b(x - U, y, w + 2 * U, h, INK)}${b(x, y, w, h, host ? '#ff4fa8' : '#fff')}${b(x, y, w, U, host ? '#ffb3dc' : '#ffffff')}${b(x, y + h - U, w, U, host ? '#c21f78' : '#d9c6f5')}</g>` +
    `<text x="${CX}" y="${y + h / 2 + fs * .3}" text-anchor="middle" font-size="${fs}" fill="${host ? '#fff' : '#6a1fb0'}" class="tag">${esc(name)}</text>`;
}

// Devolve o conteúdo SVG (sem a tag <svg>) de uma doll
export function drawAvatar(raw, name = '', host = false) {
  const a = normalize(raw), s = img(memo(Object.values(a).join('.'), () => render(() => doll(a))));
  return s + (name ? tag(name, host) : '');
}
