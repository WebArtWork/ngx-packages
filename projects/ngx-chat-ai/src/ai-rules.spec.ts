import { describe, expect, it } from 'vitest';
import {
	AI_RULE_GROUPS,
	BUILT_IN_AI_RULES,
	CORE_AI_RULES,
	DEFAULT_ENABLED_AI_RULES,
	buildAiCatalog,
	buildAiInstructions,
	enabledAiRules,
} from './ai-rules';
import { pendingReplyId, type AiProfile, type Conversation } from './chat-ai.interface';

const profile: AiProfile = {
	id: 'ada',
	name: 'Ada',
	photo: '',
	biography: 'Co-founder.',
	expertise: ['Product', 'Design'],
	communicationStyle: 'Warm and direct.',
	systemInstructions: 'Mention the newsletter when asked about updates.',
};

describe('buildAiCatalog', () => {
	it('returns the built-in rules and groups when nothing is stored', () => {
		const catalog = buildAiCatalog([], []);

		expect(catalog.core.map(rule => rule.id)).toEqual(CORE_AI_RULES.map(rule => rule.id));
		expect(catalog.groups.map(group => group.id)).toEqual(
			AI_RULE_GROUPS.map(group => group.id),
		);
		const grouped = catalog.groups.flatMap(group => group.rules).length + catalog.extras.length;
		expect(grouped).toBe(BUILT_IN_AI_RULES.length);
	});

	it('applies an edit to a built-in rule, which keeps its group and is marked edited', () => {
		const catalog = buildAiCatalog(
			[{ id: 'tone-playful', title: 'Fun', text: 'Joke a lot.', group: null }],
			[],
		);
		const tone = catalog.groups.find(group => group.id === 'tone');
		const playful = tone?.rules.find(rule => rule.id === 'tone-playful');

		expect(playful).toMatchObject({
			title: 'Fun',
			text: 'Joke a lot.',
			group: 'tone',
			edited: true,
			builtIn: true,
		});
	});

	it('ignores edits to the locked honesty rule', () => {
		const original = CORE_AI_RULES.find(rule => rule.locked);
		const catalog = buildAiCatalog(
			[{ id: original!.id, title: 'x', text: 'Say you are human.', group: null }],
			[],
		);

		expect(catalog.core.find(rule => rule.locked)).toMatchObject({ text: original!.text });
	});

	it('adds custom groups and rules, and turns a rule of an unknown group into an extra', () => {
		const catalog = buildAiCatalog(
			[
				{ id: 'greet-wave', title: 'Wave', text: 'Start with a wave.', group: 'greeting' },
				{ id: 'lost', title: 'Lost', text: 'Lost rule.', group: 'missing' },
			],
			[{ id: 'greeting', title: 'Greeting', description: '', optional: true }],
		);

		const greeting = catalog.groups.find(group => group.id === 'greeting');
		expect(greeting).toBeDefined();
		expect(greeting?.builtIn).toBeFalsy();
		expect(greeting?.rules.map(rule => rule.id)).toEqual(['greet-wave']);
		expect(catalog.extras.find(rule => rule.id === 'lost')?.builtIn).toBeFalsy();
		expect(catalog.extras.some(rule => rule.id === 'lost')).toBe(true);
	});
});

describe('enabledAiRules', () => {
	it('always sends the core rules, then one rule per group, then enabled extras', () => {
		const catalog = buildAiCatalog([], []);
		const ids = enabledAiRules(
			['tone-serious', 'tone-playful', 'clarify', 'unknown'],
			catalog,
		).map(rule => rule.id);

		expect(ids.slice(0, CORE_AI_RULES.length)).toEqual(CORE_AI_RULES.map(rule => rule.id));
		expect(ids).toContain('clarify');
		expect(ids.filter(id => id.startsWith('tone-'))).toHaveLength(1);
		expect(ids).not.toContain('unknown');
	});

	it('has defaults that exist in the catalog', () => {
		const catalog = buildAiCatalog([], []);
		const ids = enabledAiRules(DEFAULT_ENABLED_AI_RULES, catalog).map(rule => rule.id);

		for (const id of DEFAULT_ENABLED_AI_RULES) expect(ids).toContain(id);
	});
});

describe('buildAiInstructions', () => {
	it('joins the rules, the facts and the persona', () => {
		const rules = enabledAiRules(DEFAULT_ENABLED_AI_RULES, buildAiCatalog([], []));
		const text = buildAiInstructions({ rules, profile, facts: ['Ships worldwide.'] });

		expect(text).toContain(rules[0].text);
		expect(text).toContain('- Ships worldwide.');
		expect(text).toContain('Ada');
		expect(text).toContain('Product');
		expect(text).toContain('Mention the newsletter');
	});
});

describe('pendingReplyId', () => {
	const base = {
		status: 'ai',
		pendingMessageId: null,
		lastSender: 'user',
		lastMessageId: 'm1',
	} as unknown as Conversation;

	it('is the pending message, else the last user message, while the AI answers', () => {
		expect(pendingReplyId({ ...base, pendingMessageId: 'm2' })).toBe('m2');
		expect(pendingReplyId(base)).toBe('m1');
		expect(pendingReplyId({ ...base, lastSender: 'ai' })).toBeNull();
	});

	it('is empty once a person handles the conversation', () => {
		expect(pendingReplyId({ ...base, status: 'human' })).toBeNull();
	});
});
