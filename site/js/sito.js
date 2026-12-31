import { CAPI, MISURE, TONI } from './catalogo.js';

const $ = (s) => document.querySelector(s), tutti = (s) => [...document.querySelectorAll(s)];
const corpo = document.body, pagina = document.documentElement;
const fermo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ORDINE = Object.keys(CAPI); // anche l'ordine dei fotogrammi nelle strisce delle miniature
const DI = { sopra: ORDINE.filter((k) => CAPI[k].slot === 'sopra'), sotto: ORDINE.filter((k) => CAPI[k].slot === 'sotto') };
const numero = (x, d = 1) => x.toFixed(d).replace('.', ',');
const LETTERE = ['zero', 'un', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici'];
const crea = (tag, attr = {}, ...figli) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attr)) if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); e.append(...figli); return e; };

// ================================================================ stato
const stato = { sopra: DI.sopra[0], sotto: DI.sotto[0], tono: 'bianco', quale: 'torace', misure: Object.fromEntries(MISURE.map((m) => [m.k, m.base])) };
let palco = null, regia = null;

// #look-f014-lino-nero, con in coda le misure in millimetri se sono state toccate: -m1855-985-775-940-440-575-820
function leggiIndirizzo() {
  const [, a, b, t, m] = /^#look-([a-z0-9]+)-([a-z0-9]+)-([a-z]+)(?:-m([\d-]+))?$/.exec(location.hash) ?? []; if (!a) return null;
  const misure = Object.fromEntries(MISURE.map((q) => [q.k, q.base])); m?.split('-').forEach((x, i) => { const q = MISURE[i], cm = x / 10; if (q && cm >= q.da && cm <= q.a) misure[q.k] = cm; });
  return { sopra: DI.sopra.includes(a) ? a : stato.sopra, sotto: DI.sotto.includes(b) ? b : stato.sotto, tono: TONI[t] ? t : stato.tono, misure };
}
const toccate = () => MISURE.some((m) => Math.abs(stato.misure[m.k] - m.base) > 0.3);
const indirizzo = () => `#look-${stato.sopra}-${stato.sotto}-${stato.tono}${toccate() ? '-m' + MISURE.map((q) => Math.round(stato.misure[q.k] * 10)).join('-') : ''}`;
function scriviIndirizzo() { try { history.replaceState(history.state, '', indirizzo()); } catch { /* alcune cornici non lo permettono */ } }
Object.assign(stato, leggiIndirizzo());
window.addEventListener('hashchange', () => { const l = leggiIndirizzo(); if (l) indossa(l); });
// aperta come artifact di Claude, la pagina si ricarica a ogni nuova versione: il look scelto torna al suo posto
const caldo = window.claude?.hot; const ripreso = (caldo?.ready ? await Promise.race([new Promise((r) => caldo.ready(r)), new Promise((r) => setTimeout(r, 500))]) : caldo?.data)?.stato;
if (ripreso) { if (CAPI[ripreso.sopra]) stato.sopra = ripreso.sopra; if (CAPI[ripreso.sotto]) stato.sotto = ripreso.sotto; if (TONI[ripreso.tono]) stato.tono = ripreso.tono; for (const m of MISURE) if (ripreso.misure?.[m.k] >= m.da && ripreso.misure[m.k] <= m.a) stato.misure[m.k] = ripreso.misure[m.k]; pagina.classList.remove('apertura'); }

// ================================================================ comandi
for (const slot of ['sopra', 'sotto']) {
  $(`#scelta-${slot} .fila`).append(...DI[slot].map((k) => {
    const c = CAPI[k]; const input = crea('input', { type: 'radio', name: slot, value: k, id: `capo-${k}`, checked: stato[slot] === k, ariaLabel: c.tipo }); input.addEventListener('change', () => vesti(slot, k));
    const foto = crea('i', { ariaHidden: 'true' }); foto.style.setProperty('--n', ORDINE.indexOf(k));
    return crea('label', { className: 'capo', htmlFor: `capo-${k}` }, input, foto, crea('span', { className: 'lungo' }, c.tipo), crea('span', { className: 'corto' }, c.breve));
  }));
}
$('#scelta-tono .campioni').append(...Object.entries(TONI).map(([k, t]) => {
  const input = crea('input', { type: 'radio', name: 'tono', value: k, id: `tono-${k}`, checked: stato.tono === k, ariaLabel: t.nome }); input.addEventListener('change', () => tingi(k)); const i = crea('i'); i.style.setProperty('--campione', t.campione);
  return crea('label', { className: 'campione', htmlFor: `tono-${k}`, title: t.nome }, input, i);
}));
for (const m of MISURE) {
  const input = crea('input', { type: 'range', id: `misura-${m.k}`, min: m.da, max: m.a, step: 0.5, value: stato.misure[m.k] });
  const riga = crea('div', { className: 'cursore' }, crea('label', { htmlFor: `misura-${m.k}` }, m.nome), crea('output', { htmlFor: `misura-${m.k}` }), input); riga.dataset.k = m.k; $('.cursori').append(riga);
  input.addEventListener('input', () => { misura(m.k); cambiaMisura(m.k, +input.value); }); input.addEventListener('change', () => { scriviIndirizzo(); aggiornaChat(); });
  for (const e of ['focus', 'pointerenter']) input.addEventListener(e, () => misura(m.k)); for (const e of ['blur', 'pointerleave']) input.addEventListener(e, () => misura(null));
  const voce = crea('button', { type: 'button' }, m.nome); voce.dataset.k = m.k; voce.addEventListener('click', () => misura(m.k)); $('.voci').append(voce);
}
$('#misure').addEventListener('submit', (e) => e.preventDefault());
$('#base').addEventListener('click', () => { for (const m of MISURE) imponi(m.k, m.base); palco?.misura(scarti()); mostraMisure(); aggiornaChat(); scriviIndirizzo(); });
$('#gira').addEventListener('click', () => palco?.gira(1));
$('#vicino').addEventListener('click', () => avvicina(!vicino));
$('#metro').addEventListener('click', () => pannello(corpo.dataset.pannello !== 'misure'));
$('#fatto').addEventListener('click', () => { pannello(false); $('#metro').focus({ preventScroll: true }); });
$('#sorprendimi').addEventListener('click', () => {
  const altro = (lista, ora) => { const l = lista.filter((x) => x !== ora); return l[Math.floor(Math.random() * l.length)]; };
  tingi(altro(Object.keys(TONI), stato.tono)); vesti('sopra', altro(DI.sopra, stato.sopra)); vesti('sotto', altro(DI.sotto, stato.sotto)); palco?.gira(Math.random() < 0.5 ? 1 : -1);
});
$('.marchio').addEventListener('click', (e) => { e.preventDefault(); apri(null); pannello(false); avvicina(false); });
for (const b of tutti('[data-domanda]')) b.addEventListener('click', () => apri(domanda === b.dataset.domanda ? null : b.dataset.domanda, b));
for (const b of tutti('[data-apre]')) b.addEventListener('click', () => { const da = domanda; apri(null); if (b.dataset.apre === 'misure') { pannello(true); if (regia?.largo.matches ?? true) $(`#misura-${stato.quale}`).focus({ preventScroll: true }); } else $(`.domande [data-domanda="${da}"]`)?.focus({ preventScroll: true }); });
window.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (domanda) apri(null); else if (corpo.dataset.pannello) pannello(false); else avvicina(false); });

// ================================================================ capi e toni
function vesti(slot, k) { stato[slot] = k; $(`#capo-${k}`).checked = true; palco?.vesti(slot, k).then(contaPezzi); aggiornaChat(); contaPezzi(); scriviIndirizzo(); }
function indossa(l) { for (const m of MISURE) imponi(m.k, l.misure[m.k]); mostraMisure(); palco?.misura(scarti()); vesti('sopra', l.sopra); vesti('sotto', l.sotto); tingi(l.tono); }

function tingi(k, direzione) {
  const prima = stato.tono; stato.tono = k; $(`#tono-${k}`).checked = true; if (prima === k) return;
  if (palco) { for (const e of BLOCCHI) e.dataset.tono = prima; virano = true; /* un'onda ancora in corsa si chiude di colpo: la parete ora è tutta del tono di prima */ palco.mondo(k, { direzione }); }
  vestiPagina(); aggiornaChat(); scriviIndirizzo();
}
function vestiPagina() { corpo.dataset.tono = stato.tono; $('meta[name=theme-color]').content = getComputedStyle(corpo).getPropertyValue('--parete').trim(); $('#nome-tono').textContent = TONI[stato.tono].nome; }

// durante l'onda ogni blocco di testo tiene il colore di prima finché il fronte non gli passa dietro
const BLOCCHI = tutti('.marchio, .recapiti > *, .capi > *, .toni > *, .gesti > *, .campione, .capo, .cursore, .toponimi, .risposte, .domande > *, .credito, .quota, .etichette, .carico'); let virano = false;
for (const e of BLOCCHI) e.classList.add('vira');
function vira() {
  if (!virano) return; virano = !!palco.onda;
  for (const e of BLOCCHI) { if (!virano) { delete e.dataset.tono; continue; } if (!e.dataset.tono || e.dataset.tono === stato.tono) continue; const r = e.getBoundingClientRect(); if (palco.passata(r.x + r.width / 2, r.y + r.height / 2)) e.dataset.tono = stato.tono; }
}

// ================================================================ misure
const scarti = () => Object.fromEntries(MISURE.map((m) => [m.k, stato.misure[m.k] - m.base]));
const imponi = (k, x) => { stato.misure[k] = x; $(`#misura-${k}`).value = x; };
function cambiaMisura(k, x) {
  // finché nessuno le tocca, manica e gamba restano in proporzione all'altezza
  const segue = (q) => Math.round((q.base * stato.misure.altezza / MISURE[0].base) * 2) / 2; const libere = k === 'altezza' ? MISURE.filter((q) => /manica|gamba/.test(q.k) && Math.abs(stato.misure[q.k] - segue(q)) < 0.3) : [];
  stato.misure[k] = x; for (const q of libere) imponi(q.k, segue(q)); mostraMisure(); palco?.misura(scarti());
}
function mostraMisure() {
  for (const m of MISURE) { const x = stato.misure[m.k]; const i = $(`#misura-${m.k}`); i.setAttribute('aria-valuetext', `${numero(x)} centimetri`); i.style.setProperty('--v', (x - m.da) / (m.a - m.da)); i.parentElement.querySelector('output').replaceChildren(numero(x), crea('small', {}, ' cm')); }
  $('#base').hidden = !toccate();
}
// il metro si tende sulla misura che si sta guardando e si riavvolge poco dopo
let tesa = false, molla = 0;
function misura(k) {
  clearTimeout(molla); if (!k) { molla = setTimeout(() => { tesa = false; allinea(); }, 900); return; }
  stato.quale = k; tesa = true; for (const r of tutti('.cursore')) r.toggleAttribute('data-attivo', r.dataset.k === k); for (const v of tutti('.voci button')) v.setAttribute('aria-pressed', v.dataset.k === k); allinea();
}

// ================================================================ domande, risposte e quello che succede nella scena
const SCENE = {
  dove: { luogo: 'negozio' }, arrivo: { luogo: 'strada' }, prenoto: { gira: true }, misure: { metro: true },
  nasce: { vista: 'pannelli' }, tessuto: { vista: 'vicino' },
};
let domanda = null, vicino = false;
function apri(k, da) {
  if (k === domanda) return; domanda = k; if (k) { pannello(false); vicino = false; mostraVicino(); if (SCENE[k]?.gira) palco?.gira(1); }
  for (const b of tutti('[data-domanda]')) b.setAttribute('aria-expanded', b.dataset.domanda === k); for (const r of tutti('.risposta')) r.hidden = r.id !== `r-${k}`; corpo.toggleAttribute('data-domanda-aperta', !!k); allinea();
  if (k && da && !(regia?.largo.matches ?? true)) $('.indietro').focus({ preventScroll: true });
}
function pannello(aperto) { if (aperto) { if (domanda) apri(null); corpo.dataset.pannello = 'misure'; misura(stato.quale); } else { delete corpo.dataset.pannello; if (tesa) misura(null); } $('#metro').setAttribute('aria-expanded', !!aperto); allinea(); }
function mostraVicino() { $('#vicino').setAttribute('aria-pressed', vicino); }
function avvicina(si) { vicino = si; if (si && domanda) apri(null); vicino = si; mostraVicino(); allinea(); }
function allinea() {
  const s = SCENE[domanda] ?? {}, vista = s.vista ?? (vicino ? 'vicino' : 'look'); corpo.dataset.vista = vista; if (!regia || regia.vista === 'apertura') return;
  regia.vai(vista); regia.luogo = corpo.dataset.luogo = s.luogo ?? (domanda ? 'risposta' : 'quartiere'); regia.coperta = corpo.dataset.pannello === 'misure' && !regia.largo.matches;
}
const misurando = () => tesa || corpo.dataset.pannello === 'misure' || !!SCENE[domanda]?.metro;

// ================================================================ testi che dipendono dalle scelte
const scrivi = (dato, testo) => { for (const e of tutti(`[data-dato="${dato}"]`)) if (e.textContent !== testo) e.textContent = testo; };
function contaPezzi() { scrivi('sopra-tipo', CAPI[stato.sopra].tipo); const c = palco?.capi[stato.sopra]; if (!c) return; const n = c.pannelli.length; scrivi('sopra-pannelli', `${LETTERE[n] ?? n} pannelli`); scrivi('sopra-cuciture', String(c.meta.cuciture.length)); }

function righeLook() {
  const di = (k) => `${CAPI[k].tipo} (${CAPI[k].nome})`; const misure = MISURE.map((m) => `${m.nome.toLowerCase()} ${numero(stato.misure[m.k])}`).join(' · ');
  const righe = [`Sopra: ${di(stato.sopra)}`, `Sotto: ${di(stato.sotto)}`, `Tono: ${TONI[stato.tono].nome}`, toccate() ? `Misure indicative in cm: ${misure}` : 'Misure: da prendere insieme'];
  if (window.top === window && /^http/.test(location.protocol)) righe.push('', location.origin + location.pathname + indirizzo()); // in negozio riaprono lo stesso look
  return righe.join('\n');
}
const CHAT = { look: () => `Ciao Zeroundici, vorrei prenotare una prova.\n\n${righeLook()}`, costo: () => `Ciao Zeroundici, quanto costa questo look?\n\n${righeLook()}`, altro: () => 'Ciao Zeroundici, ho una domanda.' };
function aggiornaChat() { for (const a of tutti('[data-chat]')) a.href = `${a.href.split('?')[0]}?text=${encodeURIComponent(CHAT[a.dataset.chat]())}`; } // il numero si cambia in index.html

vestiPagina(); mostraMisure(); aggiornaChat(); contaPezzi(); misura(stato.quale); tesa = false;
caldo?.snapshot?.(() => ({ stato }));

// ================================================================ scena
const PESO = 2_734_000; // byte dei modelli del primo caricamento, per la barra
async function avvia() {
  if (pagina.classList.contains('senza-3d')) return; // niente WebGL2: resta la pagina con le immagini
  const carico = $('#carico'); let presi = 0; const avanza = (n) => { presi += n; const q = Math.min(0.99, presi / PESO); carico.style.setProperty('--quanto', q); carico.textContent = `Carico la figura, ${Math.round(q * 100)}%`; };
  carico.hidden = false; avanza(0);
  const [{ Palco }, { Regia }, { Nitidezza }] = await Promise.all([import('./palco.js'), import('./regia.js'), import('./nitidezza.js')]);
  const tela = $('#tela'); const tocco = window.matchMedia('(pointer: coarse)').matches; const p = new Palco(tela, { leggero: tocco, fermo });
  const intanto = Promise.all([p.carica(avanza), p.portaMappa(avanza)]); // e chi guarda può già scegliere
  do { Object.assign(p.look, { sopra: stato.sopra, sotto: stato.sotto }); await Promise.all([intanto, p.prendi(p.look.sopra, avanza), p.prendi(p.look.sotto, avanza)]); } while (p.look.sopra !== stato.sopra || p.look.sotto !== stato.sotto);
  palco = p; regia = new Regia(p, { fermo }); if (stato.tono !== 'bianco') p.mondo(stato.tono, { subito: true }); p.misura(scarti(), true);

  // risoluzione: parte dal massimo utile e scende se la macchina fatica
  const massimo = () => Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((tocco ? 3.2e6 : 8.3e6) / (tela.clientWidth * tela.clientHeight || 1))); // mai più pixel di uno schermo 4K
  const fisso = +pagina.dataset.prova || 0; let nitido = new Nitidezza(massimo());
  const adatta = () => { if (nitido.massimo !== massimo()) nitido = new Nitidezza(massimo()); p.misuraTela(tela.clientWidth, tela.clientHeight, fisso || nitido.dpr); };
  let larga = 0, alta = 0; const ridisegna = () => {
    if (!palco) return; const w = tela.clientWidth, h = tela.clientHeight, nuova = w !== larga || h !== alta; if (nuova) { larga = w; alta = h; adatta(); }
    regia.misura(); if (nuova && corpo.classList.contains('pronto')) { regia.passo(0); p.passo(0); } // cambiando grandezza la tela si svuota: si ridisegna prima che lo schermo la mostri nera
  };
  if (pagina.dataset.prova) window.prova = { p, regia }; // solo per strumenti/verifica.mjs, che scrive data-prova sulla pagina
  corpo.classList.add('con-3d'); ridisegna(); const occhio = new ResizeObserver(ridisegna); for (const e of [tela, $('.camerino')]) occhio.observe(e); // le colonne si spostano anche da sole, se il telefono si tiene un bordo document.fonts?.ready.then(ridisegna);

  const inApertura = pagina.classList.contains('apertura'); if (inApertura) regia.apri(); else p.mappa.cresci(1, true);
  const parti = () => { if (regia?.vista !== 'apertura') return; pagina.classList.remove('apertura'); regia.parti(); allinea(); };

  contaPezzi(); interazioni(p, tela, parti); const etichette = creaEtichette(p), quota = creaQuota(p), quartiere = creaQuartiere(p); let prima = performance.now(), viva = prima; for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel']) window.addEventListener(e, () => { viva = performance.now(); }, { passive: true });
  const giro = (ora) => {
    if (!palco) return; requestAnimationFrame(giro); const riposo = ora - viva > 6000 && !p.onda; if (riposo && ora - prima < 25) return; // a riposo bastano 30 fotogrammi al secondo, e il ritmo non si misura
    const ms = ora - prima; prima = ora; if (!riposo && nitido.conta(ms)) adatta(); regia.passo(Math.min(ms, 200) / 1000); p.metro.mostra(misurando() ? stato.quale : null, stato.misure[stato.quale]); p.passo(ms / 1000); vira(); etichette(); quota(); quartiere();
  };
  regia.passo(0.016); p.passo(0.016); requestAnimationFrame((t) => { prima = t; giro(t); corpo.classList.add('pronto'); carico.hidden = true; if (inApertura) setTimeout(parti, 1900); });
  // se il telefono si riprende la scheda grafica di solito la ridà subito; se no si passa alla figura ferma
  let persa = 0; tela.addEventListener('webglcontextlost', () => { persa = setTimeout(ripiega, 3000); }); tela.addEventListener('webglcontextrestored', () => clearTimeout(persa));
  // gli altri capi arrivano dopo, uno alla volta
  p.scaldato = true; for (const k of ORDINE) { await new Promise((r) => setTimeout(r, 160)); await p.prendi(k).catch(() => {}); }
}

// ================================================================ puntatore: sguardo, giro, tocchi, mappa
function interazioni(p, tela, parti) {
  let presa = null, ritorno = 0; const g = p.giro;
  const guarda = (x, y) => { const i = p.inq; const vx = tela.clientWidth * (0.5 + i.x.x), vy = tela.clientHeight * (0.5 - i.yv.x) - (1.744 - i.y.x) * p.px; const r = Math.max(tela.clientWidth, tela.clientHeight) * 0.5; p.guarda((x - vx) / r, (vy - y) / r); };
  window.addEventListener('pointermove', (e) => { guarda(e.clientX, e.clientY); if (!presa || e.pointerId !== presa.id) return; const dx = e.clientX - presa.x; presa.corsa = Math.max(presa.corsa, Math.hypot(dx, e.clientY - presa.y)); if (presa.corsa > 6) { const k = 5.2 / Math.max(420, tela.clientWidth * 0.55); g.extra = dx * k; const t = performance.now(); presa.v = presa.v * 0.6 + ((e.clientX - presa.ux) * k / Math.max(1, t - presa.t)) * 1000 * 0.4; presa.ux = e.clientX; presa.t = t; } }, { passive: true });
  window.addEventListener('pointerdown', (e) => { guarda(e.clientX, e.clientY); parti(); }, { capture: true, passive: true });
  window.addEventListener('keydown', parti); window.addEventListener('wheel', parti, { passive: true });
  tela.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || presa) return; if (e.clientY > regia.bordo) { if (domanda !== 'dove') apri('dove'); else apri(null); return; } // la mappa: si avvicina al negozio, un altro tocco e torna larga
    clearTimeout(ritorno); g.a = g.x; g.v = 0; presa = { id: e.pointerId, x: e.clientX, y: e.clientY, ux: e.clientX, t: performance.now(), inizio: e.timeStamp, v: 0, corsa: 0, aperta: pagina.classList.contains('apertura') };
  });
  const lascia = (e, annullata) => {
    if (!presa || e.pointerId !== presa.id) return; const q = presa; presa = null; g.x += g.extra; g.extra = 0; const v = q.corsa > 6 && !annullata ? Math.max(-6, Math.min(6, q.v)) : 0; g.v = v; g.a = g.x + v * 0.28;
    ritorno = setTimeout(() => { g.a = Math.round(g.a / (2 * Math.PI)) * 2 * Math.PI; }, q.corsa > 6 ? 2200 : 0); if (!annullata && q.corsa <= 6 && e.timeStamp - q.inizio < 400) tocca(p, tela, e.clientX, e.clientY);
  };
  window.addEventListener('pointerup', (e) => lascia(e, false)); window.addEventListener('pointercancel', (e) => lascia(e, true));
  // con la rotella ci si avvicina e ci si allontana
  let giri = 0; tela.addEventListener('wheel', (e) => { giri = Math.sign(giri) === Math.sign(e.deltaY) ? giri + e.deltaY : e.deltaY; if (Math.abs(giri) < 60) return; if (giri < 0 !== vicino) avvicina(giri < 0); giri = 0; }, { passive: true });
}

// un tocco sul capo passa al capo dopo, un tocco sulla parete al tono dopo
function tocca(p, tela, px, py) {
  if (regia?.vista !== 'look') return; const i = p.inq; const X = (px - tela.clientWidth * (0.5 + i.x.x)) / p.px, Y = i.y.x + (tela.clientHeight * (0.5 - i.yv.x) - py) / p.px; const dopo = (l, k) => l[(l.indexOf(k) + 1) % l.length];
  if (Math.abs(X) < 0.46 && Y > 0.94 && Y < 1.56) vesti('sopra', dopo(DI.sopra, stato.sopra)); else if (Math.abs(X) < 0.27 && Y > 0.06 && Y <= 0.94) vesti('sotto', dopo(DI.sotto, stato.sotto)); else if (Y > 0 && !(Math.abs(X) < 0.16 && Y < 1.95)) tingi(dopo(Object.keys(TONI), stato.tono), X < 0 ? 0 : Math.PI);
}

// ================================================================ nomi delle strade, cartellino del negozio, fermata
function creaQuartiere(p) {
  const m = p.mappa, cartello = $('#cartellino'), dove = $('#toponimi'); const nomi = m.meta.scritte.map(([nome, x, y, g, quando]) => { const e = crea('span', {}, crea('b', {}, nome)); dove.append(e); return { e, x, y, g, quando }; });
  // un cartellino sta sull'asta piantata nel suo punto; vicino al margine destro passa dall'altra parte
  const pianta = (e, q, su, lunga) => {
    const w = e.offsetWidth, h = e.offsetHeight, asta = Math.max(8, Math.min(lunga, q.y - h - regia.bordo + 3)), sinistra = q.x + w > regia.sponda; e.dataset.lato = sinistra ? 'sinistra' : 'destra'; e.style.setProperty('--asta', `${asta}px`);
    const x = Math.round(q.x - (sinistra ? w : 0)), y = Math.round(q.y - asta - h); e.style.transform = `translate(${x}px, ${y + su}px)`; return { x, y, w, h };
  };
  const fermata = $('#fermata'); let ultimo = '';
  return () => {
    const v = m.u.uVista.value, t = m.u.uTavola.value; const ora = [v.x, v.y, v.z, t.x, t.y, t.z, p.w, p.h, regia.luogo].map((x) => (typeof x === 'number' ? x.toFixed(2) : x)).join(); if (ora === ultimo) return; ultimo = ora;
    const su = -$('.mappa').getBoundingClientRect().top, largo = regia.luogo === 'strada', fondo = p.h - regia.basso; const { velo } = regia.luoghi[regia.luogo];
    const mio = pianta(cartello, m.punto(0, 0), su, 46), sua = pianta(fermata, m.punto(...m.meta.fermata), su, 20); fermata.toggleAttribute('data-qui', largo && m.m.corsa.x > 0.02);
    // le vie: solo quelle che stanno intere sulla mappa e non toccano i cartellini
    for (const { e, x, y, g, quando } of nomi) {
      const q = m.matrice(x, y, g); e.style.transform = `translate(0, ${su}px) ${q.css}`; const a = g * Math.PI / 180, l = e.firstChild.offsetWidth / 2 * q.k, ax = l * Math.abs(Math.cos(a)) + 6, ay = l * Math.abs(Math.sin(a)) * 0.643 + 7; const tocca = (r) => q.x + ax > r.x && q.x - ax < r.x + r.w && q.y + ay > r.y && q.y - ay < r.y + r.h;
      e.toggleAttribute('data-qui', regia.sale.x > 0.98 && quando === +largo && (!largo || regia.largo.matches) && q.y - ay > regia.bordo && q.y + ay < fondo && q.x - ax > (velo ? velo[1] - 30 : 4) && q.x + ax < p.w - 4 && !tocca(mio) && !tocca(regia.credito) && !(largo && tocca(sua)));
    }
  };
}

// ================================================================ etichette dei pannelli sulla parete
function creaEtichette(p) {
  const e = $('#etichette'); let di = null, span = []; const NOMI = [[/^davanti/, 'Davanti'], [/^dietro/, 'Dietro'], [/^manica/, 'Manica'], [/^polso/, 'Polsino'], [/^fondo/, 'Fondo'], [/^cappuccioC/, 'Striscia'], [/^cappuccio/, 'Cappuccio'], [/^collo/, 'Collo'], [/^cintura/, 'Cintura']];
  return () => {
    const qui = regia.vista === 'pannelli' && p.fasi.sopra < 0.24 && !p.cambi.sopra && regia.largo.matches; e.toggleAttribute('data-qui', qui); if (!qui) return; const c = p.capi[stato.sopra]; if (!c) return;
    if (di !== c) { di = c; span = c.pannelli.map((q) => crea('span', {}, NOMI.find(([r]) => r.test(q.nome))?.[1] ?? q.nome, ' ', crea('i', {}, `${Math.round((q.hi[0] - q.lo[0]) * 100)} × ${Math.round((q.hi[1] - q.lo[1]) * 100)} cm`))); e.replaceChildren(...span); }
    // dentro il pannello se c'è posto, altrimenti sotto; dove non sta, niente
    c.pannelli.forEach((q, k) => {
      const [x, y, r] = c.cuoreParete(k), scala = c.uniformi.uScalaP.value, w = (q.hi[0] - q.lo[0]) * scala, h = (q.hi[1] - q.lo[1]) * scala; const sta = r * p.px > 31, sotto = !sta && w * p.px > 116; span[k].style.visibility = sta || sotto ? 'visible' : 'hidden'; span[k].toggleAttribute('data-sotto', sotto);
      const a = sta ? p.punto(x, y) : p.punto(q.centro[0] - w / 2, q.centro[1] - h / 2); span[k].style.transform = sta ? `translate(${a.x}px, ${a.y}px) translate(-50%, -50%)` : `translate(${a.x}px, ${a.y + 24}px)`;
    });
  };
}

// ================================================================ la misura scelta, scritta dove si chiude il metro
function creaQuota(p) {
  const e = $('#quota'), n = document.createTextNode(''), sotto = crea('small'); e.append(n, sotto); let ultimo = '';
  return () => {
    const m = p.metro; const a = m.corsa > 0.55 && m.nome && regia.vista !== 'pannelli' ? m.ancora() : null; const s = a && p.schermo(a), dentro = !!s && s.y > 0 && s.y < regia.bordo - 8; e.toggleAttribute('data-qui', dentro); if (!dentro) return; const testo = `${numero(stato.misure[m.nome])} cm`;
    if (testo + m.nome !== ultimo) { ultimo = testo + m.nome; n.data = testo; sotto.textContent = MISURE.find((q) => q.k === m.nome).nome; }
    // la scritta sta oltre il braccio, un filo la lega al nastro
    const fuori = m.nome === 'altezza' ? s.x + 12 : Math.max(s.x + 14, p.w * (0.5 + p.inq.x.x) + 0.47 * p.px); const x = Math.min(regia.limite, p.w - 12) - e.offsetWidth; const qui = Math.min(x, fuori); e.style.setProperty('--filo', `${m.nome === 'altezza' ? 0 : Math.max(0, qui - s.x)}px`); e.style.transform = `translate(${qui}px, ${Math.max(64, s.y - e.offsetHeight / 2)}px)`;
  };
}

// senza 3D restano le stesse scelte, le domande e i contatti, con la figura ferma
function ripiega() {
  palco = regia = null; corpo.classList.remove('con-3d'); pagina.classList.add('senza-3d'); pagina.classList.remove('apertura'); $('#carico').hidden = true;
  for (const e of BLOCCHI) delete e.dataset.tono; for (const e of tutti('[data-qui]')) e.removeAttribute('data-qui');
}
avvia().catch((e) => { console.error(e); ripiega(); });
