const STATES = {
	401: { title: 'Nicht angemeldet', hint: 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.', tone: 'warning' },
	403: { title: 'Keine Berechtigung', hint: 'Für diese Ansicht oder Aktion fehlt dir die passende Rolle bzw. Coaching-Verbindung.', tone: 'warning' },
	404: { title: 'Nicht gefunden', hint: 'Der Eintrag existiert nicht (mehr). Bitte Auswahl oder ID prüfen.', tone: 'secondary' },
	409: { title: 'Konflikt', hint: 'Der Zustand lässt diese Aktion nicht zu, z. B. weil bereits eine Verknüpfung oder Antwort existiert.', tone: 'warning' },
	500: { title: 'Serverfehler', hint: 'Auf dem Server ist ein Fehler aufgetreten. Bitte später erneut versuchen.', tone: 'danger' },
	503: { title: 'Dienst nicht erreichbar', hint: 'Das Backend ist momentan nicht erreichbar. Bitte später erneut versuchen.', tone: 'danger' }
};

/** Einheitliche Titel/Hinweise für Fehlerzustände (401/403/404/409/500/503). */
export function describeHttpStatus(status) {
	const code = Number(status);
	if (STATES[code]) return { status: code, ...STATES[code] };
	if (code >= 500) return { status: code, ...STATES[500] };
	if (code >= 400) return { status: code, title: 'Anfrage nicht möglich', hint: 'Bitte Eingaben prüfen und erneut versuchen.', tone: 'warning' };
	return { status: code || null, title: 'Unbekannter Fehler', hint: 'Bitte erneut versuchen.', tone: 'secondary' };
}
