// Rigenera le immagini fisse a partire dal palco 3D, da rifare quando cambiano i capi, i colori o la figura:
//   site/img/capi-<colore>.webp     miniature dei capi, una striscia per colore, sfondo trasparente
//   site/img/figura-<colore>.webp   la figura intera, sfondo trasparente: la vede chi non ha il 3D
//   site/img/condividi.jpg          anteprima dei link condivisi
// Uso: node strumenti/immagini.mjs [capi|figura|condividi]   (serve Playwright con Chromium)
import fs from 'node:fs'; import path from 'node:path';
import { lancia, servi, SITO } from './banco.mjs';

const { casa, chiudi } = await servi({ '/tela': '<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{display:block}</style><canvas id="t"></canvas>' });
const browser = await lancia(), pg = await browser.newPage(); pg.on('pageerror', (e) => console.error('errore', e.message)); await pg.goto(`${casa}tela`);

const esito = await pg.evaluate(async (solo) => {
  const { Palco } = await import('/js/palco.js'); const { CAPI, TONI } = await import('/js/catalogo.js');
  const tela = document.getElementById('t'), p = new Palco(tela, { base: '/', fermo: true }); await p.carica(); await Promise.all(Object.keys(CAPI).map((k) => p.prendi(k)));
  const [SOPRA, SOTTO] = ['sopra', 'sotto'].map((s) => Object.keys(CAPI).find((k) => CAPI[k].slot === s)); // il look dell'apertura
  const uscita = {}, serve = (nome) => !solo || solo === nome, { scena, renderer } = p, capi = Object.values(p.capi);
  const foglio = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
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

  for (const tono of Object.keys(TONI)) {
    if (serve('capi')) {
      const L = 220, chiavi = Object.keys(CAPI), [c, x] = foglio(L * chiavi.length, L); x.imageSmoothingQuality = 'high';
      chiavi.forEach((k, i) => {
        const v = p.capi[k].maglia.geometry.getAttribute('pos'), sopra = CAPI[k].slot === 'sopra'; let y0 = 9, y1 = -9; for (let j = 0; j < v.count; j++) { const y = v.getY(j) * 2.1 - 0.1; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        vesti(sopra ? k : '', sopra ? '' : k, tono, L, L, 2, { y: (y0 + y1) / 2, h: sopra ? Math.max(0.98, (y1 - y0) * 1.08) : 1.12 }); x.drawImage(ritaglia((o) => o === p.capi[k].gruppo), i * L, 0, L, L);
      });
      uscita[`capi-${tono}.webp`] = c.toDataURL('image/webp', 0.86);
    }
    if (serve('figura')) { vesti(SOPRA, SOTTO, tono, 620, 1160, 1, { y: 0.97, h: 2.18 }); uscita[`figura-${tono}.webp`] = ritaglia((o) => !intorno.includes(o)).toDataURL('image/webp', 0.84); }
  }
  if (serve('condividi')) { vesti(SOPRA, SOTTO, 'nero', 1200, 630, 1, { y: 1.42, h: 1.28, x: -0.14 }); p.posaSimbolo(0.42, 1.45, 2.05); p.passo(0.03); const [c, x] = foglio(1200, 630); x.drawImage(tela, 0, 0); uscita['condividi.jpg'] = c.toDataURL('image/jpeg', 0.86); }
  return uscita;
}, process.argv[2]);
for (const [nome, dati] of Object.entries(esito)) { const d = Buffer.from(dati.split(',')[1], 'base64'); fs.writeFileSync(path.join(SITO, 'img', nome), d); console.log(nome, Math.round(d.length / 1024), 'KB'); }
await browser.close(); chiudi();
