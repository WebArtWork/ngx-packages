---
---

`@wawjs/ngx-chat-ai`, before its first release:

- The pages moved to their own entry points: `ChatPageComponent` and `ChatThreadComponent` to `@wawjs/ngx-chat-ai/chat`, `ConversationsPageComponent` and `AiRulesPageComponent` to `@wawjs/ngx-chat-ai/admin`. The main entry point keeps setup, rules and services, so an app that uses it on every page (unread badges, the provider) no longer ships the pages in its first download.
- `ConversationService` and `ChatAiFirebaseService` are in the typings again (the typings bundle dropped them, so `seedProfiles()` could not be called type-safely). `connection()` returns the new exported `ChatAiConnection` type.
- `auth.user` accepts any user shape.

The package is not published yet, so this changeset bumps nothing.
