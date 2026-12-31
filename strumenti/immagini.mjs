// Rigenera le immagini fisse a partire dal sito, da rifare quando cambiano i capi, i toni, la mappa o l'impaginazione:
//   site/img/capi-<tono>.webp   miniature dei capi, una striscia per tono nell'ordine del catalogo, sfondo trasparente
//   site/img/attesa.webp        la scena intera, orizzontale: la vede chi non ha il 3D. È più larga di ogni schermo, così si tagliano i lati e mai la testa
//   site/img/attesa-alta.webp   la stessa, verticale
//   site/img/condividi.jpg      anteprima dei link condivisi
// Uso: node strumenti/immagini.mjs [capi|attesa|condividi]   (serve Playwright con Chromium)
import fs from 'node:fs'; import path from 'node:path';
import { lancia, servi, SITO } from './banco.mjs';

const solo = process.argv[2], serve = (nome) => !solo || solo === nome;
const { casa, chiudi } = await servi({ '/tela': '<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{display:block}</style><canvas id="t"></canvas>' });
const browser = await lancia(); const salva = (nome, d) => { fs.writeFileSync(path.join(SITO, 'img', nome), d); console.log(nome, Math.round(d.length / 1024), 'KB'); };

// il palco da solo, senza pagina: miniature e anteprima
async function palco() {
  const pg = await browser.newPage(); pg.on('pageerror', (e) => console.error('errore', e.message)); await pg.goto(`${casa}tela`);
  const esito = await pg.evaluate(async ([capiSi, condividiSi]) => {
    const { Palco } = await import('/js/palco.js'); const { CAPI, TONI } = await import('/js/catalogo.js'); const { LO, LATO } = await import('/js/materiali.js');
    const tela = document.getElementById('t'), p = new Palco(tela, { base: '/', fermo: true }); await p.carica(); await Promise.all(Object.keys(CAPI).map((k) => p.prendi(k)));
    const uscita = {}, { scena, renderer } = p, capi = Object.values(p.capi); const foglio = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
    const intorno = scena.children.filter((o) => o !== p.uomo && !capi.some((c) => c.traccia === o)); // parete, pavimento, simbolo
    function vesti(sopra, sotto, tono, w, h, scala, inq) { p.look.sopra = sopra; p.look.sotto = sotto; for (const c of capi) c.fase(0); p.mondo(tono, { subito: true }); p.misuraTela(w, h, scala); p.inquadra(inq, true); for (let i = 0; i < 4; i++) p.passo(0.03); }
    // trasparenza vera: lo stesso scatto su nero e su bianco, solo con quello che deve restare
    function ritaglia(resta) {
      const { width: w, height: h } = tela, prima = [...p.uomo.children, ...intorno].map((o) => [o, o.visible]); for (const [o, v] of prima) o.visible = v && resta(o);
      const scatta = (sfondo) => { renderer.setClearColor(sfondo, 1); renderer.setRenderTarget(null); renderer.render(scena, p.camera); const [, x] = foglio(w, h); x.drawImage(tela, 0, 0); return x.getImageData(0, 0, w, h).data; };
      const n = scatta(0x000000), b = scatta(0xffffff), o = new ImageData(w, h), [c, x] = foglio(w, h);
      for (let j = 0; j < n.length; j += 4) { const a = 255 - Math.max(0, b[j + 1] - n[j + 1]); o.data[j + 3] = a; for (let m = 0; m < 3; m++) o.data[j + m] = a ? Math.min(255, (n[j + m] * 255) / a) : 0; }
      x.putImageData(o, 0, 0); for (const [q, v] of prima) q.visible = v; return c;
    }
    if (capiSi) for (const tono of Object.keys(TONI)) {
      const L = 240, chiavi = Object.keys(CAPI), [c, x] = foglio(L * chiavi.length, L); x.imageSmoothingQuality = 'high';
      chiavi.forEach((k, i) => {
        // ogni capo riempie il suo riquadro in altezza, così in miniatura si riconosce
        const v = p.capi[k].maglia.geometry.getAttribute('pos'), sopra = CAPI[k].slot === 'sopra'; let y0 = 9, y1 = -9, x1 = 0; for (let j = 0; j < v.count; j++) { const y = v.getY(j) * LATO + LO[1]; y0 = Math.min(y0, y); y1 = Math.max(y1, y); x1 = Math.max(x1, Math.abs(v.getX(j) * LATO + LO[0])); }
        const alto = Math.max((y1 - y0) * 1.06, sopra ? x1 * 2.08 : 0, k === 'short' ? 0.72 : 0); vesti(sopra ? k : '', sopra ? '' : k, tono, L, L, 2, { y: (y0 + y1) / 2, h: alto }); x.drawImage(ritaglia((o) => o === p.capi[k].gruppo), i * L, 0, L, L);
      });
      uscita[`capi-${tono}.webp`] = c.toDataURL('image/webp', 0.88);
    }
    if (condividiSi) { vesti('tee01', 'lino', 'rosso', 1200, 630, 2, { y: 1.42, h: 1.3, x: -0.13 }); p.posaSimbolo(0.44, 1.44, 2.1); p.passo(0.03); const [c, x] = foglio(1200, 630); x.imageSmoothingQuality = 'high'; x.drawImage(tela, 0, 0, 1200, 630); uscita['condividi.jpg'] = c.toDataURL('image/jpeg', 0.88); }
    return uscita;
  }, [serve('capi'), serve('condividi')]);
  for (const [nome, dati] of Object.entries(esito)) salva(nome, Buffer.from(dati.split(',')[1], 'base64'));
}

// la pagina vera con i testi nascosti: così l'immagine di riserva ha l'uomo, il simbolo e la mappa proprio dove li mette il sito
// la tela è più larga dell'impaginazione, che resta al centro larga quanto lo schermo di riferimento
async function attesa(nome, w, h, densita, telefono, largo) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: densita, isMobile: telefono, hasTouch: telefono }), pg = await c.newPage(); pg.on('pageerror', (e) => console.error('errore', e.message));
  const [sopra, sotto] = await (async () => { const { CAPI } = await import('./banco.mjs'); return ['sopra', 'sotto'].map((s) => Object.keys(CAPI).find((k) => CAPI[k].slot === s)); })();
  await pg.goto(`${casa}?${densita}#look-${sopra}-${sotto}-bianco`); await pg.waitForFunction(() => document.body.classList.contains('pronto'), null, { timeout: 60000 });
  await pg.addStyleTag({ content: `:is(.testata, .camerino, .mappa) { width: ${largo}px; margin-inline: auto; } .camerino { grid-template-columns: ${telefono ? '64px 1fr 52px' : '302px 1fr 302px'} !important; } :root { --margine: ${telefono ? 16 : 40}px !important; }` });
  const dati = await pg.evaluate(() => {
    const { p, regia } = window.prova; regia.misura(); const disegno = p.renderer.render; p.prossimoBattito = Infinity; p.battito = -1; p.uCorpo.uBatti.value = 0; p.renderer.render = () => {}; for (let i = 0; i < 150; i++) { regia.passo(0.04); p.passo(0.04); } p.renderer.render = disegno; regia.passo(0.001); p.passo(0.001);
    const c = document.createElement('canvas'); c.width = p.tela.width; c.height = p.tela.height; c.getContext('2d').drawImage(p.tela, 0, 0); return c.toDataURL('image/webp', 0.82);
  });
  salva(nome, Buffer.from(dati.split(',')[1], 'base64')); await c.close();
}

if (serve('capi') || serve('condividi')) await palco();
if (serve('attesa')) { await attesa('attesa.webp', 2160, 900, 1.25, false, 1440); await attesa('attesa-alta.webp', 820, 844, 1.6, true, 390); }
await browser.close(); chiudi();
