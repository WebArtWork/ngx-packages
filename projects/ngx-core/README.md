# @wawjs/ngx-core

Angular common package with shared services, pipes, directives, and app-level configuration.

`ngx-core` is SSR-safe and works with Angular Universal: browser-only APIs are guarded, and features that require a browser runtime activate only on the client.

## License

[MIT](LICENSE)

## Installation

```bash
npm i --save @wawjs/ngx-core
```

If your app also needs HTTP, CRUD, sockets, RTC, or datetime helpers, install the companion packages alongside `ngx-core`.

```bash
npm i --save @wawjs/ngx-http @wawjs/ngx-crud @wawjs/ngx-socket @wawjs/ngx-rtc @wawjs/ngx-datetime
```

## Usage

```ts
import { provideNgxCore } from '@wawjs/ngx-core';

export const appConfig = {
	providers: [provideNgxCore()],
};
```

`provideNgxCore()` is the preferred bootstrap API. It registers the shared config token and Angular `HttpClient` with `fetch` support.

## Configuration

You can pass an optional configuration object to `provideNgxCore()` to override library defaults.

```ts
import { provideNgxCore, type Config } from '@wawjs/ngx-core';

export const appConfig = {
	providers: [
		provideNgxCore({
			store: { prefix: 'waStore' },
			meta: {
				useTitleSuffix: false,
				applyFromRoutes: true,
				defaults: {
					title: 'My app',
					description: 'Shared Angular app',
					links: {},
				},
			},
			// Shared config consumed by companion packages when installed
			http: { url: 'https://api.example.com', headers: {} },
			network: {},
		} satisfies Config),
	],
};
```

## Available Features

| Name | Description |
| --- | --- |
| `CoreService` | Shared utility helpers, platform detection, UUID/device helpers, locks, and signal helpers |
| `UtilService` | Form state helpers, validation, CSS variable persistence, and sample data generators |
| `OsService` / `detectOs` | SSR-aware operating system detection (Windows, macOS, Linux, ChromeOS, Android, iOS, iPadOS, Meta Quest, PICO, visionOS, TVs, consoles, ...) |
| `DomService` | Dynamic component creation and DOM attachment helpers |
| `EmitterService` | Lightweight event bus and task completion signaling |
| `StoreService` | Async storage wrapper with JSON helpers and prefix support |
| `ngxResource` | Angular resource wrapper with optional StoreService-backed caching |
| `MetaService` | Route-aware title/meta/link management |
| `MetaGuard` | Optional guard for route-driven metadata flows |
| `ClickOutsideDirective` | Standalone outside-click directive |
| `generateA11yId` | Stable, hydration-safe id generator for wiring ARIA relationships (`aria-describedby`, `aria-controls`, ...) |
| `pushEscapeHandler` | Shared Escape-to-close stack so stacked modals/popups close one at a time instead of all at once |
| Pipes | `arr`, `mongodate`, `number`, `pagination`, `safe`, `search`, `splice`, `split` (`safe` trusts only `http(s):`, `blob:`, relative, and raster `data:image/*` URLs as resource URLs; other schemes such as `javascript:` or `data:text/html` resolve to an empty URL) |

## Core Service

`CoreService` contains general-purpose helpers used across Angular apps.

### Platform and device helpers

- SSR-safe initialization for client-only behavior
- `deviceID` generation and persistence
- device detection with `detectDevice()`, `isMobile()`, `isTablet()`, `isWeb()`, `isAndroid()`, `isIos()`
- responsive viewport signal with `viewport`, `isViewportMobile`, `isViewportTablet`, and `isViewportDesktop`

### Utility methods

- `UUID(): string`
- `ota(obj, holder?): any[]`
- `splice(removeArray, fromArray, compareField?): any[]`
- `ids2id(...args): string`
- `afterWhile(doc, cb?, time?): void`
- `copy(from, to): void`

### Version and lock helpers

- `setAppVersion(appVersion: string): void`
- `setDateVersion(dateVersion: string): void`
- `setVersion(): void`
- `lock(which: string): void`
- `unlock(which: string): void`
- `onUnlock(which: string): Promise<void>`
- `locked(which: string): boolean`

### Signal helpers

- `toSignal(document, signalFields?)`
- `toSignalsArray(arr, signalFields?)`
- `pushSignal(signals, item, signalFields?)`
- `removeSignalByField(signals, value, field?)`
- `findSignalByField(signals, value, field?)`
- `updateSignalByField(signals, value, updater, field)`
- `trackBySignalField(field)`

Example:

```ts
import { CoreService } from '@wawjs/ngx-core';

constructor(private coreService: CoreService) {}

ngOnInit() {
	this.coreService.setAppVersion('1.2.3');
	this.coreService.afterWhile('save-draft', () => {
		console.log('Delayed callback');
	}, 500);
}
```

## OS Service

`OsService` detects the user's operating system so apps can offer the right download, store link, or install instructions.

- Browser: reads `navigator.userAgent` immediately, then refines the result with User-Agent Client Hints when available (real Windows 11 and macOS versions, CPU architecture, device model).
- Server: reads the `User-Agent` and `Sec-CH-UA-*` headers of the current request through Angular's `REQUEST` token, so SSR can render OS-specific content. Prerendered pages resolve to `unknown` and update in the browser.

Detected `OsName` values: `windows`, `macos`, `linux`, `chromeos`, `bsd`, `android`, `ios`, `ipados`, `harmonyos`, `fireos`, `kaios`, `windows-phone`, `meta-quest`, `pico`, `visionos`, `tizen`, `webos`, `xbox`, `playstation`, `nintendo`, `unknown`.

Each result is an `OsInfo`:

```ts
interface OsInfo {
	name: OsName; // 'windows' | 'macos' | 'meta-quest' | ...
	label: string; // 'Windows', 'macOS', 'Meta Horizon OS', ...
	version: string; // '11', '14.4.1', '' when unknown
	formFactor: 'desktop' | 'mobile' | 'tablet' | 'xr' | 'tv' | 'console' | 'unknown';
	architecture: 'x64' | 'x86' | 'arm64' | 'arm' | 'unknown';
	device: string; // 'Quest 3', 'iPhone', 'Pixel 8', ...
	source: 'user-agent' | 'client-hints' | 'none';
}
```

Signals: `os`, `name`, `label`, `version`, `formFactor`, `architecture`, `isWindows`, `isMacos`, `isLinux`, `isChromeos`, `isAndroid`, `isIos`, `isIpados`, `isMetaQuest`, `isApple`, `isDesktop`, `isMobile`, `isTablet`, `isXr`, `isTv`, `isConsole`. Call `refine()` to re-run client-hint detection.

```ts
import { Component, inject } from '@angular/core';
import { OsService } from '@wawjs/ngx-core';

@Component({
	selector: 'app-download',
	template: `
		@switch (osService.name()) {
			@case ('windows') {
				<a href="/download/app.msix">Download for Windows</a>
			}
			@case ('macos') {
				<a href="/download/app.dmg">Download for macOS</a>
			}
			@case ('meta-quest') {
				<a href="https://www.meta.com/experiences/...">Get it on Meta Quest</a>
			}
			@default {
				<a href="/download">All downloads</a>
			}
		}
	`,
})
export class DownloadComponent {
	protected readonly osService = inject(OsService);
}
```

`detectOs(input)` is the pure, framework-free detector behind the service. Use it in server middleware or tests:

```ts
import { detectOs } from '@wawjs/ngx-core';

detectOs({ userAgent: req.headers['user-agent'], platform: req.headers['sec-ch-ua-platform'] });
```

Notes:

- User agents cannot tell Windows 10 from 11, report macOS as `10.15.7`, and report Intel even on Apple silicon. Client hints fix this in Chromium browsers; Safari and Firefox keep the user agent values.
- For server-side high-entropy hints, the server must ask for them with `Accept-CH: Sec-CH-UA-Platform-Version, Sec-CH-UA-Arch, Sec-CH-UA-Bitness, Sec-CH-UA-Model`. Without it, SSR gets the platform only and the browser refines the rest.
- iPadOS Safari in desktop mode is detected through `navigator.maxTouchPoints`, so it is identified only in the browser.
- Detection is a hint for UX, not a security boundary: user agents can be changed by the user.

## Emitter Service

`EmitterService` provides a lightweight event bus and completion signaling built on Angular Signals and RxJS.

Each event channel is a hot RxJS `Subject`: every `emit()` is delivered synchronously to current subscribers (multiple emits in one tick are not collapsed), late subscribers do not receive earlier events, and `on()`/`onComplete()` can be called outside an Angular injection context. Completion state stays readable as signals through `completed()`/`isCompleted()`.

### Events

- `emit(id: string, data?: any): void`
- `on<T = any>(id: string): Observable<T>`
- `off(id: string): void`
- `offAll(): void`
- `has(id: string): boolean`

### Completion tasks

- `complete<T = any>(task: string, value?: T): void`
- `clearCompleted(task: string): void`
- `completed(task: string): any | undefined`
- `isCompleted(task: string): boolean`
- `onComplete(tasks, opts?): Observable<any | any[]>`

Example:

```ts
import { EmitterService } from '@wawjs/ngx-core';

constructor(private emitterService: EmitterService) {}

ngOnInit() {
	this.emitterService.on<string>('user:login').subscribe(uid => {
		console.log('Logged in:', uid);
	});
}

login(uid: string) {
	this.emitterService.emit('user:login', uid);
}
```

## Store Service

`StoreService` provides an async-first API for storage access. It uses `localStorage` by default, supports custom storage adapters through config, and safely handles JSON values.

For persisted async reads in components and signal-first services, prefer `ngxResource({ key, ... })` over direct `StoreService.getJson()`. Keep direct `getJson()` for imperative restore, migrations, queue replay, or one-off service initialization where a resource state object would add noise.

### Methods

- `setPrefix(prefix: string): void`
- `set(key: string, value: string, options?): Promise<boolean>`
- `get(key: string, options?): Promise<string | null>`
- `setJson<T>(key: string, value: T, options?): Promise<boolean>`
- `getJson<T>(key: string, options?): Promise<T | null>`
- `remove(key: string, options?): Promise<boolean>`
- `clear(options?): Promise<boolean>` — with the default `localStorage` backend and a configured prefix (`store.prefix` and/or `setPrefix()`), removes only keys with that prefix; without a prefix it clears all of `localStorage`. A custom `store.clear` adapter is called as-is.

Example:

```ts
import { StoreService } from '@wawjs/ngx-core';

constructor(private storeService: StoreService) {}

async saveProfile() {
	await this.storeService.setJson('profile', {
		name: 'Den',
		role: 'dev',
	});
}
```

## Resource Helper

`ngxResource()` wraps Angular `resource()` for signal-based async reads. Without a `key`, it passes options directly to Angular. With a `key`, it uses `StoreService` to read and cache values, making it the preferred API over direct `StoreService.getJson()` for persisted async reads.

```ts
import { Component, computed, signal } from '@angular/core';
import { ngxResource } from '@wawjs/ngx-core';

interface Weather {
	city: string;
	temperature: number;
}

@Component({
	selector: 'app-weather',
	template: `
		@if (weather.hasValue()) {
			<p>{{ title() }}</p>
		} @else if (weather.error()) {
			<p>Could not load weather.</p>
		} @else {
			<p>Loading weather...</p>
		}
	`,
})
export class WeatherComponent {
	readonly city = signal('Volos');

	readonly weather = ngxResource<Weather, { city: string }>({
		key: ({ city }) => `weather:${city}`,
		params: () => ({ city: this.city() }),
		loader: async ({ params, abortSignal }) => {
			const response = await fetch(`/api/weather?city=${params.city}`, {
				signal: abortSignal,
			});

			return response.json();
		},
	});

	readonly title = computed(() => {
		if (!this.weather.hasValue()) return 'Loading...';

		return `${this.weather.value().city}: ${this.weather.value().temperature}`;
	});
}
```

Storage modes:

- `network-first` is the default. It loads fresh data, stores it, and falls back to the stored value if loading fails.
- `cache-first` returns the stored value when present and only calls the loader on a cache miss.
- `store-only` reads from `StoreService` and does not call a loader.

Always guard `value()` with `hasValue()` because Angular resources can throw when `value()` is read in an error state.

## Meta Service

`MetaService` manages title, meta tags, and link tags for SPA navigation.

### Highlights

- route-driven metadata via `data.meta`
- automatic reset of managed tags between route changes
- generated Open Graph, Twitter, and `itemprop` variants; `image` sets `og:image`, `twitter:image` (the tag X/Twitter reads), legacy `twitter:image:src`, and `itemprop="image"`
- optional defaults configured in `provideNgxCore({ meta: ... })`
- explicit link management through `setLink(...)`

### Methods

- `setDefaults(defaults): void`
- `applyMeta(page?): void`
- `reset(): void`
- `setLink(links): void`
- `resetLinks(): void`

Example:

```ts
import { MetaService } from '@wawjs/ngx-core';

constructor(private metaService: MetaService) {}

ngOnInit() {
	this.metaService.applyMeta({
		title: 'Dashboard',
		description: 'Overview of the current workspace',
		index: true,
	});
}
```

Route metadata example:

```ts
{
	path: 'about',
	loadComponent: () => import('./about.component'),
	data: {
		meta: {
			title: 'About',
			description: 'About this app',
		},
	},
}
```

## Util Service

`UtilService` contains UI and validation helpers.

### Features

- form state access with `formSignal(id)` and `form(id)`
- validation with `valid(value, kind, extra)`
- password strength via `level(value)`
- persisted CSS variable helpers: `setCss`, `getCss`, `cssSignal`, `removeCss`
- generators: `arr(len, type)` and `text(length)`

Example:

```ts
import { UtilService } from '@wawjs/ngx-core';

constructor(private utilService: UtilService) {}

isValidEmail(email: string) {
	return this.utilService.valid(email, 'email');
}
```

## Accessibility Helpers

`generateA11yId(prefix?)` returns a stable, monotonically increasing id (`` `${prefix}-${n}` ``) for wiring ARIA relationships (`aria-describedby`, `aria-labelledby`, `aria-controls`, ...) on components that have no other natural unique id. It uses a simple incrementing counter — the same technique Angular CDK/Material use — rather than `crypto.randomUUID()`, so ids stay identical between server-rendered and client-hydrated output (both render the same components in the same order).

```ts
import { generateA11yId } from '@wawjs/ngx-core';

export class MyFieldComponent {
	protected readonly errorId = generateA11yId('my-field-error');
}
```

`@wawjs/ngx-ui` uses this for `Modal`, `Tooltip`, `Select`, `Tabs`, `Accordion`, and `Input`'s error-message association — reuse it instead of inventing another id scheme.

`pushEscapeHandler(doc, handler)` registers an Escape-to-close callback for an overlay (modal, popup, dropdown) and returns an unregister function to call on close. Only the most-recently-registered (topmost) handler runs when Escape is pressed — with a lone `document.addEventListener('keydown', ...)` per overlay, stacked overlays (two modals, two popups) all close on a single Escape press instead of one at a time; this fixes that by keeping one shared listener and a stack.

```ts
import { pushEscapeHandler } from '@wawjs/ngx-core';

const unregister = pushEscapeHandler(document, () => this.close());
// later, when the overlay closes on its own (not via Escape):
unregister();
```

`@wawjs/ngx-ui`'s `Modal` and `ConfirmPopupDirective` use this.

## Dom Service

`DomService` helps create and attach Angular components dynamically.

### Methods

- `appendById(component, options, id)`
- `appendComponent(component, options?, element?)`
- `getComponentRef(component, options?)`
- `removeComponent(componentRef, providedIn?)`

Example:

```ts
import { DomService } from '@wawjs/ngx-core';

constructor(private domService: DomService) {}

open(component: any) {
	return this.domService.appendComponent(component, {
		providedIn: 'modal',
	});
}
```

## ClickOutside Directive

`ClickOutsideDirective` emits when a pointer interaction happens outside the host element.

```html
<div (clickOutside)="closePanel()"></div>
```

It is SSR-safe and marks the view for check after emission.

## Related Packages

Some legacy features from the old all-in-one package now live in dedicated packages:

- `@wawjs/ngx-http`: `provideNgxHttp`, `HttpService`, `ngxHttpResource`, `NetworkService`
- `@wawjs/ngx-crud`: `provideNgxCrud`, `CrudService`, `CrudComponent`
- `@wawjs/ngx-socket`: `provideNgxSocket`, `SocketService`
- `@wawjs/ngx-rtc`: `provideNgxRtc`, `RtcService`
- `@wawjs/ngx-datetime`: `provideNgxDatetime`, `TimeService`

## AI Coding Agents

This package includes [AI.md](AI.md) with copyable instructions for Codex, Claude Code, Cursor, and other coding agents.

Copy this into the consuming project's `AGENTS.md`, `CLAUDE.md`, or equivalent file:

```md
- This Angular project uses `@wawjs/ngx-core` for shared services, directives, pipes, app configuration, metadata, storage, DOM helpers, and utility helpers.
- Import public APIs from `@wawjs/ngx-core`.
- Prefer bootstrapping with `provideNgxCore({...})` in application providers.
- Put library-wide configuration in `provideNgxCore()` instead of scattering it across components. Common config areas include `store` and `meta`, with shared `http` and `network` config available for companion packages.
- Prefer `ngxResource()` for generic signal-based async reads, adding `key` when the value should be read from or cached through `StoreService`.
- Prefer `ngxResource({ key })` over direct `StoreService.getJson()` for persisted async reads. Use direct `getJson()` only for imperative restore, migrations, queue replay, or one-off service initialization.
- Prefer `StoreService`, `MetaService`, `EmitterService`, `CoreService`, `DomService`, and `UtilService` when their built-in behavior matches the need.
- Prefer importing the specific standalone directives and pipes you need instead of wrapping the library in another shared abstraction.
- For metadata, prefer configuring defaults in `provideNgxCore({ meta: ... })` and using `MetaService` or route metadata. If route-driven updates are expected, prefer `meta.applyFromRoutes = true`; use `MetaGuard` only when that flow specifically needs a guard. `provideNgxCore()` creates `MetaService` at startup when route meta is on, so route meta applies from the first navigation.
- Keep SSR-safe behavior intact. Do not add unguarded direct access to browser-only globals such as `window`, `document`, or storage when `@wawjs/ngx-core` already provides a guarded service for that area.
```
