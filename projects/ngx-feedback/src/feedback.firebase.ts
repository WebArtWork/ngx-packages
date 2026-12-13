import { FeedbackFirebaseOptions, FeedbackUser, NgxFeedbackFirestore } from './feedback.interface';

/**
 * The public web config of the `webart-work` Firebase project, used when an app passes no `firebase` config.
 * Its Firestore rules accept feedback for projects of the webart-work MCP, and the Web Art Work team reads it there.
 * A web config is not a secret: it only names the project; the rules decide what a client may do.
 */
export const WEBART_WORK_FIREBASE: FeedbackFirebaseOptions = {
	apiKey: 'AIzaSyBm-sCDqmFwHKEta6uZmp7ILmm4Pc_CrWc',
	authDomain: 'webart-work.firebaseapp.com',
	projectId: 'webart-work',
	storageBucket: 'webart-work.firebasestorage.app',
	messagingSenderId: '393420038189',
	appId: '1:393420038189:web:855aa6acb185d884e9d8a4',
};

/** The name of the Firebase app the package creates, so it never touches the app's own default Firebase app. */
export const FEEDBACK_FIREBASE_APP = 'ngx-feedback';

/** The parts of the modular Firebase SDK the package uses. */
export interface FeedbackFirebaseModules {
	app: {
		getApps: () => { name: string }[];
		getApp: (name: string) => any;
		initializeApp: (options: FeedbackFirebaseOptions, name: string) => any;
	};
	firestore: Omit<NgxFeedbackFirestore, 'db'> & { getFirestore: (app: any) => unknown };
	auth: {
		getAuth: (app: any) => any;
		signInAnonymously: (auth: any) => Promise<{ user: { uid: string } }>;
	};
}

interface FeedbackAuthUser {
	uid: string;
	displayName?: string | null;
	getIdToken: () => Promise<string>;
}

/** Loads the Firebase SDK on first use, so apps that never open the panel do not download it. */
export async function loadFeedbackFirebase(): Promise<FeedbackFirebaseModules> {
	const [app, firestore, auth] = await Promise.all([
		import('firebase/app'),
		import('firebase/firestore'),
		import('firebase/auth'),
	]);

	return { app, firestore, auth } as unknown as FeedbackFirebaseModules;
}

/**
 * The Firestore helpers and the user of a second, named Firebase app. The user signs in anonymously, unless the
 * named app already has a signed-in user.
 */
export function createFeedbackFirebase(
	options: FeedbackFirebaseOptions,
	appName = FEEDBACK_FIREBASE_APP,
	load: () => Promise<FeedbackFirebaseModules> = loadFeedbackFirebase,
): {
	firestore: () => Promise<NgxFeedbackFirestore>;
	user: () => Promise<FeedbackUser>;
	token: () => Promise<string>;
} {
	let ready: Promise<{ modules: FeedbackFirebaseModules; app: any }> | undefined;
	const init = () =>
		(ready ??= load().then(modules => ({
			modules,
			app: modules.app.getApps().some(item => item.name === appName)
				? modules.app.getApp(appName)
				: modules.app.initializeApp(options, appName),
		})));

	const signedIn = async () => {
		const { modules, app } = await init();
		const auth = modules.auth.getAuth(app);

		await auth.authStateReady?.();

		return (
			(auth.currentUser as FeedbackAuthUser | null) ??
			((await modules.auth.signInAnonymously(auth)).user as FeedbackAuthUser)
		);
	};

	return {
		firestore: async () => {
			const { modules, app } = await init();
			const fs = modules.firestore;

			return {
				db: fs.getFirestore(app),
				collection: fs.collection,
				doc: fs.doc,
				query: fs.query,
				where: fs.where,
				onSnapshot: fs.onSnapshot,
				addDoc: fs.addDoc,
			};
		},
		user: async () => {
			const user = await signedIn();

			return { id: user.uid, name: user.displayName || undefined };
		},
		/** A Firebase ID token of the signed-in user, for the it.webart.work upload API. */
		token: async () => (await signedIn()).getIdToken(),
	};
}
