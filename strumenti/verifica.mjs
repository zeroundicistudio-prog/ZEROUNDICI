// Prova il sito in un browser vero: caricamento, sguardo, giro, tocchi, misure, tastiera, telefono, ripieghi, larghezze.
// Uso: node strumenti/verifica.mjs [desktop|telefono|tastiera|ripiego|larghezze|ritmo]   (serve Playwright con Chromium; circa un minuto)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const SITO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

// ?prova espone palco e regia in window.prova e disegna pochi pixel, che qui non si guardano; ?libera li espone e basta
const servizio = http.createServer((q, r) => {
  const [via, coda] = q.url.split('?'); const f = path.join(SITO, path.normalize(decodeURIComponent(via === '/' ? '/index.html' : via)));
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPI[path.extname(f)] ?? 'application/octet-stream' }); r.end(e ? '' : coda ? d.toString().replace('<html ', `<html data-prova="${coda === 'prova' ? 0.3 : coda}" `) : d); });
});
await new Promise((r) => servizio.listen(0, '127.0.0.1', r));
const CASA = `http://127.0.0.1:${servizio.address().port}/`;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let falliti = 0, fatti = 0;
const controlla = (parte, cosa, bene, visto = '') => { fatti++; if (!bene) falliti++; console.log(`${bene ? 'ok   ' : 'ERRORE'} ${parte}: ${cosa}${visto === '' ? '' : ` (${visto})`}`); };

async function apri(parte, opzioni = {}, { hash = '', prova = 'prova', prima } = {}) {
  const contesto = await browser.newContext({ viewport: { width: 1200, height: 750 }, permissions: ['clipboard-read', 'clipboard-write'], ...opzioni }); const pg = await contesto.newPage(); pg.errori = [];
  pg.on('pageerror', (e) => pg.errori.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') pg.errori.push(m.text()); }); pg.on('response', (r) => { if (r.status() >= 400) pg.errori.push(`${r.status()} ${r.url()}`); }); pg.on('request', (r) => { if (!r.url().startsWith(CASA) && !/^(data|blob):/.test(r.url())) pg.errori.push(`richiesta esterna ${r.url()}`); });
  if (prima) await pg.addInitScript(prima); await pg.goto(`${CASA}${prova ? `?${prova}` : ''}${hash}`); if (prova) await pg.waitForFunction(() => { window.orologio?.(0.02, 20); return document.body.classList.contains('pronto'); }, null, { timeout: 60000, polling: 50 });
  // il tempo della scena si può mandare avanti senza disegnare
  pg.avanti = (s) => pg.evaluate((n) => { const { p, regia } = window.prova, r = p.renderer.render; p.renderer.render = () => {}; for (let i = 0; i < n; i++) { regia.passo(0.04); p.passo(0.04); } p.renderer.render = r; }, Math.round(s / 0.04));
  pg.vai = async (id, k = 0.03) => { await pg.evaluate(([id, k]) => window.scrollTo({ top: document.querySelector(id).offsetTop + k * document.querySelector('.scena').offsetHeight, behavior: 'instant' }), [id, k]); await pg.waitForTimeout(100); await pg.avanti(3); };
  pg.look = () => pg.evaluate(() => { const v = (n) => document.querySelector(`input[name=${n}]:checked`).value; return `${v('sopra')} ${v('sotto')} ${v('tono')}`; });
  pg.punti = () => pg.evaluate(() => { const { p } = window.prova, t = document.querySelector('#tela'); const X = (x) => t.clientWidth * (0.5 + p.inq.x.x) + x * p.px, Y = (y) => t.clientHeight * (0.5 - p.inq.yv.x) - (y - p.inq.y.x) * p.px; return { petto: [X(0), Y(1.3)], coscia: [X(0.1), Y(0.6)], parete: [X(0.72), Y(0.5)], viso: [X(0), Y(1.75)] }; });
  pg.lato = () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  pg.chiudi = async () => { controlla(parte, 'nessun errore in pagina e nessuna richiesta esterna', !pg.errori.length, pg.errori.slice(0, 3).join(' | ')); await contesto.close(); }; return pg;
}

const PARTI = {
  async desktop() {
    const pg = await apri('desktop'); const testa = async (x, y) => { await pg.mouse.move(x, y, { steps: 2 }); await pg.avanti(1.4); return pg.evaluate(() => [window.prova.p.testa.x.x, window.prova.p.testa.y.x]); };
    const [ax, ay] = await testa(60, 60), [bx, by] = await testa(1180, 730); controlla('desktop', 'la testa segue il cursore', ax < bx - 0.2 && Math.abs(ay - by) > 0.1, `${ax.toFixed(2)} → ${bx.toFixed(2)}`);
    await pg.vai('#look'); const q = await pg.punti(); const passi = [];
    for (const k of ['petto', 'coscia', 'parete', 'viso']) { await pg.mouse.click(...q[k]); await pg.waitForTimeout(350); await pg.avanti(3); passi.push(await pg.look()); }
    controlla('desktop', 'un tocco cambia sopra, sotto e tono; sul viso niente', passi.join(' / ') === 'f014 p051 bianco / f014 lino bianco / f014 lino grigio / f014 lino grigio', passi.at(-1));
    const angolo = () => pg.evaluate(() => (window.prova.p.giro.x + window.prova.p.giro.extra) * 57.3); await pg.mouse.move(...q.petto); await pg.mouse.down(); await pg.mouse.move(q.petto[0] + 200, q.petto[1] + 4, { steps: 6 }); await pg.avanti(0.3); const g1 = await angolo(); await pg.mouse.up(); await pg.waitForFunction(() => window.prova.p.giro.a === 0, null, { timeout: 20000 }); await pg.avanti(3); const g2 = await angolo();
    controlla('desktop', 'trascinando gira, poi torna di fronte', g1 > 60 && Math.abs(g2) < 2, `${g1.toFixed(0)}° → ${g2.toFixed(0)}°`);
    for (const k of ['capo-tee01', 'capo-fullset', 'tono-blu', 'capo-f051', 'tono-nero', 'capo-short']) { await pg.evaluate((k) => document.getElementById(k).click(), k); await pg.avanti(0.24); } await pg.waitForTimeout(300); await pg.avanti(5);
    const in3d = await pg.evaluate(() => { const { p } = window.prova; return `${p.look.sopra} ${p.look.sotto} ${p.tono} ${Object.entries(p.capi).filter(([, c]) => c.presenza > 0.01).map(([k]) => k).sort().join('+')}`; }); controlla('desktop', 'cambi sovrapposti: scena e comandi restano d\'accordo', in3d === 'f051 short nero f051+short' && await pg.look() === 'f051 short nero', in3d);
    await pg.vai('#su-misura'); await pg.evaluate(() => { const i = document.querySelector('#misura-torace'); i.value = 110; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); }); await pg.avanti(2); const hash = await pg.evaluate(() => location.hash); controlla('desktop', 'le misure entrano nel link', hash === '#look-f051-short-nero-m186-110-78-94-44-58-82', hash);
    await pg.vai('#prenota');
    // gli appunti sono in comune fra le pagine aperte insieme: si guarda che cosa ci scrive questa
    await pg.evaluate(() => { const c = navigator.clipboard, scrivi = c.writeText.bind(c); c.writeText = (t) => { window.copiata = t; return scrivi(t); }; }); await pg.click('#copia'); await pg.waitForFunction(() => document.querySelector('#esito').textContent === 'Scheda copiata.', null, { timeout: 5000 }).catch(() => {}); const scheda = await pg.evaluate(() => window.copiata ?? ''); const chat = decodeURIComponent(await pg.getAttribute('#whatsapp', 'href')); controlla('desktop', 'scheda copiata e messaggio WhatsApp uguali e completi', /F\.05\.1[^]*Short[^]*Nero[^]*torace 110/.test(scheda) && chat.endsWith(scheda), scheda.replace(/\n+/g, ' / ')); controlla('desktop', 'niente scorrimento laterale', await pg.lato() <= 0); await pg.chiudi();
    const r = await apri('desktop', {}, { hash }); controlla('desktop', 'il link riapre look e misure', await r.look() === 'f051 short nero' && await r.inputValue('#misura-torace') === '110'); await r.chiudi();
  },
  async telefono() {
    const pg = await apri('telefono', { ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1 }); const cdp = await pg.context().newCDPSession(pg);
    const striscia = async (x0, y0, x1, y1) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] }); for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8 }] }); await pg.waitForTimeout(16); } }; const alza = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await striscia(200, 600, 200, 250); await alza(); await pg.waitForTimeout(400); controlla('telefono', 'il dito fa scorrere la pagina', await pg.evaluate(() => scrollY) > 200);
    await pg.vai('#look'); const q = await pg.punti(); await pg.touchscreen.tap(...q.petto); await pg.waitForTimeout(400); await pg.avanti(3); await pg.touchscreen.tap(...q.coscia); await pg.waitForTimeout(400); await pg.avanti(3); controlla('telefono', 'un tocco cambia il capo', await pg.look() === 'f014 lino bianco', await pg.look());
    const prima = await pg.evaluate(() => scrollY); await striscia(q.petto[0], q.petto[1], q.petto[0] + 130, q.petto[1] + 5); await pg.avanti(0.2); const g = await pg.evaluate(() => (window.prova.p.giro.x + window.prova.p.giro.extra) * 57.3); await alza(); controlla('telefono', 'di lato gira la figura senza muovere la pagina', g > 60 && Math.abs(await pg.evaluate(() => scrollY) - prima) < 4, `${g.toFixed(0)}°`);
    await pg.vai('#su-misura', 0.05); await pg.tap('.voci button[data-k=vita]'); const r = await pg.locator('#misura-vita').boundingBox(); await pg.touchscreen.tap(r.x + r.width * 0.8, r.y + r.height / 2); await pg.waitForTimeout(200); controlla('telefono', 'il cursore della misura risponde al dito', +await pg.inputValue('#misura-vita') > 90); await pg.vai('#prenota', 0.35); await pg.tap('#copia'); await pg.waitForTimeout(200); controlla('telefono', 'copia della scheda', await pg.textContent('#esito') === 'Scheda copiata.');
    const piccoli = await pg.evaluate(() => [...document.querySelectorAll('a, button, label.capo, label.campione, input[type=range]')].filter((e) => !e.closest('.salta')).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && r.height && (r.height < 43.5 || r.width < 43.5)).map(([e]) => e.textContent.trim() || e.id)); controlla('telefono', 'bersagli di almeno 44 px', !piccoli.length, piccoli.join(', ')); controlla('telefono', 'niente scorrimento laterale', await pg.lato() <= 0); await pg.chiudi();
  },
  async tastiera() {
    const pg = await apri('tastiera'); const visti = new Set(), nascosti = [];
    for (let i = 0; i < 40; i++) {
      await pg.keyboard.press('Tab'); const id = await pg.evaluate(() => { const e = document.activeElement; return e.id || e.hash || e.textContent.trim(); }); visti.add(id);
      // lo scorrimento è morbido: gli si dà il tempo di arrivare
      await pg.waitForFunction(() => { const e = document.activeElement, r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && +getComputedStyle(e.closest('.battuta') ?? e).opacity > 0.9; }, null, { timeout: 6000 }).catch(() => nascosti.push(id)); if (id === 'copia') break;
    }
    controlla('tastiera', 'Tab arriva a tutti i comandi', ['capo-f051', 'capo-p051', 'tono-bianco', 'sorprendimi', 'gira', 'misura-altezza', 'misura-gamba', 'base', 'whatsapp', 'copia'].every((k) => visti.has(k)), `${visti.size} fermate`); controlla('tastiera', 'il comando attivo è sempre in vista', !nascosti.length, nascosti.join(', '));
    await pg.vai('#look'); await pg.focus('#capo-f051'); await pg.keyboard.press('ArrowRight'); controlla('tastiera', 'le frecce cambiano capo', await pg.look() === 'f014 p051 bianco'); await pg.chiudi();
  },
  async ripiego() {
    const pg = await apri('ripiego', {}, { prova: '', prima: () => { const v = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : v.call(this, t, ...a); }; } });
    await pg.waitForTimeout(800); await pg.evaluate(() => { document.getElementById('tono-nero').click(); document.getElementById('capo-f014').click(); }); controlla('ripiego', 'senza WebGL si compone lo stesso e la scheda è giusta', await pg.isVisible('.avviso') && /F\.01\.4[^]*Nero/.test(decodeURIComponent(await pg.getAttribute('#whatsapp', 'href')))); controlla('ripiego', 'senza WebGL niente scorrimento laterale', await pg.lato() <= 0); await pg.chiudi();
    const nudo = await apri('ripiego', { javaScriptEnabled: false }, { prova: '' }); controlla('ripiego', 'senza JavaScript restano testi e contatto', await nudo.isVisible('#t-corpo') && await nudo.isVisible('#whatsapp') && /wa\.me\/\d+$/.test(await nudo.getAttribute('#whatsapp', 'href'))); await nudo.chiudi();
    const quieto = await apri('ripiego', { reducedMotion: 'reduce' }); await quieto.vai('#look'); await quieto.evaluate(() => document.getElementById('tono-blu').click()); await quieto.avanti(1); controlla('ripiego', 'movimento ridotto: il tono cambia senza onda lunga', await quieto.evaluate(() => !window.prova.p.onda && window.prova.p.tono === 'blu')); await quieto.chiudi();
  },
  async larghezze() {
    const pg = await apri('larghezze'); const male = [];
    for (const [w, h] of [[320, 568], [360, 640], [400, 860], [700, 900], [844, 390], [780, 560], [1024, 768], [1920, 1080]]) { await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(150); if (await pg.lato() > 0) male.push(`${w}×${h} laterale`); for (const id of ['#look', '#su-misura']) { await pg.vai(id, 0.05); const fuori = await pg.evaluate((id) => [...document.querySelectorAll(`${id} :is(button, label, input[type=range], a, output)`)].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth + 1); }).map((e) => e.textContent.trim().slice(0, 16) || e.id), id); if (fuori.length) male.push(`${w}×${h} ${id}: ${fuori.slice(0, 3).join(', ')}`); } }
    controlla('larghezze', 'da 320 a 1920 px i comandi stanno nello schermo', !male.length, male.join(' | ')); await pg.chiudi();
  },
  async ritmo() {
    // fotogrammi finti: arrivano quando lo dice la prova, non quando ce la fa questa macchina
    const pg = await apri('ritmo', { deviceScaleFactor: 2 }, { prova: 'libera', prima: () => { const coda = []; let t = performance.now(); performance.now = () => t; window.requestAnimationFrame = (f) => coda.push(f); window.orologio = (s, ms) => { for (let x = 0; x < s * 1000; x += ms) { t += ms; for (const f of coda.splice(0)) f(t); } }; } });
    const q = await pg.evaluate(async () => {
      const { p } = window.prova; p.renderer.render = () => {}; const nitida = []; for (const s of [3, 25]) { window.orologio(s, 1000 / 60); nitida.push(p.dpr); } let t = p.t; window.orologio(3, 180); const lenta = [p.t - t]; window.dispatchEvent(new Event('scroll')); t = p.t; window.orologio(3, 180); lenta.push(p.t - t);
      const quanti = async (w, h) => { Object.assign(p.tela.style, { width: `${w}px`, height: `${h}px` }); await new Promise((r) => setTimeout(r, 200)); return p.tela.width * p.tela.height / 1e6; }; const pixel = [await quanti(1200, 750), await quanti(2560, 1440)]; p.tela.removeAttribute('style');
      const { Nitidezza } = await import('./js/nitidezza.js'); // costo(risoluzione, tempo) = millisecondi che la scheda grafica impiega
      const schermo = (massimo, costo, periodo = 1000 / 60) => { const n = new Nitidezza(massimo); let sfocata = 0, ms = 0, cambi = 0; for (let t = 0; t < 40000; t += ms) { ms = Math.max(1, Math.ceil(costo(n.dpr, t) / periodo - 0.02)) * periodo; if (n.dpr < massimo * 0.95) sfocata += ms / 1000; if (n.conta(ms) && t > 20000) cambi++; } return { dpr: n.dpr, ms, sfocata, cambi }; }; let i = 0;
      return { nitida, lenta, pixel, veloce: schermo(2, () => 6), risparmio: schermo(1.75, () => 6, 1000 / 30), hertz50: schermo(2, (d, t) => t < 3000 ? 30 : 6, 20), debole: schermo(2, (d) => 11 * d * d), software: schermo(1, (d) => 100 + 200 * d * d), avvio: schermo(2, (d, t) => t < 3000 && ++i % 9 === 0 ? 150 : 6) };
    });
    const dice = (s) => `${s.dpr.toFixed(2)}, ${s.ms.toFixed(0)} ms, sotto il massimo per ${s.sfocata.toFixed(1)} s`;
    controlla('ritmo', 'a riposo la figura resta nitida', q.nitida.every((d) => d === 2), q.nitida.join(' → ')); controlla('ritmo', 'a pochi fotogrammi la scena va alla stessa velocità', q.lenta.every((s) => Math.abs(s - 3) < 0.2), q.lenta.map((s) => `${s.toFixed(2)} s su 3`).join(', '));
    controlla('ritmo', 'su uno schermo enorme non si passano i pixel di un 4K', q.pixel[0] === 3.6 && q.pixel[1] > 8 && q.pixel[1] < 8.31, q.pixel.map((x) => `${x.toFixed(1)} milioni`).join(', '));
    controlla('ritmo', 'macchina veloce: sempre al massimo', q.veloce.sfocata === 0, dice(q.veloce)); controlla('ritmo', 'risparmio energetico a 30 fotogrammi: torna nitida', q.risparmio.dpr === 1.75 && q.risparmio.sfocata < 2.5, dice(q.risparmio)); controlla('ritmo', 'schermo a 50 Hz: risale dopo un avvio lento', q.hertz50.dpr > 1.8, dice(q.hertz50));
    controlla('ritmo', 'scheda debole: fluida e stabile', q.debole.ms < 17 && q.debole.dpr > 0.95 && q.debole.cambi === 0, dice(q.debole)); controlla('ritmo', 'senza scheda grafica: subito al minimo', q.software.dpr <= 0.64 && q.software.cambi === 0, dice(q.software)); controlla('ritmo', 'intoppi del caricamento: non contano', q.avvio.sfocata === 0, dice(q.avvio)); await pg.chiudi();
  },
};
const scelte = process.argv[2] ? [process.argv[2]] : Object.keys(PARTI);
// tre alla volta: il 3D qui lo disegna il processore, e troppe pagine insieme falsano i tempi
await Promise.all([0, 1, 2].map(async () => { for (let k; (k = scelte.shift());) await PARTI[k]().catch((e) => controlla(k, 'prova interrotta', false, e.message.split('\n')[0])); }));
await browser.close(); servizio.close(); console.log(falliti ? `${falliti} prove su ${fatti} non passate` : `${fatti} prove, tutte passate`); process.exit(falliti ? 1 : 0);
