// La regia: una sola schermata, poche pose. Le inquadrature si calcolano dagli spazi veri della pagina:
// l'uomo sta fra le due colonne e i suoi piedi si fermano dove comincia la mappa.
import { Molla } from './molla.js';

const SUOLO = -0.034, CIMA = 1.93; // metri: pavimento e aria sopra la testa
const ANELLO = 0.1885, ALTEZZA = 0.4809; // nel simbolo: quanto lo zero sta a sinistra del centro, e il rapporto fra altezza e larghezza
const FONDO = 0.57 * 2 * Math.tan(Math.PI / 18); // la parete sta dietro, a 57 cm: lì gli stessi pixel valgono un po' più metri, tanti più quanto più la camera è vicina
const APERTE = 0.87; // metri da una mano all'altra
const SULLA_PARETE = 0.205; // capo aperto nei suoi pannelli
const blocca = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const morbido = (t) => t * t * (3 - 2 * t);

export const LARGO = '(min-width: 860px) and (min-aspect-ratio: 115/100) and (min-height: 591px)'; // la stessa soglia del CSS

export class Regia {
  constructor(palco, { fermo = false } = {}) {
    this.p = palco; this.margine = 0; this.fermo = fermo; this.vista = 'look'; this.luogo = 'quartiere'; this.largo = window.matchMedia(LARGO);
    this.corse = new Map(); this.sale = new Molla(1, 11); this.velo = new Molla(0, 30); this.primo = true; palco.prima = () => this.#simbolo();
  }

  // il simbolo sta fermo sullo schermo qualunque cosa faccia la camera: da vicino è l'uomo che viene avanti
  #simbolo() {
    const s = this.simbolo; if (!s) return; const { y, h, x, yv } = this.p.inq, m = this.h / h.x, k = (1 + FONDO / h.x) / m;
    this.p.posaSimbolo((s.x - this.w * (0.5 + x.x)) * k, y.x + (this.h * (0.5 - yv.x) - s.y) * k, s.largo * k);
  }

  // figura intera fra due quote dello schermo (pixel)
  #figura(cima, suolo, x, rot = 0) {
    const pxm = (suolo - cima) / (CIMA - SUOLO), y = 1; return { y, h: this.h / pxm, x: x / this.w - 0.5, yv: (this.h / 2 - (SUOLO - y) * pxm - suolo) / this.h, rot, pxm };
  }
  // un dettaglio: la quota (metri) finisce al pixel py, con tanti pixel per metro
  #dettaglio(quota, py, pxm, x, rot = 0) { return { y: quota, h: this.h / pxm, x: x / this.w - 0.5, yv: (this.h / 2 - py) / this.h, rot, pxm }; }

  misura() {
    const tela = this.p.tela; const w = (this.w = tela.clientWidth), h = (this.h = tela.clientHeight); if (!w || !h) return;
    const L = this.largo.matches; const q = (s) => document.querySelector(s).getBoundingClientRect(); const marchio = q('.marchio'), recapiti = q('.recapiti');
    this.margine = marchio.left; const testata = q('.testata').bottom, da = q('.capi').right, a = q('.toni').left; const bordo = (this.bordo = Math.round(q('.mappa').top)); const libero = a - da; this.limite = a - 12;
    const metri = (f, px) => px / f.pxm * (1 + FONDO / f.h), suParete = (f, py) => f.y + metri(f, h / 2 - f.yv * h - py);

    // l'uomo intero davanti allo zero del simbolo; la testa sale fra il marchio e i recapiti, dove non c'è nulla
    const suolo = bordo - (L ? 24 : 17), cima = L && recapiti.left - marchio.right > 420 ? Math.round(h * 0.045) : testata + 4;
    const alto = Math.min(suolo - cima, (libero + (L ? 0 : 16)) / APERTE * (CIMA - SUOLO)), testa = suolo - alto; const pxm = alto / (CIMA - SUOLO);
    // il simbolo sta tutto nello spazio libero, sotto la testata; l'uomo davanti allo zero, ma con le mani fuori dalle colonne
    const aria = L ? 38 : 5, px = blocca(libero - 2 * aria, 0.74 * pxm, 3.05 * pxm), mezzo = (da + a) / 2; this.simbolo = { x: mezzo, y: testata + (L ? 4 : 10) + px * ALTEZZA / 2, largo: px };
    const x = Math.max(mezzo - ANELLO * px, da + APERTE / 2 * pxm + (L ? 10 : 0)); const look = this.#figura(testa, suolo, x); this.p.metro.accosta(Math.min(0.62, (a - 10 - x) / pxm));
    const busto = Math.min((bordo - cima) / 0.98, L ? (libero - 20) / APERTE : w / 0.72);
    const viso = document.querySelector('h1').getBoundingClientRect().top; const occhi = testata + Math.max((viso > testata + 200 ? viso : h * 0.62) - testata, 180) * 0.46;
    this.q = {
      look, vicino: this.#dettaglio(1.88, cima + 6, busto, L ? Math.max(x, da + APERTE / 2 * busto + 10) : w / 2, -0.05), pannelli: L ? this.#figura(testa, suolo, mezzo) : this.#figura(suolo - (suolo - testata) * 0.74, suolo, w / 2),
      // apertura: primo piano, come una copertina
      apertura: L ? this.#dettaglio(1.655, h * 0.42, h / Math.max(0.84, 0.62 * h / (w * 0.5)), w * 0.7, -0.2) : this.#dettaglio(1.74, occhi, (h - occhi) / (1.74 - 1.085), w / 2, -0.08),
    };

    // i pannelli si stendono ai lati dell'uomo, fra le colonne; quelli sotto stanno più in basso
    const fra = (f, sx, dx, dentro) => { const m = (px) => metri(f, px - (f.x + 0.5) * w); const basso = suParete(f, bordo - 34), cimaP = suParete(f, testata + 8); const z = { sx: [Math.min(m(sx), -dentro - 0.1), -dentro], dx: [dentro, Math.max(m(dx), dentro + 0.1)], alto: cimaP, basso }; return { sopra: { ...z }, sotto: { ...z, alto: Math.min(cimaP, 1.05) } }; };
    this.zone = { look: L ? fra(look, da + 14, a - 14, 0.3) : fra(look, 8, w - 8, 0.27), pannelli: fra(this.q.pannelli, L ? da + 14 : marchio.left, L ? a - 14 : w - marchio.left, L ? 0.44 : 0.3) }; this.zone.pannelli.sopra.ritta = !L;

    // la mappa: quale metro sta sotto quale punto. Il negozio è ai piedi dell'uomo
    const m = this.p.mappa; if (m) {
      const basso = h - q('.domande').top, vede = h - bordo - basso; const riga = bordo + vede * (L ? 0.66 : 0.72); const testo = L ? q('.risposte') : null; const velo = testo && [testo.right - 10, testo.right + w * 0.13];
      const c = q('.credito'); this.credito = { x: c.left, y: c.top, w: c.width, h: c.height }; this.basso = basso; const piedi = x, su = L ? Math.max(1.35, vede / 118) : Math.max(1.0, vede / 112);
      const bassa = vede < 80; this.sponda = bassa ? a - 8 : w - this.margine; // fascia bassa, telefono coricato: i cartellini escono in alto, quindi stanno fra le colonne
      const destra = bassa ? a - 22 : w - marchio.left - (L ? 90 : 30), sinistra = L ? testo.right + 90 : bassa ? da + 10 : marchio.left + 24, lunga = -m.meta.fermata[0]; const giu = Math.min(...m.meta.percorso.map((q) => q[1]));
      // la strada ci sta tutta: in largo, e in alto con sopra i cartellini
      const veduta = { x: 0, y: giu, s: (destra - sinistra) / 1.08 / lunga, px: destra, py: h - basso - (L ? 20 : 12), corsa: 1 }, tetto = bordo + (bassa ? 10 : q('#fermata').height + 12); while (m.quota(veduta, 0, bordo, h) < tetto && veduta.s > 0.05) veduta.s *= 0.97;
      // e se in alto si vedesse dove finiscono i dati, sale fin dove i cartellini lo permettono
      veduta.py -= blocca(m.quota(veduta, m.meta.campo[3] - 10, bordo, h) - bordo, 0, m.quota(veduta, 0, bordo, h) - tetto); const passo = veduta.s, inizio = destra - lunga * passo * 1.08;
      const lembo = testo ? [testo.right, testo.right + 60] : destra + m.meta.campo[0] * passo > 0 ? [inizio - 60, inizio - 12] : null; // dove finiscono i dati la mappa sfuma
      this.luoghi = {
        quartiere: { x: 0, y: 0, s: su, px: piedi, py: riga }, risposta: { x: 0, y: 0, s: su, px: L ? Math.max(piedi, testo.right + w * 0.16) : piedi, py: riga, velo },
        negozio: { x: 0, y: 0, s: su * 1.55, px: L ? Math.max(piedi, testo.right + w * 0.16) : piedi, py: riga + vede * 0.04, velo },
        strada: { ...veduta, velo: lembo },
      };
    }
    this.primo = true;
  }

  // porta un valore della scena dove serve, in tanti secondi e dopo tanti secondi
  porta(nome, a, durata = 0, ritardo = 0) { if (this.fermo || !durata) { this.corse.delete(nome); this.#metti(nome, a); } else this.corse.set(nome, { da: null, a, durata, t: -ritardo }); }
  #metti(nome, v) { if (nome === 'arrivo') this.p.segno.arrivo = v; else this.p.fasi[nome] = v; }
  #leggi(nome) { return nome === 'arrivo' ? this.p.segno.arrivo : this.p.fasi[nome]; }

  // look, vicino, pannelli
  vai(vista) {
    if (vista === this.vista) return; const prima = this.vista; this.vista = vista;
    if (vista === 'pannelli') { this.porta('sopra', SULLA_PARETE, 1.5); this.porta('arrivo', 0, 0.9); } else if (prima === 'pannelli') { this.porta('sopra', 1, 1.9); this.porta('arrivo', 1, 1.1, 0.7); }
  }

  // primo piano, senza capi e senza mappa; poi la camera arretra e tutto va al suo posto
  apri() { this.vista = 'apertura'; for (const k of ['sopra', 'sotto', 'scarpe', 'arrivo']) this.porta(k, 0); this.sale.salta(0); this.p.mappa?.cresci(0, true); this.primo = true; }
  parti() {
    if (this.vista !== 'apertura') return; this.vista = 'look'; this.lenta = 2.4; this.sale.a = 1;
    this.porta('sopra', 1, 2.6, 0.15); this.porta('sotto', 1, 2.3, 0.7); this.porta('scarpe', 1, 1.0, 2.2); this.porta('arrivo', 1, 1.3, 1.5); this.p.mappa?.cresci(1);
  }

  passo(dt) {
    if (!this.q) return; for (const [k, c] of this.corse) { c.t += dt; if (c.t < 0) continue; c.da ??= this.#leggi(k); const t = blocca(c.t / c.durata); this.#metti(k, c.da + (c.a - c.da) * morbido(t)); if (t >= 1) this.corse.delete(k); }
    const subito = this.primo || this.fermo; if (this.lenta > 0) this.lenta -= dt; const k = this.lenta > 0 ? 7 : 26; for (const m of Object.values(this.p.inq)) m.k = k;
    const { pxm, ...inq } = this.q[this.vista]; this.p.inquadra(inq, subito); this.pxm = pxm; this.p.zonaPezzi(this.zone[this.vista === 'pannelli' ? 'pannelli' : 'look']);
    const m = this.p.mappa; if (m) {
      // quando servono i cursori delle misure (telefono) la mappa si spegne e la tavola resta liscia
      this.velo.a = this.coperta ? 1 : 0; if (subito) { this.sale.salta(this.sale.a); this.velo.salta(this.velo.a); } const su = this.sale.passo(dt), v = this.velo.passo(dt);
      const giu = (1 - blocca(su)) * (this.h - this.bordo + 30); m.posa({ bordo: this.bordo + giu, basso: this.basso + v * (this.h - this.bordo) }); const l = this.luoghi[this.luogo]; m.guarda({ ...l, py: l.py + giu }, subito);
    }
    this.primo = false;
  }
}
