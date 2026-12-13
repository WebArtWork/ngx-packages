export interface EditorPoint {
	x: number;
	y: number;
}

export interface EditorBox {
	left: number;
	top: number;
	width: number;
	height: number;
}

/** The box between two pointer positions, in any drag direction. */
export function boxFromPoints(start: EditorPoint, end: EditorPoint): EditorBox {
	return {
		left: Math.min(start.x, end.x),
		top: Math.min(start.y, end.y),
		width: Math.abs(end.x - start.x),
		height: Math.abs(end.y - start.y),
	};
}

/** The box clipped to the image, rounded to whole pixels; `null` when nothing is left. */
export function clipBox(box: EditorBox, width: number, height: number): EditorBox | null {
	const left = Math.max(0, Math.round(box.left));
	const top = Math.max(0, Math.round(box.top));
	const right = Math.min(width, Math.round(box.left + box.width));
	const bottom = Math.min(height, Math.round(box.top + box.height));

	return right - left >= 1 && bottom - top >= 1
		? { left, top, width: right - left, height: bottom - top }
		: null;
}

/** SVG path data of an arrow from `start` to `end`: the shaft and a two-line head. */
export function arrowPath(start: EditorPoint, end: EditorPoint, head: number): string {
	const angle = Math.atan2(end.y - start.y, end.x - start.x);
	const spread = Math.PI / 7;
	const left = {
		x: end.x - head * Math.cos(angle - spread),
		y: end.y - head * Math.sin(angle - spread),
	};
	const right = {
		x: end.x - head * Math.cos(angle + spread),
		y: end.y - head * Math.sin(angle + spread),
	};
	const n = (value: number) => Math.round(value * 100) / 100;

	return (
		`M ${n(start.x)} ${n(start.y)} L ${n(end.x)} ${n(end.y)} ` +
		`M ${n(left.x)} ${n(left.y)} L ${n(end.x)} ${n(end.y)} L ${n(right.x)} ${n(right.y)}`
	);
}

/** The scale that fits an image into a box without enlarging it. */
export function fitScale(
	width: number,
	height: number,
	boxWidth: number,
	boxHeight: number,
): number {
	if (width <= 0 || height <= 0 || boxWidth <= 0 || boxHeight <= 0) return 1;

	return Math.min(1, boxWidth / width, boxHeight / height);
}

/** The size of the blocks of a blurred area: about 4 blocks across its shorter side, 10 to 40 pixels, so text under it cannot be read. */
export function pixelBlock(width: number, height: number): number {
	return Math.min(40, Math.max(10, Math.round(Math.min(width, height) / 4)));
}
