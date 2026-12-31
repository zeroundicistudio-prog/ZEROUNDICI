// Fotografa il sito come lo vede chi lo apre, telefono e computer, scena per scena e nei tre colori: uno scatto alla volta, più un foglio che li raccoglie.
// Uso: node strumenti/scatti.mjs [cartella] [telefono|computer]   (di partenza scatti/, che git ignora; serve Playwright con Chromium; circa due minuti senza scheda grafica)
import fs from 'node:fs'; import path from 'node:path';
import { lancia, servi, SITO } from './banco.mjs';

const [cartella = path.join(SITO, '..', 'scatti'), solo] = process.argv.slice(2);
// scena, a che punto (in altezze di schermo), colore, scheda del configuratore
const TAPPE = [['#apertura', 0, 'nero'], ['#cartamodello', 0.5, 'nero'], ['#cartamodello', 1.35, 'nero'], ['#configura', 0, 'nero', 'sopra'], ['#configura', 0, 'nero', 'sotto'], ['#configura', 0, 'bianco', 'colore'], ['#configura', 0, 'rosso', 'colore'], ['#configura', 0, 'nero', 'misure'], ['#negozio', 1, 'nero']];
const SCHERMI = {
  telefono: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, nitidezza: 4, colonne: 5, largo: 390 },
  computer: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, nitidezza: 2, colonne: 3, largo: 800 },
};

fs.mkdirSync(cartella, { recursive: true });
const { casa, chiudi } = await servi(); const browser = await lancia();
async function fotografa(nome, { colonne, largo, nitidezza, ...schermo }) {
  const contesto = await browser.newContext(schermo), pg = await contesto.newPage(); pg.on('pageerror', (e) => console.error(nome, e.message));
  // senza scheda grafica l'antialias a campioni lascia puntini scuri sulla stoffa che nessun telefono mostra: qui si spegne, e il 3D si disegna al doppio dello schermo
  await pg.addInitScript(() => { const apri = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (tipo, o) { return apri.call(this, tipo, /webgl/.test(tipo) ? { ...o, antialias: false } : o); }; });
  await pg.goto(`${casa}?${nitidezza}`); await pg.waitForFunction(() => document.body.classList.contains('pronto'), null, { timeout: 60000 });
  // il tempo della scena si manda avanti senza disegnare, poi si disegna l'ultimo fotogramma
  const disegna = (si) => pg.evaluate((si) => { const { p } = window.prova; p.disegno ??= p.renderer.render; p.renderer.render = si ? p.disegno : () => {}; }, si); await disegna(false);
  const avanti = (s) => pg.evaluate((n) => { const { p, regia } = window.prova; for (let i = 0; i < n; i++) { regia.passo(0.04); p.passo(0.04); } }, Math.round(s / 0.04));
  const occhiAperti = () => pg.evaluate(() => { const { p } = window.prova; p.battito = -1; p.prossimoBattito = p.ultimoBattito = Infinity; p.uCorpo.uBatti.value = 0; });
  const scatti = [];
  for (const [scena, k, tono, scheda] of TAPPE) {
    await pg.evaluate(([tono, scheda]) => { document.getElementById(`tono-${tono}`).click(); if (scheda) document.querySelector(`[data-apre=${scheda}]`)?.click(); }, [tono, scheda]);
    await pg.evaluate(([id, k]) => window.scrollTo({ top: document.querySelector(id).offsetTop + k * innerHeight, behavior: 'instant' }), [scena, k]);
    await occhiAperti(); for (let i = 0; i < 3; i++) { await pg.waitForTimeout(80); await avanti(2); }
    // il pannello cambia colore col suo tempo: si aspettano l'onda e tutte le transizioni
    await pg.waitForFunction(() => !window.prova.p.onda, null, { timeout: 30000 }); await pg.waitForTimeout(100); await pg.waitForFunction(() => !document.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime < Infinity), null, { timeout: 30000 });
    await disegna(true); await avanti(0.04); const f = [nome, scatti.length + 1, scena.slice(1), tono, scheda].filter(Boolean).join('-');
    scatti.push((await pg.screenshot({ path: path.join(cartella, `${f}.png`) })).toString('base64')); await disegna(false);
  }
  await contesto.close();
  const tavolo = await browser.newPage({ viewport: { width: colonne * (largo + 16) - 16, height: 100 }, deviceScaleFactor: nome === 'telefono' ? 1.5 : 1 });
  await tavolo.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${colonne},${largo}px);gap:16px;background:#888}img{width:100%;display:block}</style>${scatti.map((s) => `<img src="data:image/png;base64,${s}">`).join('')}`);
  const f = path.join(cartella, `${nome}.png`); await tavolo.screenshot({ path: f, fullPage: true }); await tavolo.close(); console.log(f);
}
await Promise.all(Object.entries(SCHERMI).filter(([n]) => !solo || n === solo).map(([n, s]) => fotografa(n, s)));
await browser.close(); chiudi();
