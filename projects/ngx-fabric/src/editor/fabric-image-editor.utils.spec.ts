import { describe, expect, it } from 'vitest';
import {
	arrowPath,
	boxFromPoints,
	clipBox,
	fitScale,
	pixelBlock,
} from './fabric-image-editor.utils';

describe('image editor helpers', () => {
	it('builds a box from a drag in any direction', () => {
		expect(boxFromPoints({ x: 50, y: 10 }, { x: 20, y: 70 })).toEqual({
			left: 20,
			top: 10,
			width: 30,
			height: 60,
		});
	});

	it('clips a box to the image and drops an empty one', () => {
		expect(clipBox({ left: -10, top: 5.4, width: 50, height: 300 }, 100, 100)).toEqual({
			left: 0,
			top: 5,
			width: 40,
			height: 95,
		});
		expect(clipBox({ left: 120, top: 0, width: 10, height: 10 }, 100, 100)).toBeNull();
	});

	it('draws an arrow with its head at the end point', () => {
		const path = arrowPath({ x: 0, y: 0 }, { x: 100, y: 0 }, 10);

		expect(path.startsWith('M 0 0 L 100 0 M ')).toBe(true);
		expect(path.endsWith('M 90.99 4.34 L 100 0 L 90.99 -4.34')).toBe(true);
	});

	it('fits an image into the stage without enlarging it', () => {
		expect(fitScale(2000, 1000, 500, 500)).toBe(0.25);
		expect(fitScale(200, 100, 500, 500)).toBe(1);
		expect(fitScale(0, 100, 500, 500)).toBe(1);
	});

	it('uses blocks large enough to hide text: a quarter of the shorter side, 10 to 40 pixels', () => {
		expect(pixelBlock(240, 120)).toBe(30);
		expect(pixelBlock(20, 20)).toBe(10);
		expect(pixelBlock(1000, 800)).toBe(40);
	});
});
