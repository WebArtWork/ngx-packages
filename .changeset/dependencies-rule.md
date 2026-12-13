---
'@wawjs/ngx-ace': patch
'@wawjs/ngx-core': patch
'@wawjs/ngx-crud': patch
'@wawjs/ngx-datetime': patch
'@wawjs/ngx-fabric': patch
'@wawjs/ngx-feedback': patch
'@wawjs/ngx-form': patch
'@wawjs/ngx-http': patch
'@wawjs/ngx-map': patch
'@wawjs/ngx-rtc': patch
'@wawjs/ngx-socket': patch
'@wawjs/ngx-tinymce': patch
'@wawjs/ngx-translate-firebase': patch
'@wawjs/ngx-translate': patch
'@wawjs/ngx-ui': patch
---

Other `@wawjs/ngx-*` packages this package uses are now `dependencies` with a `^22` range instead of peers, so npm installs them with it. Angular, `rxjs` and `firebase` peers are now `^` ranges of their current major (Angular `^22.0.0`). Apps that list every package themselves keep working.
