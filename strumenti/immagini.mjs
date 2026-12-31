// Rigenera le immagini fisse a partire dal palco 3D:
//   site/img/capi-<tono>.webp   miniature dei capi (una striscia per tono, sfondo trasparente)
//   site/img/attesa.webp        immagine di riserva quando il 3D non parte (orizzontale)
//   site/img/attesa-alta.webp   la stessa, verticale
//   site/img/condividi.jpg      anteprima per i link condivisi
// Uso: node strumenti/immagini.mjs [capi|attesa|condividi]   (serve Playwright con Chromium)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const SITO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const TIPI = { '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json' };
const PAGINA = `<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{display:block}</style><canvas id="t"></canvas>`;

const servizio = http.createServer((q, r) => {
  const via = decodeURIComponent(q.url.split('?')[0]);
  if (via === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PAGINA); }
  fs.readFile(path.join(SITO, path.normalize(via)), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPI[path.extname(via)] ?? 'application/octet-stream' }); r.end(e ? '' : d); });
});
await new Promise((r) => servizio.listen(0, '127.0.0.1', r));
const solo = process.argv[2];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage(); pg.on('pageerror', (e) => console.error('errore', e.message));
await pg.goto(`http://127.0.0.1:${servizio.address().port}/`);

const esito = await pg.evaluate(async (solo) => {
  const { Palco } = await import('/js/palco.js'); const { CAPI, TONI } = await import('/js/catalogo.js');
  const tela = document.getElementById('t'); const p = new Palco(tela, { base: '/', fermo: true }); await p.carica(); await Promise.all(Object.keys(CAPI).map((k) => p.prendi(k)));
  const uscita = {}; const url = (c, tipo, q) => c.toDataURL(tipo, q);
  const foto = (w, h, scala, look, tono, inq, sim) => {
    p.look.sopra = look[0]; p.look.sotto = look[1]; for (const c of Object.values(p.capi)) c.fase(0); p.mondo(tono, { subito: true }); p.misuraTela(w, h, scala); if (sim) p.posaSimbolo(...sim); p.inquadra(inq, true); for (let i = 0; i < 4; i++) p.passo(0.03);
    const c = document.createElement('canvas'); c.width = w * scala; c.height = h * scala; c.getContext('2d').drawImage(tela, 0, 0); return c;
  };

  if (!solo || solo === 'capi') {
    const L = 220, H = 220, chiavi = Object.keys(CAPI); const scena = p.scena; const R = p.renderer;
    const altri = scena.children.filter((o) => o !== p.uomo && !Object.values(p.capi).some((c) => c.traccia === o));
    for (const tono of Object.keys(TONI)) {
      const striscia = document.createElement('canvas'); striscia.width = L * chiavi.length; striscia.height = H; const x = striscia.getContext('2d');
      p.mondo(tono, { subito: true });
      chiavi.forEach((k, i) => {
        const c = p.capi[k]; p.look.sopra = CAPI[k].slot === 'sopra' ? k : ''; p.look.sotto = CAPI[k].slot === 'sotto' ? k : ''; for (const o of Object.values(p.capi)) o.fase(o === c ? 1 : 0);
        // riquadro del capo
        const v = c.maglia.geometry.getAttribute('pos'); let y0 = 9, y1 = -9; for (let j = 0; j < v.count; j++) { const y = v.getY(j) * 2.1 - 0.1; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const alto = CAPI[k].slot === 'sopra' ? 0.98 : 1.12; p.misuraTela(L, H, 2); p.inquadra({ y: (y0 + y1) / 2, h: alto }, true); p.passo(0.03);
        const figli = p.uomo.children.map((o) => [o, o.visible]); const mondo = altri.map((o) => [o, o.visible]);
        for (const [o] of figli) o.visible = o === c.gruppo; for (const [o] of mondo) o.visible = false;
        const scatta = (sfondo) => { R.setClearColor(sfondo, 1); R.setRenderTarget(null); R.render(scena, p.camera); const q = document.createElement('canvas'); q.width = L * 2; q.height = H * 2; const z = q.getContext('2d', { willReadFrequently: true }); z.drawImage(tela, 0, 0); return z.getImageData(0, 0, L * 2, H * 2); };
        // trasparenza vera: stesso scatto su nero e su bianco
        const n = scatta(0x000000), w = scatta(0xffffff); const o = new ImageData(L * 2, H * 2);
        for (let j = 0; j < o.data.length; j += 4) { const a = 255 - Math.max(0, w.data[j + 1] - n.data[j + 1]); o.data[j + 3] = a; for (let m = 0; m < 3; m++) o.data[j + m] = a ? Math.min(255, (n.data[j + m] * 255) / a) : 0; }
        const q = document.createElement('canvas'); q.width = L * 2; q.height = H * 2; q.getContext('2d').putImageData(o, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(q, i * L, 0, L, H);
        for (const [m, vis] of [...figli, ...mondo]) m.visible = vis;
      });
      uscita[`capi-${tono}.webp`] = url(striscia, 'image/webp', 0.86);
    }
  }
  if (!solo || solo === 'attesa') {
    uscita['attesa.webp'] = url(foto(1600, 1000, 1, ['f051', 'p051'], 'bianco', { y: 1.0, h: 2.35, x: 0.16 }, [0.4524, 1.42, 2.4]), 'image/webp', 0.8);
    uscita['attesa-alta.webp'] = url(foto(900, 1600, 1, ['f051', 'p051'], 'bianco', { y: 1.0, h: 3.0, x: -0.17, yv: 0.14 }, [0.301, 1.6, 1.6]), 'image/webp', 0.8);
  }
  if (!solo || solo === 'condividi') uscita['condividi.jpg'] = url(foto(1200, 630, 1, ['f014', 'lino'], 'nero', { y: 1.17, h: 1.62, x: -0.17 }, [0.5278, 1.24, 2.8]), 'image/jpeg', 0.86);
  return uscita;
}, solo);
for (const [nome, dati] of Object.entries(esito)) { const d = Buffer.from(dati.split(',')[1], 'base64'); fs.writeFileSync(path.join(SITO, 'img', nome), d); console.log(nome, Math.round(d.length / 1024), 'KB'); }
await b.close(); servizio.close();
