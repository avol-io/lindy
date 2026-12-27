# Sequenze Lindy Hop

Web app personale, usata soprattutto da smartphone, per comporre sequenze di Lindy Hop dentro la struttura musicale. Interfaccia, commenti e documentazione in italiano.

## Tenere aggiornato questo file

**Ogni nuova decisione su comportamento, dati o architettura si scrive qui nella stessa modifica che la realizza.** Aggiungi una riga alla tabella "Decisioni" con la data. Se una decisione ne cambia una precedente, correggi la riga vecchia invece di lasciarne due in contrasto. Aggiorna anche vocabolario, architettura e README quando cambiano.

## Comandi

    npm start            # sviluppo su http://localhost:5173/lindy-beta/ (canale beta)
    npm test             # Vitest: regole, versioni, dialoghi, Drive simulato
    npm run check        # tutto ciò che controlla la CI
    npm run e2e          # le build vere nel browser: offline, passaggio di versione
    npm run build        # produzione, in dist/lindy/
    npm run build:beta   # beta, in dist/lindy-beta/
    npm run format       # Prettier
    npm run icons        # icone PNG dei due canali, dai rispettivi icon.svg

Un solo file di test: `npx vitest run src/lib/timeline.spec.ts`. La porta è fissa perché Google accetta l'accesso solo da `http://localhost:5173`.

## Vocabolario

- **Tempo**: un battito. **Ottava**: 8 tempi. Le durate sono sempre in tempi.
- **Frase**: il vagone. 32 tempi, 16 nel blues.
- **Chorus**: AABA = 4 frasi da 32 (128 tempi). Blues = 3 frasi da 16 (48 tempi).
- **Sezione**: parte del brano con un nome (Intro, Tema, Assolo…). Contiene Chorus o frasi sciolte da 32.
- **Passo**: ha categoria, durata, posizione di partenza e di arrivo. **Blocco**: più passi riutilizzabili.
- **Buco**: spazio libero seguito da un altro passo. **Oltre**: tempi che escono dalla frase. **Di troppo**: tempi sovrapposti.

## Architettura

React 19, TypeScript, Vite, Tailwind CSS v4, zustand, i18next. Nessun backend: tutto ciò che sta nel codice e nella build è pubblico.

| Percorso                         | Contenuto                                                                                     |
| -------------------------------- | --------------------------------------------------------------------------------------------- |
| `public/base/`                   | Configurazione di base, un file per lingua, nel formato di Drive                              |
| `src/lib/base.ts`                | Scarica la base. In `main.tsx` va prima di importare `stato.ts`                               |
| `src/lib/scambio.ts`             | Condividi e Carica file: confronto, elementi necessari, unione. Senza DOM                     |
| `src/lib/model.ts`               | Formato dati v3, migrazione da v1 e v2, unione, regole aperta/chiusa. Senza DOM né traduzioni |
| `src/lib/timeline.ts`            | Disposizione nelle frasi, inserimento, spostamento, suggerimenti. Senza DOM                   |
| `src/lib/canale.ts`              | Tutto ciò che distingue beta e produzione. Unico punto                                        |
| `src/lib/non-salvato.ts`         | Che cosa blocca un aggiornamento. Unico punto                                                 |
| `src/lib/drive/`, `src/lib/pwa/` | File su Google Drive; service worker e aggiornamenti                                          |
| `src/lib/preferenze.ts`          | Lingua e tema, solo su questo dispositivo                                                     |
| `src/app/stato.ts`               | Store, azioni, annulla, sincronizzazione                                                      |
| `src/app/`                       | Pagina, intestazione, finestre, `ui/` con i componenti comuni                                 |
| `src/features/`                  | Una cartella per sezione                                                                      |
| `src/i18n/`                      | `it.ts` è la fonte delle chiavi, `en.ts` deve averle tutte                                    |
| `src/stili/`                     | Colori in `tema.css`, poi un file per area                                                    |
| `scripts/`                       | Numero della beta e novità per versione                                                       |
| `e2e/`                           | Prove nel browser, in locale e non nella CI                                                   |

`originale/` è l'app di prima, tenuta per il confronto (`npm run parita`). Si elimina, insieme a `e2e/parita.e2e.mjs`, `pixelmatch` e `pngjs`, quando l'utente conferma la parità.

Regole da rispettare:

- `D` è il documento salvato e contiene solo ciò che è dell'utente. Per mostrare o controllare i passi si usa `resolve(D, lingua)`, che aggiunge i default tradotti.
- `it.json` ed `en.json` in `public/base/` hanno gli stessi elementi e `id`: cambiano solo `nome` e `desc`. Un `id` pubblicato non si cambia e non si toglie.
- Buchi, sforamenti e sovrapposizioni si calcolano con `layout()`, non si salvano.
- Le modifiche al trenino passano da `change()` in `stato.ts`, che gestisce annulla e salvataggio.
- Se cambia il formato dati: aumentare `v`, scrivere una migrazione deterministica (due dispositivi devono ottenere lo stesso risultato, anche in lingue diverse) e una prova.
- Le posizioni salvate (`aperta`, `come partenza`…) sono codici: non si traducono.
- Ogni testo visibile sta in `src/i18n/`, in italiano e inglese. Le regole restituiscono un `Avviso`, non una frase.
- Colori solo con le variabili di `tema.css`, definite per tutti e due i temi. `contrasti.spec.ts` controlla che siano leggibili.
- Tailwind è senza preflight e le classi storiche (`.vagone`, `.pezzo`…) restano CSS: per le parti nuove si usano le utility.
- Una finestra con campi si apre con `Finestra`, che segnala da sola le modifiche non confermate. I campi non sono controllati da React (`defaultValue`): così si vede se sono cambiati.
- Mai mettere il client secret di Google, o altri segreti, nel progetto.

## Canali

| Canale     | Indirizzo                       | Repo servito da Pages                         |
| ---------- | ------------------------------- | --------------------------------------------- |
| Produzione | https://www.avol.io/lindy/      | `avol-io/lindy`                               |
| Beta       | https://www.avol.io/lindy-beta/ | `avol-io/lindy-beta` (solo build, mai a mano) |

I due canali e la beta di Spoticast hanno la **stessa origine**. Quindi:

- chiavi di storage con `chiave('nome')` e cache con il prefisso del canale; mai `localStorage.clear()`, mai cancellare cache altrui;
- niente database IndexedDB dal nome fisso: per questo in Workbox non si usa `expiration`;
- negli indirizzi assoluti sempre `https://www.avol.io/`, non `avol.io`.

Su Drive ogni canale ha il suo file. La beta, se non ne ha uno, parte da una copia di quello di produzione e non ci scrive mai.

## Rilasci

- Si lavora su `develop`. Ogni push pubblica una beta `vX.Y.Z-beta.N` (`beta.yml`): minor dopo l'ultima release, `1.0.0` se non ce ne sono, o la variabile `NEXT_VERSION` se è più alta.
- In produzione: portare `develop` in `main` e creare da `main` una GitHub Release `vX.Y.Z` (`deploy.yml`). Lo stesso workflow, a mano, ripubblica un tag.
- `ci.yml` controlla pull request e push su `main`, e prima di ogni pubblicazione.
- La build riceve `VITE_CHANNEL`, `APP_VERSION` e `APP_RELEASE_URL` e scrive `version.json`. I checkout che pubblicano scaricano tutti i tag (`fetch-depth: 0`).
- Commit in stile Conventional Commits.

## Novità: `whats-new.json`

**Ogni modifica visibile aggiunge una voce in cima**, nella stessa modifica:

    { "id": "unico", "type": "new" | "improved" | "fixed", "it": "…", "en": "…" }

- Testo per chi usa l'app: una o due frasi semplici, con i nomi che si vedono nell'interfaccia. Niente dettagli tecnici.
- `"beta": true` la esclude dalla produzione: serve per correggere difetti usciti solo in beta.
- Mai scrivere numeri di versione: li ricava `scripts/whats-new.mjs` dal primo tag che contiene l'`id`. Quindi un `id` pubblicato non si cambia.

## Decisioni

| Data       | Tema                | Decisione                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-26 | Uso                 | Prima di tutto smartphone. Grafica moderna, tema chiaro e scuro (predefinito quello del dispositivo)                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-26 | Struttura           | Sezione → Chorus o frasi sciolte → frasi. Chorus AABA o Blues                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-26 | Trenino             | Un vagone per frase, pezzi larghi quanto i tempi. Sul telefono 16 tempi per riga, così anche 2 tempi si toccano; 32 sugli schermi larghi                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-26 | Passi fermi         | Togliere un passo lascia un buco evidenziato in quel punto; le altre frasi non si muovono. "Compatta" porta i buchi in fondo alla frase                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-12-26 | Sforamento          | Permesso e segnalato. Se la frase dopo è occupata si segnala "di troppo", senza spostare nulla                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-12-26 | Inserimento         | In fondo, nel buco toccato, oppure prima o dopo il passo toccato. I passi seguenti della stessa frase slittano, i buchi assorbono                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-12-26 | Spostamento         | Frecce: scambio col vicino o scorrimento nel buco. Trascinamento (pressione lunga col dito): su un buco o tra due passi. Cambiano solo le frasi coinvolte                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-26 | Prossimo            | Foglio in basso con chip ordinati: chiude, ci sta, sfora. Filtro per categoria. Chi non si collega sta dietro "Mostra altri". Si controlla anche il passo dopo                                                                                                                                                                                                                                                                                                                                              |
| 2026-12-26 | Sequenza piena      | "Prossimo" propone di aggiungere un Chorus o una frase                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-26 | Durata              | Modificabile sul passo e nella singola sequenza. Senza durata: 8 tempi provvisori con "?"                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-26 | Posizione           | Attraverso un buco resta quella del passo prima                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-26 | Blocchi             | Collegati: una modifica vale ovunque. "Separa" li trasforma in passi singoli. Un blocco non contiene blocchi                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-26 | Categorie           | Una per passo. Si parte da Passi base e Break, se ne possono creare altre. Si eliminano solo se vuote; le due iniziali si rinominano soltanto                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-26 | Passi di default    | In `public/base/`, letti all'avvio e salvati per l'uso offline. Blocchi e sequenze di base si copiano solo al primo avvio. Su Drive va solo la versione modificata, con "Ripristina originale". Non si eliminano                                                                                                                                                                                                                                                                                            |
| 2026-12-26 | Drive               | Un file JSON per canale. Per ogni elemento vince la modifica più recente. Il primo file della beta nasce come copia di quello di produzione                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-26 | Recap               | Sotto il trenino, richiudibile, con frasi, Chorus, sezioni, break, buchi e sovrapposizioni                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-12-26 | Brano               | Titolo, link e BPM per sequenza, con durata indicativa                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-26 | Ripasso             | Sola lettura, caratteri grandi, schermo acceso. Ogni frase è rientrata con un bordo a sinistra; dentro, i passi di un blocco sono sempre visibili, con un secondo bordo viola e il nome del blocco sopra                                                                                                                                                                                                                                                                                                    |
| 2026-12-26 | Blocchi nel trenino | Dentro il blocco si vedono i suoi passi, con durata e colore della categoria                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-26 | Video               | Link YouTube facoltativo sul passo (`video`). Si apre nella scheda, sotto la spiegazione, e si carica solo al tocco                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-26 | Offline             | Tutta l'app è salvata sul dispositivo. La versione nuova resta in attesa finché non la installi                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-26 | React               | Riscritta in React e TypeScript con aspetto e comportamento invariati. Nessun router: le viste restano negli hash (`#sequenze`, `#blocchi`, `#passi`, `#novita`)                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-26 | Lingue              | Italiano e inglese, predefinita quella del browser. Si traducono interfaccia e default non modificati, mai ciò che scrive l'utente                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-26 | Impostazioni        | ⚙ nell'intestazione: lingua, tema, Novità. Valgono per il dispositivo e non vanno su Drive                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-26 | Aggiornamenti       | Schermata intera con le novità non viste, poi un banner che resta. Controllo ogni ora, al ritorno in primo piano e quando torna la rete                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-12-26 | Non salvato         | Bloccano l'aggiornamento: campi modificati e non confermati, trascinamento, anteprima di un file da unire, dati che il browser non riesce a conservare, Ripasso aperto. Vale anche per le altre schede. La cronologia di "Annulla" non blocca                                                                                                                                                                                                                                                               |
| 2026-12-26 | Sviluppo            | In locale si usa il canale beta, per non toccare i dati veri su Drive                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-26 | Condividi           | ⚙ › Condividi scarica un JSON v3 con tutto ciò che si vede, default compresi, senza eliminazioni. Solo download: la condivisione del telefono non accetta sempre i `.json`                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-26 | Carica file         | Vince il file, ma prima un'anteprima mostra nuovi e sostituiti con una casella ciascuno e "Sovrascrivi tutti". Gli elementi nuovi che servono a quelli scelti si includono. Un file non elimina nulla. Le voci unite prendono la data di adesso, così vincono anche su Drive                                                                                                                                                                                                                                |
| 2026-12-26 | Icona               | Una coppia in swing-out. Produzione su fondo rosso, beta su fondo viola con la scritta BETA. Il disegno sta nell'area sicura delle icone ritagliate a cerchio (raggio 40%). Compare anche a sinistra del titolo, alta quanto titolo e riga di stato. Nel menu in basso, simboli SVG in `src/app/ui/simboli.tsx`: disco (Sequenze), impronte (Blocchi), scarpa bicolore (Passi). Tutti gli altri segni (+, ×, frecce, ✓…) sono disegni di `src/app/ui/segno.tsx`, mai caratteri nei testi o nelle traduzioni |
| 2026-12-26 | Sincronizzazione    | All'avvio, 1,2 secondi dopo l'ultima modifica, quando torna la rete e con ⚙ › "Sincronizza ora". Al ritorno in primo piano solo con modifiche in sospeso o dopo 5 minuti dall'ultima riuscita. Nessun controllo periodico                                                                                                                                                                                                                                                                                  |
| 2026-12-27 | Accesso a Drive     | Resta sul dispositivo (`localStorage`) con l'email dell'account, finché non premi "Esci". Senza server dura un'ora: scaduto, si rinnova al primo tocco sulla pagina, mai durante il Ripasso. Se non riesce non insiste: resta "Riprova" fino alla riapertura                                                                                                                                                                                                                                                |
| 2026-12-27 | Frasi               | Nome facoltativo, toccando il titolo; vuoto torna a "Frase 1". Le frecce scambiano la frase con la vicina, anche di un altro Chorus o sezione: si muovono passi e nome, lettera e lunghezza restano del posto, i tempi non cambiano                                                                                                                                                                                                                                                                         |
| 2026-12-27 | Aggiungere in fondo | Sotto il trenino: Chorus AABA, Chorus Blues, Frase sciolta (nell'ultima sezione) e Sezione, che chiede subito il nome. Struttura resta per riordinare le sezioni ed eliminare                                                                                                                                                                                                                                                                                                                               |
| 2026-12-27 | Formato v3          | Aggiunge `nome` alle frasi. Le versioni vecchie dell'app rifiutano il file v3 invece di togliere i nomi: vanno aggiornate                                                                                                                                                                                                                                                                                                                                                                                   |
