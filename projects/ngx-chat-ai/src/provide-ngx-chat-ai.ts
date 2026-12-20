import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { NGX_CHAT_AI_CONFIG, type NgxChatAiConfig } from './chat-ai.interface';

/**
 * Sets up AI chats with the app's own Firebase project: pass the app's sign-in, the Gemini model, the
 * personas and the product facts. Nothing loads until a chat or an admin page opens.
 */
export function provideNgxChatAi(config: NgxChatAiConfig): EnvironmentProviders {
	return makeEnvironmentProviders([{ provide: NGX_CHAT_AI_CONFIG, useValue: config }]);
}
