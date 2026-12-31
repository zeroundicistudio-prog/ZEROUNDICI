import { CAPI, MISURE, TONI } from './catalogo.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const corpo = document.body, pagina = document.documentElement;
const CHAT = $('#chat').href; // il numero si cambia in index.html, nella sezione Negozio
const fermo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ORDINE = Object.keys(CAPI); // anche l'ordine dei fotogrammi nelle strisce delle miniature
const DI = { sopra: ORDINE.filter((k) => CAPI[k].slot === 'sopra'), sotto: ORDINE.filter((k) => CAPI[k].slot === 'sotto') };
const COLORI = ['nero', 'bianco', 'rosso'];
const numero = (x) => (x % 1 ? x.toFixed(1).replace('.', ',') : String(x));

// ================================================================ stato
const stato = { sopra: DI.sopra[0], sotto: DI.sotto[0], tono: COLORI[0], quale: 'torace', misure: Object.fromEntries(MISURE.map((m) => [m.k, m.base])) };
const toccate = () => MISURE.some((m) => Math.abs(stato.misure[m.k] - m.base) > 0.3);

// #look-f014-lino-nero, con in coda le misure in millimetri se sono state toccate: -m1855-1020-775-940-440-575-820
function leggiIndirizzo() {
  const [, a, b, t, m] = /^#look-([a-z0-9]+)-([a-z0-9]+)-([a-z]+)(?:-m([\d-]+))?$/.exec(location.hash) ?? []; if (!a) return false;
  if (DI.sopra.includes(a)) stato.sopra = a; if (DI.sotto.includes(b)) stato.sotto = b; if (COLORI.includes(t)) stato.tono = t; for (const q of MISURE) stato.misure[q.k] = q.base;
  m?.split('-').forEach((x, i) => { const q = MISURE[i], cm = x / 10; if (q && cm >= q.da && cm <= q.a) stato.misure[q.k] = cm; }); return true;
}
const daIndirizzo = leggiIndirizzo();
let scelto = daIndirizzo; // finché non si sceglie nulla WhatsApp si apre con il solo saluto; dal configuratore porta sempre il look che si vede
const indirizzo = () => `#look-${stato.sopra}-${stato.sotto}-${stato.tono}${toccate() ? '-m' + MISURE.map((q) => Math.round(stato.misure[q.k] * 10)).join('-') : ''}`;
function scriviIndirizzo() { try { history.replaceState(history.state, '', indirizzo()); } catch { /* alcune cornici non lo permettono */ } }
function segnaScelta() { scelto = true; scriviIndirizzo(); mostraScelta(); }
// le voci della testata scrivono la loro scena nell'indirizzo: ci si rimette il look. Se arriva un altro look, da un link o tornando indietro, lo si indossa
window.addEventListener('hashchange', () => { if (leggiIndirizzo()) indossa(); else if (scelto) scriviIndirizzo(); });

// ================================================================ comandi
const crea = (tag, attr = {}, ...figli) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attr)) if (k in e) e[k] = v; else e.setAttribute(k, v); e.append(...figli); return e; };
const intero = (k) => `${CAPI[k].nome} ${CAPI[k].tipo}`;
const fila = (g) => $(`[data-di=${g}] .fila`);

for (const slot of ['sopra', 'sotto']) fila(slot).append(...DI[slot].map((k) => {
  const input = crea('input', { type: 'radio', name: slot, value: k, id: `capo-${k}`, checked: stato[slot] === k, ariaLabel: intero(k) }); input.addEventListener('click', () => vesti(slot, k)); // anche toccare quello già scelto è una scelta
  const l = crea('label', { className: 'pezzo', htmlFor: `capo-${k}` }, input, crea('i', { ariaHidden: 'true' })); l.style.setProperty('--n', ORDINE.indexOf(k));
  l.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') nomina(slot, k); }); l.addEventListener('pointerleave', () => nomina(slot, stato[slot])); return l; // il nome si legge prima di scegliere
}));
fila('colore').append(...COLORI.map((k) => {
  const input = crea('input', { type: 'radio', name: 'tono', value: k, id: `tono-${k}`, checked: stato.tono === k, ariaLabel: TONI[k].nome }); input.addEventListener('click', () => tingi(k));
  const l = crea('label', { className: 'pezzo tinta', htmlFor: `tono-${k}` }, input, crea('i', { ariaHidden: 'true' })); l.dataset.tono = k; return l;
}));
// un cursore solo in vista: quale, lo decide il punto toccato sul corpo
for (const m of MISURE) {
  const input = crea('input', { type: 'range', id: `misura-${m.k}`, min: m.da, max: m.a, step: 0.5, value: stato.misure[m.k], ariaLabel: m.nome }); input.style.setProperty('--cm', m.a - m.da); input.style.setProperty('--base', (m.base - m.da) / (m.a - m.da)); // la tacca lunga è la misura di partenza
  $('.cursori').append(input);
  for (const e of ['pointerdown', 'focus']) input.addEventListener(e, () => apri('misure')); input.addEventListener('input', () => cambiaMisura(m.k, +input.value)); input.addEventListener('change', segnaScelta);
  // il dito che passa sul righello per scorrere la pagina non deve cambiare la misura
  let prima = {}; input.addEventListener('pointerdown', () => { prima = { ...stato.misure }; }); input.addEventListener('pointercancel', () => { for (const q in prima) imponi(q, prima[q]); mostraMisure(); prendiMisure(); });
}
$('.foglio').addEventListener('submit', (e) => e.preventDefault());
for (const b of $$('[data-apre]')) b.addEventListener('click', () => apri(b.dataset.apre));
for (const a of $$('a[href="#configura"]:not([data-apre])')) a.addEventListener('click', () => { if (corpo.dataset.scheda === 'misure') apri('sopra'); });

// ================================================================ azioni
let palco = null, regia = null;

// la scheda aperta: decide l'inquadratura, il metro e, dove c'è poco posto, i comandi in vista
function apri(scheda) { corpo.dataset.scheda = scheda; regia?.guarda(scheda); for (const b of $$('.schede button')) b.setAttribute('aria-pressed', b.dataset.apre === scheda); segnaIndice(); }
function segnaIndice() {
  const qui = corpo.dataset.capitolo, misure = corpo.dataset.scheda === 'misure' && !!$('.indice a[data-apre]').offsetParent;
  for (const a of $$('.indice a:not(.bottone)')) if (a.hash === `#${qui}` && (qui !== 'configura' || misure === !!a.dataset.apre)) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
}

function vesti(slot, k) { stato[slot] = k; $(`#capo-${k}`).checked = true; apri(slot); palco?.vesti(slot, k); segnaScelta(); }

function tingi(k, direzione) { stato.tono = k; $(`#tono-${k}`).checked = true; apri('colore'); vestiPagina(direzione); segnaScelta(); }

// il look arrivato con l'indirizzo: figura, comandi, messaggio
function indossa() {
  for (const s of ['sopra', 'sotto']) { $(`#capo-${stato[s]}`).checked = true; palco?.vesti(s, stato[s]); } $(`#tono-${stato.tono}`).checked = true; vestiPagina();
  for (const m of MISURE) imponi(m.k, stato.misure[m.k]); mostraMisure(); prendiMisure(); scelto = true; mostraScelta();
}

// la pagina prende il colore del look. Durante l'onda ogni blocco tiene quello di prima finché il fronte non gli passa dietro
const BLOCCHI = $$('.testata a, .battuta, .foglio, .etichette, .punti'); let virano = false;
function vestiPagina(direzione) {
  const prima = corpo.dataset.tono, { tono } = stato; if (palco && tono !== prima) { for (const e of BLOCCHI) e.dataset.tono = prima; virano = true; palco.mondo(tono, { direzione }); }
  corpo.dataset.tono = tono; $('meta[name=theme-color]').content = getComputedStyle(corpo).getPropertyValue('--p');
}
function vira() {
  if (!palco.onda && !virano) return; virano = !!palco.onda;
  for (const e of BLOCCHI) { if (!e.dataset.tono || e.dataset.tono === stato.tono) { if (!virano) delete e.dataset.tono; continue; } const r = e.getBoundingClientRect(); if (palco.passata(r.x + r.width / 2, r.y + r.height / 2)) e.dataset.tono = stato.tono; }
}

const scarti = () => Object.fromEntries(MISURE.map((m) => [m.k, stato.misure[m.k] - m.base]));
const imponi = (k, x) => { stato.misure[k] = x; $(`#misura-${k}`).value = x; };
const prendiMisure = (subito) => { palco?.misura(scarti(), subito); regia?.statura(scarti().altezza / 100); };
function cambiaMisura(k, x) {
  // finché nessuno le tocca, manica e gamba restano in proporzione all'altezza
  const segue = (q) => Math.round((q.base * stato.misure.altezza / MISURE[0].base) * 2) / 2; const libere = k === 'altezza' ? MISURE.filter((q) => /manica|gamba/.test(q.k) && Math.abs(stato.misure[q.k] - segue(q)) < 0.3) : [];
  stato.misure[k] = x; for (const q of libere) imponi(q.k, segue(q)); mostraMisure(); prendiMisure();
}
function scegliMisura(k) { stato.quale = k; for (const q of punti) { const si = q.k === k; q.b.setAttribute('aria-pressed', si); q.cerchio.toggleAttribute('data-attivo', si); $(`#misura-${q.k}`).hidden = !si; } mostraMisure(); }

// ================================================================ misure sul corpo: lato di chi guarda e quota in metri
const PUNTI = { altezza: ['sx', 0, 1.9], spalle: ['sx', -0.215, 1.44], manica: ['sx', -0.335, 1.16], gamba: ['sx', -0.115, 0.48], torace: ['dx', 0.15, 1.315], vita: ['dx', 0.145, 1.095], fianchi: ['dx', 0.17, 0.925] };
const SVG = (tag) => document.createElementNS('http://www.w3.org/2000/svg', tag);
const punti = MISURE.map((m) => {
  const [lato, x, y] = PUNTI[m.k], valore = crea('b'), b = crea('button', { type: 'button' }, crea('span', {}, m.nome), valore), linea = SVG('line'), cerchio = SVG('circle'); b.dataset.misura = m.k; b.dataset.lato = lato; cerchio.setAttribute('r', 6);
  b.addEventListener('click', () => scegliMisura(m.k)); $('#punti').append(b); return { k: m.k, lato, x, y, b, valore, linea, cerchio };
}); $('#punti svg').append(...punti.map((q) => q.linea), ...punti.map((q) => q.cerchio));

function posaPunti(p) {
  const e = $('#punti'); e.toggleAttribute('data-qui', regia.misurando && regia.libera); if (!regia.misurando) return; // prima il simbolo lascia la parete
  const v = (posaPunti.v ??= p.camera.position.clone()), centro = regia.asse, braccio = centro - regia.margine, passo = regia.largo.matches ? 56 : 48, cima = regia.testata + 32; let accanto = Infinity;
  for (const q of punti) { v.set(q.x, q.y, 0.06); p.sposta(v, v); v.applyMatrix4(p.uomo.matrixWorld); const s = p.schermo(v); q.sx = s.x; q.sy = q.ty = s.y; }
  for (const lato of ['sx', 'dx']) {
    const lista = punti.filter((q) => q.lato === lato).sort((a, b) => a.sy - b.sy);
    for (let g = 0; g < 8; g++) for (let i = 1; i < lista.length; i++) { const d = passo - (lista[i].ty - lista[i - 1].ty); if (d > 0) { lista[i - 1].ty -= d / 2; lista[i].ty += d / 2; } } // le scritte non si toccano...
    lista.forEach((q, i) => { q.ty = Math.max(q.ty, cima + i * passo); }); // ...e non salgono sotto la testata
    for (const q of lista) {
      const segno = lato === 'sx' ? -1 : 1, scritto = Math.max(q.b.firstChild.offsetWidth, q.valore.offsetWidth), x = centro + segno * braccio; if (segno > 0) accanto = Math.min(accanto, braccio - scritto - 16); q.b.style.transform = `translate(${lato === 'sx' ? x : x - q.b.offsetWidth}px, ${Math.round(q.ty - q.b.offsetHeight / 2)}px)`;
      for (const [a, n] of [['x1', x - segno * (scritto + 8)], ['y1', q.ty], ['x2', q.sx], ['y2', q.sy]]) q.linea.setAttribute(a, n.toFixed(1)); q.cerchio.setAttribute('cx', q.sx.toFixed(1)); q.cerchio.setAttribute('cy', q.sy.toFixed(1));
    }
  }
  p.metro.scosta(accanto / p.px); // il metro dell'altezza sta fra la figura e le scritte
}

// ================================================================ testi che dipendono dalle scelte
const scrivi = (dato, testo) => { for (const e of $$(`[data-dato="${dato}"]`)) if (e.textContent !== testo) e.textContent = testo; };
const nomina = (slot, k) => { scrivi(`${slot}-tipo`, CAPI[k].tipo); scrivi(`${slot}-nome`, CAPI[k].nome); };
function mostraMisure() {
  for (const q of punti) { const x = stato.misure[q.k]; q.valore.textContent = numero(x); $(`#misura-${q.k}`).setAttribute('aria-valuetext', `${numero(x)} centimetri`); }
  scrivi('misura', MISURE.find((m) => m.k === stato.quale).nome); scrivi('centimetri', `${numero(stato.misure[stato.quale])} cm`);
}
function messaggio(conLook) {
  const righe = ['Ciao ZEROUNDICI, vorrei prenotare una prova.']; if (!conLook) return righe[0];
  righe.push('', `Sopra: ${intero(stato.sopra)}`, `Sotto: ${intero(stato.sotto)}`, `Colore: ${TONI[stato.tono].nome}`, toccate() ? `Misure in cm: ${MISURE.map((m) => `${m.nome.toLowerCase()} ${numero(stato.misure[m.k])}`).join(', ')}` : 'Misure: da prendere insieme');
  if (window.top === window && /^http/.test(location.protocol)) righe.push('', location.origin + location.pathname + indirizzo()); // in negozio riaprono lo stesso look
  return righe.join('\n');
}
function mostraScelta() {
  for (const s of ['sopra', 'sotto']) nomina(s, stato[s]); scrivi('tono', TONI[stato.tono].nome); fila('colore').style.setProperty('--n', ORDINE.indexOf(stato.sopra));
  for (const a of $$('[data-chat], #chat')) Object.assign(a, { href: `${CHAT}?text=${encodeURIComponent(messaggio(scelto || a.id === 'prenota'))}`, target: '_blank', rel: 'noopener' });
}

vestiPagina(); mostraScelta(); scegliMisura(stato.quale); apri('sopra');

// ================================================================ dove siamo
// la testata prende i colori di quello che ha sotto: parete, foglio o negozio
const VOCI = $$('.testata a'), SCENE = $$('.capitolo'), centrale = $('main');
function testata() {
  const n = $('#negozio').getBoundingClientRect(), f = $('.foglio').getBoundingClientRect();
  for (const e of VOCI) { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; e.dataset.su = y > n.top ? 'negozio' : y > f.top && y < f.bottom && x > f.left ? 'foglio' : 'parete'; }
  return n.top;
}
// finché il 3D non è pronto, e dove non c'è, la pagina segue la scena da sola
function segui() { if (regia) return; testata(); corpo.dataset.capitolo = SCENE.filter((s) => s.offsetHeight && s.getBoundingClientRect().top < window.innerHeight / 2).pop().id; segnaIndice(); }
// girando il telefono o cambiando finestra le scene cambiano altezza: si resta allo stesso punto della stessa scena
let posto = null, alta = 0;
function segnaPosto() { if (centrale.offsetHeight !== alta) return; const y = window.scrollY, s = SCENE.filter((e) => e.offsetHeight && e.offsetTop <= y + 1).pop(); posto = [s, (y - s.offsetTop) / s.offsetHeight]; }
new ResizeObserver(() => {
  if (posto && centrale.offsetHeight !== alta) window.scrollTo({ top: posto[0].offsetTop + posto[1] * posto[0].offsetHeight, behavior: 'instant' });
  alta = centrale.offsetHeight; segnaPosto(); segui();
}).observe(centrale);
window.addEventListener('scroll', () => { segnaPosto(); segui(); }, { passive: true });
if (daIndirizzo && window.scrollY < 10) $('#configura').scrollIntoView({ behavior: 'instant' }); // chi arriva da un link trova subito il suo look

// ================================================================ scena
const PESO = 2_262_000; // byte dei modelli del primo caricamento, per la barra
async function avvia() {
  if (pagina.classList.contains('senza-3d')) return;
  const carico = $('#carico'); let presi = 0; const avanza = (n) => { presi += n; carico.style.setProperty('--quanto', Math.min(0.99, presi / PESO)); }; carico.hidden = false;
  const [{ Palco }, { Regia }, { Nitidezza }] = await Promise.all([import('./palco.js'), import('./regia.js'), import('./nitidezza.js'), document.fonts?.load(`700 46px ${getComputedStyle(corpo).fontFamily}`).catch(() => {})]); // se il carattere non arriva il 3D parte lo stesso
  const tela = $('#tela'); const tocco = window.matchMedia('(pointer: coarse)').matches; const p = new Palco(tela, { leggero: tocco, fermo });
  const corpo3d = p.carica(avanza); do { Object.assign(p.look, { sopra: stato.sopra, sotto: stato.sotto }); await Promise.all([corpo3d, p.prendi(p.look.sopra, avanza), p.prendi(p.look.sotto, avanza)]); } while (p.look.sopra !== stato.sopra || p.look.sotto !== stato.sotto); // intanto si può già scegliere
  palco = p; regia = new Regia(p, { fermo }); regia.guarda(corpo.dataset.scheda); if (stato.tono !== 'bianco') p.mondo(stato.tono, { subito: true });
  prendiMisure(true);

  // risoluzione: parte dal massimo utile e scende se la macchina fatica
  const massimo = () => Math.min(window.devicePixelRatio || 1, tocco ? 1.75 : 2, Math.sqrt(8.3e6 / (tela.clientWidth * tela.clientHeight || 1))); // mai più pixel di uno schermo 4K
  const fisso = +pagina.dataset.prova || 0; let nitido = new Nitidezza(massimo());
  const adatta = () => { if (nitido.massimo !== massimo()) nitido = new Nitidezza(massimo()); p.misuraTela(tela.clientWidth, tela.clientHeight, fisso || nitido.dpr); };
  let larga = 0, alta = 0; const ridisegna = () => {
    if (!palco) return; const w = tela.clientWidth, h = tela.clientHeight, nuova = w !== larga || h !== alta; if (nuova) { larga = w; alta = h; adatta(); }
    regia.misura(); if (nuova && corpo.classList.contains('pronto')) { regia.passo(0); p.passo(0); } // cambiando grandezza la tela si svuota: si ridisegna prima che lo schermo la mostri nera
  };
  regia.cambia = (id) => { corpo.dataset.capitolo = id; corpo.toggleAttribute('data-presa', id === 'configura'); segnaIndice(); };
  if (pagina.dataset.prova) window.prova = { p, regia }; // solo per gli strumenti, che scrivono data-prova sulla pagina
  corpo.classList.add('con-3d'); ridisegna(); for (const e of [tela, centrale, $('.testata')]) new ResizeObserver(ridisegna).observe(e); document.fonts?.ready.then(ridisegna);

  interazioni(p, tela); const etichette = creaEtichette(p); let prima = performance.now(), viva = prima; for (const e of ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel']) window.addEventListener(e, () => { viva = performance.now(); }, { passive: true });
  const giro = (ora) => {
    if (!palco) return; requestAnimationFrame(giro); if (testata() <= 0) { prima = ora; regia.passo(0.05); return; } // sotto il negozio la scena non si disegna
    const riposo = ora - viva > 6000 && !p.onda; if (riposo && ora - prima < 25) return; // a riposo bastano 30 fotogrammi al secondo, e il ritmo non si misura
    const ms = ora - prima; prima = ora; if ((!riposo && nitido.conta(ms)) || nitido.massimo !== massimo()) adatta(); regia.passo(Math.min(ms, 200) / 1000); p.metro.mostra(regia.misurando ? stato.quale : null, stato.tono === 'rosso' ? 'nero' : stato.tono === 'nero' && stato.quale === 'altezza' ? 'bianco' : 'rosso', stato.misure[stato.quale]); p.passo(ms / 1000); vira(); etichette(); posaPunti(p);
  };
  regia.passo(0.016); p.passo(0.016); requestAnimationFrame((t) => { prima = t; giro(t); corpo.classList.add('pronto'); carico.hidden = true; });
  // se il telefono si riprende la scheda grafica di solito la ridà subito; se no si passa alla figura ferma
  let perso = 0; tela.addEventListener('webglcontextlost', () => { perso = setTimeout(ripiega, 3000); }); tela.addEventListener('webglcontextrestored', () => clearTimeout(perso));
  // gli altri capi arrivano dopo, uno alla volta
  p.scaldato = true; for (const k of ORDINE) { await new Promise((r) => setTimeout(r, 160)); await p.prendi(k).catch(() => {}); }
}

// ================================================================ puntatore: sguardo, giro, tocchi
function interazioni(p, tela) {
  let presa = null, ritorno = 0; const g = p.giro;
  const guarda = (x, y) => { const i = p.inq; const vx = tela.clientWidth * (0.5 + i.x.x), vy = tela.clientHeight * (0.5 - i.yv.x) - (1.751 - i.y.x) * p.px; const r = Math.max(tela.clientWidth, tela.clientHeight) * 0.5; p.guarda((x - vx) / r, (vy - y) / r); };
  window.addEventListener('pointermove', (e) => { guarda(e.clientX, e.clientY); if (!presa || e.pointerId !== presa.id) return; const dx = e.clientX - presa.x; presa.corsa = Math.max(presa.corsa, Math.hypot(dx, e.clientY - presa.y)); if (presa.corsa > 6) { const k = 5.2 / Math.max(420, tela.clientWidth * 0.55); g.extra = dx * k; const t = performance.now(); presa.v = presa.v * 0.6 + ((e.clientX - presa.ux) * k / Math.max(1, t - presa.t)) * 1000 * 0.4; presa.ux = e.clientX; presa.t = t; } }, { passive: true });
  tela.addEventListener('pointerdown', (e) => { guarda(e.clientX, e.clientY); if (!corpo.hasAttribute('data-presa') || e.button > 0) return; clearTimeout(ritorno); g.a = g.x; g.v = 0; presa = { id: e.pointerId, x: e.clientX, y: e.clientY, ux: e.clientX, t: performance.now(), inizio: e.timeStamp, v: 0, corsa: 0 }; });
  const lascia = (e, annullata) => {
    if (!presa || e.pointerId !== presa.id) return; const q = presa; presa = null; g.x += g.extra; g.extra = 0; const v = q.corsa > 6 && !annullata ? Math.max(-6, Math.min(6, q.v)) : 0; g.v = v; g.a = g.x + v * 0.28;
    ritorno = setTimeout(() => { g.a = Math.round(g.a / (2 * Math.PI)) * 2 * Math.PI; }, q.corsa > 6 ? 2200 : 0); if (!annullata && q.corsa <= 6 && e.timeStamp - q.inizio < 400 && regia?.capitolo === 'configura' && !regia.misurando) tocca(p, tela, e.clientX, e.clientY);
  };
  window.addEventListener('pointerup', (e) => lascia(e, false)); window.addEventListener('pointercancel', (e) => lascia(e, true));
}

// un tocco sul capo passa al capo dopo, un tocco sulla parete al colore dopo
function tocca(p, tela, px, py) {
  const i = p.inq; const X = (px - tela.clientWidth * (0.5 + i.x.x)) / p.px, Y = i.y.x + (tela.clientHeight * (0.5 - i.yv.x) - py) / p.px; const dopo = (l, k) => l[(l.indexOf(k) + 1) % l.length];
  if (Math.abs(X) < 0.46 && Y > 0.94 && Y < 1.56) vesti('sopra', dopo(DI.sopra, stato.sopra)); else if (Math.abs(X) < 0.27 && Y > 0.06 && Y <= 0.94) vesti('sotto', dopo(DI.sotto, stato.sotto)); else if (Y > 0 && !(Math.abs(X) < 0.2 && Y < 2)) tingi(dopo(COLORI, stato.tono), X < 0 ? 0 : Math.PI);
}

// ================================================================ nomi dei pezzi sulla parete
function creaEtichette(p) {
  const e = $('#etichette'); let di = null, span = []; const NOMI = [[/^davanti/, 'Davanti'], [/^dietro/, 'Dietro'], [/^manica/, 'Manica'], [/^polso/, 'Polsino'], [/^fondo/, 'Fondo'], [/^cappuccioC/, 'Striscia'], [/^cappuccio/, 'Cappuccio'], [/^collo/, 'Collo'], [/^cintura/, 'Cintura']];
  return () => {
    const qui = regia.largo.matches && regia.capitolo === 'cartamodello' && p.fasi.sopra < 0.215 && !p.cambi.sopra; e.toggleAttribute('data-qui', qui); if (!qui) return; const c = p.capi[stato.sopra]; if (!c) return;
    if (di !== c) { di = c; span = c.pannelli.map((q) => crea('span', {}, NOMI.find(([r]) => r.test(q.nome))?.[1] ?? '')); e.replaceChildren(...span); }
    const metro = p.punto(1, 0).x - p.punto(0, 0).x, s = c.uniformi.uScalaP.value; // pixel per ogni metro di parete, scala del cartamodello
    c.pannelli.forEach((q, k) => { // solo dove il nome ci sta dentro; nelle strisce contano altezza e larghezza
      const [x, y, r] = c.cuoreParete(k), e = span[k], w = (q.hi[0] - q.lo[0]) * s * metro, h = (q.hi[1] - q.lo[1]) * s * metro; const a = p.punto(x, y); e.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, -50%)`;
      e.style.visibility = (h < 0.4 * w ? h > e.offsetHeight + 12 && w > e.offsetWidth + 24 : 2 * r * metro > e.offsetWidth + 12) ? 'visible' : 'hidden';
    });
  };
}

// senza 3D restano le stesse scene e le stesse scelte, con la figura ferma
function ripiega() {
  palco = regia = null; corpo.classList.remove('con-3d'); pagina.classList.add('senza-3d'); $('#carico').hidden = true;
  for (const e of BLOCCHI) delete e.dataset.tono; for (const e of $$('[data-qui]')) e.removeAttribute('data-qui'); for (const q of punti) q.b.style.transform = ''; segui();
}
avvia().catch((e) => { console.error(e); ripiega(); });
