# @wawjs/ngx-feedback: guide for coding agents

## What it is

A panel that opens on any page with a hotkey (`alt+shift+f` by default) or `FeedbackService.open()`. It shows
what the page is for (written by the team), the chat sessions about this page, and sessions about new page ideas.
People start sessions and write messages; the team answers and decides what to build through the webart-work MCP.

## Setup in an app

1. `npm i @wawjs/ngx-feedback firebase`.
2. `provideNgxFeedback({ projectId, firestore, user })` in `app.config.ts` (full example in `README.md`).
    - `projectId`: the project id from the webart-work MCP (`list_projects`). Rules reject unknown projects.
    - `firestore`: returns `{ db, collection, doc, query, where, onSnapshot, addDoc }` from `firebase/firestore` of a
      **second, named Firebase app** (`initializeApp(webartWorkConfig, 'feedback')`) for the `webart-work` project.
      Never point it at the app's own Firebase project, and never reuse the app's default Firebase app.
    - `user`: returns `{ id }` from `signInAnonymously(getAuth(feedbackApp))` (or a signed-in user of that app).
3. `<ngx-feedback />` once in the root component template.
4. Optional: `visible: () => boolean` (who sees the panel, signals allowed), `hotkey`, `texts` (translations).

## Working with the feedback (developers and agents)

Use the webart-work MCP:

- `list_feedback { projectId, unusedOnly? }`: sessions with their page and how many messages are not used yet.
- `get_feedback_session { id }`: page info and all messages with ids and `isUsed`.
- `reply_feedback { sessionId, text }`: answer as the team (public, shown live).
- `set_feedback_page { projectId, path, title?, info }`: explain a page; shown at the top of its panel.
- `set_feedback_used { ids | sessionId, isUsed? }`: mark the messages a change was built from.

A session with `kind: 'idea'` (page id `<projectId>_new`) asks for a page that does not exist yet.

## Rules for changes

- The package never imports the Firebase SDK (same pattern as `@wawjs/ngx-translate-firebase`).
- Keep `feedbackPath()` and `feedbackPageId()` in step with `server/mcp/workflow.core.js` in `it.webart.work`,
  and the document fields in step with `firestore.rules` of `webart.work` (the rules list every allowed key).
- Messages have no status: only `isUsed`, set by the team.
- Browser-only work (keydown listener, router events, `localStorage`, Firestore listeners) stays behind the
  platform check in `FeedbackService`. Listeners run only while the panel is open.
- Accessibility: the panel is a named `role="dialog"`, Escape closes it, focus moves in on open and back on close,
  every control has a label, touch targets are at least 44 px. Specs in `src/*.spec.ts` (`npm run test:feedback`).
