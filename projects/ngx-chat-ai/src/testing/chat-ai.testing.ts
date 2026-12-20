import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal, type Provider, type EnvironmentProviders } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import type { Timestamp } from 'firebase/firestore';
import { expect, vi } from 'vitest';
import type { AiProfile, Conversation, ConversationMessage } from '../chat-ai.interface';
import { provideNgxChatAi } from '../provide-ngx-chat-ai';

/** A Firestore Timestamp stand-in with the two methods the components use. */
export const stamp = (ms = Date.UTC(2026, 0, 1, 12)) =>
	({ toDate: () => new Date(ms), toMillis: () => ms }) as unknown as Timestamp;

export const PROFILE: AiProfile = {
	id: 'ada',
	name: 'Ada',
	photo: '',
	role: 'Co-founder',
	biography: 'Leads product.',
	expertise: ['Product', 'Design'],
	communicationStyle: 'Warm.',
	systemInstructions: '',
};

export function conversation(patch: Partial<Conversation> = {}): Conversation {
	return {
		id: 'u1_ada',
		ownerId: 'u1',
		profileId: 'ada',
		userName: 'Olena',
		userEmail: '',
		status: 'ai',
		createdAt: stamp(),
		lastAt: stamp(),
		lastMessage: '',
		lastMessageId: null,
		lastSender: null,
		unreadForUser: 0,
		unreadForAdmin: 0,
		sequence: 0,
		pendingMessageId: null,
		claimId: null,
		claimedAt: null,
		...patch,
	};
}

export function message(
	id: string,
	sender: ConversationMessage['sender'],
	text: string,
): ConversationMessage {
	return { id, sender, text, createdAt: stamp(), sequence: 1, replyTo: null, needsHuman: false };
}

/** Providers every component needs: the package config with a fake sign-in, and translations without HTTP. */
export function chatAiTestProviders(): (Provider | EnvironmentProviders)[] {
	return [
		provideHttpClient(),
		provideHttpClientTesting(),
		provideNgxChatAi({
			auth: () => ({
				user: signal({ uid: 'u1' }),
				session: vi.fn(async () => ({ app: {} as never, user: { uid: 'u1' } as never })),
			}),
			model: 'test-model',
			profiles: [PROFILE],
			facts: ['Free to use.'],
		}),
	];
}

export const settle = async () => {
	for (let i = 0; i < 5; i++) {
		await new Promise(resolve => setTimeout(resolve, 0));
		TestBed.tick();
	}
};

export async function expectNoA11yViolations(element: Element) {
	const results = await axe.run(element, { rules: { region: { enabled: false } } });
	expect(
		results.violations.map(violation => `${violation.id}: ${violation.nodes[0]?.html}`),
	).toEqual([]);
}

export function typeInto(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
	element.value = value;
	element.dispatchEvent(new Event('input'));
}
