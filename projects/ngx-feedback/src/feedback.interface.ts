import { InjectionToken } from '@angular/core';

/** What a session is about: a page of the app, or an idea for a page that does not exist yet. */
export type FeedbackKind = 'page' | 'idea';

/** A chat about one page (`feedbackSessions/{id}`). */
export interface FeedbackSession {
	id: string;
	projectId: string;
	pageId: string;
	/** The route path, `''` for ideas. */
	path: string;
	kind: FeedbackKind;
	title: string;
	userId: string;
	userName: string;
	createdAt: number;
}

/** One message in a session (`feedbackMessages/{id}`). */
export interface FeedbackMessage {
	id: string;
	projectId: string;
	sessionId: string;
	pageId: string;
	userId: string;
	userName: string;
	text: string;
	createdAt: number;
	/** The team built or changed something based on this message. Only the team sets it. */
	isUsed: boolean;
	/** Written by the team through the webart-work MCP. */
	fromTeam: boolean;
}

/** What a page is for, written by the team (`feedbackPages/{pageId}`). */
export interface FeedbackPage {
	id: string;
	projectId: string;
	path: string;
	title: string;
	info: string;
	updatedAt: number;
}

/** Who writes. `id` is the Firebase Auth uid of the feedback app (anonymous sign-in is enough). */
export interface FeedbackUser {
	id: string;
	name?: string;
}

/** A document of a query or a single read, as the modular Firebase SDK returns it. */
export interface FeedbackSnapshotDoc {
	id: string;
	data: () => unknown;
	exists?: () => boolean;
}

/**
 * The Firestore helpers the package needs. They match the modular Firebase SDK, so an app returns
 * `{ db: getFirestore(app), collection, doc, query, where, onSnapshot, addDoc }` from `firebase/firestore`.
 * The app owns the Firebase setup (usually a second, named Firebase app); the package never imports the SDK.
 */
export interface NgxFeedbackFirestore {
	db: unknown;
	collection: (db: any, path: string) => any;
	doc: (db: any, path: string, id: string) => any;
	query: (ref: any, ...constraints: any[]) => any;
	where: (field: string, op: '==', value: unknown) => any;
	onSnapshot: (
		ref: any,
		next: (snapshot: any) => void,
		error?: (error: unknown) => void,
	) => () => void;
	addDoc: (ref: any, data: any) => Promise<{ id: string }>;
}

/** Every visible text of the panel, so an app can pass its translations. */
export interface NgxFeedbackTexts {
	title: string;
	close: string;
	back: string;
	thisPage: string;
	ideas: string;
	noSessions: string;
	noIdeas: string;
	newSession: string;
	newIdea: string;
	sessionTitle: string;
	start: string;
	yourName: string;
	message: string;
	send: string;
	noMessages: string;
	team: string;
	used: string;
	loading: string;
	error: string;
}

export const DEFAULT_FEEDBACK_TEXTS: NgxFeedbackTexts = {
	title: 'Feedback',
	close: 'Close',
	back: 'Back to sessions',
	thisPage: 'This page',
	ideas: 'New page ideas',
	noSessions: 'Nobody has discussed this page yet. Start the first session.',
	noIdeas: 'No ideas yet. Describe a page you would like to have.',
	newSession: 'What do you want to discuss on this page?',
	newIdea: 'Which page is missing?',
	sessionTitle: 'Topic',
	start: 'Start',
	yourName: 'Your name',
	message: 'Message',
	send: 'Send',
	noMessages: 'No messages yet.',
	team: 'Team',
	used: 'Used by the team',
	loading: 'Loading…',
	error: 'Something went wrong. Try again.',
};

export interface NgxFeedbackConfig {
	/** The project id in the webart-work MCP (`list_projects`). */
	projectId: string;

	/** Returns the Firestore helpers (lazy, so the Firebase SDK loads on first use). */
	firestore: () => NgxFeedbackFirestore | Promise<NgxFeedbackFirestore>;

	/** The signed-in user of the feedback app, asked for before the first write (for example after `signInAnonymously`). */
	user: () => FeedbackUser | Promise<FeedbackUser>;

	/** Key combination that opens and closes the panel. Defaults to `alt+shift+f`; `''` turns it off. */
	hotkey?: string;

	/** Who may see the panel, for example only signed-in users or staging. Read in a `computed`, so signals work. Defaults to everyone. */
	visible?: () => boolean;

	/** Translated texts; missing ones fall back to English. */
	texts?: Partial<NgxFeedbackTexts>;
}

export const NGX_FEEDBACK_CONFIG = new InjectionToken<NgxFeedbackConfig>('NGX_FEEDBACK_CONFIG');
