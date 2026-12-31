// Prova il sito in un browser vero: sguardo, giro, tocchi, misure, telefono, rete lenta, tastiera, ripieghi, larghezze, pezzi sulla parete, volo, corpi, regole del marchio, ritmo.
// Uso: node strumenti/verifica.mjs [desktop|telefono|rete|tastiera|ripiego|larghezze|pezzi|volo|corpi|regole|ritmo]   (serve Playwright con Chromium; circa sette minuti senza scheda grafica)
import fs from 'node:fs'; import path from 'node:path';
import { CAPI, devices, lancia, MISURE, servi, SITO, TONI } from './banco.mjs';

// Si prova con i capi che ci sono nel catalogo: il primo di ogni lato è quello con cui si apre il sito.
const [SOPRA, SOTTO] = ['sopra', 'sotto'].map((s) => Object.keys(CAPI).filter((k) => CAPI[k].slot === s)); const [A, B = A] = SOPRA, [C, D = C] = SOTTO;
const intero = (k) => `${CAPI[k].nome} ${CAPI[k].tipo}`; const addosso = (a, b, tono) => `${a} ${b} ${tono} ${[a, b].sort().join('+')}`; const misura = (k) => MISURE.find((m) => m.k === k);

const { casa: CASA, chiudi } = await servi(); const browser = await lancia();
let falliti = 0, fatti = 0;
const controlla = (parte, cosa, bene, visto = '') => { fatti++; if (!bene) falliti++; console.log(`${bene ? 'ok   ' : 'ERRORE'} ${parte}: ${cosa}${visto === '' ? '' : ` (${visto})`}`); };

async function apri(parte, opzioni = {}, { hash = '', prova = 'prova', prima, rotte } = {}) {
  const contesto = await browser.newContext({ viewport: { width: 1200, height: 750 }, ...opzioni }); const pg = await contesto.newPage(); pg.errori = [];
  pg.on('pageerror', (e) => pg.errori.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') pg.errori.push(m.text()); }); pg.on('response', (r) => { if (r.status() >= 400) pg.errori.push(`${r.status()} ${r.url()}`); });
  pg.on('request', (r) => { if (!r.url().startsWith(CASA) && !/^(data|blob):/.test(r.url())) pg.errori.push(`richiesta esterna ${r.url()}`); });
  await pg.addInitScript(() => { window.pixel = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d'); c.drawImage(i, 0, 0); return c; }; }); // legge uno scatto della pagina
  await rotte?.(pg); if (prima) await pg.addInitScript(prima); await pg.goto(`${CASA}${prova ? `?${prova}` : ''}${hash}`);
  if (prova) await pg.waitForFunction(() => { window.orologio?.(0.02, 20); return document.body.classList.contains('pronto'); }, null, { timeout: 60000, polling: 50 });
  // il tempo della scena si può mandare avanti senza disegnare; poi si aspetta che la pagina la segua
  pg.avanti = (s) => pg.evaluate((n) => { const { p, regia } = window.prova, r = p.renderer.render; p.renderer.render = () => {}; for (let i = 0; i < n; i++) { regia.passo(0.04); p.passo(0.04); } p.renderer.render = r; return new Promise((f) => { requestAnimationFrame(() => f()); }); }, Math.round(s / 0.04));
  pg.vai = async (id, k = 0.03) => { await pg.evaluate(([id, k]) => window.scrollTo({ top: document.querySelector(id).offsetTop + k * innerHeight, behavior: 'instant' }), [id, k]); await pg.waitForTimeout(100); await pg.avanti(3); };
  // cambia finestra e aspetta che la regia si sia rimisurata
  pg.schermo = async (w, h) => { await pg.setViewportSize({ width: w, height: h }); await pg.waitForFunction((w) => { const { regia } = window.prova, t = document.querySelector('#tela'); return innerWidth === w && regia.w === t.clientWidth && regia.h === t.clientHeight; }, w); await pg.avanti(0.1); };
  pg.look = () => pg.evaluate(() => { const v = (n) => document.querySelector(`input[name=${n}]:checked`).value; return `${v('sopra')} ${v('sotto')} ${v('tono')}`; });
  // quello che la figura ha addosso davvero
  pg.scena = () => pg.evaluate(() => { const { p } = window.prova; return `${p.look.sopra} ${p.look.sotto} ${p.tono} ${Object.entries(p.capi).filter(([, c]) => c.presenza > 0.01).map(([k]) => k).sort().join('+')}`; });
  // dove stanno sullo schermo petto, coscia, parete e viso
  pg.punti = () => pg.evaluate(() => { const { p } = window.prova, t = document.querySelector('#tela'); const X = (x) => t.clientWidth * (0.5 + p.inq.x.x) + x * p.px, Y = (y) => t.clientHeight * (0.5 - p.inq.yv.x) - (y - p.inq.y.x) * p.px; return { petto: [X(0), Y(1.3)], coscia: [X(0.1), Y(0.6)], parete: [X(0.62), Y(0.5)], viso: [X(0), Y(1.75)], testa: 0.2 * p.px }; });
  pg.lato = () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  pg.messaggio = async (s = '#prenota') => decodeURIComponent(await pg.getAttribute(s, 'href'));
  pg.chiudi = async () => { controlla(parte, 'nessun errore in pagina e nessuna richiesta esterna', !pg.errori.length, pg.errori.slice(0, 3).join(' | ')); await contesto.close(); }; return pg;
}
const gradi = () => (window.prova.p.giro.x + window.prova.p.giro.extra) * 57.3;

const PARTI = {
  async desktop() {
    const pg = await apri('desktop'); const testa = async (x, y) => { await pg.mouse.move(x, y, { steps: 2 }); await pg.avanti(1.4); return pg.evaluate(() => [window.prova.p.testa.x.x, window.prova.p.testa.y.x]); };
    const [ax, ay] = await testa(60, 60), [bx, by] = await testa(1180, 730); controlla('desktop', 'la testa segue il cursore', ax < bx - 0.2 && Math.abs(ay - by) > 0.1, `${ax.toFixed(2)} → ${bx.toFixed(2)}`);
    await pg.vai('#configura'); const q = await pg.punti(); const passi = [];
    for (const k of ['petto', 'coscia', 'parete', 'viso']) { await pg.mouse.click(...q[k]); await pg.waitForTimeout(350); await pg.avanti(3); passi.push(await pg.look()); }
    controlla('desktop', 'un tocco cambia sopra, sotto e colore; sul viso niente', passi.join(' / ') === `${B} ${C} nero / ${B} ${D} nero / ${B} ${D} bianco / ${B} ${D} bianco`, passi.at(-1));
    await pg.mouse.move(...q.petto); await pg.mouse.down(); await pg.mouse.move(q.petto[0] + 200, q.petto[1] + 4, { steps: 6 }); await pg.avanti(0.3); const g1 = await pg.evaluate(gradi);
    await pg.mouse.up(); await pg.waitForFunction(() => window.prova.p.giro.a === 0, null, { timeout: 20000 }); await pg.avanti(3); const g2 = await pg.evaluate(gradi); controlla('desktop', 'trascinando gira, poi torna di fronte', g1 > 60 && Math.abs(g2) < 2, `${g1.toFixed(0)}° → ${g2.toFixed(0)}°`);
    const Z = SOTTO.at(-1), petto = misura('torace').a - 6; for (const k of [`capo-${SOPRA.at(-2)}`, `capo-${SOPRA.at(-1)}`, 'tono-rosso', `capo-${B}`, 'tono-nero', `capo-${Z}`]) { await pg.evaluate((k) => document.getElementById(k).click(), k); await pg.avanti(0.24); } await pg.waitForTimeout(300); await pg.avanti(5);
    const in3d = await pg.scena(); controlla('desktop', 'cambi sovrapposti: scena e comandi restano d\'accordo', in3d === addosso(B, Z, 'nero') && await pg.look() === `${B} ${Z} nero`, in3d);
    await pg.evaluate((cm) => { const i = document.querySelector('#misura-torace'); i.value = cm; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); }, petto); await pg.avanti(2);
    const hash = await pg.evaluate(() => location.hash); controlla('desktop', 'le misure entrano nel link', hash === `#look-${B}-${Z}-nero-m${MISURE.map((m) => (m.k === 'torace' ? petto : m.base) * 10).join('-')}`, hash);
    const chat = await pg.messaggio(); controlla('desktop', 'il messaggio WhatsApp porta capi, colore, misure e link', /^https:\/\/wa\.me\/\d+\?text=/.test(chat) && [`Sopra: ${intero(B)}\n`, `Sotto: ${intero(Z)}\n`, `Colore: ${TONI.nero.nome}\n`, `torace ${petto}`].every((t) => chat.includes(t)) && chat.endsWith(hash), chat.replace(/\n+/g, ' / ').slice(0, 260));
    controlla('desktop', 'tutti i pulsanti WhatsApp portano la stessa scelta', (await pg.evaluate(() => [...document.querySelectorAll('a[href^="https://wa.me/"]')].map((a) => a.href))).every((h, i, l) => h === l[0]));
    // un secondo colore a metà del primo: nessuna scritta resta a quello di due scelte prima, dove non si leggerebbe, e alla fine la pagina ha tutta l'ultimo
    const blocchi = (k) => pg.evaluate((k) => { if (k) document.getElementById(k).click(); return [...document.querySelectorAll(':is(.testata a, .battuta, .foglio, .etichette, .punti)[data-tono]')].map((e) => e.dataset.tono); }, k);
    await blocchi('tono-rosso'); await pg.waitForTimeout(120); const meta = await blocchi('tono-bianco'); await pg.waitForFunction(() => !window.prova.p.onda, null, { timeout: 30000 }); await pg.waitForTimeout(200); const fine = await blocchi();
    controlla('desktop', 'due colori scelti di fila: ogni scritta resta leggibile e arriva all\'ultimo', meta.length && !meta.includes('nero') && !fine.length && await pg.evaluate(() => document.body.dataset.tono) === 'bianco', [...new Set(meta), ...fine].join(', '));
    // cambiando grandezza la tela si svuota: va ridisegnata nello stesso istante, o lo schermo lampeggia nero
    await pg.evaluate(() => { const { p } = window.prova, m = p.misuraTela, r = p.renderer.render; let disegnata = true; window.lampi = 0; p.misuraTela = function (...a) { disegnata = false; return m.apply(this, a); }; p.renderer.render = function (...a) { disegnata = true; return r.apply(this, a); }; new ResizeObserver(() => { if (!disegnata) window.lampi++; }).observe(document.querySelector('#tela')); });
    for (const [w, h] of [[1100, 750], [1100, 700], [1200, 750]]) await pg.schermo(w, h); const lampi = await pg.evaluate(() => window.lampi); controlla('desktop', 'cambiando finestra la figura non lampeggia', lampi === 0, lampi || '');
    controlla('desktop', 'niente scorrimento laterale', await pg.lato() <= 0); await pg.chiudi();
    const r = await apri('desktop', {}, { hash }); controlla('desktop', 'il link riapre look e misure', await r.look() === `${B} ${Z} nero` && +await r.inputValue('#misura-torace') === petto && +await r.inputValue('#misura-vita') === misura('vita').base);
    await r.click('.testata a[href="#negozio"]:not(.bottone)'); await r.waitForTimeout(300); controlla('desktop', 'passando al negozio il look resta nel link', await r.evaluate(() => location.hash) === hash, await r.evaluate(() => location.hash));
    await r.evaluate((h) => { location.hash = h; }, `#look-${A}-${D}-bianco`); await r.waitForTimeout(400); await r.avanti(5); controlla('desktop', 'aprendo un altro link la figura cambia look', await r.scena() === addosso(A, D, 'bianco'), await r.scena()); await r.chiudi();
  },

  async telefono() {
    const pg = await apri('telefono', { ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1 }); const cdp = await pg.context().newCDPSession(pg); const dito = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const striscia = async (x0, y0, x1, y1) => { await dito('touchStart', { x: x0, y: y0 }); for (let i = 1; i <= 8; i++) { await dito('touchMove', { x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8 }); await pg.waitForTimeout(16); } }; const alza = () => dito('touchEnd');
    await striscia(200, 600, 200, 250); await alza(); await pg.waitForTimeout(400); controlla('telefono', 'il dito fa scorrere la pagina', await pg.evaluate(() => scrollY) > 200);
    await pg.vai('#configura'); let q = await pg.punti(); await pg.touchscreen.tap(...q.petto); await pg.waitForTimeout(400); await pg.tap('.schede [data-apre=sotto]'); await pg.avanti(3); q = await pg.punti(); await pg.touchscreen.tap(...q.coscia); await pg.waitForTimeout(400); await pg.avanti(3); controlla('telefono', 'un tocco cambia il capo', await pg.look() === `${B} ${D} nero`, await pg.look());
    q = await pg.punti(); const prima = await pg.evaluate(() => scrollY); await striscia(q.petto[0], q.petto[1], q.petto[0] + 130, q.petto[1] + 5); await pg.avanti(0.2); const g = await pg.evaluate(gradi); await alza(); controlla('telefono', 'di lato gira la figura senza muovere la pagina', g > 60 && Math.abs(await pg.evaluate(() => scrollY) - prima) < 4, `${g.toFixed(0)}°`);
    const visi = [], bottoni = [], piccoli = new Set();
    for (const k of await pg.evaluate(() => [...document.querySelectorAll('.schede [data-apre]')].map((b) => b.dataset.apre))) {
      await pg.tap(`.schede [data-apre=${k}]`); await pg.waitForTimeout(150); await pg.avanti(3); const { viso, testa } = await pg.punti(); const [suolo, cima, chat] = await pg.evaluate(() => [document.querySelector('.foglio').getBoundingClientRect().top, document.querySelector('.testata').getBoundingClientRect().bottom, document.querySelector('#prenota').getBoundingClientRect()]);
      if (!(viso[1] > cima && viso[1] < suolo && testa >= (/sopra|colore/.test(k) ? 44 : 28))) visi.push(`${k}: viso a ${viso[1].toFixed(0)}, testa ${testa.toFixed(0)} px`); if (!(chat.top > 0 && chat.bottom <= innerAltezza(pg))) bottoni.push(k);
      for (const p of await pg.evaluate(() => [...document.querySelectorAll('a, button, label, input[type=range]')].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && r.height && (r.height < 43.5 || r.width < 43.5)).map(([e, r]) => `${e.textContent.trim() || e.id} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`))) piccoli.add(p);
    }
    controlla('telefono', 'il viso è sempre in vista; in Sopra e Colore la testa è larga almeno 44 px', !visi.length, visi.join(', ')); controlla('telefono', 'WhatsApp è in vista in ogni scheda', !bottoni.length, bottoni.join(', ')); controlla('telefono', 'bersagli di almeno 44 px', !piccoli.size, [...piccoli].join(', '));
    await pg.tap('[data-misura=vita]'); const r = await pg.locator('#misura-vita').boundingBox(); await pg.touchscreen.tap(r.x + r.width * 0.8, r.y + r.height / 2); await pg.waitForTimeout(200); controlla('telefono', 'il cursore della misura risponde al dito', +await pg.inputValue('#misura-vita') > 90, await pg.inputValue('#misura-vita'));
    // il pollice passa sul righello mentre scorre la pagina: misure, link e messaggio restano com'erano
    const scelta = async () => [...await pg.evaluate(() => [...document.querySelectorAll('.cursori input')].map((e) => e.value)), await pg.evaluate(() => location.hash), await pg.messaggio()].join(' '); const com_era = await scelta(), y0 = await pg.evaluate(() => scrollY);
    await striscia(r.x + r.width * 0.3, r.y + r.height / 2, r.x + r.width * 0.3 + 4, r.y - 200); await alza(); await pg.waitForTimeout(400); controlla('telefono', 'scorrendo la pagina dal righello la misura non cambia', await scelta() === com_era && Math.abs(await pg.evaluate(() => scrollY) - y0) > 60); await pg.vai('#configura');
    controlla('telefono', 'niente scorrimento laterale', await pg.lato() <= 0);
    // il primo tocco su Prenota vale anche mentre la scena sta entrando o uscendo
    let aperte = 0; await pg.context().route(/wa\.me|whatsapp/, (r) => r.abort()); pg.context().on('page', (n) => { aperte++; n.close().catch(() => {}); }); const mancati = [];
    for (const [dove, scarto] of [['entrando', ['capo', -40]], ['uscendo', ['coda', 60]], ['uscendo di più', ['coda', 120]]]) {
      await pg.evaluate(([quale, px]) => { document.activeElement?.blur(); window.scrollTo({ top: window.prova.regia[quale]('configura') + px, behavior: 'instant' }); }, scarto); await pg.waitForTimeout(400);
      const r = await pg.locator('#prenota').boundingBox(), n = aperte; if (r.y + r.height / 2 >= innerAltezza(pg)) continue; await pg.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await pg.waitForTimeout(500); if (aperte !== n + 1) mancati.push(dove);
    }
    controlla('telefono', 'Prenota risponde al primo tocco anche a scena in movimento', !mancati.length && aperte > 0, mancati.join(', ') || `${aperte} su ${aperte}`); pg.errori = pg.errori.filter((e) => !/wa\.me|whatsapp/.test(e));
    // girando il telefono si resta nella stessa scena
    const giri = []; await pg.schermo(390, 664); await pg.vai('#configura', 0.2); for (const [w, h] of [[750, 340], [390, 664]]) { await pg.schermo(w, h); await pg.waitForTimeout(300); await pg.avanti(1); giri.push(await pg.evaluate(() => document.body.dataset.capitolo)); }
    controlla('telefono', 'girando il telefono si resta nel configuratore', giri.every((g) => g === 'configura'), giri.join(' → '));
    // la barra del browser si ritira: cambia solo l'altezza, e nell'istante in cui cambia la figura sta ferma dov'era
    const salti = []; for (const scena of ['#apertura', '#configura']) {
      await pg.vai(scena, 0); const a = await pg.punti(); await pg.evaluate(() => { document.querySelector('.palco').style.bottom = '-80px'; }); await pg.waitForFunction(() => window.prova.regia.h === innerHeight + 80);
      const b = await pg.punti(); await pg.evaluate(() => { document.querySelector('.palco').style.bottom = ''; }); await pg.waitForFunction(() => window.prova.regia.h === innerHeight); salti.push(Math.max(...['petto', 'viso'].map((k) => Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1]))));
    }
    controlla('telefono', 'quando la barra del browser si ritira la figura non salta', Math.max(...salti) < 2, `${salti.map((x) => x.toFixed(1)).join(', ')} px`);
    // coricato, con la fotocamera nello schermo da un lato: nessun testo le finisce sotto (i titoli sporgono di 2 o 3 px perché le lettere, col loro bianco, cadano sul margine)
    await pg.schermo(852, 393); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 59, right: 59, bottom: 21, topMax: 0, leftMax: 59, rightMax: 59, bottomMax: 21 } }); await pg.waitForFunction(() => window.prova.regia.margine === 59, null, { timeout: 5000 }).catch(() => {}); const coperti = new Set();
    for (const scena of ['#apertura', '#cartamodello', '#configura', '#negozio']) {
      await pg.vai(scena, 0.03); if (scena === '#configura') { await pg.evaluate(() => document.querySelector('.schede [data-apre=misure]').click()); await pg.avanti(3); }
      for (const t of await pg.evaluate(() => { const giro = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), r = document.createRange(), male = []; for (let n; (n = giro.nextNode());) { if (!n.data.trim() || n.parentElement.closest('script, style') || !n.parentElement.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue; r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (b.width && b.bottom > 0 && b.top < innerHeight && (b.left < 55 || b.right > innerWidth - 58)) male.push(n.data.trim()); } return male; })) coperti.add(t);
    }
    controlla('telefono', 'coricato, niente finisce sotto la fotocamera', !coperti.size, [...coperti].join(', ')); await pg.chiudi();
  },

  // la scelta vale anche quando i modelli arrivano tardi, fuori ordine o al secondo tentativo
  async rete() {
    const tutti = async (pg) => { await pg.waitForFunction((n) => Object.keys(window.prova.p.capi).length === n, Object.keys(CAPI).length, { timeout: 60000 }); await pg.waitForTimeout(300); await pg.avanti(5); }; const modello = `**/modelli/${B}.json`;
    const presto = await apri('rete', {}, { prima: `window.addEventListener('DOMContentLoaded', () => document.getElementById('capo-${B}').click())` });
    await presto.avanti(5); controlla('rete', 'chi sceglie prima che la figura arrivi trova il capo scelto', await presto.scena() === addosso(B, C, 'nero') && await presto.look() === `${B} ${C} nero`, await presto.scena()); await presto.chiudi();
    const tardi = await apri('rete', {}, { rotte: (pg) => pg.route(modello, async (r) => { await new Promise((f) => setTimeout(f, 3000)); await r.continue().catch(() => {}); }) });
    await tardi.vai('#configura'); for (const k of [B, A]) { await tardi.click(`label[for=capo-${k}]`); await tardi.waitForTimeout(200); } await tutti(tardi);
    controlla('rete', 'vince l\'ultima scelta, non l\'ultimo file arrivato', await tardi.scena() === addosso(A, C, 'nero'), await tardi.scena()); await tardi.chiudi();
    let volte = 0; const caduta = await apri('rete', {}, { rotte: (pg) => pg.route(modello, (r) => (volte++ ? r.continue() : r.abort('internetdisconnected'))) });
    await caduta.vai('#configura'); await caduta.click(`label[for=capo-${B}]`); await tutti(caduta); controlla('rete', 'se la rete cade il capo si riprende da solo', await caduta.scena() === addosso(B, C, 'nero') && volte > 1, `${await caduta.scena()}, ${volte} richieste`);
    caduta.errori = caduta.errori.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e)); await caduta.chiudi();
    const muta = await apri('rete', {}, { rotte: (pg) => pg.route('**/*.woff2', (r) => r.abort('blockedbyclient')) }); controlla('rete', 'se il carattere non arriva la figura c\'è lo stesso', await muta.evaluate(() => document.body.classList.contains('con-3d'))); muta.errori = muta.errori.filter((e) => !/ERR_BLOCKED_BY_CLIENT/.test(e)); await muta.chiudi();
  },

  async tastiera() {
    const pg = await apri('tastiera'); const visti = new Set(), nascosti = [], ultimo = await pg.evaluate(() => [...document.links].at(-1).textContent.trim());
    for (let i = 0; i < 40; i++) {
      await pg.keyboard.press('Tab'); const id = await pg.evaluate(() => { const e = document.activeElement; return e.id || e.hash || e.textContent.trim(); }); visti.add(id);
      // lo scorrimento è morbido: gli si dà il tempo di arrivare
      await pg.waitForFunction(() => { const e = document.activeElement, r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && +getComputedStyle(e.closest('.battuta, label') ?? e).opacity > 0.9; }, null, { timeout: 6000 }).catch(() => nascosti.push(id)); if (id === ultimo) break;
    }
    const attesi = [`capo-${A}`, `capo-${C}`, 'tono-nero', 'misura-torace', 'prenota', 'chat', 'sede', ultimo]; controlla('tastiera', 'Tab arriva a tutti i comandi', attesi.every((k) => visti.has(k)), attesi.filter((k) => !visti.has(k)).join(', ') || `${visti.size} fermate`); controlla('tastiera', 'il comando attivo è sempre in vista', !nascosti.length, nascosti.join(', '));
    await pg.vai('#configura'); await pg.focus(`#capo-${A}`); await pg.keyboard.press('ArrowRight'); controlla('tastiera', 'le frecce cambiano capo', await pg.look() === `${B} ${C} nero`); await pg.chiudi();
  },

  async ripiego() {
    const pg = await apri('ripiego', {}, { prova: '', prima: () => { const v = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : v.call(this, t, ...a); }; } });
    await pg.waitForTimeout(800); await pg.evaluate((k) => { document.getElementById('tono-rosso').click(); document.getElementById(`capo-${k}`).click(); }, B); const testo = await pg.messaggio(); controlla('ripiego', 'senza WebGL si sceglie lo stesso e il messaggio è giusto', testo.includes(`Sopra: ${intero(B)}\n`) && testo.includes(`Colore: ${TONI.rosso.nome}\n`)); controlla('ripiego', 'senza WebGL niente scorrimento laterale', await pg.lato() <= 0);
    controlla('ripiego', 'senza WebGL la figura resta, del colore scelto', await pg.isVisible('.figura') && (await pg.evaluate(() => getComputedStyle(document.querySelector('.figura')).backgroundImage)).includes('figura-rosso.webp'));
    const vicini = []; for (const [w, h] of [[1920, 1080], [1440, 700], [1366, 620], [1280, 560], [1024, 600]]) { await pg.setViewportSize({ width: w, height: h }); vicini.push(await pg.evaluate(() => Math.round(document.querySelector('h1').getBoundingClientRect().top - document.querySelector('.parete').getBoundingClientRect().bottom))); }
    controlla('ripiego', 'senza WebGL il simbolo resta sopra il titolo anche nelle finestre basse', Math.min(...vicini) >= 40, `${vicini.join(', ')} px`);
    const sopra = [];
    for (const [w, h] of [[1440, 900], [390, 664], [1280, 610], [1366, 641], [1024, 640]]) {
      await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(200);
      for (let y = 0; y <= h * 1.6; y += h * 0.1) { await pg.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await pg.waitForTimeout(60); if (await pg.evaluate(() => { const t = document.querySelector('h1'), s = document.querySelector('.parete'), a = t.getBoundingClientRect(), b = s.getBoundingClientRect(); return getComputedStyle(t).visibility === 'visible' && getComputedStyle(s).display !== 'none' && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom; })) sopra.push(`${w}×${h} a ${Math.round(y)}`); }
      await pg.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await pg.click('#apertura a.bottone'); await pg.waitForTimeout(1500); if (!await pg.evaluate(() => { const r = document.querySelector('#prenota').getBoundingClientRect(); return r.top > 0 && r.bottom <= innerHeight + 1; })) sopra.push(`${w}×${h}: Configura non porta ai comandi`);
    }
    controlla('ripiego', 'senza WebGL il titolo non passa sopra il simbolo e Configura porta ai comandi', !sopra.length, sopra.join(', ')); await pg.chiudi();
    const nudo = await apri('ripiego', { javaScriptEnabled: false }, { prova: '' }); controlla('ripiego', 'senza JavaScript restano titolo e contatti', await nudo.isVisible('h1') && await nudo.isVisible('address') && /wa\.me\/\d+$/.test(await nudo.messaggio('#chat'))); await nudo.chiudi();
    const monco = await apri('ripiego', {}, { prova: '', rotte: (pg) => pg.route('**/js/sito.js', (r) => r.abort('blockedbyclient')) }); await monco.waitForTimeout(500); controlla('ripiego', 'se il programma non arriva restano titolo e contatti, senza comandi morti', await monco.isVisible('h1') && await monco.isVisible('#chat') && !await monco.isVisible('#prenota') && !await monco.isVisible('#apertura a.bottone')); monco.errori = monco.errori.filter((e) => !/ERR_BLOCKED_BY_CLIENT/.test(e)); await monco.chiudi();
    // il telefono si riprende la scheda grafica e non la ridà
    const perso = await apri('ripiego', { viewport: { width: 390, height: 664 } }); await perso.vai('#configura'); await perso.evaluate(() => { document.querySelector('.schede [data-apre=misure]').click(); window.prova.p.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); });
    await perso.waitForFunction(() => document.documentElement.classList.contains('senza-3d'), null, { timeout: 10000 }).catch(() => {}); await perso.waitForTimeout(300);
    const ordine = await perso.evaluate(() => { const r = [...document.querySelectorAll('.punti button')].map((b) => b.getBoundingClientRect()); return r.every((a, i) => a.width && a.left >= 0 && a.right <= innerWidth && r.every((b, j) => i === j || a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1)); });
    controlla('ripiego', 'persa la scheda grafica si passa alla figura ferma, coi comandi al loro posto', ordine && await perso.isVisible('.figura') && await perso.isVisible('#prenota')); perso.errori = perso.errori.filter((e) => !/WebGL|CONTEXT_LOST|context/i.test(e)); await perso.chiudi();
    const quieto = await apri('ripiego', { reducedMotion: 'reduce' }); await quieto.vai('#configura'); await quieto.evaluate(() => document.getElementById('tono-rosso').click()); await quieto.avanti(1); controlla('ripiego', 'movimento ridotto: il colore cambia senza onda lunga', await quieto.evaluate(() => !window.prova.p.onda && window.prova.p.tono === 'rosso')); await quieto.chiudi();
  },

  async larghezze() {
    const pg = await apri('larghezze'); const male = [], segno = [], scritte = [], tagliate = [];
    for (const [w, h] of [[320, 568], [360, 640], [390, 844], [768, 1024], [568, 320], [844, 390], [932, 430], [1024, 768], [1150, 1000], [1280, 720], [1280, 1024], [1920, 1080]]) {
      await pg.schermo(w, h); if (await pg.lato() > 0) male.push(`${w}×${h} laterale`); await pg.vai('#apertura', 0);
      // accanto al titolo la figura può uscire dal basso, non di lato: nell'ultima colonna di pixel c'è solo parete rossa, in luce o in ombra
      if (await pg.evaluate(() => window.prova.regia.largo.matches)) {
        await pg.waitForTimeout(250); const n = await pg.evaluate(async (s) => { const c = await window.pixel(s), d = c.getImageData(0, 0, c.canvas.width, c.canvas.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] - d[k + 1] < 40) n++; return n; }, (await pg.screenshot({ clip: { x: w - 1, y: 0, width: 1, height: h } })).toString('base64')); if (n > 2) tagliate.push(`${w}×${h}: ${n} px`);
      }
      await pg.vai('#configura');
      const v = await pg.evaluate(() => {
        const fuori = [...document.querySelectorAll('#configura :is(button, label, input[type=range], a), .testata a')].filter((e) => { const r = e.getBoundingClientRect(); return e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && r.width && (r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth + 1); }).map((e) => e.textContent.trim().slice(0, 16) || e.id);
        const { x, y, W } = window.prova.regia.simboli.configura, H = W * 0.4809, f = document.querySelector('.foglio').getBoundingClientRect(), largo = window.prova.regia.largo.matches; const palco = { destra: largo ? f.left : innerWidth, basso: largo ? innerHeight : f.top, alto: document.querySelector('.marchio').getBoundingClientRect().bottom };
        return { fuori, segno: x - W / 2 >= 8 && x + W / 2 <= palco.destra - 8 && y - H / 2 >= palco.alto && y + H / 2 <= palco.basso };
      });
      if (v.fuori.length) male.push(`${w}×${h}: ${v.fuori.slice(0, 3).join(', ')}`); if (!v.segno) segno.push(`${w}×${h}`);
      // le misure attorno alla figura: ferme al loro posto anche per chi è alto quasi due metri
      for (const cm of ['198', '185.5']) {
        await pg.evaluate((cm) => { document.querySelector('.schede [data-apre=misure]').click(); const i = document.querySelector('#misura-altezza'); i.value = cm; i.dispatchEvent(new Event('input')); }, cm); await pg.avanti(3);
        const t = await pg.evaluate(() => {
          const r = document.createRange(), scritte = [...document.querySelectorAll('#punti button')].map((b) => { r.selectNodeContents(b); return [b.dataset.misura, r.getBoundingClientRect()]; }); const ostacoli = [...document.querySelectorAll('.testata a')].filter((a) => a.getBoundingClientRect().width).map((a) => [a.textContent.trim() || 'marchio', a.querySelector('svg:only-child')?.getBoundingClientRect() ?? a.getBoundingClientRect()]);
          const largo = window.prova.regia.largo.matches, f = document.querySelector('.foglio').getBoundingClientRect(), tocca = (a, b) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom, guai = [];
          scritte.forEach(([n, a], i) => { if (a.left < 0 || a.right > (largo ? f.left : innerWidth) || a.bottom > (largo ? innerHeight : f.top)) guai.push(`${n} esce`); for (const [m, b] of [...scritte.slice(i + 1), ...ostacoli]) if (tocca(a, b)) guai.push(`${n} su ${m}`); }); return guai;
        });
        if (t.length) scritte.push(`${w}×${h} a ${cm} cm: ${t.slice(0, 3).join(', ')}`);
      }
      await pg.evaluate(() => document.querySelector('.schede [data-apre=sopra]').click());
    }
    controlla('larghezze', 'in apertura le braccia non sono tagliate di lato', !tagliate.length, tagliate.join(', ')); controlla('larghezze', 'da 320 a 1920 px i comandi stanno nello schermo', !male.length, male.join(' | ')); controlla('larghezze', 'il simbolo sulla parete è sempre intero e libero dai comandi', !segno.length, segno.join(', '));
    controlla('larghezze', 'le misure attorno alla figura non si toccano, non escono e non salgono sulla testata', !scritte.length, scritte.join(' | '));
    // scorrendo, nessun titolo passa sotto la testata e il palco resta disegnato fino in cima
    const sotto = new Set(), parete = [];
    for (const [w, h] of [[390, 664], [1440, 900]]) {
      await pg.schermo(w, h);
      for (let y = 0; y < await pg.evaluate(() => document.documentElement.scrollHeight - innerHeight); y += h * 0.12) {
        await pg.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await pg.avanti(1);
        for (const t of await pg.evaluate(() => { const riga = document.querySelector('.testata').getBoundingClientRect().bottom - 12; return [...document.querySelectorAll('.battuta[data-qui]')].filter((e) => { const r = e.getBoundingClientRect(); return r.top < riga && r.bottom > 12; }).map((e) => e.textContent.trim().slice(0, 14)); })) sotto.add(`${w}×${h}: ${t}`);
      }
      if (w < 640) continue; // sul telefono in quel punto c'è già il foglio
      await pg.evaluate(() => window.scrollTo({ top: document.querySelector('#negozio').offsetTop - innerHeight * 0.4, behavior: 'instant' })); await pg.avanti(2); await pg.waitForTimeout(500);
      const angolo = await pg.evaluate(async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d'); c.drawImage(i, -6, -100); return [...c.getImageData(0, 0, 1, 1).data]; }, (await pg.screenshot()).toString('base64')); if (!(angolo[0] > 120 && angolo[1] < 70)) parete.push(`${w}×${h}: ${angolo}`);
    }
    controlla('larghezze', 'nessun titolo passa sotto la testata', !sotto.size, [...sotto].join(', ')); controlla('larghezze', 'mentre sale il negozio la parete resta disegnata', !parete.length, parete.join(', ')); await pg.chiudi();
  },

  // i pezzi del cartamodello sulla parete: fogli piatti di un colore solo, i gemelli sulla stessa fila, tutti dentro il loro spazio
  async pezzi() {
    const macchiati = [], divisi = [], fuori = [], storti = []; const nomi = { computer: [1440, 900], quadrata: [1150, 1000], telefono: [390, 664] };
    const pg = await apri('pezzi', {}, { prova: '1', hash: `#look-${A}-${C}-bianco` }); await pg.addStyleTag({ content: '.etichette { opacity: 0 !important; } .battuta { visibility: hidden !important; }' }); // le scritte coprirebbero la stoffa
    for (const capo of SOPRA) {
      await pg.evaluate((k) => document.getElementById(`capo-${k}`).click(), capo); await pg.waitForFunction((k) => window.prova.p.capi[k], capo, { timeout: 60000 });
      for (const [nome, [w, h]] of Object.entries(nomi)) {
        await pg.schermo(w, h); await pg.vai('#cartamodello', 0.35); await pg.avanti(4); await pg.waitForTimeout(250);
        const q = await pg.evaluate((k) => { const { p } = window.prova, c = p.capi[k], s = c.uniformi.uScalaP.value; return c.pannelli.map((n, i) => { const [x, y, r] = c.cuoreParete(i), a = p.punto(x, y), z = c.pezzi[i], giu = z.w > 50; const da = p.punto(giu ? z.x - n.hi[0] * s : z.x + n.lo[0] * s, z.y + n.hi[1] * s), fino = p.punto(giu ? z.x - n.lo[0] * s : z.x + n.hi[0] * s, z.y + n.lo[1] * s); return { nome: n.nome, x: a.x, y: a.y, r: r * p.px, da: [da.x, da.y], fino: [fino.x, fino.y] }; }); }, capo);
        for (const a of q) { const b = q.find((b) => b !== a && b.nome.slice(0, -1) === a.nome.slice(0, -1) && /[LR]$/.test(a.nome) && /[LR]$/.test(b.nome)); if (b && Math.abs(a.da[1] - b.da[1]) > 2) divisi.push(`${capo} ${nome}: ${a.nome}`); if (a.da[0] < 0 || a.da[1] < 0 || a.fino[0] > w || a.fino[1] > h) fuori.push(`${capo} ${nome}: ${a.nome}`); }
        // i nomi: dentro il loro pezzo; nelle strisce a metà, e ci sono ogni volta che c'è posto
        if (nome !== 'telefono') (await pg.evaluate(() => [...document.querySelectorAll('#etichette span')].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, vista: e.style.visibility === 'visible' }; }))).forEach((s, i) => {
          const a = q[i], w = a.fino[0] - a.da[0], h = a.fino[1] - a.da[1], striscia = h < 0.4 * w, dx = Math.abs(s.x - (a.da[0] + a.fino[0]) / 2), dy = Math.abs(s.y - (a.da[1] + a.fino[1]) / 2);
          if (s.vista ? dx > (w - s.w) / 2 || dy > (h - s.h) / 2 || (striscia && dx > 0.05 * w) : striscia && h > s.h + 14 && w > s.w + 26) storti.push(`${capo} ${nome}: ${a.nome}${s.vista ? '' : ' senza nome'}`);
        });
        const macchie = await pg.evaluate(async ([s, q]) => { // polsi, fondo e collo no: le costine sono righe per natura
          const c = await window.pixel(s); return q.filter((a) => a.r > 8 && !/^(polso|fondo|collo)/.test(a.nome)).map((a) => { const l = Math.floor(a.r * 1.3), d = c.getImageData(Math.round(a.x - l / 2), Math.round(a.y - l / 2), l, l).data, v = []; for (let k = 0; k < d.length; k += 4) v.push((d[k] + d[k + 1] + d[k + 2]) / 3); v.sort((x, y) => x - y); return [a.nome, v[Math.floor(v.length * 0.98)] - v[Math.floor(v.length * 0.02)]]; });
        }, [(await pg.screenshot()).toString('base64'), q]);
        for (const [n, scarto] of macchie) { if (process.env.DICE) console.log(capo, nome, n, scarto.toFixed(1)); if (scarto > 14) macchiati.push(`${capo} ${nome}: ${n} ${scarto.toFixed(0)}`); }
      }
    }
    controlla('pezzi', 'sulla parete i pezzi sono piatti e di un colore solo', !macchiati.length, macchiati.slice(0, 6).join(', ')); controlla('pezzi', 'i pezzi gemelli stanno sulla stessa fila', !divisi.length, divisi.slice(0, 6).join(', ')); controlla('pezzi', 'nessun pezzo esce dallo schermo', !fuori.length, fuori.slice(0, 6).join(', ')); controlla('pezzi', 'i nomi stanno dentro i loro pezzi, e nelle strisce a metà', !storti.length, storti.slice(0, 6).join(', ')); await pg.chiudi();
  },

  // il capo si monta attorno alla figura: nessun pezzo le passa davanti al viso. Capi rossi su parete bianca: sul viso non deve comparire rosso
  async volo() {
    for (const [nome, w, h, capi] of [['telefono', 390, 664, SOPRA.slice(0, 3)], ['computer', 1200, 750, [A, SOPRA.at(-1)]]]) {
      const pg = await apri('volo', { viewport: { width: w, height: h }, isMobile: w < 640, hasTouch: w < 640 }, { hash: `#look-${capi[0]}-${C}-rosso` }); const coperto = []; let visto = 0;
      for (const capo of capi) {
        await pg.evaluate((k) => document.getElementById(`capo-${k}`).click(), capo);
        for (let k = 0.6; k < 1; k += 0.045) {
          await pg.vai('#cartamodello', k); const { viso: [x, y], testa } = await pg.punti(), r = testa * 0.36; await pg.waitForTimeout(80);
          const rosso = await pg.evaluate(async (s) => { const c = await window.pixel(s), d = c.getImageData(0, 0, c.canvas.width, c.canvas.height).data; let n = 0; for (let q = 0; q < d.length; q += 4) if (d[q] - d[q + 1] > 60) n++; return n / (d.length / 4); }, (await pg.screenshot({ clip: { x: x - r, y: y - r, width: 2 * r, height: 2 * r } })).toString('base64'));
          visto++; if (rosso > 0.02) coperto.push(`${capo} a ${k.toFixed(2)}: ${(rosso * 100).toFixed(0)}%`);
        }
      }
      controlla('volo', `${nome}: mentre il capo si monta il viso resta libero`, !coperto.length, coperto.join(', ') || `${visto} momenti`); await pg.chiudi();
    }
  },

  // il metro trova sul corpo i centimetri chiesti, e il corpo cresce dove si vede
  async corpi() {
    const pg = await apri('corpi', { viewport: { width: 640, height: 480 } }, { hash: `#look-${A}-${C}-bianco` });
    const q = await pg.evaluate((M) => {
      const { p } = window.prova, V = p.u.uPerno.value.constructor, K = M.map((m) => m.k), zero = Object.fromEntries(K.map((k) => [k, 0])); p.passo = () => {};
      // il metro si traccia sul busto nudo e fermo, poi segue la deformazione
      for (const s of ['sopra', 'sotto']) p.capi[p.look[s]].presenza = 0; const giri = Object.fromEntries(K.map((k) => { p.metro.nome = k; p.metro.traccia(); return [k, p.metro.punti.map((x) => [...x])]; }));
      const legge = (k) => { if (k === 'altezza') return p.cima().y * 100; const g = giri[k].map((x) => p.sposta(new V(...x))); return g.slice(1).reduce((t, x, i) => t + x.distanceTo(g[i]), 0) * 100; };
      const con = (o, f) => { p.misura({ ...zero, ...o }, true); return f(); }, base = con({}, () => K.map(legge)), sbagli = [];
      const prova = (nome, o) => con(o, () => K.forEach((k, i) => { const e = legge(k) - base[i] - (o[k] ?? 0); if (Math.abs(e) > 0.6) sbagli.push(`${nome}: ${k} ${e.toFixed(1)}`); }));
      for (const m of M) for (const x of [m.da, m.a]) prova(`${m.k} ${x}`, { [m.k]: x - m.base }); prova('tutto grande', Object.fromEntries(M.map((m) => [m.k, m.a - m.base])));
      const va = (x, y, z) => { const a = new V(x, y, z), b = p.sposta(a); return b.sub(a); }; const m = Object.fromEntries(M.map((x) => [x.k, x]));
      return { sbagli, torace: con({ torace: m.torace.a - m.torace.base }, () => [va(0.17, 1.3, 0.03).x, va(0.34, 1.2, 0.03).x]), vita: con({ vita: m.vita.a - m.vita.base }, () => [va(0, 1.1, 0.14).z, -va(0, 1.1, -0.07).z, va(0.15, 1.1, 0.03).x]) };
    }, MISURE);
    controlla('corpi', 'il metro legge i centimetri chiesti, una misura non sposta le altre', !q.sbagli.length, q.sbagli.slice(0, 5).join(', ')); const mm = (l) => l.map((x) => `${(x * 1000).toFixed(0)} mm`).join(', ');
    controlla('corpi', 'più torace: di fronte la figura si allarga, busto e braccia', q.torace.every((x) => x > 0.012), mm(q.torace)); controlla('corpi', 'più vita: cresce davanti e di lato, la schiena quasi ferma', q.vita[0] > 2.5 * q.vita[1] && q.vita[2] > q.vita[1], mm(q.vita)); await pg.chiudi();
  },

  // le regole di strumenti/prompt.md che si possono contare
  async regole() {
    const FRASI = ['Dal corpo', 'al capo.', 'Su misura.', 'Su appuntamento.']; const COMANDI = ['Configura', 'Misure', 'Negozio', 'WhatsApp', 'Prenota su WhatsApp', 'Sopra', 'Sotto', 'Colore'];
    const PEZZI = ['Davanti', 'Dietro', 'Manica', 'Cappuccio', 'Polsino', 'Fondo', 'Striscia', 'Collo', 'Cintura'];
    const pg = await apri('regole', {}, { prova: 'libera' }); const ammesse = [...FRASI, ...COMANDI, ...PEZZI, ...Object.values(CAPI).flatMap((c) => [c.nome, c.tipo]), ...Object.values(TONI).map((t) => t.nome), ...MISURE.map((m) => m.nome)]; const colori = new Set(), corpi = new Set(), pesi = new Set(), famiglie = new Set(); let parole = [], aria = '';
    for (const [w, h] of [[1200, 750], [390, 844]]) {
      await pg.schermo(w, h);
      for (const tono of ['nero', 'bianco', 'rosso']) {
        await pg.evaluate((k) => document.getElementById(`tono-${k}`).click(), tono); for (const scena of ['#apertura', '#cartamodello', '#configura', '#negozio']) await pg.vai(scena, scena === '#negozio' ? 0.9 : 0.1);
        await pg.waitForTimeout(100); await pg.waitForFunction(() => !document.getAnimations().length, null, { timeout: 8000 }); // i colori della pagina finiscono di virare
        const v = await pg.evaluate((ammesse) => {
          const bene = new Set(ammesse), giro = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), parole = [], corpi = new Set(), pesi = new Set(), famiglie = new Set(), colori = new Set();
          for (let n; (n = giro.nextNode());) { const t = n.data.replace(/\s+/g, ' ').trim(), e = n.parentElement; if (!t || e.closest('script, style, [hidden]')) continue; if (!bene.has(t) && !/^[\d,.%]+( cm)?$/.test(t) && !e.closest('.recapiti a')) parole.push(t); const s = getComputedStyle(e); corpi.add(s.fontSize); pesi.add(s.fontWeight); famiglie.add(s.fontFamily.split(',')[0]); }
          for (const e of document.querySelectorAll('body, body *')) { const s = getComputedStyle(e); for (const k of ['color', 'backgroundColor', 'borderTopColor', 'borderBottomColor', 'outlineColor', 'fill']) if (/^rgb/.test(s[k]) && !/, 0\)$/.test(s[k])) colori.add(s[k]); }
          const m = document.querySelector('.marchio svg').getBoundingClientRect(), altri = [...document.querySelectorAll('.testata a')].filter((a) => !a.matches('.marchio') && a.getBoundingClientRect().width).map((a) => a.getBoundingClientRect()); const vuoto = Math.min(m.left, m.top, ...altri.map((r) => Math.max(r.left - m.right, m.left - r.right)));
          return { parole, corpi: [...corpi], pesi: [...pesi], famiglie: [...famiglie], colori: [...colori], h1: document.querySelectorAll('h1').length, aria: vuoto >= m.height ? '' : `${innerWidth} px: ${vuoto.toFixed(0)} attorno, lettere ${m.height.toFixed(0)}` };
        }, ammesse);
        parole.push(...v.parole); v.colori.forEach((c) => colori.add(c)); v.corpi.forEach((c) => corpi.add(`${w > 640 ? 'computer' : 'telefono'} ${c}`)); v.pesi.forEach((c) => pesi.add(c)); v.famiglie.forEach((c) => famiglie.add(c)); aria ||= v.aria; if (v.h1 !== 1) parole.push(`${v.h1} h1`);
      }
    }
    const fuori = [...colori].filter((c) => !['rgb(211, 22, 30)', 'rgb(227, 20, 28)', 'rgb(14, 14, 15)', 'rgb(255, 255, 255)'].includes(c.replace(/^rgba\((.*), [\d.]+\)$/, 'rgb($1)'))); parole = [...new Set(parole)]; const quanti = (d) => [...corpi].filter((c) => c.startsWith(d)).length;
    controlla('regole', 'solo nomi, misure, comandi, recapiti e frasi del marchio', !parole.length, parole.join(' | ')); controlla('regole', 'solo rosso, nero e bianco', !fuori.length, fuori.join(', '));
    controlla('regole', 'un carattere, quattro corpi sul computer e cinque sul telefono, tre pesi', famiglie.size === 1 && quanti('computer') <= 4 && quanti('telefono') <= 5 && pesi.size <= 3, [...famiglie, ...corpi, ...pesi].join(', ')); controlla('regole', 'attorno alla scritta c\'è vuoto quanto l\'altezza delle sue lettere', !aria, aria);
    // i colori scritti nei file, scena 3D e icone comprese: rossi, quasi neri e quasi bianchi, tenendo conto che la luce li cambia
    const estranei = fs.readdirSync(SITO, { recursive: true }).filter((f) => /\.(html|css|js|svg)$/.test(f) && !/^vendor/.test(f)).flatMap((f) => [...fs.readFileSync(path.join(SITO, f), 'utf8').matchAll(/#([0-9a-f]{6})\b/gi)].filter(([, c]) => {
      const v = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)), alto = Math.max(...v), basso = Math.min(...v); return alto - basso > 14 ? !(v[0] > 128 && v[1] < 48 && v[2] < 48) : alto > 64 && basso < 184;
    }).map(([c]) => `${c} in ${f}`)); controlla('regole', 'nemmeno nella scena 3D ci sono altri colori o grigi', !estranei.length, estranei.join(', '));
    // il marchio non è mai tagliato né stirato: ogni disegno sta nel suo riquadro, e quello che si vede sta dentro lo spazio che la pagina gli dà
    const segni = await pg.evaluate(() => ['simbolo', 'scritta', 'manifattura'].flatMap((id) => {
      const s = document.getElementById(id), v = s.viewBox.baseVal, prova = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); prova.append(s.firstElementChild.cloneNode()); document.body.append(prova); const b = prova.firstChild.getBBox(); prova.remove(); const male = [];
      if (b.x < v.x - 1 || b.y < v.y - 1 || b.x + b.width > v.x + v.width + 1 || b.y + b.height > v.y + v.height + 1) male.push(`${id} esce dal riquadro`);
      for (const u of document.querySelectorAll(`use[href="#${id}"]`)) {
        const w = u.ownerSVGElement.viewBox.baseVal, a = u.getBoundingClientRect(), r = u.ownerSVGElement.getBoundingClientRect(); if (!r.width) continue; if (Math.abs(w.width / w.height - v.width / v.height) > 0.002) male.push(`${id} in un riquadro diverso`);
        if (Math.max(r.left - a.left, r.top - a.top, a.right - r.right, a.bottom - r.bottom) > 0.2) male.push(`${id} tagliato in ${u.ownerSVGElement.parentElement.className || u.ownerSVGElement.parentElement.id}`);
      } return male;
    })); controlla('regole', 'il marchio è sempre intero, nelle sue proporzioni', !segni.length, segni.join(', ')); await pg.chiudi();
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
const innerAltezza = (pg) => pg.viewportSize().height;
const scelte = process.argv[2] ? [process.argv[2]] : Object.keys(PARTI);
// tre alla volta: il 3D qui lo disegna il processore, e troppe pagine insieme falsano i tempi
await Promise.all([0, 1, 2].map(async () => { for (let k; (k = scelte.shift());) await PARTI[k]().catch((e) => controlla(k, 'prova interrotta', false, e.message.split('\n')[0])); }));
await browser.close(); chiudi(); console.log(falliti ? `${falliti} prove su ${fatti} non passate` : `${fatti} prove, tutte passate`); process.exit(falliti ? 1 : 0);
