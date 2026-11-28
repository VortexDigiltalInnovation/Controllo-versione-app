# PWA Control Center

Dashboard installabile (PWA) per monitorare in tempo reale tutte le tue applicazioni pubblicate su GitHub Pages.

## Funzionalità
- **Rilevamento automatico delle app:** individua tutte le repository del tuo account con GitHub Pages attivo.
- **Lettura universale della versione:** controlla in sequenza `version.json`, `manifest.webmanifest`, `manifest.json`, GitHub Releases, `package.json`, `sw.js` e il testo HTML pubblicato.
- **Stato deploy:** mostra l'esito dell'ultima GitHub Action di pubblicazione.
- **Installabile come app:** supporta l'installazione su smartphone e desktop.

## Come pubblicarla
1. Crea una nuova repository su GitHub (es. `pwa-dashboard`).
2. Carica tutti i file contenuti in questo archivio (`index.html`, `manifest.json`, `sw.js`, `icon.svg`, `README.md`).
3. Vai su **Settings -> Pages**, seleziona il branch `main` e clicca **Save**.
4. Apri l'URL generato, inserisci il tuo **Username GitHub** e clicca **Salva e Aggiorna**.
