import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FeedbackComponent } from './feedback.component';
import { NgxFeedbackFirestore } from './feedback.interface';
import { FeedbackService } from './feedback.service';
import { provideNgxFeedback } from './provide-ngx-feedback';

type Data = Record<string, unknown>;
type Filter = [string, unknown];

/** An in-memory Firestore with live listeners: enough of the modular SDK for the package. */
function fakeFirestore() {
	const store = new Map<string, Map<string, Data>>();
	const listeners = new Set<() => void>();
	let next = 0;
	const rows = (path: string) => store.get(path) ?? store.set(path, new Map()).get(path)!;
	const notify = () => listeners.forEach(listener => listener());

	const fs: NgxFeedbackFirestore = {
		db: {},
		collection: (_db, path) => ({ path, filters: [] as Filter[] }),
		doc: (_db, path, id) => ({ path, id }),
		where: (field, _op, value) => [field, value] as Filter,
		query: (ref, ...filters: Filter[]) => ({ path: ref.path, filters }),
		addDoc: async (ref, data) => {
			const id = `id${++next}`;

			rows(ref.path).set(id, data);
			notify();

			return { id };
		},
		onSnapshot: (ref, nextSnapshot) => {
			const emit = () => {
				if ('id' in ref) {
					const data = rows(ref.path).get(ref.id);

					nextSnapshot({ id: ref.id, exists: () => Boolean(data), data: () => data });
				} else {
					const docs = [...rows(ref.path).entries()]
						.filter(([, data]) =>
							(ref.filters as Filter[]).every(
								([field, value]) => data[field] === value,
							),
						)
						.map(([id, data]) => ({ id, data: () => data }));

					nextSnapshot({ docs });
				}
			};

			listeners.add(emit);
			emit();

			return () => listeners.delete(emit);
		},
	};

	return {
		fs,
		rows,
		set: (path: string, id: string, data: Data) => (rows(path).set(id, data), notify()),
	};
}

@Component({
	imports: [FeedbackComponent],
	template: `<button id="outside">outside</button><ngx-feedback />`,
})
class HostComponent {}

const settle = async () => {
	for (let i = 0; i < 4; i++) {
		await new Promise(resolve => setTimeout(resolve, 0));
		TestBed.tick();
	}
};

const type = (selector: string, value: string) => {
	const input = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;

	input.value = value;
	input.dispatchEvent(new Event('input'));
};

describe('FeedbackComponent', () => {
	let firestore: ReturnType<typeof fakeFirestore>;

	beforeEach(() => {
		localStorage.clear();
		firestore = fakeFirestore();
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				provideNgxFeedback({
					projectId: 'P1',
					firestore: () => firestore.fs,
					user: () => ({ id: 'u1' }),
				}),
			],
		});
	});

	afterEach(() => document.body.replaceChildren());

	it('opens with the hotkey as a named dialog, shows page info, and closes with Escape back to the trigger', async () => {
		firestore.set('feedbackPages', 'P1_~', {
			projectId: 'P1',
			path: '/',
			title: 'Home',
			info: 'Start here.',
		});

		const fixture = TestBed.createComponent(HostComponent);

		document.body.appendChild(fixture.nativeElement);
		await settle();

		const outside = document.getElementById('outside')!;

		outside.focus();
		document.dispatchEvent(
			new KeyboardEvent('keydown', { code: 'KeyF', key: 'F', altKey: true, shiftKey: true }),
		);
		await settle();

		const dialog = document.querySelector('[role="dialog"]')!;

		expect(dialog).toBeTruthy();
		expect(
			document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent,
		).toContain('Home');
		expect(dialog.textContent).toContain('Start here.');
		expect(dialog.contains(document.activeElement)).toBe(true);

		const results = await axe.run(dialog, { rules: { region: { enabled: false } } });

		expect(results.violations.map(violation => violation.id)).toEqual([]);

		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		await settle();

		expect(document.querySelector('[role="dialog"]')).toBeNull();
		expect(document.activeElement).toBe(outside);
	});

	it('starts a session and sends messages with sessionId, pageId, userId and isUsed', async () => {
		const fixture = TestBed.createComponent(HostComponent);

		document.body.appendChild(fixture.nativeElement);
		TestBed.inject(FeedbackService).open();
		await settle();

		type('#ngx-feedback-name', 'Olena');
		type('#ngx-feedback-topic', 'Prices are unclear');
		document.querySelector<HTMLFormElement>('.ngx-feedback__form')!.requestSubmit();
		await settle();

		const [[sessionId, session]] = [...firestore.rows('feedbackSessions').entries()];

		expect(session).toMatchObject({
			projectId: 'P1',
			pageId: 'P1_~',
			path: '/',
			kind: 'page',
			title: 'Prices are unclear',
			userId: 'u1',
			userName: 'Olena',
		});
		expect(document.getElementById('ngx-feedback-title')?.textContent).toContain(
			'Prices are unclear',
		);
		expect(document.querySelector('#ngx-feedback-name')).toBeNull();

		type('#ngx-feedback-message', 'Show the price with VAT');
		document.querySelector<HTMLFormElement>('.ngx-feedback__form')!.requestSubmit();
		await settle();

		const [message] = [...firestore.rows('feedbackMessages').values()];

		expect(message).toMatchObject({
			projectId: 'P1',
			sessionId,
			pageId: 'P1_~',
			userId: 'u1',
			userName: 'Olena',
			text: 'Show the price with VAT',
			isUsed: false,
			fromTeam: false,
		});
		expect(document.querySelector('.ngx-feedback__messages')?.textContent).toContain(
			'Show the price with VAT',
		);
		expect(localStorage.getItem('ngx-feedback-name')).toBe('Olena');
	});

	it('keeps new page ideas apart from the sessions of the page', async () => {
		firestore.set('feedbackSessions', 's1', {
			projectId: 'P1',
			pageId: 'P1_new',
			path: '',
			kind: 'idea',
			title: 'A blog',
			userId: 'x',
			userName: 'A',
			createdAt: 1,
		});

		const fixture = TestBed.createComponent(HostComponent);

		document.body.appendChild(fixture.nativeElement);
		TestBed.inject(FeedbackService).open();
		await settle();

		expect(document.querySelector('.ngx-feedback__sessions')?.textContent).not.toContain(
			'A blog',
		);

		const ideasTab = [...document.querySelectorAll<HTMLButtonElement>('.ngx-feedback__tab')][1];

		ideasTab.click();
		await settle();

		expect(ideasTab.getAttribute('aria-pressed')).toBe('true');
		expect(document.querySelector('.ngx-feedback__sessions')?.textContent).toContain('A blog');
	});

	it('does not open when the app hides it', async () => {
		TestBed.resetTestingModule();
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				provideNgxFeedback({
					projectId: 'P1',
					firestore: () => firestore.fs,
					user: () => ({ id: 'u1' }),
					visible: () => false,
				}),
			],
		});

		const service = TestBed.inject(FeedbackService);

		service.open();
		expect(service.isOpen()).toBe(false);
	});
});
