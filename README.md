# Dal corpo al capo

Il sito di Zeroundici: una sola schermata, con il camerino 3D e la mappa del negozio. Un uomo digitale segue il cursore con lo sguardo; chi guarda sceglie sopra, sotto, tono e misure, vede il capo cucirsi addosso e prenota la prova su WhatsApp. Sotto, la mappa vera del quartiere risponde alle domande.

Sono file statici: nessuna installazione, nessuna compilazione, nessuna richiesta a servizi esterni.

## Aprirlo in locale

I browser non caricano i moduli da un file aperto con doppio clic, serve un piccolo server:

```bash
python3 -m http.server 8000 --directory site
```

Poi si apre http://localhost:8000.

## Metterlo online

La cartella da pubblicare è `site/`, così com'è, su qualsiasi hosting statico. Due accorgimenti:

- l'hosting deve comprimere i `.json` (quasi tutti lo fanno da soli): la prima apertura scende da 3,9 a 2,7 MB;
- in `site/index.html` il valore di `og:image` va completato con l'indirizzo del sito, altrimenti l'anteprima dei link condivisi resta senza immagine.

## Migliorarlo

In [`strumenti/prompt.md`](strumenti/prompt.md) ci sono le regole del marchio e otto prompt in sequenza, da dare a Claude Code uno alla volta. Per lanciarli tutti di seguito, con tre revisori alla fine, basta scrivere «usa il workflow migliora-sito» (`.claude/workflows/migliora-sito.js`).

## Dove si cambiano le cose

| Cosa | Dove |
| --- | --- |
| Numero WhatsApp, indirizzo, Instagram | `site/index.html`: si cercano `393928582016`, `392 858 2016`, `Via Padre Angelo Paoli 78` e `zeroundicistudio`, e si sostituiscono dappertutto |
| Domande e risposte | `site/index.html`: ogni domanda è un pulsante, la sua risposta è il blocco `r-…` con lo stesso nome. Che cosa fa la scena mentre si legge: `SCENE` in `site/js/sito.js` |
| Testo dei messaggi WhatsApp | `CHAT` in `site/js/sito.js` |
| Capi: nome, sigla, stoffa, colori di costine, zip e cuciture | `CAPI` in `site/js/catalogo.js`; il primo di ogni lato è quello dell'apertura |
| Toni di parete, simbolo, capi e mappa | `TONI` in `site/js/catalogo.js`; testi e pulsanti in cima a `site/css/stile.css` |
| Misure: valore di partenza e limiti | `MISURE` in `site/js/catalogo.js` |
| Posizione del negozio, fermata, nomi delle vie | in cima a `strumenti/mappa.py`, che riscrive `site/modelli/mappa.json` |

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

L'ultimo si può lanciare anche a pezzi, per esempio `node strumenti/verifica.mjs telefoni mappa`: l'elenco delle parti è in testa al file.

## Com'è fatto

- `js/sito.js` comandi, domande, messaggi, puntatore e tastiera
- `js/regia.js` le inquadrature, calcolate dagli spazi della pagina
- `js/palco.js` scena, luce, ombra, figura, sguardo, cambi di capo e di tono
- `js/capo.js` un capo: dai pezzi sulla parete a cucito addosso
- `js/mappa.js` il plastico del quartiere: strade, palazzi, negozio, percorso
- `js/metro.js` il metro da sarto che si tende sul capo
- `js/lettere.js` il simbolo 011 in rilievo, `js/materiali.js` e `js/glsl.js` materiali e luce, `js/molla.js` i movimenti
- `js/nitidezza.js` sceglie quanti pixel disegnare, perché resti fluido anche dove la scheda grafica è debole
- `js/dati.js` legge i modelli di `site/modelli/`

Un look ha il suo link: `#look-f014-lino-nero`, con le misure in coda, in millimetri, se sono state toccate (`-m1855-1020-775-940-440-575-820`: altezza, torace, vita, fianchi, spalle, manica, gamba).

Senza WebGL2 la figura diventa un'immagine ferma e il resto funziona lo stesso. Senza JavaScript restano figura, indirizzo, indicazioni e WhatsApp. Con «riduci movimento» attivo si passa da una posa all'altra senza animazioni.

## I modelli

Ogni capo è un JSON in `site/modelli/`: la maglia sul corpo, la stessa maglia distesa sul cartamodello, i pezzi con il loro contorno e l'elenco delle cuciture. Il formato è descritto in testa a `site/js/dati.js`.

I sette capi sono ricostruzioni: cartamodelli ridisegnati partendo da render e scheda tecnica, poi simulati sulla figura. Numero di pezzi, cuciture e centimetri vengono da lì, non dai cartamodelli di produzione. Quando ci sono gli export CLO (OBJ o GLB con le UV del cartamodello) vanno convertiti nello stesso formato, e il resto del sito non cambia.

## Crediti

- Figura: rete e dati di base MakeHuman / MPFB, CC0
- Mappa: © [OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL; altezze dei palazzi da [Overture Maps](https://overturemaps.org) (ODbL) dove ci sono, stimate dove mancano; civico dall'archivio nazionale ANNCSU, CC BY 4.0. `site/modelli/mappa.json` ne deriva e resta sotto ODbL
- [three.js](https://threejs.org) 0.188, MIT, ridotto alle sole classi usate (`site/vendor/`)
- [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk) e [Inter](https://github.com/rsms/inter), SIL Open Font License (`site/font/`)
