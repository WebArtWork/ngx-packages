# @wawjs/ngx-core

## 22.0.19

### Patch Changes

- [#12](https://github.com/WebArtWork/ngx-packages/pull/12) [`96fbbd0`](https://github.com/WebArtWork/ngx-packages/commit/96fbbd09578ff3a174b9b6ced78955d3f45b0c17) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Other `@wawjs/ngx-*` packages this package uses are now `dependencies` with a `^22` range instead of peers, so npm installs them with it. Angular, `rxjs` and `firebase` peers are now `^` ranges of their current major (Angular `^22.0.0`). Apps that list every package themselves keep working.

## 22.0.18

### Patch Changes

- [#4](https://github.com/WebArtWork/ngx-packages/pull/4) [`8f662c2`](https://github.com/WebArtWork/ngx-packages/commit/8f662c2ff26777fa67561c829a6ba814763569b0) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - `provideNgxCore()` now creates `MetaService` at startup when route meta is on (`meta.applyFromRoutes`, the default), so titles and descriptions from route `data.meta` apply from the first navigation, also in prerendered pages. Before, they applied only after something injected `MetaService`.

Versions up to 22.0.17 were released together with the other @wawjs/ngx-* packages; their history is in
the [root CHANGELOG.md](../../CHANGELOG.md). From here on Changesets writes this file.
