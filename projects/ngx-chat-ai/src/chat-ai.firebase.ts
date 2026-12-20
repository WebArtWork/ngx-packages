import { inject, Service } from '@angular/core';
import { NGX_CHAT_AI_CONFIG, type ChatAiConnection, type NgxChatAiAuth } from './chat-ai.interface';

/** The app's Firebase app, user and Firestore, loaded on first use. */
@Service()
export class ChatAiFirebaseService {
	readonly config = inject(NGX_CHAT_AI_CONFIG);
	/** The app's sign-in, from `provideNgxChatAi({ auth })`. */
	readonly auth: NgxChatAiAuth = this.config.auth();

	/** Firestore for the signed-in user; with `createGuest`, signs a visitor in anonymously first. */
	async connection(createGuest = false): Promise<ChatAiConnection> {
		const session = await this.auth.session(createGuest);
		if (!session.user) throw new Error('Authentication required');
		const sdk = await import('firebase/firestore');
		return { ...session, user: session.user, sdk, db: sdk.getFirestore(session.app) };
	}
}
