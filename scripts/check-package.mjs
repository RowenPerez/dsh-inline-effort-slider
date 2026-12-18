import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const fail = (message) => { throw new Error(message); };

if (pkg.name !== 'dsh-inline-effort-slider') fail('unexpected package name');
if (!pkg.dsh || !pkg.dsh.bundle || pkg.dsh.bundle.patch !== './cordis.patch.yml') fail('missing dsh.bundle manifest');
if (!pkg.dsh.client || pkg.dsh.client.platform !== 'web') fail('missing dsh.client manifest');
if (pkg.exports['./client'] !== './client.js') fail('missing client export');
if (!pkg.engines || typeof pkg.engines.dsh !== 'string') fail('missing engines.dsh');

const required = [
  'index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'LICENSE',
  'locale/en.json', 'locale/zh.json', 'README.md', 'README.zh.md',
  'screenshots.json', 'assets/screenshot-1.png',
];
for (const rel of required) {
  if (!existsSync(resolve(root, rel))) fail(`missing packaged file: ${rel}`);
}
for (const locale of ['en', 'zh']) {
  const data = JSON.parse(readFileSync(resolve(root, `locale/${locale}.json`), 'utf8'));
  if (!data.meta || !data.meta.title || !data.meta.description) fail(`incomplete locale: ${locale}`);
}
const patch = readFileSync(resolve(root, 'cordis.patch.yml'), 'utf8');
if (!patch.includes('id: inline-effort-slider') || !patch.includes('name: dsh-inline-effort-slider')) fail('unexpected patch');
console.log('package check passed');
