# OSRS Meme Gallery
A dependency-free, static catalogue MVP. This repository contains **only abstract synthetic demonstration media**, not RuneScape assets or approved productions. No GitHub Pages deployment or CI is configured. Unofficial fan project.
 
## Run locally
Node.js 20+; no npm install required.
`npm test` and `npm run build` generate and verify eight static pages. `npm run preview` serves localhost:4173. To exercise a GitHub project path, run `PREVIEW_PREFIX=/osrs-meme-gallery npm run preview`, then open http://127.0.0.1:4173/osrs-meme-gallery/. Each collection and variant has a physical index.html; no SPA rewrite is necessary.
 
## Curated publication workflow
The public v1 catalogue holds collections, variants, and media records. See `fixtures/catalogue.json`, generated `dist/catalogue.json`, and `src/catalogue.mjs`. IDs are stable kebab-case; object keys are relative portable paths. Downloads declare actual width/height, byte count, SHA-256, format, revision, background and caption flags; timed assets declare duration. Use dedicated small static posters (240–320 px), dimensions/aspect ratio retained. Generate extra formats and resolutions offline with your existing approved production workflow or ffmpeg, preserving aspect ratios and avoiding upscaling. The sample PNG/GIF/MP4 are simple colored rectangles generated with ffmpeg (no audio). They are tiny synthetic fixtures; not animated production examples.
 
Create a **sanitized** manifest containing:
```json
{"publicationApproved":true,"selected":["coffin-dance/barrows-brothers"],"catalogue":{"catalogueVersion":1,"mediaBaseUrl":"./media/","collections":[...]}}
```
Replace the ellipsis with actual reviewed public catalogue records. Explicit owner publication approval is required independently of creative/production approval. The selected list must exactly match included variants. Do not include private metadata, game cache, private filesystem paths, original scenes, extracted geometry or engineering artifacts. Never infer publication permission from production approval. Capture verified file checksums and sizes offline. 
 
- `npm run stage -- publication.json /path/to/selected-media /path/to/new-staging` is a **dry run**.
- Add `--write` to create a new local staging directory; it refuses an existing destination and checks selected source files, file paths, sizes and hashes. It does not publish or update Git. Inspect the resulting sanitized catalogue and media, visual quality and licensing before any upload.
- `GALLERY_CATALOGUE=/path/to/new-staging/catalogue.json GALLERY_MEDIA_ROOT=/path/to/new-staging/media SITE_URL=https://cgfb94.github.io/osrs-meme-gallery/ npm run build` builds the reviewed collection with static sharing metadata. Use a fresh `GALLERY_OUT` directory for production builds to avoid retaining stale assets. A portable local base (for example `MEDIA_BASE=./public/derivatives/`) is written to that exact relative subdirectory, not always `media/`. Site route/script/metadata paths and Windows reserved names are rejected. Verify actual media dimensions and content before staging; MVP validates declared media metadata and exact bytes, not transcoding or visual approval.
 
## GitHub Pages (instructions only)
After explicit owner authorization, use a branch/folder containing the reviewed build output (including .nojekyll) as the Pages publishing source, not the raw source tree. Build with SITE_URL set to the final HTTPS project URL. Use the repository's Pages settings manually; this project does not configure Pages, workflow triggers, billing or deployments. Check the nested variant route, metadata, download names and responsive layout before launch. Do not upload any unapproved game media. Keep the repository small and avoid replacing large binary files repeatedly because Git history retains them.
 
## Move media to Cloudflare R2 later
Copy the selected media to the bucket preserving all relative object keys. Set up public delivery under an approved HTTPS media origin and set `MEDIA_BASE=https://media.example.org/` (or catalogue mediaBaseUrl) when building; individual asset URLs can override the base during transition. Use CORS GET access from the actual site origin, correct MIME types, sensible Cache-Control and Content-Disposition for downloads. Cross-origin direct download uses fetch/Blob with a link fallback; very large files should use server Content-Disposition rather than browser buffering. The build checks all available local staging source bytes, but copies only files actually referenced by local URLs. Remote-only delivery does not duplicate the staged files into the site output; a mixed build copies just the local references. Any external URL means remote delivery bytes remain unverified, even if the local staging receipt matches. Verify posters, MP4 playback, gallery links, direct downloads and checksums at the selected public origin before removing repository-hosted media. No storage infrastructure is created automatically.
 
## Limits
This MVP has no account, backend, auto-publication, transcoding service, tracking, or social posting. The local publication staging utility is deliberately narrow; it accepts already-prepared approved derivatives rather than rendering or generating thumbnails. Social previews and sitemap need SITE_URL. Responsive CSS and semantic controls are implemented; browser/device accessibility review and actual CORS/Pages/R2 deployment acceptance remain owner gates. Media and metadata rights, license and public release are separate decisions.

## About, media rights and release review
The About and Copyright & Usage pages are static routes. See [publication checklist](PUBLICATION.md) for optional public credits, Jagex notice placement, independent rights review and explicit publication gates. The build defaults to synthetic demo attribution; real game-derived media pages display the prescribed notice. No release is implied. A game-derived publication manifest also requires the owner's explicit `rightsReviewed: true` assertion. The site itself does not decide whether media is lawful or grant usage rights.
