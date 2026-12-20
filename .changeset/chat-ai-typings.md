---
---

`@wawjs/ngx-chat-ai`: `ConversationService` and `ChatAiFirebaseService` are in the package's typings again (the typings bundle dropped them, so `seedProfiles()` could not be called type-safely), `connection()` returns the new exported `ChatAiConnection` type, and `auth.user` accepts any user shape. The package is not published yet, so this changeset bumps nothing.
