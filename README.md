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

Deployment-Run (grün): _Link zum GitHub-Actions-Run eintragen_

## UI-Mockups (01–04) & Abweichungen

Die Benutzeroberfläche wurde an die Mockups 01–04 angeglichen (Dashboard, Workouts / Coach-Planer / Einheit abschliessen, AI Chat). Folgende begründete Abweichungen zum Stand der Mockups bestehen:

1. **Intervallstrukturen (Mockup 03 vs. Domänenmodell):**
   - *Mockup 03:* Zeigt strukturierte Tabellenzeilen/Formularfelder für einzelne Intervallschritte (z. B. Warm-up, Belastung, Pause, Cooldown).
   - *Abweichung / Implementierung:* Das Backend- und Domänenmodell (`Workout`) führt kein eigenständiges Child-Schema für Intervallstrukturen, sondern bildet Einheitsdetails über `title`, `description` (z. B. Strukturvorgabe als Text), `sportType`, `durationMinutes` und `distanceKm` ab.
2. **Schmerzskala / Pain Level (Mockup 02 vs. Domänenmodell):**
   - *Mockup 02:* Referenziert teilweise eine Skala von 1–10.
   - *Abweichung / Implementierung:* Die Schmerzskala (`painLevel`) reicht im Backend und in der UI konsistent von **0 bis 10** (0 = schmerzfrei / keine Schmerzen, 10 = stärkster Schmerz), entsprechend klinischer Standard-NRS (Numerische Ratingskala).
3. **Mental Score (Mockup 02 / CompletedWorkout):**
   - Erfassung der mentalen Verfassung (1–5) beim Abschliessen einer Einheit sowie beim GPX-Upload, konsistent mit dem KPI-Schnittstellenfeld `averageMentalScore` auf dem Dashboard.

## Optionale Anforderungen / Sicherheit

### Authentifizierung & ROPG-Entscheid (Resource Owner Password Credentials)

Die TriCoach-Architektur nutzt zur Benutzeranmeldung den Resource Owner Password Credentials Grant (ROPG) direkt gegen die Auth0-Token-Endpunkte (`/oauth/token` mit `grant_type: password`). Im Rahmen des Security-Reviews wurde bewusst auf einen Umbau auf Auth0 Universal Login (Authorization Code Grant mit PKCE) verzichtet. Die Gründe für diesen Architekturentscheid sind:

1. **Nahtlose User Experience & vorgegebene UI-Mockups:** Die Anwendung bietet ein konsistentes, direkt in das SvelteKit-Frontend integriertes Login- und Registrierungsformular ohne sichtbare Redirect-Kaskaden zu externen Identity-Provider-Domains.
2. **Server-Side Token Handling (BFF-Pattern):** Credentials und empfangene Tokens werden ausschliesslich in SvelteKit-Server-Routen verarbeitet. Die Speicherung erfolgt in `httpOnly`, `sameSite: 'lax'` (und in Produktion `secure`) Cookies, sodass Browser-seitiges JavaScript zu keinem Zeitpunkt Zugriff auf Tokens oder Credentials hat.
3. **Aufwand-Nutzen-Verhältnis im Semesterprojekt-Scope:** Ein Wechsel auf Universal Login würde einen vollständigen Redirect- und Callback-Flow erfordern, ohne für den definierten Einsatzkontext mit Server-Side-Cookies einen zusätzlichen Sicherheitsgewinn zu bieten.
4. **Hardening-Massnahmen:**
   - Entfernung sämtlicher Token-Logs (`id_token`, `access_token`) im Server-Code (Behebung Security-Findings F1, F2, F10).
   - Sanitization von Fehlermeldungen bei fehlgeschlagenen Login- und Signup-Versuchen (kein Durchreichen sensibler Request-Payloaddaten in Fehlermeldungen oder Logs).
   - Zentrale Konfiguration der Backend-Basis-URL über `src/lib/server/config.js` mit strikten Fallbacks.
