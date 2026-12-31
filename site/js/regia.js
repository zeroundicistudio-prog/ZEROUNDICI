// La regia: lega lo scorrimento della pagina a camera, cartamodello e simbolo.
// Tutto si posa in pixel di schermo: simbolo e figura restano interi e allineati alla pagina a ogni larghezza.

const SUOLO = -0.034, CIMA = 1.92, CRESCE = 0.125; // metri: suole, cima della testa (cappuccio o capelli), quanto può crescere con le misure
const RAPPORTO = 0.4809, ZERO = 0.188, DISCO = 0.1569; // simbolo, in larghezze: altezza, quanto lo zero sta a sinistra del centro, raggio del disco
const MURO = 0.57, APERTURA = Math.tan(10 * Math.PI / 180); // quanto simbolo e pezzi stanno dietro la figura; mezza apertura della camera
const blocca = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const morbido = (t) => t * t * (3 - 2 * t);

const LARGO = '(min-width: 560px) and (min-aspect-ratio: 115/100)'; // la stessa soglia del CSS

export class Regia {
  constructor(palco, { fermo = false } = {}) {
    this.p = palco; this.fermo = fermo; this.pos = window.scrollY; this.capitolo = ''; this.primo = true; this.scheda = 'sopra'; this.cresciuta = 0;
    this.arrivo = -0.9; // cifre del simbolo uscite dalla parete, da 0 a 3; all'apertura aspettano un attimo
    this.sezioni = [...document.querySelectorAll('.capitolo')].map((el) => ({ id: el.id, el, scena: el.querySelector('.scena'), battute: [...el.querySelectorAll('.battuta')] }));
    this.largo = window.matchMedia(LARGO); this.foglio = document.querySelector('.foglio');
    // da tastiera il comando scelto porta con sé la sua scena; il dito e il mouse non devono spostarla
    for (const s of this.sezioni) s.el.addEventListener('focusin', (e) => {
      const y = window.scrollY, v = blocca(y, s.alto, s.id === 'apertura' ? 0 : Math.max(s.alto, s.alto + s.lungo - window.innerHeight)); if (v !== y && e.target.matches(':focus-visible')) window.scrollTo({ top: v, behavior: 'instant' });
    });
  }

  #s(id) { return this.sezioni.find((s) => s.id === id); }
  capo(id, k = 0) { const s = this.#s(id); return s.alto + k * this.vh; } // k altezze di schermo dopo l'inizio della scena
  coda(id, k = 0) { const s = this.#s(id); return s.alto + s.lungo - this.vh + k * this.vh; } // ... dopo che la scena si sgancia

  // figura in piedi: la cima della testa sta al pixel cima, pxm pixel per metro, asse al pixel cx; occhio = quota della camera
  #quadro(cima, pxm, cx, rot = 0, occhio = 1) { return { alta: CIMA + this.cresciuta, cima, pxm, cx, rot, occhio }; }
  #camera({ alta, cima, pxm, cx, rot, occhio }) { const { w, h } = this; return { y: occhio, h: h / pxm, x: cx / w - 0.5, yv: (h / 2 - cima - (alta - occhio) * pxm) / h, rot }; }
  // la parete è più lontana della figura: metri di parete per pixel
  #muro(h) { const d = h / 2 / APERTURA; return (d + MURO) / d * h / this.h; }
  // un rettangolo di schermo in metri di parete, visto da un'inquadratura
  #zona(q, x0, x1, alto, basso, massimo = 1) { const c = this.#camera(q), k = this.#muro(c.h), X = (px) => (px - this.w * (0.5 + c.x)) * k, Y = (py) => c.y + (this.h * (0.5 - c.yv) - py) * k; return { x0: X(x0), x1: X(x1), alto: Y(alto), basso: Y(basso), massimo }; }

  // se cambia solo l'altezza della tela, come quando il telefono ritira la barra dell'indirizzo, la figura non si sposta di un pixel
  misura() {
    const { w, h, vh } = this, i = this.p.inq; this.#misura(); if (w !== this.w || vh !== this.vh) { this.primo = true; return; }
    if (h !== this.h) { const k = this.h / h; i.h.x *= k; i.h.v *= k; i.yv.x = 0.5 - (0.5 - i.yv.x) / k; i.yv.v /= k; }
  }
  statura(metri) { this.cresciuta = metri; if (this.w) this.#misura(); } // la testa resta nello zero anche se la figura cresce

  #misura() {
    const tela = this.p.tela; this.w = tela.clientWidth; this.h = tela.clientHeight; this.vh = this.#s('apertura').scena.offsetHeight;
    for (const s of this.sezioni) { s.alto = s.el.offsetTop; s.lungo = s.el.offsetHeight; }
    const { w, vh } = this, L = this.largo.matches, barra = document.querySelector('.testata'), T = barra.offsetHeight, M = parseFloat(getComputedStyle(barra).paddingLeft), piede = parseFloat(getComputedStyle(this.#s('apertura').scena).paddingBottom); // margine ai lati e in basso
    this.testata = T; this.margine = M; const frase = this.#s('apertura').battute[0], nome = this.#s('cartamodello').battute[0], ALTA = CIMA + this.cresciuta - SUOLO; const q = {};
    const simbolo = (x, y, W) => ({ x: x + W / 2, y: y + W * RAPPORTO / 2, W }); // dal suo angolo in alto a sinistra

    // configura: il palco è lo spazio che il foglio lascia libero; il simbolo ci sta intero e la testa sta nel disco dello zero
    const sw = L ? w - this.foglio.offsetWidth : w, sh = L ? vh : vh - this.foglio.offsetHeight, piedi = sh - (L ? piede : 8), orlo = T + (L ? 24 : 20);
    const W = Math.min(sw - 2 * M, sh * (L ? 1.2 : 0.95)), s = simbolo(L ? M : (sw - W) / 2, orlo, W), zx = s.x - ZERO * W, testa = s.y - DISCO * W * (L ? 0.62 : 0.8);
    const intera = (piedi - testa) / ALTA, busto = Math.max(intera, Math.min((sh - testa) / (CIMA - 0.86), (zx - 10) / 0.45)); // sul telefono, dove non serve la figura intera, ci si avvicina: gli occhi si devono leggere
    q.sotto = this.#quadro(testa, intera, zx); q.sopra = q.colore = L ? q.sotto : this.#quadro(testa, busto, zx);
    const pxm = (piedi - (L ? orlo : T + 28)) / (CIMA + CRESCE - SUOLO); q.misure = this.#quadro(piedi - ALTA * pxm, pxm, sw / 2); // c'è posto anche per la statura più alta

    // apertura: su schermo largo il simbolo intero a sinistra e il volto a destra; sul telefono il volto
    if (L) {
      const Wa = Math.min(w * 0.48, (frase.offsetTop - 48 - orlo) / RAPPORTO), basso = Wa < 200; this.simboli = { apertura: basso ? null : simbolo(M, orlo, Wa), configura: s }; // in una finestra bassa resta la frase
      const x0 = M + (basso ? frase.offsetWidth : Wa), spazio = w - x0 - 24, vicino = Math.min(vh, spazio / 0.8);
      q.apertura = this.#quadro(T, (vh - T) / vicino < 1 ? vicino : spazio / 0.9, x0 + spazio / 2, -0.16, 1.6); // nelle finestre alte si vedono anche le mani: devono starci intere
    } else {
      const cima = frase.offsetTop + frase.offsetHeight + 16; this.simboli = { apertura: null, configura: s };
      q.apertura = this.#quadro(cima, Math.max(w * 1.7, (vh - cima) / 1.1), w / 2, -0.1, 1.6);
    }

    // cartamodello: i pezzi in ordine, la figura accanto (sul telefono sotto)
    if (L) { const k = (vh - piede - orlo) / ALTA, cx = w - M - 0.47 * k; q.carta = this.#quadro(orlo, k, cx); this.zone = { carta: this.#zona(q.carta, M, cx - 0.56 * k, orlo, nome.offsetTop - 40, 1.6) }; }
    else { const sotto = nome.offsetTop + nome.offsetHeight + 24, cima = sotto + (vh - sotto) * 0.42; q.carta = this.#quadro(cima, (vh - cima) / (CIMA - 0.7), w / 2); this.zone = { carta: this.#zona(q.carta, M, w - M, sotto, cima - 16) }; }
    // cambiando capo i pezzi vanno e vengono dalla parete accanto alla figura, così come la si vede in quel momento
    for (const k of ['sopra', 'sotto']) this.zone[k] = this.#zona(q[k], zx + (L ? 0.5 : 0.36) * q[k].pxm, L ? sw - 24 : w - 8, orlo, piedi);
    this.q = q; this.#piste();
  }

  #piste() {
    const { q, vh } = this, T = (id, k) => this.capo(id, k), F = (id, k) => this.coda(id, k);
    this.piste = {
      inq: [[0.08 * vh, q.apertura], [T('cartamodello', -0.08), q.carta], [F('cartamodello', 0.06), q.carta], [T('configura', -0.08), q[this.scheda]]],
      sopra: [[T('cartamodello', -0.6), 1], [T('cartamodello', 0.05), 0.205], [T('cartamodello', 0.6), 0.205], [F('cartamodello', 0), 1]],
      taglio: [[T('cartamodello', 0.1), 0], [T('cartamodello', 0.55), 1]],
      arrivo: [[0.08 * vh, this.simboli.apertura ? 3 : 0], [0.5 * vh, 0], [F('cartamodello', -0.1), 0], [T('configura', -0.15), 3]],
    };
    this.finestre = { apertura: [-1e6, 0.18 * vh], cartamodello: [T('cartamodello', -0.05), F('cartamodello', -0.1)] }; // i titoli entrano a scena ferma ed escono prima di arrivare sotto la testata
    // a movimento ridotto si passa da una posa all'altra
    this.pose = { apertura: 0, cartamodello: T('cartamodello', 0.56), configura: T('configura', 0), negozio: T('configura', 0) };
  }

  // la scheda aperta sceglie l'inquadratura; mentre si prendono le misure la parete si sgombra
  guarda(scheda) { this.scheda = scheda; if (this.q) { this.#piste(); this.#appendi(this.pos); } }
  get misurando() { return this.scheda === 'misure' && this.pos > this.capo('configura', -0.1) && this.pos < this.coda('configura', 0.05); }
  get libera() { return this.arrivo <= 0; } // il simbolo non è sulla parete
  get asse() { return this.q.misure.cx; }

  // dove stanno i pezzi sulla parete: non si spostano mentre un capo se ne va e l'altro arriva
  #appendi(s) { const { cambi } = this.p; if (!cambi.sopra && !cambi.sotto) this.p.zonaPezzi(s < this.coda('cartamodello', 0.3) ? this.zone.carta : this.zone[this.scheda === 'sotto' ? 'sotto' : 'sopra']); }

  #leggi(pista, s) {
    const p = this.piste[pista]; if (s <= p[0][0]) return p[0][1]; const n = p.length - 1; if (s >= p[n][0]) return p[n][1];
    let i = 0; while (s > p[i + 1][0]) i++; const [a, va] = p[i], [b, vb] = p[i + 1]; const t = blocca((s - a) / Math.max(1, b - a));
    if (typeof va === 'number') return va + (vb - va) * t; const e = morbido(t); return Object.fromEntries(Object.keys(va).map((k) => [k, k === 'pxm' ? va.pxm * Math.pow(vb.pxm / va.pxm, e) : va[k] + (vb[k] - va[k]) * e]));
  }

  passo(dt) {
    const y = window.scrollY; const salto = this.primo || Math.abs(y - this.pos) > this.vh * 4;
    this.pos = salto ? y : this.pos + (y - this.pos) * (1 - Math.exp(-dt * 10)); if (Math.abs(y - this.pos) < 0.5) this.pos = y;
    let qui = this.sezioni[0]; const centro = y + this.vh * 0.5;
    for (const s of this.sezioni) { if (centro >= s.alto) qui = s; const f = this.finestre[s.id]; if (!f) continue; const v = y >= f[0] && y <= f[1]; if (v !== s.vista) { s.vista = v; for (const b of s.battute) b.toggleAttribute('data-qui', v); } }
    if (qui.id !== this.capitolo) { this.capitolo = qui.id; this.cambia?.(qui.id); }
    const s = this.fermo ? this.pose[qui.id] : this.pos; this.p.inquadra(this.#camera(this.#leggi('inq', s)), this.primo || this.fermo); this.#appendi(s);
    // le righe dei pezzi si disegnano quando la camera è quasi arrivata: prima passerebbero dietro la testata
    const c = this.p.condivisi; c.uRighe.value = s < this.capo('cartamodello') ? blocca((s - this.capo('cartamodello', -0.3)) / (0.25 * this.vh)) : 1; c.uForbici.value = this.#leggi('taglio', s); this.p.fasi.sopra = this.#leggi('sopra', s);
    // le cifre entrano una alla volta e sempre intere: lo scorrimento dice quante, il tempo le porta fuori
    const prima = s < this.capo('cartamodello'); if (prima !== this.prima) { this.prima = prima; this.arrivo = Math.min(this.arrivo, 0); }
    const cifre = this.scheda === 'misure' && !prima ? 0 : Math.round(this.#leggi('arrivo', s)); this.arrivo = this.fermo || (this.primo && this.arrivo >= 0) ? cifre : this.arrivo + blocca(cifre - this.arrivo, -7 * dt, 3 * dt);
    this.p.segno.arrivo = Math.max(0, this.arrivo); this.#posa(this.simboli[prima ? 'apertura' : 'configura']); this.primo = false;
  }

  // il simbolo resta fermo sullo schermo anche mentre la camera si muove
  #posa(m) {
    if (!m) return; const i = this.p.inq, k = this.#muro(i.h.x); const chiave = `${i.h.x},${i.x.x},${i.y.x},${i.yv.x},${m.x},${m.y},${m.W}`; if (chiave === this.posata) return; this.posata = chiave;
    this.p.posaSimbolo((m.x - this.w * (0.5 + i.x.x)) * k, i.y.x + (this.h * (0.5 - i.yv.x) - m.y) * k, m.W * k);
  }
}
