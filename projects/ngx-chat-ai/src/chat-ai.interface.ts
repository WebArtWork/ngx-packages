import { InjectionToken, type Signal } from '@angular/core';
import type { FirebaseApp } from 'firebase/app';
import type { User } from 'firebase/auth';
import type * as FirestoreModule from 'firebase/firestore';
import type { Timestamp } from 'firebase/firestore';

/** A person visitors chat with. The AI answers on their behalf, following the persona and the AI rules. */
export interface AiProfile {
	id: string;
	name: string;
	/** Image URL or path, shown in the chat. */
	photo: string;
	/** A short line under the name, for example "Co-founder · Technology". Falls back to `biography`. */
	role?: string;
	biography: string;
	expertise: string[];
	communicationStyle: string;
	/** Extra instructions for this persona only. */
	systemInstructions: string;
}

export type ConversationStatus = 'ai' | 'pending' | 'human' | 'closed';
export type MessageSender = 'user' | 'ai' | 'human';

export interface Conversation {
	id: string;
	ownerId: string;
	profileId: string;
	userName: string;
	userEmail: string;
	status: ConversationStatus;
	createdAt: Timestamp;
	lastAt: Timestamp;
	lastMessage: string;
	lastMessageId: string | null;
	lastSender: MessageSender | null;
	unreadForUser: number;
	unreadForAdmin: number;
	sequence: number;
	pendingMessageId: string | null;
	claimId: string | null;
	claimedAt: Timestamp | null;
}

export interface ConversationMessage {
	id: string;
	sender: MessageSender;
	text: string;
	createdAt: Timestamp;
	sequence: number;
	replyTo: string | null;
	needsHuman: boolean;
}

export const CONVERSATION_STATUSES: ConversationStatus[] = ['ai', 'pending', 'human', 'closed'];

export const STATUS_LABELS: Record<ConversationStatus, string> = {
	ai: 'AI assistant',
	pending: 'Needs human assistance',
	human: 'Human assistance',
	closed: 'Closed',
};

/** How long one browser may hold the claim to write an AI reply before another may retry. */
export const AI_REPLY_LEASE_MS = 120_000;

/** The user message still waiting for an AI reply, if any. */
export function pendingReplyId(conversation: Conversation): string | null {
	if (conversation.status !== 'ai') return null;
	return (
		conversation.pendingMessageId ||
		(conversation.lastSender === 'user' ? conversation.lastMessageId : null)
	);
}

/**
 * The app's Firebase sign-in, as the package needs it. Conversations live in the app's own Firebase
 * project, so the package uses the app's Firebase app and user instead of creating its own.
 */
export interface NgxChatAiAuth {
	/**
	 * The signed-in user (anonymous or not), in your app's own shape, or `null`. The package only
	 * watches it for sign-in changes; ids come from `session()`.
	 */
	user: Signal<unknown>;
	/**
	 * The Firebase app and the current user. With `createGuest`, sign in anonymously when nobody is
	 * signed in, so visitors can chat without an account.
	 */
	session(createGuest?: boolean): Promise<{ app: FirebaseApp; user: User | null }>;
}

/** The Firestore modular SDK, loaded on first use so it stays out of the initial bundle. */
export type FirestoreSdk = typeof FirestoreModule;

/** What `ChatAiFirebaseService.connection()` returns: the app, its signed-in user and Firestore. */
export interface ChatAiConnection {
	app: FirebaseApp;
	user: User;
	sdk: FirestoreSdk;
	db: FirestoreModule.Firestore;
}

export interface NgxChatAiConfig {
	/** Returns the app's sign-in; called in an injection context, so `() => inject(AuthService)` works. */
	auth: () => NgxChatAiAuth;
	/** The Gemini model for Firebase AI Logic, for example `gemini-3.5-flash-lite`. */
	model: string;
	/** Personas shown before Firestore loads, and written to `aiProfiles` by `seedProfiles()`. */
	profiles?: AiProfile[];
	/** Facts about the product the AI may use. Anything not here or in the chat it must not claim. */
	facts?: string[];
	/** Generation temperature. Default 0.2. */
	temperature?: number;
	/** Longest reply in tokens. Default 700. */
	maxOutputTokens?: number;
	/** Log failed AI requests to the console (without the API key). Default false. */
	debug?: boolean;
}

export const NGX_CHAT_AI_CONFIG = new InjectionToken<NgxChatAiConfig>('NGX_CHAT_AI_CONFIG');
