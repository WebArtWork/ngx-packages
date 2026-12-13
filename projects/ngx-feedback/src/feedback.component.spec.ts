import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

		type('.ngx-feedback__name', 'Olena');
		type('.ngx-feedback__message-input', 'Prices are unclear');
		document.querySelector<HTMLFormElement>('.ngx-feedback__composer')!.requestSubmit();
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
		expect(document.querySelector('.ngx-feedback__name')).toBeNull();

		type('.ngx-feedback__message-input', 'Show the price with VAT');
		document.querySelector<HTMLFormElement>('.ngx-feedback__composer')!.requestSubmit();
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

	it('shows a breadcrumb instead of a back button, and Escape leaves the chat before closing', async () => {
		firestore.set('feedbackSessions', 's1', {
			projectId: 'P1',
			pageId: 'P1_~',
			path: '/',
			kind: 'page',
			title: 'Colors',
			userId: 'x',
			userName: 'A',
			createdAt: 1,
		});

		const fixture = TestBed.createComponent(HostComponent);
		const service = TestBed.inject(FeedbackService);

		document.body.appendChild(fixture.nativeElement);
		service.open();
		await settle();
		service.select('s1');
		await settle();

		const crumb = document.querySelector<HTMLButtonElement>('.ngx-feedback__crumb')!;

		expect(crumb.textContent).toContain('Feedback');
		expect(crumb.getAttribute('aria-label')).toBe('Back to sessions');
		expect(document.querySelector('.ngx-feedback__header')?.textContent).not.toContain('←');

		const results = await axe.run(document.querySelector('[role="dialog"]')!, {
			rules: { region: { enabled: false } },
		});

		expect(results.violations.map(violation => violation.id)).toEqual([]);

		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		await settle();

		expect(service.sessionId()).toBeNull();
		expect(service.isOpen()).toBe(true);

		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		await settle();

		expect(service.isOpen()).toBe(false);
	});

	it('shows the sessions about the whole app behind the globe button, apart from the page', async () => {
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

		expect(document.querySelector('.ngx-feedback__tab')).toBeNull();

		const globe = document.querySelector<HTMLButtonElement>(
			'[aria-label="Sessions about the whole app"]',
		)!;

		expect(globe.getAttribute('aria-pressed')).toBe('false');
		globe.click();
		await settle();

		expect(globe.getAttribute('aria-pressed')).toBe('true');
		expect(document.getElementById('ngx-feedback-title')?.textContent).toContain('Whole app');
		expect(document.querySelector('.ngx-feedback__sessions')?.textContent).toContain('A blog');

		globe.click();
		await settle();

		expect(document.querySelector('.ngx-feedback__sessions')?.textContent).not.toContain(
			'A blog',
		);
	});

	it('uploads attached files first and saves them with the message', async () => {
		const uploads: string[] = [];

		TestBed.resetTestingModule();
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				provideNgxFeedback({
					projectId: 'P1',
					firestore: () => firestore.fs,
					user: () => ({ id: 'u1', name: 'Ira' }),
					upload: async ({ name, sessionId }) => {
						uploads.push(`${sessionId}/${name}`);

						return `https://files.test/${name}`;
					},
				}),
			],
		});
		firestore.set('feedbackSessions', 's1', {
			projectId: 'P1',
			pageId: 'P1_~',
			path: '/',
			kind: 'page',
			title: 'Logo',
			userId: 'x',
			userName: 'A',
			createdAt: 1,
		});
		localStorage.setItem('ngx-feedback-name', 'Ira');

		const fixture = TestBed.createComponent(HostComponent);
		const service = TestBed.inject(FeedbackService);

		document.body.appendChild(fixture.nativeElement);
		service.open();
		await settle();
		service.select('s1');
		await settle();

		expect(document.querySelector('[aria-label="Attach a file"]')).toBeTruthy();
		expect(document.querySelector('[aria-label="Select a part of the page"]')).toBeTruthy();

		const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
		const file = new File(['hello'], 'note.txt', { type: 'text/plain' });

		Object.defineProperty(input, 'files', { value: [file], configurable: true });
		input.dispatchEvent(new Event('change'));
		await settle();

		expect(document.querySelector('.ngx-feedback__drafts')?.textContent).toContain('note.txt');

		document.querySelector<HTMLFormElement>('.ngx-feedback__composer')!.requestSubmit();
		await settle();

		const [message] = [...firestore.rows('feedbackMessages').values()];

		expect(uploads).toEqual(['s1/note.txt']);
		expect(message).toMatchObject({
			text: '',
			attachments: [
				{
					url: 'https://files.test/note.txt',
					name: 'note.txt',
					mime: 'text/plain',
					size: 5,
				},
			],
		});
		expect(document.querySelector('.ngx-feedback__drafts')).toBeNull();
		expect(document.querySelector<HTMLAnchorElement>('.ngx-feedback__file')?.href).toBe(
			'https://files.test/note.txt',
		);
	});

	it('hides the attach and screenshot buttons when the app has no upload', async () => {
		const fixture = TestBed.createComponent(HostComponent);
		const service = TestBed.inject(FeedbackService);

		firestore.set('feedbackSessions', 's1', {
			projectId: 'P1',
			pageId: 'P1_~',
			path: '/',
			kind: 'page',
			title: 'Logo',
			userId: 'x',
			userName: 'A',
			createdAt: 1,
		});
		document.body.appendChild(fixture.nativeElement);
		service.open();
		await settle();
		service.select('s1');
		await settle();

		expect(service.canUpload).toBe(false);
		expect(document.querySelector('[aria-label="Attach a file"]')).toBeNull();
	});

	it('shows the page tips in 3 lines and opens them on click', async () => {
		const scroll = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(120);
		const client = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(60);

		firestore.set('feedbackPages', 'P1_~', {
			projectId: 'P1',
			path: '/',
			title: 'Home',
			info: 'One.\nTwo.\nThree.\nFour.',
		});

		const fixture = TestBed.createComponent(HostComponent);

		document.body.appendChild(fixture.nativeElement);
		TestBed.inject(FeedbackService).open();
		await settle();

		const tips = document.getElementById('ngx-feedback-tips')!;
		const more = document.querySelector<HTMLButtonElement>('.ngx-feedback__more')!;

		expect(document.querySelector('.ngx-feedback__tips')?.textContent).toContain(
			'About this page',
		);
		expect(more.getAttribute('aria-expanded')).toBe('false');
		expect(more.getAttribute('aria-controls')).toBe('ngx-feedback-tips');
		expect(more.textContent).toContain('Show more');

		more.click();
		await settle();

		expect(tips.classList).toContain('ngx-feedback__info--open');
		expect(more.getAttribute('aria-expanded')).toBe('true');
		expect(more.textContent).toContain('Show less');

		tips.click();
		await settle();

		expect(tips.classList).not.toContain('ngx-feedback__info--open');

		scroll.mockRestore();
		client.mockRestore();
	});

	it('gives every draft image a named button that opens the image editor', async () => {
		const createObjectURL = vi.fn(() => 'blob:preview');

		Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
		TestBed.resetTestingModule();
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				provideNgxFeedback({
					projectId: 'P1',
					firestore: () => firestore.fs,
					user: () => ({ id: 'u1' }),
					upload: async ({ name }) => `https://files.test/${name}`,
				}),
			],
		});
		firestore.set('feedbackSessions', 's1', {
			projectId: 'P1',
			pageId: 'P1_~',
			path: '/',
			kind: 'page',
			title: 'Logo',
			userId: 'x',
			userName: 'A',
			createdAt: 1,
		});

		const fixture = TestBed.createComponent(HostComponent);
		const service = TestBed.inject(FeedbackService);

		document.body.appendChild(fixture.nativeElement);
		service.open();
		await settle();
		service.select('s1');
		await settle();

		const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;

		Object.defineProperty(input, 'files', {
			value: [new File(['png'], 'shot.png', { type: 'image/png' })],
			configurable: true,
		});
		input.dispatchEvent(new Event('change'));
		await settle();

		const edit = document.querySelector<HTMLButtonElement>('.ngx-feedback__edit')!;

		expect(createObjectURL).toHaveBeenCalled();
		expect(edit.getAttribute('aria-label')).toBe('Edit the image: shot.png');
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
