import { FEEDBACK_MAX_FILE_SIZE, FeedbackArea } from './feedback.interface';

/** A rectangle in viewport pixels, as `getBoundingClientRect()` returns it. */
export interface FeedbackRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** The host element of the panel, left out of every screenshot. */
const PANEL_TAG = 'NGX-FEEDBACK';

/** A short CSS selector of an element, so the team finds it in the code: `main > section.hero:nth-of-type(2)`. */
export function feedbackSelector(element: Element | null): string {
	const parts: string[] = [];

	for (let node = element; node && parts.length < 5; node = node.parentElement) {
		const tag = node.tagName.toLowerCase();

		if (tag === 'html' || tag === 'body') break;

		if (node.id && /^[A-Za-z][\w-]*$/.test(node.id)) {
			parts.unshift(`${tag}#${node.id}`);
			break;
		}

		const classes = [...node.classList]
			.filter(name => /^[A-Za-z][\w-]*$/.test(name) && !name.startsWith('ng-'))
			.slice(0, 2)
			.map(name => `.${name}`)
			.join('');
		const siblings = node.parentElement
			? [...node.parentElement.children].filter(child => child.tagName === node!.tagName)
			: [];
		const position = siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(node) + 1})` : '';

		parts.unshift(tag + classes + position);
	}

	return parts.join(' > ');
}

/** Whether `outer` contains `inner`, with a pixel of tolerance for rounding. */
export function containsRect(outer: FeedbackRect, inner: FeedbackRect): boolean {
	return (
		outer.x <= inner.x + 1 &&
		outer.y <= inner.y + 1 &&
		outer.x + outer.width >= inner.x + inner.width - 1 &&
		outer.y + outer.height >= inner.y + inner.height - 1
	);
}

/** The rectangle from two pointer positions, in any drag direction. */
export function rectFromPoints(
	start: { x: number; y: number },
	end: { x: number; y: number },
): FeedbackRect {
	return {
		x: Math.min(start.x, end.x),
		y: Math.min(start.y, end.y),
		width: Math.abs(end.x - start.x),
		height: Math.abs(end.y - start.y),
	};
}

/** The element under a point, skipping the panel and the picker overlay. */
export function elementAt(document: Document, x: number, y: number): Element | null {
	return (
		document
			.elementsFromPoint(x, y)
			.find(element => !element.closest(PANEL_TAG.toLowerCase())) ?? null
	);
}

/** Where on the page the area is and what is in its middle, saved with the screenshot. */
export function feedbackArea(document: Document, rect: FeedbackRect): FeedbackArea {
	const view = document.defaultView;

	return {
		x: Math.round(rect.x + (view?.scrollX ?? 0)),
		y: Math.round(rect.y + (view?.scrollY ?? 0)),
		width: Math.round(rect.width),
		height: Math.round(rect.height),
		viewportWidth: view?.innerWidth ?? 0,
		viewportHeight: view?.innerHeight ?? 0,
		selector: feedbackSelector(
			elementAt(document, rect.x + rect.width / 2, rect.y + rect.height / 2),
		),
	};
}

/**
 * A screenshot of a part of the page (viewport pixels), without the panel. It renders the smallest element that
 * holds the whole area, not the whole page, and loads `modern-screenshot` only when someone takes one.
 */
export async function captureArea(document: Document, rect: FeedbackRect): Promise<Blob> {
	const view = document.defaultView;
	let holder = elementAt(document, rect.x + rect.width / 2, rect.y + rect.height / 2);

	while (
		holder &&
		holder !== document.body &&
		!containsRect(holder.getBoundingClientRect(), rect)
	)
		holder = holder.parentElement;

	const root = (holder ?? document.body) as HTMLElement;
	const box = root.getBoundingClientRect();
	const scale = Math.min(view?.devicePixelRatio || 1, 2);
	const { domToCanvas } = await import('modern-screenshot');
	const source = await domToCanvas(root, {
		scale,
		backgroundColor: view?.getComputedStyle(document.body).backgroundColor || '#fff',
		filter: node => !(node instanceof Element && node.tagName === PANEL_TAG),
		maximumCanvasSize: 16384,
	});
	// The canvas may be smaller than asked for when the element was larger than the canvas limit.
	const ratio = source.width / Math.max(box.width, 1);
	const canvas = document.createElement('canvas');

	canvas.width = Math.max(1, Math.round(rect.width * ratio));
	canvas.height = Math.max(1, Math.round(rect.height * ratio));
	canvas
		.getContext('2d')
		?.drawImage(
			source,
			(rect.x - box.x) * ratio,
			(rect.y - box.y) * ratio,
			rect.width * ratio,
			rect.height * ratio,
			0,
			0,
			canvas.width,
			canvas.height,
		);

	const png = await toBlob(canvas, 'image/png');

	return png.size <= FEEDBACK_MAX_FILE_SIZE ? png : toBlob(canvas, 'image/jpeg', 0.85);
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			blob => (blob ? resolve(blob) : reject(new Error('ngx-feedback: empty screenshot'))),
			type,
			quality,
		),
	);
}
