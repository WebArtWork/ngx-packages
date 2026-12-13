# @wawjs/ngx-feedback: guide for coding agents

## What it is

A panel that opens on any page with a hotkey (`alt+shift+f` by default) or `FeedbackService.open()`. It shows
what the page is for (written by the team), the chat sessions about this page, and sessions about new page ideas.
People start sessions and write messages; the developer reads them and decides what to build.

## Setup in an app

1. `npm i @wawjs/ngx-feedback firebase`.
2. `provideNgxFeedback({ projectId })` in `app.config.ts` and `<ngx-feedback />` once in the root component.
3. Optional: `visible: () => boolean` (who sees the panel, signals allowed), `hotkey`, `texts` (translations),
   `upload` (own file storage, needed for files with an own Firebase project), `apiUrl`.

The package creates its own named Firebase app (`ngx-feedback`), signs in anonymously and loads the Firebase SDK
with `import()` on first use. Never wire it to the app's default Firebase app.

## Where the data goes

- **Default, `webart-work`** (`WEBART_WORK_FIREBASE`): `projectId` must be a project of the webart-work MCP. Rules
  are kept in `webart.work/firestore.rules`. Read and answer with the MCP: `list_feedback { projectId, unusedOnly? }`,
  `get_feedback_session { id }`, `reply_feedback { sessionId, text }`, `set_feedback_page { projectId, path, info }`,
  `set_feedback_used { ids | sessionId, isUsed? }`.
- **Own project** (`firebase: <web config>`): the developer of the app must add `firestore.rules` of this package
  to their project, enable Anonymous sign-in, create `feedbackTeam/{uid}` for the team, and read the feedback
  themselves (Firebase console or their own tools). The webart-work MCP does not see it. When you set up an own
  project for a developer, tell them these steps.

Files and screenshots: with the default project they are uploaded to `it.webart.work` `POST /api/feedback/upload`
(module `server/feedback`, a webart-work ID token, R2 container `ngx-feedback`). A message keeps them in
`attachments` (`url`, `name`, `mime`, `size`, and `area` with page position, viewport size and CSS selector for a
screenshot). When you read a session with the MCP, open the attachment URLs to see what the person pointed at.

A session with `kind: 'idea'` (page id `<projectId>_new`) is about the whole app, for example a page that does not
exist yet. The panel shows these behind the globe button in the header (`FeedbackService.tab` set to `'idea'`);
the data name stays `idea`.

## Rules for changes

- Keep `feedbackPath()` and `feedbackPageId()` in step with `server/mcp/workflow.core.js` in `it.webart.work`.
- The document fields are listed key by key in three places: `firestore.rules` of this package,
  `webart.work/firestore.rules`, and the MCP tools. Change them together.
- Messages have no status: only `isUsed`, set by the team.
- Limits of files (5 per message, 5 MB, the allowed types) live in `FEEDBACK_MAX_FILES`, `FEEDBACK_MAX_FILE_SIZE`,
  `FEEDBACK_FILE_TYPES`, the rules and `server/feedback/api.js`. Change them together.
- `modern-screenshot` is a dependency loaded with `import()` in `captureArea()`; keep it out of the startup bundle.
- `@wawjs/ngx-fabric` is a dependency, loaded with `import()` only when someone clicks a draft image; the component
  imports only its types statically. The editor opens in the panel's own overlay (`.ngx-feedback-editor`).
- The page tips are `feedbackPages/{pageId}.info` (written with `set_feedback_page`), clamped to 3 lines with a
  "Show more" button (`aria-expanded`).
- Browser-only work (keydown listener, router events, `localStorage`, Firebase, Firestore listeners) stays behind
  the platform check in `FeedbackService`. Listeners run only while the panel is open.
- `skipLibCheck` is on in this package's tsconfigs because the Firebase 13 types use `Temporal`.
- Accessibility: the panel is a named `role="dialog"`, Escape leaves the picker, then the chat, then closes the panel; the chat header is a breadcrumb (page title button
  back to the list, no arrow button), focus moves in on open and back on close,
  every control has a label, touch targets are at least 44 px. Specs in `src/*.spec.ts` (`npm run test:feedback`).
