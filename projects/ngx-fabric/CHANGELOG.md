# @wawjs/ngx-fabric

## 22.1.0

### Minor Changes

- [#14](https://github.com/WebArtWork/ngx-packages/pull/14) [`c5605a7`](https://github.com/WebArtWork/ngx-packages/commit/c5605a7e496b6a0379524f84d371198efd264288) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - New `FabricImageEditorComponent` (`<ngx-fabric-image-editor>`): edit an image with pen, highlighter, arrow, rectangle, ellipse, text, blur and crop, colors, line widths, undo and redo. It fills its container and has no modal of its own, so you place it on a page or in your own modal; `saved` gives the edited image as a `Blob` at full size.

## 22.0.18

### Patch Changes

- [#12](https://github.com/WebArtWork/ngx-packages/pull/12) [`96fbbd0`](https://github.com/WebArtWork/ngx-packages/commit/96fbbd09578ff3a174b9b6ced78955d3f45b0c17) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Other `@wawjs/ngx-*` packages this package uses are now `dependencies` with a `^22` range instead of peers, so npm installs them with it. Angular, `rxjs` and `firebase` peers are now `^` ranges of their current major (Angular `^22.0.0`). Apps that list every package themselves keep working.

Versions up to 22.0.17 were released together with the other @wawjs/ngx-* packages; their history is in
the [root CHANGELOG.md](../../CHANGELOG.md). From here on Changesets writes this file.
