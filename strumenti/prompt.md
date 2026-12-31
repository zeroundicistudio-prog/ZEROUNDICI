# Sequenza di prompt per il sito ZEROUNDICI

Otto prompt da dare a Claude Code in questo repository, in ordine, uno alla volta. Ogni riquadro si copia intero. Si passa al successivo quando ogni riga di «Fatto quando» è vera sul sito, non solo nel codice.

Il sito in `site/` è il risultato del primo giro. Ogni prompt dice come deve essere la pagina, quindi si rilancia quando qualcosa esce dalle regole. Un capo nuovo è un lavoro a parte: servono il suo cartamodello e un posto nel configuratore.

Per lanciarli di seguito: «usa il workflow migliora-sito e mostrami gli scatti». Per lanciarne alcuni: «usa il workflow migliora-sito con i prompt 3 e 5 e mostrami gli scatti».

## Regole comuni

Ogni prompt le richiama con una riga, così non serve ripeterle.

- **Colori.** Rosso `#D3161E` e nero `#0E0E0F` sono i principali, il bianco `#FFFFFF` li accompagna; il rosso più acceso `#E3141C` solo per la parola MANIFATTURA. Nient'altro, nemmeno grigi. Parete, simbolo e capo hanno sempre tre colori diversi.
- **Logo.** Solo i tracciati originali, in cima a `site/index.html`: simbolo 011, scritta ZEROUNDICI, MANIFATTURA. Attorno alla scritta da sola c'è vuoto almeno quanto sono alte le sue lettere. Il simbolo entra una cifra alla volta e non si spezza mai; quando c'è si vede intero, mai tagliato dal bordo né sotto un testo o un comando. Esce di scena solo per fare posto ai pezzi del cartamodello, alle misure e, sul telefono, al volto dell'apertura.
- **Parole.** Nomi di capi, pezzi e colori, codici, misure, comandi, recapiti e due frasi del marchio: «Dal corpo al capo.» e «Su misura. Su appuntamento.» Niente occhielli, sottotitoli, didascalie, istruzioni o frasi nuove.
- **Caratteri e spazi.** Red Hat Display in tre pesi (500, 700, 800). Oltre al titolo grande, solo queste grandezze: 40, 24 e 16 px sul computer; 24, 20, 16 e 14 px sul telefono. Spazi multipli di 4 px; margine di 40 px sul computer e 20 sul telefono, uguale a destra e a sinistra.
- **Figura.** È il personaggio della scheda del marchio, in 3D: argilla chiara e opaca, capelli neri, occhi neri grandi con un punto di luce. Niente pelle, pori, ciglia o iridi colorate. Il corpo ha proporzioni vere, perché i capi cadano giusti.
- **Ordine.** Come in una pagina prodotto: sopra, sotto, colore, misure, WhatsApp. Niente prezzi, disponibilità o tempi finché non li do io.
- **Prova.** `node strumenti/scatti.mjs` fotografa in `scatti/` telefono e computer, scena per scena: gli scatti si guardano uno per uno. Poi `node strumenti/verifica.mjs` deve passare; se cambia la struttura si aggiorna la prova, senza togliere controlli. Alla fine mostrami gli scatti e dimmi, riga per riga, se «Fatto quando» è vero.

## 1. Pulizia

```text
Leggi le regole comuni in strumenti/prompt.md e applicale a site/.

Togli dalla pagina i testi che non servono a scegliere o a contattarci, contatori e note compresi.
Gli elementi nostri invece restano: sguardo della figura, simbolo 011, pezzi del cartamodello, filo, metro da sarto, onda di colore.
Le scene sono quattro, in quest'ordine: apertura, cartamodello, configuratore, negozio. Si sceglie solo nel configuratore.
Togli anche stili, script e immagini che non usa più nessuno.

Fatto quando:
- c'è un solo titolo grande, «Dal corpo al capo.», e nessun testo che spiega la pagina
- ogni parola rimasta rientra nelle regole
- nessun testo copre il viso o il simbolo
- si scelgono ancora capi, colore e misure, si scrive su WhatsApp e il link della pagina riapre lo stesso look
```

## 2. Colori

```text
Leggi le regole comuni in strumenti/prompt.md.

Rosso e nero comandano, il bianco li accompagna. Il colore del capo decide quello di parete, simbolo e pannello delle scelte:
- capo nero: parete rossa, simbolo e pannello bianchi
- capo bianco: parete nera, simbolo e pannello rossi
- capo rosso: parete bianca, simbolo e pannello neri
Si apre sul nero, con la felpa F.01.4: a testa scoperta il volto si vede meglio. Zip, costine, filo e metro usano solo questi tre colori e ne cambiano uno dove non si vedrebbero; le cuciture possono essere tono su tono.
I colori della pagina stanno in cima a site/css/stile.css. Quelli della scena stanno in TONI e CAPI (site/js/catalogo.js) e sono scritti prima della luce: si giudicano a schermo, non dal codice. Alla fine rifai le immagini con node strumenti/immagini.mjs.

Fatto quando:
- a schermo il rosso della parete non si distingue da #D3161E
- in tutti e tre i casi la figura si stacca dal fondo
- ogni testo ha contrasto almeno 4,5 a 1 (il logo non conta)
- mentre l'onda di colore attraversa la pagina nessun testo sparisce
```

## 3. Logo, caratteri, spazi

```text
Leggi le regole comuni in strumenti/prompt.md.

Dai aria al logo, bilancia destra e sinistra, metti in ordine i testi:
- testata: la scritta ZEROUNDICI da sola a sinistra; a destra le voci, allineate alla colonna del configuratore
- computer: a sinistra simbolo 011 e titolo, grandi e allineati al margine, con il pulsante Configura sotto; a destra la figura, con le braccia intere dentro lo schermo
- telefono: l'apertura è titolo, volto e il pulsante Configura in fondo
- configuratore: la testa della figura sta al centro dello zero
- negozio: il logo completo con le proporzioni originali, simbolo, scritta e MANIFATTURA rossa
- testi: in ogni scena si legge per primo il titolo; cose uguali hanno la stessa grandezza e la stessa distanza; grandezze e margini si decidono una volta sola, in cima a site/css/stile.css

Fatto quando:
- in una schermata non ci sono più di quattro grandezze di testo
- da 320 a 1920 px di larghezza il simbolo non è mai tagliato né coperto da un comando
- scorrendo, nessun titolo passa sotto la testata
- il margine destro e il sinistro sono uguali, e ciò che sta sulla stessa riga è allineato
```

## 4. Avatar

```text
Leggi le regole comuni in strumenti/prompt.md.

La figura deve avere carattere e farsi leggere dal telefono, gli occhi per primi.
- testa: tonda, poco più grande del vero, più stretta verso il mento; naso appena accennato, orecchie semplici, ciuffo a ciocche piene
- volto: occhi neri ovali con un punto di luce, sopracciglia spesse, bocca piccola con un angolo appena rialzato
- materiali: argilla opaca per viso e mani, nero satinato per i capelli; il viso stacca anche dai fondi bianchi, i capelli anche dalla parete nera
- vita: la testa segue il cursore o il dito e gli occhi arrivano prima; batte le palpebre; quando cambia capo alza le sopracciglia
- cappuccio: si cuce abbassato sulla schiena, poi si tira su; in testa aderisce al viso e lascia liberi gli occhi
La testa si modella con strumenti/volto.mjs: misure e uso sono in cima al file. I materiali stanno in site/js/materiali.js.

Fatto quando:
- su un telefono da 390 px si capisce dove guardano gli occhi, anche a figura intera
- funzionano sguardo, battito, giro, cambio capo e cappuccio; il collo non ha fessure e niente buca i capi
- il volto regge di fronte, di tre quarti e di profilo, nei tre colori
- rispetto all'ultimo commit la prima apertura non pesa di più e non è più lenta
```

## 5. Configuratore

```text
Leggi le regole comuni in strumenti/prompt.md.

Un solo configuratore, ordinato come una pagina prodotto.
- computer: figura e simbolo a sinistra, circa due terzi dello schermo; a destra un pannello fermo con tutte le scelte aperte e «Prenota su WhatsApp» in fondo
- telefono: figura in alto, almeno metà dello schermo; in basso lo stesso pannello, con quattro schede (Sopra, Sotto, Colore, Misure) e «Prenota su WhatsApp» sempre in vista
- capi: miniature grandi, nome e codice del capo scelto sopra la fila
- colore: il capo scelto nei tre colori, ognuno davanti alla sua parete
- misure: si toccano sulla figura, ogni valore accanto al punto che misura; il metro da sarto si sposta lì e il valore si cambia con un righello, dove la tacca lunga è la misura di partenza
- sul telefono l'inquadratura segue la scelta: volto e busto per Sopra e Colore, figura intera per Sotto e Misure
- il messaggio WhatsApp contiene capi, colore, misure e il link che riapre lo stesso look

Fatto quando:
- da qualunque scheda a WhatsApp basta un tocco
- il metro legge i centimetri scelti, e la figura cambia dove quella misura si prende: il torace la allarga anche di fronte, la vita cresce sulla pancia
- scorrendo la pagina con il dito sul righello la misura non cambia
- mentre si sceglie, il viso resta sempre in vista
- ogni comando è alto e largo almeno 44 px
- capi, colore, misure e WhatsApp funzionano anche da tastiera e senza 3D
```

## 6. Cartamodello

```text
Leggi le regole comuni in strumenti/prompt.md.

I pezzi del cartamodello sono il segno più nostro di tutto il sito: restano, con più ordine.
- tutti i pezzi interi sulla parete, piatti e puliti, in file allineate con la stessa distanza fra i pezzi; i pezzi uguali e speculari stanno sulla stessa fila
- nessun pezzo coperto dalla figura o tagliato dal bordo
- scorrendo: taglio, volo, cucitura con il filo rosso, nero sul capo rosso; in volo i pezzi girano attorno alla figura e non le passano mai davanti al viso
- cambiando capo, i pezzi vanno e vengono dalla parete libera accanto alla figura
- unici testi: nome e codice del capo e, sul computer, il nome dentro ai pezzi grandi abbastanza da contenerlo

Fatto quando:
- su telefono e computer si contano tutti i pezzi: dieci per la felpa F.01.4, undici per la giacca F.05.1
- in quattro scatti lungo la scena si riconoscono, in ordine, pezzi, taglio, volo e cucitura
- tornando indietro il capo si scuce al contrario, dall'ultima cucitura alla prima, fino ai pezzi sulla parete
```

## 7. WhatsApp e negozio

```text
Leggi le regole comuni in strumenti/prompt.md.

WhatsApp e negozio sono sempre a portata di mano.
- testata sempre visibile: la scritta ZEROUNDICI, Configura, Misure, Negozio e WhatsApp come pulsante pieno. Se manca spazio esce Misure, che sta già nel configuratore; Configura resta anche su un telefono da 360 px, dove WhatsApp è la sola icona in un quadrato da almeno 44 px
- negozio: sfondo nero con un bagliore rosso dal basso, logo completo, «Su misura. Su appuntamento.» e due pulsanti grandi uguali, WhatsApp rosso con il numero e Negozio bianco con l'indirizzo, che apre le indicazioni stradali; in fondo Instagram
- ogni pulsante WhatsApp porta con sé il look scelto
- numero, indirizzo e Instagram si cambiano solo nella sezione negozio di site/index.html: tutto il resto li legge da lì

Fatto quando:
- in ogni punto della pagina WhatsApp è a un tocco
- cambiando il numero in quel posto cambiano tutti i pulsanti
- senza JavaScript i contatti funzionano lo stesso
```

## 8. Controllo finale

```text
Leggi le regole comuni in strumenti/prompt.md. Non dare per buono il lavoro già fatto.

Avvia tre revisori separati, che non sanno niente di questa conversazione:
1. solo telefono: apre il sito a 390×664, sceglie capi, colore e misure, arriva a WhatsApp e al negozio
2. solo computer: fa lo stesso a 1440×900 e controlla allineamenti, margini e logo
3. solo codice: cerca errori, parti inutili, testi e colori fuori regola
Ognuno consegna i difetti con lo scatto e il punto esatto. Scarta quelli che non riesci a riprodurre, correggi gli altri e fai un secondo giro.

Fatto quando:
- node strumenti/verifica.mjs passa per intero
- il secondo giro non trova più niente, o mi dici che cosa resta e perché
- mi mostri gli scatti finali e mi dici che cosa posso controllare solo io dal mio telefono
```

## Jolly: tre strade a confronto

Quando non è chiaro quale sia la soluzione giusta, prima di toccare il sito. Al posto di «l'apertura» si scrive quello che serve: il logo, l'avatar, i colori.

```text
Leggi le regole comuni in strumenti/prompt.md.

Per l'apertura prepara tre soluzioni davvero diverse, funzionanti nel sito, ognuna nella sua copia. Mettile in un'immagine sola con gli stessi scatti da telefono e da computer. Poi falle giudicare da tre revisori separati: chi compra, chi vende, chi disegna. Dimmi in tre righe quale vince e perché, e quale idea prenderesti dalle altre due. Non toccare il sito finché non scelgo.
```
