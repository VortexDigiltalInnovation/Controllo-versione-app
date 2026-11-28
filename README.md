# PWA Control Center v16

Dashboard per monitorare e avviare tutte le tue PWA pubblicate su GitHub Pages.

## Installazione
1. Carica `index.html`, `manifest.json`, `sw.js`, `icon.svg` nella repository della dashboard.
2. Attiva GitHub Pages in Settings -> Pages.
3. Apri la dashboard, inserisci username o organizzazione (token facoltativo, per repo private) e premi Salva.

## Novita v16
- Paginazione repository (fino a 300), supporto organizzazioni.
- Rilevamento versione piu preciso (version.json, manifest, sw.js, release, file).
- Escaping HTML, token solo in sessionStorage.
- Caricamento parallelo, service worker con fallback offline.

Suggerimento: aggiungi `version.json` ({"version":"1.0"}) in ogni PWA per una lettura sempre affidabile.
