# Sequenza di prompt per il sito Zeroundici

Otto prompt da dare a Claude Code in questo repository, in ordine, uno alla volta. Ogni riquadro si copia intero. Si passa al successivo quando ogni riga di «Fatto quando» è vera sul sito, non solo nel codice.

Il sito in `site/` segue già queste regole. Ogni prompt dice come deve essere la pagina, quindi si rilancia quando qualcosa ne esce. Un capo nuovo è un lavoro a parte: servono il suo cartamodello e un posto nel camerino.

Per lanciarli di seguito: «usa il workflow migliora-sito e mostrami gli scatti». Per lanciarne alcuni: «usa il workflow migliora-sito con i prompt 3 e 5 e mostrami gli scatti».

## Regole comuni

Ogni prompt le richiama con una riga, così non serve ripeterle.

- **Schermata.** Una sola, che non scorre mai, da 320×568 in su e anche col telefono coricato. Testata in alto, camerino al centro, sotto la mappa e le domande. Nessun'altra sezione, nessun menu, nessuna finestra sopra la pagina.
- **Toni.** Sei: bianco, nero, rosso, grigio, sabbia, blu notte. Se ne vede uno alla volta, e parete, simbolo, capi e mappa cambiano insieme, tono su tono. Il nero sta sulla parete chiara. Si apre sul bianco.
- **Rosso.** Uno solo, `#6A070E`, che verso il basso scende a `#420203`. Mai con un fondo nero. Nei toni chiari segna soltanto la scelta fatta, il pulsante WhatsApp, il negozio, la strada, il filo e il metro; nei toni scuri li segna il bianco.
- **Logo.** Solo i tracciati originali, in cima a `site/index.html`: simbolo e scritta in testata, simbolo in rilievo sulla parete. Non si ridisegna, non si taglia e non finisce sotto un comando.
- **Parole.** Il titolo «Dal corpo al capo.», nomi di capi e toni, misure, comandi, recapiti, domande e risposte. Scritto in lettere il nome è Zeroundici. Niente occhielli, sottotitoli, istruzioni o slogan. Prezzi, tempi, orari e composizioni non si scrivono finché non li do io: si rimanda a WhatsApp.
- **Caratteri.** Schibsted Grotesk per titolo, tono, risposte e valori grandi; Inter per il resto. Su un telefono da 390 px niente sotto i 12 px, tranne il credito della mappa.
- **Figura.** L'uomo realistico con i capelli corti e neri. Non si cambia personaggio e non si cambia stile. Viso e mani non li copre niente.
- **Prova.** `node strumenti/scatti.mjs` fotografa in `scatti/` telefono e computer, nei sei toni e nei momenti che contano: gli scatti si guardano uno per uno. Poi `node strumenti/verifica.mjs` deve passare; se cambia la struttura si aggiorna la prova, senza togliere controlli. Alla fine mostrami gli scatti e dimmi, riga per riga, se «Fatto quando» è vero.

## 1. Una sola schermata

```text
Leggi le regole comuni in strumenti/prompt.md e applicale a site/.

Tutto sta in una schermata che non scorre.
- computer: a sinistra titolo e capi, al centro l'uomo davanti al simbolo, a destra tono, misure, comandi e «Prenota questo look»; sotto, la mappa a tutta larghezza e le domande in una riga
- telefono: a sinistra i capi con il nome, a destra i toni e i comandi, in mezzo l'uomo intero; sotto, la mappa e le domande in due righe. Il titolo si vede solo nell'apertura, le misure si aprono al posto della mappa
- telefono coricato: le stesse cose, con le domande in una riga
Se manca spazio si stringono la mappa, i vuoti e le miniature: testi e pulsanti restano comodi.
Le inquadrature si calcolano dagli spazi veri della pagina, in site/js/regia.js: i piedi si fermano dove comincia la mappa.

Fatto quando:
- a nessuna grandezza la pagina scorre, nemmeno trascinando il dito o girando la rotella
- niente esce dallo schermo, è tagliato o sta sopra qualcos'altro
- testa, mani e scarpe si vedono intere, anche con l'altezza al massimo
- girando il telefono tutto si ridispone e il look resta quello scelto
```

## 2. Colori

```text
Leggi le regole comuni in strumenti/prompt.md.

Sei toni, uno alla volta.
- la luce è una sola, dura, da sinistra in alto: simbolo, uomo, palazzi della mappa e cartellini fanno la stessa ombra
- quando si cambia tono il colore nuovo attraversa la parete come un'onda, e i testi virano mentre ci passa dietro
- i colori della scena stanno in TONI e CAPI (site/js/catalogo.js) e sono scritti prima della luce: si giudicano a schermo, non dal codice. Quelli della pagina stanno in cima a site/css/stile.css
Alla fine rifai le immagini con node strumenti/immagini.mjs.

Fatto quando:
- a schermo la parete rossa, in alto, non si distingue da #6A070E
- in tutti e sei i toni il capo si stacca dalla parete e il negozio si trova subito sulla mappa
- ogni testo ha contrasto almeno 4,5 a 1, anche sopra le ombre
- durante l'onda nessun testo sparisce, nemmeno scegliendo due toni di fila
```

## 3. Logo, caratteri, spazi

```text
Leggi le regole comuni in strumenti/prompt.md.

Poche cose, ben staccate, con la stessa distanza fra cose uguali.
- testata: trasparente, senza fondo né righe. A sinistra simbolo e scritta, a destra indirizzo e «Prenota su WhatsApp». Sul telefono l'indirizzo diventa uno spillo e il pulsante dice «Prenota»
- parete: il simbolo in rilievo riempie lo spazio fra le colonne senza toccarle; l'uomo sta davanti allo zero
- apertura: il primo piano dell'uomo e il titolo grande per meno di due secondi, poi il titolo va al suo posto. La salta chi tocca lo schermo, chi arriva da un link condiviso e chi non vuole movimento
- colonne: etichette piccole, scelte grandi, righe sottili come in una tabella
- grandezze e margini si decidono una volta sola, in cima a site/css/stile.css

Fatto quando:
- a 320 px in testata niente si tocca
- il simbolo si vede intero a ogni grandezza e non passa sotto le colonne
- il margine destro e il sinistro sono uguali, e ciò che sta sulla stessa riga è allineato
- guardando la pagina per un secondo si vedono prima l'uomo, poi il look, poi il pulsante
```

## 4. Uomo

```text
Leggi le regole comuni in strumenti/prompt.md.

L'uomo deve sembrare vivo: è lui che fa guardare i capi.
- volto: pelle, sopracciglia, occhi con l'iride e un punto di luce, capelli corti. Mai argilla, mai manichino, mai cartone
- sguardo: segue il cursore o il dito, gli occhi arrivano prima e la testa dopo; batte le palpebre
- giro: trascinando gira su se stesso e poi torna di fronte; «Gira» gli fa fare un giro intero
- da vicino: il pulsante o la rotella portano al busto, con il viso tutto dentro
I materiali stanno in site/js/materiali.js, i movimenti in site/js/palco.js.

Fatto quando:
- su un telefono da 390 px si capisce dove guarda, anche a figura intera
- sguardo, battito, giro e vista da vicino funzionano con il mouse, con il dito e da tastiera
- di fronte, di lato e di schiena la pelle non buca mai un capo
- la prima apertura non pesa di più e non è più lenta rispetto all'ultimo commit
```

## 5. Capi, tono, misure

```text
Leggi le regole comuni in strumenti/prompt.md.

Il camerino si usa come una pagina prodotto: si sceglie, si vede addosso, si prenota.
- capi: quattro sopra e tre sotto, miniatura nel tono scelto e nome in parole. La sigla sta solo nel messaggio
- tono: sei tondi; sul computer anche il nome, grande
- misure: sette, ognuna è una riga di tabella e insieme il suo cursore. Il corpo cambia mentre si trascina e il metro da sarto si tende dove quella misura si prende, con i centimetri accanto
- sulla figura: toccare il petto cambia il sopra, la gamba il sotto, la parete il tono
- «Azzera» compare solo quando una misura è cambiata; «Sorprendimi» compone un look a caso
- il look sta nell'indirizzo della pagina: il link lo riapre uguale, misure comprese

Fatto quando:
- in ogni momento a WhatsApp basta un tocco
- il messaggio contiene capi, tono, misure toccate e il link del look
- il metro legge i centimetri scelti e resta fra la figura e i comandi, anche alle misure estreme
- sul telefono ogni comando è alto e largo almeno 44 px
- capi, tono, misure e WhatsApp funzionano anche da tastiera e senza 3D
```

## 6. Cartamodello

```text
Leggi le regole comuni in strumenti/prompt.md.

I pezzi del cartamodello sono il segno più nostro di tutto il sito.
- cambiando capo, quello di prima si scuce e torna in pezzi sulla parete; quello nuovo parte dalla parete e si cuce addosso
- «Come nasce un capo?» lo ferma aperto: tutti i pezzi interi ai lati dell'uomo, sul computer con nome e centimetri. La risposta dice quanti pannelli e quante cuciture, «Cuci il capo» lo richiude

Fatto quando:
- con il capo aperto si contano tutti i pezzi: dieci per la felpa F.01.4, undici per la giacca F.05.1
- nessun pezzo copre il viso, esce dallo schermo o finisce sotto un comando
- scegliendo tre capi di fila in un secondo addosso resta solo l'ultimo
```

## 7. Mappa e domande

```text
Leggi le regole comuni in strumenti/prompt.md.

Sotto c'è soltanto la mappa vera del quartiere, e le domande si fanno lì.
- mappa: strade, palazzi e percorso veri, in rilievo, con la luce della scena. Il negozio è l'unica cosa colorata; il suo cartellino apre le indicazioni
- domande: otto, sempre in vista. La risposta arriva sulla mappa con un titolo, al massimo una riga e un'azione
- la scena risponde insieme al testo: «Dove siete?» si avvicina al negozio, «Come ci arrivo?» mostra la strada a piedi dalla fermata, «Come mi misurate?» tende il metro, «Come nasce un capo?» apre il cartamodello, «Chi sceglie il tessuto?» porta vicino alla stoffa
- quello che il sito non sa si chiede su WhatsApp, con il messaggio già scritto
Domande, risposte e recapiti stanno in site/index.html. Posizione del negozio, fermata e nomi delle vie stanno in strumenti/mappa.py, che rifà la mappa.

Fatto quando:
- ogni risposta è vera: quello che non è confermato lo chiedi a me
- alle altre domande si torna con un tocco o con Esc
- il negozio si riconosce in tutti i toni e a tutte le grandezze, e il credito a OpenStreetMap si legge
- senza JavaScript restano indirizzo, indicazioni e WhatsApp
```

## 8. Controllo finale

```text
Leggi le regole comuni in strumenti/prompt.md. Non dare per buono il lavoro già fatto.

Avvia tre revisori separati, che non sanno niente di questa conversazione:
1. solo telefono: apre il sito a 390×664 e poi coricato, sceglie capi, tono e misure, fa tutte le domande, arriva a WhatsApp e alle indicazioni
2. solo computer: fa lo stesso a 1440×900 e a 1280×720 e controlla allineamenti, margini, logo e toni
3. solo codice: cerca errori, parti inutili, testi, colori e dati fuori regola
Ognuno consegna i difetti con lo scatto e il punto esatto. Scarta quelli che non riesci a riprodurre, correggi gli altri e fai un secondo giro.

Fatto quando:
- node strumenti/verifica.mjs passa per intero
- il secondo giro non trova più niente, o mi dici che cosa resta e perché
- mi mostri gli scatti finali e mi dici che cosa posso controllare solo io dal mio telefono
```

## Jolly: tre strade a confronto

Quando non è chiaro quale sia la soluzione giusta, prima di toccare il sito. Al posto di «la mappa» si scrive quello che serve: l'apertura, le misure, un tono nuovo.

```text
Leggi le regole comuni in strumenti/prompt.md.

Per la mappa prepara tre soluzioni davvero diverse, funzionanti nel sito, ognuna nella sua copia. Mettile in un'immagine sola con gli stessi scatti da telefono e da computer. Poi falle giudicare da tre revisori separati: chi compra, chi vende, chi disegna. Dimmi in tre righe quale vince e perché, e quale idea prenderesti dalle altre due. Non toccare il sito finché non scelgo.
```
