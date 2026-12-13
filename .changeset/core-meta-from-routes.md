---
'@wawjs/ngx-core': patch
---

`provideNgxCore()` now creates `MetaService` at startup when route meta is on (`meta.applyFromRoutes`, the default), so titles and descriptions from route `data.meta` apply from the first navigation, also in prerendered pages. Before, they applied only after something injected `MetaService`.
