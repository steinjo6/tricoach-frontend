import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_GPX_BYTES, checkGpxXml, validateGpxFile } from './gpx.js';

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
});
