# @wawjs/ngx-feedback

Feedback chats on every page of an Angular app. Anyone who uses the app presses a key combination
(`Alt+Shift+F` by default) and gets a panel for the page they are on:

- **About this page**: tips the team writes from the sessions, so people understand the page. The first 3 lines
  show above the sessions; a click shows them all.
- **Sessions of this page**: chats where people discuss what the page should have. Anyone can start one.
- **Whole app** (the globe button next to close): chats about the app as a whole, such as a missing page or an
  idea that is not about one page.

The chat works like a messenger: one line that grows as you type (Enter sends, Shift+Enter adds a line), a
button to attach files, and a button to **point at a part of the page**: drag a rectangle over it, or click an
element, and the panel adds a screenshot of exactly that part. The screenshot keeps where it was taken (position
on the page, viewport size and a CSS selector of the element), so the developer sees what a person means.

People deliver feedback; the developer reads it and decides what to build.

## Install

```bash
npm i @wawjs/ngx-feedback firebase
```

## Setup

```ts
// app.config.ts
import { provideNgxFeedback } from '@wawjs/ngx-feedback';

export const appConfig: ApplicationConfig = {
	providers: [provideRouter(routes), provideNgxFeedback({ projectId: 'YOUR_PROJECT_ID' })],
};
```

```ts
// app.ts: place the panel once in the root component
import { FeedbackComponent } from '@wawjs/ngx-feedback';

@Component({
	selector: 'app-root',
	imports: [RouterOutlet, FeedbackComponent],
	template: `<router-outlet /><ngx-feedback />`,
})
export class App {}
```

That is all. The package creates its own, second Firebase app named `ngx-feedback` (it never touches your app's
Firebase app), signs people in anonymously, and reads live with `onSnapshot`. The Firebase SDK is loaded only
when the panel opens or someone writes.

## Where the feedback is stored

### Default: the webart-work project

Without a `firebase` option the feedback goes to the `webart-work` Firebase project of Web Art Work
(`WEBART_WORK_FIREBASE`). There:

- `projectId` must be a project in the webart-work MCP (`list_projects`); its rules reject other ids.
- The rules are kept by Web Art Work; you add nothing.
- Developers of the project read and answer the feedback with the webart-work MCP tools: `list_feedback`,
  `get_feedback_session`, `reply_feedback`, `set_feedback_page` (the page tips) and `set_feedback_used`
  (mark the messages a change was built from).

### Your own Firebase project

```ts
provideNgxFeedback({
	projectId: 'shop', // any id you choose
	firebase: environment.feedbackFirebase, // the web config of your Firebase project
});
```

Then it is your project, and these steps are **your responsibility as the developer**:

1. **Add the rules.** Copy the functions and `match` blocks of
   [`firestore.rules`](https://github.com/WebArtWork/ngx-packages/blob/master/projects/ngx-feedback/firestore.rules)
   (also in the package: `node_modules/@wawjs/ngx-feedback/firestore.rules`) into your `firestore.rules` and deploy
   them (`firebase deploy --only firestore:rules`). Without them every read and write of the panel is denied.
2. **Enable Anonymous sign-in** in the Firebase console (Authentication, Sign-in method), or pass your own `user`.
3. **Name your team**: a document `feedbackTeam/{uid}` for each account that may mark messages used, reply and
   delete.
4. **Read the feedback yourself.** The webart-work MCP reads only the webart-work project, so nobody else sees
   your feedback. Use the Firebase console (collections `feedbackSessions` and `feedbackMessages`) or your own tools,
   set `isUsed: true` on the messages you built from, and write `feedbackPages/{pageId}` to explain a page.

No indexes are needed: the panel only filters by equality.

## Screenshots and files

Up to 5 files per message, 5 MB each: images, PDF and plain text. The area picker renders the page with
[`modern-screenshot`](https://github.com/qq15725/modern-screenshot), loaded only when someone takes a screenshot;
the panel itself is never in it. Enter in the picker takes the whole screen, Escape cancels.

Click a draft image to edit it before sending: the image editor of `@wawjs/ngx-fabric` opens over the panel with
pen, highlighter, arrows, shapes, text, blur (to hide private data) and crop. It and Fabric load only when someone
opens it.

- **Default project:** files go to the it.webart.work API (`POST /api/feedback/upload`), which stores them in
  Cloudflare R2, container `ngx-feedback`, and returns a public URL saved in the message. Files are public like the
  messages.
- **Own Firebase project:** there is no default storage (the API accepts webart-work sign-ins only). Pass `upload`,
  a function that stores the file and returns its URL, or the attach and screenshot buttons stay hidden:

```ts
provideNgxFeedback({
	projectId: 'shop',
	firebase: environment.feedbackFirebase,
	upload: async ({ file, name, sessionId }) =>
		myStorage.save(`feedback/${sessionId}/${name}`, file),
});
```

## Options

| Option              | Default                    | What it does                                                              |
| ------------------- | -------------------------- | ------------------------------------------------------------------------- |
| `projectId`         | required                   | Groups the feedback of this app (a webart-work MCP project id by default) |
| `firebase`          | `WEBART_WORK_FIREBASE`     | Firebase web config of the project that stores the feedback               |
| `appName`           | `'ngx-feedback'`           | Name of the second Firebase app the package creates                       |
| `hotkey`            | `'alt+shift+f'`            | Opens and closes the panel; `''` turns the hotkey off                     |
| `visible`           | everyone                   | `() => boolean`: who may see the panel in this app (signals work)         |
| `texts`             | English                    | Translated texts of the panel (`NgxFeedbackTexts`)                        |
| `upload`            | it.webart.work API         | Stores a file and returns its URL; `false` turns files off                |
| `apiUrl`            | `'https://it.webart.work'` | API of the default upload                                                 |
| `firestore`, `user` | the package's Firebase app | Advanced: your own Firestore helpers or signed-in user                    |

Open the panel from your own button with `inject(FeedbackService).open()`.

## Data

| Collection               | Fields                                                                                                              | Written by                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `feedbackPages/{pageId}` | `projectId`, `path`, `title`, `info`, `updatedAt`                                                                   | the team                                                               |
| `feedbackSessions/{id}`  | `projectId`, `pageId`, `path`, `kind` (`page` or `idea`), `title`, `userId`, `userName`, `createdAt`                | anyone signed in                                                       |
| `feedbackMessages/{id}`  | `projectId`, `sessionId`, `pageId`, `userId`, `userName`, `text`, `createdAt`, `isUsed`, `fromTeam`, `attachments?` | anyone signed in; the team sets `isUsed` and writes `fromTeam` replies |

`attachments` is a list of `{ url, name, mime, size, area? }`; a screenshot's `area` is
`{ x, y, width, height, viewportWidth, viewportHeight, selector }` in page pixels. `text` may be empty when a
message has files.

`pageId` is `<projectId>_<path with / as ~>` (`feedbackPageId()`), and `<projectId>_new` for new page ideas.
Query and hash are not part of the path. Sessions and messages are public: do not ask people for private data.

## SSR

Safe to render on the server: the hotkey, router listener, Firebase and Firestore listeners start only in the
browser, and only once the panel opens.

## License

MIT
