export const load = async ({ locals }) => {
	return {
		user: locals.user || {},
		isAuthenticated: locals.isAuthenticated || false,
		isCoach: locals.isCoach || false,
		isAthlete: locals.isAthlete || false
	};
};