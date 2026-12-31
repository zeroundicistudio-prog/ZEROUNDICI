// Capi, toni e misure. Tutto quello che cambia da una collezione all'altra sta qui; domande, risposte e recapiti stanno in index.html.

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

// Un tono per volta: parete, simbolo, capi e mappa cambiano insieme. Il rosso e il nero non stanno mai uno sull'altro.
// parete e segno sono i colori prima della luce; accento segna il negozio e la strada sulla mappa, filo cuce i capi e fa il metro.
const ROSSO = '#6A070E', CARTA = '#EDEDEB';
export const TONI = {
  bianco: { nome: 'Bianco', campione: '#F2F2F0', parete: '#D9DAD8', segno: '#EDEEEC', capo: '#F2F2F0', costina: '#1D1D1D', fodera: '#F0F0EE', scarpe: '#161616', accento: ROSSO, filo: ROSSO, scuro: false },
  nero: { nome: 'Nero', campione: '#1B1B1C', parete: '#B4B5B3', segno: '#C6C7C5', capo: '#1C1C1D', costina: '#111112', fodera: '#202021', scarpe: '#161616', accento: ROSSO, filo: CARTA, scuro: false },
  rosso: { nome: 'Rosso', campione: ROSSO, parete: '#56050B', segno: '#64070E', capo: '#6B171A', costina: '#45090D', fodera: '#6F1A1D', scarpe: '#2A0507', accento: CARTA, filo: CARTA, scuro: true },
  grigio: { nome: 'Grigio', campione: '#A7A7A7', parete: '#8E8F8F', segno: '#A9AAAA', capo: '#A7A7A7', costina: '#F0F0EE', fodera: '#ACACAC', scarpe: '#161616', accento: ROSSO, filo: ROSSO, scuro: false },
  sabbia: { nome: 'Sabbia', campione: '#CBB895', parete: '#B9A685', segno: '#CDBB99', capo: '#CBB895', costina: '#B5A17C', fodera: '#CFBD9B', scarpe: '#161616', accento: ROSSO, filo: ROSSO, scuro: false },
  blu: { nome: 'Blu notte', campione: '#2B3A55', parete: '#33435F', segno: '#28364F', capo: '#2B3A55', costina: '#1F2B40', fodera: '#304060', scarpe: '#161616', accento: CARTA, filo: CARTA, scuro: true },
};

// zone: 0 tessuto, 1 costina, 2 cappuccio, 3 cintura, 4 linguetta, 5 zip, 6 metallo, 7 fodera, 8 filo
const zone = (t, extra = {}) => ({ 0: t.capo, 1: t.costina, 2: t.capo, 3: t.capo, 4: t.costina, 5: CARTA, 6: '#C9CACA', 7: t.fodera, 8: t.capo, ...extra });

// Il primo capo di ogni lato è quello con cui si apre il sito.
// nome: la sigla del cartamodello. tipo: come si chiama in negozio. breve: sotto la miniatura, dove c'è poco posto.
export const CAPI = {
  f014: {
    nome: 'F.01.4', tipo: 'Felpa con zip', breve: 'Felpa', slot: 'sopra', stoffa: [1, 0.9, 0.75, 0.04],
    colori: (t, k) => zone(t, { 1: k === 'bianco' || k === 'grigio' ? '#1A1A1A' : t.costina }),
  },
  f051: {
    nome: 'F.05.1', tipo: 'Giacca tecnica', breve: 'Giacca', slot: 'sopra', stoffa: [5, 0.86, 0.25, 0.05], linguetta: 0.125,
    colori: (t, k) => zone(t, {
      1: k === 'grigio' ? '#F0F0EE' : t.costina, 4: k === 'grigio' ? t.capo : t.costina,
      5: k === 'bianco' ? '#1D1D1D' : CARTA, 8: k === 'bianco' ? '#C2C4C4' : CARTA,
    }),
  },
  tee01: {
    nome: 'TEE-01', tipo: 'T-shirt', breve: 'T-shirt', slot: 'sopra', stoffa: [0, 0.88, 0.45, 0.02],
    colori: (t) => zone(t, { 1: t.capo, 4: t.capo }),
  },
  fullset: {
    nome: 'Full Set', tipo: 'Maglia in nylon', breve: 'Maglia', slot: 'sopra', stoffa: [2, 0.52, 0.0, 0.05],
    colori: (t) => zone(t, { 1: t.capo, 4: t.capo, 7: t.capo }),
  },
  p051: {
    nome: 'P.05.1', tipo: 'Pantalone dritto', breve: 'Dritto', slot: 'sotto', stoffa: [5, 0.86, 0.25, 0.05],
    colori: (t, k) => zone(t, { 1: t.capo, 4: t.capo, 8: k === 'bianco' ? '#C6C8C8' : CARTA }),
  },
  lino: {
    nome: 'Lino', tipo: 'Pantalone ampio', breve: 'Ampio', slot: 'sotto', stoffa: [3, 0.92, 0.2, 0.10],
    colori: (t) => zone(t, { 1: t.capo, 4: t.capo }),
  },
  short: {
    nome: 'Full Set', tipo: 'Short', breve: 'Short', slot: 'sotto', stoffa: [2, 0.52, 0.0, 0.05],
    colori: (t) => zone(t, { 1: t.capo, 4: t.capo, 7: t.capo, 8: t.filo }),
  },
};
