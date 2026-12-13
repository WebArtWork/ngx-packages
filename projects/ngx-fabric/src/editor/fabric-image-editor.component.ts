import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
	Component,
	DestroyRef,
	ElementRef,
	PLATFORM_ID,
	afterNextRender,
	computed,
	inject,
	input,
	output,
	signal,
	viewChild,
} from '@angular/core';
import {
	Canvas,
	Ellipse,
	FabricImage,
	FabricObject,
	IText,
	Path,
	PencilBrush,
	Rect,
	type TPointerEventInfo,
} from 'fabric';
import {
	DEFAULT_FABRIC_IMAGE_EDITOR_COLORS,
	DEFAULT_FABRIC_IMAGE_EDITOR_LABELS,
	DEFAULT_FABRIC_IMAGE_EDITOR_WIDTHS,
	FABRIC_IMAGE_EDITOR_TOOLS,
	type FabricImageEditorColor,
	type FabricImageEditorFormat,
	type FabricImageEditorInput,
	type FabricImageEditorLabels,
	type FabricImageEditorResult,
	type FabricImageEditorTool,
	type FabricImageEditorTools,
} from './fabric-image-editor.interfaces';
import {
	type EditorPoint,
	arrowPath,
	boxFromPoints,
	clipBox,
	fitScale,
	pixelBlock,
} from './fabric-image-editor.utils';

const MAX_HISTORY = 50;
/** Smaller drags than this (screen pixels) do not create a shape. */
const MIN_DRAG = 4;

/** Tools that draw by dragging over the image. */
const DRAG_TOOLS: FabricImageEditorTool[] = ['arrow', 'rect', 'ellipse', 'blur', 'crop'];

/** Icon paths of the toolbar (24 x 24, stroked). */
const ICONS: Record<FabricImageEditorTool | 'undo' | 'redo' | 'delete', string> = {
	select: 'M5 3l13 8-6 1.5L9 19z',
	pen: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
	highlighter: 'M9 15l-4 5h5l2-2M9 15l7-11 4 3-7 11zM9 15l4 3',
	arrow: 'M5 19L19 5M10 5h9v9',
	rect: 'M4 6h16v12H4z',
	ellipse: 'M12 6c4.4 0 8 2.7 8 6s-3.6 6-8 6-8-2.7-8-6 3.6-6 8-6z',
	text: 'M5 6V4h14v2M12 4v16M9 20h6',
	blur: 'M4 4h4v4H4zM12 4h4v4h-4zM8 8h4v4H8zM16 8h4v4h-4zM4 12h4v4H4zM12 12h4v4h-4zM8 16h4v4H8zM16 16h4v4h-4z',
	crop: 'M6 2v16h16M2 6h16v16',
	undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
	redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
	delete: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
};

/**
 * An image editor on a Fabric canvas: pen, highlighter, arrows, shapes, text, blur, crop, colors, line widths,
 * undo and redo. It fills its container and has no frame of its own: place it on a page, or in the modal or
 * overlay of the feature that uses it. `saved` gives the edited image at its full size.
 */
@Component({
	selector: 'ngx-fabric-image-editor',
	host: {
		class: 'ngx-fabric-image-editor',
		'(keydown)': '_onKeydown($event)',
	},
	template: `
		<div
			class="ngx-fabric-image-editor__bar"
			role="toolbar"
			[attr.aria-label]="texts().toolbar"
		>
			<div class="ngx-fabric-image-editor__group">
				@for (item of visibleTools(); track item) {
					<button
						type="button"
						class="ngx-fabric-image-editor__button"
						[attr.aria-label]="texts()[item]"
						[attr.title]="texts()[item]"
						[attr.aria-pressed]="tool() === item"
						(click)="setTool(item)"
					>
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path [attr.d]="icons[item]" />
						</svg>
					</button>
				}
			</div>
			<div
				class="ngx-fabric-image-editor__group"
				role="group"
				[attr.aria-label]="texts().color"
			>
				@for (item of colors(); track item.value) {
					<button
						type="button"
						class="ngx-fabric-image-editor__swatch"
						[style.--swatch]="item.value"
						[attr.aria-label]="texts().color + ': ' + item.name"
						[attr.title]="item.name"
						[attr.aria-pressed]="color() === item.value"
						(click)="setColor(item.value)"
					></button>
				}
			</div>
			<div
				class="ngx-fabric-image-editor__group"
				role="group"
				[attr.aria-label]="texts().width"
			>
				@for (item of widths(); track item) {
					<button
						type="button"
						class="ngx-fabric-image-editor__button"
						[attr.aria-label]="texts().width + ': ' + item"
						[attr.title]="texts().width + ': ' + item"
						[attr.aria-pressed]="width() === item"
						(click)="setWidth(item)"
					>
						<span class="ngx-fabric-image-editor__line" [style.height.px]="item"></span>
					</button>
				}
			</div>
			<div class="ngx-fabric-image-editor__group">
				<button
					type="button"
					class="ngx-fabric-image-editor__button"
					[attr.aria-label]="texts().undo"
					[attr.title]="texts().undo"
					[disabled]="!canUndo()"
					(click)="undo()"
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="icons.undo" /></svg>
				</button>
				<button
					type="button"
					class="ngx-fabric-image-editor__button"
					[attr.aria-label]="texts().redo"
					[attr.title]="texts().redo"
					[disabled]="!canRedo()"
					(click)="redo()"
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="icons.redo" /></svg>
				</button>
				<button
					type="button"
					class="ngx-fabric-image-editor__button"
					[attr.aria-label]="texts().delete"
					[attr.title]="texts().delete"
					[disabled]="!hasSelection()"
					(click)="deleteSelected()"
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path [attr.d]="icons.delete" />
					</svg>
				</button>
			</div>
		</div>

		<div #stage class="ngx-fabric-image-editor__stage">
			<canvas #canvas></canvas>
			@if (status() !== 'ready') {
				<p class="ngx-fabric-image-editor__status" role="status">
					{{ status() === 'error' ? texts().loadError : texts().loading }}
				</p>
			}
		</div>

		<div class="ngx-fabric-image-editor__actions">
			<button
				type="button"
				class="ngx-fabric-image-editor__action"
				(click)="cancelled.emit()"
			>
				{{ texts().cancel }}
			</button>
			<button
				type="button"
				class="ngx-fabric-image-editor__action ngx-fabric-image-editor__action--primary"
				[disabled]="status() !== 'ready' || isSaving()"
				(click)="save()"
			>
				{{ texts().save }}
			</button>
		</div>
	`,
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			gap: 8px;
			width: 100%;
			height: 100%;
			min-height: 0;
			color: var(--c-text, #1f2937);
			font-family: var(--ff-base, inherit);
		}
		.ngx-fabric-image-editor__bar {
			display: flex;
			flex-wrap: wrap;
			gap: 4px 12px;
			align-items: center;
		}
		.ngx-fabric-image-editor__group {
			display: flex;
			flex-wrap: wrap;
			gap: 2px;
			align-items: center;
		}
		.ngx-fabric-image-editor__button,
		.ngx-fabric-image-editor__swatch {
			display: inline-grid;
			place-items: center;
			width: 40px;
			height: 40px;
			padding: 0;
			border: 0;
			border-radius: var(--radius-md, 8px);
			background: transparent;
			color: inherit;
			cursor: pointer;
		}
		.ngx-fabric-image-editor__button:hover:not(:disabled) {
			background: var(--c-bg-secondary, #f3f4f6);
		}
		.ngx-fabric-image-editor__button[aria-pressed='true'] {
			background: var(--c-primary, #2563eb);
			color: var(--c-on-primary, #fff);
		}
		.ngx-fabric-image-editor__button:disabled {
			opacity: 0.4;
			cursor: not-allowed;
		}
		.ngx-fabric-image-editor__button svg {
			width: 22px;
			height: 22px;
			fill: none;
			stroke: currentColor;
			stroke-width: 1.8;
			stroke-linecap: round;
			stroke-linejoin: round;
		}
		.ngx-fabric-image-editor__swatch::before {
			content: '';
			width: 22px;
			height: 22px;
			border: 1px solid rgb(0 0 0 / 0.25);
			border-radius: 50%;
			background: var(--swatch);
		}
		.ngx-fabric-image-editor__swatch[aria-pressed='true']::before {
			outline: 2px solid var(--c-primary, #2563eb);
			outline-offset: 2px;
		}
		.ngx-fabric-image-editor__line {
			width: 22px;
			border-radius: 999px;
			background: currentColor;
		}
		.ngx-fabric-image-editor__button:focus-visible,
		.ngx-fabric-image-editor__swatch:focus-visible,
		.ngx-fabric-image-editor__action:focus-visible {
			outline: var(--focus-ring, 2px solid var(--c-primary, #2563eb));
			outline-offset: 2px;
		}
		.ngx-fabric-image-editor__stage {
			position: relative;
			display: grid;
			place-items: center;
			flex: 1;
			min-height: 160px;
			overflow: hidden;
			border-radius: var(--radius-md, 8px);
			background: repeating-conic-gradient(#e5e7eb 0 25%, #f9fafb 0 50%) 0 0 / 16px 16px;
			touch-action: none;
		}
		.ngx-fabric-image-editor__status {
			position: absolute;
			margin: 0;
			color: var(--c-text-muted, #6b7280);
		}
		.ngx-fabric-image-editor__actions {
			display: flex;
			justify-content: flex-end;
			gap: 8px;
		}
		.ngx-fabric-image-editor__action {
			min-height: 40px;
			padding: 0 18px;
			border: 1px solid var(--c-border, #d1d5db);
			border-radius: 20px;
			background: transparent;
			color: inherit;
			font: inherit;
			cursor: pointer;
		}
		.ngx-fabric-image-editor__action--primary {
			border-color: var(--c-primary, #2563eb);
			background: var(--c-primary, #2563eb);
			color: var(--c-on-primary, #fff);
		}
		.ngx-fabric-image-editor__action:disabled {
			opacity: 0.5;
			cursor: not-allowed;
		}
		@media (pointer: coarse) {
			.ngx-fabric-image-editor__button,
			.ngx-fabric-image-editor__swatch {
				width: 44px;
				height: 44px;
			}
			.ngx-fabric-image-editor__action {
				min-height: 44px;
			}
		}
	`,
})
export class FabricImageEditorComponent {
	/** The image to edit. */
	readonly image = input.required<FabricImageEditorInput>();
	readonly tools = input<FabricImageEditorTools>({});
	readonly labels = input<Partial<FabricImageEditorLabels>>({});
	readonly colors = input<FabricImageEditorColor[]>(DEFAULT_FABRIC_IMAGE_EDITOR_COLORS);
	readonly widths = input<number[]>(DEFAULT_FABRIC_IMAGE_EDITOR_WIDTHS);
	readonly format = input<FabricImageEditorFormat>('png');
	/** JPEG and WebP quality, 0 to 1. */
	readonly quality = input(0.92);

	readonly saved = output<FabricImageEditorResult>();
	readonly cancelled = output<void>();

	protected readonly icons = ICONS;
	protected readonly texts = computed(() => ({
		...DEFAULT_FABRIC_IMAGE_EDITOR_LABELS,
		...this.labels(),
	}));
	protected readonly visibleTools = computed(() =>
		FABRIC_IMAGE_EDITOR_TOOLS.filter(item => this.tools()[item] !== false),
	);

	readonly tool = signal<FabricImageEditorTool>('pen');
	readonly color = signal(DEFAULT_FABRIC_IMAGE_EDITOR_COLORS[0].value);
	readonly width = signal(DEFAULT_FABRIC_IMAGE_EDITOR_WIDTHS[1]);
	readonly status = signal<'loading' | 'ready' | 'error'>('loading');
	protected readonly isSaving = signal(false);
	protected readonly hasSelection = signal(false);
	private readonly _history = signal<string[]>([]);
	private readonly _index = signal(-1);
	protected readonly canUndo = computed(() => this._index() > 0);
	protected readonly canRedo = computed(() => this._index() < this._history().length - 1);

	private readonly _document = inject(DOCUMENT);
	private readonly _stage = viewChild.required<ElementRef<HTMLElement>>('stage');
	private readonly _canvasEl = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

	private _canvas?: Canvas;
	/** Display size / image size. Lines are drawn in image pixels, so widths are divided by it. */
	private _scale = 1;
	private _start: EditorPoint | null = null;
	private _draft: FabricObject | null = null;
	private _restoring = false;
	private _objectUrl: string | null = null;
	private _resize?: ResizeObserver;

	constructor() {
		const destroyRef = inject(DestroyRef);
		const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

		destroyRef.onDestroy(() => {
			this._resize?.disconnect();
			void this._canvas?.dispose();
			if (this._objectUrl) URL.revokeObjectURL(this._objectUrl);
		});

		if (isBrowser) afterNextRender(() => void this._init());
	}

	setTool(tool: FabricImageEditorTool): void {
		this.tool.set(tool);
		this._applyTool();
	}

	setColor(color: string): void {
		this.color.set(color);
		this._applyBrush();
		this._styleSelection(object => {
			if (object instanceof IText) object.set('fill', color);
			else object.set('stroke', color);
		});
	}

	setWidth(width: number): void {
		this.width.set(width);
		this._applyBrush();
		this._styleSelection(object => {
			if (!(object instanceof IText) && !(object instanceof FabricImage))
				object.set('strokeWidth', this._stroke());
		});
	}

	async undo(): Promise<void> {
		if (this.canUndo()) await this._restore(this._index() - 1);
	}

	async redo(): Promise<void> {
		if (this.canRedo()) await this._restore(this._index() + 1);
	}

	deleteSelected(): void {
		const canvas = this._canvas;
		const objects = canvas?.getActiveObjects() ?? [];

		if (!canvas || !objects.length) return;

		canvas.discardActiveObject();
		objects.forEach(object => canvas.remove(object));
		canvas.requestRenderAll();
		this._commit();
	}

	async save(): Promise<void> {
		const canvas = this._canvas;

		if (!canvas || this.isSaving()) return;

		this.isSaving.set(true);

		try {
			canvas.discardActiveObject();
			canvas.renderAll();

			const element = canvas.toCanvasElement(1);
			const format = this.format();
			const blob = await new Promise<Blob | null>(resolve =>
				element.toBlob(resolve, `image/${format}`, this.quality()),
			);

			if (blob)
				this.saved.emit({ blob, format, width: element.width, height: element.height });
		} finally {
			this.isSaving.set(false);
		}
	}

	protected _onKeydown(event: KeyboardEvent): void {
		const editing = (this._canvas?.getActiveObject() as IText | undefined)?.isEditing;
		const key = event.key.toLowerCase();

		if (editing) return;

		if ((event.ctrlKey || event.metaKey) && key === 'z') {
			event.preventDefault();
			void (event.shiftKey ? this.redo() : this.undo());
		} else if ((event.ctrlKey || event.metaKey) && key === 'y') {
			event.preventDefault();
			void this.redo();
		} else if ((key === 'delete' || key === 'backspace') && this.hasSelection()) {
			event.preventDefault();
			this.deleteSelected();
		}
	}

	private async _init(): Promise<void> {
		const canvas = new Canvas(this._canvasEl().nativeElement, {
			preserveObjectStacking: true,
			selection: false,
			uniformScaling: false,
		});

		this._canvas = canvas;

		canvas.on('mouse:down', event => this._down(event));
		canvas.on('mouse:move', event => this._move(event));
		canvas.on('mouse:up', event => this._up(event));
		canvas.on('path:created', ({ path }) => {
			path.set({ originX: 'left', originY: 'top' });
			this._commit();
		});
		canvas.on('object:modified', () => this._commit());
		canvas.on('text:editing:exited', () => this._commit());
		canvas.on('selection:created', () => this.hasSelection.set(true));
		canvas.on('selection:updated', () => this.hasSelection.set(true));
		canvas.on('selection:cleared', () => this.hasSelection.set(false));

		try {
			const source = this.image();
			const url =
				typeof source === 'string'
					? source
					: (this._objectUrl = URL.createObjectURL(source));
			const background = await FabricImage.fromURL(url, { crossOrigin: 'anonymous' });

			this._setBackground(background);
			this.status.set('ready');
			this._applyTool();
			this._commit();

			this._resize = new ResizeObserver(() => this._fit());
			this._resize.observe(this._stage().nativeElement);
		} catch {
			this.status.set('error');
		}
	}

	private _setBackground(background: FabricImage): void {
		const canvas = this._canvas!;

		background.set({ left: 0, top: 0, originX: 'left', originY: 'top' });
		canvas.backgroundImage = background;
		canvas.setDimensions({ width: background.width, height: background.height });
		this._fit();
	}

	/** Shows the whole image in the stage; the canvas keeps the full image size. */
	private _fit(): void {
		const canvas = this._canvas;
		const stage = this._stage().nativeElement;

		if (!canvas) return;

		this._scale = fitScale(
			canvas.width,
			canvas.height,
			stage.clientWidth - 2,
			stage.clientHeight - 2,
		);
		canvas.setDimensions(
			{
				width: `${Math.floor(canvas.width * this._scale)}px`,
				height: `${Math.floor(canvas.height * this._scale)}px`,
			},
			{ cssOnly: true },
		);
		canvas.calcOffset();
		this._applyBrush();
		canvas.requestRenderAll();
	}

	private _stroke(): number {
		return this.width() / this._scale;
	}

	private _applyTool(): void {
		const canvas = this._canvas;
		const tool = this.tool();

		if (!canvas) return;

		const selecting = tool === 'select';

		canvas.isDrawingMode = tool === 'pen' || tool === 'highlighter';
		canvas.selection = selecting;
		canvas.skipTargetFind = !selecting;
		canvas.defaultCursor = selecting ? 'default' : 'crosshair';

		if (!selecting) canvas.discardActiveObject();

		this._applyBrush();
		canvas.requestRenderAll();
	}

	private _applyBrush(): void {
		const canvas = this._canvas;

		if (!canvas?.isDrawingMode) return;

		const highlighter = this.tool() === 'highlighter';
		const brush = new PencilBrush(canvas);

		brush.color = highlighter ? `${this.color()}66` : this.color();
		brush.width = this._stroke() * (highlighter ? 4 : 1);
		brush.strokeLineCap = highlighter ? 'square' : 'round';
		canvas.freeDrawingBrush = brush;
	}

	private _styleSelection(change: (object: FabricObject) => void): void {
		const canvas = this._canvas;
		const objects = canvas?.getActiveObjects() ?? [];

		if (!canvas || !objects.length) return;

		objects.forEach(change);
		canvas.requestRenderAll();
		this._commit();
	}

	private _down(event: TPointerEventInfo): void {
		const canvas = this._canvas;
		const tool = this.tool();

		if (!canvas || this.status() !== 'ready') return;

		if (tool === 'text') {
			this._addText(event.scenePoint);

			return;
		}

		if (!DRAG_TOOLS.includes(tool)) return;

		this._start = { x: event.scenePoint.x, y: event.scenePoint.y };
	}

	private _move(event: TPointerEventInfo): void {
		const canvas = this._canvas;
		const start = this._start;

		if (!canvas || !start) return;

		const end = { x: event.scenePoint.x, y: event.scenePoint.y };

		if (this._draft) canvas.remove(this._draft);

		this._draft = this._shape(start, end);

		if (this._draft) {
			this._restoring = true;
			canvas.add(this._draft);
			this._restoring = false;
		}

		canvas.requestRenderAll();
	}

	private _up(event: TPointerEventInfo): void {
		const canvas = this._canvas;
		const start = this._start;
		const draft = this._draft;

		this._start = null;
		this._draft = null;

		if (!canvas || !start) return;

		const end = { x: event.scenePoint.x, y: event.scenePoint.y };
		const dragged = Math.hypot(end.x - start.x, end.y - start.y) * this._scale >= MIN_DRAG;
		const tool = this.tool();

		if (draft && (tool === 'blur' || tool === 'crop' || !dragged)) canvas.remove(draft);
		if (!dragged) return void canvas.requestRenderAll();

		if (tool === 'blur') this._blur(start, end);
		else if (tool === 'crop') void this._crop(start, end);
		else if (draft) {
			draft.set({ selectable: true, evented: true });
			draft.setCoords();
			this._commit();
		}

		canvas.requestRenderAll();
	}

	/** The shape a drag draws so far; blur and crop show a dashed frame. */
	private _shape(start: EditorPoint, end: EditorPoint): FabricObject | null {
		const stroke = this._stroke();
		const common = {
			originX: 'left' as const,
			originY: 'top' as const,
			stroke: this.color(),
			strokeWidth: stroke,
			strokeUniform: true,
			fill: 'transparent',
			selectable: false,
			evented: false,
		};
		const box = boxFromPoints(start, end);

		switch (this.tool()) {
			case 'arrow':
				return new Path(arrowPath(start, end, Math.max(12, stroke * 4)), {
					...common,
					strokeLineCap: 'round',
					strokeLineJoin: 'round',
				});
			case 'rect':
				return new Rect({ ...common, ...box });
			case 'ellipse':
				return new Ellipse({
					...common,
					left: box.left,
					top: box.top,
					rx: box.width / 2,
					ry: box.height / 2,
				});
			case 'blur':
			case 'crop':
				return new Rect({
					...common,
					...box,
					stroke: '#111827',
					strokeWidth: 1 / this._scale,
					strokeDashArray: [6 / this._scale, 4 / this._scale],
					fill: 'rgb(255 255 255 / 0.2)',
				});
			default:
				return null;
		}
	}

	private _addText(point: { x: number; y: number }): void {
		const canvas = this._canvas!;
		const text = new IText(this.texts().newText, {
			originX: 'left',
			originY: 'top',
			left: point.x,
			top: point.y,
			fill: this.color(),
			fontSize: Math.round(22 / this._scale),
			fontFamily: 'system-ui, sans-serif',
			fontWeight: '600',
		});

		canvas.add(text);
		this.setTool('select');
		canvas.setActiveObject(text);
		text.enterEditing();
		text.selectAll();
		this._commit();
	}

	/** Covers an area with large pixels of the image under it, to hide private data. */
	private _blur(start: EditorPoint, end: EditorPoint): void {
		const canvas = this._canvas!;
		const box = clipBox(boxFromPoints(start, end), canvas.width, canvas.height);
		const background = canvas.backgroundImage as FabricImage | undefined;

		if (!box || !background) return;

		const block = pixelBlock(box.width, box.height);
		const small = this._document.createElement('canvas');
		const result = this._document.createElement('canvas');

		small.width = Math.max(1, Math.ceil(box.width / block));
		small.height = Math.max(1, Math.ceil(box.height / block));
		result.width = box.width;
		result.height = box.height;
		small
			.getContext('2d')
			?.drawImage(
				background.getElement(),
				box.left,
				box.top,
				box.width,
				box.height,
				0,
				0,
				small.width,
				small.height,
			);

		const context = result.getContext('2d');

		if (!context) return;

		context.imageSmoothingEnabled = false;
		context.drawImage(small, 0, 0, result.width, result.height);
		canvas.add(
			new FabricImage(result, {
				originX: 'left',
				originY: 'top',
				left: box.left,
				top: box.top,
			}),
		);
		this._commit();
	}

	/** Keeps only the area: everything drawn so far becomes part of the image. */
	private async _crop(start: EditorPoint, end: EditorPoint): Promise<void> {
		const canvas = this._canvas!;
		const box = clipBox(boxFromPoints(start, end), canvas.width, canvas.height);

		if (!box) return;

		canvas.discardActiveObject();

		const element = canvas.toCanvasElement(1, box);

		this._restoring = true;
		canvas.remove(...canvas.getObjects());
		this._restoring = false;
		this._setBackground(new FabricImage(element));
		this.setTool('select');
		this._commit();
	}

	/** Saves the current state for undo. */
	private _commit(): void {
		const canvas = this._canvas;

		if (!canvas || this._restoring) return;

		const state = JSON.stringify(canvas.toObject());
		const history = this._history().slice(0, this._index() + 1);

		history.push(state);

		while (history.length > MAX_HISTORY) history.shift();

		this._history.set(history);
		this._index.set(history.length - 1);
	}

	private async _restore(index: number): Promise<void> {
		const canvas = this._canvas;
		const state = this._history()[index];

		if (!canvas || !state) return;

		this._restoring = true;

		try {
			await canvas.loadFromJSON(state);

			const background = canvas.backgroundImage as FabricImage | undefined;

			if (background)
				canvas.setDimensions({ width: background.width, height: background.height });

			this._index.set(index);
			this._fit();
			this._applyTool();
		} finally {
			this._restoring = false;
		}
	}
}
