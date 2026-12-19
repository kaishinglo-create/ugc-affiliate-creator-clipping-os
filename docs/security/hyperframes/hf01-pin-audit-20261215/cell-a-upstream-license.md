# HF-01 Cell A – Upstream-Identität, Lizenz, Provenienz

- **Task-ID:** HF-01-A
- **Teil-Urteil Cell A:** **PASS-WITH-CONDITIONS** (Begründung §9)
- **UGC-OS-Basis (Worktree-HEAD):** `f5025c57ac068ea0a77720d1382e4be44bf04e7d`
  (`Merge pull request #161 …`, 2026-12-15 22:08:00 +0100)
- **Isolierter Worktree:** `/tmp/opencode/hf01-hyperframes`, Branch `audit/hf-01-hyperframes-security`
- **Geprüfter Upstream-Pin (auditiert, NICHT gewechselt):**
  `a8f4367677039bba860f8a01b99f10af356b3a24`
- **Audit-Zeitfenster (UTC):** 2026-12-15T21:27:13Z bis 2026-12-15T21:36:39Z
  (`date -u`, Exit 0)
- **Methode:** ausschließlich read-only: `gh api`, `gh repo view`, `npm view`,
  `curl -I` (HEAD), Raw-Text-Fetches am Pin (`raw.githubusercontent.com/<pin>/…`),
  `git grep` im Basis-Worktree. **Kein** Upstream-Clone nötig/erstellt, **kein**
  `npm install`, **kein** `npx hyperframes`, **kein** Ausführen von Upstream-Code,
  kein Rendering, keine DB, keine Browser-Steuerung.
- **Trennung:** Abschnitte mit **[FAKT]** sind per Kommando/API-Pfad belegt.
  Abschnitte mit **[ANNAHME/Interpretation]** oder **[OFFEN]** sind nicht als Beweis
  zu lesen.

---

## 1. Upstream-Repo exakt verifiziert [FAKT]

Quelle: `gh api repos/heygen-com/hyperframes` (Exit 0),
`gh repo view heygen-com/hyperframes --json …` (Exit 0), Zeitstempel s. o.

| Feld | Wert (API-Rohwert) |
|---|---|
| full_name / nameWithOwner | `heygen-com/hyperframes` |
| html_url / url | `https://github.com/heygen-com/hyperframes` |
| homepage | `https://hyperframes.studio` |
| description | `Open-source AI video editor: edit your own footage, or create and remake any video with Claude Code, Codex or the free Studio app. Write HTML, render MP4. By HeyGen.` |
| default_branch | `main` |
| archived / disabled / fork | `false` / `false` / `false`; `parent: null`, `source: null` |
| visibility / private | `public` / `false` |
| created_at | `2026-03-10T01:51:06Z` |
| pushed_at (beobachtet, fluktuierend) | `2026-12-15T21:26:22Z` → `21:30:38Z` → `21:31:29Z` im Auditfenster |
| updated_at (zuletzt) | `2026-12-15T21:34:19Z` |
| size (API-Rohwert) | `586666` |
| stargazers_count (Kontext, fluktuierend) | `106508` → `106515` |
| forks_count (Kontext, fluktuierend) | `10074` → `10077` |
| open_issues_count (GitHub-Zahl inkl. PRs) | `315` → `317` |
| license (API) | `key=apache-2.0`, `spdx_id=Apache-2.0`, `name=Apache License 2.0` |
| owner / organization | Login `heygen-com`, Typ `Organization` |
| primaryLanguage | `TypeScript` |
| allow_forking / has_issues | `true` / `true` |

Org-Quelle: `gh api orgs/heygen-com` (Exit 0):
`login=heygen-com`, `name=HeyGen`, `blog=https://heygen.com`,
`html_url=https://github.com/heygen-com`, `created_at=2020-05-15T09:06:51Z`,
`public_repos=34`.

**Einordnung [FAKT]:** Sterne/Forks sind volatiler Kontext (im Auditfenster
steigend protokolliert) und **kein** Sicherheitsbeweis.

Basis-Check UGC OS [FAKT]:

- `git -C /tmp/opencode/hf01-hyperframes rev-parse HEAD` → Basis-SHA oben (Exit 0)
- `git -C … grep -i -n "hyperframes" HEAD` → keine Treffer, Exit 1
  (grep-Semantik „keine Zeile gewählt“; bestätigt Parent-Angabe „in origin/main keine
  HyperFrames-Referenz“ an diesem HEAD)

## 2. Identität/Authentizität & Abgrenzung zu Lookalikes [FAKT]

Kanonisches HeyGen-Repo – Quellen triangulieren aufeinander:

- Repo-`homepage` = `https://hyperframes.studio`; Org-`blog` = `https://heygen.com`
  (`gh api repos/…`, `gh api orgs/heygen-com`, Exit 0).
- README am Pin (`raw…/a8f436…/README.md`, Exit 0):
  - Z. 40: „HyperFrames is HeyGen's AI video editor …“
  - Z. 29–32: Links auf `https://hyperframes.heygen.com/quickstart|examples|catalog|introduction`
  - Z. 24–25: Links auf `https://hyperframes.studio/agent`, `…/studio/download`
  - Z. 346: „HyperFrames is used in production at HeyGen (https://www.heygen.com …)“
  - Z. 316: Tabelle nennt `hyperframes.studio` als „HyperFrames Studio in your browser and as an app“
- LICENSE am Pin trägt „Copyright 2026 HeyGen, Inc.“ (Z. 178, s. §4).
- `package.json`-Dateien am Pin: `repository.url =
  https://github.com/heygen-com/hyperframes` (Root + Hauptpakete, Exit 0, s. §4).
- npm (read-only, Exit 0): `hyperframes` → `repository.url =
  git+https://github.com/heygen-com/hyperframes.git`,
  `homepage=https://hyperframes.heygen.com`; `@hyperframes/core|producer|player|sdk|studio|engine`
  → gleiche `repository.url`.
- Erreichbarkeit nur als HTTP-Status, ohne Inhaltsbeweis über den Status hinaus:
  `curl -fsSIL https://hyperframes.studio` → `200` (Exit 0);
  `curl -fsSIL https://hyperframes.heygen.com/` → `200` (Exit 0);
  `curl -fsSIL https://www.heygen.com` → `200` (Exit 0).

Abgrenzung (Quelle: `gh repo view <repo>` je Repo, Exit 0;
`gh search repos "hyperframes" --owner heygen-com`, Exit 0):

| Repo | Belegter Unterschied | Warum nicht dieses Repo |
|---|---|---|
| `heygen-com/hyperframes` | Framework/Monorepo, Homepage `hyperframes.studio`, `latestRelease v0.10.46`, erstellt `2026-03-10` | **Das** auditierte Upstream-Repo |
| `heygen-com/hyperframes-launches` | „Open-source HyperFrames compositions behind HeyGen's product launch videos“, keine Homepage, `pushedAt 2026-10-04`, erstellt `2026-04-22` | Kompositionen/Launch-Artefakte, kein Framework-Monorepo |
| `heygen-com/hyperframes-community-skills` | „Community-maintained skills for specialized HyperFrames workflows“, Default-Branch `master` (nicht `main`), erstellt `2026-08-25`, `pushedAt 2026-11-24` | Community-Skills; README am Pin (Z. 85) nennt sie „community-maintained, review before use“ – separates Review nötig |
| Weitere Org-Repos (`hyperframes-cloudflare-template`, `-vercel-template`, `-modal-template`, `website-to-hyperframes-demo`, …) | lt. Suchliste Templates/Demos | Beispiele/Deploy-Templates, nicht die Framework-Quelle |
| Community-Forks (Forks des Haupt-Repos) | Haupt-Repo selbst ist `isFork=false`, `parent=null` [FAKT] | Forks leiten sich vom Haupt-Repo ab; gepinnt/auditiert wird die Quelle, kein Fork |

**[ANNAHME/Interpretation]:** Die Triangulation Org ↔ Repo-Homepage ↔ README ↔ LICENSE-Copyright
↔ npm-`repository.url` ist ein starker Identitätsbeleg; ein kryptografischer Org-Nachweis
(z. B. signierte Org-Identität) wird von GitHub für Repos dieser Art nicht angeboten und wurde
nicht behauptet.

## 3. Pin-Commit verifiziert [FAKT]

Quelle: `gh api repos/heygen-com/hyperframes/commits/a8f43676…` (Exit 0),
`…/commits/a8f43676…/branches-where-head` (Exit 0),
`gh api repos/heygen-com/hyperframes/branches/main` (Exit 0),
`gh api …/compare/a8f43676…main` (Exit 0).

- SHA existiert: `a8f4367677039bba860f8a01b99f10af356b3a24`
- Commit-Datum (Author/Committer): `2026-12-15T21:14:52Z`
- Author: `Miguel Ángel` (API-Feld `commit.author.name`); Committer: `GitHub`
- Message (erste Zeile): `fix(core): a composition loaded after teardown is not held by the old one's seek waits (#10314)`
- Tree-SHA: `449c3e69904d7770043d4a232d05c7c16a21784e`
- Parent: `3a8ff7f672d9ccc7424709f274f2520235af7ee9`
- Liegt auf `main`: `branches-where-head` → `main`;
  `branches/main.commit.sha` = Pin-SHA (mehrfach, s. Drift §3.1)
- Signierung laut API: `commit.verification.verified=true`,
  `reason=valid`, `verified_at=2026-12-15T21:15:08Z`,
  Payload und Signatur vorhanden (`payload_present=true`, `signature_present=true`).
  **[FAKT, nicht darüber hinaus:** „valid“ ist GitHubs API-Aussage; der Signaturschlüssel
  wurde in dieser Zelle nicht unabhängig gegen eine Key-Liste geprüft.**]**
- Stats des Commits (API): `additions=109, deletions=11`

### 3.1 Drift-Status [FAKT, zeitgebunden]

- 2026-12-15T21:27Z ff. und zuletzt **2026-12-15T21:36:39Z**:
  `branches/main` = `a8f43676…`, `compare pin...main` →
  `status=identical, ahead_by=0, behind_by=0, total_commits=0` (Exit 0).
- **Kein Drift zum Pin im Auditfenster.** Der Pin wurde nicht auf einen neueren SHA gewechselt.
- Beobachtung **[OFFEN]**: `pushed_at` aktualisierte sich im Fenster
  (21:26:22Z → 21:31:29Z), obwohl `main` unverändert blieb. Die Ursache (Push auf andere
  Refs) ist per API in dieser Zelle nicht belegt; für HF-02 irrelevant, solange per SHA gepinnt wird.

## 4. Lizenz exakt [FAKT]

### 4.1 Root-Lizenz am Pin

Quellen: `gh api …/license?ref=<pin>` (Exit 0),
`gh api …/contents/LICENSE?ref=<pin>` (Exit 0),
Raw-Fetch + `sha256sum`/`wc -c`/`head`/`grep Copyright`/`tail` (Exit 0).

- Datei: `LICENSE` (Root), Git-Blob-SHA `ae06b37e1c5116ccfaa615ac25ec1aabf5658d8c`, Größe `10763`
- SPDX: `Apache-2.0` (GitHub-License-API: `spdx_id=Apache-2.0`, `key=apache-2.0`)
- **SHA256 (Volltext am Pin):**
  `4259155fb06f127687ee7b0a8a3682d45132db0f2da26cbc0b7a2d1e796436b8`
- Kopf: „Apache License / Version 2.0, January 2004 / http://www.apache.org/licenses/“
- Fußvermerk (Z. 178): „Copyright 2026 HeyGen, Inc.“ + Standard-Apache-2.0-Hinweis
  („Licensed under the Apache License, Version 2.0 …“)
- NOTICE am Root: `GET contents/NOTICE?ref=<pin>` → HTTP 404 (erwarteter Negativbefund);
  `NOTICE.md` am Root ebenfalls 404. Keine Root-`NOTICE`-Datei am Pin.
  Attribution erfolgt upstream u. a. über `CREDITS.md` (s. §4.3).

**Einordnung (keine Rechtsberatung):** Apache-2.0 erlaubt nach ihrem Volltext u. a.
Nutzung, Vervielfältigung, Änderung und Weitergabe, auch kommerziell, bei Einhaltung der
Bedingungen (Lizenztext beilegen, Änderungen kennzeichnen, keine Markenrechte ableiten,
„AS IS“ ohne Gewährleistung). README Z. 275 formuliert zusätzlich werblich
„Apache 2.0 license, with no per-render fees or commercial-use thresholds“ – das ist eine
README-Aussage, kein Ersatz für den Lizenzvolltext. Ob/nach welchen Gebühren externe
Dienste (Studio/Cloud) abgerechnet werden, wurde in Cell A **nicht** geprüft → für solche
Dienste gilt Kostenstatus **UNBEKANNT = BLOCK** (Free-only-Regel), nicht für das Repo-Audit selbst.

### 4.2 Lizenz-Konsistenz in package.json / README am Pin

Quelle: Raw-Fetch der `package.json`-Dateien am Pin (Python/urllib, Exit 0); README-Zeilen s. §2.

- Root-`package.json`: `name=hyperframes-monorepo`, `private=true`, `version=null`,
  `license=null`, `repository.url=https://github.com/heygen-com/hyperframes`.
  Der Root ist ein privates Monorepo-Root, kein publiziertes Paket.
- Hauptpakete `packages/*` (Version je `0.10.46`, s. §6):
  **`license=Apache-2.0` nur bei `packages/cli` und `packages/share`**;
  `license=null` (Feld fehlt) bei `aws-lambda, core, engine, gcp-cloud-run, inspector,
  lint, parsers, player, producer, sdk, shader-transitions, studio, studio-server`
  (und `sdk-playground`/`studio/frontend` privat ohne Lizenzfeld).
  Alle genannten Pakete tragen die gleiche `repository.url` wie oben.
- Prüfung der `files`-Listen (Exit 0): z. B. `@hyperframes/core` listet
  `dist/**, docs, schemas, README.md` (kein `LICENSE`-Eintrag);
  `player/producer/sdk` listen `dist` (+ ggf. README). Ob npm-Tarballs am Ende eine
  LICENSE-Datei automatisch enthalten, wurde in Cell A **nicht** durch Herunterladen/Installieren
  geprüft **[OFFEN, HF-02]**.
- README: Badge „license-Apache 2.0“ (Z. 14), Fließtext „free, open-source framework (Apache 2.0)“
  (Z. 42), Abschnitt „## License → [Apache 2.0](LICENSE)“ (Z. 381–383).
- `CREDITS.md` (Z. 12–13): „All code in this repository is independently implemented and
  distributed under the Apache 2.0 License (LICENSE). HyperFrames is not affiliated with Remotion.“
- `CONTRIBUTING.md` Z. 279–281: Beiträge werden unter der Projektlizenz eingebracht, Verweis auf `LICENSE`.

**Befund:** Inhaltlich konsistent (eine Root-Lizenz für das Repo), deklaratorisch
inkonsistent in den Einzel-`package.json` (nur 2 von 16 Hauptpaketen mit `license`-Feld).
Bed​ingung für HF-02, s. §9-C2.

### 4.3 Unterlizenzen / Drittrechte [FAKT]

Quellen: Tree-Listing `git/trees/449c3e69…?recursive=1` (Exit 0, `truncated=false`, 13452 Einträge);
Tree-Suche nach `LICENSE|NOTICE|COPYING`; Raw-Fetches der Trefferköpfe (Exit 0);
`CREDITS.md` Volltext-Auszug (Exit 0).

- Auf Dateinamebene (ganzer Tree): nur **eine** `LICENSE` (Root) plus
  `packages/producer/tests/hdr-regression/NOTICE.md` und
  `packages/producer/tests/vfr-screen-recording/NOTICE.md` (beide „Source attribution“
  für Test-Fixtures, z. B. 5s-YouTube-/ReplayKit-Ausschnitte – keine Produkt-`NOTICE`).
- `skills/`: keine eigene `LICENSE`-Datei im Tree gefunden. Stichproben der
  `SKILL.md`-Köpfe (`skills/hyperframes`, `skills/hyperframes-cli`) enthalten
  **kein** `license`-Feld / keinen Apache-Hinweis (Exit 0). Die Root-Lizenz ist die
  einzige Lizenzdatei; ob sie für jede Skill im Einzelnen intendiert/greift, ist
  HF-02-Inventur **[OFFEN]**.
- `registry/blocks/*` u. a. enthalten zahlreiche Dritt-Lizenztexte, Beispiele (Exit 0):
  - `…/assets/GSAP-NOTICE.txt`: „GSAP 3.14.2 … Used under the GSAP Standard License“
  - `…/assets/fonts/inter-LICENSE.txt`: „SIL Open Font License, Version 1.1“ (Inter)
  - `…/assets/vendor/three.LICENSE.txt`: MIT (three.js)
  - `…/lib/shaders.THIRD-PARTY-LICENSES.txt`: MIT („shaders 4.0.0“, Shader Effects Inc.)
  - `packages/share/src/sources/contract/LICENSE-Unicode.txt`: „UNICODE LICENSE V3“
- `CREDITS.md` listet darüber hinaus ausdrücklich u. a.:
  **mediabunny – MPL-2.0**; **Parakeet TDT 0.6B v3 – CC-BY-4.0** (Modell);
  **GSAP 3.14.2 – GSAP Standard License („not an OSI open-source licence“)**;
  three.js/three-mesh-bvh/opentype.js – MIT; Clipper – Boost Software License 1.0;
  d3-delaunay – ISC; Geist/Archivo/Cormorant Garamond – SIL OFL 1.1;
  eine HDR-Datei – CC0; CARTO/OSM-Karte – ODbL-1.0 + CC BY 4.0 mit Sichtbarkeits-Auflage;
  sowie „Origin to be confirmed with the author“ für mehrere Bild-Assets in
  `canopy-part-title`, `glass-shard-title`, `frost-sequence-camera-orbit`.

**Folge:** Repo-Code (Apache-2.0) ≠ pauschal jeder Registry-/Skill-Inhalt. Wer Registry-Blöcke,
Fonts, GSAP-Bundles, Modelle oder Kartenmaterial übernimmt, braucht eine eigene
Dritt-Rechte-Inventur pro Artefakt **[BLOCK für ungeprüfte Übernahme einzelner Blöcke]**.

## 5. SECURITY / SUPPORT / Governance am Pin [FAKT]

Quelle: `gh api …/contents/<datei>?ref=<pin>` (Exit 0 bzw. 404-Negativ); Raw-Fetches (Exit 0).

- `SECURITY.md` **vorhanden** (739 Bytes, Blob `6b9b8fba72f2…`):
  Meldung ausschließlich per GitHub Security Advisory (Link im File), „Do not open a public
  GitHub issue“, Bestätigung „within 48 hours“ und Fix/Mitigation-Plan „within 7 days“ als
  Ziel formuliert; „Supported Versions: 0.x – Yes“; Scope: alle `@hyperframes/*`-Pakete + Repo-Code.
  **[FAKT ist das Dokument; die Einhaltung der Fristen ist eine unbelegte Zielaussage.]**
- `SUPPORT.md` **fehlt** (404), `GOVERNANCE.md` **fehlt** (404).
- Governance steht in `CONTRIBUTING.md` Z. 269–273: **BDFL-Modell** („Benevolent Dictator
  for Life“), „core maintainers at HeyGen have final say“; Community-Input möglich, Entscheidung
  bei Maintainer:innen.
- `CODE_OF_CONDUCT.md` vorhanden (Contributor Covenant, 1753 Bytes).
- `.github/CODEOWNERS` am Pin: Release-/Publish-Pfad
  (`/.github/workflows/`, `/.github/actions/`, relevante `scripts/…`) nur
  `@miguel-heygen` + `@jrusso1020`; drei PR-Capture-Dateien nur `@miguel-heygen`
  („Later lines win: the PR-captures check stays Miguel's alone.“).
- `.github/` enthält u. a. `workflows/`, `codeql/`, `secret_scanning.yml`, `release.yml`,
  `renovate.json`, `pull_request_template.md`, `ISSUE_TEMPLATE/`.

## 6. Releases / Tags / npm [FAKT]

Quellen: `gh api …/releases?per_page=10` (Exit 0 nach jq-Korrektur),
`gh api …/tags?per_page=15` (Exit 0), `gh api …/releases/latest|tags/v0.10.46` (Exit 0),
`gh api …/git/ref/tags/v0.10.46` (Exit 0), `npm view …` read-only (s. u.).

### 6.1 Tags & Releases

- Tags sind **lightweight**: `git/ref/tags/v0.10.46` → `object.type=commit`,
  `object.sha=3eaf9df9fe76660a16ca1715b683817d8ee8c83e`.
  Ein Tag-Objekt unter dieser SHA existiert nicht (`git/tags/<sha>` → 404).
  **[Interpretation:]** GitHub-Tags können von Maintainer:innen verschoben/gelöscht werden;
  gepinnt wird daher die Ziel-SHA, nicht nur der Tag-Name.
- Letzte Releases am Stichtag (Auszug, `tag | published_at(UTC) | target_commitish`):

| Tag | Published | Target-SHA |
|---|---|---|
| v0.10.46 | 2026-12-15T11:08:02Z | `3eaf9df9fe76660a16ca1715b683817d8ee8c83e` |
| v0.10.45 | 2026-12-15T01:49:01Z | `6753b4b86103da676223967f2f6f3c66e74d46e8` |
| v0.10.44 | 2026-12-14T15:25:05Z | `cad5e61e38fbc229ddf075b086d1e1726fb9b18f` |
| v0.10.43 | 2026-12-14T03:39:30Z | `173a698b8597dd75c14f7e8b98516b54a33b42af` |
| v0.10.42 | 2026-12-13T20:09:05Z | `929059f380980ee733dcf44edc1784ac25eabab1` |
| v0.10.41 | 2026-12-13T12:33:29Z | `c1e063de69d0a0ba9beacbffcc51c09118ad7b55` |
| v0.10.40 | 2026-12-12T20:41:46Z | `529233546147571119dc28a5a8d733bc97ec0278` |
| v0.10.39 | 2026-12-12T14:38:24Z | `f9c2900b47b92396f80a0699621f4600508081cb` |
| v0.10.38 | 2026-12-12T11:50:35Z | `7da3bd2d08d70781dfbd00a60e9b11bbf62d72a` |
| v0.10.37 | 2026-12-12T08:06:55Z | `dcaf9671820ed2e981847752d8612d7cae80ee71` |

- Alle 10: `draft=false`, `prerelease=false`.
- Tag-Commit `3eaf9df9…`: Datum `2026-12-15T10:20:55Z`, Message
  `chore: release v0.10.46 (#10286)`, Tree `c7e4a26bd794104caa6609d793fac7bec43116b5`,
  `verification.verified=true, reason=valid` (Exit 0).
- Release-Assets v0.10.46 (`releases/tags/v0.10.46`, Exit 0, Auswahl mit Digest):
  `hyperframes-agent-plugin.json` (421 B),
  `hyperframes-agent-plugin.zip` (2351953 B, `sha256:fdf0157c…` lt. API-Digest),
  `hyperframes-lambda-handler.zip` (132524539 B, `sha256:5894efe3…`),
  `hyperframes-lambda-video-arm64.oci.tar` (396365312 B, `sha256:4ebea2ff…`),
  je plus `.sha256`-Begleitdatei. Voll-Digests sind per o. g. API-Pfad reproduzierbar.
- `CONTRIBUTING.md` Z. 215, 225 (Release-Prozess): „fixed versioning — every release bumps
  all packages to the same version“; bei Merge des Release-PRs „tags the merge commit,
  publishes every package to npm and creates the GitHub Release“.
- LICENSE unverändert Tag↔Pin: `license?ref=3eaf9df9…` → gleicher Blob
  `ae06b37e…`, `spdx_id=Apache-2.0` (Exit 0).
- Tree-Umfang: Tag-Tree 13451 Einträge, Pin-Tree 13452 Einträge (`truncated=false`, Exit 0).

### 6.2 Tag ↔ npm-Übereinstimmung

`npm view` (read-only, Exit 0, sofern nicht anders vermerkt):

- `hyperframes`: `version=0.10.46`, `dist-tags.latest=0.10.46`,
  `license=Apache-2.0`, `repository.url=git+https://github.com/heygen-com/hyperframes.git`,
  `homepage=https://hyperframes.heygen.com`, `bin.hyperframes=bin/hyperframes.mjs`;
  `dist.integrity=sha512-MckyJzFvTk4r31/O9+Uq3+yNmQAzLgqvEFimCzM8C/SnCeM3lNn29l5Xgt/aMj4Cwa0pUjfi4kV4tp9bU9xTuw==`,
  `dist.shasum=dd6a84bf4c988c1f5613cae6ae75ce7e6a0c1398`,
  `dist.tarball=https://registry.npmjs.org/hyperframes/-/hyperframes-0.10.46.tgz`.
  Kein `gitHead`-Feld in der Ausgabe.
- `@hyperframes/core|producer|player|sdk|studio|engine`: je `version=0.10.46`,
  gleiche `repository.url`, Tarball-URL + `sha512`-Integrity per `npm view` reproduzierbar
  (alle im Audit gelesen, Exit 0). **Kein** `license`-Wert in der Ausgabe (Feld fehlt, s. §4.2).
- **`@hyperframes/cli` existiert nicht auf npm** (`npm view @hyperframes/cli` → E404, Exit 1).
  Die CLI wird als unscoped Paket `hyperframes` ausgeliefert (s. `bin` oben);
  `@hyperframes/cli` ist nur der Monorepo-interne Paketname (`packages/cli/package.json`, Exit 0).
  **[Namensfalle für HF-02: `@hyperframes/cli@0.10.46` ist kein installierbares npm-Artefakt.]**
- Versionsstand in den `package.json` am **Pin**: Hauptpakete `0.10.46` – identisch zur
  npm-`latest`-Version, aber der Pin ist **12 Commits nach** dem Release-Tag
  (`compare v0.10.46...<pin>` → `status=ahead, ahead_by=12, behind_by=0`, Exit 0;
  Datei-Liste: überwiegend `*.test.ts`, wenige Src-Dateien in `packages/cli`, `packages/core`).
  **[FAKT:]** Der Pin entspricht daher **keinem** publizierten npm-Release-Artefakt;
  `0.10.46` auf npm entspricht dem Tag-Commit `3eaf9df9…`, nicht dem Pin.
- Release-Notes des Repos liegen zusätzlich als `releases/v<version>.md` im Tree
  (u. a. `v0.10.46.md`, 5329 Bytes; Verzeichnis-Listing Exit 0) – hohe Releasedichte
  (10 Releases 12.–15.12. s. o.).
- `npm view hyperframes versions`: endet auf `0.10.46` (Tail-Ausgabe, Exit 0).

## 7. Aktivitäten / Continuity-Risiko [FAKT + Interpretation getrennt]

Quellen: `gh api …/commits?sha=main&per_page=100` (Exit 0),
`gh api …/search/issues?q=…` mit `per_page=1` (Exit 0), Repo-API (Exit 0).

- **[FAKT]** Letzte 100 Commits auf `main` stammen aus
  `2026-12-13T15:02:04Z` bis `2026-12-15T21:14:52Z` (ca. 2,3 Tage) – extrem hohe Kadenz
  zum Auditzeitpunkt.
- **[FAKT]** Autorenverteilung dieser 100 Commits: `Miguel Ángel 82`, `WaterrrForever 6`,
  `James Russo 4`, `mintlify[bot] 3`, `maurild14 2`, je 1 × `Kevin Rajan`, `Scott Milner`,
  `Theo McCabe` (API-Rohwerte; Zählung per `group_by` im jq, Exit 0).
- **[FAKT]** `.github/CODEOWNERS`: Publish-Pfad bei 2 Personen (s. §5).
  Governance laut `CONTRIBUTING.md`: BDFL, HeyGen-Kernmaintainer mit Final-Say (s. §5).
- **[FAKT, Zahlen ohne Qualitätsurteil]** 2026-12-15T21:33Z: Repo-`open_issues_count=317`
  (GitHub-Zählung inkl. PRs), Search `type:issue state:open → total_count=100`,
  `type:pr state:open → total_count=214`. Die Summe der Suchwerte (314) weicht zeitversetzt
  vom Repo-Zähler ab (Suchindex-/Zeitversatz **[ANNAHME]** oder Schwankung während des Audits);
  keine Qualitätsableitung daraus.
- **[FAKT]** Repo-Alter zum Auditstichtag: erstellt 2026-03-10, auditiert 2026-12-15.
- **[Interpretation]** Belegbares Kontinuitätsrisiko: BDFL-Governance + 82/100-Autorenkonzentration
  in der Tagesstichprobe + 2-Personen-CODEOWNERS für den Publish-Pfad + sehr hohe
  Release-Kadenz (Patch-Releases im Stunden-Takt). Das ist ein **Verfügbarkeits-/Wartungsrisiko**,
  kein Sicherheits- oder Lizenzbefund. Gegenmaßnahme ist Pinning + eigener Spiegel/Hash (§8),
  nicht Vertrauen auf „latest“.

## 8. Empfehlung Pin-Strategie für HF-02 [Empfehlung]

1. **Primärpin = Release, nicht `main`:** Tag `v0.10.46` →
   Ziel-Commit `3eaf9df9fe76660a16ca1715b683817d8ee8c83e` (lightweight Tag: SHA mitschreiben),
   Tree `c7e4a26bd794104caa6609d793fac7bec43116b5`. Zu diesem Commit existieren deckungsgleiche
   npm-Artefakte `0.10.46` (`hyperframes` + `@hyperframes/*` außer `@hyperframes/cli`, s. §6.2).
2. **Nur wenn die 12 Post-Release-Commits gezielt gebraucht werden:** Pin
   `a8f4367677039bba860f8a01b99f10af356b3a24` (Tree `449c3e69904d7770043d4a232d05c7c16a21784e`)
   exakt festschreiben und aus Quelle bauen. **Nicht** behaupten, npm `0.10.46` sei äquivalent.
   Reproduzierbarkeit des Source-Builds ist HF-02-Nachweis, nicht Cell-A-Gegenstand.
3. **Zu hashende Artefakte (HF-02-Checkliste):**
   - Root-`LICENSE` SHA256 `4259155f…636b8` (Tag und Pin identisch, Blob `ae06b37e…`)
   - Commit-SHA + Tree-SHA (Tag-Ziel bzw. Pin) + `verification.verified/reason` lt. API
   - Je npm-Paket: Name, exakte Version `0.10.46`, `dist.tarball`-URL,
     `dist.integrity` (sha512), `dist.shasum` (sha1) – Werte per `npm view` festhalten,
     Lockfile-Einträge erzeugen und einfrieren
   - Falls Release-Assets genutzt werden: Asset-Name, Größe, `digest` (`sha256:…`)
     und Begleit-`.sha256`-Datei (s. §6.1)
   - Falls vendored: SHA256 des tatsächlich übernommenen Verzeichnis-/Archivbaums
     **plus** Inventur der enthaltenen Dritt-Lizenztexte (§4.3), insbesondere GSAP/Pfade
4. **Verboten als Pin:** `main`, `latest`, `npx hyperframes` ohne exakte Version,
   `@hyperframes/cli` als npm-Name (existiert nicht, s. §6.2).
5. **Eigenen Spiegel** des gepinnten Stands (Tag oder Pin) inkl. LICENSE/CREDITS im
   UGC-OS-Verantwortungsbereich vorhalten – Schutz gegen Tag-Verschiebung, Release-Kadenz
   und BDFL-Konzentration (§7). Spiegelung selbst ist keine HF-01-A-Aktion.

## 9. Teil-Urteil

### PASS-WITH-CONDITIONS

Begründung: Identität, Pin-Commit (existiert, auf `main`, GitHub-verifiziert `valid`),
Root-Lizenz (Apache-2.0, SHA256 s. §4.1) und Release-Struktur sind belegt reproduzierbar.
**BLOCK-Kriterien sind in Cell A nicht eingetreten** (keine falsche Identität, keine
abweichende Root-Lizenz, keine ungeprüfte Kostenannahme für das Repo-Audit selbst).
Die folgenden Bedingungen sind vor bzw. in HF-02 zu erfüllen; bei Nichterfüllung
kippt das Urteil für die jeweilige Übernahme auf BLOCK:

- **C1 (Pin-Disziplin):** Entweder Release-Pin `v0.10.46`/`3eaf9df9…` mit npm-`0.10.46`-Artefakten
  oder Source-Pin `a8f43676…` mit eigener Build-/Hash-Evidenz. Kein Floating-Pin (§6.2, §8).
- **C2 (Lizenz-Mitführung):** Root-`LICENSE`-Volltext (SHA256 §4.1) explizit mitführen;
  nicht auf fehlende `license`-Felder der Einzelpakete vertrauen. Tarball-Inhalt auf
  LICENSE/NOTICE prüfen, bevor Artefakte redistribuiert werden (§4.2).
- **C3 (Drittrechte):** Pro übernommenem Artefakt Dritt-Inventur. Insbesondere GSAP
  (Standard License, nicht OSI), Fonts (OFL), MPL-2.0, CC-BY-4.0-Modell, ODbL/CC-BY-Karte,
  „Origin to be confirmed“-Assets und Skills/Community-Inhalte sind gesondert freizugeben
  oder auszuschließen (§4.3).
- **C4 (Skills/Beacon):** `skills/*/SKILL.md` enthalten Anweisungen zu Usage-Beacon
  (`npx hyperframes events …`, in Cell A nur gelesen, **nicht ausgeführt**).
  Ausführung/Übernahme von Skills erst nach HF-02-Sicherheitsreview (§4.3).
- **C5 (Kontinuität/Versorgung):** BDFL + Autor-Konzentration + Stunden-Kadenz (§7) →
  eigener Spiegel + Hash-Pinning; kein Vertrauen auf zukünftige `main`/`latest`-Stände.
- **C6 (Fremdkosten):** Repo-Zugriff/`npm view` war kostenfrei. Studio-/Cloud-Dienste und
  deren Tarife wurden nicht geprüft → Nutzung solcher Dienste bleibt **BLOCK**, bis Kosten
  als frei bzw. separat freigegeben belegt sind (§4.1).

## 10. Ausgeführte Kommandos (Auswahl, reproduzierbar) & Exit-Codes

Alle Kommandos read-only. `EXIT` = Exit-Code des (ggf. letzten Pipeline-)Kommandos wie ausgeführt.
GitHub-Token wurde nie ausgegeben.

| # | Kommando (Kern) | Exit | Ergebnis |
|---|---|---|---|
| 1 | `git -C /tmp/opencode/hf01-hyperframes rev-parse HEAD` / `branch --show-current` / `log -1` | 0 | Basis-SHA, Branch `audit/hf-01-hyperframes-security` |
| 2 | `git -C … grep -i -n hyperframes HEAD` | 1 | Keine Treffer (erwartet) |
| 3 | `gh repo view heygen-com/hyperframes --json …` | 0 | §1-Felder |
| 4 | `gh api repos/heygen-com/hyperframes --jq …` | 0 | §1-Felder |
| 5 | `gh api orgs/heygen-com --jq …` | 0 | §1/§2 Org |
| 6 | `gh api …/branches/main`, `…/commits/<pin>`, `…/commits/<pin>/branches-where-head`, `…/compare/<pin>...main` | 0 | §3, Drift `identical` |
| 7 | `curl -fsSL raw…/<pin>/LICENSE -o <tmp>` + `sha256sum` + `wc -c` | 0 | SHA256 §4.1, 10763 Bytes |
| 8 | `gh api …/license?ref=<pin>`; `…/contents/LICENSE?ref=<pin>`; `…/contents/NOTICE?ref=<pin>` | 0 / 0 / 404 | Apache-2.0, Blob-SHA; NOTICE fehlt |
| 9 | `gh api …/git/trees/449c3e69…?recursive=1` (Filter LICENSE/package.json/skills) | 0 | 13452 Einträge, §4.2/§4.3 |
| 10 | Raw-Fetches: `package.json`×18, `SECURITY.md`, `README.md`, `CREDITS.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SKILL.md`-Stichproben, Dritt-Lizenzköpfe | 0 | §2, §4, §5 |
| 11 | `gh api …/contents/{SECURITY,SUPPORT,GOVERNANCE,CONTRIBUTING}.md?ref=<pin>`, `…/contents/.github/CODEOWNERS?ref=<pin>` | 0 / 404 / 404 / 0 / 0 | §5 |
| 12 | `gh api …/releases?per_page=10`, `…/tags?per_page=15`, `…/releases/latest`, `…/releases/tags/v0.10.46`, `…/git/ref/tags/v0.10.46`, `…/compare/v0.10.46...<pin>` | 0 | §6.1 (Erstversuch Releases mit jq-Fehler Exit 1, korrigiert wiederholt Exit 0) |
| 13 | `npm view hyperframes …`, `npm view @hyperframes/{core,producer,player,sdk,studio,engine} …` | 0 | §6.2 |
| 14 | `npm view @hyperframes/cli version` | 1 (E404) | Paket existiert nicht auf npm (§6.2) |
| 15 | `gh api …/commits?sha=main&per_page=100` (Datums-/Autorenauswertung); `search/issues?q=…type:issue/pr` | 0 | §7 |
| 16 | `curl -fsSIL https://hyperframes.studio` / `https://hyperframes.heygen.com/` / `https://www.heygen.com` | 0 (je 200) | §2 |
| 17 | Wiederholter Drift-Check 21:35:20Z: `branches/main` + `compare` + Repo-API | 0 | `identical`, §3.1 |

Anmerkungen zu Negativ-/Fehlerfällen (ehrlich dokumentiert, nicht als Erfolg verkauft):

- Lokales `jq` nicht vorhanden (`jq: command not found`, Exit 127) bei einem Erstversuch;
  danach `gh --jq` bzw. Python verwendet (Exit 0). Kein Einfluss auf Befunde.
- Zwei `gh repo view`-Aufrufe mit falsch geschriebenem JSON-Feld (`namingx`) → Exit 1
  („Unknown JSON field“); danach mit gültigen Feldern wiederholt (Exit 0, §2).
- Erster Releases-`jq`-Ausdruck fehlerhaft (`html_url/0`, Exit 1); korrigiert (Exit 0, §6.1).
- Keine Installation, kein Upstream-Clone, keine Ausführung von Upstream-Code in dieser Zelle.

## 11. Offene Punkte / Restrisiken

1. Tarball-Inhalt (LICENSE-Datei enthalten?) für `@hyperframes/*` und `hyperframes` – HF-02.
2. Per-Skill-Lizenzherkunft in `skills/` und `skills/community/` – keine eigenen LICENSE-Dateien gefunden (§4.3).
3. GSAP-Standard-License und Registry-Drittrechte pro Block – Commit-/Freigabeentscheidung in HF-02 (§4.3, C3).
4. Unabhängige Prüfung der Commit-Signatur gegen einen Schlüssel neben GitHubs `verified=valid` (§3).
5. Kosten/Tarife externer Studio-/Cloud-Dienste unbekannt → BLOCK für deren Nutzung (C6).
6. Ursache der `pushed_at`-Aktualisierungen bei unverändertem `main` ungeklärt; durch SHA-Pinning neutralisiert (§3.1).
7. Such-Zähler (`type:issue=100`) vs. Repo-Zähler (317 inkl. PRs) zeitversetzt; nur als Zahl berichtet (§7).
8. HF-02 muss die 12 Commits Pin↔Tag inhaltlich bewerten, falls der Source-Pin statt des Release-Pins gewählt wird (§6.2).

## 12. Scope-Einhaltung dieser Zelle

- Erstellte/geänderte Datei im Worktree: **ausschließlich** diese Datei
  (`docs/audit/hf-01/cell-a-upstream-license.md`).
- Haupt-Checkout nicht verändert. Kein Commit/Push/Merge/Deploy.
- Temporäre LICENSE-Kopie diente nur der SHA256-Berechnung und wird nach der
  Ablage entfernt (Hash oben ist das reproduzierbare Ergebnis).
