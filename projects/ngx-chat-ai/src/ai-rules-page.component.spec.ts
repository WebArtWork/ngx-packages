import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiRulesPageComponent } from './ai-rules-page.component';
import { AiRulesService, type AiRulesState } from './ai-rules.service';
import { ConversationService } from './conversation.service';
import {
	chatAiTestProviders,
	expectNoA11yViolations,
	PROFILE,
	settle,
	typeInto,
} from './testing/chat-ai.testing';

describe('AiRulesPageComponent', () => {
	let rules: {
		watch: ReturnType<typeof vi.fn>;
		saveEnabled: ReturnType<typeof vi.fn>;
		saveRule: ReturnType<typeof vi.fn>;
	};

	beforeEach(() => {
		const state: AiRulesState = {
			enabled: ['disclosure-on-request', 'length-short', 'emoji-none'],
			saved: true,
			rules: [],
			groups: [],
		};
		rules = {
			watch: vi.fn(
				async (next: (value: AiRulesState) => void) => (next(state), () => undefined),
			),
			saveEnabled: vi.fn(async () => undefined),
			saveRule: vi.fn(async () => 'new-rule'),
		};
		TestBed.configureTestingModule({
			providers: [
				...chatAiTestProviders(),
				{ provide: AiRulesService, useValue: rules },
				{
					provide: ConversationService,
					useValue: {
						initialProfiles: [PROFILE],
						watchProfiles: vi.fn(async () => () => undefined),
					},
				},
			],
		});
	});
	afterEach(() => document.body.replaceChildren());

	async function render() {
		const fixture = TestBed.createComponent(AiRulesPageComponent);
		document.body.appendChild(fixture.nativeElement);
		await settle();
		return fixture.nativeElement as HTMLElement;
	}

	const button = (root: Element, text: string) =>
		[...root.querySelectorAll('button')].find(item => item.textContent?.trim() === text);

	it('groups each choice in a named fieldset of radios, with labelled extras and no edit button on the honesty rule', async () => {
		const root = await render();
		const tone = [...root.querySelectorAll('fieldset')].find(
			fieldset => fieldset.querySelector('legend')?.textContent === 'Tone',
		)!;

		expect(tone).toBeTruthy();
		const radios = [...tone.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
		expect(new Set(radios.map(radio => radio.name)).size).toBe(1);
		expect(radios[0].checked).toBe(true); // "No preference"
		for (const radio of radios.slice(1))
			expect(root.querySelector(`label[for="${radio.id}"]`)).toBeTruthy();

		expect(root.querySelector('[aria-label^="Edit Never pretend"]')).toBeNull();
		expect(root.querySelectorAll('button[aria-label^="Edit "]').length).toBeGreaterThan(5);
		await expectNoA11yViolations(root);
	});

	it('keeps a changed choice as a draft until Save, and updates the preview', async () => {
		const root = await render();
		const playful = root.querySelector<HTMLInputElement>('#nca-rule-tone-playful')!;

		expect(button(root, 'Save')).toBeUndefined();
		playful.click();
		await settle();

		expect(root.querySelector('[role="status"]')?.textContent).toContain('unsaved changes');
		expect(root.querySelector('pre')?.textContent).toContain(
			root
				.querySelector('label[for="nca-rule-tone-playful"] .nca-rules__text')!
				.textContent!.trim(),
		);

		button(root, 'Save')!.click();
		await settle();

		expect(rules.saveEnabled).toHaveBeenCalledWith(
			expect.arrayContaining(['tone-playful', 'length-short']),
		);
	});

	it('adds an extra rule through a labelled inline form', async () => {
		const root = await render();

		button(root, 'Add rule')!.click();
		await settle();

		const form = root.querySelector('form')!;
		const fields = [
			...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'),
		];
		expect(fields.every(field => field.closest('label'))).toBe(true);
		const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
		expect(submit.disabled).toBe(true);

		typeInto(form.querySelector('input')!, 'Prices');
		typeInto(form.querySelector('textarea')!, 'Point people to the pricing page.');
		await settle();
		expect(submit.disabled).toBe(false);
		await expectNoA11yViolations(root);

		form.requestSubmit();
		await settle();

		expect(rules.saveRule).toHaveBeenCalledWith({
			id: undefined,
			exists: false,
			title: 'Prices',
			text: 'Point people to the pricing page.',
			group: null,
		});
		expect(root.querySelector('form')).toBeNull();
	});
});
