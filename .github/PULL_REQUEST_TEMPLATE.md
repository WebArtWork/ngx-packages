## What changes for apps

<!--
Written for the developers of apps that use the package: what they get, what they need to do.
The changesets of this pull request repeat it in one or two sentences; that text goes into CHANGELOG.md and the
GitHub release, with a link back to this pull request.
-->

## Packages

<!-- For example `@wawjs/ngx-ui`. -->

## Migration

<!-- Steps apps must take, or "None". A breaking change waits for the next Angular major and updates the BREAKING.md of each package. -->

None.

## How it was tested

<!-- Unit tests, the pkg.pr.new preview build installed in ngx-app or a template, browser and SSR checks. -->

## Checklist

- [ ] A changeset describes the change for apps (`.changeset/<package>-<topic>.md`), or this pull request releases
      nothing (`npx changeset --empty`).
- [ ] `npm run build` and `npm test` pass.
- [ ] The package `README.md` and `AI.md` are updated where the API or the setup changed, and `BREAKING.md` for a
      breaking change.
