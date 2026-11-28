# PWA Control Center (v8)

Dashboard installabile per controllare le versioni e avviare tutte le tue PWA pubblicate su GitHub Pages.

## Novità v8
- Lettura diretta dei file `version.json`, `manifest.webmanifest`, `manifest.json`, `package.json`, `sw.js` e `index.html` tramite le API GitHub (`Accept: application/vnd.github.raw+json`), superando i blocchi CORS e leggendo la versione anche dalle repository private.
- Pulsante **Avvia App** sempre disponibile con svuotamento cache automatico.
