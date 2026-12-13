import { afterEach, describe, expect, it } from 'vitest';
import { containsRect, feedbackSelector, rectFromPoints } from './feedback.capture';

describe('feedback capture helpers', () => {
	afterEach(() => document.body.replaceChildren());

	it('builds a rectangle from a drag in any direction', () => {
		expect(rectFromPoints({ x: 50, y: 40 }, { x: 10, y: 100 })).toEqual({
			x: 10,
			y: 40,
			width: 40,
			height: 60,
		});
	});

	it('checks that an element holds the whole area, with a pixel of tolerance', () => {
		const outer = { x: 0, y: 0, width: 100, height: 100 };

		expect(containsRect(outer, { x: 10, y: 10, width: 90.5, height: 20 })).toBe(true);
		expect(containsRect(outer, { x: 10, y: 10, width: 120, height: 20 })).toBe(false);
	});

	it('names an element with a short selector: id first, then classes and position', () => {
		document.body.innerHTML = `
			<main id="app">
				<section class="hero ng-star-inserted"></section>
				<section class="prices card big extra"><p>One</p><p>Two</p></section>
			</main>`;

		const second = document.querySelectorAll('p')[1];

		expect(feedbackSelector(second)).toBe(
			'main#app > section.prices.card:nth-of-type(2) > p:nth-of-type(2)',
		);
		expect(feedbackSelector(document.querySelector('.hero'))).toBe(
			'main#app > section.hero:nth-of-type(1)',
		);
		expect(feedbackSelector(null)).toBe('');
	});
});
