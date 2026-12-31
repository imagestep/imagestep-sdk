# Changelog

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/),
and before 1.0 a minor version may change the interface.

## 0.4.0 — 2027-01-01

### Removed

- **Breaking:** `client.templates`, `client.images.render()`, the `template_id` and `items` arguments of `ops.run()`, and the
  type `TemplateData`. The API dropped template rendering, the `render_template` op included, on 2027-01-01, earlier than
  the 2027-04-15 it had been announced for, and nothing replaces it:
  https://imagestep.dev/docs/changelog#2027-01-01-render-template. The render jobs an account has are still read like any
  other.

## 0.3.0 — 2026-12-31

### Changed

- **Breaking:** an asset's times are ISO-8601 strings, not epoch milliseconds, because the API's are
  ([API changelog](https://imagestep.dev/docs/changelog#2026-12-31-asset-times-iso)): `createdAt`, `updatedAt`, `expiresAt`
  and `takenAt` on an asset, `createdAt` and `expiresAt` on a list row, `lastCreatedAt` on a collection, and `expiresAt` in
  what `read_metadata` answers. The generated TypedDicts say `str`; `datetime.fromisoformat()` parses them.

### Removed

- `ModelDTO` (`models.list()`): the snake_case fields, `parameters`, `supported_parameters` and `created` are gone from the
  API and the generated types ([API changelog](https://imagestep.dev/docs/changelog#2026-12-31-model-fields)). Read the
  camelCase fields, and `params` (typed `ModelParam`).
- `JobEvent` / `JobItemEvent` data: `jobId` on `job.completed` / `job.failed`, `creditsCharged` and `itemIndex` are gone from the API
  and the generated types ([API changelog](https://imagestep.dev/docs/changelog#2026-12-31-webhook-names)). Read `id`,
  `actualCredits` and `index`. An item event keeps `jobId`, its job.
- The generated TypedDicts follow the API: `StageUploadResponse` has no `error` and an import's result has no `errors`
  ([API changelog](https://imagestep.dev/docs/changelog#2026-12-31-per-row-failures)). Read `failure`, and `failures` on
  what an import answers. The client itself has read `failure` since 0.2.0.

### Added

- The generated types have the fields the API has gained since 0.2.0: `aiGenerated` on an asset (an AI model made it, or it
  was made from one a model made); `downgrade` on a job item (the output comes from the rendering embedded in a RAW
  file, not from its sensor data); `deprecation` on a model that is being retired, and `details` on a dry run's warning
  about one.

### Deprecated

- `client.templates`, `client.images.render()` and `ops.run("render_template", …)`: the API drops template rendering on
  2027-04-15 and nothing replaces it — https://imagestep.dev/docs/changelog#2026-12-31-render-template. They
  work until then; save the templates you want to keep from `templates.get(template_id)`.

### Security

- Every id in a request path is percent-encoded (`@` kept, for `slug@version`). An id was pasted into the path as
  given, and httpx folds `..` segments, so an untrusted id could steer a call onto another route of the same account —
  `assets.delete("../api-keys/self")` revoked the client's own key. The JS SDK already encoded them.
- `verify_webhook_signature` answers `False` for a signature header holding a non-ASCII character; it raised
  `TypeError`, so a receiver answered 500 instead of rejecting the delivery.

## 0.2.0 — 2026-10-24

### Deprecated

- `ModelDTO` (`models.list()`): the snake_case fields, `parameters`, `supported_parameters` and `created` go on
  2027-01-12 — https://imagestep.dev/docs/changelog#2026-10-14-model-fields. Read the camelCase fields beside them
  (`providerPrice`, `priceRange`, `maxInputEdge`, …) and `params`, the parameters a model takes in the shape of an op's
  `params` (typed `ModelParam`).
- `JobEvent` / `JobItemEvent` data: `jobId` on `job.completed` / `job.failed`, `creditsCharged` and `itemIndex` go on 2027-01-12 —
  https://imagestep.dev/docs/changelog#2026-10-14-webhook-names. Read `id`, `actualCredits` and `index` beside them,
  the names `jobs.get()` gives the same facts. New and staying: `cancelledItems` on the job events, `op` on all four.

### Changed

- **Breaking:** `assets.delete()` (sync and async) answers the same shape for one id as for several, the API's batch
  result `{"deletedCount": …, "deleted": [ids]}`, annotated `BatchDeleteResultDTO`. One id used to answer
  `{"deleted": 1}`, a shape the SDK made up; code that reads `["deleted"] == 1` now reads `["deletedCount"] == 1`.
  One id is still `DELETE /assets/{id}`, so an id that is not there still raises `404 asset_not_found`; several ids
  skip the ones already gone.
- `assets.upload_many()` / `upload()` (sync and async): a file the API will not stage fails with the API's own code
  ([API changelog](https://imagestep.dev/docs/changelog#2026-10-14-per-row-failures)) —
  `unsupported_format` (not an image; `param` `fileName`), `payload_too_large` (over 100 MB; `param` `fileSize`) or
  `invalid_param` (no size; `param` `fileSize`) — read from the API's new per-file `failure`. It used to be
  `invalid_param` on `file` for all three, a code the SDK made up.
- The generated `AssetError` TypedDict is now `ItemError` (in `imagestep._generated`): the same keys plus an optional
  `param`, and the type every per-row failure has.

- `ImageStepError.code` is `None` when the answer carried no error envelope — a proxy's HTML 502, an edge's bare 429 —
  as in the JavaScript SDK. It used to be `internal_error` for a 5xx and `unknown_error` otherwise; `unknown_error` is
  not a code the API sends, and `internal_error` claimed one it did not. Branch on `retryable` (unchanged: a 429 or a
  5xx is retryable) and `status` for those.

### Fixed

- `assets.upload()` / `upload_many()` (sync and async) stream a file given by its path: it is hashed 1 MiB at a time
  and sent from disk with its length, opened again for a retry. It used to be read into memory whole and copied again
  by httpx — about three times the file at peak, per file in flight (`upload_many` runs four at once). `put_object()`
  takes a path as well as bytes. Bytes passed in are no longer copied.
- `ModelDTO["supported_parameters"]` is typed `list[str]`: the keys a job's `parameters` may name on that model,
  derived by the API from the model's `parameters` (on some models it used to be a different, wrong list).
- `assets.iterate`, `jobs.iterate`, `jobs.iterate_items`, `jobs.outputs` and `agent.iterate_reports` (sync and async)
  annotated their items with types the module never imported, so `typing.get_type_hints` raised `NameError` and type
  checkers reported the names as undefined. Every public method's annotations now resolve, and a test holds them to it.
- Answers the API documents are typed with their generated TypedDicts instead of `dict[str, Any]`: `assets.status`
  (`AssetStatus`, including a failed asset's `error`), `assets.delete` (`BatchDeleteResultDTO`),
  `agent.feedback` (`Feedback`), `usage.get` (`UsageSummary`) and both `import_` methods. Annotations only — nothing
  changes at runtime.

### Added

- `JobEvent`, `JobItemEvent` and `WebhookTestEvent` have `apiVersion` (`"v1"`): the API now sends the version of an
  event body's shape with every event. What may change inside `v1`, and the changelog that announces anything
  breaking: https://imagestep.dev/docs/changelog.
- The resource types are importable from the package: `from imagestep import Asset, Job, JobSummary, UsageSummary`,
  and the rest of the names the JS SDK exports. They used to be reachable only through the private `_generated`
  module.
- `construct_webhook_event` is annotated with `WebhookEvent` (exported), the union of the generated `JobEvent`,
  `JobItemEvent` and `WebhookTestEvent` TypedDicts — a type checker narrows `data` on `event["type"]`. It used to be
  `dict[str, Any]`; the value is the same parsed JSON.
- `images.metadata` is annotated `ImageMetadata` and `images.transform` `bytes | SyncUrlResult` (sync and async), both
  generated TypedDicts and importable from the package. They used to be `dict[str, Any]`.

## 0.1.1 — 2026-10-03

### Changed

- The package's Repository link points to the public source repository,
  [imagestep/imagestep-sdk](https://github.com/imagestep/imagestep-sdk). No change to the code.

## 0.1.0 — 2026-10-03

First release of the Python SDK for the [ImageStep](https://imagestep.dev) API.

- `ImageStep` and `AsyncImageStep`, one surface for both: `assets` (upload, upload from URL, list and search,
  collections, tags, publish, download), `ops` (every op in the catalogue, plus a method per common op such as
  `remove_bg` and `upscale`), `images` (the synchronous lane: bytes in, bytes out, nothing stored), `jobs` (submit,
  dry-run estimate, wait, outputs, resume, cancel), `presets`, `templates`, `models`, `webhooks` (including
  signature verification), `agent` and `usage`.
- Reliability built in: a `retryable` answer is retried with `Retry-After` honoured, every write carries one
  `Idempotency-Key` across its attempts, and every failure is an `ImageStepError` with `code`, `retryable`,
  `param` and the service's request id.
- Python 3.10+, one runtime dependency (`httpx`), typed with TypedDicts generated from the API's OpenAPI document.
