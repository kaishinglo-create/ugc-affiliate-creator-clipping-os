# HF-01 Cell B — SBOM, Abhängigkeiten, CVE/Supply-Chain, Paketintegrität

**Task-ID:** HF-01-B  
**Datum (Audit):** 2026-05-15  
**Basis-SHA (UGC-OS, origin/main):** `f5025c57ac068ea0a77720d1382e4be44bf04e7d` (Merge PR #161, Main-CI PASS)  
**Upstream:** `github.com/heygen-com/hyperframes`  
**Pin-SHA (auditiert):** `a8f4367677039bba860f8a01b99f10af356b3a24`  
**Drift Pin↔upstream main:** KEIN DRIFT — `gh api repos/heygen-com/hyperframes/commits/main --jq .sha` = `a8f4367677039bba860f8a01b99f10af356b3a24` (identisch zum Pin).  
**Arbeitsmodus:** Statische Auditierung, read-only. Kein Install, kein Ausführen von Upstream-Code, keine postinstall-Skripte, kein Download/Clone außerhalb read-only API-Fetches. Keine Secrets, keine kostenpflichtigen Dienste.  
**Worktree (ausschließlich geändert):** `/tmp/opencode/hf01-hyperframes` Branch `audit/hf-01-hyperframes-security` (nur die zwei Cell-B-Dateien).  

## 1) Inventar: package.json / Package-Manager / Lockfiles / Engines

### 1.1 Root
- `package.json`: `hyperframes-monorepo` (private), workspaces `["packages/*"]`, **kein `packageManager`-Feld**.  
- Engines: `{"bun": "1.4.4"}`.  
- Lockfile (primär): `bun.lock` (lockfileVersion 1, configVersion 1, 272429 Bytes, SHA `e7e4b16fcc2871ff6d4e42fc0e579805c3fae5f6`).  
- `trustedDependencies`: `["esbuild","ffmpeg-static","lefthook","puppeteer"]` (Bun erlaubt Lifecycle-Skripte für diese; Supply-Chain-Signal).  
- `resolutions`/`overrides`: react/react-dom/@types/react pinned ^19.0.0, `tinypool` pinned `2.1.2`.  
- Install-Scripts (root): `prepare`: `test -e .git && lefthook install || true` (läuft bei install; nicht ausgeführt im Audit).  

### 1.2 Weitere Lockfiles / package.json außerhalb Root-Workspace
| Pfad | Typ | Größe | Hinweis |
|---|---:|---:|---|
| `packages/studio/frontend/bun.lock` | bun.lock v1 | 723 B | Separates Lockfile (nur react/react-dom/scheduler) — **nicht** in root workspaces (`packages/*` deckt `packages/studio/frontend` nicht als eigenes Workspace ab). Drift-Risiko. |
| `packages/aws-lambda/scripts/runtime-lock/chrome-headless-shell/package-lock.json` | npm lockfile v3 | 11635 B | Runtime-Lock für puppeteer-core/chromium-bidi (Lambda bundled). |
| `packages/aws-lambda/scripts/runtime-lock/sparticuz/package-lock.json` | npm lockfile v3 | 19566 B | Runtime-Lock für @sparticuz/chromium + puppeteer-core. |
| `registry/blocks/godrays/source/package-lock.json` | npm lockfile v3 | 16947 B | Registry-Block-Source (shaders/typegpu/esbuild) — nicht Workspace. |
| `registry/examples/path-traced-3d/source/package-lock.json` | npm lockfile v3 | 16112 B | Registry-Example-Source (three/three-gpu-pathtracer/esbuild) — nicht Workspace. |

Weitere package.json (inventarisiert, nicht Workspace-Deps des Monorepo): `registry/blocks/frost-sequence-camera-orbit/source/package.json`, `registry/blocks/godrays/source/package.json`, `registry/examples/path-traced-3d/source/package.json`, `packages/studio/tests/e2e/fixtures/*/package.json` (2), `skills/remotion-to-hyperframes/assets/test-corpus/*/remotion-src/package.json` (3). Diese sind Templates/Fixtures; keine eigenen Lockfiles außer den oben genannten.  

## 2) Direkte Abhängigkeiten je Package

### root `package.json` (hyperframes-monorepo)
- name: `hyperframes-monorepo`  version: `None`  packageManager: `None`  engines: `{"bun": "1.4.4"}`
- dependencies (1):
  - `yaml`: `^2.9.0`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (16):
  - `@commitlint/cli`: `^20.5.0`
  - `@commitlint/config-conventional`: `^20.5.0`
  - `@hyperframes/player`: `workspace:*`
  - `@types/node`: `^25.0.10`
  - `esbuild`: `^0.28.2`
  - `fallow`: `^3.34.1`
  - `happy-dom`: `^21.0.4`
  - `knip`: `^6.0.3`
  - `lefthook`: `^2.1.4`
  - `oxfmt`: `^0.41.0`
  - `oxlint`: `^1.56.0`
  - `picomatch`: `^4.0.4`
  - `tsx`: `^4.21.0`
  - `typescript`: `^5.0.0`
  - `typescript-native`: `npm:typescript@7.0.2`
  - `vitest`: `^4.1.12`
- install-/prepare-Scripts: `{"release:prepare": "tsx scripts/release-prepare.ts", "prepare": "test -e .git && lefthook install || true"}`

### packages/aws-lambda
- name: `@hyperframes/aws-lambda`  version: `0.10.46`  packageManager: `None`  engines: `{"node": ">=22.19.0"}`
- dependencies (11):
  - `@aws-sdk/client-ecr`: `^3.1146.0`
  - `@aws-sdk/client-lambda`: `^3.1146.0`
  - `@aws-sdk/client-s3`: `^3.1146.0`
  - `@aws-sdk/client-sfn`: `^3.1146.0`
  - `@aws-sdk/s3-request-presigner`: `3.1146.0`
  - `@hyperframes/producer`: `workspace:^`
  - `@sparticuz/chromium`: `153.0.0`
  - `ffmpeg-static`: `^5.2.0`
  - `ffprobe-static`: `^3.1.0`
  - `puppeteer-core`: `^25.8.0`
  - `tar`: `^8.1.6`
- peerDependencies (2):
  - `aws-cdk-lib`: `^2.130.0`
  - `constructs`: `^10.3.0`
- optionalDependencies (0): (none)
- devDependencies (8):
  - `@hyperframes/engine`: `workspace:*`
  - `@types/node`: `^25.0.10`
  - `aws-cdk-lib`: `^2.130.0`
  - `constructs`: `^10.3.0`
  - `esbuild`: `^0.28.2`
  - `tsx`: `^4.21.0`
  - `typescript`: `^5.7.2`
  - `yaml`: `^2.9.0`

### packages/cli
- name: `@hyperframes/cli`  version: `0.10.46`  packageManager: `None`  engines: `{"node": ">=22.19.0"}`
- dependencies (18):
  - `@hono/node-server`: `^2.1.6`
  - `@puppeteer/browsers`: `^3.2.2`
  - `acorn`: `^8.17.0`
  - `adm-zip`: `^0.6.1`
  - `citty`: `^0.2.1`
  - `compare-versions`: `^6.1.1`
  - `css-tree`: `^3.2.1`
  - `debug`: `^4.4.0`
  - `esbuild`: `^0.28.2`
  - `fontkit`: `^2.0.4`
  - `giget`: `^3.2.0`
  - `hono`: `^4.13.16`
  - `ignore`: `^5.3.2`
  - `open`: `^10.0.0`
  - `postcss`: `^8.5.8`
  - `puppeteer-core`: `^25.10.0`
  - `undici`: `8.13.0`
  - `yauzl`: `^3.4.0`
- peerDependencies (0): (none)
- optionalDependencies (1):
  - `sharp`: `^0.35.5`
- devDependencies (27):
  - `@clack/prompts`: `^1.1.0`
  - `@google/genai`: `1.52.0`
  - `@hyperframes/aws-lambda`: `workspace:*`
  - `@hyperframes/core`: `workspace:*`
  - `@hyperframes/engine`: `workspace:*`
  - `@hyperframes/gcp-cloud-run`: `workspace:*`
  - `@hyperframes/inspector`: `workspace:*`
  - `@hyperframes/lint`: `workspace:*`
  - `@hyperframes/parsers`: `workspace:*`
  - `@hyperframes/producer`: `workspace:*`
  - `@hyperframes/share`: `workspace:*`
  - `@hyperframes/studio`: `workspace:*`
  - `@hyperframes/studio-server`: `workspace:*`
  - `@types/css-tree`: `^3.2.0`
  - `@types/fontkit`: `^2.0.9`
  - `@types/node`: `^25.0.10`
  - `ajv`: `^8.20.0`
  - `gsap-3.14.2`: `npm:gsap@3.14.2`
  - `linkedom`: `^0.18.12`
  - `onnxruntime-node`: `1.21.1`
  - `parse5`: `8.0.1`
  - `picocolors`: `^1.1.1`
  - `selfsigned`: `5.5.0`
  - `tsup`: `^8.0.0`
  - `tsx`: `^4.0.0`
  - `typescript`: `^5.0.0`
  - `vitest`: `^4.1.12`

### packages/core
- name: `@hyperframes/core`  version: `0.10.46`  packageManager: `None`  engines: `None`
- dependencies (8):
  - `@chenglou/pretext`: `^0.0.5`
  - `@hyperframes/lint`: `workspace:*`
  - `@hyperframes/parsers`: `workspace:*`
  - `@hyperframes/studio-server`: `workspace:*`
  - `acorn`: `^8.17.0`
  - `linkedom`: `^0.18.12`
  - `postcss`: `^8.5.8`
  - `wawoff2`: `^2.0.1`
- peerDependencies (0): (none)
- optionalDependencies (1):
  - `esbuild`: `^0.28.2`
- devDependencies (29):
  - `@fontsource/archivo-black`: `^5.2.8`
  - `@fontsource/eb-garamond`: `^5.2.7`
  - `@fontsource/ibm-plex-mono`: `^5.2.7`
  - `@fontsource/inter`: `^5.2.8`
  - `@fontsource/jetbrains-mono`: `^5.2.8`
  - `@fontsource/lato`: `^5.2.7`
  - `@fontsource/league-gothic`: `^5.2.8`
  - `@fontsource/montserrat`: `^5.2.8`
  - `@fontsource/noto-sans-jp`: `^5.2.9`
  - `@fontsource/noto-sans-kr`: `^5.2.9`
  - `@fontsource/noto-sans-sc`: `^5.2.9`
  - `@fontsource/noto-sans-tc`: `^5.2.9`
  - `@fontsource/nunito`: `^5.2.7`
  - `@fontsource/open-sans`: `^5.2.7`
  - `@fontsource/oswald`: `^5.2.8`
  - `@fontsource/outfit`: `^5.2.8`
  - `@fontsource/playfair-display`: `^5.2.8`
  - `@fontsource/poppins`: `^5.2.7`
  - `@fontsource/roboto`: `^5.2.10`
  - `@fontsource/source-code-pro`: `^5.2.7`
  - `@fontsource/space-mono`: `^5.2.9`
  - `@types/jsdom`: `^28.0.0`
  - `@types/node`: `^25.0.10`
  - `@vitest/coverage-v8`: `^4.1.12`
  - `gsap`: `^3.15.0`
  - `jsdom`: `^29.0.0`
  - `tsx`: `^4.21.0`
  - `typescript`: `^5.0.0`
  - `vitest`: `^4.1.12`

### packages/engine
- name: `@hyperframes/engine`  version: `0.10.46`  packageManager: `None`  engines: `{"node": ">=22.19.0"}`
- dependencies (9):
  - `@hono/node-server`: `^2.1.6`
  - `@hyperframes/core`: `workspace:^`
  - `@hyperframes/parsers`: `workspace:^`
  - `@hyperframes/share`: `workspace:^`
  - `hono`: `^4.13.16`
  - `linkedom`: `^0.18.12`
  - `puppeteer`: `~25.13.0`
  - `puppeteer-core`: `^25.13.0`
  - `undici`: `8.13.0`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (5):
  - `@types/node`: `^25.0.10`
  - `@webgpu/types`: `^0.1.69`
  - `selfsigned`: `5.5.0`
  - `typescript`: `^5.7.2`
  - `vitest`: `^4.1.12`

### packages/gcp-cloud-run
- name: `@hyperframes/gcp-cloud-run`  version: `0.10.46`  packageManager: `None`  engines: `{"node": ">=22.19.0"}`
- dependencies (7):
  - `@google-cloud/storage`: `^7.14.0`
  - `@google-cloud/workflows`: `^4.2.0`
  - `@hono/node-server`: `^2.1.6`
  - `@hyperframes/producer`: `workspace:^`
  - `hono`: `^4.13.16`
  - `puppeteer-core`: `^25.8.0`
  - `tar`: `^8.1.6`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (5):
  - `@types/node`: `^25.0.10`
  - `esbuild`: `^0.28.2`
  - `tsx`: `^4.21.0`
  - `typescript`: `^5.7.2`
  - `yaml`: `^2.9.0`

### packages/inspector
- name: `@hyperframes/inspector`  version: `0.10.46`  packageManager: `None`  engines: `None`
- dependencies (9):
  - `@hyperframes/core`: `workspace:*`
  - `@hyperframes/parsers`: `workspace:*`
  - `@jridgewell/trace-mapping`: `^0.3.29`
  - `acorn`: `^8.17.0`
  - `esbuild`: `^0.28.2`
  - `eslint-scope`: `^9.1.2`
  - `htmlparser2`: `^10.1.0`
  - `postcss`: `^8.5.8`
  - `puppeteer-core`: `^25.8.0`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (3):
  - `@types/node`: `^25.0.10`
  - `typescript`: `^5.0.0`
  - `vitest`: `^4.1.12`

### packages/lint
- name: `@hyperframes/lint`  version: `0.10.46`  packageManager: `None`  engines: `None`
- dependencies (8):
  - `@hyperframes/parsers`: `workspace:*`
  - `acorn`: `^8.17.0`
  - `acorn-walk`: `^8.3.5`
  - `htmlparser2`: `^10.1.0`
  - `ignore`: `^5.3.2`
  - `linkedom`: `^0.18.12`
  - `postcss`: `^8.5.8`
  - `postcss-selector-parser`: `^7.1.7`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (5):
  - `@types/node`: `^25.0.10`
  - `tsup`: `^8.0.0`
  - `tsx`: `^4.21.0`
  - `typescript`: `^5.0.0`
  - `vitest`: `^4.1.12`

### packages/parsers
- name: `@hyperframes/parsers`  version: `0.10.46`  packageManager: `None`  engines: `None`
- dependencies (8):
  - `@babel/parser`: `^7.27.0`
  - `acorn`: `^8.17.0`
  - `acorn-walk`: `^8.3.5`
  - `entities`: `^7.0.1`
  - `linkedom`: `^0.18.12`
  - `magic-string`: `^0.30.21`
  - `postcss`: `^8.5.8`
  - `recast`: `^0.23.11`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (6):
  - `@hyperframes/core`: `workspace:*`
  - `@types/node`: `^25.0.10`
  - `tsup`: `^8.0.0`
  - `tsx`: `^4.21.0`
  - `typescript`: `^5.0.0`
  - `vitest`: `^4.1.12`

### packages/player
- name: `@hyperframes/player`  version: `0.10.46`  packageManager: `None`  engines: `None`
- dependencies (1):
  - `@hyperframes/core`: `workspace:*`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (6):
  - `@types/bun`: `^1.1.0`
  - `gsap`: `^3.12.5`
  - `puppeteer-core`: `^25.2.1`
  - `tsup`: `^8.0.0`
  - `typescript`: `^5.0.0`
  - `vitest`: `^4.1.12`

### packages/producer
- name: `@hyperframes/producer`  version: `0.10.46`  packageManager: `None`  engines: `{"node": ">=22.19.0"}`
- dependencies (12):
  - `@hono/node-server`: `^2.1.6`
  - `@hyperframes/core`: `workspace:*`
  - `@hyperframes/engine`: `workspace:*`
  - `@hyperframes/lint`: `workspace:*`
  - `@hyperframes/parsers`: `workspace:*`
  - `@hyperframes/share`: `workspace:*`
  - `@hyperframes/studio-server`: `workspace:*`
  - `hono`: `^4.13.16`
  - `linkedom`: `^0.18.12`
  - `postcss`: `^8.4.0`
  - `puppeteer`: `~25.13.0`
  - `puppeteer-core`: `^25.13.0`
- peerDependencies (1):
  - `@aws-sdk/client-s3`: `^3.729.0`
- optionalDependencies (0): (none)
- devDependencies (9):
  - `@aws-sdk/client-s3`: `^3.1146.0`
  - `@aws-sdk/s3-request-presigner`: `3.1146.0`
  - `@hyperframes/aws-lambda`: `workspace:*`
  - `@types/node`: `^25.0.10`
  - `@webgpu/types`: `^0.1.69`
  - `esbuild`: `^0.28.2`
  - `tsx`: `^4.21.0`
  - `typescript`: `^5.7.2`
  - `vitest`: `^4.1.12`

### packages/sdk-playground
- name: `@hyperframes/sdk-playground`  version: `0.6.106`  packageManager: `None`  engines: `None`
- dependencies (3):
  - `@hyperframes/core`: `workspace:*`
  - `@hyperframes/sdk`: `workspace:*`
  - `gsap`: `^3.15.0`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (4):
  - `@types/node`: `^25.0.10`
  - `typescript`: `^5.0.0`
  - `vite`: `^6.4.6`
  - `vitest`: `^4.1.12`

### packages/sdk
- name: `@hyperframes/sdk`  version: `0.10.46`  packageManager: `None`  engines: `None`
- dependencies (3):
  - `@hyperframes/core`: `workspace:*`
  - `@hyperframes/parsers`: `workspace:*`
  - `linkedom`: `^0.18.12`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (6):
  - `@types/node`: `^25.0.10`
  - `esbuild`: `^0.28.2`
  - `happy-dom`: `^21.0.4`
  - `puppeteer-core`: `^25.2.1`
  - `typescript`: `^5.0.0`
  - `vitest`: `^4.1.12`

### packages/shader-transitions
- name: `@hyperframes/shader-transitions`  version: `0.10.46`  packageManager: `None`  engines: `None`
- dependencies (1):
  - `html2canvas`: `^1.4.1`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (4):
  - `@hyperframes/core`: `workspace:*`
  - `tsup`: `^8.0.0`
  - `typescript`: `^5.0.0`
  - `vitest`: `^4.1.12`

### packages/share
- name: `@hyperframes/share`  version: `0.10.46`  packageManager: `None`  engines: `None`
- dependencies (6):
  - `@hyperframes/parsers`: `workspace:*`
  - `acorn`: `^8.17.0`
  - `acorn-walk`: `^8.3.5`
  - `css-tree`: `^3.2.1`
  - `ignore`: `^5.3.2`
  - `linkedom`: `^0.18.12`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (3):
  - `@types/css-tree`: `^3.2.0`
  - `@types/node`: `^25.0.10`
  - `typescript`: `^5.0.0`
- install-/prepare-Scripts: `{"prepare": "npm run build"}`

### packages/studio-server
- name: `@hyperframes/studio-server`  version: `0.10.46`  packageManager: `None`  engines: `None`
- dependencies (8):
  - `@hyperframes/core`: `workspace:*`
  - `@hyperframes/parsers`: `workspace:*`
  - `@hyperframes/share`: `workspace:*`
  - `hono`: `^4.13.16`
  - `linkedom`: `^0.18.12`
  - `parse5`: `8.0.1`
  - `postcss`: `^8.5.8`
  - `postcss-selector-parser`: `^7.1.7`
- peerDependencies (0): (none)
- optionalDependencies (1):
  - `sharp`: `^0.35.5`
- devDependencies (5):
  - `@types/node`: `^25.0.10`
  - `tsup`: `^8.0.0`
  - `tsx`: `^4.21.0`
  - `typescript`: `^5.0.0`
  - `vitest`: `^4.1.12`

### packages/studio
- name: `@hyperframes/studio`  version: `0.10.46`  packageManager: `None`  engines: `None`
- dependencies (26):
  - `@base-ui/react`: `1.7.0`
  - `@codemirror/autocomplete`: `^6.20.1`
  - `@codemirror/commands`: `^6.10.3`
  - `@codemirror/lang-css`: `^6.3.1`
  - `@codemirror/lang-html`: `^6.4.9`
  - `@codemirror/lang-javascript`: `^6.2.2`
  - `@codemirror/lang-markdown`: `^6.3.4`
  - `@codemirror/language`: `^6.12.2`
  - `@codemirror/search`: `^6.6.0`
  - `@codemirror/state`: `^6.6.0`
  - `@codemirror/view`: `6.40.0`
  - `@hyperframes/core`: `workspace:*`
  - `@hyperframes/parsers`: `workspace:*`
  - `@hyperframes/player`: `workspace:*`
  - `@hyperframes/sdk`: `workspace:*`
  - `@hyperframes/shader-transitions`: `workspace:*`
  - `@hyperframes/studio-server`: `workspace:*`
  - `@lezer/highlight`: `^1.2.3`
  - `@mcp-b/global`: `^6.1.0`
  - `@phosphor-icons/react`: `^2.1.10`
  - `@tanstack/react-virtual`: `^3.14.13`
  - `acorn`: `^8.17.0`
  - `cn`: `0.2.4`
  - `dockview-react`: `8.3.1`
  - `gsap`: `^3.13.0`
  - `mediabunny`: `^1.66.0`
- peerDependencies (3):
  - `react`: `19`
  - `react-dom`: `19`
  - `zustand`: `^4.0.0 || ^5.0.0`
- optionalDependencies (0): (none)
- devDependencies (15):
  - `@hyperframes/producer`: `workspace:*`
  - `@tailwindcss/vite`: `^4.3.3`
  - `@types/react`: `19`
  - `@types/react-dom`: `19`
  - `@vitejs/plugin-react`: `^4.0.0`
  - `chokidar`: `^4.0.3`
  - `esbuild`: `^0.28.2`
  - `fake-indexeddb`: `^6.2.5`
  - `puppeteer-core`: `^25.2.1`
  - `tailwindcss`: `^4.3.3`
  - `tsup`: `^8.0.0`
  - `typescript`: `^5.0.0`
  - `vite`: `^6.4.6`
  - `vitest`: `^4.1.12`
  - `zustand`: `^5.0.0`

### packages/studio/frontend (separate bun.lock, NOT in root workspaces)
- name: `None`  version: `None`  packageManager: `None`  engines: `None`
- dependencies (2):
  - `react`: `^19.0.0`
  - `react-dom`: `^19.0.0`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (0): (none)

### packages/aws-lambda/scripts/runtime-lock/chrome-headless-shell/package.json (runtime lock, npm lockfile)
- name: `hyperframes-aws-lambda-bundled`  version: `0.0.0`  packageManager: `None`  engines: `None`
- dependencies (1):
  - `puppeteer-core`: `25.13.0`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (0): (none)

### packages/aws-lambda/scripts/runtime-lock/sparticuz/package.json (runtime lock, npm lockfile)
- name: `hyperframes-aws-lambda-bundled`  version: `0.0.0`  packageManager: `None`  engines: `None`
- dependencies (2):
  - `@sparticuz/chromium`: `153.0.0`
  - `puppeteer-core`: `25.13.0`
- peerDependencies (0): (none)
- optionalDependencies (0): (none)
- devDependencies (0): (none)

## 3) Transitive Abhängigkeiten (aus Lockfiles, nicht installiert)

### 3.1 Root `bun.lock` (primär)
- Lockfile-Einträge gesamt (`packages` map keys): **1106**
- Eindeutige name@version gesamt: **1021**
- Davon Workspace-intern (`@hyperframes/*`, resolution `workspace:*`): **16** (kein Integrity-Hash, erwartet)
- Externe Einträge: **1090**
- Externe eindeutige name@version: **1005**
- Externe mit Integrity (sha512): **1090**
- Externe ohne Integrity: **0**
- Differenz Einträge vs. eindeutige name@version: **85** (bun.lock-Kontext-Duplikate: gleicher Name@Version unter unterschiedlichen Parent-Keys; identische Resolution/Integrity; für CVE/SBOM nach name@version dedupliziert).
- Registry-Feld in bun.lock-Einträgen: leer (`""`) für alle externen Einträge (bun.lock-Format trägt keine explizite Registry-URL; Integrität ist vorhanden).

### 3.2 npm Runtime/Registry Lockfiles
- `packages/aws-lambda/scripts/runtime-lock/chrome-headless-shell/package-lock.json`: lockfileVersion=3, Pakete (non-root)=25, mit integrity=25, ohne integrity=0, resolved registry.npmjs.org=True.
- `packages/aws-lambda/scripts/runtime-lock/sparticuz/package-lock.json`: lockfileVersion=3, Pakete (non-root)=44, mit integrity=44, ohne integrity=0, resolved registry.npmjs.org=True.
- `registry/blocks/godrays/source/package-lock.json`: lockfileVersion=3, Pakete (non-root)=32, mit integrity=32, ohne integrity=0, resolved registry.npmjs.org=True.
- `registry/examples/path-traced-3d/source/package-lock.json`: lockfileVersion=3, Pakete (non-root)=31, mit integrity=31, ohne integrity=0, resolved registry.npmjs.org=True.

### 3.3 Lizenzinventar (nur aus Lockfile/Metadaten)
- Quelle: npm lockfiles (enthalten `license`-Feld); bun.lock enthält **kein** Lizenzfeld.  
- SBOM-Lizenzen gesetzt (nicht-NOASSERTION): 55 von 1021 Paketen (entspricht den aus npm-lockfiles ableitbaren Einträgen nach Dedupe).  
- Rest: `NOASSERTION` (nicht geraten).  
- Beobachtete Lizenzen in npm-Lockfiles: Apache-2.0, MIT, ISC, BSD-3-Clause (keine Copyleft/Non-Free-Lizenz in diesen Lockfiles belegt).  
- **Lücke:** Für 950 externe name@version nur in bun.lock (ohne npm-lockfile-Metadaten) ist Lizenz nicht aus Lockfile ableitbar → NOASSERTION. Keine Copyleft-Aussage möglich ohne zusätzliche Metadatenabfrage.  

## 4) SBOM (SPDX JSON)

- Pfad: `docs/audit/hf-01/sbom-hyperframes.spdx.json`
- Format: SPDX-2.3 JSON, `dataLicense: CC0-1.0`
- `packages` count: **1021** (== eindeutige name@version aus bun.lock: 1021; davon internal 16 + external 1005)
- Validierung: `python3 -m json.tool docs/audit/hf-01/sbom-hyperframes.spdx.json > /tmp/.../sbom-validated.json` → **Exit 0** (JSON valide).
- Dedupe-Regel: bun.lock enthielt 1106 Map-Einträge; 85 sind Kontext-Duplikate gleicher name@version (unterschiedliche Parent-Keys, identische Resolution/Integrity). SBOM dedupliziert nach name@version; Zählung/Begründung hier dokumentiert.
- Workspace-Pakete (`@hyperframes/*`, 16) als `sourceInfo: workspace-internal` markiert, kein externer Download/Integrity.
- Externe Pakete: purl `pkg:npm/...@version`, checksum sha512 wo vorhanden (1005/1005 extern), downloadLocation nur wo npm-lockfile resolved URL lieferte, sonst NOASSERTION.
- Lizenz: aus npm-lockfile `license` wo vorhanden, sonst NOASSERTION (nicht geraten).

## 5) CVE-/Advisory-Prüfung (OSV.dev, npm ecosystem)

- Quelle: `https://api.osv.dev/v1/querybatch` (read-only), Batchgröße 1000.  
- Datum/Zeit (UTC Ausführung): 2026-05-15 (Audit-Lauf).  
- Umfang: **1056** eindeutige (name,version) Queries über alle inventarisierten Lockfiles (root bun.lock + 4 npm lockfiles), dedupliziert name@version.  
- Ergebnis: **2 Batches, HTTP 200, 1056/1056 Ergebnisse erhalten** (kein Timeout/Limit-Fehler).  
- OSV-Matches: **15** Paket(version)en mit Treffern, **44** Vulnerability-Einträge (44), **38** eindeutige Vulnerability-IDs.  
- Methode: OSV `querybatch` nach Version; Detailabruf pro eindeutiger ID via `GET /v1/vulns/{id}`. Keine erfundenen CVEs. Keine Exploit-Ausführung.  

### 5.1 Treffer-Tabelle (OSV gemeldet)

| Paket@Version | OSV/GHSA ID | Aliase | Schwere (OSV severity) | Kurzsummary | Quellen (Lockfile) |
|---|---|---|---|---|---|
| `cross-spawn@7.0.6` | `GHSA-ghv9-86vm-4v8m` | `CVE-2026-137199` | `CVSS:4.0/AV:N/AC:H/AT:P/PR:N/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N` | cross-spawn: Command injection on Windows when spawning batch files | `root:bun.lock` |
| `cross-spawn@7.0.6` | `GHSA-m6qr-m48x-3xhh` | `CVE-2026-137198` | `CVSS:4.0/AV:N/AC:H/AT:P/PR:N/UI:N/VC:N/VI:H/VA:L/SC:N/SI:N/SA:N` | cross-spawn: Argument injection on Windows via backslashes before a double quote | `root:bun.lock` |
| `cross-spawn@7.0.6` | `GHSA-w3gc-668g-rf8f` | `CVE-2026-137197` | `CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:H` | cross-spawn: Command injection on Windows when the command is not a plain program name or path | `root:bun.lock` |
| `css-what@6.2.2` | `GHSA-2xp8-p559-r942` | `CVE-2026-141400` | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L` | css-what: Deeply nested selectors overflow the parser call stack | `root:bun.lock` |
| `css-what@6.2.2` | `GHSA-4x64-245j-54h4` | `CVE-2026-141401` | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:L/A:N` | css-what accepts and re-emits raw CSS structural delimiters in selectors (scope-escape / CSS injection in consumers) | `root:bun.lock` |
| `css-what@6.2.2` | `GHSA-9j36-46c5-8qff` | `CVE-2026-141399` | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L` | css-what: Serializing deeply nested selector ASTs exhausts the call stack | `root:bun.lock` |
| `fast-xml-parser@5.12.0` | `GHSA-7cfw-w2rf-f3jc` | `CVE-2026-141469` | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L` | fast-xml-parser: Quadratic-time (ReDoS-class) denial of service in XMLValidator attribute scanner, default options | `root:bun.lock` |
| `glob@10.5.0` | `GHSA-3g3m-2fjr-6pw4` | `CVE-2026-118773` | `CVSS:4.0/AV:N/AC:L/AT:P/PR:N/UI:N/VC:N/VI:N/VA:L/SC:N/SI:N/SA:N` | Glob: AbortSignal cancellation bypass allows post-timeout filesystem traversal | `root:bun.lock` |
| `glob@10.5.0` | `GHSA-c6wh-w8c3-cv3g` | `CVE-2026-144291` | `CVSS:4.0/AV:N/AC:H/AT:P/PR:N/UI:N/VC:L/VI:N/VA:N/SC:N/SI:N/SA:N` | Glob: Absolute `ignore` pattern silently bypassed when `root`/`cwd` path contains braces | `root:bun.lock` |
| `minimatch@9.0.9` | `GHSA-c859-jr93-m5j4` | `CVE-2026-140006` | `CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:L/A:N` | minimatch: minimatch.escape() output matches more or less than the literal input | `root:bun.lock` |
| `minimatch@9.0.9` | `GHSA-g3hv-75wg-m249` | `CVE-2026-118764` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:N/VI:N/VA:L/SC:N/SI:N/SA:N` | minimatch has potential denial of service via globparts amplification | `root:bun.lock` |
| `semver@7.8.5` | `GHSA-rfgr-cjwv-66j6` | `CVE-2026-137201` | `CVSS:3.1/AV:L/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H` | node-semver has Regular Expression Denial of Service (ReDoS) in range parsing | `root:bun.lock` |
| `uuid@8.3.2` | `GHSA-w5hq-g745-h8pq` | `CVE-2026-41907,CVE-2026-41988` | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:H/A:N` | uuid: Missing buffer bounds check in v3/v5/v6 when buf is provided | `root:bun.lock` |
| `ws@8.22.1` | `GHSA-37g9-w4hg-h9qr` | `CVE-2026-140009` | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H` | ws: Memory exhaustion DoS via unbounded automatic pong responses | `root:bun.lock` |
| `semver@6.3.1` | `GHSA-rfgr-cjwv-66j6` | `CVE-2026-137201` | `CVSS:3.1/AV:L/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H` | node-semver has Regular Expression Denial of Service (ReDoS) in range parsing | `root:bun.lock` |
| `semver@7.8.0` | `GHSA-rfgr-cjwv-66j6` | `CVE-2026-137201` | `CVSS:3.1/AV:L/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H` | node-semver has Regular Expression Denial of Service (ReDoS) in range parsing | `root:bun.lock` |
| `minimatch@10.2.5` | `GHSA-c859-jr93-m5j4` | `CVE-2026-140006` | `CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:L/A:N` | minimatch: minimatch.escape() output matches more or less than the literal input | `root:bun.lock` |
| `minimatch@10.2.5` | `GHSA-g3hv-75wg-m249` | `CVE-2026-118764` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:N/VI:N/VA:L/SC:N/SI:N/SA:N` | minimatch has potential denial of service via globparts amplification | `root:bun.lock` |
| `uuid@9.0.1` | `GHSA-w5hq-g745-h8pq` | `CVE-2026-41907,CVE-2026-41988` | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:H/A:N` | uuid: Missing buffer bounds check in v3/v5/v6 when buf is provided | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-25mm-r35j-6hgm` | `CVE-2026-140252` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:N/VI:N/VA:H/SC:N/SI:N/SA:N` | node-tar UnpackSync never completes sync-stream extraction after any failing entry (PEND/UNPEND imbalance) | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-343g-5v7x-x325` | `CVE-2026-140118` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:N/VI:N/VA:H/SC:N/SI:N/SA:N` | node-tar: Uncapped linkpath drives quadratic getDirs in async path reservation causing uncatchable OOM DoS | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-3wwj-8j6r-q339` | `CVE-2026-140250` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:H/VA:L/SC:N/SI:N/SA:N` | node-tar: Symlink containment bypass via chained symlinks lets tar.x() create links that resolve outside the extraction directory (regressio | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-4pf9-5fpx-xmr6` | `CVE-2026-140249` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:H/VA:L/SC:N/SI:N/SA:N` | node-tar: Symlink target escapes the extraction directory through an in-archive symlink chain | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-5qxq-cgm8-6j7r` | `CVE-2026-140119` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:N/VI:N/VA:H/SC:N/SI:N/SA:N` | node-tar async extract: deep symlink linkpath reaches quadratic getDirs, causing uncatchable heap-exhaustion DoS | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-6wwr-g865-f46r` | `CVE-2026-140248` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:H/VA:L/SC:N/SI:N/SA:N` | node-tar: Nested symlink target can escape node-tar extraction root | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-72fp-85cc-g945` | `CVE-2026-140241` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:N/VI:N/VA:H/SC:N/SI:N/SA:N` | node-tar crashes the process with an uncaught exception on a 4-byte zstd magic header when the Node runtime lacks native zstd | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-7c32-79xj-j3jp` | `CVE-2026-140240` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:N/VI:N/VA:H/SC:N/SI:N/SA:N` | node-tar: A small archive exhausts memory or CPU through path-reservation bookkeeping | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-9239-v992-p74f` | `CVE-2026-140229` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:N/VI:N/VA:H/SC:N/SI:N/SA:N` | node-tar: Denial of service via unbounded memory allocation bypassing maxDecompressionRatio | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-98v3-7xjr-fg83` | `CVE-2026-140251` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:N/VI:N/VA:H/SC:N/SI:N/SA:N` | node-tar async extraction deadlocks permanently when an entry's linkpath is a hierarchical relative of its own path | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-9hmx-4f52-v64x` | `CVE-2026-140231` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:N/VI:N/VA:H/SC:N/SI:N/SA:N` | node-tar: Decompression within the ratio limit is buffered in memory without backpressure, and zero-size entries queue without bound | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-ffhw-4r4q-5cwv` | `CVE-2026-140239` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:H/VA:L/SC:N/SI:N/SA:N` | node-tar: Global PAX extended header injects attacker-controlled linkpath into tar.Parser entries, bypassing strict-mode validation | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-gvrf-jx37-rjv5` | `CVE-2026-140247` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:H/VA:L/SC:N/SI:N/SA:N` | node-tar: Symlink linkpath escape check is lexical: '..' after an in-archive symlink creates symlinks outside the extraction directory | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-hqgx-p3r3-2cfg` | `CVE-2026-140246` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:H/VA:L/SC:N/SI:N/SA:N` | node-tar: SymbolicLink extraction escapes the extraction directory on non-Windows hosts via a backslash separator differential | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-jmj2-9c5q-vw73` | `CVE-2026-140245` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:H/VA:L/SC:N/SI:N/SA:N` | node-tar: Symlink linkpath containment bypass via entry paths ending in '/.' | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-mhqm-9wj8-w7r4` | `CVE-2026-140244` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:H/VA:L/SC:N/SI:N/SA:N` | node-tar: Symlink containment bypass via nested symlink + '..' (lexical linkpath check) | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-mpg7-vg3p-wc3m` | `CVE-2026-140238` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:H/VA:L/SC:N/SI:N/SA:N` | node-tar: Newline injection in PAX extended-header records enables entry-attribute forgery (path overwrite → npm postinstall RCE on Windows) | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-p96f-8xj2-g85p` | `CVE-2026-140237` | `CVSS:4.0/AV:L/AC:L/AT:N/PR:N/UI:N/VC:N/VI:H/VA:N/SC:N/SI:N/SA:N` | node-tar: ReadEntry pending PAX size reapplication permits metadata-body file smuggling  | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-ph3c-p786-j4rp` | `CVE-2026-140242` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:N/VI:L/VA:H/SC:N/SI:N/SA:N` | node-tar: Non-finite PAX size (Infinity) bypasses validation, causing extraction entry loss and an uncaught exception when re-packing | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-qv2w-fc3h-pm27` | `CVE-2026-140236` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:H/VA:L/SC:N/SI:N/SA:N` | node-tar: Archive framing differential from PAX size still being applied to GNU/PAX meta entries via ReadEntry and related size/precedence i | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-rgjp-p5j7-w36x` | `CVE-2026-140235` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:H/VA:L/SC:N/SI:N/SA:N` | node-tar parses PAX extended headers by newline-splitting instead of length-delimiting, causing record dropping and forged-field injection | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-wpwg-r92p-fjjh` | `CVE-2026-140234` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:N/VI:L/VA:H/SC:N/SI:N/SA:N` | node-tar: Incomplete NUL-byte truncation in ustar, GNU, and PAX names causes name differentials and async crashes | `root:bun.lock` |
| `tar@7.5.22` | `GHSA-xm6h-2993-3ch9` | `CVE-2026-140230` | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:N/VI:N/VA:H/SC:N/SI:N/SA:N` | node-tar PathReservations.getDirs() quadratic memory amplification via unbounded symlink linkpath depth — uncatchable OOM process kill | `root:bun.lock` |
| `esbuild@0.27.7` | `GHSA-g7r4-m6w7-qqqr` | `` | `CVSS:3.1/AV:L/AC:H/PR:L/UI:N/S:U/C:N/I:L/A:N` | esbuild allows arbitrary file read when running the development server on Windows | `root:bun.lock` |
| `ws@8.22.2` | `GHSA-37g9-w4hg-h9qr` | `CVE-2026-140009` | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H` | ws: Memory exhaustion DoS via unbounded automatic pong responses | `packages/aws-lambda/scripts/runtime-lock/chrome-headless-shell/package-lock.json; packages/aws-lambda/scripts/runtime-lock/sparticuz/package-lock.json` |

### 5.2 Einordnung der Treffer (faktenbasiert)

- **ws 8.22.1 / 8.22.2** (GHSA-37g9-w4hg-h9qr, CVSS 7.5 HIGH): betroffen lt. OSV Range 8.0.0 < 8.23.0 (fix 8.23.0). `ws@8.22.1` in root bun.lock; `ws@8.22.2` in beiden Lambda runtime-locks. npm latest: 8.23.2.  
- **tar 7.5.22** (23 GHSA IDs, u.a. HIGH): OSV meldet 23 Einträge für diese Version; exemplarisch verifiziert GHSA-25mm-r35j-6hgm (introduced 7.5.22, fixed 8.0.0). `tar@7.5.22` ist nested unter `onnxruntime-node/tar` in root bun.lock; root direct ist `tar@8.1.6` (separater Eintrag, nicht gematcht). npm latest: 8.1.9.  
- **esbuild 0.27.7** (GHSA-g7r4-m6w7-qqqr, CVSS 3.1 LOW): Range 0.27.3 < 0.28.1 (Windows dev-server file read). Nested unter `tsup/esbuild` und `tsx/esbuild` in root bun.lock. Root direct/dev nutzt `esbuild@0.28.2` (nicht gematcht); registry lockfiles enthalten 0.25.12/0.28.1 (nicht gematcht).  
- **fast-xml-parser 5.12.0** (GHSA-7cfw-w2rf-f3jc, LOW): fix 5.12.1. Root bun.lock.  
- **minimatch 9.0.9 / 10.2.5** (2 GHSA IDs): betroffen lt. Ranges (fix 11.0.1/11.0.8). Root bun.lock (auch aws-cdk-lib context).  
- **glob 10.5.0** (2 GHSA IDs): betroffen lt. Range 9.0.0 < 13.0.7 u.a.  
- **semver 6.3.1 / 7.8.0 / 7.8.5** (GHSA-rfgr-cjwv-66j6, ReDoS): fixes 6.3.2/7.8.6. Mehrere Einträge in root bun.lock.  
- **uuid 8.3.2 / 9.0.1** (GHSA-w5hq-g745-h8pq): fix 11.1.1. Root bun.lock.  
- **cross-spawn 7.0.6** (3 GHSA IDs): OSV match; Range zeigt 7.0.0 < 7.1.0 (fix 7.1.0) — betrifft 7.0.6. Windows-spezifischer Command-Injection-Kontext lt. Advisory; Ausnutzbarkeit kontextabhängig.  
- **css-what 6.2.2** (3 GHSA IDs): OSV match gemeldet.  

**Kein OSV-Treffer != sicher.** OSV deckt gemeldete Advisories ab; keine Code-Audit-/Exploit-Verifikation, keine nicht-npm Ökosysteme, keine Zero-days.  

## 6) Supply-Chain-Hinweise (statisch)

### 6.1 Lifecycle-/Install-Skripte & Trusted Dependencies
- Root `package.json` `trustedDependencies`: `esbuild`, `ffmpeg-static`, `lefthook`, `puppeteer` — Bun führt Lifecycle-Scripts nur für trusted deps aus; diese 4 sind damit privilegiert.  
- Root `prepare` Script: `test -e .git && lefthook install || true` (würde bei install laufen).  
- `packages/share` hat `prepare`: `npm run build` (Lifecycle-Script).  
- **Grenze:** bun.lock/npm lockfiles enthalten keine Script-Inhalte. Ob einzelne Pakete postinstall-Skripte definieren, ist aus Lockfiles allein nicht vollständig sichtbar. Stichprobe via `npm view <pkg>@<ver> scripts` wurde NICHT flächendeckend ausgeführt (nur gezielte Checks möglich); daher: keine Vollbehauptung.  

### 6.2 Auffällige / skript- oder binary-lastige Pakete (statisch identifiziert)
| Paket | Kontext | Risiko-Signal |
|---|---|---|
| `puppeteer` / `puppeteer-core` / `@puppeteer/browsers` / `chromium-bidi` | engine/producer/cli/aws-lambda, runtime locks | Browser-Download/Automation; supply-chain & runtime risk. Trusted dep: `puppeteer`. |
| `@sparticuz/chromium` | aws-lambda runtime lock | Chromium-Binary-Distribution für Lambda. |
| `esbuild` (mehrere Versionen) | root + tsup/tsx/vite nested + registry lockfiles | Native binary/download behavior typisch; trusted dep. Mehrere Versionen (0.25.12/0.27.7/0.28.1/0.28.2) erhöhen Surface. |
| `ffmpeg-static` / `ffprobe-static` | aws-lambda | Binary downloads. Trusted dep: `ffmpeg-static`. |
| `lefthook` | root devDep | Install hook tooling. Trusted dep. |
| `sharp` (optional) | cli, studio-server | Native binary (libvips). |
| `onnxruntime-node` | cli devDep | Native runtime/binaries. |
| `aws-cdk-lib` / `constructs` | aws-lambda | Großes dependency tree (beobachtet: viele nested esbuild/babel etc. in lockfile). |

### 6.3 Registry / Integrität
- npm lockfiles (4): alle `resolved` URLs zeigen auf `https://registry.npmjs.org/` (kein fremdes Registry-Target beobachtet).  
- npm lockfiles: 100% der non-root Paket-Einträge haben `integrity` (sha512/sha1 je npm Format; Stichprobe zeigt sha512).  
- bun.lock: 100% der externen Einträge (1090/1090) haben `sha512-` Integrität; 16 workspace-interne ohne (erwartet).  
- Keine fehlenden Integritäts-Hashes bei externen Paketen festgestellt.  

## 7) npm-Paketintegrität (read-only `npm view`, kein Install)

Stichprobe (supply-chain-relevante / OSV-gematchte Pakete). Vergleich `dist.integrity` (npm registry) vs Lockfile-Integrity:  

| Paket@Version | npm dist.integrity == Lockfile | Tarball (registry.npmjs.org) | Exit |
|---|---:|---|---:|
| `puppeteer-core@25.13.0` | `True` | `https://registry.npmjs.org/puppeteer-core/-/puppeteer-core-25.13.0.tgz` | 0 |
| `@sparticuz/chromium@153.0.0` | `True` | `https://registry.npmjs.org/@sparticuz/chromium/-/chromium-153.0.0.tgz` | 0 |
| `@puppeteer/browsers@3.2.4` | `True` | `https://registry.npmjs.org/@puppeteer/browsers/-/browsers-3.2.4.tgz` | 0 |
| `chromium-bidi@157.0.8090-0` | `True` | `https://registry.npmjs.org/chromium-bidi/-/chromium-bidi-157.0.8090-0.tgz` | 0 |
| `ws@8.22.2` | `True` | `https://registry.npmjs.org/ws/-/ws-8.22.2.tgz` | 0 |
| `esbuild@0.27.7` | `True` | `https://registry.npmjs.org/esbuild/-/esbuild-0.27.7.tgz` | 0 |
| `tar@7.5.22` | `True` | `https://registry.npmjs.org/tar/-/tar-7.5.22.tgz` | 0 |
| `fast-xml-parser@5.12.0` | `True` | `https://registry.npmjs.org/fast-xml-parser/-/fast-xml-parser-5.12.0.tgz` | 0 |
| `minimatch@9.0.9` | `True` | `https://registry.npmjs.org/minimatch/-/minimatch-9.0.9.tgz` | 0 |
| `cross-spawn@7.0.6` | `True` | `https://registry.npmjs.org/cross-spawn/-/cross-spawn-7.0.6.tgz` | 0 |

**Versionsdrift (npm dist-tags.latest, stichprobenhaft):** ws latest 8.23.2 (Pin/Lock 8.22.1/8.22.2), tar latest 8.1.9 (Lock 7.5.22 nested / 8.1.6 direct), esbuild latest 0.28.2, fast-xml-parser latest 5.12.1 (Lock 5.12.0), minimatch latest 11.0.13 (Lock 9.0.9/10.2.5), cross-spawn latest 8.0.0 (Lock 7.0.6), puppeteer-core latest 26.2.0 (Lock 25.13.0), @sparticuz/chromium latest 158.0.1 (Lock 153.0.0).  
**Grenze:** Nur Stichprobe (10 Pakete) per `npm view`; keine flächendeckende Integritäts-Reconciliation aller 1056 Pakete.  

## 8) Befehle / Exit Codes

| Befehl | Zweck | Exit |
|---|---|---:|
| `pwd && git -C /tmp/opencode/hf01-hyperframes status --short && git -C /tmp/opencode/hf01-hyperframes log --oneline -2` | Kontext/Worktree verifizieren | 0 |
| `gh api repos/heygen-com/hyperframes/contents?ref=a8f4367...` (div.) | Upstream-Inventar | 0 |
| `gh api repos/heygen-com/hyperframes/git/trees/a8f4367...?recursive=1` | Tree/Lockfile/Package-Discovery | 0 |
| `gh api repos/heygen-com/hyperframes/commits/main --jq .sha` | Drift-Check Pin vs main | 0 |
| `curl -sL raw.githubusercontent.com/.../bun.lock -o ...` (+ 5 weitere Lockfiles) | Lockfiles read-only holen | 0 |
| `python3 parse_bun_lock.py ...` (tmp) | bun.lock parse/dedupe/count | 0 |
| `python3 osv_query.py` (tmp, api.osv.dev/v1/querybatch, 2 Batches) | OSV Batch-Abfrage | 0 |
| `python3 osv detail fetch` (tmp, 38 IDs) | OSV Detailabruf | 0 |
| `npm view <pkg>@<ver> dist.integrity ...` (10 Pakete) | Integritäts-Stichprobe | 0 (je Paket) |
| `python3 generate sbom` (tmp) | SPDX JSON erzeugen | 0 |
| `python3 -m json.tool docs/audit/hf-01/sbom-hyperframes.spdx.json > /tmp/.../sbom-validated.json` | SPDX JSON validieren | 0 |

## 9) Teil-Urteil

**Urteil: PASS-WITH-CONDITIONS** (statischer SBOM/CVE-Audit abgeschlossen; keine kritischen Exploit-Nachweise, aber mehrere OSV-High/Medium-Funde und Supply-Chain-Risiken).  

**Begründung:**
- SBOM erzeugt, JSON-validiert, Zählungen konsistent und erklärt. Lockfile-Integrität für externe Pakete vollständig vorhanden (bun.lock + npm lockfiles).  
- OSV-Abfrage vollständig (1056/1056) ohne Fehler.  
- **Bedingungen / Findings (priorisiert):**
  1. **HIGH:** `ws@8.22.1/8.22.2` (GHSA-37g9-w4hg-h9qr, CVSS 7.5) — DoS/Memory exhaustion; Fix 8.23.0+. Betrifft root lock und Lambda runtime locks.
  2. **HIGH (OSV-gemeldet, Kontext prüfen):** `tar@7.5.22` (23 GHSA IDs inkl. HIGH) — nested unter `onnxruntime-node`; direkte Dep ist 8.1.6. Nutzenpfad/Erreichbarkeit prüfen.
  3. **MEDIUM/LOW:** `cross-spawn@7.0.6`, `fast-xml-parser@5.12.0`, `minimatch@9.0.9/10.2.5`, `glob@10.5.0`, `semver@6.3.1/7.8.0/7.8.5`, `uuid@8.3.2/9.0.1`, `esbuild@0.27.7` (nested), `css-what@6.2.2` — Fix-Versionen verfügbar (siehe Drift).
  4. **Supply Chain:** trustedDependencies erlauben Lifecycle-Scripts für esbuild/ffmpeg-static/lefthook/puppeteer; puppeteer/chromium/sparticuz bringen Binary-Download-Surface; mehrere esbuild-Versionen.
  5. **Prozess/Lücke:** kein `packageManager`-Feld im Root (nur engines.bun); separates `packages/studio/frontend/bun.lock` außerhalb Workspace-Definition; Lizenzen für 950 bun-only Pakete nicht aus Lockfile ableitbar (NOASSERTION).

**BLOCKER:** keiner für diesen Audit-Report. (OSV war erreichbar und vollständig.)  

## 10) Offene Lücken / Grenzen

- Keine Ausführung/Installation, keine postinstall-Script-Inhalte verifiziert; `npm view ... scripts` nur nicht flächendeckend (Grenze benannt).  
- Lizenzinventar unvollständig für bun.lock-only Pakete (kein license field im bun.lock) → NOASSERTION, keine Copyleft-Verneinung.  
- OSV ist Advisory-DB; kein Beweis für/gegen Exploitbarkeit im HyperFrames-Kontext.  
- Kein SBOM für OS-/Container-Image-Pakete (nur npm/JS Lockfiles).  
- `packages/studio/frontend` hat eigenes bun.lock, ist aber nicht in root `workspaces` — Beziehung/Drift nur statisch notiert.  
- Kein `pnpm-workspace.yaml` / kein `package-lock.json` im Root / kein `yarn.lock` gefunden.  
