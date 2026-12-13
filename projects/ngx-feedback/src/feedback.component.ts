import { DOCUMENT, DatePipe } from '@angular/common';
import {
	Component,
	ComponentRef,
	DestroyRef,
	ElementRef,
	Type,
	ViewContainerRef,
	afterRenderEffect,
	computed,
	effect,
	inject,
	inputBinding,
	outputBinding,
	signal,
	viewChild,
} from '@angular/core';
import type { FabricImageEditorResult } from '@wawjs/ngx-fabric';
import { FeedbackPickerComponent } from './feedback-picker.component';
import { FeedbackRect, captureArea, feedbackArea } from './feedback.capture';
import {
	FEEDBACK_FILE_TYPES,
	FEEDBACK_MAX_FILES,
	FEEDBACK_MAX_FILE_SIZE,
	FeedbackArea,
	FeedbackKind,
} from './feedback.interface';
import { FeedbackService } from './feedback.service';

/** A file in the composer, with a preview URL for images. */
interface ComposerFile {
	id: number;
	file: Blob;
	name: string;
	preview: string | null;
	area?: FeedbackArea;
}

/**
 * The feedback panel. Place `<ngx-feedback />` once in the root component; it shows nothing until the panel is
 * opened with the hotkey or `FeedbackService.open()`.
 */
@Component({
	selector: 'ngx-feedback',
	imports: [DatePipe, FeedbackPickerComponent],
	host: { '(document:keydown.escape)': '_onEscape()' },
	template: `
		@if (picking()) {
			<ngx-feedback-picker
				[texts]="texts"
				(picked)="_capture($event)"
				(cancelled)="picking.set(false)"
			/>
		} @else if (feedbackService.isOpen()) {
			<section
				#panel
				class="ngx-feedback"
				role="dialog"
				aria-labelledby="ngx-feedback-title"
				tabindex="-1"
			>
				<header class="ngx-feedback__header">
					@if (feedbackService.session(); as session) {
						<div class="ngx-feedback__heading">
							<button
								type="button"
								class="ngx-feedback__crumb"
								[attr.aria-label]="texts.back"
								(click)="feedbackService.select(null)"
							>
								{{
									session.kind === 'idea'
										? texts.wholeApp
										: feedbackService.page()?.title || texts.title
								}}
							</button>
							<h2 id="ngx-feedback-title" class="ngx-feedback__title">
								{{ session.title }}
							</h2>
						</div>
					} @else {
						<h2 id="ngx-feedback-title" class="ngx-feedback__title">
							{{
								tab() === 'idea'
									? texts.wholeApp
									: feedbackService.page()?.title || texts.title
							}}
						</h2>
						<button
							type="button"
							class="ngx-feedback__icon"
							[attr.aria-label]="texts.global"
							[attr.title]="texts.global"
							[attr.aria-pressed]="tab() === 'idea'"
							(click)="feedbackService.tab.set(tab() === 'idea' ? 'page' : 'idea')"
						>
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<circle cx="12" cy="12" r="9" />
								<path
									d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"
								/>
							</svg>
						</button>
					}
					<button
						type="button"
						class="ngx-feedback__icon"
						[attr.aria-label]="texts.close"
						[attr.title]="texts.close"
						(click)="feedbackService.close()"
					>
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M6 6l12 12M18 6L6 18" />
						</svg>
					</button>
				</header>

				@if (feedbackService.error(); as error) {
					<p class="ngx-feedback__error" role="alert">{{ error }}</p>
				}

				@if (feedbackService.session(); as session) {
					<ol #messageList class="ngx-feedback__messages" aria-live="polite">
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
								@if (message.text) {
									<p class="ngx-feedback__text">{{ message.text }}</p>
								}
								@if (message.attachments?.length) {
									<ul class="ngx-feedback__files">
										@for (file of message.attachments; track file.url) {
											<li>
												<a
													class="ngx-feedback__file"
													[href]="file.url"
													target="_blank"
													rel="noopener noreferrer"
												>
													@if (file.mime.startsWith('image/')) {
														<img
															[src]="file.url"
															[alt]="
																file.area
																	? texts.screenshot
																	: file.name
															"
															loading="lazy"
														/>
													} @else {
														<span>{{ file.name }}</span>
													}
												</a>
											</li>
										}
									</ul>
								}
							</li>
						} @empty {
							<li class="ngx-feedback__empty">{{ texts.noMessages }}</li>
						}
					</ol>

					<form class="ngx-feedback__composer" (submit)="send($event)">
						@if (!feedbackService.userName()) {
							<input
								class="ngx-feedback__field ngx-feedback__name"
								autocomplete="name"
								maxlength="60"
								[attr.aria-label]="texts.yourName"
								[placeholder]="texts.yourName"
								[value]="name()"
								(input)="name.set(_value($event))"
							/>
						}
						@if (files().length || capturing()) {
							<ul class="ngx-feedback__drafts">
								@for (file of files(); track file.id) {
									<li class="ngx-feedback__draft">
										@if (file.preview) {
											<button
												type="button"
												class="ngx-feedback__edit"
												[attr.aria-label]="
													texts.editImage + ': ' + file.name
												"
												[attr.title]="texts.editImage"
												(click)="_edit(file)"
											>
												<img [src]="file.preview" alt="" />
											</button>
										} @else {
											<span class="ngx-feedback__draft-name">{{
												file.name
											}}</span>
										}
										<button
											type="button"
											class="ngx-feedback__remove"
											[attr.aria-label]="
												texts.removeAttachment + ': ' + file.name
											"
											(click)="_remove(file.id)"
										>
											<svg viewBox="0 0 24 24" aria-hidden="true">
												<path d="M6 6l12 12M18 6L6 18" />
											</svg>
										</button>
									</li>
								}
								@if (capturing()) {
									<li
										class="ngx-feedback__draft ngx-feedback__draft--busy"
										role="status"
									>
										{{ texts.capturing }}
									</li>
								}
							</ul>
						}
						<div class="ngx-feedback__bar">
							@if (feedbackService.canUpload) {
								<button
									type="button"
									class="ngx-feedback__tool"
									[attr.aria-label]="texts.attachFile"
									[attr.title]="texts.attachFile"
									[disabled]="isFull()"
									(click)="fileInput.click()"
								>
									<svg viewBox="0 0 24 24" aria-hidden="true">
										<path
											d="M21 11.5l-8.6 8.6a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"
										/>
									</svg>
								</button>
								<input
									#fileInput
									type="file"
									class="ngx-feedback__hidden"
									multiple
									tabindex="-1"
									aria-hidden="true"
									[accept]="fileTypes"
									(change)="_attach($event)"
								/>
								<button
									type="button"
									class="ngx-feedback__tool"
									[attr.aria-label]="texts.selectArea"
									[attr.title]="texts.selectArea"
									[disabled]="isFull() || capturing()"
									(click)="picking.set(true)"
								>
									<svg viewBox="0 0 24 24" aria-hidden="true">
										<path
											d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"
										/>
										<rect x="8" y="8" width="8" height="8" rx="1" />
									</svg>
								</button>
							}
							<textarea
								#messageInput
								class="ngx-feedback__message-input"
								rows="1"
								maxlength="2000"
								[attr.aria-label]="texts.message"
								[placeholder]="texts.messagePlaceholder"
								[value]="message()"
								(input)="_typed($event)"
								(keydown.enter)="_enter($event)"
							></textarea>
							<button
								type="submit"
								class="ngx-feedback__send"
								[attr.aria-label]="sending() ? texts.sending : texts.send"
								[attr.title]="texts.send"
								[disabled]="!canSend()"
							>
								<svg viewBox="0 0 24 24" aria-hidden="true">
									<path d="M4 12l16-8-6 16-2.5-6.5L4 12z" />
								</svg>
							</button>
						</div>
					</form>
				} @else {
					@if (tab() === 'page' && feedbackService.page()?.info; as info) {
						<section
							class="ngx-feedback__tips"
							aria-labelledby="ngx-feedback-tips-title"
						>
							<h3 id="ngx-feedback-tips-title" class="ngx-feedback__tips-title">
								{{ texts.tips }}
							</h3>
							<p
								#tips
								id="ngx-feedback-tips"
								class="ngx-feedback__info"
								[class.ngx-feedback__info--open]="tipsOpen()"
								[class.ngx-feedback__info--long]="tipsLong()"
								(click)="tipsLong() && tipsOpen.set(!tipsOpen())"
							>
								{{ info }}
							</p>
							@if (tipsLong() || tipsOpen()) {
								<button
									type="button"
									class="ngx-feedback__more"
									aria-controls="ngx-feedback-tips"
									[attr.aria-expanded]="tipsOpen()"
									(click)="tipsOpen.set(!tipsOpen())"
								>
									{{ tipsOpen() ? texts.showLess : texts.showMore }}
								</button>
							}
						</section>
					}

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

					<form class="ngx-feedback__composer" (submit)="start($event)">
						@if (!feedbackService.userName()) {
							<input
								class="ngx-feedback__field ngx-feedback__name"
								autocomplete="name"
								maxlength="60"
								[attr.aria-label]="texts.yourName"
								[placeholder]="texts.yourName"
								[value]="name()"
								(input)="name.set(_value($event))"
							/>
						}
						<div class="ngx-feedback__bar">
							<input
								class="ngx-feedback__message-input"
								maxlength="120"
								[attr.aria-label]="
									tab() === 'idea' ? texts.newIdea : texts.newSession
								"
								[placeholder]="tab() === 'idea' ? texts.newIdea : texts.newSession"
								[value]="topic()"
								(input)="topic.set(_value($event))"
							/>
							<button
								type="submit"
								class="ngx-feedback__start"
								[disabled]="!canStart()"
							>
								{{ texts.start }}
							</button>
						</div>
					</form>
				}
			</section>
		}
		@if (editing()) {
			<div
				#editorDialog
				class="ngx-feedback-editor"
				role="dialog"
				aria-modal="true"
				[attr.aria-label]="texts.editImage"
				tabindex="-1"
			>
				<ng-container #editorHost />
			</div>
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
		.ngx-feedback button:focus-visible {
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
		.ngx-feedback__session {
			min-height: 44px;
			border-radius: var(--radius-md, 8px);
			font: inherit;
			cursor: pointer;
		}
		.ngx-feedback__icon {
			display: inline-grid;
			place-items: center;
			flex: none;
			width: 44px;
			padding: 0;
			border: 0;
			border-radius: 50%;
			background: transparent;
			color: var(--c-text-muted, #6b7280);
		}
		.ngx-feedback__icon:hover {
			background: var(--c-bg-secondary, #f3f4f6);
			color: var(--c-text, #1f2937);
		}
		.ngx-feedback__icon[aria-pressed='true'] {
			background: var(--c-primary, #2563eb);
			color: var(--c-on-primary, #fff);
		}
		.ngx-feedback__tips {
			flex: none;
			padding: 10px 12px;
			border-radius: var(--radius-md, 8px);
			background: var(--c-bg-secondary, #f3f4f6);
		}
		.ngx-feedback__tips-title {
			margin: 0 0 4px;
			font-size: 0.75rem;
			font-weight: 600;
			letter-spacing: 0.04em;
			text-transform: uppercase;
			color: var(--c-text-muted, #6b7280);
		}
		.ngx-feedback__info {
			display: -webkit-box;
			margin: 0;
			overflow: hidden;
			line-height: 1.45;
			white-space: pre-line;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 3;
			line-clamp: 3;
		}
		.ngx-feedback__info--long {
			cursor: pointer;
		}
		.ngx-feedback__info--open {
			display: block;
			max-height: 40vh;
			overflow-y: auto;
			-webkit-line-clamp: unset;
			line-clamp: none;
		}
		.ngx-feedback__more {
			min-height: 32px;
			margin-top: 2px;
			padding: 0;
			border: 0;
			background: none;
			color: var(--c-primary, #2563eb);
			font: inherit;
			font-size: 0.875rem;
			cursor: pointer;
		}
		.ngx-feedback__more:hover {
			text-decoration: underline;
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
		.ngx-feedback__heading {
			flex: 1;
			min-width: 0;
		}
		.ngx-feedback__heading .ngx-feedback__title {
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
		.ngx-feedback__crumb {
			display: block;
			max-width: 100%;
			min-height: 24px;
			padding: 0;
			border: 0;
			background: none;
			color: var(--c-primary, #2563eb);
			font: inherit;
			font-size: 0.8125rem;
			text-align: left;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
			cursor: pointer;
		}
		.ngx-feedback__crumb:hover {
			text-decoration: underline;
		}
		.ngx-feedback__composer {
			display: flex;
			flex-direction: column;
			gap: 8px;
			margin: 0 -16px calc(-12px - env(safe-area-inset-bottom));
			padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
			border-top: 1px solid var(--c-border, #e5e7eb);
			background: var(--c-bg-primary, #fff);
		}
		.ngx-feedback__bar {
			display: flex;
			align-items: flex-end;
			gap: 4px;
		}
		.ngx-feedback__field,
		.ngx-feedback__message-input {
			min-height: 40px;
			padding: 9px 12px;
			border: 1px solid var(--c-border, #d1d5db);
			border-radius: 20px;
			background: var(--c-bg-secondary, #f3f4f6);
			color: inherit;
			font: inherit;
			line-height: 20px;
			box-sizing: border-box;
		}
		.ngx-feedback__field::placeholder,
		.ngx-feedback__message-input::placeholder {
			color: var(--c-text-muted, #6b7280);
			font-size: 0.875rem;
			opacity: 1;
		}
		.ngx-feedback__message-input {
			flex: 1;
			min-width: 0;
			max-height: 160px;
			resize: none;
			overflow-y: auto;
		}
		.ngx-feedback__field:focus-visible,
		.ngx-feedback__message-input:focus-visible {
			outline: none;
			border-color: var(--c-primary, #2563eb);
		}
		.ngx-feedback__tool,
		.ngx-feedback__send,
		.ngx-feedback__remove {
			display: inline-grid;
			place-items: center;
			flex: none;
			padding: 0;
			border: 0;
			border-radius: 50%;
			cursor: pointer;
		}
		.ngx-feedback__tool,
		.ngx-feedback__send {
			width: 40px;
			height: 40px;
		}
		.ngx-feedback__tool {
			background: transparent;
			color: var(--c-text-muted, #6b7280);
		}
		.ngx-feedback__tool:hover:not(:disabled) {
			background: var(--c-bg-secondary, #f3f4f6);
			color: var(--c-text, #1f2937);
		}
		.ngx-feedback__send {
			background: var(--c-primary, #2563eb);
			color: var(--c-on-primary, #fff);
		}
		.ngx-feedback svg {
			width: 22px;
			height: 22px;
			fill: none;
			stroke: currentColor;
			stroke-width: 1.8;
			stroke-linecap: round;
			stroke-linejoin: round;
		}
		.ngx-feedback__send svg {
			width: 20px;
			height: 20px;
			fill: currentColor;
			stroke-width: 1.2;
		}
		.ngx-feedback__start {
			flex: none;
			min-height: 40px;
			padding: 0 16px;
			border: 0;
			border-radius: 20px;
			background: var(--c-primary, #2563eb);
			color: var(--c-on-primary, #fff);
			font: inherit;
			cursor: pointer;
		}
		.ngx-feedback__tool:disabled,
		.ngx-feedback__send:disabled,
		.ngx-feedback__start:disabled {
			opacity: 0.45;
			cursor: not-allowed;
		}
		@media (pointer: coarse) {
			.ngx-feedback__tool,
			.ngx-feedback__send {
				width: 44px;
				height: 44px;
			}
			.ngx-feedback__field,
			.ngx-feedback__message-input,
			.ngx-feedback__start {
				min-height: 44px;
				border-radius: 22px;
			}
		}
		.ngx-feedback__hidden {
			display: none;
		}
		.ngx-feedback__drafts,
		.ngx-feedback__files {
			display: flex;
			flex-wrap: wrap;
			gap: 6px;
			margin: 0;
			padding: 0;
			list-style: none;
		}
		.ngx-feedback__files {
			margin-top: 6px;
		}
		.ngx-feedback__draft {
			position: relative;
			display: grid;
			place-items: center;
			width: 64px;
			height: 64px;
			border: 1px solid var(--c-border, #e5e7eb);
			border-radius: var(--radius-md, 8px);
			background: var(--c-bg-secondary, #f3f4f6);
			overflow: hidden;
		}
		.ngx-feedback__draft--busy {
			width: auto;
			padding: 0 12px;
			font-size: 0.8125rem;
			color: var(--c-text-muted, #6b7280);
		}
		.ngx-feedback__edit {
			display: block;
			width: 100%;
			height: 100%;
			padding: 0;
			border: 0;
			background: none;
			cursor: pointer;
		}
		.ngx-feedback__edit:focus-visible {
			outline: var(--focus-ring, 2px solid var(--c-primary, #2563eb));
			outline-offset: -2px;
		}
		.ngx-feedback-editor {
			position: fixed;
			z-index: 1001;
			inset: 0;
			display: flex;
			padding: 12px 12px calc(12px + env(safe-area-inset-bottom));
			background: var(--c-bg-primary, #fff);
			color: var(--c-text, #1f2937);
			box-sizing: border-box;
		}
		@media (min-width: 768px) {
			.ngx-feedback-editor {
				inset: 24px;
				border-radius: var(--radius-lg, 12px);
				box-shadow: 0 0 0 100vmax rgb(0 0 0 / 0.45);
			}
		}
		.ngx-feedback-editor:focus {
			outline: none;
		}
		.ngx-feedback__edit img,
		.ngx-feedback__draft img,
		.ngx-feedback__file img {
			width: 100%;
			height: 100%;
			object-fit: cover;
		}
		.ngx-feedback__draft-name {
			padding: 4px;
			font-size: 0.6875rem;
			overflow-wrap: anywhere;
		}
		.ngx-feedback__remove {
			position: absolute;
			top: 2px;
			right: 2px;
			width: 24px;
			height: 24px;
			background: rgb(0 0 0 / 0.6);
			color: #fff;
		}
		.ngx-feedback__remove svg {
			width: 14px;
			height: 14px;
			stroke-width: 2.4;
		}
		.ngx-feedback__file {
			display: block;
			max-width: 100%;
			border-radius: var(--radius-md, 8px);
			overflow: hidden;
			color: var(--c-primary, #2563eb);
		}
		.ngx-feedback__file img {
			display: block;
			max-height: 160px;
			width: auto;
			max-width: 100%;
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
	protected readonly files = signal<ComposerFile[]>([]);
	protected readonly picking = signal(false);
	protected readonly capturing = signal(false);
	protected readonly sending = signal(false);
	protected readonly isFull = computed(() => this.files().length >= FEEDBACK_MAX_FILES);
	protected readonly fileTypes = FEEDBACK_FILE_TYPES.join(',');
	protected readonly canSend = computed(
		() =>
			this._hasName() &&
			!this.sending() &&
			!this.capturing() &&
			Boolean(this.message().trim() || this.files().length),
	);
	private readonly _messageInput = viewChild<ElementRef<HTMLTextAreaElement>>('messageInput');
	private readonly _messageList = viewChild<ElementRef<HTMLElement>>('messageList');

	/** The page tips show 3 lines until they are opened. */
	protected readonly tipsOpen = signal(false);
	protected readonly tipsLong = signal(false);
	private readonly _tips = viewChild<ElementRef<HTMLElement>>('tips');

	/** The draft image open in the image editor of `@wawjs/ngx-fabric`. */
	protected readonly editing = signal<ComposerFile | null>(null);
	private readonly _editorHost = viewChild('editorHost', { read: ViewContainerRef });
	private readonly _editorDialog = viewChild<ElementRef<HTMLElement>>('editorDialog');
	private readonly _editorType = signal<Type<unknown> | null>(null);
	private _editorRef: ComponentRef<unknown> | null = null;
	private _fileId = 0;

	/** The element that had focus before the panel opened, focused again when it closes. */
	private _returnFocus: HTMLElement | null = null;

	constructor() {
		inject(DestroyRef).onDestroy(() => this.files().forEach(file => this._revoke(file)));

		// Tips start closed on every page.
		effect(() => {
			this.feedbackService.pageId();
			this.tipsOpen.set(false);
		});

		// Whether the tips are longer than 3 lines, measured once they are rendered.
		afterRenderEffect(() => {
			this.feedbackService.page();

			const tips = this._tips()?.nativeElement;

			if (tips && !this.tipsOpen())
				this.tipsLong.set(tips.scrollHeight > tips.clientHeight + 1);
		});

		// The editor is created once its overlay and its lazily loaded component are there.
		effect(() => {
			const host = this._editorHost();
			const type = this._editorType();
			const file = this.editing();

			if (!host || !type || !file || this._editorRef) return;

			this._editorRef = host.createComponent(type, {
				bindings: [
					inputBinding('image', () => file.file),
					outputBinding<FabricImageEditorResult>('saved', result =>
						this._edited(file.id, result),
					),
					outputBinding('cancelled', () => this._closeEditor()),
				],
			});
			this._editorDialog()?.nativeElement.focus();
		});

		// Like a chat: the newest message stays in view.
		effect(() => {
			this.feedbackService.messages();

			const list = this._messageList()?.nativeElement;

			if (list) setTimeout(() => (list.scrollTop = list.scrollHeight));
		});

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
		this.sending.set(true);

		const files = this.files();
		const sent = await this.feedbackService.send(
			this.message(),
			files.map(({ file, name, area }) => ({ file, name, area })),
		);

		this.sending.set(false);

		if (!sent) return;

		this.message.set('');
		files.forEach(file => this._revoke(file));
		this.files.set([]);
		this._resize();
	}

	/** Enter sends, Shift+Enter starts a new line. */
	protected _enter(event: Event): void {
		const keyboard = event as KeyboardEvent;

		if (keyboard.shiftKey || keyboard.isComposing) return;

		void this.send(event);
	}

	protected _typed(event: Event): void {
		this.message.set(this._value(event));
		this._resize();
	}

	protected _attach(event: Event): void {
		const input = event.target as HTMLInputElement;
		const chosen = [...(input.files ?? [])];

		input.value = '';

		for (const file of chosen) {
			if (this.isFull()) {
				this.feedbackService.error.set(this.texts.tooManyFiles);
				break;
			}

			if (file.size > FEEDBACK_MAX_FILE_SIZE) {
				this.feedbackService.error.set(this.texts.fileTooLarge);
				continue;
			}

			this._add(file, file.name);
		}
	}

	protected async _capture(rect: FeedbackRect): Promise<void> {
		this.picking.set(false);

		if (rect.width < 1 || rect.height < 1) return;

		const area = feedbackArea(this._document, rect);

		this.capturing.set(true);

		try {
			const blob = await captureArea(this._document, rect);

			if (blob.size > FEEDBACK_MAX_FILE_SIZE) {
				this.feedbackService.error.set(this.texts.fileTooLarge);
			} else {
				const ext = blob.type === 'image/jpeg' ? 'jpg' : 'png';

				this._add(blob, `screenshot-${Date.now()}.${ext}`, area);
			}
		} catch {
			this.feedbackService.error.set(this.texts.error);
		} finally {
			this.capturing.set(false);
			this._messageInput()?.nativeElement.focus();
		}
	}

	protected _remove(id: number): void {
		const file = this.files().find(item => item.id === id);

		if (file) this._revoke(file);

		this.files.update(files => files.filter(item => item.id !== id));
	}

	/** Opens a draft image in the image editor; `@wawjs/ngx-fabric` and Fabric load on first use. */
	protected async _edit(file: ComposerFile): Promise<void> {
		this.editing.set(file);

		if (this._editorType()) return;

		try {
			const { FabricImageEditorComponent } = await import('@wawjs/ngx-fabric');

			this._editorType.set(FabricImageEditorComponent);
		} catch {
			this.editing.set(null);
			this.feedbackService.error.set(this.texts.error);
		}
	}

	private _edited(id: number, result: FabricImageEditorResult): void {
		const previous = this.files().find(item => item.id === id);

		if (previous) {
			this._revoke(previous);

			const name =
				previous.name.replace(/\.[^.]+$/, '') +
				`.${result.format === 'jpeg' ? 'jpg' : result.format}`;
			const preview = this._document.defaultView?.URL.createObjectURL(result.blob) ?? null;

			this.files.update(files =>
				files.map(item =>
					item.id === id ? { ...item, file: result.blob, name, preview } : item,
				),
			);
		}

		this._closeEditor();
	}

	private _closeEditor(): void {
		this._editorRef?.destroy();
		this._editorRef = null;
		this.editing.set(null);
		setTimeout(() => this._messageInput()?.nativeElement.focus());
	}

	/** Escape leaves the image editor or the picker, then the chat, then closes the panel. */
	protected _onEscape(): void {
		// Escape while typing a text in the editor only ends the text.
		if (this.editing()) {
			if (!(this._document.activeElement instanceof HTMLTextAreaElement)) this._closeEditor();
		} else if (this.picking()) this.picking.set(false);
		else if (this.feedbackService.sessionId()) this.feedbackService.select(null);
		else if (this.feedbackService.isOpen()) this.feedbackService.close();
	}

	private _add(file: Blob, name: string, area?: FeedbackArea): void {
		const url = this._document.defaultView?.URL;
		const preview =
			file.type.startsWith('image/') && url?.createObjectURL
				? url.createObjectURL(file)
				: null;

		this.files.update(files => [...files, { id: ++this._fileId, file, name, preview, area }]);
	}

	private _revoke(file: ComposerFile): void {
		if (file.preview) this._document.defaultView?.URL.revokeObjectURL(file.preview);
	}

	/** The message field grows with its text, up to its max height. */
	private _resize(): void {
		const field = this._messageInput()?.nativeElement;

		if (!field) return;

		field.style.height = 'auto';

		if (field.value) field.style.height = `${field.scrollHeight + 2}px`;
	}

	protected _value(event: Event): string {
		return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
	}

	private _saveName(): void {
		if (!this.feedbackService.userName() && this.name().trim())
			this.feedbackService.setName(this.name());
	}
}
