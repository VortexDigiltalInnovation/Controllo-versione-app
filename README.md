# PWA Control Center v22

Novita:
- Confronto versione nel repository vs versione pubblicata online (avviso "Deploy non aggiornato").
- Stato dell'ultimo build GitHub Pages (OK / in corso / fallito).
- Controllo salute: sito raggiungibile, manifest.json e sw.js presenti.
- Cache dei risultati: apertura istantanea, aggiornamento in background.
- Badge "era vX" quando una versione cambia rispetto all'ultima visita.
- Ordinamento (aggiornamento, nome, problemi) e filtro "Solo con problemi".
- Pulsante "Pulisci cache" (rimuove service worker e cache e ricarica).

Installazione: sostituisci index.html, manifest.json, sw.js, icon.svg e ripubblica GitHub Pages.
Nota: nella tua dashboard puoi aprire il pulsante 🔍 per vedere i log di ogni app.

## v22
- Nuovo logo (dashboard con segni di spunta e radar) in SVG e PNG 192/512/maskable.
- Versione dell'app mostrata accanto al logo, letta dalla costante APP_VERSION in index.html.

## v23
- Indicatore limite API GitHub (rimanenti/limite).
- Banner offline con data dei dati salvati.
- Regola versione per app (file + variabile) con icona ⚙️ nella card.

## v24
- Pulsante 📦 ZIP su ogni card: scarica l'intera repository (branch predefinito) in un file ZIP.
- Per repository private serve un token con lettura Contents; per le pubbliche c'e un fallback al link ZIP di GitHub.

## v25
- Preferiti (stella, fissati in alto, filtro e scorciatoia Android), note per app, condivisione/copia link.
- Selezione multipla e ZIP unico con le repository scelte; ZIP singolo per card.
- Backup/ripristino impostazioni in JSON (versioni manuali, regole, note, preferiti; il token NON e incluso).
- Pulsante ↻ per aggiornare una sola app.
- Messaggi di errore con spiegazione e soluzione.
- Accessibilita: pulsanti da 44px, focus evidente, testo grande (A+).
- Codice diviso in index.html, style.css, utils.js, app.js; test in tests.html (apri /tests.html).
- Scorciatoie Android: tieni premuta l'icona della PWA.

## v26
- Logo su ogni app: letto in automatico dal manifest (icona vicina a 192px) o dai tag icon/apple-touch-icon; se manca o non carica compare una lettera colorata. Puoi anche scegliere un tuo logo (🖼️ Logo), salvato nel browser e incluso nel backup.
- ⬆️ ZIP: carica un tuo file ZIP nella repository. Vedi anteprima dei file, puoi togliere la cartella radice, scegliere la cartella di destinazione e il messaggio del commit. Viene creato un unico commit sul branch predefinito (sovrascrive file con lo stesso percorso, non elimina nulla). Serve token con Contents: Read and write.
- Limiti: ZIP fino a 60 MB e 500 file, senza password e senza ZIP64.
