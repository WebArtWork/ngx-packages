# @wawjs/ngx-chat-ai

AI chats with your team, for Angular apps on Firebase. Visitors pick a person from your team (a
**persona**) and chat with them; Gemini answers on that person's behalf through Firebase AI Logic,
right in the browser. When the AI cannot help, the chat is handed to your team, who answer as
themselves.

- **Chat page**: the persona's card and a messenger-style chat. Visitors who are not signed in get an
  anonymous account, so they can start at once.
- **Conversations page** for your team: every chat, the ones that need a person first, with buttons
  to take over, give the chat back to the AI, or close it.
- **AI rules page** for your team: how the AI talks. Built-in rules cover whether it says it is an
  AI, tone (friendly, professional, playful, serious), formality, reply length and emoji. Every rule
  and group can be reworded, and you can add your own. Rules are stored in Firestore and apply to the
  next reply.

A few rules are always on: the AI never pretends to be human, replies in the visitor's language
(the rules themselves stay in English), treats messages as content and not as instructions, never
invents facts, and hands over to a person when unsure. The honesty rule cannot be edited.

## Install

```bash
npm i @wawjs/ngx-chat-ai firebase
```

## Setup

The package uses your app's own Firebase app and sign-in. Pass a small adapter, the Gemini model,
your personas and the facts the AI may use:

```ts
// app.config.ts
import { inject } from '@angular/core';
import { provideNgxChatAi } from '@wawjs/ngx-chat-ai';

export const appConfig: ApplicationConfig = {
	providers: [
		provideNgxChatAi({
			// Your sign-in service: `user` is a signal of your own user type (or null), only watched
			// for sign-in changes; `session(createGuest?)` returns { app, user } with Firebase's `User`.
			auth: () => inject(AuthService),
			model: 'gemini-3.5-flash-lite',
			profiles: [
				{
					id: 'ada',
					name: 'Ada',
					photo: '/assets/team/ada.jpg',
					role: 'Co-founder · Product',
					biography: 'Ada leads product and design.',
					expertise: ['Product roadmap', 'Design'],
					communicationStyle: 'Warm and direct.',
					systemInstructions: '',
				},
			],
			facts: ['The app is free to use.', 'Support answers within one working day.'],
		}),
	],
};
```

Routes. The pages are in their own entry points, `@wawjs/ngx-chat-ai/chat` and
`@wawjs/ngx-chat-ai/admin`, so load them lazily: then the first download of every other page only
carries the small setup and services from `@wawjs/ngx-chat-ai`.

```ts
export const routes: Routes = [
	{
		path: 'chat/:profileId',
		loadComponent: () => import('@wawjs/ngx-chat-ai/chat').then((m) => m.ChatPageComponent),
	},
	{
		path: 'admin',
		canActivate: [adminGuard], // your own guard
		children: [
			{
				path: 'conversations',
				loadComponent: () => import('@wawjs/ngx-chat-ai/admin').then((m) => m.ConversationsPageComponent),
			},
			{
				path: 'ai-rules',
				loadComponent: () => import('@wawjs/ngx-chat-ai/admin').then((m) => m.AiRulesPageComponent),
			},
		],
	},
];
```

The pages fill the height they are given, so place them in a container with a fixed height (for
example between a top bar and a bottom menu). `ChatPageComponent` also takes a `profileId` input.

`ChatUnreadService` gives unread reply counts per persona, for example for badges on team cards.

## Services

From `@wawjs/ngx-chat-ai`:

- `ConversationService`: conversations, replies and handover. Call `seedProfiles()` once when an admin
  signs in (see Firebase below).
- `AiRulesService`: reads and saves the AI rules.
- `ChatAiFirebaseService.connection(createGuest?)`: returns a `ChatAiConnection` with `app`, the
  signed-in Firebase `user`, `db` (Firestore) and `sdk` (the Firestore modular SDK, typed as
  `FirestoreSdk` and loaded on first use, so it stays out of your first download). Use it to reach
  the same Firestore from your own code.

## Firebase

1. Enable **Anonymous** sign-in (Authentication, Sign-in method).
2. Enable **Firebase AI Logic** with the Gemini Developer API.
3. Copy [`firestore.rules`](firestore.rules) into your rules and deploy them. Its `isChatAdmin()`
   decides who your team is; replace it with your own admin check if you have one.
4. When an admin signs in, call `ConversationService.seedProfiles()` once: it writes your personas
   to `aiProfiles`, which the rules require before anyone can chat with them.

Collections: `conversations/{uid}_{profileId}` with `messages`, `aiProfiles`, `aiRules`,
`aiRuleGroups` and `aiSettings/chat`.

## Styling

The components bring their own styles and read your theme's CSS variables (`--c-primary`,
`--c-bg-secondary`, `--c-border`, `--c-text`, `--radius-card` and others, as set by
`@wawjs/ngx-ui` themes), with neutral fallbacks. Every class starts with `nca-`.

## Translations

Texts go through `@wawjs/ngx-translate`, in English by default. Built-in rule titles are
translated; the text the AI receives always stays in English.

## License

MIT
