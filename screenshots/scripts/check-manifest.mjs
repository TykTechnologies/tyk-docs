#!/usr/bin/env node
// PR check: every image in a covered folder must have a manifest entry, and
// every manifest entry must point to an image that exists. With --base, every
// image that the branch adds or changes under img/, in any folder, must have an
// entry too.
//
//   node scripts/check-manifest.mjs [--base origin/main]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const manifest = YAML.parse(fs.readFileSync(path.resolve(here, '..', 'manifest.yaml'), 'utf8'));

// Folders whose images are tracked. Grow this list as pages move to automation.
const COVERED = [
  'img/dashboard/users',
  'img/portal/menus',
  'img/portal/email',
  'img/portal/consumer',
  'img/portal/pages',
  'img/portal/reset-password',
  'img/portal/setup-email',
  'img/portal/themes',
  'img/portal/organisations',
  'img/portal/catalog',
  'img/portal/operator',
  'img/portal/webhooks',
  'img/portal/doc-only',
  'img/portal/dcr',
  'img/portal/custom-attributes',
  'img/portal/sso',
  'img/portal/custom-credentials',
  'img/portal/rate-limit-keys',
  'img/portal/api-owner',
  'img/portal/approve-requests',
  'img/portal/streams-webhooks',
  'img/portal/getting-started',
  'img/dashboard/middleware',
  'img/dashboard/classic-api',
  'img/dashboard/keys',
  'img/dashboard/policies',
  'img/dashboard/import',
  'img/dashboard/user-groups',
  'img/dashboard/plugins',
  'img/dashboard/soap-to-rest',
  'img/dashboard/caching',
  'img/dashboard/sharding',
  'img/dashboard/dashboard-analytics',
  'img/dashboard/webhooks',
  'img/dashboard/data-graphs',
  'img/dashboard/opa',
  'img/dashboard/graphql-api',
  'img/dashboard/streams',
  'img/dashboard/navigation',
  'img/dashboard/getting-started',
  'img/dashboard/jwt',
  'img/dashboard/mcp',
  'img/dashboard/certificate-details',
  'img/ai-studio',
  'img/tyk-cloud',
];
const SOURCES = new Set(['auto', 'manual', 'diagram']);

const errors = [];
if (!/^v\d+\.\d+\.\d+$/.test(manifest.version ?? '')) errors.push(`version must be a Dashboard image tag such as v5.16.0, not "${manifest.version}"`);
for (const key of ['portal_version', 'ai_studio_version']) {
  if (key in manifest && !/^v\d+\.\d+\.\d+$/.test(manifest[key] ?? '')) errors.push(`${key} must be an image tag such as v1.20.1, not "${manifest[key]}"`);
}
const listed = new Set();
for (const e of manifest.images ?? []) {
  listed.add(e.image);
  if (!SOURCES.has(e.source)) errors.push(`${e.image}: unknown source "${e.source}"`);
  if (!fs.existsSync(path.join(root, e.image))) errors.push(`${e.image}: listed in manifest but the file does not exist`);
  if (e.source === 'auto' && !fs.existsSync(path.resolve(here, '..', e.script ?? ''))) errors.push(`${e.image}: script ${e.script} not found`);
  for (const p of e.pages ?? []) if (!fs.existsSync(path.join(root, p))) errors.push(`${e.image}: page ${p} not found`);
}
for (const dir of COVERED) {
  const abs = path.join(root, dir);
  if (!fs.existsSync(abs)) continue;
  for (const f of fs.readdirSync(abs, { recursive: true })) {
    const rel = `${dir}/${f.split(path.sep).join('/')}`;
    if (/\.(png|jpe?g|gif|webp)$/i.test(rel) && !listed.has(rel)) errors.push(`${rel}: not in screenshots/manifest.yaml`);
  }
}

const baseIdx = process.argv.indexOf('--base');
if (baseIdx !== -1) {
  const base = process.argv[baseIdx + 1];
  if (!base) {
    errors.push('--base needs a git ref, for example origin/main');
  } else {
    // --no-renames reports a renamed image as added.
    const diff = execFileSync('git', ['diff', '--name-status', '--no-renames', '--diff-filter=AM', `${base}...HEAD`, '--', 'img'], { cwd: root, encoding: 'utf8' });
    for (const line of diff.split('\n')) {
      const [status, rel] = line.split('\t');
      if (!/\.(png|jpe?g|gif|webp)$/i.test(rel ?? '') || listed.has(rel) || errors.includes(`${rel}: not in screenshots/manifest.yaml`)) continue;
      errors.push(
        status === 'A'
          ? `${rel}: added by this branch but not in screenshots/manifest.yaml`
          : `${rel}: changed by this branch but not in screenshots/manifest.yaml. Older docs versions link to this file, so restore it and add a new image instead`,
      );
    }
  }
}

if (errors.length) {
  console.error('Screenshot manifest check failed:\n' + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}
console.log(`Screenshot manifest OK (${listed.size} images).`);
