import { PARTS, drawAvatar, normalize, randomAvatar } from './avatar.js';
import { createScene } from './scene.js';
import { listGuests, loadHost, saveGuest, saveHost, mine, POLL } from './store.js';
import { PARTY } from './config.js';

const $ = id => document.getElementById(id);
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const query = new URLSearchParams(location.search);
const editHost = local && query.has('eu');              // ?eu       monta o boneco de quem faz aniversário
const demo = local ? Math.min(150, +query.get('demo') || 0) : 0; // ?demo=20  gente de mentira, nada é salvo
// ?teste    respostas só neste computador, sem tocar na planilha (ver store.js)

const scene = createScene($('scene'));
let host, avatar = randomAvatar(), cat = 'hair', busy = false;

const FAKE = ['Ana', 'Beto', 'Carol', 'Davi', 'Duda', 'Edu', 'Fê', 'Gabi', 'Hugo', 'Isa', 'João', 'Ju', 'Leo', 'Lia', 'Malu', 'Nando', 'Olívia', 'Pedro', 'Rafa', 'Sofia', 'Téo', 'Vini', 'Yasmin', 'Maria Fernanda'];
function fakeGuests(n) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, i) => ({ id: 'demo' + i, name: FAKE[i % FAKE.length], avatar: randomAvatar(rnd), going: i % 5 !== 4 }));
}

function showHost() {
  scene.setHost(host);
  document.title = PARTY.title(host.name);
  $('title').textContent = document.title.replace(' ', '\n'); // sempre em duas linhas
}
// Os primeiros "não vou" foram salvos sem doll: ganham uma sorteada pelo id, sempre a mesma, até responderem de novo
function withDoll(g) {
  if (g.going !== false || Object.keys(g.avatar ?? {}).length) return g;
  let s = parseInt(String(g.id).slice(0, 7), 16) || 7;
  return { ...g, avatar: randomAvatar(() => (s = (s * 16807) % 2147483647) / 2147483647) };
}
async function refresh() {
  const guests = [...await listGuests(), ...fakeGuests(demo)].map(withDoll);
  scene.setGuests(guests);
  const n = guests.filter(g => g.going !== false).length; // fantasmas não contam
  $('count').textContent = n === 1 ? '1 pessoa confirmada' : `${n} pessoas confirmadas`;
}
function buttonText() { $('open').textContent = editHost ? 'Montar minha doll' : mine() ? 'Mudar RSVP' : 'RSVP'; }

function preview() { $('preview').innerHTML = drawAvatar(avatar, $('name').value.trim(), editHost); }
const tone = c => parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16);
function builder() {
  const keys = Object.keys(PARTS).filter(k => !PARTS[k].sub);
  $('cats').innerHTML = keys.map(k => `<button type="button" data-cat="${k}" aria-pressed="${k === cat}">${PARTS[k].label}</button>`).join('');
  const swatches = k => `<div class="colors" role="group" aria-label="${PARTS[k].label}">${PARTS[k].colors.map((c, i) => [c, i]).sort((a, b) => PARTS[k].byTone ? tone(b[0]) - tone(a[0]) : 0).map(([c, i]) =>
    `<button type="button" data-k="${k}" data-i="${i}" style="--c:${c}" aria-label="${PARTS[k].label} ${i + 1}" aria-pressed="${avatar[k] === i}"></button>`).join('')}</div>`;
  const p = PARTS[cat], showColor = p.color && (!p.colorIf || p.colorIf.includes(avatar[cat]));
  $('opts').innerHTML = (p.colors ? swatches(cat) : '') + (showColor ? swatches(p.color) : '') + (p.names ? `<div class="grid">${p.names.map((n, i) =>
    `<button type="button" data-k="${cat}" data-i="${i}" aria-label="${n}" title="${n}" aria-pressed="${avatar[cat] === i}"><svg viewBox="${p.box ?? '65 5 170 190'}">${drawAvatar({ ...avatar, ...(cat === 'pose' ? {} : { pose: 0 }), ...(['pose', 'extra'].includes(cat) ? {} : { extra: 0 }), ...(['hair', 'eyes', 'mouth', 'beard', 'glasses'].includes(cat) ? { hat: 0 } : {}), ...(cat === 'tattoo' ? { top: 3 } : {}), ...(cat === 'bottom' ? { top: [0, 1, 2, 3, 4, 5].includes(avatar.top) ? avatar.top : 0 } : {}), [cat]: i })}</svg></button>`).join('')}</div>` : '');
  preview();
}
function redraw(sel) { // mantém rolagem e foco ao redesenhar
  const top = $('opts').scrollTop; builder(); $('opts').scrollTop = top;
  document.querySelector(sel)?.focus({ preventScroll: true });
}

$('cats').onclick = e => { const b = e.target.closest('[data-cat]'); if (b) { cat = b.dataset.cat; redraw(`[data-cat="${cat}"]`); $('opts').scrollTop = 0; } };
$('opts').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { avatar[b.dataset.k] = +b.dataset.i; redraw(`[data-k="${b.dataset.k}"][data-i="${b.dataset.i}"]`); } };
$('name').oninput = () => { $('err').textContent = ''; preview(); };
$('random').onclick = () => { avatar = randomAvatar(); builder(); };

function setBusy(b) { busy = b; $('yes').disabled = $('no').disabled = b; }
function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), 4500); }

$('open').onclick = () => {
  const me = editHost ? host : mine();
  if (me) { $('name').value = me.name; avatar = Object.keys(me.avatar ?? {}).length ? normalize(me.avatar) : avatar; }
  $('dlgTitle').textContent = editHost ? 'Sua doll' : 'Entrar na foto';
  $('yes').textContent = editHost ? 'Salvar' : 'Eu vou!';
  $('no').hidden = editHost;
  $('err').textContent = ''; builder();
  $('dlg').showModal();
};
$('close').onclick = () => $('dlg').close();

async function answer(going) {
  if (busy) return;
  const name = $('name').value.trim().replace(/\s+/g, ' ');
  if (!name) { $('err').textContent = 'Escreve seu nome primeiro.'; $('name').focus(); return; }
  const btn = $(going ? 'yes' : 'no'), label = btn.textContent;
  setBusy(true); btn.textContent = 'Enviando...'; $('err').textContent = '';
  try {
    if (editHost) { host = { name, avatar: { ...avatar } }; await saveHost(host); showHost(); }
    else await saveGuest({ name, going, avatar: { ...avatar } });
    $('dlg').close(); buttonText();
    toast(editHost ? 'Sua doll foi salva.' : going ? `${name}, você está na foto!` : `Que pena, ${name}! Sua doll virou fantasma.`);
    refresh().catch(console.error);
  } catch (e) { $('err').textContent = `Não salvou: ${e.message}. Tente de novo.`; }
  finally { setBusy(false); btn.textContent = label; }
}
$('form').onsubmit = e => { e.preventDefault(); answer(true); };
$('no').onclick = () => answer(false);

for (const k of ['when', 'what', 'where', 'address']) $(k).textContent = PARTY[k];
$('where').href = PARTY.maps;
buttonText();
await document.fonts.load('400 34px "Jersey 10"').catch(() => {});
host = await loadHost();
showHost();
const poll = () => refresh().catch(() => { if ($('count').textContent === 'Contando...') $('count').textContent = 'Não consegui carregar a lista'; });
await poll();
setInterval(() => { if (!document.hidden) poll(); }, POLL);
