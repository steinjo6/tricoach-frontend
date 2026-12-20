/**
 * Ob das Dashboard noch komplett leer ist (kein Wettkampf, keine Einheit, keine Kennzahl);
 * dann blendet die Oberfläche einen kompakten Schnellstart ein.
 */
export function isDashboardEmpty({ kpis, races = [], workouts = [] } = {}) {
	return (
		(races?.length ?? 0) === 0 &&
		(workouts?.length ?? 0) === 0 &&
		Number(kpis?.totalWorkouts ?? 0) === 0
	);
}
