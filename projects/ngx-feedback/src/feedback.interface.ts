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
	/** Screenshots of page areas and attached files, at most 5. */
	attachments?: FeedbackAttachment[];
}

/** The part of the page a screenshot shows, so the team knows what a person pointed at. */
export interface FeedbackArea {
	/** Position and size in page pixels (scroll included). */
	x: number;
	y: number;
	width: number;
	height: number;
	viewportWidth: number;
	viewportHeight: number;
	/** A CSS selector of the element in the middle of the area. */
	selector: string;
}

/** A stored file of a message. */
export interface FeedbackAttachment {
	url: string;
	name: string;
	mime: string;
	size: number;
	/** Set for a screenshot taken with the area picker. */
	area?: FeedbackArea;
}

/** A file that waits in the composer until the message is sent. */
export interface FeedbackDraft {
	file: Blob;
	name: string;
	area?: FeedbackArea;
}

/** What an upload function gets: the file and the session it belongs to. */
export interface FeedbackUploadRequest {
	file: Blob;
	name: string;
	projectId: string;
	sessionId: string;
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
 * The Firestore helpers the package needs, as in the modular Firebase SDK:
 * `{ db: getFirestore(app), collection, doc, query, where, onSnapshot, addDoc }` from `firebase/firestore`.
 * The package builds them itself; an app passes its own only through the advanced `firestore` option.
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
	/** @deprecated The tabs were replaced by the globe button (`global`). Kept so existing translations compile. */
	thisPage: string;
	/** @deprecated The tabs were replaced by the globe button (`global`). Kept so existing translations compile. */
	ideas: string;
	/** The globe button that switches to the sessions about the whole app. */
	global: string;
	/** Title of the panel and of the breadcrumb for sessions about the whole app. */
	wholeApp: string;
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
	messagePlaceholder: string;
	attachFile: string;
	selectArea: string;
	removeAttachment: string;
	screenshot: string;
	pickHint: string;
	pickWhole: string;
	cancel: string;
	capturing: string;
	sending: string;
	fileTooLarge: string;
	tooManyFiles: string;
	editImage: string;
	tips: string;
	showMore: string;
	showLess: string;
}

export const DEFAULT_FEEDBACK_TEXTS: NgxFeedbackTexts = {
	title: 'Feedback',
	close: 'Close',
	back: 'Back to sessions',
	thisPage: 'This page',
	ideas: 'New page ideas',
	noSessions: 'Nobody has discussed this page yet. Start the first session.',
	global: 'Sessions about the whole app',
	wholeApp: 'Whole app',
	noIdeas:
		'Nothing about the whole app yet. Start a session: a missing page, an idea or a question.',
	newSession: 'New topic about this page',
	newIdea: 'New topic about the app',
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
	messagePlaceholder: 'Write a message',
	attachFile: 'Attach a file',
	selectArea: 'Select a part of the page',
	removeAttachment: 'Remove',
	screenshot: 'Screenshot',
	pickHint: 'Drag over the part you mean, or click an element.',
	pickWhole: 'Whole screen',
	cancel: 'Cancel',
	capturing: 'Taking the screenshot…',
	sending: 'Sending…',
	fileTooLarge: 'A file can be at most 5 MB.',
	tooManyFiles: 'A message can have at most 5 files.',
	editImage: 'Edit the image',
	tips: 'About this page',
	showMore: 'Show more',
	showLess: 'Show less',
};

/** Largest file a message may carry, in bytes. */
export const FEEDBACK_MAX_FILE_SIZE = 5 * 1024 * 1024;

/** Most files a message may carry. */
export const FEEDBACK_MAX_FILES = 5;

/** File types people may attach. */
export const FEEDBACK_FILE_TYPES = [
	'image/png',
	'image/jpeg',
	'image/webp',
	'image/gif',
	'application/pdf',
	'text/plain',
];

/** A Firebase web config (`FirebaseOptions` of `firebase/app`). */
export interface FeedbackFirebaseOptions {
	apiKey: string;
	authDomain?: string;
	projectId: string;
	storageBucket?: string;
	messagingSenderId?: string;
	appId: string;
	[key: string]: unknown;
}

export interface NgxFeedbackConfig {
	/**
	 * Groups the feedback of one app. With the default Firebase project it is the project id in the webart-work MCP
	 * (`list_projects`); with your own Firebase project it is any id you choose.
	 */
	projectId: string;

	/**
	 * Firebase project that stores the feedback. Defaults to `webart-work` (`WEBART_WORK_FIREBASE`), where the
	 * Web Art Work team reads it. With your own project you add `firestore.rules` of this package to it and read
	 * the feedback yourself.
	 */
	firebase?: FeedbackFirebaseOptions;

	/** Name of the second Firebase app the package creates. Defaults to `ngx-feedback`. */
	appName?: string;

	/** Advanced: your own Firestore helpers instead of the Firebase app the package creates. */
	firestore?: () => NgxFeedbackFirestore | Promise<NgxFeedbackFirestore>;

	/** Advanced: your own user instead of the anonymous sign-in of the package. Asked for before the first write. */
	user?: () => FeedbackUser | Promise<FeedbackUser>;

	/**
	 * Stores screenshots and attached files and returns their URL. With the default Firebase project the files go
	 * to the it.webart.work API (Cloudflare R2, container `ngx-feedback`). With your own Firebase project there is
	 * no default: pass your own function, or the panel hides the attach and screenshot buttons. `false` turns
	 * them off.
	 */
	upload?: ((request: FeedbackUploadRequest) => Promise<string>) | false;

	/** API that stores files with the default Firebase project. Defaults to `https://it.webart.work`. */
	apiUrl?: string;

	/** Key combination that opens and closes the panel. Defaults to `alt+shift+f`; `''` turns it off. */
	hotkey?: string;

	/** Who may see the panel, for example only signed-in users or staging. Read in a `computed`, so signals work. Defaults to everyone. */
	visible?: () => boolean;

	/** Translated texts; missing ones fall back to English. */
	texts?: Partial<NgxFeedbackTexts>;
}

export const NGX_FEEDBACK_CONFIG = new InjectionToken<NgxFeedbackConfig>('NGX_FEEDBACK_CONFIG');
