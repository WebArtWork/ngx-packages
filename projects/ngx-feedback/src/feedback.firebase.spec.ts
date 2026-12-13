import { describe, expect, it, vi } from 'vitest';
import {
	FEEDBACK_FIREBASE_APP,
	FeedbackFirebaseModules,
	WEBART_WORK_FIREBASE,
	createFeedbackFirebase,
} from './feedback.firebase';

function fakeModules(current: { uid: string; displayName?: string } | null = null) {
	const apps: { name: string; options: unknown }[] = [];
	const currentUser = current && { ...current, getIdToken: async () => `token-${current.uid}` };
	const auth = { currentUser, authStateReady: vi.fn(async () => undefined) };
	const modules = {
		app: {
			getApps: () => apps,
			getApp: (name: string) => apps.find(app => app.name === name),
			initializeApp: vi.fn((options: unknown, name: string) => {
				const app = { name, options };

				apps.push(app);

				return app;
			}),
		},
		firestore: {
			getFirestore: (app: unknown) => ({ app }),
			collection: vi.fn(),
			doc: vi.fn(),
			query: vi.fn(),
			where: vi.fn(),
			onSnapshot: vi.fn(),
			addDoc: vi.fn(),
		},
		auth: {
			getAuth: () => auth,
			signInAnonymously: vi.fn(async () => ({
				user: { uid: 'anon-1', getIdToken: async () => 'token-anon-1' },
			})),
		},
	};

	return { modules: modules as unknown as FeedbackFirebaseModules, raw: modules, apps };
}

describe('createFeedbackFirebase', () => {
	it('creates one named app with the given config, loaded once', async () => {
		const { modules, raw, apps } = fakeModules();
		const load = vi.fn(async () => modules);
		const firebase = createFeedbackFirebase(WEBART_WORK_FIREBASE, undefined, load);

		const fs = await firebase.firestore();
		await firebase.firestore();
		await firebase.user();

		expect(load).toHaveBeenCalledTimes(1);
		expect(raw.app.initializeApp).toHaveBeenCalledTimes(1);
		expect(apps).toEqual([{ name: FEEDBACK_FIREBASE_APP, options: WEBART_WORK_FIREBASE }]);
		expect(fs.db).toEqual({ app: apps[0] });
		expect(fs.onSnapshot).toBe(raw.firestore.onSnapshot);
	});

	it('uses the project the app configured and reuses an existing app of that name', async () => {
		const own = { apiKey: 'k', projectId: 'my-project', appId: 'a' };
		const { modules, raw, apps } = fakeModules();

		apps.push({ name: 'feedback', options: own });

		await createFeedbackFirebase(own, 'feedback', async () => modules).firestore();

		expect(raw.app.initializeApp).not.toHaveBeenCalled();
	});

	it('signs in anonymously, or keeps the user already signed in to that app', async () => {
		const anonymous = fakeModules();

		expect(
			await createFeedbackFirebase(
				WEBART_WORK_FIREBASE,
				undefined,
				async () => anonymous.modules,
			).user(),
		).toEqual({ id: 'anon-1' });
		expect(anonymous.raw.auth.signInAnonymously).toHaveBeenCalledTimes(1);

		const signedIn = fakeModules({ uid: 'u7', displayName: 'Olena' });

		expect(
			await createFeedbackFirebase(
				WEBART_WORK_FIREBASE,
				undefined,
				async () => signedIn.modules,
			).user(),
		).toEqual({ id: 'u7', name: 'Olena' });
		expect(signedIn.raw.auth.signInAnonymously).not.toHaveBeenCalled();
	});

	it('gives the ID token of the signed-in user for uploads', async () => {
		const signedIn = fakeModules({ uid: 'u7' });

		expect(
			await createFeedbackFirebase(
				WEBART_WORK_FIREBASE,
				undefined,
				async () => signedIn.modules,
			).token(),
		).toBe('token-u7');
	});

	it('defaults to the public webart-work project', () => {
		expect(WEBART_WORK_FIREBASE.projectId).toBe('webart-work');
	});
});
