# Third-Party Notices — HyperFrames runtime closure

- **Task:** HF01-G8 (HF-01 Security Gate Resolution, MECE Cell G8)
- **Generated (UTC):** 2026-12-16T00:57:19Z
- **Generated from:** `docs/security/hyperframes/g3-license-inventory.json` (sha256 `8b401ff8e613e28a0e47286e1d54c728f079eb60ed628814e6cc4f2ff8f91b2c`)
- **Scope:** selected artifact `hyperframes@0.10.46` (npm registry tarball, tag `v0.10.46`, target commit `3eaf9df9fe76660a16ca1715b683817d8ee8c83e`), npm closure **127 lock entries / 126 unique name@version**.
- **Legal status:** license *facts* only (registry/tarball/lock evidence), no legal advice. Unknowns stay `NOASSERTION`/BLOCK, they are never guessed (see `docs/security/hyperframes/G3-LICENSE-INVENTORY.md`).
- **Generator:** `/tmp/opencode/hf01-g8-tmp/gen_notices.py` (outside the repo; output only in this file).

---

## 1. HyperFrames itself — Apache-2.0

- **Package:** `hyperframes@0.10.46`, `package.json` `"license": "Apache-2.0"`.
- **License text:** full Apache License 2.0 mirrored from tag `v0.10.46` into
  [`LICENSE.hyperframes-apache.txt`](LICENSE.hyperframes-apache.txt)
  (sha256 `4259155fb06f127687ee7b0a8a3682d45132db0f2da26cbc0b7a2d1e796436b8`, 10763 bytes, byte-identical to the tag file).
- **Copyright line in that license:** `Copyright 2026 HeyGen, Inc.`
- **Why a mirror exists:** the npm tarball ships **no root LICENSE and no NOTICE** (G1/G3 finding); redistribution requires the Apache-2.0 text to travel with the artifact (G3-O5, `redistribution_obligations.must_ship`).
- **Upstream NOTICE:** none (`gh contents NOTICE` → 404 at G1/Cell A). This file is a UGC-OS-generated notice; it does **not** replace an upstream NOTICE.
- **Modified files:** if UGC OS patches HyperFrames sources (HF-02), Apache-2.0 §4(b) requires prominent "modified file" notices; such changes must be disclosed in this document's changelog section.

## 2. npm closure components (127 lock entries)

Classification follows `G3-LICENSE-INVENTORY.md` rules: 113 permissive, 14 weak-copyleft, 0 copyleft, 0 font-OFL, 0 unknown/NOASSERTION.
Split: 69 permissive/regular + 44 permissive/optional + 14 weak-copyleft/optional.
SPDX distribution: MIT (82), Apache-2.0 (21), LGPL-3.0-or-later (10), ISC (6), Apache-2.0 AND LGPL-3.0-or-later (3), BSD-3-Clause (2), Apache-2.0 AND LGPL-3.0-or-later AND MIT (1), CC0-1.0 (1), 0BSD (1).

> Duplicate lock entry: `string-width@7.2.0` appears at 2 lock paths (`node_modules/cliui/node_modules/string-width`, `node_modules/wrap-ansi/node_modules/string-width`); counted once per unique name@version for the 126 unique set.

### 2.1 Permissive components (113)

| Component | SPDX expression | Optional |
|---|---|---|
| @emnapi/runtime@1.11.3 | MIT | yes |
| @esbuild/aix-ppc64@0.28.2 | MIT | yes |
| @esbuild/android-arm@0.28.2 | MIT | yes |
| @esbuild/android-arm64@0.28.2 | MIT | yes |
| @esbuild/android-x64@0.28.2 | MIT | yes |
| @esbuild/darwin-arm64@0.28.2 | MIT | yes |
| @esbuild/darwin-x64@0.28.2 | MIT | yes |
| @esbuild/freebsd-arm64@0.28.2 | MIT | yes |
| @esbuild/freebsd-x64@0.28.2 | MIT | yes |
| @esbuild/linux-arm@0.28.2 | MIT | yes |
| @esbuild/linux-arm64@0.28.2 | MIT | yes |
| @esbuild/linux-ia32@0.28.2 | MIT | yes |
| @esbuild/linux-loong64@0.28.2 | MIT | yes |
| @esbuild/linux-mips64el@0.28.2 | MIT | yes |
| @esbuild/linux-ppc64@0.28.2 | MIT | yes |
| @esbuild/linux-riscv64@0.28.2 | MIT | yes |
| @esbuild/linux-s390x@0.28.2 | MIT | yes |
| @esbuild/linux-x64@0.28.2 | MIT | yes |
| @esbuild/netbsd-arm64@0.28.2 | MIT | yes |
| @esbuild/netbsd-x64@0.28.2 | MIT | yes |
| @esbuild/openbsd-arm64@0.28.2 | MIT | yes |
| @esbuild/openbsd-x64@0.28.2 | MIT | yes |
| @esbuild/openharmony-arm64@0.28.2 | MIT | yes |
| @esbuild/sunos-x64@0.28.2 | MIT | yes |
| @esbuild/win32-arm64@0.28.2 | MIT | yes |
| @esbuild/win32-ia32@0.28.2 | MIT | yes |
| @esbuild/win32-x64@0.28.2 | MIT | yes |
| @hono/node-server@2.1.13 | MIT | no |
| @img/colour@1.1.0 | MIT | yes |
| @img/sharp-darwin-arm64@0.35.6 | Apache-2.0 | yes |
| @img/sharp-darwin-x64@0.35.6 | Apache-2.0 | yes |
| @img/sharp-freebsd-wasm32@0.35.6 | Apache-2.0 | yes |
| @img/sharp-linux-arm@0.35.6 | Apache-2.0 | yes |
| @img/sharp-linux-arm64@0.35.6 | Apache-2.0 | yes |
| @img/sharp-linux-ppc64@0.35.6 | Apache-2.0 | yes |
| @img/sharp-linux-riscv64@0.35.6 | Apache-2.0 | yes |
| @img/sharp-linux-s390x@0.35.6 | Apache-2.0 | yes |
| @img/sharp-linux-x64@0.35.6 | Apache-2.0 | yes |
| @img/sharp-linuxmusl-arm64@0.35.6 | Apache-2.0 | yes |
| @img/sharp-linuxmusl-x64@0.35.6 | Apache-2.0 | yes |
| @img/sharp-webcontainers-wasm32@0.35.6 | Apache-2.0 | yes |
| @puppeteer/browsers@3.3.0 | Apache-2.0 | no |
| @puppeteer/browsers@3.3.3 | Apache-2.0 | no |
| @swc/helpers@0.5.24 | Apache-2.0 | no |
| acorn@8.19.2 | MIT | no |
| adm-zip@0.6.1 | MIT | no |
| ansi-regex@6.6.0 | MIT | no |
| ansi-styles@6.2.3 | MIT | no |
| base64-js@1.5.1 | MIT | no |
| brotli@1.3.3 | MIT | no |
| bundle-name@4.1.1 | MIT | no |
| chromium-bidi@157.0.8090-0 | Apache-2.0 | no |
| citty@0.2.2 | MIT | no |
| cliui@9.0.1 | ISC | no |
| clone@2.1.2 | MIT | no |
| compare-versions@6.1.1 | MIT | no |
| css-tree@3.2.1 | MIT | no |
| debug@4.4.3 | MIT | no |
| default-browser@5.5.1 | MIT | no |
| default-browser-id@5.0.1 | MIT | no |
| define-lazy-prop@3.0.0 | MIT | no |
| detect-libc@2.1.2 | Apache-2.0 | yes |
| devtools-protocol@0.0.1724436 | BSD-3-Clause | no |
| dfa@1.2.0 | MIT | no |
| emoji-regex@10.6.0 | MIT | no |
| esbuild@0.28.2 | MIT | no |
| escalade@3.2.0 | MIT | no |
| fast-deep-equal@3.1.3 | MIT | no |
| fontkit@2.0.4 | MIT | no |
| get-caller-file@2.0.5 | ISC | no |
| get-east-asian-width@1.7.0 | MIT | no |
| giget@3.3.2 | MIT | no |
| hono@4.13.27 | MIT | no |
| hyperframes@0.10.46 | Apache-2.0 | no |
| ignore@5.3.2 | MIT | no |
| is-docker@3.0.0 | MIT | no |
| is-inside-container@1.0.0 | MIT | no |
| is-wsl@3.1.1 | MIT | no |
| mdn-data@2.27.1 | CC0-1.0 | no |
| mitt@3.0.1 | MIT | no |
| modern-tar@0.8.7 | MIT | no |
| ms@2.1.3 | MIT | no |
| nanoid@3.3.20 | MIT | no |
| open@10.2.0 | MIT | no |
| pako@0.2.9 | MIT | no |
| pend@1.2.0 | MIT | no |
| picocolors@1.1.1 | ISC | no |
| postcss@8.5.35 | MIT | no |
| puppeteer-core@25.19.0 | Apache-2.0 | no |
| restructure@3.0.2 | MIT | no |
| run-applescript@7.1.0 | MIT | no |
| semver@7.8.6 | ISC | yes |
| sharp@0.35.6 | Apache-2.0 | yes |
| source-map-js@1.3.0 | BSD-3-Clause | no |
| string-width@7.2.0 | MIT | no |
| string-width@7.2.0 | MIT | no |
| string-width@8.3.0 | MIT | no |
| strip-ansi@7.2.0 | MIT | no |
| tiny-inflate@1.0.3 | MIT | no |
| tslib@2.9.1 | 0BSD | yes |
| typed-query-selector@2.12.4 | MIT | no |
| undici@8.13.0 | MIT | no |
| unicode-properties@1.4.1 | MIT | no |
| unicode-trie@2.0.0 | MIT | no |
| webdriver-bidi-protocol@1.0.2 | Apache-2.0 | no |
| wrap-ansi@9.0.2 | MIT | no |
| ws@8.23.2 | MIT | no |
| wsl-utils@0.1.0 | MIT | no |
| y18n@5.0.8 | ISC | no |
| yargs@18.2.1 | MIT | no |
| yargs-parser@22.0.1 | ISC | no |
| yauzl@3.4.0 | MIT | no |
| zod@4.6.7 | MIT | no |

### 2.2 Weak-copyleft components (14) — LGPL-3.0-or-later, optional sharp-libvips

| Component | SPDX expression | Optional |
|---|---|---|
| @img/sharp-libvips-darwin-arm64@1.3.5 | LGPL-3.0-or-later | yes |
| @img/sharp-libvips-darwin-x64@1.3.5 | LGPL-3.0-or-later | yes |
| @img/sharp-libvips-linux-arm@1.3.5 | LGPL-3.0-or-later | yes |
| @img/sharp-libvips-linux-arm64@1.3.5 | LGPL-3.0-or-later | yes |
| @img/sharp-libvips-linux-ppc64@1.3.5 | LGPL-3.0-or-later | yes |
| @img/sharp-libvips-linux-riscv64@1.3.5 | LGPL-3.0-or-later | yes |
| @img/sharp-libvips-linux-s390x@1.3.5 | LGPL-3.0-or-later | yes |
| @img/sharp-libvips-linux-x64@1.3.5 | LGPL-3.0-or-later | yes |
| @img/sharp-libvips-linuxmusl-arm64@1.3.5 | LGPL-3.0-or-later | yes |
| @img/sharp-libvips-linuxmusl-x64@1.3.5 | LGPL-3.0-or-later | yes |
| @img/sharp-wasm32@0.35.6 | Apache-2.0 AND LGPL-3.0-or-later AND MIT | yes |
| @img/sharp-win32-arm64@0.35.6 | Apache-2.0 AND LGPL-3.0-or-later | yes |
| @img/sharp-win32-ia32@0.35.6 | Apache-2.0 AND LGPL-3.0-or-later | yes |
| @img/sharp-win32-x64@0.35.6 | Apache-2.0 AND LGPL-3.0-or-later | yes |

> **LGPL note (G3-O3):** the 14 weak-copyleft entries are the optional `@img/sharp-libvips-*@1.3.5` platform binaries (LGPL-3.0-or-later) plus the mixed-license sharp WASM/Windows variants. The `sharp@0.35.6` wrapper itself is Apache-2.0. Dynamic loading is acceptable under LGPL-3.0 provided (i) the LGPL text ships, (ii) the user can replace the library, (iii) the library itself is not modified without releasing its source. Which platform variant is actually installed in a delivered artifact must be named there. No GPL/AGPL component exists in this closure (`COPYLEFT: 0`).


## 3. Vendored material (outside the npm closure)

### 3.1 GSAP — GSAP Standard License — **OWNER_DECISION_PENDING**

- **Files (6 vendored):** GSAP versions vendored: 3.14.2, 3.15.0; additionally compiled into the Studio bundle (`dist/studio/assets/index-BHsxQUtc.js`, 3 GSAP banners).
- **License:** GSAP Standard License (<https://gsap.com/standard-license>), header `@license Copyright <year>, GreenSock. All rights reserved.` — **no SPDX identifier, not OSI-open-source**, conditions not printed in the tarball.
- **Full text in this repository:** [`GSAP-STANDARD-LICENSE.txt`](GSAP-STANDARD-LICENSE.txt) (decision packet: [`G3-GSAP-DECISION-PACKET.md`](G3-GSAP-DECISION-PACKET.md)).
- **Status:** **`OWNER_DECISION_PENDING`** (open item `G3-O1`, state `OWNER_APPROVAL_REQUIRED`). This notice grants **no** approval and claims no permission beyond the license text itself. Redistribution/use disposition stays fail-closed until an owner decision is recorded (option A–D per decision packet §5.2).

| Path | Bytes | sha256 |
|---|---:|---|
| `dist/vendor/npm/gsap@3.14.2/dist/CustomEase.min.js` | 7143 | `2dae8ef6daba66ce7b527b1f46a5695ba325b21ad5b4d73e4a843753c65415f6` |
| `dist/vendor/npm/gsap@3.14.2/dist/MotionPathPlugin.min.js` | 22002 | `aa5f955ca4ce3095ebe5726f43a46b72532230edb3501b28fb853f189f023cab` |
| `dist/vendor/npm/gsap@3.14.2/dist/gsap.min.js` | 72779 | `c174bfce53a729418d57a8ad8625e7247c793a22fef8e2851e3cfa3de9cd8280` |
| `dist/vendor/npm/gsap@3.15.0/dist/CustomEase.min.js` | 7143 | `466e426a5c60c21c94b15a30a3dffacac9bb39ce8f4e07d071d7d4bb1be43390` |
| `dist/vendor/npm/gsap@3.15.0/dist/MotionPathPlugin.min.js` | 22002 | `ace44a07c6c179f5347d9b46a152d468e4c9f272ee0d68bf0354e00d60000693` |
| `dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js` | 72927 | `92bb9a96476f983d212a2bc4f54c889039c1696dd4461d40a736860938570fbb` |

### 3.2 mediabunny — MPL-2.0 (compiled into the Studio bundle)

- **Component:** `mediabunny@1.66.0` (upstream lock `bun.lock.tag`, `@hyperframes/studio` dependency), **not** part of the npm closure (`in_npm_closure: false`).
- **Evidence:** `dist/studio/assets/index-DLbgeNir.js` — 70 MPL-2.0 banners; banner text: `/*! Copyright (c) 2026-present, Vanilagy and contributors ... subject to the terms of the Mozilla Public License, v. 2.0…`.
- **Obligation (G3-O2):** ship the MPL-2.0 license text and keep the source form of the MPL-covered files available (MPL §3.2); do not modify those files without re-review. File-level copyleft only — the rest of the work is not forced under MPL.

### 3.3 Fonts — OFL-1.1 (license texts shipped inside the artifact)

| Family | SPDX | License text in artifact |
|---|---|---|
| EB Garamond | OFL-1.1 | `dist/skills/hyperframes/assets/frame-presets/code-editorial/fonts/OFL-eb-garamond.txt` |
| Inter | OFL-1.1 | `.../OFL-inter.txt` |
| JetBrains Mono | OFL-1.1 | `.../OFL-jetbrains-mono.txt` |

- 6 woff2 files = 3 families × 2 weights under `dist/skills/hyperframes/assets/frame-presets/code-editorial/fonts/`. Each family ships its OFL-1.1 full text; respect reserved font names and the copyright lines.
- **Runtime caveat:** the render/Studio path additionally fetches Google Fonts at runtime (`fonts.googleapis.com` / `fonts.gstatic.com`); those files are **not** redistributed with the artifact (network/provenance topic, G3-O7).

### 3.4 Pixabay SFX — Pixabay Content License (non-SPDX)

- **Files:** 19 `.mp3` under `dist/skills/media-use/audio/assets/sfx/`, credits file `dist/skills/media-use/audio/assets/sfx/CREDITS.md`.
- **License:** Pixabay Content License — no SPDX identifier; the license text is not in the ship with the artifact. Ship `CREDITS.md` and archive the license URL/text in this notice (G3-O4). Do not treat it as open-source.

### 3.5 Unicode license inside the tarball

- `dist/contract/LICENSE-Unicode.txt` (Unicode License V3) ships unchanged in the artifact; keep the copyright line intact.

## 4. Redistribution checklist (from `redistribution_obligations.must_ship`)

1. Apache-2.0 full text (`LICENSE.hyperframes-apache.txt`, sha256 `4259155fb06f127687ee7b0a8a3682d45132db0f2da26cbc0b7a2d1e796436b8`) with the runtime artifact.
2. `Copyright 2026 HeyGen, Inc.` retained (line 178 of the license mirror).
3. This THIRD-PARTY-NOTICES file (generated; upstream has no NOTICE).
4. GSAP: 6 vendored files + Studio bundle under GSAP Standard License — license text/URL attached, owner decision pending (no approval implied).
5. mediabunny: MPL-2.0 text + source availability for the MPL-covered files.
6. `dist/contract/LICENSE-Unicode.txt` unchanged.
7. 3 OFL-1.1 font texts with the woff2 files.
8. `CREDITS.md` for the 19 Pixabay SFX files.
9. Attribution for the 113 permissive components (this file, section 2.1).

## 5. Explicit non-statements

- No legal advice; no approval of the GSAP usage (`OWNER_DECISION_PENDING`); no production release; no claim that the artifact is free of vulnerabilities beyond the OSV/npm-audit evidence in `G2-CVE-REMEDIATION.md` / `G7-SECURITY-REFRESH.md`.
- Monorepo pin closure (`a8f4367`) is **not** covered by this file — it was not the selected artifact and remains HIGH-load (see G2, excluded).
