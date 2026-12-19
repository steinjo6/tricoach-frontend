import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { preventDuplicateSubmit } from './form-submit.js';

function createForm() {
	const button = {
		tagName: 'BUTTON',
		disabled: false,
		textContent: 'Speichern',
		dataset: { loadingText: 'Wird gespeichert...' }
	};
	const formElement = {
		dataset: {},
		attributes: {},
		querySelectorAll: () => [button],
		setAttribute(name, value) {
			this.attributes[name] = value;
		},
		removeAttribute(name) {
			delete this.attributes[name];
		}
	};
	return { formElement, button };
}

describe('preventDuplicateSubmit', () => {
	test('disables the submitter while the enhanced action is pending and restores it afterwards', async () => {
		const { formElement, button } = createForm();
		const finish = preventDuplicateSubmit({ formElement, cancel() {} });
		assert.equal(button.disabled, true);
		assert.equal(button.textContent, 'Wird gespeichert...');
		assert.equal(formElement.attributes['aria-busy'], 'true');

		await finish({ update: async () => {} });
		assert.equal(button.disabled, false);
		assert.equal(button.textContent, 'Speichern');
		assert.equal(formElement.dataset.submitting, undefined);
	});

	test('cancels a second submission while the first is in flight', () => {
		const { formElement } = createForm();
		preventDuplicateSubmit({ formElement, cancel() {} });
		let cancelled = false;
		assert.equal(preventDuplicateSubmit({ formElement, cancel: () => (cancelled = true) }), undefined);
		assert.equal(cancelled, true);
	});
});
