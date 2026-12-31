// Quanti pixel disegnare: si parte dal massimo utile e si scende solo se i fotogrammi arrivano tardi.
// Se con meno pixel il ritmo non migliora, il freno è un altro (risparmio energetico, schermo a 30 Hz):
// si torna alla nitidezza di prima e quel ritmo diventa la norma.
const TARDI = 25, BUONO = 17.5; // millisecondi fra due fotogrammi

export class Nitidezza {
  constructor(massimo, minimo = 0.6) {
    this.massimo = this.tetto = this.dpr = massimo; this.minimo = Math.min(minimo, massimo);
    this.tempi = []; this.somma = 0; this.norma = 0; this.migliore = Infinity; this.prova = null;
  }

  // un fotogramma in più; risponde true quando la risoluzione cambia
  conta(ms) {
    this.tempi.push(ms); this.somma += ms;
    if (this.tempi.length < 50 && (this.tempi.length < 5 || this.somma < 900)) return false;
    // gli intoppi isolati (un capo che arriva, la scheda che torna in primo piano) non contano
    const buoni = this.tempi.sort((a, b) => a - b).slice(0, Math.floor(this.tempi.length * 0.85));
    const medio = buoni.reduce((a, b) => a + b, 0) / buoni.length; this.tempi = []; this.somma = 0;

    const { dpr, prova } = this; this.prova = null;
    if (prova && medio > prova.medio * 0.88) {
      this.dpr = prova.dpr; this.tetto = prova.tetto; this.norma = medio; // non erano i pixel
    } else if (medio > Math.max(TARDI, this.norma * 1.35)) {
      if (dpr > this.minimo) {
        this.prova = { dpr, medio, tetto: this.tetto }; this.tetto = Math.max(this.minimo, dpr * 0.96);
        this.dpr = Math.max(this.minimo, dpr * Math.min(0.9, Math.max(0.55, Math.sqrt(18 / medio))));
      }
    } else {
      if (medio < this.norma * 0.8) this.norma = 0; // il freno è passato
      const svelto = Math.max(BUONO, this.norma * 1.05, Math.min(TARDI, this.migliore * 1.06)); // anche uno schermo a 50 Hz può risalire
      if (medio < svelto) this.dpr = Math.min(this.tetto, dpr * 1.12);
    }
    this.migliore = Math.min(this.migliore, medio);
    return this.dpr !== dpr;
  }
}
