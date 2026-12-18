export function json(data, init = {}) {
	return new Response(JSON.stringify(data), {
		status: init.status || 200,
		headers: { 'Content-Type': 'application/json', ...(init.headers || {}) }
	});
}

export function error(status, message) {
	const err = new Error(typeof message === 'object' ? JSON.stringify(message) : message);
	err.status = status;
	err.body = typeof message === 'object' ? message : { message };
	return err;
}

export function fail(status, data) {
	return { status, data, isActionFailure: true };
}

export function redirect(status, location) {
	const err = new Error(`Redirect to ${location}`);
	err.status = status;
	err.location = location;
	throw err;
}
