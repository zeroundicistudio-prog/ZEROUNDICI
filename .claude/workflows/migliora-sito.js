export const meta = {
  name: 'migliora-sito',
  description: 'Esegue in ordine i prompt di strumenti/prompt.md sul sito Zeroundici; poi tre revisori separati cercano difetti e uno li corregge, per due giri al massimo',
  whenToUse: 'Per migliorare o ricontrollare il sito. args: { passi: [3, 5] } esegue solo quei prompt, { passi: [] } fa solo il controllo finale, { richiesta: "..." } aggiunge una richiesta di oggi. Senza args esegue tutta la sequenza: sono più di dieci agenti, ci vuole tempo.',
  phases: [
    { title: 'Prompt', detail: 'uno alla volta: ognuno parte dal lavoro di quello prima' },
    { title: 'Controllo', detail: 'telefono, computer, codice' },
    { title: 'Correzioni', detail: 'solo i difetti che si riproducono' },
  ],
}

// I testi stanno solo in strumenti/prompt.md: qui c'è l'ordine in cui si eseguono.
const { passi = [1, 2, 3, 4, 5, 6, 7], richiesta = '' } = args ?? {}
const oggi = richiesta ? `\nRichiesta di oggi, da tenere presente: ${richiesta}` : ''
const PATTI = 'Lavora solo in site/ e strumenti/. Non fare commit e non pubblicare niente. Scatti e file di prova vanno in scatti/.'

const ESITO = { type: 'object', required: ['fatto', 'resta'], properties: { fatto: { type: 'array', items: { type: 'string' }, description: 'che cosa è cambiato, una riga per voce' }, resta: { type: 'array', items: { type: 'string' }, description: 'che cosa non è ancora vero o non è corretto, con il motivo' } } }
const DIFETTI = { type: 'object', required: ['difetti'], properties: { difetti: { type: 'array', items: { type: 'object', required: ['dove', 'problema', 'gravita'], properties: { dove: { type: 'string', description: 'schermo, stato della pagina e tono, oppure file e riga' }, problema: { type: 'string', description: 'che cosa si vede e come rifarlo' }, scatto: { type: 'string', description: 'percorso dello scatto' }, gravita: { enum: ['alta', 'media', 'bassa'] } } } } } }
// quello che un prompt o una correzione lascia aperto conta come un difetto da ritrovare
const aperti = (dove, esito) => (esito?.resta ?? ['non è arrivato in fondo']).map((problema) => ({ dove, problema, gravita: 'alta' }))

phase('Prompt')
const eseguiti = []; let resta = []
for (const n of passi.filter((n) => n < 8)) {
  const esito = await agent(`Apri strumenti/prompt.md ed esegui il prompt numero ${n} come è scritto, regole comuni comprese. Se una riga di «Fatto quando» è già vera, verificala e lasciala com'è. ${PATTI}${oggi}`, { label: `prompt ${n}`, phase: 'Prompt', schema: ESITO })
  eseguiti.push({ prompt: n, ...esito }); resta.push(...aperti(`prompt ${n}`, esito))
}

const giri = []
for (let giro = 1; giro <= 2; giro++) {
  phase('Controllo')
  const revisori = await parallel(['telefono', 'computer', 'codice'].map((chi, i) => () =>
    agent(`Apri strumenti/prompt.md. Sei il revisore ${i + 1} («solo ${chi}») del prompt numero 8, e non sai niente di come è stato fatto il sito. Cerca difetti veri, che si possono rifare; non proporre gusti personali. Non modificare niente: i tuoi scatti e i tuoi file di prova vanno in scatti/${chi}/.${oggi}`, { label: `revisore ${chi}, giro ${giro}`, phase: 'Controllo', schema: DIFETTI })))
  const muti = revisori.filter((r) => !r).length, difetti = [...resta, ...revisori.flatMap((r) => r?.difetti ?? [])]
  log(`Giro ${giro}: ${difetti.length} difetti${muti ? `, ${muti} revisori senza risposta` : ''}`)
  if (!difetti.length) return { eseguiti, giri, resta, pulito: !muti }

  phase('Correzioni')
  const correzioni = await agent(`Apri strumenti/prompt.md e segui le regole comuni. Il controllo del prompt numero 8 ha segnalato questi difetti:\n${JSON.stringify(difetti, null, 1)}\nRifai ognuno: se non si riproduce scartalo, se si riproduce correggilo e guarda lo scatto dopo la correzione. Alla fine node strumenti/verifica.mjs deve passare per intero e gli scatti finali stanno in scatti/. ${PATTI}`, { label: `correzioni, giro ${giro}`, phase: 'Correzioni', schema: ESITO })
  giri.push({ difetti, correzioni }); resta = aperti(`correzioni, giro ${giro}`, correzioni)
}
return { eseguiti, giri, resta, pulito: false }
