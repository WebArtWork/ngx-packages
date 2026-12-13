// Pure helpers. Keep feedbackPath and feedbackPageId in step with the webart-work MCP
// (it.webart.work server/mcp/workflow.core.js), which computes the same ids.

/** A route path without query and hash, with one leading slash and no trailing one: `/products/12`. */
export function feedbackPath(url: string): string {
	const raw = (url || '').trim().slice(0, 300).split(/[?#]/)[0];
	const path = ('/' + raw).replace(/\/+/g, '/').replace(/\/$/, '');

	return path || '/';
}

/** `<projectId>_<path with / as ~>`, because a Firestore id can not hold a slash. */
export function feedbackPageId(projectId: string, url: string): string {
	return `${projectId}_${feedbackPath(url).replace(/\//g, '~')}`;
}

/** The page id of sessions about pages that do not exist yet. A path id always has a `~`, so they never clash. */
export function feedbackIdeaPageId(projectId: string): string {
	return `${projectId}_new`;
}

export interface FeedbackHotkey {
	key: string;
	ctrl: boolean;
	alt: boolean;
	shift: boolean;
	meta: boolean;
}

/** Parses a combination such as `alt+shift+f` or `Ctrl+Shift+K`. Returns null when it has no key. */
export function parseHotkey(value: string): FeedbackHotkey | null {
	const parts = (value || '')
		.toLowerCase()
		.split('+')
		.map(part => part.trim())
		.filter(Boolean);
	const modifiers = new Set(
		parts.filter(part =>
			['ctrl', 'control', 'alt', 'option', 'shift', 'meta', 'cmd'].includes(part),
		),
	);
	const key = parts.find(part => !modifiers.has(part));

	if (!key) return null;

	return {
		key,
		ctrl: modifiers.has('ctrl') || modifiers.has('control'),
		alt: modifiers.has('alt') || modifiers.has('option'),
		shift: modifiers.has('shift'),
		meta: modifiers.has('meta') || modifiers.has('cmd'),
	};
}

/**
 * Does a key press match the combination? Letters and digits are compared by `code`, because Alt and Shift
 * change `key` (Alt+F types `ƒ` on a Mac).
 */
export function matchesHotkey(
	event: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>,
	hotkey: FeedbackHotkey | null,
): boolean {
	if (!hotkey) return false;

	if (
		event.ctrlKey !== hotkey.ctrl ||
		event.altKey !== hotkey.alt ||
		event.shiftKey !== hotkey.shift ||
		event.metaKey !== hotkey.meta
	) {
		return false;
	}

	if (/^[a-z]$/.test(hotkey.key)) return event.code === `Key${hotkey.key.toUpperCase()}`;

	if (/^[0-9]$/.test(hotkey.key)) return event.code === `Digit${hotkey.key}`;

	return (event.key || '').toLowerCase() === hotkey.key;
}
