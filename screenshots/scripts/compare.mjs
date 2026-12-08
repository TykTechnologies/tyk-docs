#!/usr/bin/env node
// Compares new captures in screenshots/.out/ with the images in img/.
//
//   node scripts/compare.mjs            report only
//   node scripts/compare.mjs --write    copy changed images into img/ and
//                                       set "version" in the manifest
//   --threshold=0                       fraction of pixels that must differ
//                                       before an image counts as changed
//   --summary=path.md                   write a Markdown summary (for PR bodies)
//
// Exit code 1 if an "auto" manifest entry produced no capture.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import YAML from 'yaml';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const outDir = path.resolve(here, '..', '.out');
const manifestPath = path.resolve(here, '..', 'manifest.yaml');

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  }),
);
// Captures are deterministic, so any differing pixel is a real change.
const threshold = Number(args.threshold ?? 0);
const componentFilter = typeof args.component === 'string' ? args.component : null;
// Per-component product label, version variable and manifest key. Dashboard is the default.
const COMPONENTS = {
  'developer-portal': { label: 'Tyk Developer Portal', env: 'TYK_PORTAL_VERSION', key: 'portal_version' },
  'ai-studio': { label: 'Tyk AI Studio', env: 'AI_STUDIO_VERSION', key: 'ai_studio_version' },
  // Tyk Cloud has no version number. The manifest records the capture date.
  'tyk-cloud': { label: 'Tyk Cloud', env: 'TYK_CLOUD_CAPTURED', key: 'cloud_captured' },
};
const comp = COMPONENTS[componentFilter] ?? { label: 'Tyk Dashboard', env: 'TYK_PRODUCT_VERSION', key: 'version' };
const version =
  process.env[comp.env] ??
  (componentFilter === 'tyk-cloud' ? new Date().toISOString().slice(0, 10) : process.env.TYK_PRODUCT_VERSION ?? 'local');

function listPngs(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.png')).map((f) => f.split(path.sep).join('/'));
}

function diffRatio(a, b) {
  const A = PNG.sync.read(fs.readFileSync(a));
  const B = PNG.sync.read(fs.readFileSync(b));
  if (A.width !== B.width || A.height !== B.height) return 1;
  const n = pixelmatch(A.data, B.data, null, A.width, A.height, { threshold: 0.1 });
  return n / (A.width * A.height);
}

const manifest = YAML.parseDocument(fs.readFileSync(manifestPath, 'utf8'));
const entries = manifest.get('images').items;
const byImage = new Map(entries.map((e) => [e.get('image'), e]));

const results = [];
for (const rel of listPngs(outDir)) {
  const image = 'img/' + rel;
  const target = path.join(root, image);
  const status = !fs.existsSync(target) ? 'new' : diffRatio(path.join(outDir, rel), target) > threshold ? 'changed' : 'same';
  const entry = byImage.get(image);
  results.push({ image, status, inManifest: !!entry });
  if (args.write && status !== 'same') {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(outDir, rel), target);
  }
}

const captured = new Set(results.map((r) => r.image));
const activeComponents = componentFilter
  ? new Set([componentFilter])
  : new Set(results.map((r) => byImage.get(r.image)?.get('component')).filter(Boolean));
if (!activeComponents.size) activeComponents.add('dashboard');

const missing = entries
  .filter((e) => e.get('source') === 'auto' && activeComponents.has(e.get('component')) && !captured.has(e.get('image')))
  .map((e) => e.get('image'));

if (args.write) {
  // Change only the version line. Writing the parsed document back would
  // reformat the whole file and show a diff even when nothing changed.
  const text = fs.readFileSync(manifestPath, 'utf8');
  const line = new RegExp(`^${comp.key}:.*$`, 'm');
  const updated = line.test(text)
    ? text.replace(line, `${comp.key}: ${version}`)
    : text.replace(/^images:/m, `${comp.key}: ${version}\nimages:`);
  if (updated !== text) fs.writeFileSync(manifestPath, updated);
}

const lines = [];
const changed = results.filter((r) => r.status !== 'same');
lines.push(`Screenshots captured from **${comp.label} ${version}**: ${results.length} captured, ${changed.length} new or changed.`, '');
if (changed.length) {
  lines.push('| Image | Status |', '|---|---|');
  for (const r of changed) lines.push(`| \`${r.image}\` | ${r.status}${r.inManifest ? '' : ' (not in manifest)'} |`);
  lines.push('');
}
if (missing.length) {
  lines.push('**These manifest entries produced no capture. Check their scripts:**', '');
  for (const m of missing) lines.push(`- \`${m}\``);
}
const summary = lines.join('\n');
console.log(summary);
if (args.summary) fs.writeFileSync(args.summary, summary + '\n');
process.exit(missing.length ? 1 : 0);
