export function preventDuplicateSubmit({ formElement, cancel }) {
	if (formElement.dataset.submitting === 'true') {
		cancel();
		return;
	}

	formElement.dataset.submitting = 'true';
	formElement.setAttribute('aria-busy', 'true');
	const buttons = [...formElement.querySelectorAll('button[type="submit"], input[type="submit"]')];
	const previousButtonState = buttons.map((button) => ({
		button,
		disabled: button.disabled,
		text: button.textContent,
		value: button.value
	}));

	for (const { button } of previousButtonState) {
		button.disabled = true;
		if (button.dataset.loadingText) {
			if (button.tagName === 'INPUT') button.value = button.dataset.loadingText;
			else button.textContent = button.dataset.loadingText;
		}
	}

	return async ({ update }) => {
		try {
			await update();
		} finally {
			delete formElement.dataset.submitting;
			formElement.removeAttribute('aria-busy');
			for (const previous of previousButtonState) {
				previous.button.disabled = previous.disabled;
				if (previous.button.tagName === 'INPUT') previous.button.value = previous.value;
				else previous.button.textContent = previous.text;
			}
		}
	};
}

export function guardedEnhance(onResult, beforeSubmit = () => {}) {
	return (options) => {
		beforeSubmit();
		const finish = preventDuplicateSubmit(options);
		if (!finish) return;
		return async (result) => {
			try {
				await onResult(result);
			} finally {
				await finish({ update: async () => {} });
			}
		};
	};
}
