# @wawjs/ngx-chat-ai: guide for coding agents

## What it is

AI chats with an app's personas (people of the team). Gemini answers through Firebase AI Logic in the
visitor's browser, following the persona and the AI rules. Conversations and messages are stored in the
app's own Firestore; when the AI sets `needsHuman`, the conversation becomes `pending` and the team
answers from the conversations page.

## Setup in an app

1. `npm i @wawjs/ngx-chat-ai firebase`.
2. `provideNgxChatAi({ auth, model, profiles, facts })` in `app.config.ts`. `auth` returns the app's sign-in
   service; it is called in an injection context. `user` is a signal of the app's own user type (or
   `null`), only watched for sign-in changes, so the app's service fits as is. `session(createGuest?)`
   must return `{ app, user }` with a Firebase `User`, whose `uid` names the conversations. The package
   never creates its own Firebase app. `ChatAiFirebaseService.connection()` returns `ChatAiConnection`
   (`app`, `user`, `db`, `sdk`, with `sdk` typed as `FirestoreSdk`).
3. Routes, loaded lazily: `ChatPageComponent` from `@wawjs/ngx-chat-ai/chat` (`chat/:profileId`), and
   behind the app's admin guard `ConversationsPageComponent` and `AiRulesPageComponent` from
   `@wawjs/ngx-chat-ai/admin`. Give each a fixed-height container. Never import the pages eagerly: the
   main entry point holds only setup, rules and services, so pages that do not chat stay light.
4. Copy `firestore.rules` into the app's rules, adapt `isChatAdmin()` to the app's admins, deploy. Enable
   Anonymous sign-in and Firebase AI Logic. Call `ConversationService.seedProfiles()` when an admin signs
   in, so `aiProfiles` has the personas (the rules require them).

## Rules model

- `ai-rules.ts` holds the built-in rules: `CORE_AI_RULES` (always sent), `AI_RULE_GROUPS` (one choice per
  group) and `BUILT_IN_AI_RULES` (group options and ungrouped extras). `DEFAULT_ENABLED_AI_RULES` is
  used until an admin saves.
- Firestore stores admin edits by the same id (`aiRules/{id}`, `aiRuleGroups/{id}`), the project's own
  rules and groups, and `aiSettings/chat.enabled`. `buildAiCatalog()` merges them; `enabledAiRules()`
  picks what is sent; `buildAiInstructions()` writes the system instruction.
- `core-identity` is `locked`: no stored edit changes it. Never add an option that lets the AI deny
  being an AI or claim to be human.
- Rule texts stay in English. `core-language` makes the AI reply in the language of the user's latest
  message; do not pass the interface language to the model.
- Retired ids (`RETIRED_AI_RULE_IDS`) are ignored when read; add an id there when a built-in is removed.

## Rules for changes

- The document fields are listed key by key in `firestore.rules` and in `ConversationService` and
  `AiRulesService`. Change them together, and mention the rules change in the changeset, because apps
  copy the file.
- The AI reply flow uses a claim lease (`AI_REPLY_LEASE_MS`, 120 s, also in the rules): one browser
  claims the pending message, writes `ai_<messageId>`, and clears the claim in the same transaction.
- Firebase modules are loaded with `import()`; keep them out of the startup bundle. Listeners start only
  in the browser (`isPlatformBrowser`), so prerendering stays safe.
- Components use `ViewEncapsulation.None` with `nca-` classes and the shared `NGX_CHAT_AI_BASE_STYLES`,
  reading `--c-*` theme variables with fallbacks. No Tailwind, no icon font: icons are inline SVG.
- Every UI text goes through `translate`. No em dashes in any text.
- Specs in `src/*.spec.ts` (`npm run test:chat-ai`): the rules model, and for every component the accessible
  names, ARIA state and keyboard use, with an axe check. Fakes and helpers are in `src/testing/chat-ai.testing.ts`.
  Add or update a spec when you add or change a component.
