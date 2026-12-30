// A foto da turma: aniversariante no meio, convidados em volta, câmera que se afasta.
import { drawAvatar, drawGhost, bounds, tag, CX, FEET } from './avatar.js';
const DX = 200, DY = 255, HOST = 1.2, NS = 'http://www.w3.org/2000/svg';
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Lugares de uma fileira, do meio para as pontas. Fileiras vizinhas são desencontradas para ninguém tampar ninguém
function row(r, count) {
  const xs = [];
  for (let c = -count; c <= count; c++) {
    if (!r && !c) continue; // lugar de quem faz aniversário
    let x = (c + (r & 1 ? .5 : 0)) * DX;
    if (!r) x += Math.sign(x) * 24; // folga para quem está no meio, que é maior
    xs.push({ x, y: r * DY });
  }
  return xs.sort((p, q) => Math.abs(p.x) - Math.abs(q.x) || p.x - q.x).slice(0, count);
}
// Testa as fileiras possíveis e fica com o arranjo em que as dolls aparecem maiores na tela.
// Entre arranjos quase iguais, ganha o de menos fileiras: primeiro abre para os lados.
// going = quem vai, em volta do meio; away = quem não vai, sempre nas fileiras do fundo
function layout(going, away, w, h) {
  const options = [], max = n => Math.min(n, 2 + Math.ceil(Math.sqrt(n) * 2));
  for (let rows = 1; rows <= max(going) + 1; rows++) {
    const down = Math.floor((rows - 1) / 2), up = rows - 1 - down;
    const all = [];
    for (let r = -up; r <= down; r++) all.push(...row(r, going));
    const front = all.sort((p, q) => Math.abs(p.x) - Math.abs(q.x) || Math.abs(p.y) - Math.abs(q.y) || p.y - q.y || p.x - q.x).slice(0, going);
    const top = Math.round(Math.min(0, ...front.map(p => p.y)) / DY);
    for (let lines = away ? 1 : 0; lines <= max(away); lines++) {
      const back = [];
      for (let i = 1, left = away; i <= lines; i++) { const k = Math.ceil(left / (lines - i + 1)); back.push(...row(top - i, k)); left -= k; }
      const pos = [...front, ...back], xs = pos.map(p => p.x), ys = pos.map(p => p.y);
      const width = 2 * Math.max(150, ...xs.map(x => Math.abs(x) + 112)); // igual dos dois lados do centro
      const height = Math.max(0, ...ys) + FEET + 12 - Math.min(FEET * (1 - HOST), ...ys);
      options.push({ pos, rows: rows + lines, size: Math.min(w / width, h / height) });
    }
  }
  const best = Math.max(...options.map(o => o.size));
  return options.filter(o => o.size >= best * .96).sort((p, q) => p.rows - q.rows || q.size - p.size)[0].pos;
}

export function createScene(svg) {
  let host, guests = [], view = null, raf = 0, known = null;
  const people = new Map();

  function place(key, x, y, scale, html, fresh, title, z = y, ghost = false) {
    let el = people.get(key);
    if (!el) {
      el = document.createElementNS(NS, 'g');
      el.innerHTML = '<g class="person"></g>';
      people.set(key, el);
    }
    if (el._html !== html) { el.firstChild.innerHTML = html; el._html = html; }
    el.firstChild.classList.toggle('ghost', ghost);
    if (fresh) el.firstChild.classList.add('arrive');
    el.setAttribute('transform', `translate(${x - CX * scale} ${y + FEET * (1 - scale)}) scale(${scale})`);
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', title);
    el._y = z; return el;
  }
  function render(animate = true) {
    if (!host) return;
    const box = svg.getBoundingClientRect(), going = guests.filter(g => g.going !== false).length, keep = new Set();
    const pos = layout(going, guests.length - going, box.width || 3, box.height || 2);
    const els = [];
    // Corpo e etiqueta vão separados: as etiquetas ficam por cima de todo mundo e nenhum nome some
    const add = (key, x, y, scale, p, fresh, isHost, ghost = false) => {
      keep.add(key).add(key + ':tag');
      els.push(place(key, x, y, scale, ghost ? drawGhost(p.avatar) : drawAvatar(p.avatar), fresh, ghost ? `${p.name}, não vai` : p.name, y, ghost));
      const t = place(key + ':tag', x, y, scale, tag(p.name, isHost, ghost), fresh, '', y + 1e6);
      t.setAttribute('aria-hidden', 'true'); els.push(t);
    };
    add('host', 0, 0, HOST, host, false, true);
    guests.forEach((g, i) => {
      add(g.id, pos[i].x, pos[i].y, 1, g, known && !known.has(g.id), false, g.going === false);
    });
    for (const [k, el] of people) if (!keep.has(k)) { el.remove(); people.delete(k); }
    els.sort((p, q) => p._y - q._y).forEach((el, i) => { if (svg.children[i] !== el) svg.insertBefore(el, svg.children[i] ?? null); });

    let x0 = -150, x1 = 150, y0 = FEET * (1 - HOST) + 5, y1 = FEET + 12;
    // enquadra o desenho inteiro de cada um, com folga para o fantasma flutuar (20px no style.css)
    const frame = (p, x, y, scale, ghost) => {
      const b = bounds(p.avatar, ghost), top = y + FEET * (1 - scale) + b.top * scale - (ghost ? 20 : 0);
      x0 = Math.min(x0, x + b.left * scale - 6); x1 = Math.max(x1, x + b.right * scale + 6); y0 = Math.min(y0, top - 6);
    };
    frame(host, 0, 0, HOST, false);
    pos.forEach((p, i) => {
      x0 = Math.min(x0, p.x - 112); x1 = Math.max(x1, p.x + 112); y0 = Math.min(y0, p.y + 10); y1 = Math.max(y1, p.y + FEET + 12);
      frame(guests[i], p.x, p.y, 1, guests[i].going === false);
    });
    const half = Math.max(-x0, x1); // quem faz aniversário fica sempre no centro da tela
    zoom([-half, y0, half * 2, y1 - y0], animate && !calm.matches);
  }
  function zoom(to, animate) {
    cancelAnimationFrame(raf);
    const from = view, t0 = performance.now();
    const set = v => { view = v; svg.setAttribute('viewBox', v.map(n => n.toFixed(1)).join(' ')); };
    if (!from || !animate || document.hidden) return set(to);
    const tick = t => {
      const k = Math.min(1, Math.max(0, (t - t0) / 1100)), e = 1 - (1 - k) ** 4;
      set(from.map((v, i) => v + (to[i] - v) * e));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  new ResizeObserver(() => render(false)).observe(svg);
  return {
    setHost(h) { host = h; render(); },
    // quem vai fica mais perto do meio; os fantasmas, no fundo
    setGuests(g) { guests = [...g.filter(x => x.going !== false), ...g.filter(x => x.going === false)]; render(); known = new Set(g.map(x => x.id)); },
  };
}
