/**
 * Pure helper functions for formatting and calculations
 */

/**
 * Escapes HTML characters to prevent XSS in raw text.
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
	if (!str || typeof str !== 'string') return '';
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#039;');
}

/**
 * Renders Markdown-like syntax to safe HTML.
 * Supports bold, italic, code blocks, inline code, headings (#, ##, ###), lists (* or -), and line breaks.
 * All dynamic content is HTML-escaped first to ensure safety.
 * @param {string} markdown
 * @returns {string}
 */
export function renderMarkdown(markdown) {
	if (!markdown || typeof markdown !== 'string') return '';

	// Extract code blocks to protect them from inline formatting
	const codeBlocks = [];
	let text = markdown.replace(/```([\s\S]*?)```/g, (_, code) => {
		const idx = codeBlocks.length;
		codeBlocks.push(escapeHtml(code.trim()));
		return `@@@CODEBLOCK_${idx}@@@`;
	});

	// Escape standard HTML
	text = escapeHtml(text);

	// Headings
	text = text.replace(/^### (.*$)/gim, '<h5 class="mt-2 mb-1 fw-bold">$1</h5>');
	text = text.replace(/^## (.*$)/gim, '<h4 class="mt-2 mb-1 fw-bold">$1</h4>');
	text = text.replace(/^# (.*$)/gim, '<h3 class="mt-2 mb-1 fw-bold">$1</h3>');

	// Bold and Italic
	text = text.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');
	text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
	text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');

	// Inline code
	text = text.replace(/`([^`]+)`/g, '<code class="px-1 py-0 bg-light text-dark rounded border">$1</code>');

	// Unordered lists (- or *)
	// First convert list items
	text = text.replace(/^\s*[-*]\s+(.*)$/gim, '<li>$1</li>');
	// Group contiguous <li> into <ul>
	text = text.replace(/(<li>[\s\S]*?<\/li>(\s*<li>[\s\S]*?<\/li>)*)/g, '<ul class="mb-2 ps-3">$1</ul>');

	// Paragraphs / line breaks (convert single newlines in text to <br>, double to paragraph spacing)
	// But avoid adding <br> inside <ul> or after headings
	text = text.replace(/\n\n+/g, '<br/><br/>');
	text = text.replace(/([^>\n])\n([^<\n])/g, '$1<br/>$2');

	// Re-insert code blocks
	text = text.replace(/@@@CODEBLOCK_(\d+)@@@/g, (_, idx) => {
		const code = codeBlocks[Number(idx)] || '';
		return `<pre class="bg-light p-2 rounded border my-2 text-dark overflow-auto"><code>${code}</code></pre>`;
	});

	return text;
}

/**
 * Calculates countdown info from an ISO date string (YYYY-MM-DD).
 * @param {string} raceDateStr
 * @param {Date} [referenceDate]
 * @returns {{ days: number | null, text: string, badgeClass: string }}
 */
export function calculateRaceCountdown(raceDateStr, referenceDate = new Date()) {
	if (!raceDateStr) {
		return { days: null, text: 'Kein Datum', badgeClass: 'bg-secondary' };
	}
	const [y, m, d] = raceDateStr.split('-').map(Number);
	if (!y || !m || !d) {
		return { days: null, text: raceDateStr, badgeClass: 'bg-secondary' };
	}

	const today = new Date(referenceDate);
	today.setHours(0, 0, 0, 0);

	const target = new Date(y, m - 1, d);
	target.setHours(0, 0, 0, 0);

	const diffMs = target.getTime() - today.getTime();
	const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

	if (diffDays > 1) {
		return { days: diffDays, text: `noch ${diffDays} Tage`, badgeClass: 'bg-primary' };
	}
	if (diffDays === 1) {
		return { days: 1, text: 'Morgen (1 Tag)', badgeClass: 'bg-warning text-dark' };
	}
	if (diffDays === 0) {
		return { days: 0, text: 'Heute!', badgeClass: 'bg-success' };
	}
	return { days: diffDays, text: `vor ${Math.abs(diffDays)} Tag(en)`, badgeClass: 'bg-secondary' };
}

/**
 * Finds the next upcoming race (closest raceDate >= today, or closest future date).
 * If all races are in the past, returns the most recent one or null.
 * @param {Array<{ id: string, name: string, raceDate: string, distanceType?: string }>} races
 * @param {Date} [referenceDate]
 * @returns {object | null}
 */
export function getNextUpcomingRace(races, referenceDate = new Date()) {
	if (!Array.isArray(races) || races.length === 0) return null;

	const todayStr = referenceDate.toISOString().slice(0, 10);
	const futureRaces = races
		.filter((r) => r?.raceDate && r.raceDate >= todayStr)
		.sort((a, b) => a.raceDate.localeCompare(b.raceDate));

	if (futureRaces.length > 0) {
		return futureRaces[0];
	}

	// Fallback to latest race if all are past
	const sorted = [...races]
		.filter((r) => r?.raceDate)
		.sort((a, b) => b.raceDate.localeCompare(a.raceDate));

	return sorted[0] || null;
}

function formatLocalDate(date) {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

export function getWeekDateRange(referenceDate = new Date(), offsetWeeks = 0) {
	const current = new Date(referenceDate);
	current.setHours(12, 0, 0, 0);
	const dayOfWeek = current.getDay();
	const daysToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
	const fromDate = new Date(current);
	fromDate.setDate(current.getDate() + daysToMonday + offsetWeeks * 7);
	const toDate = new Date(fromDate);
	toDate.setDate(fromDate.getDate() + 6);

	return {
		from: formatLocalDate(fromDate),
		to: formatLocalDate(toDate)
	};
}

/**
 * Groups scheduled workouts by day of the current week (Monday to Sunday).
 * @param {Array<object>} workouts
 * @param {Date} [referenceDate]
 * @returns {Array<{ dayName: string, dateStr: string, formattedDate: string, isToday: boolean, workouts: Array<object> }>}
 */
export function getWorkoutsForWeek(workouts, referenceDate = new Date()) {
	const current = new Date(referenceDate);
	current.setHours(12, 0, 0, 0);

	// Get day of week (0 is Sunday, 1 is Monday ... 6 is Saturday)
	const dayOfWeek = current.getDay();
	// Distance to Monday: if Sunday (0) -> -6, else 1 - dayOfWeek
	const distToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

	const monday = new Date(current);
	monday.setDate(current.getDate() + distToMonday);

	const dayNames = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
	const weekDays = [];
	const todayDateStr = formatLocalDate(current);

	for (let i = 0; i < 7; i++) {
		const d = new Date(monday);
		d.setDate(monday.getDate() + i);
		const dateStr = formatLocalDate(d);
		const isToday = dateStr === todayDateStr;

		const dayWorkouts = Array.isArray(workouts)
			? workouts.filter((w) => w?.scheduledDate === dateStr)
			: [];

		weekDays.push({
			dayName: dayNames[i],
			dateStr,
			formattedDate: `${d.getDate()}.${d.getMonth() + 1}.`,
			isToday,
			workouts: dayWorkouts
		});
	}

	return weekDays;
}
