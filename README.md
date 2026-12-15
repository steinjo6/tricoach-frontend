# TriCoach Frontend

Frontend für die TriCoach-Plattform mit Svelte 5 und SvelteKit. Voraussetzung: Node.js ab 22.17 und npm.

## Einrichtung

```bash
npm install
cp .env.example .env   # Werte anpassen, .env niemals committen
npm run dev
```

Build und Start (wie in Produktion):

```bash
npm run build
node build
```

## Konfiguration

| Variable          | Verwendung                                  | Lokal (`.env`) | Deployment                                |
| ----------------- | ------------------------------------------- | -------------- | ----------------------------------------- |
| `API_BASE_URL`    | URL des Backends (Chat-Proxy, Dockerfile setzt auch `PUBLIC_API_BASE_URL`) | ja | GitHub-Secret `API_BASE_URL` (Build-Arg)    |
| `AUTH0_DOMAIN`    | Auth0-Tenant (Login, Signup, Logout)        | ja             | GitHub-Secret `AUTH0_DOMAIN` (Build-Arg)    |
| `AUTH0_CLIENT_ID` | Auth0-Application (Login, Signup, Logout)   | ja             | GitHub-Secret `AUTH0_CLIENT_ID` (Build-Arg) |

Weitere GitHub-Secrets für das Deployment: `AZURE_WEBAPP_NAME`, `AZURE_WEBAPP_PUBLISH_PROFILE`.
Secrets, Passwörter und Test-Logins gehören nicht ins Repository (`.env` ist per `.gitignore` ausgeschlossen).

## Deployment

Der Workflow [`.github/workflows/azure-container-webapp.yml`](.github/workflows/azure-container-webapp.yml) baut das Docker-Image, pusht es nach GHCR und deployt auf Azure App Service.
Er läuft bei Push auf `main` und kann manuell ausgelöst werden: GitHub → *Actions* → *Deploy Frontend to Azure App Service* → *Run workflow* (`workflow_dispatch`).
Nach Änderungen an den Secrets muss der Workflow neu ausgelöst werden, da die Werte beim Build eingebunden werden.

## Vorgehen

- Arbeitsbasis: `git switch main && git pull`, danach pro Arbeitspaket ein eigener Branch.
- Branch-Konvention: `<issue-nummer>-<slug>` (z. B. `11-setup-and-azure-live-check-fe`).
- Änderungen laufen über Pull Requests nach `main`; Branches werden nach dem Merge **nicht gelöscht**.
- Vor einem PR: `git status` prüfen (keine `.env`, keine Credentials, kein `__MACOSX/`) und `npm run build` ausführen.

## Smoke-Test-Protokoll (Live-Check Azure)

Ablauf je Rolle: Login → Dashboard → Workout anlegen → GPX-Upload → Chat.
Zugangsdaten der Test-User (`admin`, `coach`, `athlete`) werden nur in Moodle hinterlegt, nicht hier.

| Datum | Rolle   | Login | Dashboard | Workout anlegen | GPX-Upload | Chat | Ergebnis |
| ----- | ------- | ----- | --------- | --------------- | ---------- | ---- | -------- |
|       | admin   |       |           |                 |            |      |          |
|       | coach   |       |           |                 |            |      |          |
|       | athlete |       |           |                 |            |      |          |

Deployment-Run (grün): https://github.com/steinjo6/tricoach-frontend/actions/runs/49626351091 (15.12.2026)