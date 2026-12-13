import { DOCUMENT } from '@angular/common';
import {
	Component,
	ElementRef,
	afterNextRender,
	computed,
	inject,
	input,
	output,
	signal,
	viewChild,
} from '@angular/core';
import { FeedbackRect, elementAt, rectFromPoints } from './feedback.capture';
import { NgxFeedbackTexts } from './feedback.interface';

/** Smaller drags than this count as a click on an element. */
const MIN_DRAG = 8;

/**
 * A full screen layer to point at a part of the page, like a screenshot tool: drag a rectangle, or click to take
 * the element under the pointer. Enter takes the whole screen, Escape cancels.
 */
@Component({
	selector: 'ngx-feedback-picker',
	host: {
		class: 'ngx-feedback-picker',
		role: 'dialog',
		'aria-modal': 'true',
		'[attr.aria-label]': 'texts().selectArea',
		tabindex: '-1',
		'(pointerdown)': '_down($event)',
		'(pointermove)': '_move($event)',
		'(pointerup)': '_up($event)',
		'(keydown.enter)': '_whole($event)',
		'(keydown.escape)': '_cancel($event)',
	},
	template: `
		@if (box(); as box) {
			<div
				class="ngx-feedback-picker__box"
				[style.left.px]="box.x"
				[style.top.px]="box.y"
				[style.width.px]="box.width"
				[style.height.px]="box.height"
			></div>
		} @else {
			<div class="ngx-feedback-picker__shade"></div>
		}
		<div #bar class="ngx-feedback-picker__bar" (pointerdown)="$event.stopPropagation()">
			<p class="ngx-feedback-picker__hint">{{ texts().pickHint }}</p>
			<button type="button" class="ngx-feedback-picker__button" (click)="_whole($event)">
				{{ texts().pickWhole }}
			</button>
			<button type="button" class="ngx-feedback-picker__button" (click)="_cancel($event)">
				{{ texts().cancel }}
			</button>
		</div>
	`,
	styles: `
		:host {
			position: fixed;
			z-index: 2147483000;
			inset: 0;
			cursor: crosshair;
			touch-action: none;
			user-select: none;
			font-family: var(--ff-base, inherit);
		}
		:host:focus {
			outline: none;
		}
		.ngx-feedback-picker__shade {
			position: absolute;
			inset: 0;
			background: rgb(0 0 0 / 0.25);
		}
		.ngx-feedback-picker__box {
			position: absolute;
			border: 2px solid var(--c-primary, #2563eb);
			border-radius: 2px;
			box-shadow: 0 0 0 100vmax rgb(0 0 0 / 0.35);
			pointer-events: none;
		}
		.ngx-feedback-picker__bar {
			position: absolute;
			top: calc(12px + env(safe-area-inset-top));
			left: 50%;
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			justify-content: center;
			gap: 8px;
			width: max-content;
			max-width: calc(100% - 24px);
			padding: 6px 6px 6px 14px;
			border-radius: 999px;
			background: var(--c-bg-primary, #fff);
			color: var(--c-text, #1f2937);
			box-shadow: var(--shadow-lg, 0 10px 30px rgb(0 0 0 / 0.2));
			transform: translateX(-50%);
			cursor: default;
		}
		.ngx-feedback-picker__hint {
			margin: 0;
			font-size: 0.875rem;
		}
		.ngx-feedback-picker__button {
			min-height: 36px;
			padding: 0 14px;
			border: 1px solid var(--c-border, #e5e7eb);
			border-radius: 999px;
			background: transparent;
			color: inherit;
			font: inherit;
			font-size: 0.875rem;
			cursor: pointer;
		}
		.ngx-feedback-picker__button:focus-visible {
			outline: var(--focus-ring, 2px solid var(--c-primary, #2563eb));
			outline-offset: 2px;
		}
		@media (pointer: coarse) {
			.ngx-feedback-picker__button {
				min-height: 44px;
			}
		}
	`,
})
export class FeedbackPickerComponent {
	readonly texts = input.required<NgxFeedbackTexts>();

	/** The chosen area in viewport pixels. */
	readonly picked = output<FeedbackRect>();
	readonly cancelled = output<void>();

	private readonly _document = inject(DOCUMENT);
	private readonly _host = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly _bar = viewChild<ElementRef<HTMLElement>>('bar');

	private readonly _start = signal<{ x: number; y: number } | null>(null);
	private readonly _end = signal<{ x: number; y: number } | null>(null);
	/** The element under the pointer, framed while nothing is dragged. */
	private readonly _hovered = signal<FeedbackRect | null>(null);

	protected readonly box = computed(() => {
		const start = this._start();
		const end = this._end();

		if (start && end) {
			const rect = rectFromPoints(start, end);

			if (rect.width >= MIN_DRAG || rect.height >= MIN_DRAG) return rect;
		}

		return this._hovered();
	});

	constructor() {
		afterNextRender(() => this._host.nativeElement.focus());
	}

	protected _down(event: PointerEvent): void {
		if (event.button !== 0) return;

		event.preventDefault();
		this._host.nativeElement.setPointerCapture?.(event.pointerId);
		this._start.set({ x: event.clientX, y: event.clientY });
		this._end.set({ x: event.clientX, y: event.clientY });
	}

	protected _move(event: PointerEvent): void {
		if (this._start()) {
			this._end.set({ x: event.clientX, y: event.clientY });

			return;
		}

		this._hovered.set(this._elementRect(event.clientX, event.clientY));
	}

	protected _up(event: PointerEvent): void {
		const start = this._start();

		if (!start) return;

		const rect = rectFromPoints(start, { x: event.clientX, y: event.clientY });

		this._start.set(null);
		this._end.set(null);

		const area =
			rect.width >= MIN_DRAG && rect.height >= MIN_DRAG
				? rect
				: this._elementRect(event.clientX, event.clientY);

		if (area) this.picked.emit(area);
	}

	protected _whole(event: Event): void {
		event.preventDefault();
		event.stopPropagation();

		const view = this._document.defaultView;

		this.picked.emit({
			x: 0,
			y: 0,
			width: view?.innerWidth ?? 0,
			height: view?.innerHeight ?? 0,
		});
	}

	protected _cancel(event: Event): void {
		event.preventDefault();
		event.stopPropagation();
		this.cancelled.emit();
	}

	/** The visible part of the element under a point. */
	private _elementRect(x: number, y: number): FeedbackRect | null {
		if (this._bar()?.nativeElement.contains(this._document.elementFromPoint(x, y))) return null;

		const element = elementAt(this._document, x, y);

		if (!element || element === this._document.documentElement) return null;

		const view = this._document.defaultView;
		const rect = element.getBoundingClientRect();
		const left = Math.max(0, rect.left);
		const top = Math.max(0, rect.top);
		const right = Math.min(view?.innerWidth ?? rect.right, rect.right);
		const bottom = Math.min(view?.innerHeight ?? rect.bottom, rect.bottom);

		return right > left && bottom > top
			? { x: left, y: top, width: right - left, height: bottom - top }
			: null;
	}
}
