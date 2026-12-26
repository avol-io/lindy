# Sequenze Lindy Hop

Web app per raccogliere i passi, riunirli in blocchi riutilizzabili e comporre sequenze. Dopo ogni passo mostra quali possono seguire, in base alla posizione (aperta o chiusa).

È un sito statico: nessun server, nessuna dipendenza, nessuna compilazione.

## Provarla sul computer

Serve [Node.js](https://nodejs.org).

    npm start     # apre il sito su http://localhost:5173
    npm test      # prova le regole di compatibilità e l'unione dei dati

Aprire `index.html` con un doppio clic non funziona: serve un indirizzo `http://`.

## Collegare Google Drive

Senza questo passaggio l'app funziona, ma i dati restano nel browser.

1. In [Google Cloud](https://console.cloud.google.com) crea un progetto e abilita **Google Drive API**.
2. In [Google Auth Platform](https://console.developers.google.com/auth/clients) configura nome dell'app ed email, con pubblico **Esterno**.
3. Tra gli ambiti (scope) aggiungi solo `https://www.googleapis.com/auth/drive.file`.
4. Crea un client di tipo **Applicazione web**. In **Origini JavaScript autorizzate** metti `http://localhost`, `http://localhost:5173` e l'indirizzo pubblico del sito (solo `https://dominio`, senza percorso).
5. Copia il **Client ID** in `js/config.js`. Non è un segreto. Il *client secret* invece non serve e non va messo nel progetto.
6. In modalità "Test" aggiungi il tuo indirizzo tra gli utenti di prova. L'autorizzazione scade dopo 7 giorni; per evitarlo usa **Pubblica app**.

## Dove stanno i dati

- L'app crea nel tuo Drive il file `Lindy Hop - dati app.json`. Puoi spostarlo o rinominarlo; se lo elimini, l'app ne crea un altro dai dati del dispositivo.
- Il permesso `drive.file` riguarda solo i file creati dall'app: il resto del Drive non è accessibile.
- Una copia resta nel browser, così le modifiche non si perdono se Drive non risponde.
- Se modifichi da due dispositivi, per ogni passo, blocco o sequenza vale la modifica più recente.
- L'accesso a Google dura circa un'ora. Poi serve un clic su "Collega Google Drive"; intanto le modifiche restano sul dispositivo.
- Chiunque apra il sito vede solo l'app vuota con i passi di esempio: i tuoi dati sono nel tuo Drive.

## Regole di collegamento

- Un passo può seguire se parte dalla posizione in cui arriva il precedente, oppure da "ovunque".
- "Come alla partenza" vuol dire che il passo non cambia posizione.
- Se manca un dato, il collegamento è "da verificare", mai dato per buono.

## File

| File | Contenuto |
|---|---|
| `js/model.js` | Dati iniziali, regole, durata, unione delle copie |
| `js/drive.js` | Accesso a Google e file su Drive |
| `js/app.js` | Interfaccia |
| `js/config.js` | Client ID e nome del file |
| `test/` | Prove automatiche |
