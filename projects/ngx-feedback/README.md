# @wawjs/ngx-feedback

Feedback chats on every page of an Angular app. Anyone who uses the app presses a key combination
(`Alt+Shift+F` by default) and gets a panel for the page they are on:

- **What this page is for**: a short explanation the team writes, so people understand the page.
- **Sessions of this page**: chats where people discuss what the page should have. Anyone can start one.
- **New page ideas**: chats about pages that do not exist yet.

The team reads every session through the webart-work MCP (`list_feedback`, `get_feedback_session`), answers
in it (`reply_feedback`), writes the page explanation (`set_feedback_page`) and marks the messages it built
something from (`set_feedback_used`). People see the replies live. The goal: people deliver feedback, the
developer decides what to build from it.

Data lives in Firestore of the `webart-work` Firebase project, read live with `onSnapshot`. There is no API in
between: the app runs a second, named Firebase app for the feedback next to its own one. The package never
imports the Firebase SDK; the app passes in the helpers.

## Install

```bash
npm i @wawjs/ngx-feedback firebase
```

## Setup

```ts
// app.config.ts
import { provideNgxFeedback } from '@wawjs/ngx-feedback';

export const appConfig: ApplicationConfig = {
	providers: [
		provideRouter(routes),
		provideNgxFeedback({
			projectId: environment.feedback.projectId, // the project id in the webart-work MCP (list_projects)
			firestore: async () => {
				const { db } = await feedbackFirebase();
				const fs = await import('firebase/firestore');

				return {
					db,
					collection: fs.collection,
					doc: fs.doc,
					query: fs.query,
					where: fs.where,
					onSnapshot: fs.onSnapshot,
					addDoc: fs.addDoc,
				};
			},
			user: async () => {
				const { auth } = await feedbackFirebase();
				const { signInAnonymously } = await import('firebase/auth');

				return { id: auth.currentUser?.uid ?? (await signInAnonymously(auth)).user.uid };
			},
		}),
	],
};

// The second Firebase app, only for feedback. `environment.feedback.firebase` is the public web config of
// the webart-work project. Loaded on first use, so the app does not pay for it at startup.
let feedback: Promise<{ db: unknown; auth: import('firebase/auth').Auth }> | undefined;

function feedbackFirebase() {
	return (feedback ??= (async () => {
		const { getApps, initializeApp } = await import('firebase/app');
		const { getFirestore } = await import('firebase/firestore');
		const { getAuth } = await import('firebase/auth');
		const app =
			getApps().find(item => item.name === 'feedback') ??
			initializeApp(environment.feedback.firebase, 'feedback');

		return { db: getFirestore(app), auth: getAuth(app) };
	})());
}
```

Place the panel once in the root component:

```ts
import { FeedbackComponent } from '@wawjs/ngx-feedback';

@Component({
	selector: 'app-root',
	imports: [RouterOutlet, FeedbackComponent],
	template: `<router-outlet /><ngx-feedback />`,
})
export class App {}
```

The project must exist in the webart-work MCP: the Firestore rules accept feedback only for a `projectId` that
is a document in `projects`.

## Options

| Option      | Default         | What it does                                                                               |
| ----------- | --------------- | ------------------------------------------------------------------------------------------ |
| `projectId` | required        | The project in the webart-work MCP                                                         |
| `firestore` | required        | Returns the Firestore helpers (lazy)                                                       |
| `user`      | required        | Returns `{ id, name? }` of the feedback app's Firebase user; called before the first write |
| `hotkey`    | `'alt+shift+f'` | Opens and closes the panel; `''` turns the hotkey off                                      |
| `visible`   | everyone        | `() => boolean`: who may see the panel on this project (signals work)                      |
| `texts`     | English         | Translated texts of the panel (`NgxFeedbackTexts`)                                         |

Open the panel from your own button with `inject(FeedbackService).open()`.

## Data

| Collection               | Fields                                                                                               | Written by                                                             |
| ------------------------ | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `feedbackPages/{pageId}` | `projectId`, `path`, `title`, `info`, `updatedAt`                                                    | the team (MCP)                                                         |
| `feedbackSessions/{id}`  | `projectId`, `pageId`, `path`, `kind` (`page` or `idea`), `title`, `userId`, `userName`, `createdAt` | anyone signed in                                                       |
| `feedbackMessages/{id}`  | `projectId`, `sessionId`, `pageId`, `userId`, `userName`, `text`, `createdAt`, `isUsed`, `fromTeam`  | anyone signed in; the team sets `isUsed` and writes `fromTeam` replies |

`pageId` is `<projectId>_<path with / as ~>` (`feedbackPageId()`), and `<projectId>_new` for new page ideas.
Query and hash are not part of the path. Sessions and messages are public: do not ask people for private data.

## SSR

Safe to render on the server: the hotkey, router listener and Firestore listeners start only in the browser,
and Firestore is not touched until the panel opens.

## License

MIT
