// La regia: lega lo scorrimento della pagina a camera, cuciture, simbolo e testi.
// Le inquadrature si calcolano dai testi veri: la figura sta sempre nello spazio che resta libero.

const SUOLO = -0.034, CIMA = 1.96; // metri: pavimento e aria sopra la testa
const ANELLO = 0.1885, ALTEZZA = 0.4809; // nel simbolo: quanto lo zero sta a sinistra del centro, e il rapporto fra altezza e larghezza
const PROFONDO = 1.083; // la parete sta dietro: lì gli stessi pixel valgono un po' più metri
const blocca = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const morbido = (t) => t * t * (3 - 2 * t);

export const LARGO = '(min-width: 640px) and (min-aspect-ratio: 115/100)'; // la stessa soglia del CSS

export class Regia {
  constructor(palco, { fermo = false } = {}) {
    this.p = palco; this.fermo = fermo; this.pos = window.scrollY; this.capitolo = ''; this.primo = true;
    this.sezioni = [...document.querySelectorAll('.capitolo')].map((el) => ({ id: el.id, el, scena: el.querySelector('.scena'), battute: [...el.querySelectorAll('.scena > :not(.scheda)')] }));
    for (const s of this.sezioni) for (const b of s.battute) b.classList.add('battuta');
    this.largo = window.matchMedia(LARGO);
    // da tastiera: il campo scelto porta con sé la sua scena
    document.addEventListener('focusin', (e) => { const s = this.sezioni.find((q) => q.el.contains(e.target)); if (s && s.id !== 'prenota' && !e.target.closest('[data-qui]')) window.scrollTo({ top: this.capo(s.id) + 2, behavior: 'instant' }); });
  }

  #s(id) { return this.sezioni.find((s) => s.id === id); }
  capo(id, k = 0) { const s = this.#s(id); return s.alto + k * this.vh; } // k altezze di schermo dopo l'inizio del capitolo
  coda(id, k = 0) { const s = this.#s(id); return s.alto + s.lungo - this.vh + k * this.vh; } // ... dopo che il capitolo si sgancia

  // figura intera fra due quote dello schermo (pixel)
  #figura(cima, suolo, cx = 0, rot = 0) {
    const pxm = (suolo - cima) / (CIMA - SUOLO), y = 1; return { y, h: this.h / pxm, x: cx / this.w, yv: (this.h / 2 - (SUOLO - y) * pxm - suolo) / this.h, rot, pxm };
  }
  // un dettaglio: la quota (metri) finisce al pixel py, con "alto" metri visibili
  #dettaglio(quota, py, alto, cx = 0, rot = 0) { return { y: quota, h: alto, x: cx / this.w, yv: (this.h / 2 - py) / this.h, rot, pxm: this.h / alto }; }

  misura() {
    const tela = this.p.tela; this.w = tela.clientWidth; this.h = tela.clientHeight; this.vh = this.#s('corpo').scena.offsetHeight;
    for (const s of this.sezioni) { s.alto = s.el.offsetTop; s.lungo = s.el.offsetHeight; }
    const { w, vh } = this; const L = this.largo.matches; const testata = document.querySelector('.testata').offsetHeight;
    const M = parseFloat(getComputedStyle(this.#s('corpo').scena).paddingLeft);
    const sotto = (id) => { const s = this.#s(id); const b = s.battute.filter((x) => getComputedStyle(x).position !== 'absolute' && x.offsetHeight); return Math.min(...b.map((x) => x.getBoundingClientRect().top - s.scena.getBoundingClientRect().top)); };
    const q = {}; const suParete = (f, py) => f.y + ((this.h / 2 - f.yv * this.h) - py) / f.pxm * PROFONDO;

    // il simbolo riempie lo spazio fra i comandi e la figura sta davanti allo zero
    const simbolo = (cima, suolo, da, a) => {
      const pxm = (suolo - cima) / (CIMA - SUOLO); const largo = blocca((a - da) / pxm * PROFONDO, 1.1, 3.3); const px = largo * pxm / PROFONDO; const x = (da + a) / 2 - ANELLO * px;
      const f = this.#figura(cima, suolo, x - w / 2), alto = suParete(f, testata + (L ? 12 : 6)); this.p.posaSimbolo(ANELLO * largo, alto - largo * ALTEZZA / 2, largo); return [f, px, alto];
    };
    if (L) {
      const colonna = document.querySelector('.componi .lato').offsetWidth + M + 26; const [look, px] = simbolo(testata + 10, vh - 78, colonna, w - colonna - 34); q.look = look;
      const pieno = this.#figura(testata + 14, vh - 48, w * -0.045); Object.assign(q, { sopra: pieno, sotto: pieno, manifattura: pieno, misura: this.#figura(testata + 14, vh - 48, w * -0.055) });
      const alto = Math.max(0.84, 0.62 * vh / (w * 0.5)); q.corpo = this.#dettaglio(1.655, vh * 0.42, alto, w * 0.2, -0.2); q.corpo2 = this.#dettaglio(1.6, vh * 0.42, alto * 1.16, w * 0.19, -0.12);
      const scheda = document.querySelector('.scheda').offsetWidth + M; q.prenota = this.#figura(testata + 10, vh - 40, (scheda + w) / 2 - w / 2 - ANELLO * px, -0.1);
    } else {
      const su = testata + 10; const spazio = (id, aria = 38) => Math.max(su + 170, sotto(id) - aria); const viso = sotto('corpo');
      for (const [k, id, cx] of [['sopra', 'sopra', 0], ['sotto', 'sotto', 0], ['misura', 'su-misura', -0.12], ['manifattura', 'manifattura', 0]]) q[k] = this.#figura(su, spazio(id), cx * w);
      const [look, , orlo] = simbolo(su, spazio('look'), 10, w - 26); q.look = look;
      // primo piano: gli occhi a mezza altezza sopra il titolo, e sotto il testo solo la canotta chiara
      const occhi = testata + Math.max(viso - testata, 180) * 0.46; const alto = this.h * (1.74 - 1.085) / (this.h - occhi); q.corpo = this.#dettaglio(1.74, occhi, alto, 0, -0.08); q.corpo2 = this.#dettaglio(1.72, occhi, alto * 1.06, 0, -0.05);
      // busto intero fra la testata e la scheda, che sale fino a 46 centesimi dello schermo
      q.prenota = this.#dettaglio(orlo, testata + 6, Math.max(this.h * (orlo - 0.98) / (vh * 0.46 - testata - 6), 1.02 * this.h / w), w * -0.07, 0);
    }
    this.q = q;

    // pannelli sulla parete: ai lati della figura, sopra i testi
    const zona = (f, basso, dentro) => { const sx = (px) => ((px - w / 2) - f.x * w) / f.pxm * PROFONDO; return { sx: [sx(M), -dentro], dx: [dentro, sx(w - M)], alto: suParete(f, testata + (L ? 10 : 4)), basso: suParete(f, basso) }; };
    this.zone = Object.fromEntries(['sopra', 'sotto', 'manifattura'].map((k) => [k, zona(q[k], sotto(k) - (L ? (k === 'manifattura' ? 46 : 26) : 12), L ? 0.44 : 0.32)]));
    // durante i cambi i pannelli restano fra le colonne dei comandi
    const fra = (f, da, a, basso) => { const sx = (px) => ((px - w / 2) - f.x * w) / f.pxm * PROFONDO; return { sx: [Math.min(sx(da), -0.36), -0.27], dx: [0.27, Math.max(sx(a), 0.6)], alto: suParete(f, testata + 8), basso: suParete(f, basso) }; };
    const lati = (id) => { const [a, b] = this.#s(id).scena.children; return [a.getBoundingClientRect().right + 18, b.getBoundingClientRect().left - 18]; };
    this.zone.look = L ? fra(q.look, ...lati('look'), vh - 90) : fra(q.look, 8, w - 8, sotto('look') - 20); this.zone.misura = L ? fra(q.misura, ...lati('su-misura'), vh - 90) : fra(q.misura, 8, w - 8, sotto('su-misura') - 20);

    const T = (id, k) => this.capo(id, k), F = (id, k) => this.coda(id, k);
    this.piste = {
      inq: [[0, q.corpo], [0.26 * vh, q.corpo2], [T('sopra', -0.22), q.sopra], [F('sopra', 0.3), q.sopra], [T('sotto', 0), q.sotto], [F('sotto', 0.1), q.sotto], [T('look', -0.12), q.look], [F('look', 0.3), q.look], [T('su-misura', 0), q.misura], [F('su-misura', 0.25), q.misura], [T('manifattura', -0.05), q.manifattura], [F('manifattura', 0.1), q.manifattura], [T('prenota', L ? -0.12 : -0.35), q.prenota]],
      sopra: [[0.3 * vh, 0], [T('sopra', -0.2), 0.15], [T('sopra', 0.12), 0.21], [T('sopra', 0.72), 0.6], [F('sopra', 0.02), 1], [F('su-misura', 0.2), 1], [T('manifattura', 0.12), 0.205], [F('manifattura', -0.12), 0.205], [F('manifattura', 0.82), 1]],
      sotto: [[F('sopra', 0.3), 0], [T('sotto', -0.16), 0.2], [T('sotto', 0.28), 0.6], [T('sotto', 0.62), 1]],
      scarpe: [[T('sotto', 0.42), 0], [F('sotto', 0.12), 1]],
      arrivo: [[F('sotto', 0.06), 0], [T('look', -0.1), 1], [F('look', 0.03), 1], [F('look', 0.62), 0], [F('manifattura', 0.25), 0], [T('prenota', -0.05), 1]],
    };
    // i testi di un capitolo si spengono insieme, prima di finire sotto la testata
    this.finestre = this.sezioni.map((s) => {
      if (s.id === 'corpo') return [s, -1e6, 0.42 * vh]; const da = this.capo(s.id, -0.3); if (s.id === 'prenota') return [s, da, 1e9];
      const primo = Math.min(...s.battute.filter((b) => b.offsetHeight).map((b) => b.offsetTop)); return [s, da, this.coda(s.id) + Math.min((s.id === 'sotto' ? 0.1 : 0.26) * vh, primo - testata - 12)];
    });
    // a movimento ridotto si passa da una posa all'altra, senza vie di mezzo
    this.pose = { corpo: 0, sopra: T('sopra', 0.95), sotto: F('sotto', 0.8), look: T('look', 0), 'su-misura': T('su-misura', 0), manifattura: T('manifattura', 0.4), prenota: T('prenota', 0) };
    this.primo = true;
  }

  // il metro si tende solo mentre si prendono le misure
  get misurando() { return this.capitolo === 'su-misura' && this.pos > this.capo('su-misura', -0.32) && this.pos < this.coda('su-misura', 0.05); }

  #leggi(pista, s) {
    const p = this.piste[pista]; if (s <= p[0][0]) return p[0][1]; const n = p.length - 1; if (s >= p[n][0]) return p[n][1];
    let i = 0; while (s > p[i + 1][0]) i++; const [a, va] = p[i], [b, vb] = p[i + 1]; const t = blocca((s - a) / Math.max(1, b - a));
    if (typeof va === 'number') return va + (vb - va) * t; const e = morbido(t); return Object.fromEntries(Object.keys(va).map((k) => [k, k === 'h' ? va.h * Math.pow(vb.h / va.h, e) : va[k] + (vb[k] - va[k]) * e]));
  }

  passo(dt) {
    const y = window.scrollY; const salto = this.primo || Math.abs(y - this.pos) > this.vh * 4;
    this.pos = salto ? y : this.pos + (y - this.pos) * (1 - Math.exp(-dt * 10)); if (Math.abs(y - this.pos) < 0.5) this.pos = y; this.fermata = this.pos === y;
    // capitolo e testi
    let qui = this.sezioni[0]; const centro = y + this.vh * 0.5;
    for (const [s, da, a] of this.finestre) { if (centro >= s.alto) qui = s; const v = y >= da && y <= a; if (v !== s.vista) { s.vista = v; for (const b of s.battute) b.toggleAttribute('data-qui', v); } }
    if (qui.id !== this.capitolo) { this.capitolo = qui.id; this.cambia?.(qui.id); }
    const s = this.fermo ? this.pose[qui.id] : this.pos; const { pxm, ...inq } = this.#leggi('inq', s); this.p.inquadra(inq, this.primo || this.fermo); this.pxm = pxm;
    const z = this.zone; this.p.zonaPezzi(s < this.coda('sopra', 0.25) ? z.sopra : s < this.coda('sotto', 0.6) ? z.sotto : s < this.capo('su-misura', -0.4) ? z.look : s < this.coda('su-misura', 0.14) ? z.misura : z.manifattura);
    const f = this.p.fasi; f.sopra = this.#leggi('sopra', s); f.sotto = this.#leggi('sotto', s); f.scarpe = this.#leggi('scarpe', s); this.p.segno.arrivo = this.#leggi('arrivo', s); this.primo = false;
  }
}
