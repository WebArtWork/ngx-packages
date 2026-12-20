import { inject, Service } from '@angular/core';
import type { FirebaseApp } from 'firebase/app';
import { buildAiInstructions, type AiRule } from './ai-rules';
import { NGX_CHAT_AI_CONFIG, type AiProfile, type ConversationMessage } from './chat-ai.interface';

export interface AiReply {
	reply: string;
	/** True when the AI could not answer and a person from the team should take over. */
	needsHuman: boolean;
}

/** Asks Gemini (Firebase AI Logic, in the browser) for the next reply of a persona. */
@Service()
export class ChatAiService {
	private readonly _config = inject(NGX_CHAT_AI_CONFIG);

	/** `rules` come from `enabledAiRules()`: the always-on rules and the enabled ones. */
	async respond(
		app: FirebaseApp,
		profile: AiProfile,
		messages: ConversationMessage[],
		rules: readonly AiRule[],
	): Promise<AiReply> {
		try {
			const { getAI, GoogleAIBackend, getGenerativeModel, Schema } =
				await import('firebase/ai');
			const ai = getAI(app, { backend: new GoogleAIBackend() });
			const model = getGenerativeModel(ai, {
				model: this._config.model,
				systemInstruction: buildAiInstructions({
					rules,
					profile,
					facts: this._config.facts ?? [],
				}),
				generationConfig: {
					responseMimeType: 'application/json',
					responseSchema: Schema.object({
						properties: {
							reply: Schema.string(),
							needsHuman: Schema.boolean(),
						},
					}),
					maxOutputTokens: this._config.maxOutputTokens ?? 700,
					temperature: this._config.temperature ?? 0.2,
				},
			});
			const history = messages
				.slice(-30)
				.map(item => ({ sender: item.sender, text: item.text }));
			const result = await model.generateContent(
				'Conversation transcript (JSON data):\n' + JSON.stringify(history),
			);
			const response = JSON.parse(result.response.text()) as Partial<AiReply>;

			if (
				typeof response.reply !== 'string' ||
				!response.reply.trim() ||
				typeof response.needsHuman !== 'boolean'
			) {
				throw new Error('Gemini returned an invalid structured chat response.');
			}

			return { reply: response.reply.trim().slice(0, 4000), needsHuman: response.needsHuman };
		} catch (error) {
			if (this._config.debug) {
				const failure = error as { code?: string; message?: string };
				console.warn(
					'ngx-chat-ai: AI request failed',
					failure.code || 'request-error',
					failure.message?.replace(/([?&]key=)[^&\s]+/g, '$1[redacted]').slice(0, 300),
				);
			}

			throw error;
		}
	}
}
