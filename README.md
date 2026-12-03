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

## v30.1 (correzione blocco)
- La schermata di blocco ora ha stili incorporati in index.html: copre sempre la dashboard, anche se style.css e vecchio o in cache. Il contenuto resta nascosto finche non sblocchi.
- Il pulsante mostra gli errori invece di non fare nulla; se manca vault.js lo dice chiaramente.
- Avviso in schermata di blocco se vault.js manca o style.css non e aggiornato; link "Pulisci cache e ricarica".
- File con ?v=30.1 per evitare mix di versioni in cache.

## v31 - Smartphone e Impostazioni
- Barra di navigazione fissa in basso (App, Connettori, Impostazioni) al posto del menu in alto: il pulsante Blocca non esce piu dallo schermo; il lucchetto 🔒 e nell'intestazione.
- Menu Impostazioni: Account GitHub, Sicurezza, Aggiornamento (solo preferiti, aggiorna tutto, pulisci cache), Aspetto (testo grande, vista), Backup e dati (backup, ripristino, cronologia, cancella tutto), Informazioni.
- Schermata principale piu pulita: ricerca, vista icone/completa, pannello "Filtri e azioni" a scomparsa.
- Safe area (notch/barra gesti), campi a 16px (niente zoom su iPhone), bersagli da 44-48px, griglia a una colonna su schermi stretti.
- Collegamenti diretti: #connettori e #impostazioni (anche scorciatoie Android).

## v32
- "⭐ Più usate": le app che apri di piu compaiono in cima (conteggio solo sul dispositivo). Scorciatoia 📌 su ogni scheda: copia/condividi un link `?open=proprietario/app` da aggiungere alla schermata Home (Chrome: ⋮ → Aggiungi a schermata Home) per aprire subito quell'app. Nota: i widget Android veri non sono possibili per una PWA.
- Riepilogo esportabile (Impostazioni → Backup e dati): CSV (separatore ;), Markdown, JSON, con condivisione dal menu del telefono.
- Controllo di integrita (Impostazioni → Integrita file): impronte SHA-256 di index.html, app.js, vault.js, utils.js, style.css, sw.js, salvate al primo avvio e confrontate a ogni sblocco; avviso rosso se cambiano senza cambio di versione, avviso blu se e un aggiornamento da confermare; mostra gli ultimi commit di ogni file.
- Ripresa dei caricamenti ZIP: i file gia caricati (blob) restano memorizzati per 24 ore; riselezionando lo stesso ZIP non vengono rinviati.
- Limiti API: attesa e nuovi tentativi automatici (fino a 90 secondi) su 403/429 con limite raggiunto e su errori 5xx o di rete.
- Test interfaccia sul telefono: apri /uitest.html, sblocca la dashboard nel riquadro e premi "Esegui controlli" (larghezze 320-412 px: nessun scorrimento orizzontale, pulsanti dentro lo schermo, altezza minima, testo >= 16px, navigazione).
- Test Node: `node tests/features.js` (ripresa, limiti, riepilogo, integrita).

## v33
- Rimosso il riquadro blu con i dettagli della versione.
- In Connettori il badge di GitHub va su una riga sotto il titolo, così non schiaccia piu il titolo.
- Biometria: se PRF non e dichiarato o non restituisce la chiave, non si ferma piu subito; attiva lo sblocco rapido con verifica biometrica. La password resta necessaria per modificare la sicurezza.
- Aggiunta diagnostica del biometrico in Impostazioni -> Sicurezza.

## v34
- **Biometrico fix**: lo sblocco rapido (fallback senza PRF) ora funziona correttamente: salva e recupera la chiave di vault, mostra il pulsante di sblocco e richiede la verifica biometrica del dispositivo.
- **Indirizzo Pages**: su ogni card con Pages attivo viene mostrato l'URL di pubblicazione completo con pulsante 📋 Copia.
- **Auto-aggiornamento post-deploy**: dopo il caricamento di uno ZIP sul branch di produzione, l'app attende il completamento del build di GitHub Pages (polling) e aggiorna automaticamente i dati della repository (versione live, stato deploy, problemi).

## v34.1
- Pulsante 📋 accanto al lucchetto 🔒 nell'intestazione: copia l'indirizzo di pubblicazione della dashboard.
