import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Conversation } from './chat-ai.interface';
import { ConversationService } from './conversation.service';
import { ConversationsPageComponent } from './conversations-page.component';
import {
	chatAiTestProviders,
	conversation,
	expectNoA11yViolations,
	message,
	PROFILE,
	settle,
} from './testing/chat-ai.testing';

describe('ConversationsPageComponent', () => {
	const items: Conversation[] = [
		conversation({ id: 'a', userName: 'Olena', lastMessage: 'Thanks', status: 'ai' }),
		conversation({
			id: 'b',
			userName: 'Taras',
			lastMessage: 'I need a person',
			status: 'pending',
			unreadForAdmin: 2,
		}),
	];
	let service: Record<string, ReturnType<typeof vi.fn> | unknown>;

	beforeEach(() => {
		service = {
			initialProfiles: [PROFILE],
			watchConversations: vi.fn(
				async (_all: boolean, next: (list: Conversation[]) => void) => (
					next(items),
					() => undefined
				),
			),
			watchProfiles: vi.fn(
				async (next: (list: unknown[]) => void) => (next([PROFILE]), () => undefined),
			),
			watchMessages: vi.fn(
				async (_id: string, next: (list: unknown[]) => void) => (
					next([message('m1', 'user', 'I need a person')]),
					() => undefined
				),
			),
			markRead: vi.fn(async () => undefined),
			setStatus: vi.fn(async () => undefined),
			sendHuman: vi.fn(async () => undefined),
		};
		TestBed.configureTestingModule({
			providers: [
				...chatAiTestProviders(),
				{ provide: ConversationService, useValue: service },
			],
		});
	});
	afterEach(() => document.body.replaceChildren());

	async function render() {
		const fixture = TestBed.createComponent(ConversationsPageComponent);
		document.body.appendChild(fixture.nativeElement);
		await settle();
		return fixture.nativeElement as HTMLElement;
	}

	const buttons = (root: HTMLElement) => [
		...root.querySelectorAll<HTMLButtonElement>('.nca-inbox__item'),
	];

	it('labels the filters and lists conversations that need a person first, as toggle buttons', async () => {
		const root = await render();
		const selects = [...root.querySelectorAll('select')];

		expect(
			selects.map(select => select.closest('label')?.querySelector('span')?.textContent),
		).toEqual(['Profile', 'Status']);
		expect(buttons(root).map(button => button.textContent)).toEqual([
			expect.stringContaining('Taras'),
			expect.stringContaining('Olena'),
		]);
		expect(buttons(root).every(button => button.getAttribute('aria-pressed') === 'false')).toBe(
			true,
		);
		await expectNoA11yViolations(root);
	});

	it('opens a conversation, marks it read, and lets the team take it over', async () => {
		const root = await render();

		buttons(root)[0].click();
		await settle();

		expect(buttons(root)[0].getAttribute('aria-pressed')).toBe('true');
		expect(service['markRead']).toHaveBeenCalledWith('b', true);
		expect(root.querySelector('h2')?.textContent).toContain('Taras');
		expect(root.querySelector('.nca-inbox__back')?.textContent).toContain(
			'Back to conversations',
		);

		[...root.querySelectorAll('button')]
			.find(button => button.textContent?.includes('Take over'))!
			.click();
		await settle();

		expect(service['setStatus']).toHaveBeenCalledWith('b', 'human');
		await expectNoA11yViolations(root);
	});

	it('filters by status', async () => {
		const root = await render();
		const status = root.querySelectorAll('select')[1];

		status.value = 'ai';
		status.dispatchEvent(new Event('input'));
		status.dispatchEvent(new Event('change'));
		await settle();

		expect(buttons(root).map(button => button.textContent)).toEqual([
			expect.stringContaining('Olena'),
		]);
	});
});
