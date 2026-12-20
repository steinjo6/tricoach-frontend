import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_GPX_BYTES, checkGpxXml, summarizeGpx, validateGpxFile } from './gpx.js';

describe('GPX validation', () => {
	test('accepts a well-formed GPX document', () => {
		const xml = '<?xml version="1.0"?><gpx version="1.1"><trk><trkseg><trkpt lat="1" lon="2"><ele>10</ele></trkpt></trkseg></trk></gpx>';
		assert.equal(checkGpxXml(xml), null);
		assert.equal(checkGpxXml('<gpx/>'), null);
	});

	test('rejects broken XML, wrong root elements and empty files', () => {
		assert.match(checkGpxXml('<gpx><trk></gpx>'), /fehlerhaftes XML/);
		assert.match(checkGpxXml('<gpx><trk>'), /fehlerhaftes XML/);
		assert.match(checkGpxXml('not xml at all'), /fehlerhaftes XML/);
		assert.match(checkGpxXml('<gpx></gpx><gpx></gpx>'), /fehlerhaftes XML/);
		assert.match(checkGpxXml('<html><body></body></html>'), /Wurzelelement <gpx>/);
		assert.match(checkGpxXml('   '), /leer/);
	});

	test('rejects DOCTYPE declarations like the backend parser', () => {
		assert.match(checkGpxXml('<!DOCTYPE gpx [<!ENTITY x "y">]><gpx/>'), /DOCTYPE/);
	});

	test('validates file name, type and size', () => {
		assert.equal(validateGpxFile({ name: 'run.GPX', size: 100, type: '' }), null);
		assert.match(validateGpxFile({ name: 'photo.png', size: 100, type: 'image/png' }), /Falsche Datei/);
		assert.match(validateGpxFile({ name: 'run.gpx', size: 0 }), /leer/);
		assert.match(validateGpxFile({ name: 'run.gpx', size: MAX_GPX_BYTES + 1 }), /zu gross/);
		assert.match(validateGpxFile(null), /auswählen/);
	});

	test('summarises distance, duration and start date of a track for spontaneous uploads', () => {
		const xml =
			'<gpx><trk><trkseg>' +
			'<trkpt lat="47.0000" lon="8.0000"><time>2026-06-18T06:00:00Z</time></trkpt>' +
			'<trkpt lat="47.0090" lon="8.0000"><time>2026-06-18T06:05:00Z</time></trkpt>' +
			'<trkpt lat="47.0180" lon="8.0000"><time>2026-06-18T06:10:00Z</time></trkpt>' +
			'</trkseg></trk></gpx>';
		const summary = summarizeGpx(xml);
		assert.equal(summary.pointCount, 3);
		assert.equal(summary.durationMinutes, 10);
		assert.equal(summary.startDate, '2026-06-18');
		assert.ok(summary.distanceKm > 1.9 && summary.distanceKm < 2.1, `distance was ${summary.distanceKm}`);
	});

	test('returns no duration for tracks without timestamps and tolerates empty input', () => {
		const summary = summarizeGpx('<gpx><trk><trkseg><trkpt lat="1" lon="2"/><trkpt lat="1.01" lon="2"/></trkseg></trk></gpx>');
		assert.equal(summary.durationMinutes, null);
		assert.equal(summary.startDate, null);
		assert.ok(summary.distanceKm > 0);
		assert.deepEqual(summarizeGpx(''), { distanceKm: 0, durationMinutes: null, startDate: null, pointCount: 0 });
	});
});
