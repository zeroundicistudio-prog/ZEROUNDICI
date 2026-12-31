// Capi, colori e misure. Tutto quello che cambia da una collezione all'altra sta qui; testi e recapiti stanno in index.html.

// Misure del corpo in centimetri: base della figura e limiti dei cursori.
export const MISURE = [
  { k: 'altezza', nome: 'Altezza', base: 185.5, da: 168, a: 198 },
  { k: 'torace', nome: 'Torace', base: 98.5, da: 86, a: 116 },
  { k: 'vita', nome: 'Vita', base: 77.5, da: 68, a: 102 },
  { k: 'fianchi', nome: 'Fianchi', base: 94, da: 84, a: 112 },
  { k: 'spalle', nome: 'Spalle', base: 44, da: 40, a: 48 },
  { k: 'manica', nome: 'Manica', base: 57.5, da: 50, a: 65 },
  { k: 'gamba', nome: 'Gamba', base: 82, da: 72, a: 92 },
];

// Tre colori, tre ruoli che ruotano: parete, simbolo e capo non sono mai dello stesso colore.
// I valori sono quelli prima della luce: a schermo la parete rossa arriva a #D3161E.
export const TONI = {
  bianco: { nome: 'Bianco', parete: '#101011', segno: '#DD1821', capo: '#F2F2F0', costina: '#F2F2F0', fodera: '#E8EAEA', scuro: true },
  nero: { nome: 'Nero', parete: '#B5161E', segno: '#FFFFFF', capo: '#1C1C1D', costina: '#131314', fodera: '#2A2A2B', scuro: true },
  rosso: { nome: 'Rosso', parete: '#FAFAFA', segno: '#161617', capo: '#C0111A', costina: '#C0111A', fodera: '#8E0C13', scuro: false },
};

// zone: 0 tessuto, 1 costina, 2 cappuccio, 3 cintura, 4 linguetta, 5 zip, 6 tiretto, 7 fodera, 8 filo
const zone = (t, extra = {}) => ({ 0: t.capo, 1: t.costina, 2: t.capo, 3: t.capo, 4: t.costina, 7: t.fodera, 8: t.capo, ...extra });
const ZIP = { bianco: '#1D1D1D', nero: '#EDEDEB', rosso: '#EDEDEB' };

// Il primo capo di ogni lato è quello con cui si apre il sito.
export const CAPI = {
  f014: {
    nome: 'F.01.4', tipo: 'Felpa con zip', slot: 'sopra', stoffa: [1, 0.9, 0.75, 0.04],
    colori: (t, k) => zone(t, { 5: ZIP[k], 6: ZIP[k], 7: t.capo }),
  },
  f051: {
    nome: 'F.05.1', tipo: 'Giacca tecnica', slot: 'sopra', stoffa: [5, 0.86, 0.25, 0.05], linguetta: 0.125,
    colori: (t, k) => zone(t, { 5: ZIP[k], 6: ZIP[k], 8: k === 'bianco' ? '#C2C4C4' : '#EDEDEB' }),
  },
  tee01: {
    nome: 'TEE-01', tipo: 'T-shirt', slot: 'sopra', stoffa: [0, 0.88, 0.45, 0.02],
    colori: (t) => zone(t, { 1: t.capo, 4: t.capo }),
  },
  fullset: {
    nome: 'Full Set', tipo: 'Maglia in nylon', slot: 'sopra', stoffa: [2, 0.52, 0.0, 0.05],
    colori: (t) => zone(t, { 1: t.capo, 4: t.capo, 7: t.capo }),
  },
  p051: {
    nome: 'P.05.1', tipo: 'Pantalone dritto', slot: 'sotto', stoffa: [5, 0.86, 0.25, 0.05],
    colori: (t, k) => zone(t, { 1: t.capo, 4: t.capo, 8: k === 'bianco' ? '#C6C8C8' : '#EDEDEB' }),
  },
  lino: {
    nome: 'Lino', tipo: 'Pantalone ampio', slot: 'sotto', stoffa: [3, 0.92, 0.2, 0.10],
    colori: (t) => zone(t, { 1: t.capo, 4: t.capo }),
  },
  short: {
    nome: 'Full Set', tipo: 'Short', slot: 'sotto', stoffa: [2, 0.52, 0.0, 0.05],
    colori: (t, k) => zone(t, { 1: t.capo, 4: t.capo, 7: t.capo, 8: k === 'rosso' ? '#F2F2F0' : '#D3161E' }),
  },
};
