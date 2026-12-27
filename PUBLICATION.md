# Publication checklist
This checklist is for the gallery owner; no real media is published by this repository.

- [ ] Re-read the current [Jagex Fan Content Policy](https://legal.jagex.com/docs/policies/fan-content-policy) and applicable terms before each release. Review recorded 25 December 2026, policy v1.4 dated 29 September 2026. This is a checklist, not legal clearance or advice.
- [ ] Review exact intended use and obtain clarity or rights where needed. Section 3.1 sets a revocable, nontransferable, non-commercial, non-sublicensable permission subject to the policy. Non-commercial use alone is not blanket authorization.
- [ ] Review the permitted artwork and 3D provisions (4.1.3 and 4.1.5: personal 3D use and short animated films), and own-site sharing under 4.2. Confirm the intended distribution of downloadable derivatives rather than extrapolating that these provisions automatically cover the gallery.
- [ ] Separately review restrictions concerning reverse engineering and unauthorized game access (6.1.2) and software/applications (6.1.3), including how game-cache extraction and an open-source toolkit fit within them. Official program modifications/plugins have separate conditions (4.1.6). Do not assume those conditions cover a standalone toolkit.
- [ ] Review [section 7.2](https://legal.jagex.com/docs/policies/fan-content-policy#id-7----can-i-create-expansions-of-your-fictional-universe-through-content-like-fan-fiction) for the exact proposed release. It describes a continuing licence from the creator to Jagex and its partners on distribution of qualifying new content, including modification, redistribution and use of the creator's name, without a payment, credit or approval requirement. Its placement under universe expansions and its broader wording make applicability to the specific work a scope question, not a settled conclusion. The stated licence survives policy termination or change; it is distinct from Jagex's revocable permission to the fan in section 3.1. Resolve this as part of the owner's rights decision before distributing, without assuming rights in third-party media.
- [ ] Keep the initial gallery non-commercial; sections 5.4 and 6.1.8 restrict commercial exploitation involving generative AI. No Jagex approval is implied. Resolve any uncertain policy scope with appropriate rights review or clarification before release; do not contact Jagex without owner authorization.
- [ ] Identify and review original meme references, sources, known creators and third-party rights. Record collection-specific credits, licences, restrictions and the appropriate production credits. Never impose a blanket media licence or claim ownership of underlying IP. Software licences and media rights are independent.
- [ ] Review every chosen variant visually; explicitly approve the specific public selection separately from creative or production approval. Set `publicationApproved: true` and, for game-derived content, `rightsReviewed: true` only after the owner completes the actual review. Those flags record an assertion, not legal verification.
- [ ] Use public catalogue fields only. Exclude private scenes, cache, geometry, internal project metadata, unapproved media and private paths. The v1 validator rejects undeclared fields, obvious local home/workspace/task/project paths, localhost/common non-public address literals and common signed/token URL parameters before stage or build. This is a conservative accidental-disclosure guard, not comprehensive secret detection: review all values and the complete public catalogue yourself. Do not use expiring or credential-bearing media URLs; stable public links only. The literal-host guard does not resolve DNS or verify redirects, and is not an exhaustive special-use address catalogue; verify actual public delivery separately. Relative bundled media paths are still supported.
- [ ] Run staging in dry-run mode, confirm public object keys, byte sizes, hashes and derivative formats; check that each game-derived listing/detail displays the exact section 8.1 notice visibly. Synthetic fixtures must not falsely claim Jagex derivation.
- [ ] Confirm the About and Copyright & Usage links function and the public issue link warns users against sensitive disclosures. Configure a dedicated private contact URL only with the owner's approval; do not publish personal email or create a contact account without permission.
- [ ] Compare the selected delivery origin's actual media bytes with each reviewed local checksum, including any external poster or asset URL override. A local staging receipt cannot prove remote delivery. Confirm portable relative keys and the exact local media folder if bundled, and do not publish duplicate stage bytes to an unrelated origin.
- [ ] Approve the exact public derivatives and delivery form, including audio. The current gallery lists downloadable assets and direct URLs; removing download buttons does not prevent saving bytes delivered to visitors. Do not list or stage high-resolution masters unless their distribution is approved. A narrower online-display-only release would need a rights review and an appropriate delivery design, not a promise of technical non-downloadability.
- [ ] Rehearse withdrawal using synthetic media, then confirm the actual host's process before release. See below. Do not imply removal from all caches or previously downloaded copies.
- [ ] Test actual responsive layout, playback, downloadable media, CORS if relevant, accessibility, nested routes and link previews against the final site URL. Obtain explicit permission before enabling Pages, publishing anything or modifying CI/visibility.

## Optional collection credits
In catalogue v1, `collections[].credits` supports:
```json
{"originalMeme":"Original reference title","creator":"Known creator","source":"Source description","sourceUrl":"https://example.org/source","gameAttribution":"Relevant game attribution","thirdPartyLicences":["Specific documented terms"],"restrictions":["Specific verified restriction"],"productionCredits":["Contributor"]}
```
Omit unknown fields rather than guessing. Optional variant `attribution` strings are visibly escaped and displayed on that variant's page. Variant `provenance` is machine-readable public metadata, not a private audit record; do not copy internal task paths, manifests, credentials or private project identifiers into it. Source URLs must be HTTPS without embedded credentials. Text is escaped. Real catalogues default to game-derived attribution; setting `gameDerived:false` on a collection is appropriate only where no game IP is used. A synthetic catalogue cannot mark a collection as game-derived. The build-time optional `COPYRIGHT_CONTACT_URL` accepts a public HTTPS entrypoint to an owner-approved private reporting channel; the default uses repository issues with a public privacy warning.

### Cross-catalogue media identity preflight

Each portable object key must identify the same declared bytes, SHA-256,
format, dimensions, timing and transparency/caption classification
throughout the catalogue. Exact repeated references (including different
creative revision labels for identical bytes) remain supported. Reject
case aliases, differently capitalised directory prefixes and file/directory
conflicts before staging or building, so a Linux-tested catalogue cannot
silently conflict on another target filesystem.

One public delivery URL must not claim conflicting byte identities even
when its asset keys differ. URL fragments describe client-side presentation,
not different downloaded bytes; normalized HTTPS URLs without fragments are
compared. Local staging/build proof also checks previously unpinned posters
once their bytes have been hashed. This guards contradictory declarations;
it neither fetches remote media nor certifies what an origin serves. Actual
remote byte comparison, visual acceptance and explicit publication approval
remain mandatory. Synthetic regressions reproduce legacy acceptance of
conflicting hashes, remote aliases and nonportable paths; 19 offline Node
tests and the eight-page synthetic build passed.

### Static poster safety

A poster has no separate declared asset format or checksum in catalogue v1.
Require its object key to end in PNG, JPEG or WebP; arbitrary documents,
scripts, SVG and timed GIF/MP4 media must not be copied into a public site
through this field. The local receipt still pins poster bytes. Local staging and copying also check PNG, JPEG and WebP file signatures
while streaming hashes, rejecting obvious non-image files disguised by an
image extension. A signature is not complete image decoding, metadata
scrubbing, or a MIME guarantee; verify actual static image contents,
embedded metadata and the serving origin's content type as part of
publication review. Remote URL overrides may be extensionless, so this check validates
the portable source key rather than assuming a URL determines its contents.

### Timed media safety

The same streaming local preflight rejects obvious non-media or wrong-format
files disguised as GIF/MP4 even when their declared byte count and SHA-256
match. GIF requires an exact GIF87a/GIF89a signature and a non-zero logical
screen; the supported web MP4 delivery convention starts with an ISO BMFF
file-type (`ftyp`) box with a structurally plausible length (including
extended length), leaving room for subsequent boxes. This deliberately
supports the normal FFmpeg-produced gallery files, not arbitrary MOV/MP4
layouts without an initial file-type box. See [W3C ISO BMFF
initialization segments](https://www.w3.org/TR/2024/NOTE-mse-byte-stream-format-isobmff-20240723/).
Only the first streaming chunk and actual file length are consulted; full
hash and file-change checks remain unchanged.

These format checks do not decode frames or prove that a file is safe,
contains the declared codec, has correct duration, dimensions or metadata,
or meets its rights conditions. Verify playback and decoded media, inspect
embedded metadata and content types, and check actual remote bytes before
publication. The source-only regression exercises valid synthetic GIF/MP4,
wrong-format files, malformed/truncated headers and correctly hashed
non-media through both stage and build, without copying them to output.

## Withdrawal and correction procedure

- Record the affected collection/variant and exact public keys/URLs. Distinguish a request about one variant from one about shared asset bytes: for the latter, identify all references before editing. Keep private originals and approval evidence separate.
- Remove or correct the affected records in the reviewed public catalogue selection. Stage again into a **new** directory and build into a **new** output directory using the revised receipt. Do not edit an old build in place. Review generated HTML (including embedded catalogue data and Open Graph), standalone catalogue, sitemap, deep links and copied local media. Check that unaffected variants and any intentionally shared assets still work.
- The offline synthetic regression `node --test test/withdrawal.test.mjs` exercises a fresh stage/build and loopback preview: retired route and unique media return 404, retired identifiers/keys disappear from generated metadata and pages, a sibling's shared media retains its SHA-256, and the old build and original source remain intact. It does not remove any previously deployed bytes.
- With explicit owner authorization and a chosen real host, replace the deployed site with the reviewed new build. Separately remove affected unique object keys from the media origin and invalidate applicable CDN caches, taking care not to delete an object that remains legitimately used by another variant. Verify the **previous** exact page and media URLs against the actual live origin/CDN (404/410 or the authorized correction), and recheck the unaffected routes. An old URL may still be available via unrelated caches, archives or past downloads. Do not promise universal deletion or that withdrawal revokes a licence already granted.
