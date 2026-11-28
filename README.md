# PWA Control Center v17

## Correzione principale
Ora la dashboard interroga anche l'API GitHub Pages (`/repos/{owner}/{repo}/pages`) per ogni repository.
Così rileva siti pubblicati con:
- GitHub Pages standard
- Custom domain
- Repository senza il flag `has_pages`
- Pubblicazione da branch `gh-pages`, `main` o `master`

## Importante
Per usare l'API Pages su repository private serve un GitHub Personal Access Token.
Inseriscilo nel campo Token; resta solo nella sessione del browser.

## Installazione
Carica questi file nella repository della dashboard:
- index.html
- manifest.json
- sw.js
- icon.svg

Poi ripubblica GitHub Pages.
