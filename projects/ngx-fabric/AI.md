# AI Usage Guide for @wawjs/ngx-fabric

Use this file as context for coding agents when an Angular project depends on `@wawjs/ngx-fabric`.

## Agent Instructions

```md
- This Angular project uses `@wawjs/ngx-fabric` for Fabric.js canvas integration, Angular-friendly canvas components/directives, and crop modal helpers.
- Import public APIs from `@wawjs/ngx-fabric`.
- Prefer bootstrapping canvas defaults with `provideNgxFabric({...})` in application providers.
- Prefer `FabricComponent` for template-level canvas usage and `FabricDirective` for direct Fabric canvas control.
- Prefer `FabricCropModalComponent` and `FabricCropModalService` for crop workflows before adding duplicate crop modals.
- The crop editor transforms the photo (pan/zoom/rotate/flip/skew) and keeps the canvas viewport at identity; export renders the canvas with `toCanvasElement`. Do not reintroduce `drawImage(source, sx, sy, ...)` cropping or `toJSON` undo snapshots. `FabricCropResult.source` is deprecated; use `base64`. Configure toolbar groups with `tools` and strings with `labels`.
- Prefer `injectFabricCropModalService()` for new on-demand crop actions. It wraps Angular `injectAsync()` so the crop modal service/component path is loaded only when the user opens the crop workflow.
- Keep browser-only canvas behavior SSR-safe. Do not access Fabric globals, canvas APIs, `window`, or `document` directly during server rendering.
```

## Common Setup

```ts
import { provideNgxFabric } from '@wawjs/ngx-fabric';

export const appConfig = {
	providers: [
		provideNgxFabric({
			renderOnAddRemove: true,
			preserveObjectStacking: true,
		}),
	],
};
```

## Package Boundaries

- Use `@wawjs/ngx-fabric` for Fabric canvas and crop workflows.
- Keep app-specific drawing tools and object models in the consuming app.
- To let people mark up an image (arrows, shapes, text, blur, crop), use `FabricImageEditorComponent`
  (`<ngx-fabric-image-editor [image] (saved) (cancelled)>`) instead of a new editor. It has no modal of its own:
  put it in the page, modal or overlay of the feature, sized by its container. Load it with
  `import('@wawjs/ngx-fabric')` when it is not used at startup. `saved` gives a `Blob` at the image's full size.
- Keep pure editor math in `src/editor/fabric-image-editor.utils.ts` with specs (`npm run test:fabric`).
