import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Conversation, ConversationMessage } from './chat-ai.interface';
import { ChatPageComponent } from './chat-page.component';
import { ConversationService } from './conversation.service';
import {
	chatAiTestProviders,
	conversation,
	expectNoA11yViolations,
	message,
	PROFILE,
	settle,
	typeInto,
} from './testing/chat-ai.testing';

/** A ConversationService stand-in that keeps one conversation in memory. */
function fakeService() {
	let onConversation: (item: Conversation) => void = () => undefined;
	let onMessages: (items: ConversationMessage[]) => void = () => undefined;
	let current = conversation();
	const messages: ConversationMessage[] = [];
	const service = {
		initialProfiles: [PROFILE],
		open: vi.fn(async () => current),
		profile: vi.fn(async () => PROFILE),
		markRead: vi.fn(async () => undefined),
		watchConversation: vi.fn(async (_id: string, next: (item: Conversation) => void) => {
			onConversation = next;
			next(current);
			return () => undefined;
		}),
		watchMessages: vi.fn(async (_id: string, next: (items: ConversationMessage[]) => void) => {
			onMessages = next;
			next([...messages]);
			return () => undefined;
		}),
		sendUser: vi.fn(async (_id: string, messageId: string, text: string) => {
			messages.push({ ...message(messageId, 'user', text) });
			current = {
				...current,
				lastSender: 'user',
				lastMessageId: messageId,
				pendingMessageId: messageId,
			};
			onConversation(current);
			onMessages([...messages]);
			return true;
		}),
		respond: vi.fn(async (): Promise<ConversationMessage | null> => {
			const reply = message('ai_reply', 'ai', 'We are free to use.');
			messages.push(reply);
			current = { ...current, lastSender: 'ai', pendingMessageId: null };
			onConversation(current);
			onMessages([...messages]);
			return reply;
		}),
	};
	return service;
}

describe('ChatPageComponent', () => {
	let service: ReturnType<typeof fakeService>;

	beforeEach(() => {
		service = fakeService();
		TestBed.configureTestingModule({
			providers: [
				...chatAiTestProviders(),
				{ provide: ConversationService, useValue: service },
			],
		});
	});
	afterEach(() => document.body.replaceChildren());

	async function render() {
		const fixture = TestBed.createComponent(ChatPageComponent);
		fixture.componentRef.setInput('profileId', 'ada');
		document.body.appendChild(fixture.nativeElement);
		await settle();
		return fixture.nativeElement as HTMLElement;
	}

	it('shows the persona as the page heading, with a keyboard-reachable list of responsibilities', async () => {
		const root = await render();

		expect(root.querySelector('h1')?.textContent).toContain('Ada');
		expect(root.textContent).toContain('Co-founder');
		expect(root.querySelector('details summary')?.textContent).toContain('Responsibilities');
		expect(service.open).toHaveBeenCalledWith('ada');
		await expectNoA11yViolations(root);
	});

	it('sends a message with Enter and shows the AI reply', async () => {
		const root = await render();
		const input = root.querySelector('textarea')!;

		typeInto(input, 'Is it free?');
		input.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
		);
		await settle();

		expect(service.sendUser).toHaveBeenCalledWith('u1_ada', expect.any(String), 'Is it free?');
		expect(service.respond).toHaveBeenCalledWith('u1_ada');
		expect(root.textContent).toContain('We are free to use.');
	});

	it('offers a named Retry reply button when the AI fails, which asks again', async () => {
		service.respond.mockRejectedValueOnce(new Error('quota'));
		const root = await render();
		const input = root.querySelector('textarea')!;

		typeInto(input, 'Hello');
		input.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
		);
		await settle();

		const alert = root.querySelector('[role="alert"]')!;
		expect(alert.textContent).toContain('Could not get a reply');
		alert.querySelector('button')!.click();
		await settle();

		expect(service.respond).toHaveBeenCalledTimes(2);
		expect(root.textContent).toContain('We are free to use.');
		await expectNoA11yViolations(root);
	});
});
