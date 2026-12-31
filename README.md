# Sequenze Lindy Hop

Web app per il telefono: componi sequenze di Lindy Hop dentro la struttura musicale (frasi, Chorus, sezioni). Ogni frase è un vagone che si riempie; l'app mostra quanto manca, quali passi si collegano e quali chiudono la frase.

- **App:** https://www.avol.io/lindy/
- **Beta**, con le novità in anteprima: https://www.avol.io/lindy-beta/

## Provarla sul computer

Serve [Node.js](https://nodejs.org) 24, oppure il devcontainer.

    npm ci
    npm start     # http://localhost:5173/lindy-beta/
    npm test

In locale si usa il canale beta, che su Drive ha un file separato.

## Come si usa

- **Nuova** crea una sequenza AABA (4 frasi da 32 tempi) o Blues (3 da 16). Con i pulsanti in fondo alla sequenza aggiungi Chorus, frasi e sezioni. Da **Struttura** riordini le sezioni.
- Tocca il titolo di una frase o di una sezione per darle un nome. Le frecce accanto alla frase la scambiano con quella vicina, passi compresi. La × elimina una frase, un Chorus o una sezione.
- I chip di **Prossimo** aggiungono in fondo. Tocca un buco per riempirlo, o un passo per inserire prima o dopo.
- Tocca un passo per spostarlo con le frecce, cambiarne la durata solo lì o toglierlo. Per trascinarlo tienilo premuto.
- A ogni passo puoi aggiungere un link YouTube: il video si apre nella scheda del passo, sotto la spiegazione. Serve la connessione.
- Un passo con durata 0 è un **segnaposto**: fa da promemoria o cambia la posizione. **+ Nota**, in Prossimo, scrive un appunto che resta solo in quella sequenza o in quel blocco.
- **Ripasso** mostra la sequenza a caratteri grandi e tiene acceso lo schermo.
- Da **⚙** scegli lingua (italiano o inglese) e tema (chiaro o scuro), e trovi le **Novità** e la versione in uso.
- **Condividi**, accanto a ogni sequenza, blocco e passo, crea un file con quell'elemento e tutto ciò che gli serve. Da **⚙ › Condividi** scegli più elementi, o tutto. Puoi firmarti con un nick: chi riceve il file lo vede come autore.
- Con **⚙ › Carica file** unisci un file ai tuoi dati: prima vedi che cosa si aggiunge. Se un elemento c'è già, con lo stesso `id` o lo stesso nome, scegli se tenere il tuo, sostituirlo o duplicarlo. Un file non elimina mai nulla che non hai scelto di sostituire.
- Per installarla tocca **Installa** nel menu in basso: spiega come fare su iPhone, Android e computer. Il pulsante sparisce nell'app installata. Dopo la prima apertura funziona anche senza rete; l'accesso a Drive richiede la connessione.

## Collegare Google Drive

Senza questo passaggio l'app funziona, ma i dati restano nel browser.

1. In [Google Cloud](https://console.cloud.google.com) crea un progetto e abilita **Google Drive API**.
2. In [Google Auth Platform](https://console.developers.google.com/auth/clients) configura nome dell'app ed email, con pubblico **Esterno**.
3. Tra gli ambiti (scope) aggiungi solo `https://www.googleapis.com/auth/drive.file`.
4. Crea un client di tipo **Applicazione web**. In **Origini JavaScript autorizzate** metti `http://localhost`, `http://localhost:5173` e `https://www.avol.io` (senza percorso).
5. Copia il **Client ID** in `src/lib/drive/google.ts`. Non è un segreto. Il _client secret_ invece non serve e non va messo nel progetto.
6. In modalità "Test" aggiungi il tuo indirizzo tra gli utenti di prova. L'autorizzazione scade dopo 7 giorni; per evitarlo usa **Pubblica app**.
7. Per pubblicarla, in **Branding** servono anche la home page, `https://www.avol.io/lindy/`, e le norme sulla privacy, `https://www.avol.io/lindy/privacy.html`.

## Dove stanno i dati

- L'app crea nel tuo Drive il file `Lindy Hop - dati app.json`. La beta ne usa un altro, `Lindy Hop Beta - dati app.json`, che la prima volta parte da una copia del primo: ciò che fai in beta non arriva in produzione. Puoi spostarlo o rinominarlo; se lo elimini, l'app ne crea un altro dai dati del dispositivo.
- Il permesso `drive.file` riguarda solo i file creati dall'app: il resto del Drive non è accessibile.
- Il file contiene sequenze, blocchi, categorie, passi tuoi e passi di default modificati. Gli altri passi di default stanno nell'app, in `public/base/`.
- La sincronizzazione parte all'avvio, dopo ogni modifica e quando torna la rete. Quando riporti l'app in primo piano parte solo se ci sono modifiche da salvare o se sono passati 5 minuti. Per forzarla: ⚙ › **Sincronizza ora**.
- Una copia resta nel browser, così le modifiche non si perdono se Drive non risponde.
- Se modifichi da due dispositivi, per ogni passo, blocco o sequenza vale la modifica più recente.
- L'accesso a Google dura circa un'ora e resta valido anche chiudendo l'app. Quando scade si rinnova al primo tocco: la finestra di Google può comparire per un attimo, e chiede di accedere solo se sei uscito dal tuo account. Se non riesce, usa **Riprova**; intanto le modifiche restano sul dispositivo. **Esci** fa dimenticare l'accesso.
- Chiunque apra il sito vede solo l'app vuota con i passi di esempio: i tuoi dati sono nel tuo Drive.

## Ricevere gli invii degli utenti

**Invia allo sviluppatore** crea un file nel Drive dell'utente e lo condivide in lettura con l'indirizzo scritto in `src/lib/drive/invio.ts`. Finché `SVILUPPATORE` è vuoto il pulsante non compare.

1. Crea la casella e controlla di potervi accedere. Mai pubblicare un indirizzo che non esiste ancora: chi lo registra riceverebbe nick ed email degli utenti.
2. Scrivila in `SVILUPPATORE`, aggiungi la voce in `whats-new.json` e prova l'invio dalla beta con un secondo account.
3. I file arrivano in **Condivisi con me** e si aprono con **Carica file**. Messaggio, email e consensi si leggono aprendo il file con un editor, alla voce `invio`.
4. Elimina file ed email entro 12 mesi, come promette `privacy.html`. Per ciò che pubblichi conserva il consenso e lascia il nick tra gli `autori` in `public/base/`: la licenza CC BY 4.0 chiede di citarlo.

## Cambiare la configurazione di base

I passi, le categorie, i blocchi e la sequenza con cui parte l'app stanno in `public/base/it.json` e `public/base/en.json`, nello stesso formato del file su Drive e di quello di **Condividi**.

- I due file hanno gli stessi elementi con gli stessi `id`; cambiano solo i testi, note comprese. `npm test` lo controlla.
- Le modifiche a passi e categorie arrivano a tutti, tranne dove l'utente ha già una sua versione. Blocchi e sequenze valgono solo per chi apre l'app la prima volta.
- L'`id` di un passo o di una categoria già pubblicati non si cambia e non si toglie: le sequenze salvate lo usano. Blocchi e sequenze si possono sostituire, perché ognuno ne ha già la sua copia.
- Le prove usano una copia fissa in `tests/base/`, che non va aggiornata.
- `Condividi` esporta in una sola lingua: per usarlo come base serve anche la traduzione nell'altro file.

## Regole di collegamento

- Un passo può seguire se parte dalla posizione in cui arriva il precedente, oppure da "ovunque".
- "Come alla partenza" vuol dire che il passo non cambia posizione.
- Se manca un dato, il collegamento è "da verificare", mai dato per buono.

## Versioni

Ogni push su `develop` pubblica una beta. Una GitHub Release `vX.Y.Z` creata da `main` pubblica l'app. Dettagli, architettura, vocabolario e decisioni sono in [CLAUDE.md](CLAUDE.md).
