import { isPlatformBrowser, NgTemplateOutlet } from '@angular/common';
import {
	Component,
	computed,
	effect,
	inject,
	input,
	PLATFORM_ID,
	signal,
	ViewEncapsulation,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { map } from 'rxjs';
import {
	AI_REPLY_LEASE_MS,
	pendingReplyId,
	type AiProfile,
	type Conversation,
	type ConversationMessage,
} from './chat-ai.interface';
import { NGX_CHAT_AI_BASE_STYLES } from './chat-ai.styles';
import { ChatThreadComponent } from './chat-thread.component';
import { ConversationService } from './conversation.service';

/**
 * A visitor's chat with one persona: the persona card and the conversation. The persona comes from the
 * `profileId` input, else the route's `profileId` parameter or `data.profileId`. Visitors who are not
 * signed in get an anonymous account. Renders in the browser only; give it a height (it fills it).
 */
@Component({
	selector: 'ngx-chat-ai-chat',
	imports: [NgTemplateOutlet, TranslateDirective, ChatThreadComponent],
	encapsulation: ViewEncapsulation.None,
	host: { class: 'nca nca-chat' },
	styles: [
		NGX_CHAT_AI_BASE_STYLES,
		`
			.nca-chat {
				display: grid;
				height: 100%;
				gap: 0.75rem;
				padding: 0.75rem;
				grid-template-rows: auto minmax(0, 1fr);
				max-width: var(--container, 80rem);
				margin: 0 auto;
			}
			.nca-chat__persona {
				max-height: 36dvh;
				overflow-y: auto;
				overscroll-behavior: contain;
				padding: 0.75rem;
			}
			.nca-chat__who {
				display: flex;
				align-items: center;
				gap: 0.75rem;
			}
			.nca-chat__photo {
				width: 3.5rem;
				height: 3.5rem;
				flex-shrink: 0;
				border-radius: 9999px;
				object-fit: cover;
				background: var(--nca-accent-soft);
			}
			.nca-chat__name {
				font-size: 1.125rem;
				font-weight: 600;
				color: var(--nca-text-strong);
			}
			.nca-chat__expertise {
				display: grid;
				gap: 0.5rem;
				padding-left: 1rem;
				list-style: disc;
				line-height: 1.5rem;
			}
			.nca-chat__expertise li::marker {
				color: var(--nca-accent);
			}
			.nca-chat__wide {
				display: none;
				margin-top: 1.25rem;
				padding-top: 1.25rem;
				border-top: 1px solid var(--nca-border);
			}
			.nca-chat__more {
				margin-top: 0.25rem;
			}
			.nca-chat__more summary {
				min-height: 2.75rem;
				padding: 0.75rem 0;
				cursor: pointer;
				font-size: 0.75rem;
				font-weight: 500;
				color: var(--nca-muted);
			}
			.nca-chat__panel {
				display: flex;
				flex-direction: column;
				gap: 0.75rem;
				min-height: 0;
				min-width: 0;
				padding: 0.75rem;
			}
			.nca-chat__notice {
				flex-shrink: 0;
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				gap: 0.5rem;
			}
			.nca-chat__link {
				border: 0;
				background: none;
				padding: 0;
				color: inherit;
				font: inherit;
				font-weight: 600;
				text-decoration: underline;
				cursor: pointer;
			}
			@media (min-width: 640px) {
				.nca-chat {
					padding: 0.75rem 1.5rem;
				}
			}
			@media (min-width: 1024px) {
				.nca-chat {
					gap: 1.5rem;
					padding: 1rem 1.5rem;
					grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
					grid-template-rows: minmax(0, 1fr);
				}
				.nca-chat__persona {
					max-height: 100%;
					align-self: start;
					padding: 1.5rem;
				}
				.nca-chat__photo {
					width: 5rem;
					height: 5rem;
				}
				.nca-chat__name {
					font-size: 1.25rem;
				}
				.nca-chat__wide {
					display: block;
				}
				.nca-chat__more {
					display: none;
				}
				.nca-chat__panel {
					padding: 1rem;
				}
			}
		`,
	],
	template: `
		<aside class="nca-card nca-chat__persona">
			@if (profile(); as persona) {
				<div class="nca-chat__who">
					@if (persona.photo) {
						<img
							class="nca-chat__photo"
							[src]="persona.photo"
							alt=""
							width="80"
							height="80"
						/>
					}
					<div>
						<h1 class="nca-chat__name" [translate]="persona.name">
							{{ persona.name }}
						</h1>
						<p class="nca-muted nca-small" [translate]="role()">{{ role() }}</p>
					</div>
				</div>
				@if (persona.expertise.length) {
					<div class="nca-chat__wide">
						<ng-container [ngTemplateOutlet]="expertise" />
					</div>
					<details class="nca-chat__more">
						<summary translate>Responsibilities</summary>
						<ng-container [ngTemplateOutlet]="expertise" />
					</details>
				}
				<ng-template #expertise>
					<ul class="nca-chat__expertise">
						@for (item of persona.expertise; track item) {
							<li [translate]="item">{{ item }}</li>
						}
					</ul>
				</ng-template>
			} @else {
				<h1 class="nca-chat__name" translate>Chat</h1>
			}
		</aside>
		<div class="nca-card nca-chat__panel">
			@if (failed()) {
				<p role="alert" class="nca-alert" translate>
					Could not load the conversation. Please reopen the chat.
				</p>
			}
			@if (conversation(); as current) {
				@if (replyFailed()) {
					<div role="alert" class="nca-alert nca-chat__notice">
						<span translate>Could not get a reply. Please try again.</span>
						<button
							type="button"
							class="nca-chat__link"
							(click)="retryReply()"
							translate
						>
							Retry reply
						</button>
					</div>
				}
				<ngx-chat-ai-thread
					[conversationId]="current.id"
					[messages]="messages()"
					[canSend]="canSend()"
					[loading]="loading()"
					[typingName]="typing() ? profile()?.name || null : null"
					[sendMessage]="send"
				/>
				@if (current.status === 'closed') {
					<p class="nca-muted" translate>This conversation is closed.</p>
				}
			} @else if (!failed()) {
				<p role="status" class="nca-muted" translate>Loading conversation...</p>
			}
		</div>
	`,
})
export class ChatPageComponent {
	/** The persona to chat with; defaults to the route's `profileId` parameter or data. */
	readonly profileId = input('');

	private readonly _service = inject(ConversationService);
	private readonly _route = inject(ActivatedRoute, { optional: true });
	private readonly _isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
	private readonly _routeProfileId = this._route
		? toSignal(
				this._route.paramMap.pipe(
					map(
						params =>
							params.get('profileId') ||
							this._route?.snapshot.data['profileId'] ||
							'',
					),
				),
				{ initialValue: '' },
			)
		: signal('');
	private readonly _profileId = computed(() => this.profileId() || this._routeProfileId());
	private readonly _awaitingSend = signal<string | null>(null);
	private readonly _savedReply = signal<ConversationMessage | null>(null);
	private readonly _responding = new Set<string>();

	protected readonly profile = signal<AiProfile | null>(null);
	protected readonly role = computed(
		() => this.profile()?.role || this.profile()?.biography || '',
	);
	protected readonly conversation = signal<Conversation | null>(null);
	private readonly _messages = signal<ConversationMessage[]>([]);
	protected readonly messages = computed(() => {
		const messages = this._messages();
		const reply = this._savedReply();
		return reply && !messages.some(message => message.id === reply.id)
			? [...messages, reply]
			: messages;
	});
	protected readonly loading = signal(true);
	protected readonly failed = signal(false);
	protected readonly replyFailed = signal(false);
	protected readonly typing = signal(false);
	protected readonly canSend = computed(() => {
		const conversation = this.conversation();
		return (
			!!conversation &&
			!this.loading() &&
			!this.failed() &&
			conversation.status !== 'closed' &&
			!pendingReplyId(conversation) &&
			!this._awaitingSend()
		);
	});
	private readonly _waitingForReply = computed(() => {
		const conversation = this.conversation();
		const pending = (conversation && pendingReplyId(conversation)) || this._awaitingSend();
		return (
			conversation?.status === 'ai' &&
			!!pending &&
			!this.replyFailed() &&
			!this.messages().some(message => message.replyTo === pending)
		);
	});

	constructor() {
		// "Typing…" appears only when the reply takes a moment, not for every quick answer.
		effect(cleanup => {
			this.typing.set(false);
			if (this._waitingForReply()) {
				const timer = setTimeout(() => this.typing.set(true), 1400);
				cleanup(() => clearTimeout(timer));
			}
		});
		effect(cleanup => {
			const profileId = this._profileId();
			if (!profileId) return;
			this.profile.set(
				this._service.initialProfiles.find(profile => profile.id === profileId) ?? null,
			);
			this.conversation.set(null);
			this._messages.set([]);
			this._savedReply.set(null);
			this._awaitingSend.set(null);
			this.loading.set(true);
			this.failed.set(false);
			this.replyFailed.set(false);
			if (!this._isBrowser) return;
			let disposed = false;
			let timer: ReturnType<typeof setTimeout> | undefined;
			const stops: (() => void)[] = [];
			const register = (stop: () => void) => (disposed ? stop() : stops.push(stop));
			const fail = () => {
				if (!disposed) {
					this.failed.set(true);
					this.loading.set(false);
				}
			};
			void (async () => {
				try {
					const initial = await this._service.open(profileId);
					if (disposed) return;
					this.conversation.set(initial);
					void this._service
						.profile(profileId)
						.then(profile => !disposed && this.profile.set(profile))
						.catch(() => undefined);
					register(
						await this._service.watchConversation(
							initial.id,
							conversation => {
								if (disposed) return;
								this.conversation.set(conversation);
								const awaiting = this._awaitingSend();
								if (
									awaiting &&
									(conversation.status !== 'ai' ||
										conversation.pendingMessageId === awaiting ||
										conversation.lastMessageId === 'ai_' + awaiting)
								) {
									this._awaitingSend.set(null);
								}
								if (conversation.unreadForUser)
									void this._service
										.markRead(conversation.id, false)
										.catch(() => undefined);
								clearTimeout(timer);
								if (pendingReplyId(conversation)) {
									// Another tab may hold the claim; retry once its lease runs out.
									const remaining = conversation.claimedAt
										? Math.max(
												0,
												conversation.claimedAt.toMillis() +
													AI_REPLY_LEASE_MS -
													Date.now(),
											)
										: 0;
									timer = setTimeout(
										() =>
											!disposed &&
											!this.replyFailed() &&
											void this.retryReply(),
										remaining + 100,
									);
								} else {
									this.replyFailed.set(false);
								}
							},
							fail,
						),
					);
					register(
						await this._service.watchMessages(
							initial.id,
							messages => {
								if (disposed) return;
								this._messages.set(messages);
								if (messages.some(message => message.id === this._savedReply()?.id))
									this._savedReply.set(null);
								this.loading.set(false);
							},
							fail,
						),
					);
				} catch {
					fail();
				}
			})();
			cleanup(() => {
				disposed = true;
				clearTimeout(timer);
				stops.forEach(stop => stop());
			});
		});
	}

	protected readonly send = async (messageId: string, text: string) => {
		const conversation = this.conversation();
		if (!conversation) throw new Error('Conversation unavailable');
		if (conversation.status === 'ai') this._awaitingSend.set(messageId);
		try {
			const requiresReply = await this._service.sendUser(conversation.id, messageId, text);
			if (this.conversation()?.id === conversation.id) {
				if (requiresReply) void this._reply(conversation.id);
				else this._awaitingSend.set(null);
			}
		} catch (error) {
			if (this._awaitingSend() === messageId) this._awaitingSend.set(null);
			throw error;
		}
	};

	protected async retryReply() {
		const conversation = this.conversation();
		if (conversation && pendingReplyId(conversation)) await this._reply(conversation.id);
	}

	private async _reply(id: string) {
		if (this._responding.has(id)) return;
		this._responding.add(id);
		this.replyFailed.set(false);
		try {
			const reply = await this._service.respond(id);
			if (reply && this.conversation()?.id === id) {
				if (!this._messages().some(message => message.id === reply.id))
					this._savedReply.set(reply);
				this._awaitingSend.set(null);
			}
		} catch {
			if (this.conversation()?.id === id) {
				this._awaitingSend.set(null);
				this.replyFailed.set(true);
			}
		} finally {
			this._responding.delete(id);
		}
	}
}
