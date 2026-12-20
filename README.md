# TriCoach Frontend

Frontend für die TriCoach-Plattform mit Svelte 5 und SvelteKit. Voraussetzung: Node.js ab 22.17 und npm.

> **Hauptdokumentation:** Anforderungen, Boards, Architektur, API und Backend-Betrieb stehen im Repository
> [`steinjo6/tricoach`](https://github.com/steinjo6/tricoach#readme) (README, `doc/`). Dieses README beschreibt nur das Frontend.

## Funktionsumfang

| Route | Inhalt |
| ----- | ------ |
| `/login`, `/signup` | Marken-Karte mit Logo, Rollenwahl (Coach/Athlet) mit unverbindlichen Richtpreisen (CHF 7.99 / 18.99 pro Monat, keine Zahlung); Vor- und Nachname sind Pflicht (Client + Server) |
| `/dashboard` | KPIs, Wochenansicht und **grosser Monatskalender**; offene Einheiten öffnen den GPX-Upload, spontane Einheiten werden direkt per GPX erstellt; Zielwettkämpfe werden in einem Dashboard-Modal verwaltet |
| `/workouts` | Kartenliste ohne technische IDs/Enums; standardmässig die nächste offene Einheit, Verlauf einklappbar; Detail-Modal und **Performance Board** (CTL/ATL/TSB, Puls-/Intensitätstrend) |
| `/coaching` | Anfragen in beide Richtungen, Coach-Code/Einladungslink, Wochen-Summary und Messenger über den Backend-Nachrichten-Endpunkt |
| `/proposals` | KI-Vorschläge (Adaptation Proposals) prüfen; Ziel der Deep-Links aus dem KI-Chat |
| `/chat` | KI-Chat ohne statische Prompt-Chips; KI-Einheitenvorschläge direkt erstellen, Retry mit Backoff und einklappbare «Technische Details» |
| `/account` | Vorname, Nachname, Anzeigename, Sprache, E-Mail, Rolle; Avatar (Emoji oder Profilbild), Auth0-Status, Einheiten/Zeitzone, Abmelden |

Fehlerbehandlung: Backend-Fehler werden als `ProblemDetail` (RFC 9457) ausgelesen und in Deutsch angezeigt (`401`/`403`/`404`/`409`/`500`/`503`);
Formulare sind gegen Doppel-Absenden geschützt, Rollen- und Scope-Prüfungen laufen in den Server-Actions (das Backend prüft zusätzlich).
GPX-Dateien werden vor dem Upload auf Dateityp, Grösse (max. 15 MB, passend zu `spring.servlet.multipart.max-file-size` und `BODY_SIZE_LIMIT`) und wohlgeformtes XML geprüft.

### Bewusster Scope-Cut: Mehrsprachigkeit

Die Oberfläche ist durchgängig **Deutsch**. Ein i18n-Umbau oder Sprachumschalter wurde bewusst nicht umgesetzt: Mehrsprachigkeit gehört weder zu den
Mindestanforderungen noch zur Liste der optionalen Anforderungen in `PROJECT_GOALS.md`. Sie ist ein optionaler Nicht-Blocker für die Abgabe.

### Backend-Abhängigkeiten und Einschränkungen

- **Athlet → Coach-Anfragen:** `POST /api/coaching/requests` ist im Backend Coaches vorbehalten (`403`). Das Frontend sendet die Gegenrichtung bereits
  (`coachEmail`, `direction: ATHLETE_TO_COACH`) und zeigt die Antwort des Servers; solange das Backend sie nicht unterstützt, erscheint die `403`-Meldung.
- **Spontane Einheiten:** Das Backend verarbeitet die Datei direkt über `POST /api/workout/me/gpx` (Multipart `file`, optional `sportType`) und erstellt daraus eine absolvierte Einheit. Geplante Einheiten werden über `POST /api/workout/{id}/gpx` abgeschlossen; ohne erfolgreich ausgewertete GPX-Datei ist kein Abschluss möglich.
- **Profil:** Anzeigename, Sprache und Emoji werden über `GET/PUT /api/users/me/preferences` gespeichert. Das Profilbild liegt nur im `localStorage` des Browsers.
- **Messenger:** Nachrichten werden über `GET/POST /api/coaching/requests/{requestId}/messages` übertragen. Ist der Endpunkt nicht verfügbar, zeigt das Frontend einen klaren Wiederholen-Zustand statt lokaler Schein-Speicherung.
- **Performance Board:** CTL/ATL/TSB werden im Frontend aus absolvierter Dauer und GPX-Puls (sonst RPE) geschätzt; es ist kein medizinischer Wert. Für den Puls-Trend werden mindestens zwei Einheiten mit Pulsdaten benötigt.
- **KI-Chat:** Verfügbarkeit hängt von der Azure-/KI-Gateway-Konfiguration des Backends ab; Ausfälle werden als `503` mit technischen Details angezeigt.
- **Demo-Banner:** Accounts mit `demo` in der E-Mail, dem Claim `demo: true` oder einer reservierten Testdomain (`@example.test|com|org`) sehen einen Prüfungshinweis.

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

## Tests

```bash
npm test               # Unit- und Server-Route-Tests (node:test)
npm run test:e2e:mock  # Playwright-Smoke-Suite gegen ein Mock-Backend (tests/e2e/mock-backend.js)
npm run build          # Produktions-Build
```

Die Playwright-Suite startet Mock-Backend (Port 4010) und Dev-Server (Port 4173) selbst und benötigt keine Secrets.
Separate Lint- und Typecheck-Scripts sind in diesem Repository nicht konfiguriert; der Production-Build umfasst die Svelte-/SvelteKit-Compiler-Prüfungen.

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
