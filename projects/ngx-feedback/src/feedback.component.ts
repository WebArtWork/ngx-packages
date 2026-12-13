import { DOCUMENT, DatePipe } from '@angular/common';
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FeedbackKind } from './feedback.interface';
import { FeedbackService } from './feedback.service';

/**
 * The feedback panel. Place `<ngx-feedback />` once in the root component; it shows nothing until the panel is
 * opened with the hotkey or `FeedbackService.open()`.
 */
@Component({
	selector: 'ngx-feedback',
	imports: [DatePipe],
	host: { '(document:keydown.escape)': '_onEscape()' },
	template: `
		@if (feedbackService.isOpen()) {
			<section
				#panel
				class="ngx-feedback"
				role="dialog"
				aria-labelledby="ngx-feedback-title"
				tabindex="-1"
			>
				<header class="ngx-feedback__header">
					@if (feedbackService.session(); as session) {
						<button
							type="button"
							class="ngx-feedback__icon"
							[attr.aria-label]="texts.back"
							(click)="feedbackService.select(null)"
						>
							<span aria-hidden="true">&#8592;</span>
						</button>
						<h2 id="ngx-feedback-title" class="ngx-feedback__title">
							{{ session.title }}
						</h2>
					} @else {
						<h2 id="ngx-feedback-title" class="ngx-feedback__title">
							{{ feedbackService.page()?.title || texts.title }}
						</h2>
					}
					<button
						type="button"
						class="ngx-feedback__icon"
						[attr.aria-label]="texts.close"
						(click)="feedbackService.close()"
					>
						<span aria-hidden="true">&#10005;</span>
					</button>
				</header>

				@if (feedbackService.error(); as error) {
					<p class="ngx-feedback__error" role="alert">{{ error }}</p>
				}

				@if (feedbackService.session(); as session) {
					<ol class="ngx-feedback__messages" aria-live="polite">
						@for (message of feedbackService.messages(); track message.id) {
							<li
								class="ngx-feedback__message"
								[class.ngx-feedback__message--team]="message.fromTeam"
							>
								<p class="ngx-feedback__meta">
									<strong>{{
										message.userName || (message.fromTeam ? texts.team : '')
									}}</strong>
									<time
										[attr.datetime]="
											message.createdAt | date: 'yyyy-MM-ddTHH:mm'
										"
										>{{ message.createdAt | date: 'short' }}</time
									>
									@if (message.isUsed) {
										<span class="ngx-feedback__used">{{ texts.used }}</span>
									}
								</p>
								<p class="ngx-feedback__text">{{ message.text }}</p>
							</li>
						} @empty {
							<li class="ngx-feedback__empty">{{ texts.noMessages }}</li>
						}
					</ol>

					<form class="ngx-feedback__form" (submit)="send($event)">
						@if (!feedbackService.userName()) {
							<label class="ngx-feedback__label" for="ngx-feedback-name">{{
								texts.yourName
							}}</label>
							<input
								id="ngx-feedback-name"
								class="ngx-feedback__input"
								autocomplete="name"
								maxlength="60"
								[value]="name()"
								(input)="name.set(_value($event))"
							/>
						}
						<label class="ngx-feedback__label" for="ngx-feedback-message">{{
							texts.message
						}}</label>
						<textarea
							id="ngx-feedback-message"
							class="ngx-feedback__input"
							rows="3"
							maxlength="2000"
							[value]="message()"
							(input)="message.set(_value($event))"
						></textarea>
						<button type="submit" class="ngx-feedback__button" [disabled]="!canSend()">
							{{ texts.send }}
						</button>
					</form>
				} @else {
					@if (feedbackService.page()?.info; as info) {
						<p class="ngx-feedback__info">{{ info }}</p>
					}

					<div class="ngx-feedback__tabs">
						<button
							type="button"
							class="ngx-feedback__tab"
							[attr.aria-pressed]="tab() === 'page'"
							(click)="feedbackService.tab.set('page')"
						>
							{{ texts.thisPage }}
						</button>
						<button
							type="button"
							class="ngx-feedback__tab"
							[attr.aria-pressed]="tab() === 'idea'"
							(click)="feedbackService.tab.set('idea')"
						>
							{{ texts.ideas }}
						</button>
					</div>

					<ul class="ngx-feedback__sessions">
						@for (session of list(); track session.id) {
							<li>
								<button
									type="button"
									class="ngx-feedback__session"
									(click)="feedbackService.select(session.id)"
								>
									<span>{{ session.title }}</span>
									<small
										>{{ session.userName }} ·
										{{ session.createdAt | date: 'short' }}</small
									>
								</button>
							</li>
						} @empty {
							<li class="ngx-feedback__empty">
								{{
									feedbackService.isLoading()
										? texts.loading
										: tab() === 'idea'
											? texts.noIdeas
											: texts.noSessions
								}}
							</li>
						}
					</ul>

					<form class="ngx-feedback__form" (submit)="start($event)">
						@if (!feedbackService.userName()) {
							<label class="ngx-feedback__label" for="ngx-feedback-name">{{
								texts.yourName
							}}</label>
							<input
								id="ngx-feedback-name"
								class="ngx-feedback__input"
								autocomplete="name"
								maxlength="60"
								[value]="name()"
								(input)="name.set(_value($event))"
							/>
						}
						<label class="ngx-feedback__label" for="ngx-feedback-topic">{{
							tab() === 'idea' ? texts.newIdea : texts.newSession
						}}</label>
						<input
							id="ngx-feedback-topic"
							class="ngx-feedback__input"
							maxlength="120"
							[value]="topic()"
							(input)="topic.set(_value($event))"
						/>
						<button type="submit" class="ngx-feedback__button" [disabled]="!canStart()">
							{{ texts.start }}
						</button>
					</form>
				}
			</section>
		}
	`,
	styles: `
		.ngx-feedback {
			position: fixed;
			z-index: 1000;
			inset: 0;
			display: flex;
			flex-direction: column;
			gap: 12px;
			padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
			background: var(--c-bg-primary, #fff);
			color: var(--c-text, #1f2937);
			box-shadow: var(--shadow-lg, 0 10px 30px rgb(0 0 0 / 0.2));
			font-family: var(--ff-base, inherit);
			overflow: hidden;
		}
		@media (min-width: 768px) {
			.ngx-feedback {
				inset: 0 0 0 auto;
				width: 400px;
				border-left: 1px solid var(--c-border, #e5e7eb);
			}
		}
		.ngx-feedback:focus-visible,
		.ngx-feedback button:focus-visible,
		.ngx-feedback__input:focus-visible {
			outline: var(--focus-ring, 2px solid var(--c-primary, #2563eb));
			outline-offset: 2px;
		}
		.ngx-feedback__header {
			display: flex;
			align-items: center;
			gap: 8px;
		}
		.ngx-feedback__title {
			flex: 1;
			margin: 0;
			font-size: 1.125rem;
			color: var(--c-text-strong, inherit);
		}
		.ngx-feedback__icon,
		.ngx-feedback__tab,
		.ngx-feedback__button,
		.ngx-feedback__session {
			min-height: 44px;
			border-radius: var(--radius-md, 8px);
			font: inherit;
			cursor: pointer;
		}
		.ngx-feedback__icon {
			min-width: 44px;
			border: 0;
			background: transparent;
			color: inherit;
		}
		.ngx-feedback__info {
			margin: 0;
			padding: 12px;
			border-radius: var(--radius-md, 8px);
			background: var(--c-bg-secondary, #f3f4f6);
			white-space: pre-line;
		}
		.ngx-feedback__tabs {
			display: flex;
			gap: 8px;
		}
		.ngx-feedback__tab {
			flex: 1;
			border: 1px solid var(--c-border, #e5e7eb);
			background: transparent;
			color: inherit;
		}
		.ngx-feedback__tab[aria-pressed='true'] {
			background: var(--c-primary, #2563eb);
			border-color: var(--c-primary, #2563eb);
			color: var(--c-on-primary, #fff);
		}
		.ngx-feedback__sessions,
		.ngx-feedback__messages {
			flex: 1;
			min-height: 0;
			margin: 0;
			padding: 0;
			list-style: none;
			overflow-y: auto;
		}
		.ngx-feedback__session {
			display: flex;
			flex-direction: column;
			align-items: flex-start;
			width: 100%;
			margin-bottom: 8px;
			padding: 8px 12px;
			border: 1px solid var(--c-border, #e5e7eb);
			background: var(--c-bg-primary, #fff);
			color: inherit;
			text-align: left;
		}
		.ngx-feedback__session small,
		.ngx-feedback__meta,
		.ngx-feedback__empty {
			color: var(--c-text-muted, #6b7280);
		}
		.ngx-feedback__message {
			margin-bottom: 8px;
			padding: 8px 12px;
			border-radius: var(--radius-md, 8px);
			background: var(--c-bg-secondary, #f3f4f6);
		}
		.ngx-feedback__message--team {
			background: var(--c-bg-tertiary, #e0e7ff);
		}
		.ngx-feedback__meta {
			display: flex;
			flex-wrap: wrap;
			gap: 8px;
			margin: 0 0 4px;
			font-size: 0.8125rem;
		}
		.ngx-feedback__text {
			margin: 0;
			white-space: pre-line;
			overflow-wrap: anywhere;
		}
		.ngx-feedback__used {
			font-weight: 600;
		}
		.ngx-feedback__form {
			display: flex;
			flex-direction: column;
			gap: 6px;
		}
		.ngx-feedback__label {
			font-size: 0.875rem;
		}
		.ngx-feedback__input {
			padding: 10px 12px;
			border: 1px solid var(--c-border, #d1d5db);
			border-radius: var(--radius-md, 8px);
			background: var(--c-bg-primary, #fff);
			color: inherit;
			font: inherit;
			resize: vertical;
		}
		.ngx-feedback__button {
			border: 0;
			background: var(--c-primary, #2563eb);
			color: var(--c-on-primary, #fff);
		}
		.ngx-feedback__button:disabled {
			opacity: 0.6;
			cursor: not-allowed;
		}
		.ngx-feedback__error {
			margin: 0;
			color: var(--c-danger, #b91c1c);
		}
	`,
})
export class FeedbackComponent {
	protected readonly feedbackService = inject(FeedbackService);
	protected readonly texts = this.feedbackService.texts;
	private readonly _document = inject(DOCUMENT);
	private readonly _panel = viewChild<ElementRef<HTMLElement>>('panel');

	protected readonly tab = this.feedbackService.tab;
	protected readonly list = computed(() =>
		this.tab() === 'idea' ? this.feedbackService.ideas() : this.feedbackService.sessions(),
	);

	protected readonly name = signal('');
	protected readonly topic = signal('');
	protected readonly message = signal('');
	private readonly _hasName = computed(() =>
		Boolean(this.feedbackService.userName() || this.name().trim()),
	);
	protected readonly canStart = computed(() => this._hasName() && Boolean(this.topic().trim()));
	protected readonly canSend = computed(() => this._hasName() && Boolean(this.message().trim()));

	/** The element that had focus before the panel opened, focused again when it closes. */
	private _returnFocus: HTMLElement | null = null;

	constructor() {
		effect(() => {
			const panel = this._panel()?.nativeElement;

			if (panel) {
				const active = this._document.activeElement;

				this._returnFocus =
					active instanceof HTMLElement && !panel.contains(active) ? active : null;
				panel.focus();
			} else if (this._returnFocus) {
				this._returnFocus.focus();
				this._returnFocus = null;
			}
		});
	}

	protected async start(event: Event): Promise<void> {
		event.preventDefault();

		if (!this.canStart()) return;

		this._saveName();

		if (await this.feedbackService.start(this.topic(), this.tab() as FeedbackKind))
			this.topic.set('');
	}

	protected async send(event: Event): Promise<void> {
		event.preventDefault();

		if (!this.canSend()) return;

		this._saveName();

		if (await this.feedbackService.send(this.message())) this.message.set('');
	}

	protected _onEscape(): void {
		if (this.feedbackService.isOpen()) this.feedbackService.close();
	}

	protected _value(event: Event): string {
		return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
	}

	private _saveName(): void {
		if (!this.feedbackService.userName() && this.name().trim())
			this.feedbackService.setName(this.name());
	}
}
