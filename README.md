# ngx-packages

Angular 22 libraries from Web Art Work, published on npm as `@wawjs/ngx-*`. Each package is released on its
own; live demos and API docs of all of them are in [ngx-app](https://ngx-app.webart.work)
([source](https://github.com/WebArtWork/ngx-app)).

## Packages

| Package | npm | What it does | Docs |
| --- | --- | --- | --- |
| [`@wawjs/ngx-core`](projects/ngx-core/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-core)](https://www.npmjs.com/package/@wawjs/ngx-core) | SSR-safe services: core, DOM, emitter, store, meta, resources | [demo](https://ngx-app.webart.work/core/) |
| [`@wawjs/ngx-http`](projects/ngx-http/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-http)](https://www.npmjs.com/package/@wawjs/ngx-http) | HTTP and network state | [demo](https://ngx-app.webart.work/http/) |
| [`@wawjs/ngx-crud`](projects/ngx-crud/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-crud)](https://www.npmjs.com/package/@wawjs/ngx-crud) | Signal-first collections with offline writes | [demo](https://ngx-app.webart.work/crud/) |
| [`@wawjs/ngx-ui`](projects/ngx-ui/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-ui)](https://www.npmjs.com/package/@wawjs/ngx-ui) | UI components, theme, startup screen | [demo](https://ngx-app.webart.work/ui/) |
| [`@wawjs/ngx-form`](projects/ngx-form/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-form)](https://www.npmjs.com/package/@wawjs/ngx-form) | Dynamic forms from a schema | [demo](https://ngx-app.webart.work/form/) |
| [`@wawjs/ngx-map`](projects/ngx-map/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-map)](https://www.npmjs.com/package/@wawjs/ngx-map) | Google Maps, address search, Photon geocoding | [demo](https://ngx-app.webart.work/map/) |
| [`@wawjs/ngx-translate`](projects/ngx-translate/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-translate)](https://www.npmjs.com/package/@wawjs/ngx-translate) | Languages and runtime translations | [demo](https://ngx-app.webart.work/translate/) |
| [`@wawjs/ngx-translate-firebase`](projects/ngx-translate-firebase/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-translate-firebase)](https://www.npmjs.com/package/@wawjs/ngx-translate-firebase) | Custom translations in Firestore with an editor page | [demo](https://ngx-app.webart.work/translate-firebase/) |
| [`@wawjs/ngx-feedback`](projects/ngx-feedback/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-feedback)](https://www.npmjs.com/package/@wawjs/ngx-feedback) | Feedback chats on every page, in webart-work or your own Firebase | [demo](https://ngx-app.webart.work/feedback/) |
| [`@wawjs/ngx-chat-ai`](projects/ngx-chat-ai/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-chat-ai)](https://www.npmjs.com/package/@wawjs/ngx-chat-ai) | AI chats with your team's personas, human handover and editable AI rules, on Firebase | after release |
| [`@wawjs/ngx-datetime`](projects/ngx-datetime/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-datetime)](https://www.npmjs.com/package/@wawjs/ngx-datetime) | Date and time helpers, calendar and picker | [demo](https://ngx-app.webart.work/datetime/) |
| [`@wawjs/ngx-socket`](projects/ngx-socket/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-socket)](https://www.npmjs.com/package/@wawjs/ngx-socket) | Socket.IO connection and events | [demo](https://ngx-app.webart.work/socket/) |
| [`@wawjs/ngx-rtc`](projects/ngx-rtc/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-rtc)](https://www.npmjs.com/package/@wawjs/ngx-rtc) | WebRTC media and peer connections | [demo](https://ngx-app.webart.work/rtc/) |
| [`@wawjs/ngx-ace`](projects/ngx-ace/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-ace)](https://www.npmjs.com/package/@wawjs/ngx-ace) | Ace code editor | [demo](https://ngx-app.webart.work/ace/) |
| [`@wawjs/ngx-fabric`](projects/ngx-fabric/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-fabric)](https://www.npmjs.com/package/@wawjs/ngx-fabric) | Fabric.js canvas | [demo](https://ngx-app.webart.work/fabric/) |
| [`@wawjs/ngx-tinymce`](projects/ngx-tinymce/README.md) | [![npm](https://img.shields.io/npm/v/@wawjs/ngx-tinymce)](https://www.npmjs.com/package/@wawjs/ngx-tinymce) | TinyMCE rich text editor | [demo](https://ngx-app.webart.work/tinymce/) |

## Versions

The major version of every package is the Angular major it supports (`22.x.y` for Angular 22). Minor and patch
numbers are per package. Each package's changes are in its `CHANGELOG.md` and in the GitHub release of each
version; `BREAKING.md` describes upgrades between majors. Releases up to 22.0.17 were made together and are
listed in the root [CHANGELOG.md](CHANGELOG.md).

## Contributing

Every change goes through a pull request with a changeset; merging the release pull request publishes to npm.
See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT, [Web Art Work](https://webart.work)
