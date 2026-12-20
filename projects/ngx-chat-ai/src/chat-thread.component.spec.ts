import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConversationMessage } from './chat-ai.interface';
import { ChatThreadComponent } from './chat-thread.component';
import {
	chatAiTestProviders,
	expectNoA11yViolations,
	message,
	settle,
	typeInto,
} from './testing/chat-ai.testing';

@Component({
	imports: [ChatThreadComponent],
	template: `<ngx-chat-ai-thread
		conversationId="c1"
		[messages]="messages()"
		[administrator]="administrator()"
		[typingName]="typingName()"
		[sendMessage]="send"
	/>`,
})
class HostComponent {
	readonly messages = signal<ConversationMessage[]>([
		message('m1', 'user', 'Hi'),
		message('m2', 'ai', 'Hello!'),
	]);
	readonly administrator = signal(false);
	readonly typingName = signal<string | null>(null);
	send = vi.fn(async (_id: string, _text: string) => undefined);
}

describe('ChatThreadComponent', () => {
	beforeEach(() => TestBed.configureTestingModule({ providers: chatAiTestProviders() }));
	afterEach(() => document.body.replaceChildren());

	async function render() {
		const fixture = TestBed.createComponent(HostComponent);
		document.body.appendChild(fixture.nativeElement);
		await settle();
		const root = fixture.nativeElement as HTMLElement;
		return {
			host: fixture.componentInstance,
			root,
			input: root.querySelector('textarea')!,
			send: root.querySelector<HTMLButtonElement>('button[type="submit"]')!,
		};
	}

	const enter = (target: Element, init: KeyboardEventInit = {}) =>
		target.dispatchEvent(
			new KeyboardEvent('keydown', {
				key: 'Enter',
				bubbles: true,
				cancelable: true,
				...init,
			}),
		);

	it('names the transcript, the message field and the icon-only send button', async () => {
		const { root, input, send } = await render();

		expect(
			root.querySelector('[aria-label="Conversation messages"]')?.getAttribute('tabindex'),
		).toBe('0');
		expect(root.querySelector(`label[for="${input.id}"]`)?.textContent).toContain(
			'Write a message',
		);
		expect(send.textContent).toContain('Send message');
		expect(root.querySelector('ol')?.getAttribute('aria-live')).toBe('polite');
		expect(root.textContent).toContain('AI-generated reply');
		await expectNoA11yViolations(root);
	});

	it('disables Send until there is text, and sends with Enter', async () => {
		const { host, input, send } = await render();

		expect(send.disabled).toBe(true);
		typeInto(input, '  Any discounts?  ');
		await settle();
		expect(send.disabled).toBe(false);

		enter(input);
		await settle();

		expect(host.send).toHaveBeenCalledWith(expect.any(String), 'Any discounts?');
		expect(input.value).toBe('');
	});

	it('keeps typing on Shift+Enter and while an IME is composing', async () => {
		const { host, input } = await render();

		typeInto(input, 'Line one');
		enter(input, { shiftKey: true });
		enter(input, { isComposing: true });
		await settle();

		expect(host.send).not.toHaveBeenCalled();
	});

	it('shows a failed message with a Retry button that sends it again', async () => {
		const { host, root, input } = await render();
		host.send.mockRejectedValueOnce(new Error('offline'));

		typeInto(input, 'Hello?');
		enter(input);
		await settle();

		expect(root.textContent).toContain('Not sent');
		const retry = [...root.querySelectorAll('button')].find(button =>
			button.textContent?.includes('Retry'),
		)!;
		retry.click();
		await settle();

		expect(host.send).toHaveBeenCalledTimes(2);
		expect(root.textContent).not.toContain('Not sent');
	});

	it('announces typing as a status and labels every sender for the team', async () => {
		const { host, root } = await render();

		host.typingName.set('Ada');
		host.administrator.set(true);
		await settle();

		expect(root.querySelector('[role="status"]')?.textContent).toContain('Ada is typing');
		expect(root.textContent).toContain('User');
		expect(root.textContent).toContain('AI assistant');
		await expectNoA11yViolations(root);
	});
});
