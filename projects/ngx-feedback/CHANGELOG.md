# @wawjs/ngx-feedback

## 22.3.0

### Minor Changes

- [#14](https://github.com/WebArtWork/ngx-packages/pull/14) [`c5605a7`](https://github.com/WebArtWork/ngx-packages/commit/c5605a7e496b6a0379524f84d371198efd264288) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Click a draft image to edit it with the `@wawjs/ngx-fabric` image editor before sending (loaded only when opened). The page explanation becomes "About this page" tips above the sessions: 3 lines, and a "Show more" button shows the rest. New texts `editImage`, `tips`, `showMore`, `showLess`.

### Patch Changes

- [#14](https://github.com/WebArtWork/ngx-packages/pull/14) [`b003dc8`](https://github.com/WebArtWork/ngx-packages/commit/b003dc8a17eef25c873a4b07692142a9ccc1111c) Thanks [@CrackerakiUA](https://github.com/CrackerakiUA)! - Shorter placeholders for a new topic ("New topic about this page", "New topic about the app") in a smaller, muted font, so they fit the field.
- Updated dependencies [[`c5605a7`](https://github.com/WebArtWork/ngx-packages/commit/c5605a7e496b6a0379524f84d371198efd264288)]:
    - @wawjs/ngx-fabric@22.1.0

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
