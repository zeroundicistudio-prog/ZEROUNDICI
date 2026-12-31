# Dal corpo al capo

Il sito di ZEROUNDICI con il camerino 3D: una figura digitale segue il cursore con lo sguardo, i pannelli del cartamodello le si cuciono addosso scorrendo la pagina, e chi guarda compone il look, cambia tono, adatta le misure e prenota la prova su WhatsApp.

Sono file statici: nessuna installazione, nessuna compilazione, nessuna richiesta a servizi esterni.

## Aprirlo in locale

I browser non caricano i moduli da un file aperto con doppio clic, serve un piccolo server:

```bash
python3 -m http.server 8000 --directory site
```

Poi si apre http://localhost:8000.

## Metterlo online

La cartella da pubblicare è `site/`, così com'è, su qualsiasi hosting statico. Due accorgimenti:

- l'hosting deve comprimere i `.json` (quasi tutti lo fanno da soli): la prima apertura scende da 3,7 a 2,5 MB;
- in `site/index.html` il valore di `og:image` va completato con l'indirizzo del sito, altrimenti l'anteprima dei link condivisi resta senza immagine.

## Dove si cambiano le cose

| Cosa | Dove |
| --- | --- |
| Testi, numero WhatsApp, indirizzo, Instagram | `site/index.html` (il numero compare anche nei link `wa.me`) |
| Capi: nome, descrizione, colori di costine, zip e cuciture | `CAPI` in `site/js/catalogo.js` |
| Toni di parete e tessuto | `TONI` in `site/js/catalogo.js`; i colori dei testi stanno in cima a `site/css/stile.css` |
| Misure: valore di partenza e limiti dei cursori | `MISURE` in `site/js/catalogo.js` |
| Ritmo dello scorrimento e inquadrature | `site/js/regia.js` |

Dopo un cambio a capi o toni si rifanno miniature e anteprime, e si controlla che tutto funzioni ancora. Servono Node e Playwright con Chromium:

```bash
node strumenti/immagini.mjs
```

```bash
node strumenti/verifica.mjs
```

## Com'è fatto

- `js/sito.js` comandi, testi, scheda del look, puntatore e tastiera
- `js/regia.js` lega lo scorrimento a camera, cuciture e testi
- `js/palco.js` scena, luce, ombra, figura, cambi di capo e di tono
- `js/capo.js` un capo: pannelli sulla parete, taglio, volo, filo rosso
- `js/metro.js` il metro da sarto che legge le misure sul capo
- `js/lettere.js` il simbolo 011 in rilievo, `js/materiali.js` e `js/glsl.js` i materiali
- `js/nitidezza.js` sceglie quanti pixel disegnare, perché resti fluido anche dove la scheda grafica è debole
- `js/dati.js` legge i modelli di `site/modelli/`

Un look ha il suo link: `#look-f014-lino-nero`, con le misure in coda se sono state toccate (`-m186-99-77-94-44-58-82`: altezza, torace, vita, fianchi, spalle, manica, gamba).

Senza WebGL2 la pagina diventa statica, con un'immagine in apertura e il configuratore che funziona lo stesso. Con «riduci movimento» attivo si passa da una posa all'altra senza animazioni.

## I modelli

Ogni capo è un JSON in `site/modelli/`: la maglia sul corpo, la stessa maglia distesa sul cartamodello, i pannelli con il loro contorno e l'elenco delle cuciture. Il formato è descritto in testa a `site/js/dati.js`.

I sette capi sono ricostruzioni: cartamodelli ridisegnati partendo da render e scheda tecnica, poi simulati sulla figura. Numero di pannelli, cuciture e centimetri vengono da lì, non dai cartamodelli di produzione. Quando ci sono gli export CLO (OBJ o GLB con le UV del cartamodello) vanno convertiti nello stesso formato, e il resto del sito non cambia.

## Crediti

- Figura: rete e dati di base MakeHuman / MPFB, CC0
- [three.js](https://threejs.org) 0.188, MIT, ridotto alle sole classi usate (`site/vendor/`)
- Schibsted Grotesk e Inter, SIL Open Font License (`site/font/`)
