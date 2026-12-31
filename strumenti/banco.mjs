// Quello che serve a tutti gli strumenti: un servitore per la cartella del sito e un browser che disegna il 3D anche senza scheda grafica.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
export const { chromium, devices } = createRequire(import.meta.url)('playwright');
export const SITO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
// capi, colori e misure, gli stessi che legge il sito
export const { CAPI, TONI, MISURE } = await import(`data:text/javascript,${encodeURIComponent(fs.readFileSync(path.join(SITO, 'js', 'catalogo.js'), 'utf8'))}`);
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

// ?prova e ?libera scrivono data-prova sulla pagina: palco e regia si raggiungono da window.prova. Con ?prova si disegnano pochi pixel, che nessuno guarda.
export async function servi(pagine = {}) {
  const servizio = http.createServer((q, r) => {
    const [via, coda] = q.url.split('?'); const nome = decodeURIComponent(via);
    if (pagine[nome]) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(pagine[nome]); }
    const f = path.join(SITO, path.normalize(nome === '/' ? '/index.html' : nome));
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPI[path.extname(f)] ?? 'application/octet-stream' }); r.end(e ? '' : coda ? d.toString().replace('<html ', `<html data-prova="${coda === 'prova' ? 0.3 : coda}" `) : d); });
  });
  await new Promise((r) => servizio.listen(0, '127.0.0.1', r));
  return { casa: `http://127.0.0.1:${servizio.address().port}/`, chiudi: () => servizio.close() };
}
export const lancia = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
