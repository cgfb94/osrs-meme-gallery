# Build, preview and publication boundaries

**Verified source:** `cgfb94/osrs-meme-gallery`, branch `review/staging-integrity-2026-12-25`, commit [`98c564e5a79aa906c5d889922a5d23e493f246d8`](https://github.com/cgfb94/osrs-meme-gallery/tree/98c564e5a79aa906c5d889922a5d23e493f246d8). This guide describes the implemented static MVP at that revision. It does not authorize media publication or hosting changes.

## Architecture

```mermaid
flowchart LR
  M[Curator manifest + local prepared media] --> S[scripts/stage.mjs]
  S -->|dry run by default; optional local write| R[New staging directory + catalogue + receipt]
  F[synthetic fixtures] --> B[scripts/build.mjs]
  R -->|local catalogue/media inputs| B
  X[remote HTTPS media URLs] -->|URLs only; no fetch| B
  B --> D[Static HTML, JS/CSS, catalogue, .nojekyll]
  D --> P[scripts/preview.mjs on 127.0.0.1]
  D -. manual owner-authorized hosting only .-> H[Future host; not configured]
```

- `src/catalogue.mjs` owns the v1 allow-listed schema, portable URL/path rules, search and route functions.
- `scripts/stage.mjs` validates an owner-provided selection and streams local media into a **new local** staging directory. Its default is a dry run.
- `scripts/media-integrity.mjs` resolves files inside the chosen media root, hashes/streams bytes, checks basic static-poster signatures and verifies receipts. It performs no network I/O.
- `scripts/build.mjs` emits static routes, assets and metadata. A build is not a deployment.
- `scripts/preview.mjs` serves an already built directory over loopback only. It is not a production server.

There is no runtime framework or installed package dependency in `package.json`; the declared runtime is Node.js `>=20`, with ES modules and Node's built-in test runner. The repository has no configured Pages deployment, publishing workflow or CI workflow at this pin. Generated `.nojekyll` supports a possible Pages source but does not activate it. `PUBLICATION.md` is the owner-facing policy checklist, not a deployment script.

## Local verification commands

From a clean checkout, use Node 20 or newer:

```sh
node --version
npm test
npm run build
npm run preview
```

The build writes to `dist` by default and refuses to reuse an existing output directory. For repeated checks, give it a new path and preview the same path:

```sh
GALLERY_OUT=/tmp/osrs-gallery-synthetic npm run build
GALLERY_OUT=/tmp/osrs-gallery-synthetic npm run preview
```

`preview` defaults to `127.0.0.1:4173`; set `PORT=0` to request an ephemeral port. For a nested project path, set `PREVIEW_PREFIX=/osrs-meme-gallery` and open `http://127.0.0.1:4173/osrs-meme-gallery/`. Preview returns 404 for missing/incomplete paths and rejects resolved paths outside its build root. Do not bind it to a public interface or treat it as production hosting. The loopback server supports GET and HEAD and a single `bytes` range for GET (closed/open-ended or suffix, exact 206 length/range; unsatisfiable 416). Malformed, unsupported-unit or multiple ranges are ignored and serve the full resource. Without validators, `If-Range` also serves the full resource. HEAD reports full-file metadata and no body. These are local seek tests, not production CDN validation.

At this exact pin, the local source snapshot was checked against the remote Git object IDs for `README.md`, `PUBLICATION.md`, `package.json`, catalogue, app, build, preview, media-integrity, fixtures and tests; each relevant blob matched. `AGENTS.md` differed in the older local snapshot, so repository instructions were read from the pinned GitHub source instead. With Node `v24.24.0`, `npm test` passed **24/24 tests**, and a fresh-path synthetic `npm run build` generated **8 static pages**. This checks the synthetic local implementation only; it is not browser/device accessibility acceptance, genuine-media validation, remote-origin verification or release approval.

## Staging an approved selection

The local manifest shape is:

```json
{
  "publicationApproved": true,
  "rightsReviewed": true,
  "selected": ["collection-id/variant-id"],
  "catalogue": { "catalogueVersion": 1, "mediaBaseUrl": "./media/", "collections": [] }
}
```

The example is structural only; a publishable catalogue needs complete, validated records, including selected variants and media assets. The selected list must exactly equal the variants represented in `catalogue`. If any collection resolves as game-derived, `rightsReviewed: true` is required. These booleans record an explicit owner assertion; the script does not verify legal rights or confirm who made the assertion. Do not set them as a shortcut around review.

Default dry run (does not create the destination):

```sh
npm run stage -- publication.json /path/to/approved-media /path/to/new-staging
```

After owner approval and independent rights/selection review, an authorized local worker may add `--write` to create the new staging directory. The destination must not already exist and must not be inside the input media root. The command copies selected local source bytes, writes a sanitized `catalogue.json` and a versioned `staging-receipt.json`; it does not publish, change Git, render media or fetch URLs. On source changes, byte/hash mismatch, unsafe paths, wrong poster signature or an unsafe destination, it fails instead of treating the result as ready. Retain the original private source separately.

## Building from staged or remote delivery

A staged local catalogue can be built with its media root and exact site URL. Use a **fresh output path**. Example (POSIX shell):

```sh
GALLERY_CATALOGUE=/path/to/new-staging/catalogue.json \
GALLERY_MEDIA_ROOT=/path/to/new-staging/media \
GALLERY_OUT=/tmp/osrs-gallery-release-candidate \
SITE_URL=https://example.invalid/gallery/ \
npm run build
```

`SITE_URL` must be public HTTPS with no credentials, query or fragment. It controls canonical/Open Graph URLs and the sitemap; do not use an example domain for an actual release. `MEDIA_BASE` can override the catalogue media base at build time. `GALLERY_STAGE_RECEIPT` can select a receipt file; if set it requires both `GALLERY_CATALOGUE` and `GALLERY_MEDIA_ROOT`. If no explicit receipt is set but `staging-receipt.json` is beside the catalogue, build checks it. Receipt success proves the recorded local catalogue and local source bytes match; it is not publication permission and cannot prove what a remote origin serves.

If the catalogue uses local `./.../` media URLs, `GALLERY_MEDIA_ROOT` is required. A local delivery base must not overlap generated site routes/files. For remote-only HTTPS delivery, no local media root is needed, but the build does **not** fetch or verify remote media bytes. In a mixed build it copies only locally referenced files. A local receipt does not certify a remote override. Check the real host's bytes, MIME, CORS, playback, checksums, download behaviour and responsive/accessibility rendering separately before release.

Successful output includes `index.html`, collection/variant route pages, About and Copyright & Usage pages, `catalogue.json`, frontend files, `.nojekyll`, and `sitemap.xml` only when a site URL is supplied. The About page is short and community-facing; rights details and optional owner-approved contact link are on the separate Copyright & Usage route. Game-derived browse/collection/variant pages receive the policy attribution notice generated in `scripts/build.mjs`. Synthetic demo pages carry a synthetic notice and must not be described as authentic game media.

The optional `COPYRIGHT_CONTACT_URL` must be a public HTTPS URL without credentials. It is inserted only as a destination for an owner-approved private reporting channel; setting a URL does not verify the channel, privacy, availability or ownership. Without it, the copyright page links to public GitHub issues and warns against sharing sensitive information there. Do not configure a personal address or create a contact service without owner approval.

## Validation and known limits

- The schema is allow-listed and strict about IDs, dates, formats, checksums, positive dimensions/byte counts, portable keys and duplicate identities. `synthetic` is separate from the collection's `gameDerived` classification.
- The privacy guard rejects obvious local/workspace/project paths, control characters and common credential/expiry URL parameters. It is not comprehensive DLP. Curators must inspect all public text, URLs, generated HTML/JSON and media metadata; a safe-looking validator result is not a privacy clearance.
- Stage/build hash local media while streaming and compare declared asset hashes. Posters have no independent declared v1 checksum; their local bytes are captured in the staging receipt. PNG/JPEG/WebP poster checks inspect signatures only. They are not full decoders, malware scans, metadata scrubbing or serving-MIME verification.
- No source video transcoding, thumbnail creation, media download, game-cache handling, live project discovery, account, backend, usage analytics, social posting, automated release or host setup is implemented here.
- The current generated policy notice and link are implementation behaviour, not evidence that Jagex approved the site. Current Fan Content Policy scope for extracted cache data, redistribution/downloadable derivatives and the planned open-source toolkit remains an owner/legal review question. See [`PUBLICATION.md`](../../PUBLICATION.md) and the [official policy](https://legal.jagex.com/docs/policies/fan-content-policy). Do not claim a media licence or apply one blanket licence to derivative works.
- Native browser/device accessibility review, actual public media origin, CORS/MIME/download verification, final owner selection, rights/contact decisions, Pages settings, deployment and publication all remain unverified/owner-gated.

## Manual hosting boundary

`README.md` contains the current GitHub Pages and later object-storage notes. They are instructions only. Before any hosting operation, obtain explicit owner authorization, inspect the complete final build and catalogue, verify real media and rights, check attribution on every applicable page, and use the exact final URL. This documentation task has not enabled CI, configured Pages/R2, uploaded media, deployed or published anything.
