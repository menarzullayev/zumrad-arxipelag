# Claude Artifact build

`node tools/build-artifact.mjs` (run from the repo root after `npm ci`) writes `dist-artifact/`. It differs from `npm run build`:

- The artifact host serves no `.hdr` or `.glb` files and rejected a minified 756 KB bundle at public review. So the code is shipped
  as the readable ES modules in `src/`, with three.js from the jsdelivr CDN through an import map.
- The sky (a one-entry deflate zip) and the two tree models are stored as base64 text in `assets/data/*.txt`;
  `<meta name="asset-mode" content="b64">` makes `src/assets.js` decode them in the page.
- A `claude:search` description and a link preview image (`thumb.jpg`) are added.

Publish with the artifact tools in two calls of up to 64 MiB each (the three `data/` files are the heavy ones; they only
need re-uploading when the sky or the trees change). `SITE_DIR=dist-artifact node tools/check.mjs` runs the browser checks
against this variant.

Lessons from the first publish: assets uploaded with `upload_asset` (zip, glb) later blocked making the artifact public
("files couldn't be reviewed") and cannot be deleted with the tools, so keep everything as ordinary files.
