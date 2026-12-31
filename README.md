# Dal corpo al capo

Il sito di ZEROUNDICI con il configuratore 3D: una figura digitale segue il cursore con lo sguardo, i pezzi del cartamodello le si cuciono addosso scorrendo la pagina, e chi guarda sceglie sopra, sotto, colore e misure e prenota la prova su WhatsApp.

Sono file statici: nessuna installazione, nessuna compilazione, nessuna richiesta a servizi esterni.

## Aprirlo in locale

I browser non caricano i moduli da un file aperto con doppio clic, serve un piccolo server:

```bash
python3 -m http.server 8000 --directory site
```

Poi si apre http://localhost:8000.

## Metterlo online

La cartella da pubblicare è `site/`, così com'è, su qualsiasi hosting statico. Due accorgimenti:

- l'hosting deve comprimere i `.json` (quasi tutti lo fanno da soli): la prima apertura scende da 3 a 2 MB;
- in `site/index.html` il valore di `og:image` va completato con l'indirizzo del sito, altrimenti l'anteprima dei link condivisi resta senza immagine.

## Migliorarlo

In [`strumenti/prompt.md`](strumenti/prompt.md) ci sono le regole del marchio e otto prompt in sequenza, da dare a Claude Code uno alla volta. Per lanciarli tutti di seguito, con tre revisori alla fine, basta scrivere «usa il workflow migliora-sito» (`.claude/workflows/migliora-sito.js`).

## Dove si cambiano le cose

| Cosa | Dove |
| --- | --- |
| Numero WhatsApp, indirizzo, Instagram | sezione negozio in fondo a `site/index.html`: tutti i pulsanti li leggono da lì |
| Capi: nome, codice, colori di costine, zip e cuciture | `CAPI` in `site/js/catalogo.js`; il primo di ogni lato è quello dell'apertura |
| Colori di parete, simbolo e tessuto | `TONI` in `site/js/catalogo.js`; i colori della pagina stanno in cima a `site/css/stile.css` |
| Misure: valore di partenza e limiti | `MISURE` in `site/js/catalogo.js` |
| Ritmo dello scorrimento e inquadrature | `site/js/regia.js` |

Dopo un cambio si rifanno le immagini, si guardano gli scatti e si controlla che tutto funzioni ancora. Servono Node e Playwright con Chromium, che si installano una volta sola nella cartella del progetto:

```bash
npm install --no-save playwright && npx playwright install chromium
```

Poi, quando serve:

```bash
node strumenti/immagini.mjs
```

```bash
node strumenti/scatti.mjs
```

```bash
node strumenti/verifica.mjs
```

## Com'è fatto

- `js/sito.js` comandi, testi, misure sul corpo, puntatore e tastiera
- `js/regia.js` lega lo scorrimento a camera, cartamodello e simbolo
- `js/palco.js` scena, luce, ombra, figura, cambi di capo e di colore
- `js/capo.js` un capo: pezzi sulla parete, taglio, volo, filo rosso; `js/volo.js` la strada di ogni pezzo attorno alla figura
- `js/metro.js` il metro da sarto che legge le misure sul capo
- `js/lettere.js` il simbolo 011 in rilievo, `js/materiali.js` e `js/glsl.js` i materiali
- `js/nitidezza.js` sceglie quanti pixel disegnare, perché resti fluido anche dove la scheda grafica è debole
- `js/dati.js` legge i modelli di `site/modelli/`

Un look ha il suo link: `#look-f014-lino-nero`, con le misure in coda, in millimetri, se sono state toccate (`-m1855-1020-775-940-440-575-820`: altezza, torace, vita, fianchi, spalle, manica, gamba).

Senza WebGL2 la figura diventa un'immagine ferma e il configuratore funziona lo stesso. Con «riduci movimento» attivo si passa da una posa all'altra senza animazioni.

## I modelli

Ogni capo è un JSON in `site/modelli/`: la maglia sul corpo, la stessa maglia distesa sul cartamodello, i pezzi con il loro contorno e l'elenco delle cuciture. Il formato è descritto in testa a `site/js/dati.js`. La testa della figura si modella con `strumenti/volto.mjs`, che parte dai modelli in `strumenti/partenza/`.

I sette capi sono ricostruzioni: cartamodelli ridisegnati partendo da render e scheda tecnica, poi simulati sulla figura. Numero di pezzi, cuciture e centimetri vengono da lì, non dai cartamodelli di produzione. Quando ci sono gli export CLO (OBJ o GLB con le UV del cartamodello) vanno convertiti nello stesso formato, e il resto del sito non cambia.

## Crediti

- Figura: rete e dati di base MakeHuman / MPFB, CC0
- [three.js](https://threejs.org) 0.188, MIT, ridotto alle sole classi usate (`site/vendor/`)
- [Red Hat Display](https://github.com/RedHatOfficial/RedHatFont), SIL Open Font License (`site/font/`)
