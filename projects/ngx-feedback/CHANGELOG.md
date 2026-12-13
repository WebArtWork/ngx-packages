# @wawjs/ngx-feedback

## 22.2.1

### Patch Changes

- [#12](https://github.com/WebArtWork/ngx-packages/pull/12) [`96fbbd0`](https://github.com/WebArtWork/ngx-packages/commit/96fbbd09578ff3a174b9b6ced78955d3f45b0c17) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Other `@wawjs/ngx-*` packages this package uses are now `dependencies` with a `^22` range instead of peers, so npm installs them with it. Angular, `rxjs` and `firebase` peers are now `^` ranges of their current major (Angular `^22.0.0`). Apps that list every package themselves keep working.

## 22.2.0

### Minor Changes

- [#10](https://github.com/WebArtWork/ngx-packages/pull/10) [`f802a42`](https://github.com/WebArtWork/ngx-packages/commit/f802a42bf3885340907e1ab3ae04ac270dbc92cd) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - The "This page" and "New page ideas" tabs are replaced by a globe button next to close: pressed, the panel shows the sessions about the whole app. New texts `global` and `wholeApp`; `thisPage` and `ideas` are deprecated and no longer shown.

## 22.1.0

### Minor Changes

- [#8](https://github.com/WebArtWork/ngx-packages/pull/8) [`f663e1c`](https://github.com/WebArtWork/ngx-packages/commit/f663e1cacb62e0713b6b394d588dfcd3e24bb162) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - The chat has a compact composer (one growing line, Enter sends), files, and an area picker that adds a screenshot of a part of the page with its position and CSS selector. With the default project files go to the it.webart.work API (Cloudflare R2, container `ngx-feedback`); with your own Firebase project pass `upload` and update your rules from the package's `firestore.rules` (messages may now have `attachments`). The back arrow in a chat is replaced by a breadcrumb.

Changesets writes this file.
