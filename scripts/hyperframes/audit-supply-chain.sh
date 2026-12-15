#!/usr/bin/env bash
set -euo pipefail
umask 077
out="$PWD/hf-audit-output"
mkdir -p "$out"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
export npm_config_ignore_scripts=true npm_config_registry=https://registry.npmjs.org npm_config_fund=false
unset NODE_AUTH_TOKEN NPM_TOKEN
node --version > "$out/node-version.txt"
npm --version > "$out/npm-version.txt"
date -u +%FT%TZ > "$out/audit-time.txt"
npm view @hyperframes/cli@0.10.46 --json > "$out/registry.json"
npm pack @hyperframes/cli@0.10.46 --ignore-scripts --json > "$out/pack.json"
node --input-type=module - "$out" <<'JS'
import fs from 'node:fs';
import crypto from 'node:crypto';
const out=process.argv[2];
const m=JSON.parse(fs.readFileSync(out+'/registry.json'));
const [p]=JSON.parse(fs.readFileSync(out+'/pack.json'));
if(m.name!=='@hyperframes/cli'||m.version!=='0.10.46'||!m.dist?.integrity?.startsWith('sha512-')) throw Error('Invalid registry metadata');
if(!/^hyperframes-cli-0\.10\.46\.tgz$/.test(p.filename)) throw Error('Unexpected filename');
const actual='sha512-'+crypto.createHash('sha512').update(fs.readFileSync(p.filename)).digest('base64');
if(actual!==m.dist.integrity) throw Error('Integrity mismatch');
fs.writeFileSync(out+'/integrity.json',JSON.stringify({actual,registry:m.dist.integrity,sourceCommitExpected:'3eaf9df9fe76660a16ca1715b683817d8ee8c83e',sourceEquivalenceVerified:false},null,2));
JS
printf '%s\n' '{"name":"hf-audit","version":"1.0.0","private":true,"dependencies":{"@hyperframes/cli":"0.10.46"}}' > package.json
npm install --package-lock-only --ignore-scripts --no-audit
cp package-lock.json "$out/"
npm sbom --package-lock-only --sbom-format cyclonedx > "$out/sbom.cdx.json"
npm sbom --package-lock-only --sbom-format spdx > "$out/sbom.spdx.json"
node "$GITHUB_WORKSPACE/scripts/hyperframes/audit-inventory.mjs" "$out"
set +e
npm audit --json --audit-level=high > "$out/npm-audit.json"
audit_rc=$?
set -e
printf '%s\n' "$audit_rc" > "$out/npm-audit-exit.txt"
node --input-type=module - "$out" "$audit_rc" <<'JS'
import fs from 'node:fs';
const out=process.argv[2],rc=Number(process.argv[3]);
const a=JSON.parse(fs.readFileSync(out+'/npm-audit.json'));
if(a.error||!a.metadata?.vulnerabilities||rc!==0||a.metadata.vulnerabilities.high||a.metadata.vulnerabilities.critical) throw Error('Audit blocked or incomplete');
JS
printf '%s\n' 'PARTIAL: npm evidence only; OSV and license inventory collected; human license review, bundled/native artifacts and source equivalence remain.' > "$out/status.txt"
