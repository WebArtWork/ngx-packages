/*
 *	Setup
 */
export * from './src/chat-ai.interface';
export * from './src/provide-ngx-chat-ai';

/*
 *	Rules and services
 */
export * from './src/ai-rules';
export * from './src/ai-rules.service';
export * from './src/chat-ai.firebase';
export * from './src/chat-ai.service';
export * from './src/conversation.service';
export * from './src/chat-unread.service';

// Pages live in their own entry points, so apps load them only on the routes that use them:
// `@wawjs/ngx-chat-ai/chat` (chat page and thread) and `@wawjs/ngx-chat-ai/admin` (team pages).
