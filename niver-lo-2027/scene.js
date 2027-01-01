// A foto da turma: aniversariante no meio, convidados em volta, câmera que se afasta.
import { drawAvatar, drawGhost, bounds, head, tag, tagWidth, CHIN, CX, FEET } from './avatar.js';
const DX = 200, HOST = 1.2, NS = 'http://www.w3.org/2000/svg';
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Lugares de uma fileira, do meio para as pontas. Fileiras vizinhas são desencontradas para ninguém tampar ninguém
function row(r, count) {
  const xs = [];
  for (let c = -count; c <= count; c++) {
    if (!c && (r === 0 || r === -2)) continue; // lugar de quem faz aniversário, e o que fica logo atrás da cabeça
    let x = (c + (r & 1 ? .5 : 0)) * DX;
    if (!r) x += Math.sign(x) * 24; // folga para quem está no meio, que é maior
    xs.push({ x, r });
  }
  return xs.sort((p, q) => Math.abs(p.x) - Math.abs(q.x) || p.x - q.x).slice(0, count);
}

// Altura de cada etiqueta (0 = cintura, negativo = mais perto do peito) sem cobrir cabeça nem outra etiqueta.
// spots = [{ x, y, scale, shape }], com y no topo do desenho. Devolve as alturas e quantas não couberam
const SHIFTS = [0, -12, 12, -24, 24, -36, 36, -48, 48, -60, 60, -72, -84, -96];
function placeTags(spots, limit = Infinity) {
  const heads = spots.map(({ x, y, scale, shape: s }) => ({ x0: x + s.left * scale, x1: x + s.right * scale, y0: y + (s.top - (s.ghost ? 20 : 0)) * scale, y1: y + CHIN * scale }));
  const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const done = [], shifts = [];
  let bad = 0;
  spots.forEach(({ x, y, scale, shape: s }, i) => { // i = 0 é quem faz aniversário: a etiqueta quase não sai da cintura
    const at = d => ({ x0: x - s.tag / 2 * scale - 2, x1: x + s.tag / 2 * scale + 2, y0: y + (273 + d) * scale, y1: y + (317 + d) * scale });
    const ok = bad > limit ? undefined : (i ? SHIFTS : SHIFTS.slice(0, 3)).find(d => { const t = at(d); return !heads.some((h, j) => j !== i && hit(t, h)) && !done.some(o => hit(t, o)); });
    if (ok === undefined) bad++;
    shifts.push(ok ?? 0); done.push(at(ok ?? 0));
  });
  return { shifts, bad };
}

// going = quem vai, sempre em volta do meio: dos lados, atrás e na frente. away = quem não vai, nas fileiras do fundo.
// Testa vários arranjos, do que deixa as dolls maiores para o menor, e fica com o primeiro em que nenhuma
// etiqueta cobre a cabeça de alguém. shapes = medidas de cada pessoa, começando por quem faz aniversário
function layout(going, away, w, h, shapes) {
  const options = [], max = n => Math.min(n, 2 + Math.ceil(Math.sqrt(n) * 2));
  for (let rows = going < 3 ? 1 : 3; rows <= (going < 3 ? 1 : max(going) + 1); rows++) {
    const down = Math.floor((rows - 1) / 2), up = rows - 1 - down;
    const all = [];
    for (let r = -up; r <= down; r++) all.push(...row(r, going));
    const near = p => Math.abs(p.x) - (p.r ? 0 : 130); // primeiro os lados, depois atrás, depois na frente
    const front = all.sort((p, q) => near(p) - near(q) || Math.abs(p.r) - Math.abs(q.r) || p.r - q.r || p.x - q.x).slice(0, going);
    const top = Math.min(0, ...front.map(p => p.r));
    for (let lines = away ? 1 : 0; lines <= max(away); lines++) {
      const back = [];
      for (let i = 1, left = away; i <= lines; i++) { const k = Math.ceil(left / (lines - i + 1)); back.push(...row(top - i, k)); left -= k; }
      const pos = [...front, ...back], far = Math.max(0, ...pos.map(p => Math.abs(p.x)));
      const last = Math.max(0, ...pos.map(p => p.r)), first = Math.min(0, ...pos.map(p => p.r));
      for (const dy of [165, 180, 195, 210, 230]) {
        const height = last * dy + FEET + 12 - Math.min(FEET * (1 - HOST), first * dy);
        const fill = far ? Math.max(1, Math.min(1.5, (w / (h / height) / 2 - 112) / far)) : 1; // abre até ocupar a largura
        for (const spread of new Set([1, 1.1, 1.2, 1.3, 1.4, 1.5, fill])) {
          const size = Math.min(w / (2 * Math.max(150, far * spread + 112)), h / height);
          options.push({ pos, dy, spread, size, score: size * .99 ** (rows + lines) * (1 + spread / 1000) });
        }
      }
    }
  }
  options.sort((p, q) => q.score - p.score);
  let best;
  for (const o of options.slice(0, 1500)) {
    const pos = o.pos.map(p => ({ x: p.x * o.spread, y: p.r * o.dy }));
    const spots = [{ x: 0, y: FEET * (1 - HOST), scale: HOST, shape: shapes[0] }, ...pos.map((p, i) => ({ ...p, scale: 1, shape: shapes[i + 1] }))];
    const { shifts, bad } = placeTags(spots, best ? best.bad - 1 : Infinity);
    if (!best || bad < best.bad) best = { pos, shifts, bad };
    if (!bad) break;
  }
  return best;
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
    const shapes = [host, ...guests].map(p => ({ ...head(p.avatar), tag: tagWidth(p.name), ghost: p.going === false }));
    const { pos, shifts } = layout(going, guests.length - going, box.width || 3, box.height || 2, shapes);
    const els = [];
    // Corpo e etiqueta vão separados: as etiquetas ficam por cima de todo mundo e nenhum nome some
    const add = (key, x, y, scale, p, fresh, isHost, shift, ghost = false) => {
      keep.add(key).add(key + ':tag');
      els.push(place(key, x, y, scale, ghost ? drawGhost(p.avatar) : drawAvatar(p.avatar), fresh, ghost ? `${p.name}, não vai` : p.name, y, ghost));
      const t = place(key + ':tag', x, y + shift * scale, scale, tag(p.name, isHost, ghost), fresh, '', y + 1e6);
      t.setAttribute('aria-hidden', 'true'); els.push(t);
    };
    add('host', 0, 0, HOST, host, false, true, shifts[0]);
    guests.forEach((g, i) => {
      add(g.id, pos[i].x, pos[i].y, 1, g, known && !known.has(g.id), false, shifts[i + 1], g.going === false);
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
