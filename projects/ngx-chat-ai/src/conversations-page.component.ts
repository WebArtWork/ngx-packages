import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal, ViewEncapsulation } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { TranslateDirective } from '@wawjs/ngx-translate';
import {
	CONVERSATION_STATUSES,
	STATUS_LABELS,
	type AiProfile,
	type Conversation,
	type ConversationMessage,
	type ConversationStatus,
} from './chat-ai.interface';
import { NGX_CHAT_AI_BASE_STYLES } from './chat-ai.styles';
import { ChatThreadComponent } from './chat-thread.component';
import { ConversationService } from './conversation.service';

/**
 * The team's inbox: every conversation, filtered by persona and status, with conversations that need a
 * person first. The team replies as a person, hands a chat back to the AI or closes it. Put it behind
 * the app's admin guard; the Firestore rules only let admins read other people's conversations.
 */
@Component({
	selector: 'ngx-chat-ai-conversations',
	imports: [DatePipe, TranslateDirective, FormField, ChatThreadComponent],
	encapsulation: ViewEncapsulation.None,
	host: { class: 'nca nca-inbox' },
	styles: [
		NGX_CHAT_AI_BASE_STYLES,
		`
			.nca-inbox {
				display: grid;
				height: 100%;
				min-height: 0;
				gap: 0.75rem;
				grid-template-rows: minmax(0, 1fr);
			}
			.nca-inbox__list,
			.nca-inbox__detail {
				display: flex;
				flex-direction: column;
				gap: 0.75rem;
				min-height: 0;
				padding: 0.75rem;
			}
			.nca-inbox__filters {
				display: grid;
				flex-shrink: 0;
				grid-template-columns: 1fr 1fr;
				gap: 0.75rem;
			}
			.nca-inbox__scroll {
				flex: 1;
				min-height: 0;
				overflow-x: hidden;
				overflow-y: auto;
				overscroll-behavior: contain;
			}
			.nca-inbox__items {
				display: grid;
				gap: 0.25rem;
			}
			.nca-inbox__item {
				display: grid;
				gap: 0.25rem;
				width: 100%;
				min-width: 0;
				padding: 0.75rem;
				text-align: left;
				cursor: pointer;
				border: 0;
				border-radius: var(--nca-radius);
				background: transparent;
				color: inherit;
				font: inherit;
			}
			.nca-inbox__item:hover {
				background: var(--nca-hover);
			}
			.nca-inbox__item[aria-pressed='true'] {
				background: var(--nca-accent-soft);
			}
			.nca-inbox__line {
				display: flex;
				min-width: 0;
				align-items: center;
				justify-content: space-between;
				gap: 0.5rem;
			}
			.nca-inbox__truncate {
				min-width: 0;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
			}
			.nca-inbox__tags {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				gap: 0.25rem 0.5rem;
				font-size: 0.75rem;
			}
			.nca-inbox__count {
				flex-shrink: 0;
				border-radius: 9999px;
				padding: 0.125rem 0.5rem;
				font-size: 0.75rem;
				font-weight: 600;
				background: var(--nca-primary);
				color: var(--nca-on-primary);
			}
			.nca-badge--pending {
				background: var(--nca-accent-soft);
				color: var(--nca-accent);
			}
			.nca-inbox__head {
				display: flex;
				flex-shrink: 0;
				flex-wrap: wrap;
				align-items: center;
				justify-content: space-between;
				gap: 0.5rem 1rem;
				padding-bottom: 0.75rem;
				border-bottom: 1px solid var(--nca-border);
			}
			.nca-inbox__who {
				display: flex;
				min-width: 0;
				flex: 1;
				align-items: center;
				gap: 0.5rem;
			}
			.nca-inbox__name {
				font-size: 1.125rem;
				font-weight: 600;
				overflow-wrap: anywhere;
				color: var(--nca-text-strong);
			}
			.nca-inbox__actions {
				display: flex;
				flex-wrap: wrap;
				gap: 0.25rem;
			}
			.nca-inbox__back {
				width: 2.75rem;
				height: 2.75rem;
			}
			.nca-inbox__placeholder {
				display: grid;
				flex: 1;
				place-items: center;
				padding: 1rem;
				text-align: center;
			}
			@media (max-width: 1023px) {
				.nca-inbox__hide-small {
					display: none;
				}
			}
			@media (min-width: 1024px) {
				.nca-inbox {
					gap: 1.5rem;
					grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
				}
				.nca-inbox__list,
				.nca-inbox__detail {
					padding: 1rem;
				}
				.nca-inbox__back {
					display: none;
				}
			}
		`,
	],
	template: `
		<div class="nca-card nca-inbox__list" [class.nca-inbox__hide-small]="!!selected()">
			<div class="nca-inbox__filters">
				<label class="nca-field">
					<span translate>Profile</span>
					<select class="nca-input" [formField]="filterForm.profile">
						<option value="all" translate>All profiles</option>
						@for (profile of profiles(); track profile.id) {
							<option [value]="profile.id">{{ profile.name }}</option>
						}
					</select>
				</label>
				<label class="nca-field">
					<span translate>Status</span>
					<select class="nca-input" [formField]="filterForm.status">
						<option value="all" translate>All statuses</option>
						@for (status of statuses; track status) {
							<option [value]="status" [translate]="statusLabels[status]">
								{{ statusLabels[status] }}
							</option>
						}
					</select>
				</label>
			</div>
			<div class="nca-inbox__scroll" tabindex="0" aria-label="Conversation list">
				@if (failed()) {
					<p role="alert" class="nca-alert" translate>Could not load conversations.</p>
				} @else if (loading()) {
					<p role="status" class="nca-muted" translate>Loading conversations...</p>
				} @else if (filtered().length === 0) {
					<p class="nca-muted" translate>No conversations match these filters.</p>
				} @else {
					<ul class="nca-inbox__items">
						@for (conversation of filtered(); track conversation.id) {
							<li>
								<button
									type="button"
									class="nca-inbox__item"
									[attr.aria-pressed]="selectedId() === conversation.id"
									(click)="selectedId.set(conversation.id)"
								>
									<span class="nca-inbox__line">
										<strong class="nca-strong nca-inbox__truncate">
											@if (conversation.userName || conversation.userEmail) {
												{{
													conversation.userName || conversation.userEmail
												}}
											} @else {
												<span translate>Guest</span>
											}
										</strong>
										@if (conversation.unreadForAdmin) {
											<span class="nca-inbox__count">{{
												conversation.unreadForAdmin
											}}</span>
										}
									</span>
									<span class="nca-inbox__tags">
										<span class="nca-muted">{{
											profileName(conversation.profileId)
										}}</span>
										<span
											class="nca-badge"
											[class.nca-badge--pending]="
												conversation.status === 'pending'
											"
											[translate]="statusLabels[conversation.status]"
											>{{ statusLabels[conversation.status] }}</span
										>
									</span>
									<span class="nca-inbox__truncate">{{
										conversation.lastMessage
									}}</span>
									@if (conversation.lastAt) {
										<time class="nca-muted nca-small">{{
											conversation.lastAt.toDate() | date: 'short'
										}}</time>
									}
								</button>
							</li>
						}
					</ul>
				}
			</div>
		</div>
		<div class="nca-card nca-inbox__detail" [class.nca-inbox__hide-small]="!selected()">
			@if (selected(); as current) {
				<div class="nca-inbox__head">
					<div class="nca-inbox__who">
						<button
							type="button"
							class="nca-icon-btn nca-inbox__back"
							(click)="selectedId.set(null)"
						>
							<svg
								class="nca-icon"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path d="M19 12H5M12 19l-7-7 7-7" />
							</svg>
							<span class="nca-sr-only" translate>Back to conversations</span>
						</button>
						<div style="min-width: 0">
							<h2 class="nca-inbox__name">
								@if (current.userName || current.userEmail) {
									{{ current.userName || current.userEmail }}
								} @else {
									<span translate>Guest</span>
								}
							</h2>
							<p
								class="nca-muted nca-small nca-inbox__truncate"
								[title]="current.userEmail || current.ownerId"
							>
								{{ current.userEmail || current.ownerId }}
							</p>
							<p class="nca-small">
								{{ profileName(current.profileId) }} ·
								<span [translate]="statusLabels[current.status]">{{
									statusLabels[current.status]
								}}</span>
							</p>
						</div>
					</div>
					<div class="nca-inbox__actions">
						@if (current.status !== 'human') {
							<button
								type="button"
								class="nca-btn"
								[disabled]="updating()"
								(click)="changeStatus('human')"
								translate
							>
								Take over
							</button>
						}
						@if (current.status !== 'ai') {
							<button
								type="button"
								class="nca-btn"
								[disabled]="updating()"
								(click)="changeStatus('ai')"
								translate
							>
								Enable AI
							</button>
						}
						@if (current.status !== 'closed') {
							<button
								type="button"
								class="nca-btn nca-btn--danger"
								[disabled]="updating()"
								(click)="changeStatus('closed')"
								translate
							>
								Close conversation
							</button>
						}
					</div>
				</div>
				@if (threadFailed()) {
					<p role="alert" class="nca-alert" translate>
						Could not update the conversation.
					</p>
				}
				<ngx-chat-ai-thread
					[conversationId]="current.id"
					[messages]="messages()"
					[administrator]="true"
					[loading]="threadLoading()"
					[canSend]="current.status !== 'closed' && !threadLoading() && !updating()"
					[sendMessage]="send"
				/>
				@if (current.status === 'closed') {
					<p class="nca-muted" translate>This conversation is closed.</p>
				}
			} @else {
				<div class="nca-inbox__placeholder">
					<p class="nca-muted" translate>Select a conversation to see its messages.</p>
				</div>
			}
		</div>
	`,
})
export class ConversationsPageComponent {
	private readonly _service = inject(ConversationService);
	protected readonly conversations = signal<Conversation[]>([]);
	protected readonly profiles = signal<AiProfile[]>(this._service.initialProfiles);
	protected readonly selectedId = signal<string | null>(null);
	protected readonly messages = signal<ConversationMessage[]>([]);
	protected readonly loading = signal(true);
	protected readonly threadLoading = signal(false);
	protected readonly failed = signal(false);
	protected readonly threadFailed = signal(false);
	protected readonly updating = signal(false);
	protected readonly statuses = CONVERSATION_STATUSES;
	protected readonly statusLabels = STATUS_LABELS;
	protected readonly filters = signal({ profile: 'all', status: 'all' });
	protected readonly filterForm = form(this.filters);
	protected readonly selected = computed(
		() => this.conversations().find(item => item.id === this.selectedId()) ?? null,
	);
	/** Needs a person first, then unread, then newest. */
	protected readonly filtered = computed(() => {
		const { profile, status } = this.filters();
		return this.conversations()
			.filter(
				item =>
					(profile === 'all' || profile === item.profileId) &&
					(status === 'all' || status === item.status),
			)
			.sort(
				(a, b) =>
					Number(b.status === 'pending') - Number(a.status === 'pending') ||
					Number(b.unreadForAdmin > 0) - Number(a.unreadForAdmin > 0) ||
					(b.lastAt?.toMillis() ?? 0) - (a.lastAt?.toMillis() ?? 0),
			);
	});

	constructor() {
		effect(cleanup => {
			let disposed = false;
			const stops: (() => void)[] = [];
			const register = (stop: () => void) => (disposed ? stop() : stops.push(stop));
			const fail = () => {
				if (!disposed) {
					this.failed.set(true);
					this.loading.set(false);
				}
			};
			void this._service
				.watchConversations(
					true,
					items => {
						if (!disposed) {
							this.conversations.set(items);
							this.loading.set(false);
						}
					},
					fail,
				)
				.then(register)
				.catch(fail);
			void this._service
				.watchProfiles(items => !disposed && this.profiles.set(items), fail)
				.then(register)
				.catch(fail);
			cleanup(() => {
				disposed = true;
				stops.forEach(stop => stop());
			});
		});
		effect(cleanup => {
			const id = this.selectedId();
			this.messages.set([]);
			this.threadFailed.set(false);
			this.threadLoading.set(!!id);
			if (!id) return;
			let disposed = false;
			let stop: (() => void) | undefined;
			const fail = () => {
				if (!disposed) {
					this.threadFailed.set(true);
					this.threadLoading.set(false);
				}
			};
			void this._service
				.watchMessages(
					id,
					messages => {
						if (!disposed) {
							this.messages.set(messages);
							this.threadLoading.set(false);
						}
					},
					fail,
				)
				.then(unsubscribe => (disposed ? unsubscribe() : (stop = unsubscribe)))
				.catch(fail);
			cleanup(() => {
				disposed = true;
				stop?.();
			});
		});
		effect(() => {
			const selected = this.selected();
			if (selected?.unreadForAdmin)
				void this._service.markRead(selected.id, true).catch(() => undefined);
		});
	}

	protected profileName(id: string) {
		return this.profiles().find(profile => profile.id === id)?.name ?? id;
	}

	protected readonly send = async (messageId: string, text: string) => {
		const selected = this.selected();
		if (!selected) throw new Error('Conversation unavailable');
		await this._service.sendHuman(selected.id, messageId, text);
	};

	protected async changeStatus(status: Exclude<ConversationStatus, 'pending'>) {
		const selected = this.selected();
		if (!selected || this.updating()) return;
		this.updating.set(true);
		this.threadFailed.set(false);
		try {
			await this._service.setStatus(selected.id, status);
		} catch {
			this.threadFailed.set(true);
		} finally {
			this.updating.set(false);
		}
	}
}
