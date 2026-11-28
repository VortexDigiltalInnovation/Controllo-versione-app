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

## v27
- Vista "Solo icone e versione": griglia compatta con logo, nome e versione. Tocca per aprire l'app; ℹ️ apre i dettagli; marcatori ⭐ preferito, ⚠️ problemi, 🆕 versione cambiata.
- Caricamento ZIP: anteprima con file nuovi/sovrascritti/eliminati, barra di avanzamento, branch di prova opzionale, sincronizzazione completa opzionale (doppia conferma) e pulsante ↩️ per annullare l'ultimo caricamento (solo se il branch non e cambiato).
- Cache locale dei loghi (visibili offline), gruppi di app con filtro, cronologia azioni, promemoria backup dopo 30 giorni, limite 300 MB per lo ZIP multiplo.

## v28
- Aggiornamento intelligente: se una repository non ha nuovi commit (pushed_at invariato) e la cache ha meno di 15 minuti, riusa i dati senza rifare decine di richieste API. "Aggiorna tutto" forza una scansione completa.
- Test dell'interfaccia: `node tests/smoke.js` simula GitHub e verifica rilevamento versione, caricamento ZIP con eliminazioni e annullamento. Test delle funzioni pure: apri tests.html o `node` con tests.js.

## v29
- Pagina 🔌 Connettori (anche via #connettori e scorciatoia Android): collegamento a GitHub con account, tipo di account e token; "Collega e verifica" controlla autenticazione, lettura repository, scrittura indicativa, Pages e limite API. Opzione "Ricorda il token su questo dispositivo" (disattivata di default). "Scollega" rimuove il token.
- Modalità "Solo preferiti": mostra e aggiorna soltanto i preferiti (meno richieste API). "Aggiorna preferiti" rilegge solo quelli.

## v30 - Sicurezza
- All'avvio la dashboard e bloccata: al primo avvio scegli una password (minimo 8 caratteri); il token GitHub esistente viene migrato nel "vault" cifrato e rimosso dal browser in chiaro.
- Cifratura: AES-GCM 256 con chiave casuale (VK); la VK e protetta dalla password (PBKDF2-SHA256, 600.000 iterazioni) e, se attivi la biometria, anche da una chiave derivata con WebAuthn PRF.
- Sblocco biometrico: disponibile solo se il dispositivo supporta l'estensione PRF; altrimenti resta la password.
- Blocco automatico dopo 1/5/15/30 minuti di inattivita o con l'app in background; pulsante "Blocca".
- Tentativi errati: attesa crescente dopo 3 errori (salvata nel browser).
- Backup cifrabile con password. Il token non e mai incluso nei backup.
- Password dimenticata: "Reimposta" cancella il vault (e quindi il token); note, preferiti e loghi restano.
- Limiti: sito statico, quindi la protezione si basa sulla cifratura del token; resta il rischio di codice malevolo se la repository della dashboard venisse compromessa (usa 2FA e nessuna dipendenza esterna).
- Test: `node tests/smoke.js` (flusso completo) e `node tests/security.js` (blocco, tentativi errati, migrazione del token).
