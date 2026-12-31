// Lettura dei modelli: JSON con "meta" (cuciture, pannelli, zone), "colonne" (nome: [tipo, righe, colonne, inizio, byte])
// e "dati", cioè tutte le colonne una dopo l'altra, compresse (deflate) e scritte in base64.
// Ogni colonna contiene differenze successive, con i byte bassi e quelli alti separati: si comprime molto meglio.
const TIPI = {
  uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, int16: Int16Array, uint32: Uint32Array,
};

function decodifica(tipo, righe, colonne, byte) {
  const Tipo = TIPI[tipo];
  const uscita = new Tipo(righe * colonne);
  const passo = Tipo.BYTES_PER_ELEMENT;
  const n = righe * colonne;
  for (let c = 0; c < colonne; c++) {
    let v = 0;
    for (let r = 0; r < righe; r++) {
      const i = c * righe + r;
      let d = 0;
      for (let b = 0; b < passo; b++) d |= byte[b * n + i] << (8 * b);
      v = (v + d) | 0;
      uscita[r * colonne + c] = v; // il tipo dell'array taglia i bit in eccesso
    }
  }
  return uscita;
}

async function sgonfia(testo) {
  const c = atob(testo), u = new Uint8Array(c.length); for (let i = 0; i < u.length; i++) u[i] = c.charCodeAt(i);
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
}

// a pezzi, così la barra di caricamento conta i byte arrivati davvero
async function scarica(url, avanza) {
  const risposta = await fetch(url);
  if (!risposta.ok) throw new Error(`${url}: ${risposta.status}`);
  if (!avanza || !risposta.body) return risposta.json();
  const lettore = risposta.body.getReader(), testo = new TextDecoder(); let tutto = '';
  for (;;) { const { done, value } = await lettore.read(); if (done) break; tutto += testo.decode(value, { stream: true }); avanza(value.length); }
  return JSON.parse(tutto + testo.decode());
}

// una rete di telefono inciampa: prima di arrendersi si riprova due volte
export async function insisti(f) { for (const pausa of [600, 1800]) try { return await f(); } catch { await new Promise((r) => setTimeout(r, pausa)); } return f(); }

export async function leggiModello(url, avanza) {
  const { meta, colonne, dati } = await insisti(() => scarica(url, avanza)); const grezzo = await sgonfia(dati); const a = {};
  for (const [nome, [tipo, righe, quante, da, byte]] of Object.entries(colonne)) a[nome] = { v: decodifica(tipo, righe, quante, new Uint8Array(grezzo, da, byte)), n: righe, c: quante };
  return { meta, a };
}
