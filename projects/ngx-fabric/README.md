# @wawjs/ngx-fabric

`ngx-fabric` is the extracted Fabric canvas package for this workspace. It wraps Fabric.js in Angular-friendly component and directive APIs, plus a small provider for shared defaults.

## Install

```bash
npm i --save @wawjs/ngx-fabric
```

## Bootstrap

```ts
import { provideNgxFabric } from '@wawjs/ngx-fabric';

export const appConfig = {
	providers: [
		provideNgxFabric({
			selectionColor: 'rgba(37, 99, 235, 0.16)',
			renderOnAddRemove: true,
			preserveObjectStacking: true,
		}),
	],
};
```

## What It Includes

- `FabricComponent` for template-level canvas usage with JSON loading support
- `FabricDirective` for direct canvas instance control
- `provideNgxFabric()` for app-wide Fabric defaults
- `injectFabricCropModalService()` for lazy crop modal service loading with Angular `injectAsync()`
- `FabricImageEditorComponent` (`<ngx-fabric-image-editor>`): an image editor with drawing, shapes, text, blur and
  crop, placed wherever the feature needs it
- `FABRIC_CONFIG`, `FabricConfigInterface`, `FabricConfig`, and `FabricEvents`

## Notes

- `disabled` swaps the live `Canvas` for `StaticCanvas`.
- `loadFromJSON()` is available through the directive reference and is also used by the component `data` input.
- Width and height fall back to the container size through `ResizeObserver`.
- Event outputs follow camelCase Angular bindings, for example `objectAdded` for Fabric's `object:added`.
- Prefer `injectFabricCropModalService()` for new crop actions so the crop modal service and component load only when the user opens the crop workflow.
- Pass `[ariaLabel]="'...'"` on `FabricComponent` to give the `<canvas>` an accessible name (rendered as `aria-label`/`role="img"` on the host canvas element).
- `FabricCropModalComponent`'s crop stage is keyboard-reachable (`tabindex="0"`) and exposes `role="application"` with an `aria-label` plus `aria-describedby` pointing at the live status text; it still delegates dialog chrome (focus trap, Escape, `role="dialog"`) to `@wawjs/ngx-ui`'s `ModalService` via `FabricCropModalService`. Keyboard: arrow keys move the frame (Shift = 10px), `+`/`-` zoom, `Ctrl/Cmd+Z` undo, `Ctrl/Cmd+Shift+Z` or `Ctrl+Y` redo; resizing the frame is pointer-driven.

### Crop editor model

The canvas view is never transformed. Pan (drag the photo, wheel, pinch), zoom, rotate, flip and skew are applied to the photo, so the crop frame stays put and the photo moves under it. The frame can never leave the photo, and the photo can never be smaller than the frame. With `aspectRatio` set, only the corner handles show and the shape stays locked. Undo/redo (50 steps) stores plain numbers, not canvas JSON.

The result is rendered from the canvas, so rotation, flip and skew are baked in at source resolution. PNG keeps transparency; JPEG gets a white background. `FabricCropResult.source` is deprecated and only present when the photo is not rotated or skewed.

Extra options for `FabricCropModalService.open()`: `tools: { rotate, flip, skew, history }` (set a group to `false` to hide it), `labels` (translate every visible string, see `FabricCropLabels`), and `maxEdge` (scale the output down to a longest edge). If only one of `outputWidth` / `outputHeight` is set, the other follows the crop's ratio.

### Image editor

`FabricImageEditorComponent` (`<ngx-fabric-image-editor>`) edits an image in place: pen, highlighter, arrow,
rectangle, ellipse, text, blur (large pixels over an area, to hide private data) and crop, with colors, three line
widths, select and move, delete, undo and redo (50 steps). It fills its container and has no frame of its own, so
the feature that uses it decides where it lives: on a page, in an `ngx-ui` modal, or in its own overlay.

```ts
import { FabricImageEditorComponent, FabricImageEditorResult } from '@wawjs/ngx-fabric';

@Component({
	imports: [FabricImageEditorComponent],
	template: `<ngx-fabric-image-editor
		[image]="file"
		(saved)="save($event)"
		(cancelled)="close()"
	/>`,
})
export class Example {
	save(result: FabricImageEditorResult) {
		// result.blob at the full size of the image, result.format, result.width, result.height
	}
}
```

Inputs: `image` (URL, data URL or `Blob`), `tools` (`{ crop: false }` hides a tool), `labels` (every visible
string, `FabricImageEditorLabels`), `colors`, `widths` (screen pixels), `format` (`png`, `jpeg`, `webp`) and
`quality`. The image keeps its full size: the canvas is only scaled on screen, and line widths follow the screen.
Crop flattens what is drawn into the image (undo brings it back). Keyboard: `Ctrl/Cmd+Z` undo,
`Ctrl/Cmd+Shift+Z` or `Ctrl+Y` redo, `Delete` removes the selection. Browser only: the canvas starts after the
first render, so the component is safe to render on the server. Load it with `import('@wawjs/ngx-fabric')` when
it is not needed at startup, so Fabric stays out of the main bundle.

## AI Coding Agents

This package includes [AI.md](AI.md) with copyable instructions for Codex, Claude Code, Cursor, and other coding agents.

Copy this into the consuming project's `AGENTS.md`, `CLAUDE.md`, or equivalent file:

```md
- This Angular project uses `@wawjs/ngx-fabric` for Fabric.js canvas integration and crop workflows.
- Import public APIs from `@wawjs/ngx-fabric`.
- Prefer `provideNgxFabric({...})` for shared canvas defaults.
- Prefer `FabricComponent`, `FabricDirective`, `FabricCropModalComponent`, `FabricCropModalService`, and `injectFabricCropModalService()` before adding duplicate wrappers.
- Prefer `injectFabricCropModalService()` for new on-demand crop buttons so Angular can lazy-load the crop modal path with `injectAsync()`.
- Keep browser-only canvas behavior SSR-safe.
```
