# Using and curating the gallery

**Scope:** the static catalogue behaviour implemented at [`98c564e5a79aa906c5d889922a5d23e493f246d8`](https://github.com/cgfb94/osrs-meme-gallery/tree/98c564e5a79aa906c5d889922a5d23e493f246d8). This is a reference for visitors and catalogue curators, not a promise that a particular collection is published or cleared for reuse.

## Browse and download

The home page searches collection and variant names, descriptions, aliases, tags, characters, equipment, game modes and categories. Filters cover file format, game mode, category, transparency and captions; results can be ordered by featured, recent or title. A card opens a stable collection/variant page. On a variant page you can inspect its poster, switch to a GIF or MP4 preview when one is listed, open another variant, copy or share the page link, and download a listed asset. PNG, GIF, MP4 and WebP downloads can be catalogued; an asset is not present merely because the interface supports its format.

The pages are prebuilt HTML. They do not upload files, make accounts, create memes, or edit a collection. A missing or unbuilt route returns 404 in the local preview; it is not evidence that an asset has been removed from a source project. Cross-origin downloads may fall back to opening the media URL for manual saving if the browser cannot fetch it.

## How a catalogue is organised

A collection groups related versions of a meme. A variant is one named composition/appearance. Each variant points to a poster and lists the downloadable media records for that variant. Stable lower-case hyphenated IDs form routes such as `meme/<collection-id>/<variant-id>/`; changing an ID changes its public route.

The accepted v1 fields are defined by [`src/catalogue.mjs`](https://github.com/cgfb94/osrs-meme-gallery/blob/98c564e5a79aa906c5d889922a5d23e493f246d8/src/catalogue.mjs). `fixtures/catalogue.json` is an abstract synthetic example, not a production record. At a glance:

| Record | Required content | Optional content |
| --- | --- | --- |
| Catalogue | `catalogueVersion: 1`, `mediaBaseUrl`, non-empty `collections` | `synthetic` |
| Collection | unique `id`, `title`, `description`, non-empty `variants` | `tags`, `aliases`, `gameDerived`, `credits` |
| Variant | unique `id`, `title`, `description`, `poster`, `posterAlt`, valid `published` date, non-empty `assets` (synthetic build fills the sample assets) | `posterUrl`, `featured`, `tags`, `aliases`, `characters`, `equipment`, `gameModes`, `categories`, `attribution`, `provenance` |
| Asset | unique `id`, `format`, positive safe-integer `width`, `height`, `bytes`, `revision`, booleans `transparent` and `captioned`, 64-character lowercase SHA-256, portable `objectKey` | positive `durationSeconds` for GIF/MP4, HTTPS `url` override |

Allowed asset formats are `png`, `gif`, `mp4`, and `webp`; the object key must end in the matching extension. GIF/MP4 records require a duration. Dates use `YYYY-MM-DD`. A poster is a separate static image path with `.png`, `.jpg`, `.jpeg`, or `.webp`; it does not have its own full asset record in v1. Local staging records and verifies its bytes in the receipt.

Object keys are relative portable paths, not absolute disk paths. Use one exact spelling and byte identity for a key. The validator rejects path traversal, case-colliding aliases, file/directory conflicts, invalid cross-record byte claims and URLs that appear to carry credentials or expiring access tokens. It does not fetch external URLs.

## Optional credits and provenance

Use `collections[].credits` only for known, reviewed public information. Supported fields are `originalMeme`, `creator`, `source`, `sourceUrl`, `gameAttribution`, `thirdPartyLicences`, `restrictions`, and `productionCredits`. Unknown facts should be omitted rather than guessed. A variant can have visible `attribution` strings and machine-readable public `provenance` strings. `provenance` is not a private audit store: do not put internal task names, private project IDs, local paths, scene data, cache details, credentials or unapproved personal information there. Source links must be public HTTPS URLs without embedded credentials.

`gameDerived` belongs to a collection. Omit it for ordinary game-derived collections (which default to game-derived for a non-synthetic catalogue); set it to `false` only when that collection contains no game intellectual property. A synthetic catalogue cannot claim that its entries are game-derived. Keep the synthetic flag and placeholder descriptions truthful.

The generated page shows optional collection credits and variant attribution. Text is escaped when rendered, but escaping is not a privacy or rights review. The validator's path/token checks are conservative accidental-disclosure guards, not comprehensive secret scanning. A curator must review every field and the full generated catalogue before any public release.

## Rights and attribution

The About and Copyright & Usage pages are generated from `scripts/build.mjs`. The build also places the current section 8.1 attribution notice and a link to the [Jagex Fan Content Policy](https://legal.jagex.com/docs/policies/fan-content-policy) on generated browse, collection and variant pages whose listings or related content include game-derived media. The site footer identifies the gallery as unofficial and not affiliated with Jagex. Review the exact generated notice and page coverage in source and built output; do not assume that placing a notice grants permission.

Original meme references and other third-party materials retain their respective rights. A listed credit is not a licence. Downloading a file does not transfer ownership or grant permission to reuse, modify or redistribute underlying game or third-party material. No blanket Creative Commons or media licence is granted. Any future software licence for OSRS Meme Kit is separate from media rights. The site is intended to remain non-commercial initially, but non-commercial use alone is not legal clearance.

The catalogue's `publicationApproved` and `rightsReviewed` booleans are explicit owner assertions checked by the local staging script, not an automated legal conclusion or proof of Jagex approval. Keep unpublished or uncertain media out of the public manifest. The repository's [`PUBLICATION.md`](../../PUBLICATION.md) remains the owner-facing release checklist; re-check current terms and uncertain cache, distribution and downloadable-derivative questions before release.

Copyright or removal requests currently link to public GitHub issues, with a warning not to post private or sensitive information. A dedicated private contact link is optional and must be configured only after the owner supplies and approves that channel. Do not invent a contact address or suggest that a private channel exists when it has not been configured.

## Curator hand-off

For source preparation, staging receipts, environment variables and build checks, use the [developer build and publication guide](../developer/build-and-publication.md). The local stage command is deliberately not a publisher: it can validate and copy selected files into a new local staging directory, but it does not upload them, configure hosting, or grant approval.

### Media playback and downloads

Select **Play preview** deliberately; video controls remain available if playback cannot start automatically. **Download** uses the native browser path for same-origin media. For a remote host, the gallery requests a browser download when its CORS policy permits it; this does not prove a completed download. If that request fails, use the separate **Open media** link (opens in a new tab) and save manually, subject to the media usage rules. The direct link is available without JavaScript and does not rely on an asynchronous popup.
