import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID, Service, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import {
	DEFAULT_FEEDBACK_TEXTS,
	FeedbackAttachment,
	FeedbackDraft,
	FeedbackKind,
	FeedbackUploadRequest,
	FeedbackMessage,
	FeedbackPage,
	FeedbackSession,
	FeedbackSnapshotDoc,
	NGX_FEEDBACK_CONFIG,
	NgxFeedbackFirestore,
	NgxFeedbackTexts,
	FEEDBACK_MAX_FILES,
} from './feedback.interface';
import {
	feedbackIdeaPageId,
	feedbackPageId,
	feedbackPath,
	matchesHotkey,
	parseHotkey,
} from './feedback.utils';
import { WEBART_WORK_FIREBASE, createFeedbackFirebase } from './feedback.firebase';

const SESSIONS = 'feedbackSessions';
const MESSAGES = 'feedbackMessages';
const PAGES = 'feedbackPages';
const NAME_KEY = 'ngx-feedback-name';

function readDataUrl(view: Window & typeof globalThis, file: Blob): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new view.FileReader();

		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(file);
	});
}

/**
 * State of the feedback panel: the current page, its sessions and the open chat. Firestore listeners run only
 * while the panel is open, and only in the browser.
 */
@Service()
export class FeedbackService {
	private readonly _config = inject(NGX_FEEDBACK_CONFIG);
	private readonly _router = inject(Router);
	private readonly _document = inject(DOCUMENT);
	private readonly _isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
	private readonly _hotkey = parseHotkey(this._config.hotkey ?? 'alt+shift+f');

	readonly texts: NgxFeedbackTexts = { ...DEFAULT_FEEDBACK_TEXTS, ...this._config.texts };

	readonly isOpen = signal(false);
	readonly isVisible = computed(() => this._config.visible?.() ?? true);

	/** The route path of the current page, `/products/12`. */
	readonly path = signal(feedbackPath(this._router.url));
	readonly pageId = computed(() => feedbackPageId(this._config.projectId, this.path()));
	readonly ideaPageId = feedbackIdeaPageId(this._config.projectId);

	/** Which list the panel shows. */
	readonly tab = signal<FeedbackKind>('page');

	readonly page = signal<FeedbackPage | null>(null);
	readonly sessions = signal<FeedbackSession[]>([]);
	readonly ideas = signal<FeedbackSession[]>([]);
	readonly isLoading = signal(false);
	readonly error = signal('');

	readonly sessionId = signal<string | null>(null);
	readonly session = computed(
		() =>
			[...this.sessions(), ...this.ideas()].find(item => item.id === this.sessionId()) ??
			null,
	);
	readonly messages = signal<FeedbackMessage[]>([]);

	/** The name people sign their messages with, kept in this browser. */
	readonly userName = signal(this._readName());

	/** How files are stored, or `null` when this app has no upload (own Firebase project without `upload`). */
	private readonly _upload = this._uploadFunction();

	/** Whether people can attach files and screenshots. */
	readonly canUpload = this._upload !== null;

	private _firestore?: Promise<NgxFeedbackFirestore>;
	private _userId?: Promise<string>;
	private _firebase?: ReturnType<typeof createFeedbackFirebase>;

	constructor() {
		const destroyRef = inject(DestroyRef);

		if (!this._isBrowser) return;

		const navigation = this._router.events.subscribe(event => {
			if (event instanceof NavigationEnd)
				this.path.set(feedbackPath(event.urlAfterRedirects));
		});
		const onKeydown = (event: KeyboardEvent) => {
			if (!matchesHotkey(event, this._hotkey)) return;

			event.preventDefault();
			this.toggle();
		};

		this._document.addEventListener('keydown', onKeydown);
		destroyRef.onDestroy(() => {
			navigation.unsubscribe();
			this._document.removeEventListener('keydown', onKeydown);
		});

		// Page info and the sessions of this page and of new page ideas, while the panel is open.
		effect(onCleanup => {
			if (!this.isOpen()) return;

			const pageId = this.pageId();
			const stops = [
				this._watchDoc(PAGES, pageId, doc =>
					this.page.set(
						doc ? ({ ...(doc.data() as object), id: doc.id } as FeedbackPage) : null,
					),
				),
				this._watchQuery(SESSIONS, pageId, docs => this.sessions.set(this._sessions(docs))),
				this._watchQuery(SESSIONS, this.ideaPageId, docs =>
					this.ideas.set(this._sessions(docs)),
				),
			];

			onCleanup(() => stops.forEach(stop => stop()));
		});

		// Messages of the open session.
		effect(onCleanup => {
			const sessionId = this.sessionId();

			this.messages.set([]);

			if (!this.isOpen() || !sessionId) return;

			const stop = this._watchMessages(sessionId);

			onCleanup(stop);
		});

		// A session belongs to one page: leave it when the page changes.
		effect(() => {
			this.pageId();
			this.sessionId.set(null);
		});
	}

	open(): void {
		if (this.isVisible()) this.isOpen.set(true);
	}

	close(): void {
		this.isOpen.set(false);
	}

	toggle(): void {
		if (this.isOpen()) this.close();
		else this.open();
	}

	select(sessionId: string | null): void {
		this.sessionId.set(sessionId);
	}

	setName(name: string): void {
		const value = name.trim().slice(0, 60);

		this.userName.set(value);

		try {
			this._document.defaultView?.localStorage.setItem(NAME_KEY, value);
		} catch {
			// Blocked storage (private windows, some webviews): the name lives until reload.
		}
	}

	/** Starts a session about this page, or about a new page with `kind: 'idea'`, and opens it. */
	async start(title: string, kind: FeedbackKind = 'page'): Promise<string | null> {
		const text = title.trim().slice(0, 120);

		if (!text) return null;

		return this._write(async (fs, userId) => {
			const ref = await fs.addDoc(fs.collection(fs.db, SESSIONS), {
				projectId: this._config.projectId,
				pageId: kind === 'idea' ? this.ideaPageId : this.pageId(),
				path: kind === 'idea' ? '' : this.path(),
				kind,
				title: text,
				userId,
				userName: this.userName(),
				createdAt: Date.now(),
			});

			this.sessionId.set(ref.id);

			return ref.id;
		});
	}

	/** Sends a message to the open session, with screenshots and files uploaded first. */
	async send(text: string, drafts: FeedbackDraft[] = []): Promise<boolean> {
		const body = text.trim().slice(0, 2000);
		const session = this.session();
		const files = this._upload ? drafts.slice(0, FEEDBACK_MAX_FILES) : [];

		if ((!body && !files.length) || !session) return false;

		const id = await this._write(async (fs, userId) => {
			const attachments: FeedbackAttachment[] = await Promise.all(
				files.map(async draft => ({
					url: await this._upload!({
						file: draft.file,
						name: draft.name,
						projectId: this._config.projectId,
						sessionId: session.id,
					}),
					name: draft.name.slice(0, 120),
					mime: draft.file.type,
					size: draft.file.size,
					...(draft.area ? { area: draft.area } : {}),
				})),
			);

			return (
				await fs.addDoc(fs.collection(fs.db, MESSAGES), {
					projectId: this._config.projectId,
					sessionId: session.id,
					pageId: session.pageId,
					userId,
					userName: this.userName(),
					text: body,
					createdAt: Date.now(),
					isUsed: false,
					fromTeam: false,
					...(attachments.length ? { attachments } : {}),
				})
			).id;
		});

		return id !== null;
	}

	private async _write<T>(
		run: (fs: NgxFeedbackFirestore, userId: string) => Promise<T>,
	): Promise<T | null> {
		this.error.set('');

		try {
			const [fs, userId] = await Promise.all([this._getFirestore(), this._getUserId()]);

			return await run(fs, userId);
		} catch {
			this._userId = undefined;
			this.error.set(this.texts.error);

			return null;
		}
	}

	private _getFirestore(): Promise<NgxFeedbackFirestore> {
		return (this._firestore ??= Promise.resolve(
			(this._config.firestore ?? this._defaultFirebase().firestore)(),
		).catch(error => {
			this._firestore = undefined;
			throw error;
		}));
	}

	private _getUserId(): Promise<string> {
		return (this._userId ??= Promise.resolve(
			(this._config.user ?? this._defaultFirebase().user)(),
		).then(user => {
			if (!user?.id) throw new Error('ngx-feedback: no user id');

			if (!this.userName() && user.name) this.setName(user.name);

			return user.id;
		}));
	}

	private _uploadFunction(): ((request: FeedbackUploadRequest) => Promise<string>) | null {
		if (this._config.upload === false) return null;
		if (this._config.upload) return this._config.upload;
		// The it.webart.work API accepts tokens of the webart-work project only.
		if (this._config.firebase || this._config.firestore) return null;

		const apiUrl = (this._config.apiUrl ?? 'https://it.webart.work').replace(/\/$/, '');

		return async ({ file, name, projectId, sessionId }) => {
			const view = this._document.defaultView as Window & typeof globalThis;
			const [token, dataUrl] = await Promise.all([
				this._defaultFirebase().token(),
				readDataUrl(view, file),
			]);
			const response = await view.fetch(`${apiUrl}/api/feedback/upload`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
				body: JSON.stringify({ projectId, sessionId, name, dataUrl }),
			});

			if (!response.ok) throw new Error(`ngx-feedback: upload failed (${response.status})`);

			const { url } = (await response.json()) as { url?: string };

			if (!url) throw new Error('ngx-feedback: upload returned no url');

			return url;
		};
	}

	/** The second Firebase app of the package: webart-work by default, or the project the app configured. */
	private _defaultFirebase(): ReturnType<typeof createFeedbackFirebase> {
		return (this._firebase ??= createFeedbackFirebase(
			this._config.firebase ?? WEBART_WORK_FIREBASE,
			this._config.appName,
		));
	}

	private _readName(): string {
		if (!this._isBrowser) return '';

		try {
			return this._document.defaultView?.localStorage.getItem(NAME_KEY) ?? '';
		} catch {
			return '';
		}
	}

	private _sessions(docs: FeedbackSnapshotDoc[]): FeedbackSession[] {
		return docs
			.map(doc => ({ ...(doc.data() as object), id: doc.id }) as FeedbackSession)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	private _watchMessages(sessionId: string): () => void {
		return this._listen(
			fs => fs.query(fs.collection(fs.db, MESSAGES), fs.where('sessionId', '==', sessionId)),
			snapshot =>
				this.messages.set(
					(snapshot.docs as FeedbackSnapshotDoc[])
						.map(doc => ({ ...(doc.data() as object), id: doc.id }) as FeedbackMessage)
						.sort((a, b) => a.createdAt - b.createdAt),
				),
		);
	}

	private _watchQuery(
		collection: string,
		pageId: string,
		next: (docs: FeedbackSnapshotDoc[]) => void,
	): () => void {
		return this._listen(
			fs =>
				fs.query(
					fs.collection(fs.db, collection),
					fs.where('projectId', '==', this._config.projectId),
					fs.where('pageId', '==', pageId),
				),
			snapshot => next(snapshot.docs as FeedbackSnapshotDoc[]),
		);
	}

	private _watchDoc(
		collection: string,
		id: string,
		next: (doc: FeedbackSnapshotDoc | null) => void,
	): () => void {
		return this._listen(
			fs => fs.doc(fs.db, collection, id),
			(doc: FeedbackSnapshotDoc) => next(doc.exists?.() === false ? null : doc),
		);
	}

	/** Starts a listener once Firestore is ready. The returned function stops it, also before it started. */
	private _listen(
		ref: (fs: NgxFeedbackFirestore) => unknown,
		next: (snapshot: any) => void,
	): () => void {
		let stopped = false;
		let stop: (() => void) | undefined;

		this.isLoading.set(true);

		this._getFirestore()
			.then(fs => {
				if (stopped) return;

				stop = fs.onSnapshot(
					ref(fs),
					snapshot => {
						this.isLoading.set(false);
						next(snapshot);
					},
					() => {
						this.isLoading.set(false);
						this.error.set(this.texts.error);
					},
				);
			})
			.catch(() => {
				this.isLoading.set(false);
				this.error.set(this.texts.error);
			});

		return () => {
			stopped = true;
			stop?.();
		};
	}
}
