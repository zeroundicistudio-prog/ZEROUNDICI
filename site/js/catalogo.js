// Capi, toni e misure. Tutto quello che cambia da una collezione all'altra sta qui; testi e recapiti stanno in index.html.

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

// Un tono per volta: parete, simbolo e capi cambiano insieme.
export const TONI = {
  bianco: { nome: 'Bianco', campione: '#F2F2F0', parete: '#D9DAD8', segno: '#EDEEEC', capo: '#F2F2F0', costina: '#1D1D1D', fodera: '#E8EAEA', scuro: false },
  grigio: { nome: 'Grigio', campione: '#A7A7A7', parete: '#8E8F8F', segno: '#A9AAAA', capo: '#A7A7A7', costina: '#F0F0EE', fodera: '#D5D7D7', scuro: false },
  nero: { nome: 'Nero', campione: '#212121', parete: '#2B2B2C', segno: '#1F1F20', capo: '#212121', costina: '#151515', fodera: '#3A3A3B', scuro: true },
  sabbia: { nome: 'Sabbia', campione: '#CBB895', parete: '#B9A685', segno: '#CDBB99', capo: '#CBB895', costina: '#B5A17C', fodera: '#E4DBC8', scuro: false },
  blu: { nome: 'Blu notte', campione: '#2B3A55', parete: '#33435F', segno: '#28364F', capo: '#2B3A55', costina: '#1F2B40', fodera: '#54627C', scuro: true },
};

// zone: 0 tessuto, 1 costina, 2 cappuccio, 3 cintura, 4 linguetta, 5 zip, 6 metallo, 7 fodera, 8 filo
const zone = (t, extra = {}) => ({ 0: t.capo, 1: t.costina, 2: t.capo, 3: t.capo, 4: t.costina, 5: '#EDEDEB', 6: '#C9CACA', 7: t.fodera, 8: t.capo, ...extra });

export const CAPI = {
  f051: {
    nome: 'F.05.1', tipo: 'Giacca tecnica', slot: 'sopra', stoffa: [5, 0.86, 0.25, 0.05], linguetta: 0.125,
    testo: 'Cappuccio con visiera, zip fino al mento, tasche inclinate.',
    colori: (t, k) => zone(t, {
      1: k === 'grigio' ? '#F0F0EE' : t.costina, 4: k === 'grigio' ? t.capo : t.costina,
      5: k === 'bianco' ? '#1D1D1D' : '#EDEDEB', 8: k === 'bianco' ? '#C2C4C4' : '#EDEDEB',
    }),
  },
  f014: {
    nome: 'F.01.4', tipo: 'Felpa con zip', slot: 'sopra', stoffa: [1, 0.9, 0.75, 0.04],
    testo: 'Felpato, costine 2×2, tasca a marsupio divisa dalla zip.',
    colori: (t, k) => zone(t, { 1: k === 'blu' ? '#1F2B40' : k === 'sabbia' ? t.costina : '#1A1A1A', 5: '#EDEDEB' }),
  },
  tee01: {
    nome: 'TEE-01', tipo: 'T-shirt', slot: 'sopra', stoffa: [0, 0.88, 0.45, 0.02],
    testo: 'Jersey compatto, girocollo a costina, spalla scesa.',
    colori: (t) => zone(t, { 1: t.capo, 4: t.capo }),
  },
  fullset: {
    nome: 'Full Set', tipo: 'Maglia in nylon', slot: 'sopra', stoffa: [2, 0.52, 0.0, 0.05],
    testo: 'Nylon asciutto, collo alto nello stesso tessuto, manica al gomito.',
    colori: (t) => zone(t, { 1: t.capo, 4: t.capo, 7: t.capo }),
  },
  p051: {
    nome: 'P.05.1', tipo: 'Pantalone dritto', breve: 'Dritto', slot: 'sotto', stoffa: [5, 0.86, 0.25, 0.05],
    testo: 'Coordinato della F.05.1: gamba dritta, tasche filettate.',
    colori: (t, k) => zone(t, { 1: t.capo, 4: t.capo, 8: k === 'bianco' ? '#C6C8C8' : '#EDEDEB' }),
  },
  lino: {
    nome: 'Lino', tipo: 'Pantalone ampio', breve: 'Ampio', slot: 'sotto', stoffa: [3, 0.92, 0.2, 0.10],
    testo: 'Lino, vita elastica, tasche a filo, gamba larga.',
    colori: (t) => zone(t, { 1: t.capo, 4: t.capo }),
  },
  short: {
    nome: 'Full Set', tipo: 'Short', slot: 'sotto', stoffa: [2, 0.52, 0.0, 0.05],
    testo: 'Nylon asciutto, cuciture rosse a vista, vita elastica.',
    colori: (t) => zone(t, { 1: t.capo, 4: t.capo, 7: t.capo, 8: '#C8102E' }),
  },
};
