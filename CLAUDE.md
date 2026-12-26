# Sequenze Lindy Hop

Web app personale, usata soprattutto da smartphone, per comporre sequenze di Lindy Hop dentro la struttura musicale. Interfaccia, commenti e documentazione in italiano.

## Tenere aggiornato questo file

**Ogni nuova decisione su comportamento, dati o architettura si scrive qui nella stessa modifica che la realizza.** Aggiungi una riga alla tabella "Decisioni" con la data. Se una decisione ne cambia una precedente, correggi la riga vecchia invece di lasciarne due in contrasto. Aggiorna anche vocabolario, architettura e README quando cambiano.

## Comandi

    npm start     # http://localhost:5173 (porta autorizzata per l'accesso a Google)
    npm test      # prove di model.js, timeline.js e util.js

## Vocabolario

- **Tempo**: un battito. **Ottava**: 8 tempi. Le durate sono sempre in tempi.
- **Frase**: il vagone. 32 tempi, 16 nel blues.
- **Chorus**: AABA = 4 frasi da 32 (128 tempi). Blues = 3 frasi da 16 (48 tempi).
- **Sezione**: parte del brano con un nome (Intro, Tema, Assolo…). Contiene Chorus o frasi sciolte da 32.
- **Passo**: ha categoria, durata, posizione di partenza e di arrivo. **Blocco**: più passi riutilizzabili.
- **Buco**: spazio libero seguito da un altro passo. **Oltre**: tempi che escono dalla frase. **Di troppo**: tempi sovrapposti.

## Architettura

Sito statico: niente framework, dipendenze o compilazione.

| File | Contenuto |
|---|---|
| `js/model.js` | Default, formato dati v2, migrazione da v1, unione, regole aperta/chiusa. Senza DOM |
| `js/timeline.js` | Disposizione nelle frasi, inserimento, spostamento, suggerimenti. Senza DOM |
| `js/app.js` | Stato, eventi, sincronizzazione |
| `js/views/` | Funzioni che restituiscono HTML. Ogni testo dell'utente passa da `esc()` |
| `js/drag.js` | Trascinamento con pointer events |
| `js/drive.js`, `js/config.js` | Accesso a Google e file su Drive |
| `sw.js` | Uso offline. **Un file nuovo va aggiunto a `FILES`** |

Regole da rispettare:

- `D` è il documento salvato e contiene solo ciò che è dell'utente. Per mostrare o controllare i passi si usa `resolve(D)`, che aggiunge i default.
- Buchi, sforamenti e sovrapposizioni si calcolano con `layout()`, non si salvano.
- Le modifiche al trenino passano da `change()`, che gestisce annulla, salvataggio e disegno.
- Se cambia il formato dati: aumentare `v`, scrivere una migrazione deterministica (due dispositivi devono ottenere lo stesso risultato) e una prova.
- Mai mettere il client secret di Google nel progetto.

## Decisioni

| Data | Tema | Decisione |
|---|---|---|
| 2026-12-26 | Uso | Prima di tutto smartphone. Solo tema chiaro, grafica moderna |
| 2026-12-26 | Struttura | Sezione → Chorus o frasi sciolte → frasi. Chorus AABA o Blues |
| 2026-12-26 | Trenino | Un vagone per frase, pezzi larghi quanto i tempi. Sul telefono 16 tempi per riga, così anche 2 tempi si toccano; 32 sugli schermi larghi |
| 2026-12-26 | Passi fermi | Togliere un passo lascia un buco evidenziato in quel punto; le altre frasi non si muovono. "Compatta" porta i buchi in fondo alla frase |
| 2026-12-26 | Sforamento | Permesso e segnalato. Se la frase dopo è occupata si segnala "di troppo", senza spostare nulla |
| 2026-12-26 | Inserimento | In fondo, nel buco toccato, oppure prima o dopo il passo toccato. I passi seguenti della stessa frase slittano, i buchi assorbono |
| 2026-12-26 | Spostamento | Frecce: scambio col vicino o scorrimento nel buco. Trascinamento (pressione lunga col dito): su un buco o tra due passi. Cambiano solo le frasi coinvolte |
| 2026-12-26 | Prossimo | Foglio in basso con chip ordinati: chiude, ci sta, sfora. Filtro per categoria. Chi non si collega sta dietro "Mostra altri". Si controlla anche il passo dopo |
| 2026-12-26 | Sequenza piena | "Prossimo" propone di aggiungere un Chorus o una frase |
| 2026-12-26 | Durata | Modificabile sul passo e nella singola sequenza. Senza durata: 8 tempi provvisori con "?" |
| 2026-12-26 | Posizione | Attraverso un buco resta quella del passo prima |
| 2026-12-26 | Blocchi | Collegati: una modifica vale ovunque. "Separa" li trasforma in passi singoli. Un blocco non contiene blocchi |
| 2026-12-26 | Categorie | Una per passo. Si parte da Passi base e Break, se ne possono creare altre. Si eliminano solo se vuote; le due iniziali si rinominano soltanto |
| 2026-12-26 | Passi di default | Nell'app. Su Drive va solo la versione modificata, con "Ripristina originale". Non si eliminano |
| 2026-12-26 | Drive | Un solo file JSON. Per ogni elemento vince la modifica più recente |
| 2026-12-26 | Recap | Sotto il trenino, richiudibile, con frasi, Chorus, sezioni, break, buchi e sovrapposizioni |
| 2026-12-26 | Brano | Titolo, link e BPM per sequenza, con durata indicativa |
| 2026-12-26 | Ripasso | Sola lettura, caratteri grandi, schermo acceso |
| 2026-12-26 | Blocchi nel trenino | Dentro il blocco si vedono i suoi passi, con durata e colore della categoria |
| 2026-12-26 | Video | Link YouTube facoltativo sul passo (`video`). Si apre nella scheda, sotto la spiegazione, e si carica solo al tocco |
| 2026-12-26 | Offline | Prima la rete, poi la copia salvata |
