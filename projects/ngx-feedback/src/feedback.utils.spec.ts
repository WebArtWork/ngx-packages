import { describe, expect, it } from 'vitest';
import {
	feedbackIdeaPageId,
	feedbackPageId,
	feedbackPath,
	matchesHotkey,
	parseHotkey,
} from './feedback.utils';

const press = (
	code: string,
	key: string,
	mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {},
) => ({
	code,
	key,
	ctrlKey: false,
	altKey: false,
	shiftKey: false,
	metaKey: false,
	...mods,
});

describe('feedbackPath and feedbackPageId', () => {
	it('drops query, hash, double and trailing slashes', () => {
		expect(feedbackPath('/products/12/?tab=info#top')).toBe('/products/12');
		expect(feedbackPath('a//b')).toBe('/a/b');
		expect(feedbackPath('')).toBe('/');
		expect(feedbackPath('/')).toBe('/');
	});

	it('builds ids the MCP computes the same way', () => {
		expect(feedbackPageId('P1', '/')).toBe('P1_~');
		expect(feedbackPageId('P1', '/products/12?x=1')).toBe('P1_~products~12');
		expect(feedbackIdeaPageId('P1')).toBe('P1_new');
		expect(feedbackPageId('P1', '/new')).not.toBe(feedbackIdeaPageId('P1'));
	});
});

describe('hotkeys', () => {
	it('parses modifiers in any case and order', () => {
		expect(parseHotkey('Shift+Alt+F')).toEqual({
			key: 'f',
			ctrl: false,
			alt: true,
			shift: true,
			meta: false,
		});
		expect(parseHotkey('ctrl+shift')).toBeNull();
		expect(parseHotkey('')).toBeNull();
	});

	it('matches letters by code, so Alt on a Mac still works', () => {
		const hotkey = parseHotkey('alt+shift+f');

		expect(matchesHotkey(press('KeyF', 'Ï', { altKey: true, shiftKey: true }), hotkey)).toBe(
			true,
		);
		expect(matchesHotkey(press('KeyF', 'F', { shiftKey: true }), hotkey)).toBe(false);
		expect(
			matchesHotkey(
				press('KeyF', 'F', { altKey: true, shiftKey: true, ctrlKey: true }),
				hotkey,
			),
		).toBe(false);
		expect(matchesHotkey(press('KeyG', 'G', { altKey: true, shiftKey: true }), hotkey)).toBe(
			false,
		);
	});

	it('matches digits and named keys', () => {
		expect(
			matchesHotkey(
				press('Digit1', '!', { ctrlKey: true, shiftKey: true }),
				parseHotkey('ctrl+shift+1'),
			),
		).toBe(true);
		expect(matchesHotkey(press('F2', 'F2'), parseHotkey('f2'))).toBe(true);
		expect(matchesHotkey(press('F2', 'F2'), null)).toBe(false);
	});
});
