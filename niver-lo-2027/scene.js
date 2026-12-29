// A foto da turma: aniversariante no meio, convidados em volta, câmera que se afasta.
import { drawAvatar, tag, CX, FEET } from './avatar.js';
const DX = 200, DY = 255, HOST = 1.2, NS = 'http://www.w3.org/2000/svg';
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function slots(n, aspect) {
  const all = [], R = 2 + Math.ceil(Math.sqrt(n) * 2);
  for (let r = -R; r <= R; r++) for (let c = -R; c <= R; c++) {
    if (!r && !c) continue;
    let x = (c + (r & 1 ? .5 : 0)) * DX;
    if (!r) x += Math.sign(x) * 24; // folga para quem está no meio, que é maior
    all.push({ x, y: r * DY, d: Math.hypot(x / aspect, r * DY * 1.05) + (x > 0 ? 0 : 1) + (r > 0 ? 2 : 0) });
  }
  return all.sort((a, b) => a.d - b.d).slice(0, n);
}

export function createScene(svg) {
  let host, guests = [], view = null, raf = 0, known = null;
  const people = new Map();
  const aspect = () => { const b = svg.getBoundingClientRect(); return b.height ? b.width / b.height : 1.5; };

  function place(key, x, y, scale, html, fresh, title, z = y) {
    let el = people.get(key);
    if (!el) {
      el = document.createElementNS(NS, 'g');
      el.innerHTML = '<g class="person"></g>';
      people.set(key, el);
    }
    if (el._html !== html) { el.firstChild.innerHTML = html; el._html = html; }
    if (fresh) el.firstChild.classList.add('arrive');
    el.setAttribute('transform', `translate(${x - CX * scale} ${y + FEET * (1 - scale)}) scale(${scale})`);
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', title);
    el._y = z; return el;
  }
  function render(animate = true) {
    if (!host) return;
    const a = aspect(), pos = slots(guests.length, a), keep = new Set();
    const els = [];
    // Corpo e etiqueta vão separados: as etiquetas ficam por cima de todo mundo e nenhum nome some
    const add = (key, x, y, scale, p, fresh, isHost) => {
      keep.add(key).add(key + ':tag');
      els.push(place(key, x, y, scale, drawAvatar(p.avatar), fresh, p.name));
      const t = place(key + ':tag', x, y, scale, tag(p.name, isHost), fresh, '', y + 1e6);
      t.setAttribute('aria-hidden', 'true'); els.push(t);
    };
    add('host', 0, 0, HOST, host, false, true);
    guests.forEach((g, i) => {
      add(g.id, pos[i].x, pos[i].y, 1, g, known && !known.has(g.id), false);
    });
    for (const [k, el] of people) if (!keep.has(k)) { el.remove(); people.delete(k); }
    els.sort((p, q) => p._y - q._y).forEach((el, i) => { if (svg.children[i] !== el) svg.insertBefore(el, svg.children[i] ?? null); });

    let x0 = -150, x1 = 150, y0 = FEET * (1 - HOST) + 5, y1 = FEET + 12;
    for (const p of pos) { x0 = Math.min(x0, p.x - 112); x1 = Math.max(x1, p.x + 112); y0 = Math.min(y0, p.y + 10); y1 = Math.max(y1, p.y + FEET + 12); }
    zoom([x0, y0, x1 - x0, y1 - y0], animate && !calm.matches);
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
    setGuests(g) { guests = g; render(); known = new Set(g.map(x => x.id)); },
  };
}
