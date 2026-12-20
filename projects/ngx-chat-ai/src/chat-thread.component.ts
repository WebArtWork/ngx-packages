import { DatePipe } from '@angular/common';
import {
	afterRenderEffect,
	Component,
	computed,
	effect,
	ElementRef,
	input,
	signal,
	viewChild,
	ViewEncapsulation,
} from '@angular/core';
import { form, FormField, maxLength } from '@angular/forms/signals';
import { TranslateDirective } from '@wawjs/ngx-translate';
import type { ConversationMessage, MessageSender } from './chat-ai.interface';
import { NGX_CHAT_AI_BASE_STYLES } from './chat-ai.styles';

interface ThreadMessage {
	id: string;
	sender: MessageSender;
	text: string;
	createdAt: Date | null;
	delivery?: 'sending' | 'sent' | 'failed';
}

/**
 * A conversation's messages with a composer. Messages show at once while they are being saved; a
 * failed one can be sent again. Used by the chat page (visitor side) and the conversations page
 * (team side, `administrator`).
 */
@Component({
	selector: 'ngx-chat-ai-thread',
	imports: [DatePipe, FormField, TranslateDirective],
	encapsulation: ViewEncapsulation.None,
	host: { class: 'nca nca-thread' },
	styles: [
		NGX_CHAT_AI_BASE_STYLES,
		`
			.nca-thread {
				display: flex;
				flex: 1;
				flex-direction: column;
				gap: 0.75rem;
				min-height: 0;
				min-width: 0;
			}
			.nca-thread__transcript {
				flex: 1;
				min-height: 0;
				min-width: 0;
				overflow-y: auto;
				overscroll-behavior: contain;
				border-radius: var(--nca-radius);
				background: var(--nca-bg);
				padding: 0.75rem;
			}
			.nca-thread__empty {
				padding: 1.5rem 0;
				text-align: center;
				color: var(--nca-muted);
			}
			.nca-thread__list {
				display: grid;
				gap: 0.75rem;
			}
			.nca-thread__row {
				display: flex;
			}
			.nca-thread__row--own {
				justify-content: flex-end;
			}
			.nca-thread__bubble {
				max-width: 80%;
				overflow-wrap: anywhere;
				border-radius: 1rem;
				padding: 0.75rem 1rem;
				border: 1px solid var(--nca-border);
				background: var(--nca-surface);
				color: var(--nca-text-strong);
			}
			.nca-thread__row--own .nca-thread__bubble {
				border-color: transparent;
				background: var(--nca-primary);
				color: var(--nca-on-primary);
			}
			.nca-thread__sender {
				margin-bottom: 0.25rem;
				font-size: 0.75rem;
				font-weight: 600;
				opacity: 0.8;
			}
			.nca-thread__text {
				white-space: pre-wrap;
				line-height: 1.5rem;
			}
			.nca-thread__meta {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				justify-content: flex-end;
				gap: 0.5rem;
				margin-top: 0.375rem;
				font-size: 0.75rem;
				opacity: 0.8;
			}
			.nca-thread__retry {
				border: 0;
				background: none;
				color: inherit;
				font: inherit;
				font-weight: 600;
				text-decoration: underline;
				cursor: pointer;
			}
			.nca-thread__typing {
				display: flex;
				align-items: center;
				gap: 0.5rem;
				color: var(--nca-muted);
			}
			.nca-thread__dots {
				display: flex;
				gap: 0.25rem;
				border-radius: 9999px;
				background: var(--nca-surface);
				padding: 0.75rem;
			}
			.nca-thread__dot {
				width: 0.375rem;
				height: 0.375rem;
				border-radius: 9999px;
				background: var(--nca-accent);
				animation: nca-pulse 1.2s infinite;
			}
			.nca-thread__composer {
				display: flex;
				flex-shrink: 0;
				align-items: flex-end;
				gap: 0.5rem;
				padding: 0.375rem;
				border: 1px solid var(--nca-border);
				border-radius: 1.75rem;
				background: var(--nca-surface);
			}
			.nca-thread__input {
				flex: 1;
				min-width: 0;
				min-height: 2.75rem;
				max-height: 8rem;
				resize: none;
				field-sizing: content;
				border: 0;
				outline: none;
				background: transparent;
				padding: 0.625rem 0.75rem;
				font: inherit;
				font-size: 1rem;
				line-height: 1.5rem;
				color: var(--nca-text-strong);
			}
			.nca-thread__input::placeholder {
				color: var(--nca-muted);
			}
			.nca-thread__send {
				display: inline-grid;
				place-items: center;
				flex-shrink: 0;
				width: 2.75rem;
				height: 2.75rem;
				border: 0;
				border-radius: 9999px;
				background: var(--nca-primary);
				color: var(--nca-on-primary);
				cursor: pointer;
			}
			.nca-thread__send:disabled {
				opacity: 0.4;
				cursor: not-allowed;
			}
			@media (min-width: 640px) {
				.nca-thread__transcript {
					padding: 1rem;
				}
			}
		`,
	],
	template: `
		<div
			#transcript
			class="nca-thread__transcript"
			tabindex="0"
			aria-label="Conversation messages"
			(scroll)="onScroll()"
		>
			@if (loading() && displayedMessages().length === 0) {
				<p role="status" class="nca-thread__empty" translate>Loading conversation...</p>
			} @else if (displayedMessages().length === 0) {
				<p class="nca-thread__empty" translate>No messages yet.</p>
			}
			<ol class="nca-thread__list" aria-live="polite">
				@for (message of displayedMessages(); track message.id) {
					<li
						class="nca-thread__row"
						[class.nca-thread__row--own]="message.sender === ownSender()"
					>
						<div class="nca-thread__bubble">
							@if (administrator() || message.sender === 'human') {
								<p class="nca-thread__sender">
									@switch (message.sender) {
										@case ('user') {
											<span translate>User</span>
										}
										@case ('ai') {
											<span translate>AI assistant</span>
										}
										@case ('human') {
											<span translate>Human team</span>
										}
									}
								</p>
							}
							@if (!administrator() && message.sender === 'ai') {
								<span class="nca-sr-only" translate>AI-generated reply</span>
							}
							<p class="nca-thread__text">{{ message.text }}</p>
							<div class="nca-thread__meta">
								@if (message.createdAt) {
									<time [attr.datetime]="message.createdAt.toISOString()">{{
										message.createdAt | date: 'short'
									}}</time>
								}
								@if (message.delivery === 'sending') {
									<span translate>Sending…</span>
								} @else if (message.delivery === 'failed') {
									<span translate>Not sent</span>
									<button
										type="button"
										class="nca-thread__retry"
										[disabled]="sending() || !canSend()"
										(click)="retry(message)"
										translate
									>
										Retry
									</button>
								}
							</div>
						</div>
					</li>
				}
				@if (typingName(); as name) {
					<li class="nca-thread__typing">
						<span class="nca-thread__dots" aria-hidden="true">
							@for (delay of ['0ms', '150ms', '300ms']; track delay) {
								<span
									class="nca-thread__dot"
									[style.animation-delay]="delay"
								></span>
							}
						</span>
						<span
							role="status"
							[translate]="'{{name}} is typing…'"
							[vars]="{ name }"
						></span>
					</li>
				}
			</ol>
		</div>
		<form class="nca-thread__composer" (submit)="$event.preventDefault(); send()">
			<label class="nca-sr-only" [for]="inputId" translate>Write a message</label>
			<textarea
				class="nca-thread__input"
				[id]="inputId"
				[formField]="messageForm.text"
				rows="1"
				[translate]="{ placeholder: 'Write a message' }"
				(keydown.enter)="onEnter($event)"
			></textarea>
			<button
				type="submit"
				class="nca-thread__send"
				[disabled]="
					!canSend() || !draft().text.trim() || draft().text.length > 4000 || sending()
				"
			>
				<span class="nca-sr-only" translate>Send message</span>
				<svg
					width="24"
					height="24"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="M12 19V5M5 12l7-7 7 7" />
				</svg>
			</button>
		</form>
	`,
})
export class ChatThreadComponent {
	readonly conversationId = input.required<string>();
	readonly messages = input.required<ConversationMessage[]>();
	readonly canSend = input(true);
	/** The team's view: own messages are human replies, and every message shows its sender. */
	readonly administrator = input(false);
	readonly loading = input(false);
	/** Shows "<name> is typing…" while set. */
	readonly typingName = input<string | null>(null);
	/** Saves a message; rejects when it could not be sent, so the user can retry. */
	readonly sendMessage = input.required<(id: string, text: string) => Promise<void>>();

	protected readonly inputId = 'nca-draft-' + Math.random().toString(36).slice(2, 9);
	protected readonly draft = signal({ text: '' });
	protected readonly messageForm = form(this.draft, fields => maxLength(fields.text, 4000));
	protected readonly ownSender = computed<MessageSender>(() =>
		this.administrator() ? 'human' : 'user',
	);
	private readonly _localMessages = signal<ThreadMessage[]>([]);
	private readonly _transcript = viewChild<ElementRef<HTMLDivElement>>('transcript');
	private _followLatest = true;

	protected readonly displayedMessages = computed<ThreadMessage[]>(() => {
		const saved = this.messages().map(message => ({
			id: message.id,
			sender: message.sender,
			text: message.text,
			createdAt: message.createdAt?.toDate() ?? null,
		}));
		const ids = new Set(saved.map(message => message.id));
		return [...saved, ...this._localMessages().filter(message => !ids.has(message.id))];
	});
	protected readonly sending = computed(() =>
		this._localMessages().some(message => message.delivery !== 'failed'),
	);

	constructor() {
		effect(() => {
			this.conversationId();
			this.draft.set({ text: '' });
			this._localMessages.set([]);
			this._followLatest = true;
		});
		effect(() => {
			const ids = new Set(this.messages().map(message => message.id));
			this._localMessages.update(messages =>
				messages.filter(message => !ids.has(message.id)),
			);
		});
		afterRenderEffect(() => {
			this.displayedMessages();
			this.typingName();
			const transcript = this._transcript()?.nativeElement;
			if (transcript && this._followLatest) transcript.scrollTop = transcript.scrollHeight;
		});
	}

	protected onScroll() {
		const transcript = this._transcript()?.nativeElement;
		if (transcript) {
			this._followLatest =
				transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 64;
		}
	}

	/** Enter sends; Shift+Enter and IME composition keep typing. */
	protected onEnter(event: Event) {
		const key = event as KeyboardEvent;
		if (key.shiftKey || key.isComposing || key.keyCode === 229) return;
		event.preventDefault();
		this.send();
	}

	protected send() {
		const text = this.draft().text.trim();
		if (!text || text.length > 4000 || this.sending() || !this.canSend()) return;
		const message: ThreadMessage = {
			id: crypto.randomUUID(),
			sender: this.ownSender(),
			text,
			createdAt: new Date(),
			delivery: 'sending',
		};
		this._followLatest = true;
		this._localMessages.update(messages => [...messages, message]);
		this.draft.set({ text: '' });
		void this._persist(message);
	}

	protected retry(message: ThreadMessage) {
		if (!this.canSend() || this.sending()) return;
		this._setDelivery(message.id, 'sending');
		void this._persist(message);
	}

	private async _persist(message: ThreadMessage) {
		const conversationId = this.conversationId();
		try {
			await this.sendMessage()(message.id, message.text);
			if (this.conversationId() === conversationId) this._setDelivery(message.id, 'sent');
		} catch {
			if (this.conversationId() === conversationId) this._setDelivery(message.id, 'failed');
		}
	}

	private _setDelivery(id: string, delivery: ThreadMessage['delivery']) {
		this._localMessages.update(messages =>
			messages.map(message => (message.id === id ? { ...message, delivery } : message)),
		);
	}
}
