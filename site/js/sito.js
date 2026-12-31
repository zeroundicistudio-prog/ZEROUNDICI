import { CAPI, MISURE, TONI } from './catalogo.js';

const $ = (s) => document.querySelector(s);
const corpo = document.body, pagina = document.documentElement;
const CHAT = $('#whatsapp').href; // il numero si cambia in index.html
const fermo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ORDINE = Object.keys(CAPI); // anche l'ordine dei fotogrammi nelle strisce delle miniature
const DI = { sopra: ORDINE.filter((k) => CAPI[k].slot === 'sopra'), sotto: ORDINE.filter((k) => CAPI[k].slot === 'sotto') };
const numero = (x, d = 1) => x.toFixed(d).replace('.', ',');
const LETTERE = ['Zero', 'Un', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Otto', 'Nove', 'Dieci', 'Undici', 'Dodici', 'Tredici', 'Quattordici', 'Quindici', 'Sedici'];

// ================================================================ stato
const stato = { sopra: 'f051', sotto: 'p051', tono: 'bianco', quale: 'torace', misure: Object.fromEntries(MISURE.map((m) => [m.k, m.base])) };

// #look-f014-lino-nero, con in coda le misure se sono state toccate: -m186-99-77-94-47-58-81
function leggiIndirizzo() {
  const [, a, b, t, m] = /^#look-([a-z0-9]+)-([a-z0-9]+)-([a-z]+)(?:-m([\d-]+))?$/.exec(location.hash) ?? []; if (!a) return false;
  if (DI.sopra.includes(a)) stato.sopra = a; if (DI.sotto.includes(b)) stato.sotto = b; if (TONI[t]) stato.tono = t;
  m?.split('-').map(Number).forEach((x, i) => { const q = MISURE[i]; if (q && x >= q.da && x <= q.a) stato.misure[q.k] = x; }); return true;
}
const toccate = () => MISURE.some((m) => Math.abs(stato.misure[m.k] - m.base) > 0.3);
function scriviIndirizzo() {
  const m = toccate() ? '-m' + MISURE.map((q) => Math.round(stato.misure[q.k])).join('-') : '';
  try { history.replaceState(history.state, '', `#look-${stato.sopra}-${stato.sotto}-${stato.tono}${m}`); } catch { /* alcune cornici non lo permettono */ }
}
const daIndirizzo = leggiIndirizzo();
// aperta come artifact di Claude, la pagina si ricarica a ogni nuova versione: il look scelto torna al suo posto
const caldo = window.claude?.hot; const ripreso = (caldo?.ready ? await Promise.race([new Promise((r) => caldo.ready(r)), new Promise((r) => setTimeout(r, 500))]) : caldo?.data)?.stato;
if (ripreso) { if (CAPI[ripreso.sopra]) stato.sopra = ripreso.sopra; if (CAPI[ripreso.sotto]) stato.sotto = ripreso.sotto; if (TONI[ripreso.tono]) stato.tono = ripreso.tono; for (const m of MISURE) if (ripreso.misure?.[m.k] >= m.da && ripreso.misure[m.k] <= m.a) stato.misure[m.k] = ripreso.misure[m.k]; }

// ================================================================ comandi
const crea = (tag, attr = {}, ...figli) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attr)) if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); e.append(...figli); return e; };
const miniatura = (k) => { const i = crea('i', { ariaHidden: 'true' }); i.style.setProperty('--n', ORDINE.indexOf(k)); return i; };

for (const slot of ['sopra', 'sotto']) {
  $(`#scelta-${slot} .fila`).append(...DI[slot].map((k) => {
    const c = CAPI[k]; const input = crea('input', { type: 'radio', name: slot, value: k, id: `capo-${k}`, checked: stato[slot] === k }); input.addEventListener('change', () => vesti(slot, k));
    return crea('label', { className: 'capo', htmlFor: `capo-${k}`, title: `${c.nome} ${c.tipo}` }, input, miniatura(k), crea('b', {}, crea('span', {}, c.nome)), crea('span', { className: 'tipo' }, c.breve ?? c.tipo));
  }));
}
$('#scelta-tono .campioni').append(...Object.entries(TONI).map(([k, t]) => {
  const input = crea('input', { type: 'radio', name: 'tono', value: k, id: `tono-${k}`, checked: stato.tono === k, ariaLabel: t.nome }); input.addEventListener('change', () => tingi(k)); const i = crea('i'); i.style.setProperty('--c', t.campione);
  return crea('label', { className: 'campione', htmlFor: `tono-${k}`, title: t.nome }, input, i);
}));
for (const m of MISURE) {
  const input = crea('input', { type: 'range', id: `misura-${m.k}`, min: m.da, max: m.a, step: 0.5, value: stato.misure[m.k] }); const uscita = crea('output', { htmlFor: `misura-${m.k}` });
  const riga = crea('div', { className: 'cursore' }, crea('label', { htmlFor: `misura-${m.k}` }, m.nome), uscita, input); riga.dataset.k = m.k; $('.cursori').append(riga);
  input.addEventListener('input', () => { scegliMisura(m.k); cambiaMisura(m.k, +input.value); }); input.addEventListener('change', () => { scriviIndirizzo(); mostraScheda(); });
  for (const e of ['focus', 'pointerenter']) input.addEventListener(e, () => scegliMisura(m.k));
  const voce = crea('button', { type: 'button' }, m.nome); voce.dataset.k = m.k; voce.addEventListener('click', () => scegliMisura(m.k)); $('.voci').append(voce);
}
$('#metro').addEventListener('submit', (e) => e.preventDefault());
$('#base').addEventListener('click', () => { for (const m of MISURE) imponi(m.k, m.base); palco?.misura(scarti()); mostraMisure(); mostraScheda(); scriviIndirizzo(); });
$('#gira').addEventListener('click', () => palco?.gira(1));
$('#sorprendimi').addEventListener('click', () => {
  const altro = (lista, ora) => { const l = lista.filter((x) => x !== ora); return l[Math.floor(Math.random() * l.length)]; };
  tingi(altro(Object.keys(TONI), stato.tono)); vesti('sopra', altro(DI.sopra, stato.sopra)); vesti('sotto', altro(DI.sotto, stato.sotto)); palco?.gira(Math.random() < 0.5 ? 1 : -1);
});
$('#copia').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(testoScheda()); $('#esito').textContent = 'Scheda copiata.'; } catch { $('#esito').textContent = `Il browser non permette la copia. Scrivici al ${$('#telefono').textContent}.`; }
});

// ================================================================ azioni
let palco = null, regia = null;

function vesti(slot, k) { stato[slot] = k; $(`#capo-${k}`).checked = true; palco?.vesti(slot, k).then(mostraConti); mostraLook(); scriviIndirizzo(); }

function tingi(k, direzione) {
  const prima = stato.tono; stato.tono = k; $(`#tono-${k}`).checked = true; if (prima === k) return;
  if (palco) { for (const e of BLOCCHI) e.dataset.tono ??= prima; palco.mondo(k, { direzione }); }
  vestiPagina(); mostraLook(); scriviIndirizzo();
}

// durante l'onda ogni blocco di testo tiene il colore di prima finché il fronte non gli passa dietro
const BLOCCHI = [...document.querySelectorAll('.testata > *, .scena > :not(.scheda), .quota, .etichette')]; let virano = false;
function vira() {
  if (!palco.onda && !virano) return; virano = !!palco.onda;
  for (const e of BLOCCHI) { if (!e.dataset.tono || e.dataset.tono === stato.tono) { if (!virano) delete e.dataset.tono; continue; } const r = e.getBoundingClientRect(); if (palco.passata(r.x + r.width / 2, r.y + r.height / 2)) e.dataset.tono = stato.tono; }
}

const scarti = () => Object.fromEntries(MISURE.map((m) => [m.k, stato.misure[m.k] - m.base]));
const imponi = (k, x) => { stato.misure[k] = x; $(`#misura-${k}`).value = x; };
function cambiaMisura(k, x) {
  // finché nessuno le tocca, manica e gamba restano in proporzione all'altezza
  const segue = (q) => Math.round((q.base * stato.misure.altezza / MISURE[0].base) * 2) / 2; const libere = k === 'altezza' ? MISURE.filter((q) => /manica|gamba/.test(q.k) && Math.abs(stato.misure[q.k] - segue(q)) < 0.3) : [];
  stato.misure[k] = x; for (const q of libere) imponi(q.k, segue(q)); mostraMisure(); palco?.misura(scarti());
}

function vestiPagina() { corpo.dataset.tono = stato.tono; document.querySelector('meta[name=theme-color]').content = TONI[stato.tono].parete; $('#nome-tono').textContent = TONI[stato.tono].nome; }

function scegliMisura(k) {
  stato.quale = k; for (const r of document.querySelectorAll('.cursore')) r.toggleAttribute('data-attivo', r.dataset.k === k); for (const v of document.querySelectorAll('.voci button')) v.setAttribute('aria-pressed', v.dataset.k === k);
}

// ================================================================ testi che dipendono dalle scelte
const intero = (k) => `${CAPI[k].nome} · ${CAPI[k].tipo}`;
const scrivi = (dato, testo) => { for (const e of document.querySelectorAll(`[data-dato="${dato}"]`)) if (e.textContent !== testo) e.textContent = testo; };

function mostraLook() {
  $('#note').replaceChildren(...['sopra', 'sotto'].map((s) => { const c = CAPI[stato[s]]; return crea('p', {}, crea('b', {}, `${c.nome} ${c.tipo}`), c.testo); }));
  for (const s of ['sopra', 'sotto']) scrivi(`${s}-nome`, intero(stato[s])); mostraConti(); mostraScheda();
}

function mostraConti() {
  for (const s of ['sopra', 'sotto']) { const c = palco?.capi[stato[s]]; if (!c) continue; scrivi(`${s}-pannelli`, `${LETTERE[c.pannelli.length] ?? c.pannelli.length} pannelli.`); scrivi(`${s}-cuciture`, String(c.meta.cuciture.length)); }
}

function mostraMisure() { for (const m of MISURE) { const x = stato.misure[m.k]; const i = $(`#misura-${m.k}`); i.setAttribute('aria-valuetext', `${numero(x)} centimetri`); i.parentElement.querySelector('output').replaceChildren(numero(x), crea('small', {}, ' cm')); } }

const rigaMisure = () => MISURE.map((m) => `${m.nome.toLowerCase()} ${Math.round(stato.misure[m.k])}`).join(', ');
function testoScheda() {
  return ['Ciao ZEROUNDICI, vorrei prenotare una prova.', '', `Sopra: ${intero(stato.sopra)}`, `Sotto: ${intero(stato.sotto)}`, `Tono: ${TONI[stato.tono].nome}`, toccate() ? `Misure indicative in cm: ${rigaMisure()}` : 'Misure: da prendere insieme'].join('\n');
}
function mostraScheda() {
  $('#capi-scheda').replaceChildren(...['sopra', 'sotto'].map((s) => { const k = stato[s]; return crea('div', {}, miniatura(k), crea('p', {}, crea('b', {}, CAPI[k].nome), crea('span', {}, CAPI[k].tipo))); }));
  const righe = [['Tono', TONI[stato.tono].nome], ...MISURE.map((m) => [m.nome, `${Math.round(stato.misure[m.k])} cm`])];
  $('#righe').replaceChildren(...righe.map(([a, b]) => crea('div', {}, crea('dt', {}, a), crea('dd', {}, b)))); $('#whatsapp').href = `${CHAT}?text=${encodeURIComponent(testoScheda())}`; $('#esito').textContent = '';
}

vestiPagina(); mostraLook(); mostraMisure(); scegliMisura(stato.quale);
caldo?.snapshot?.(() => ({ stato }));

// ================================================================ scena
const PESO = 2_525_000; // byte dei modelli del primo caricamento, per la barra
async function avvia() {
  if (pagina.classList.contains('senza-3d')) return; // niente WebGL2: resta la pagina con le immagini
  const carico = $('#carico'); let presi = 0; const avanza = (n) => { presi += n; const q = Math.min(0.99, presi / PESO); carico.style.setProperty('--quanto', q); carico.textContent = `Carico la figura, ${Math.round(q * 100)}%`; };
  carico.hidden = false; avanza(0);
  const [{ Palco }, { Regia }] = await Promise.all([import('./palco.js'), import('./regia.js')]);
  const tela = $('#tela'); const tocco = window.matchMedia('(pointer: coarse)').matches; const p = new Palco(tela, { leggero: tocco, fermo });
  p.look.sopra = stato.sopra; p.look.sotto = stato.sotto;
  await Promise.all([p.carica(avanza), ...[stato.sopra, stato.sotto].map((k) => p.prendi(k, avanza))]);
  palco = p; regia = new Regia(p, { fermo }); if (stato.tono !== 'bianco') p.mondo(stato.tono, { subito: true }); p.misura(scarti(), true);

  // risoluzione: parte dal massimo utile e scende se la macchina fatica
  const massimo = Math.min(window.devicePixelRatio || 1, tocco ? 1.75 : 2); const fisso = +pagina.dataset.prova || 0; let dpr = fisso || massimo, tetto = massimo, media = 16, conta = 0;
  const adatta = () => { p.misuraTela(tela.clientWidth, tela.clientHeight, dpr); };
  const regola = (ms) => { media += (Math.min(ms, 80) - media) * 0.08; if (fisso || ++conta < 50) return; conta = 0; if (media > 25 && dpr > 0.8) { tetto = dpr * 0.96; dpr = Math.max(0.8, dpr * 0.82); adatta(); } else if (media < 17.5 && dpr < Math.min(massimo, tetto) - 0.05) { dpr = Math.min(massimo, tetto, dpr * 1.12); adatta(); } };
  let larga = 0, alta = 0; const ridisegna = () => { const w = tela.clientWidth, h = tela.clientHeight; if (w !== larga || h !== alta) { larga = w; alta = h; adatta(); } regia.misura(); };
  regia.cambia = (id) => {
    corpo.dataset.capitolo = id; corpo.toggleAttribute('data-presa', id === 'look' || id === 'su-misura'); for (const a of document.querySelectorAll('.indice a')) if (a.hash === `#${id}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  };
  if (fisso) window.prova = { p, regia }; // solo per strumenti/verifica.mjs, che scrive data-prova sulla pagina
  corpo.classList.add('con-3d'); ridisegna(); new ResizeObserver(ridisegna).observe(tela); new ResizeObserver(ridisegna).observe($('main')); document.fonts?.ready.then(ridisegna);
  if (daIndirizzo && window.scrollY < 10) window.scrollTo({ top: regia.capo('look') + 2, behavior: 'instant' });

  mostraConti(); interazioni(p, tela); const etichette = creaEtichette(p), quota = creaQuota(p); const piede = $('.piede'), testata = $('.testata'), scheda = $('.scheda'); let prima = performance.now(), pari = 0, viva = performance.now(); for (const e of ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel']) window.addEventListener(e, () => { viva = performance.now(); }, { passive: true });
  const giro = (ora) => {
    requestAnimationFrame(giro); const alto = piede.getBoundingClientRect().top; testata.toggleAttribute('data-via', regia.capitolo === 'prenota' && scheda.getBoundingClientRect().top < testata.offsetHeight); if (alto <= 0) { prima = ora; return; }
    if (ora - viva > 6000 && !p.onda && (pari ^= 1)) return; // a riposo basta metà dei fotogrammi
    const ms = ora - prima; prima = ora; if (!pari) regola(ms); regia.passo(Math.min(ms, 50) / 1000); p.metro.mostra(regia.misurando ? stato.quale : null); p.passo(ms / 1000); vira(); contaMetri(p); etichette(); quota();
  };
  regia.passo(0.016); p.passo(0.016); requestAnimationFrame((t) => { prima = t; giro(t); corpo.classList.add('pronto'); carico.hidden = true; });
  // gli altri capi arrivano dopo, uno alla volta
  p.scaldato = true; for (const k of ORDINE) { await new Promise((r) => setTimeout(r, 160)); await p.prendi(k).catch(() => {}); }
}

function contaMetri(p) { for (const s of ['sopra', 'sotto']) { const c = p.capi[stato[s]]; if (c) scrivi(`${s}-metri`, numero(c.metri * Math.min(1, Math.max(0, (p.fasi[s] - 0.5) / 0.5)))); } }

// ================================================================ puntatore: sguardo, giro, tocchi
function interazioni(p, tela) {
  let presa = null, ritorno = 0; const g = p.giro;
  const guarda = (x, y) => { const i = p.inq; const vx = tela.clientWidth * (0.5 + i.x.x), vy = tela.clientHeight * (0.5 - i.yv.x) - (1.744 - i.y.x) * p.px; const r = Math.max(tela.clientWidth, tela.clientHeight) * 0.5; p.guarda((x - vx) / r, (vy - y) / r); };
  window.addEventListener('pointermove', (e) => { guarda(e.clientX, e.clientY); if (!presa || e.pointerId !== presa.id) return; const dx = e.clientX - presa.x; presa.corsa = Math.max(presa.corsa, Math.hypot(dx, e.clientY - presa.y)); if (presa.corsa > 6) { const k = 5.2 / Math.max(420, tela.clientWidth * 0.55); g.extra = dx * k; const t = performance.now(); presa.v = presa.v * 0.6 + ((e.clientX - presa.ux) * k / Math.max(1, t - presa.t)) * 1000 * 0.4; presa.ux = e.clientX; presa.t = t; } }, { passive: true });
  tela.addEventListener('pointerdown', (e) => { guarda(e.clientX, e.clientY); if (!corpo.hasAttribute('data-presa') || e.button > 0) return; clearTimeout(ritorno); g.a = g.x; g.v = 0; presa = { id: e.pointerId, x: e.clientX, y: e.clientY, ux: e.clientX, t: performance.now(), inizio: e.timeStamp, v: 0, corsa: 0 }; });
  const lascia = (e, annullata) => {
    if (!presa || e.pointerId !== presa.id) return; const q = presa; presa = null; g.x += g.extra; g.extra = 0; const v = q.corsa > 6 && !annullata ? Math.max(-6, Math.min(6, q.v)) : 0; g.v = v; g.a = g.x + v * 0.28;
    ritorno = setTimeout(() => { g.a = Math.round(g.a / (2 * Math.PI)) * 2 * Math.PI; }, q.corsa > 6 ? 2200 : 0); if (!annullata && q.corsa <= 6 && e.timeStamp - q.inizio < 400 && regia.capitolo === 'look') tocca(p, tela, e.clientX, e.clientY);
  };
  window.addEventListener('pointerup', (e) => lascia(e, false)); window.addEventListener('pointercancel', (e) => lascia(e, true));
}

// un tocco sul capo passa al capo dopo, un tocco sulla parete al tono dopo
function tocca(p, tela, px, py) {
  const i = p.inq; const X = (px - tela.clientWidth * (0.5 + i.x.x)) / p.px, Y = i.y.x + (tela.clientHeight * (0.5 - i.yv.x) - py) / p.px; const dopo = (l, k) => l[(l.indexOf(k) + 1) % l.length];
  if (Math.abs(X) < 0.46 && Y > 0.94 && Y < 1.56) vesti('sopra', dopo(DI.sopra, stato.sopra)); else if (Math.abs(X) < 0.27 && Y > 0.06 && Y <= 0.94) vesti('sotto', dopo(DI.sotto, stato.sotto)); else if (Y > 0 && !(Math.abs(X) < 0.16 && Y < 1.95)) tingi(dopo(Object.keys(TONI), stato.tono), X < 0 ? 0 : Math.PI);
}

// ================================================================ etichette dei pannelli sulla parete
function creaEtichette(p) {
  const e = $('#etichette'); let di = null, span = []; const NOMI = [[/^davanti/, 'Davanti'], [/^dietro/, 'Dietro'], [/^manica/, 'Manica'], [/^polso/, 'Polsino'], [/^fondo/, 'Fondo'], [/^cappuccioC/, 'Striscia'], [/^cappuccio/, 'Cappuccio'], [/^collo/, 'Collo'], [/^cintura/, 'Cintura']];
  return () => {
    const qui = regia.capitolo === 'manifattura' && p.fasi.sopra < 0.24 && !p.cambi.sopra && regia.largo.matches; e.toggleAttribute('data-qui', qui); if (!qui) return; const c = p.capi[stato.sopra]; if (!c) return;
    if (di !== c) { di = c; span = c.pannelli.map((q) => crea('span', {}, NOMI.find(([r]) => r.test(q.nome))?.[1] ?? q.nome, ' ', crea('i', {}, `${Math.round((q.hi[0] - q.lo[0]) * 100)} × ${Math.round((q.hi[1] - q.lo[1]) * 100)} cm`))); e.replaceChildren(...span); }
    // dentro il pannello se c'è posto, altrimenti sotto; dove non sta, niente
    c.pannelli.forEach((q, k) => {
      const [x, y, r] = c.cuoreParete(k), scala = c.uniformi.uScalaP.value, w = (q.hi[0] - q.lo[0]) * scala, h = (q.hi[1] - q.lo[1]) * scala; const sta = r * p.px > 31, sotto = !sta && w * p.px > 116; span[k].style.visibility = sta || sotto ? 'visible' : 'hidden'; span[k].toggleAttribute('data-sotto', sotto);
      const a = sta ? p.punto(x, y) : p.punto(q.centro[0] - w / 2, q.centro[1] - h / 2); span[k].style.transform = sta ? `translate(${a.x}px, ${a.y}px) translate(-50%, -50%)` : `translate(${a.x}px, ${a.y + 24}px)`;
    });
  };
}

// ================================================================ la misura letta sul metro
function creaQuota(p) {
  const e = $('#quota'), n = document.createTextNode(''), sotto = crea('small'); e.append(n, sotto); const GIRO = new Set(['torace', 'vita', 'fianchi']); let ultimo = '';
  return () => {
    const m = p.metro; const a = m.corsa > 0.55 && m.nome ? m.ancora() : null; e.toggleAttribute('data-qui', !!a); if (!a) return; const s = p.schermo(a); const L = m.misura; const testo = `${numero(L)} cm`;
    if (testo + m.nome !== ultimo) { ultimo = testo + m.nome; n.data = testo; sotto.textContent = GIRO.has(m.nome) ? `sul capo, agio ${numero(Math.max(0, L - stato.misure[m.nome]), 0)}` : m.nome === 'altezza' ? 'da terra' : 'sul capo'; }
    // la scritta sta oltre il braccio, un filo la lega al nastro
    const fuori = m.nome === 'altezza' ? s.x + 12 : Math.max(s.x + 14, tela().clientWidth * (0.5 + p.inq.x.x) + 0.53 * p.px); const x = Math.min(tela().clientWidth - e.offsetWidth - 12, fuori); e.style.setProperty('--filo', `${m.nome === 'altezza' ? 0 : Math.max(0, x - s.x)}px`); e.style.transform = `translate(${x}px, ${Math.max(tela().clientWidth < 900 ? 60 : 74, s.y - 19)}px)`;
  };
}
const tela = () => $('#tela');

avvia().catch((e) => { console.error(e); corpo.classList.remove('con-3d'); pagina.classList.add('senza-3d'); $('#carico').hidden = true; });
