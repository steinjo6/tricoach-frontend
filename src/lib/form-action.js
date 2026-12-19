/**
 * Baut eine Form-Action-URL (`?/name`) und behält die aktuellen Query-Parameter (Ansicht, Monat, Filter) bei,
 * damit die URL nach einer erfolgreichen Action nicht auf die Standardansicht zurückspringt.
 * @param {string} name Name der Action
 * @param {URLSearchParams | undefined} searchParams aktuelle Query-Parameter
 * @param {{ drop?: string[] }} [options] Präfixe von Parametern, die nicht übernommen werden (z. B. `draft`)
 */
export function actionUrl(name, searchParams, { drop = [] } = {}) {
	const kept = new URLSearchParams();
	for (const [key, value] of searchParams ?? []) {
		if (key.startsWith('/') || drop.some((prefix) => key.startsWith(prefix))) continue;
		kept.append(key, value);
	}
	const query = kept.toString();
	return `?/${name}${query ? `&${query}` : ''}`;
}
