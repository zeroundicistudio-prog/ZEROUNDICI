// Fotografa il sito come lo vede chi lo apre, telefono e computer, nei sei toni e nei momenti che contano: uno scatto alla volta, più un foglio che li raccoglie.
// Uso: node strumenti/scatti.mjs [cartella] [telefono|computer]   (di partenza scatti/, che git ignora; serve Playwright con Chromium; circa un minuto senza scheda grafica)
import fs from 'node:fs'; import path from 'node:path';
import { lancia, servi, SITO, TONI } from './banco.mjs';

const [cartella = path.join(SITO, '..', 'scatti'), solo] = process.argv.slice(2);
const domanda = (k) => `.domande [data-domanda=${k}]`;
// nome dello scatto, tono, che cosa si preme per arrivarci
const TAPPE = [['apertura'], ...Object.keys(TONI).map((t) => ['look', t]), ['da-vicino', 'bianco', '#vicino'], ['come-arrivo', 'bianco', domanda('arrivo')], ['come-nasce', 'bianco', domanda('nasce')], ['quanto-costa', 'rosso', domanda('costo')], ['misure', 'bianco', (telefono) => (telefono ? '#metro' : '#misura-torace')]];
const SCHERMI = {
  telefono: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, nitidezza: 4, colonne: 6, largo: 390 },
  computer: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, nitidezza: 2, colonne: 3, largo: 800 },
};

fs.mkdirSync(cartella, { recursive: true });
const { casa, chiudi } = await servi(); const browser = await lancia();
async function fotografa(nome, { colonne, largo, nitidezza, ...schermo }) {
  const contesto = await browser.newContext(schermo), pg = await contesto.newPage(); pg.on('pageerror', (e) => console.error(nome, e.message));
  await pg.addInitScript(() => {
    // senza scheda grafica l'antialias a campioni lascia puntini scuri sulla stoffa che nessun telefono mostra: qui si spegne, e il 3D si disegna al doppio dello schermo
    const apri = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (tipo, o) { return apri.call(this, tipo, /webgl/.test(tipo) ? { ...o, antialias: false } : o); };
    const aspetta = window.setTimeout; window.setTimeout = (f, ms, ...a) => aspetta(f, ms === 1900 ? 1e6 : ms, ...a); // l'apertura resta finché non si preme un tasto
  });
  await pg.goto(`${casa}?${nitidezza}`); await pg.waitForFunction(() => document.body.classList.contains('pronto'), null, { timeout: 60000 });
  await pg.addStyleTag({ content: ':focus-visible { outline: none !important; }' }); // qui si preme con i tasti, chi guarda usa il dito
  // il tempo della scena si manda avanti senza disegnare; per lo scatto si disegna un fotogramma solo e lo si tiene fermo
  await pg.evaluate(() => { const { p } = window.prova; p.disegno = p.renderer.render; p.renderer.render = () => {}; });
  const disegna = () => pg.evaluate(async () => { const { p, regia } = window.prova; p.renderer.render = p.disegno; regia.passo(0.04); p.passo(0.04); p.renderer.render = p.passo = () => {}; await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); });
  const avanti = (s) => pg.evaluate(async (n) => { const { p, regia } = window.prova; delete p.passo; await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); for (let i = 0; i < n; i++) { regia.passo(0.04); p.passo(0.04); } }, Math.round(s / 0.04));
  const occhiAperti = () => pg.evaluate(() => { const { p } = window.prova; p.battito = -1; p.prossimoBattito = p.ultimoBattito = Infinity; p.uCorpo.uBatti.value = 0; });
  const premi = (s) => pg.evaluate((s) => { const e = document.querySelector(s); e.focus({ preventScroll: true }); if (e.type !== 'range') e.click(); }, s);
  const scatti = [];
  for (const [tappa, tono, comando] of TAPPE) {
    if (tono) { // si riparte ogni volta dal look intero: Esc chiude domanda, misure e vista da vicino
      await pg.evaluate(() => document.activeElement?.blur()); for (let i = 0; i < 3; i++) await pg.keyboard.press('Escape');
      await premi(`#tono-${tono}`); await pg.evaluate(() => document.activeElement?.blur()); if (comando) await premi(typeof comando === 'function' ? comando(nome === 'telefono') : comando);
    }
    await occhiAperti(); for (let i = 0; i < 3; i++) await avanti(2);
    // la pagina cambia colore col suo tempo: si aspettano l'onda e tutte le transizioni
    await pg.waitForFunction(() => !window.prova.p.onda && !document.querySelector('.vira[data-tono]'), null, { timeout: 30000 }); await pg.waitForFunction(() => !document.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime < Infinity), null, { timeout: 30000 });
    await disegna(); const f = [nome, String(scatti.length + 1).padStart(2, '0'), tappa, tappa === 'look' && tono].filter(Boolean).join('-');
    scatti.push((await pg.screenshot({ path: path.join(cartella, `${f}.png`) })).toString('base64'));
  }
  await contesto.close();
  const tavolo = await browser.newPage({ viewport: { width: colonne * (largo + 16) - 16, height: 100 }, deviceScaleFactor: nome === 'telefono' ? 1.5 : 1 });
  await tavolo.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${colonne},${largo}px);gap:16px;background:#888}img{width:100%;display:block}</style>${scatti.map((s) => `<img src="data:image/png;base64,${s}">`).join('')}`);
  const f = path.join(cartella, `${nome}.png`); await tavolo.screenshot({ path: f, fullPage: true }); await tavolo.close(); console.log(f);
}
await Promise.all(Object.entries(SCHERMI).filter(([n]) => !solo || n === solo).map(([n, s]) => fotografa(n, s)));
await browser.close(); chiudi();
