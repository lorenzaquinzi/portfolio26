// Único lugar que sabe onde as respostas são guardadas:
// na planilha do Google (SHEET_URL em config.js) ou, sem ela, no servidor local.
import { SHEET_URL as REAL } from './config.js';

// http://localhost:4321/?teste usa só o servidor local: nada chega na planilha de verdade
const TEST = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('teste');
const SHEET_URL = TEST ? '' : REAL, KEY = TEST ? 'rsvp-teste' : 'rsvp';

async function call(url, opts = {}) {
  const r = await fetch(url, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data.error) throw Object.assign(new Error(data.error || 'Não deu para salvar'), { status: data.status ?? r.status });
  return data;
}
const json = (method, body, headers = {}) => ({ method, headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

// A planilha só manda a lista de novo quando algo mudou
let last = { rev: '', guests: [] };
export async function listGuests() {
  if (!SHEET_URL) return call('api/guests');
  const r = await call(`${SHEET_URL}?rev=${encodeURIComponent(last.rev)}`);
  if (!r.same) {
    if (!Array.isArray(r.guests)) throw new Error('A planilha não respondeu como esperado');
    // 'away' (quem não vai) só existe na versão nova do script da planilha
    last = { rev: r.rev, guests: [...r.guests, ...(r.away ?? []).map(g => ({ ...g, going: false }))] };
  }
  return last.guests;
}
export const POLL = SHEET_URL ? 45000 : 15000;
// Texto puro, e não JSON: o Apps Script não aceita a checagem extra que o navegador faria
const put = (g, me) => SHEET_URL
  ? call(SHEET_URL, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...g, id: me?.id, token: me?.token }) })
  : me ? call(`api/guests/${me.id}`, json('PUT', g, { 'x-token': me.token })) : call('api/guests', json('POST', g));
export const loadHost = () => call('host.json', { cache: 'no-store' });
export const saveHost = h => call('api/host', json('PUT', h));

export const mine = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export async function saveGuest(g) {
  const me = mine();
  let r;
  if (me) {
    try { r = await put(g, me); }
    catch (e) { if (e.status !== 404) throw e; }
  }
  r ??= await put(g);
  if (!r.id) throw new Error('A resposta não foi confirmada');
  try { localStorage.setItem(KEY, JSON.stringify({ ...r, ...g })); } catch { /* sem espaço ou modo privado: a resposta já foi salva */ }
  return r;
}
