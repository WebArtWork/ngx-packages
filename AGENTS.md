# Repository Guide

This is a multi-project Angular workspace for the `@wawjs/ngx-*` package family: a monorepo of publishable Angular libraries only. Every change ships through a pull request with a changeset, and merging the Changesets release pull request publishes to npm (see "Pull requests and releases").

## Project Model

Every project under `projects/` is a publishable library, published from `dist/<package>` as `@wawjs/<package>`. The demos and API docs of all packages live in one separate app, `ngx-app` (`../ngx-app`, `https://ngx-app.webart.work`), which installs the published versions. The 14 `*-app` demo projects that used to live here moved there on 2026-12-13.

Current library packages:

- `ngx-core`: shared Angular utilities, SSR-safe services, directives, pipes, DOM helpers, metadata, storage, emitter, and base app configuration.
- `ngx-http`: HTTP and network package built on top of `ngx-core`.
- `ngx-crud`: CRUD/data-flow package built on top of `ngx-core` and `ngx-http`.
- `ngx-ui`: reusable UI components and services such as buttons, inputs, select, modal, alert, table, file, material, burger, theme, and theme icon.
- `ngx-form`: dynamic form components, form services, and form modals. It depends on `ngx-ui`, `ngx-core`, `ngx-crud`, and `ngx-http`.
- `ngx-map`: map, address, and geocoding components/services. It depends on `ngx-ui`, `ngx-core`, `ngx-http`, and Angular Google Maps.
- `ngx-translate`: translation providers, service, pipe, and directive.
- `ngx-datetime`: date/time utilities.
- `ngx-socket`: socket integration.
- `ngx-rtc`: WebRTC/media integration.
- `ngx-ace`: Ace editor integration.
- `ngx-fabric`: Fabric canvas integration.
- `ngx-tinymce`: TinyMCE integration.
- `ngx-translate-firebase`: custom translations stored in Firestore, a key selector and an editor page.
- `ngx-feedback`: a hotkey panel on every page with the page explanation and feedback chats in Firestore (webart-work by default, or the app's own Firebase project with the shipped `firestore.rules`).
- `ngx-chat-ai`: AI chats with an app's team personas on Firebase AI Logic, conversations with human handover in the app's own Firestore, editable AI rules, and chat, conversations and AI rules pages (shipped `firestore.rules`). The pages are secondary entry points (`@wawjs/ngx-chat-ai/chat`, `@wawjs/ngx-chat-ai/admin`), declared in the package's `exports` field, which `@angular/build:library` reads; code they share with the main entry point goes into shared chunks, not copies.

When changing a package, also consider its page in `ngx-app`: it is the live example and the integration check for package consumers. Try the change there with the pkg.pr.new preview build of the pull request (see "Pull requests and releases").

## Package Import Rules

Inside publishable libraries, import other workspace libraries through their published package names:

```ts
import { ModalService } from '@wawjs/ngx-ui';
import { StoreService } from '@wawjs/ngx-core';
```

Do not import another package through its source path, `dist` path, or local bare alias such as `ngx-ui` from a library source file. Local relative imports are fine only inside the same package.

If a library imports from another `@wawjs/ngx-*` package, add it to that library's `dependencies` (not `peerDependencies`) with a caret range of the same major, and allow it in the library's `allowedNonPeerDependencies` in `angular.json` (`"^@wawjs/"`), or the build fails:

```json
"dependencies": { "@wawjs/ngx-ui": "^22.0.17" }
```

This follows the App ITKP dependency rule (`../../app/AGENTS.md`, "Packages and their dependencies"): our own packages are `dependencies` with `^`, so an app installs only the package it uses; Angular, `@angular/cdk`, `rxjs`, `firebase` and other host libraries the app sets up itself stay `peerDependencies` with `^<major>`. A third-party library that is the whole point of a package (`fabric` in `ngx-fabric`, `ace-builds` in `ngx-ace`) is a dependency; a heavy one that only an optional feature uses is an optional peer (`peerDependenciesMeta`).

Examples:

- If any package uses `ModalService`, `InputComponent`, `ButtonComponent`, `AlertService`, `ThemeService`, or other UI exports, it must import them from `@wawjs/ngx-ui` and declare `@wawjs/ngx-ui`.
- If any package uses `FormService`, form components, or form modals, it must import them from `@wawjs/ngx-form` and declare `@wawjs/ngx-form`.
- If any package uses `MapComponent`, `AddressComponent`, `MapService`, or map providers, it must import them from `@wawjs/ngx-map` and declare `@wawjs/ngx-map`.

Keep public APIs complete. If a symbol is intended for consumers or another package, export it from that package's `public-api.ts`.

Keep package documentation complete. When a publishable package's setup, public API, examples, dependencies, SSR behavior, or expected usage changes, update that package's `README.md` and `AI.md` in the same change.

## Package Boundaries

Keep package responsibilities clear:

- UI primitives and UI services belong in `ngx-ui`.
- Dynamic form logic belongs in `ngx-form`.
- Map/address/geocoding logic belongs in `ngx-map`.
- Generic storage, DOM, metadata, platform, emitter, utility, and SSR-safe base services belong in `ngx-core`.
- HTTP request behavior belongs in `ngx-http`.
- Offline-aware CRUD/data behavior belongs in `ngx-crud`.
- Translation behavior belongs in `ngx-translate`.

Prefer composing an existing package over duplicating utilities in an app or another package. If code naturally belongs to a shared package, move it there and wire dependencies explicitly.

Avoid circular package dependencies. A lower-level package should not import a higher-level package only for convenience. For example, `ngx-core` must stay independent of UI/form/map packages.

## Angular Style

This workspace uses Angular 22 and standalone APIs.

Use standalone components/directives/pipes. Do not add NgModules for new code unless maintaining an existing legacy surface. Do not set `standalone: true` in decorators because it is the default in modern Angular.

Prefer:

- `input()`, `output()`, and `model()` for new component APIs.
- Signals and `computed()` for local state.
- `inject()` for dependency injection in new code.
- `@Service()` for root-provided singleton services.
- Native control flow in templates (`@if`, `@for`, `@switch`).
- Angular 22 template spread and short arrow functions for local UI glue only, such as composing class arrays or toggling a signal. Keep filtering, sorting, async work, and workflow decisions in TypeScript.
- Grouped `@case` blocks and `@default never;` when a template switches over a closed union type.
- Angular Signal Forms (`@angular/forms/signals`) for all new form behavior, in libraries, demo apps and consumers. Do not add new Reactive or template-driven forms. `@angular/forms` imports remain only for control interop (`ControlValueAccessor` / `NG_VALUE_ACCESSOR`) so ngx-ui and other library controls also work with existing non-signal forms.

Avoid:

- Adding broad shared wrapper modules.
- Setting explicit `changeDetection` for the Angular 22 default mode. Use `ChangeDetectionStrategy.Eager` only when eager change detection is explicitly required.
- `@Injectable({ providedIn: 'root' })` for plain root singleton services; reserve `@Injectable()` for guards or deeper DI configuration.
- Using `ngClass` or `ngStyle` where class/style bindings are enough.
- Introducing untyped `any` unless the surrounding public API already requires it.
- Large unrelated refactors during focused package work.

Some older packages still use decorators such as `@Input()`, `@Output()`, `@HostBinding()`, or `@ViewChild()`. When touching those files, preserve public compatibility unless the task is explicitly a modernization pass.

## Naming Conventions

Private variables and private functions should start with `_`.

Injected services and class-based dependencies should use the class name in lower camel case:

```ts
private readonly _themeService = inject(ThemeService);
private readonly _modalService = inject(ModalService);
```

In abstract base classes or older shared API surfaces, keep the established double-underscore convention when it is already part of the inheritance pattern.

Prefer clear WAW/ngx names for exported configuration and providers:

- `provideNgxCore(...)`
- `provideNgxHttp(...)`
- `provideNgxCrud(...)`
- `provideNgxForm(...)`
- `provideNgxMap(...)`
- `provideTheme(...)`
- `provideTranslate(...)`

## SSR And Browser Safety

Most packages are intended to be SSR-safe. Do not add unguarded direct access to browser-only globals:

- `window`
- `document`
- `navigator`
- `localStorage`
- `sessionStorage`
- `performance`
- media devices
- WebRTC APIs
- Google Maps browser APIs

Guard browser-only behavior with Angular platform checks or existing guarded services. Prefer `isPlatformBrowser(inject(PLATFORM_ID))`, `DOCUMENT`, `DomService`, `StoreService`, or package-specific services that already handle SSR boundaries.

For persisted async reads, prefer `ngxResource({ key, ... })` from `@wawjs/ngx-core` over direct `StoreService.getJson()` so reads expose Angular resource loading/error/value state and can use StoreService-backed caching consistently. Use direct `StoreService.getJson()` only for imperative restore, migrations, queue replay, or one-off service initialization where a resource state object would make the flow less clear.

For new HTTP GET/read behavior outside `ngx-crud`, prefer `ngxHttpResource()` from `@wawjs/ngx-http` over `HttpService.get()` so reads expose Angular resource loading/error/value state and react to signal dependencies. Keep `HttpService.get()` for imperative workflows, legacy callbacks, Observable composition, request locking, and existing CRUD internals.

When adding a component that depends on browser-only libraries, ensure server rendering can instantiate the component without throwing.

## Styling

Keep component styles local and small. Use existing CSS variables and design tokens when available, especially from `ngx-ui` demos and theme styles.

For publishable libraries, be careful with external stylesheet resolution. If the library builder has trouble resolving a component stylesheet on Windows, inline small component styles in the `styles` array rather than adding build workarounds.

Do not introduce global styles from a library unless that is the explicit purpose of the package.

## Accessibility

An accessibility pass (WCAG 2.2 AA / EN 301 549 / WAI-ARIA APG) is applied across `ngx-ui` and, where relevant, other packages (`ngx-datetime`'s calendar/picker). This work is scoped to `ngx-packages` only.

- Prefer native HTML semantics (`button`, `a`, `input`, `label for`, `fieldset`) over ARIA roles on generic elements. Only reach for ARIA when native semantics genuinely can't express the interaction (custom listbox/menu/grid widgets).
- Every interactive element needs a real accessible name (visible text, `aria-label`, or `aria-labelledby`) — an icon-only button is not enough on its own.
- Keyboard support is not optional: no control should be operable by pointer/mouse only. Escape must close overlays/popovers/menus without trapping focus; focus must move into a dialog/menu/popover on open and back to the triggering element on close.
- `@angular/cdk` is a peer dependency of `ngx-ui` (`@angular/cdk/a11y`'s `FocusTrapFactory` backs `ModalComponent`'s focus trap). `@angular/aria` is installed in the workspace but not used or declared by `ngx-ui`; if a component adopts it, add it to `ngx-ui` `peerDependencies`.
- `ngx-ui`, `ngx-feedback` and `ngx-chat-ai` are the packages with tests. `ngx-feedback` runs with `npm run test:feedback` against a fake in-memory Firestore (`feedback.component.spec.ts`). `ngx-chat-ai` runs with `npm run test:chat-ai` against fake services and `axe-core` (`src/testing/chat-ai.testing.ts`). `ngx-ui` has 9 specs: a Vitest-based unit-test setup (`npm run test:ui`, or `ng test ngx-ui`) with `axe-core` wired in via `projects/ngx-ui/src/testing/axe.ts`'s `expectNoA11yViolations()` helper, plus a `projects/ngx-ui/src/testing/setup.ts` for jsdom environment gaps (`matchMedia`, `scrollIntoView`). Add a `.spec.ts` next to any interactive component you add or touch, covering at minimum: accessible name, relevant ARIA state, and keyboard operability — see `burger.component.spec.ts`, `modal.component.spec.ts`, `tabs.component.spec.ts`, and `select.component.spec.ts` for the established shape.
- Do not claim that using `ngx-ui`/`ngx-datetime` makes a consuming application legally accessibility-compliant on its own — compliance also depends on the app's own content, structure, and usage.

## Configuration And Providers

Prefer provider functions for package setup in apps:

```ts
provideNgxCore({ ... })
provideNgxHttp({ ... })
provideNgxCrud({ ... })
provideNgxForm({ ... })
provideNgxMap({ ... })
provideTheme({ ... })
provideTranslate({ ... })
```

Put package-wide defaults in providers instead of scattering constants across components. Keep optional package configuration in the package's `config.interface.ts` and provider file.

For metadata, prefer `provideNgxCore({ meta: ... })`, route metadata, and `MetaService`. If route-driven updates are expected, prefer `meta.applyFromRoutes = true`; use a guard only when a guard is genuinely needed.

For translations, register app translations with `provideTranslate(...)` and use `TranslateDirective` or `TranslateService`.

## Build And Verification

Use the root scripts:

```bash
npm run build        # node scripts/build-libs.mjs: every library, in dependency order
npm test             # Vitest (ngx-ui and ngx-feedback specs)
```

For focused checks:

```bash
npx ng build ngx-ui
npx ng build ngx-form
npx ng build ngx-map
npm run test:ui
```

A focused `npx ng build <package>` needs its `@wawjs/*` dependencies already built into `dist/` (root `tsconfig.json` paths map `@wawjs/ngx-*` to `dist/`). Build order, per `scripts/build-libs.mjs`: ace, core, datetime, translate, http, ui, crud, socket, rtc, tinymce, form, translate-firebase, map, fabric, feedback.

On Windows, prefer `npm.cmd` / `npx.cmd` when invoking commands directly from PowerShell.

Before finishing package-boundary work, verify:

- Every library import from `@wawjs/ngx-*` has a matching dependency or peer dependency.
- Newly moved symbols are exported from the owning package's `public-api.ts`.
- The owning package's `README.md` and `AI.md` describe any changed setup, public APIs, examples, dependencies, or agent guidance.
- `npm run build` passes when package boundaries changed.
- If app-facing behavior changed, check the package's page in `ngx-app` with the preview build.

## Versions follow Angular

The major version of every package is the Angular major it supports (owner decision, 2026-12-13).

- Every package continued from `22.0.17` (the last shared release). From then on each package has its own
  `minor` and `patch` numbers; packages only share the major.
- When Angular releases a new major (for example 23), every package is updated to support it and released as
  `<major>.0.0` together: one changeset with `major` for all packages, plus a `BREAKING.md` section per package.
- Between Angular majors, changesets use only `minor` (features) and `patch` (fixes). A breaking change to a
  package API waits for the next Angular major, or is made backward compatible (deprecate first).
- Internal packages are `dependencies` with a caret range (`"@wawjs/ngx-core": "^22.0.17"`), and Angular peers
  are `^22.0.0`, so one Angular major never mixes with another. `.changeset/config.json` sets
  `updateInternalDependencies: "minor"`: a patch or minor to `ngx-core` alone releases only `ngx-core`.
- When a package needs a newer feature of another package, change both in one pull request with a changeset for
  each (`minor` for the feature). The release pull request then raises the range by itself (for example
  `"@wawjs/ngx-core": "^22.1.0"` in `ngx-form`); do not edit internal ranges by hand. Check with
  `npx changeset status --verbose`.

## Pull requests and releases (agents open them)

Follow `CONTRIBUTING.md`; this is the checklist for agents. The owner reviews and merges; agents never merge a
pull request, never merge the release pull request and never tag or publish by hand.

1. `git switch master && git pull`, then `git switch -c <type>/<package>-<topic>` (`fix/`, `feat/`, `docs/`,
   `chore/`).
2. Make the change with its tests and docs (`README.md`, `AI.md`). Run `npm run build` and `npm test`.
3. Write the changeset by hand as `.changeset/<package>-<topic>.md` (the interactive `npm run changeset` needs a
   terminal), one entry per changed package:

   ```md
   ---
   '@wawjs/ngx-ui': patch
   ---

   `ThemeService.setMode()` now saves the mode when storage is blocked.
   ```

   `patch` for fixes, `minor` for new inputs, components, services or options; `major` only for the Angular
   major upgrade of all packages. The text is the changelog entry for app developers: what changes for them and
   what they must do, in one or two sentences. A change to only `README.md` or `AI.md` of a package is a
   `patch` (owner decision 2026-12-13: they ship in the package, so npm shows the new docs). Root-only changes
   (CI, scripts, root docs) need no changeset; package changes that ship nothing get an empty one
   (`npx changeset --empty`).
4. Commit in conventional style (`fix(ui): ...`), plain message, then push the branch.
5. Open the pull request with `gh pr create --base master` and a body that follows
   `.github/PULL_REQUEST_TEMPLATE.md`. Repeat the changeset text in "What changes for apps".
6. Watch CI and fix failures on the branch. The Changeset job fails when published package files changed without
   a changeset. The Preview job publishes pkg.pr.new builds; install one in `ngx-app` to check the change and say
   so in the pull request (never commit a preview URL).
7. After the owner merges, the Release workflow opens or updates "chore(release): publish". Check its version
   bumps and `CHANGELOG.md` entries and tell the owner; merging it releases.

How a release works: `.github/workflows/release.yml` runs `changesets/action` with `scripts/release.mjs` as the
publish script. It builds every library, publishes each `dist/<package>` whose version is not on npm yet with
`npm publish --provenance` (trusted publishing over OIDC, no npm token in the repository), creates the tag
`@wawjs/<package>@<version>` and writes it to `CHANGESETS_OUTPUT`; the action pushes the tags and creates a GitHub
release per package from its `CHANGELOG.md`. `node scripts/release.mjs --dry-run` shows what would be published.
A new package's first version is published by hand by the owner (npm allows trusted publishing only on an
existing package), then its trusted publisher is set to this repository and `release.yml`.

## Checks before a commit

`npm run build` and `npm test` pass, and a changeset is added for every package whose shipped files changed
(`src/`, `public-api.ts`, `package.json`, `README.md`, `AI.md`, shipped CSS). Husky runs Prettier on staged
code files. Never commit `node_modules`, `dist`, `.angular` or `.claude/settings.local.json`.
`package-lock.json` is committed (`npm ci` in CI and in the release workflow needs it).

## Adding a package

Update:

- `angular.json` (with `CHANGELOG.md` and the package docs in the library `assets`)
- root `package.json` `workspaces`
- root `tsconfig.json` paths
- `scripts/build-libs.mjs` (the release script publishes in the same order)
- package `public-api.ts`, `package.json` (`repository` with `directory`), `README.md`, `AI.md`, `CHANGELOG.md`,
  `BREAKING.md`
- the table in the root `README.md`
- a page in `ngx-app`

## Change Discipline

Keep edits scoped to the requested package or integration path. Do not move code between packages unless the package boundary requires it.

Do not revert unrelated local changes. This repo often has multiple package edits in progress.

When changing package APIs:

- Preserve backward compatibility unless the task explicitly allows a breaking change.
- Export new public symbols deliberately.
- Update the package `README.md` with current install/import/setup examples and consumer-facing usage notes.
- Update the package `AI.md` with current coding-agent guidance, package boundaries, SSR notes, and preferred APIs.
- Update the package's page in `ngx-app` after the release (a pull request there).
- Update `dependencies` (internal packages) and `peerDependencies` (Angular and host libraries).
- Run focused builds first, then `npm run build` when boundaries changed.

When in doubt, prefer clear package ownership and explicit dependencies over hidden coupling.
