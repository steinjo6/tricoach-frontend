import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { render } from 'svelte/server';
import PerformanceBoard from './PerformanceBoard.svelte';
import WorkoutModal from './WorkoutModal.svelte';
import ChatPage from '../../routes/chat/+page.svelte';

describe('Svelte component empty and entry states', () => {
	test('shows the helpful heart-rate requirement when performance has no entries', () => {
		const { body } = render(PerformanceBoard, {
			props: { performance: { available: true, entryCount: 0, series: [], current: null, trend: { points: [], hasHeartRate: false, heartRatePoints: [] } } }
		});

		assert.match(body, /Noch keine Daten für CTL, ATL und TSB/);
		assert.match(body, /lade mindestens 2 GPX-Dateien mit Pulsdaten hoch/);
	});

	test('opens a planned unit directly on its sole GPX form without a non-GPX completion action', () => {
		const { body } = render(WorkoutModal, {
			props: {
				workout: { id: 'workout-1', title: 'Geplanter Lauf', sportType: 'RUN', scheduledDate: '2026-06-22', workoutState: 'GPX_REQUIRED' },
				caps: { canUploadGpx: true, canEdit: true },
				onclose: () => {}
			}
		});

		assert.match(body, /aria-label="GPX hochladen"/);
		assert.match(body, /aria-selected="true"/);
		assert.equal([...body.matchAll(/<form\b/g)].length, 1);
		assert.doesNotMatch(body, /Abgeschlossen markieren/);
	});

	test('renders the KI chat without the four static prompt chips', () => {
		const { body } = render(ChatPage);
		assert.doesNotMatch(body, /Vorschläge:|Erstelle mir einen Trainingsplan|Passe meine nächste Einheit an|Gib mir eine kurze Übersicht|Welche Athleten betreue ich/);
	});
});
