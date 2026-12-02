import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, mkdir, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import yazl from 'yazl';
import { installWeb, prepareWeb, validateManifest, safeEntry, entryPage, ENTRY_SERVICE_WORKER } from './install-tessera-web.mjs';

const meta = {schemaVersion: 1, tag: 'v0.2.2', sourceSha: 'a'.repeat(40), basePath: '/tessera/app/v0.2.2/'};
const support = {schemaVersion: 1, plugins: {'tools.calculator': {state: 'available'}, 'tools.screenshot': {state: 'localCompanionRequired'}},
  operations: {'calc.evaluate': {state: 'available'}}, features: {}, capabilities: {}};
const makeManifest = bytes => ({...meta, assetName: 'Tessera-0.2.2-web.zip', sha256: createHash('sha256').update(bytes).digest('hex')});
const files = {'index.html': `<base href="${meta.basePath}">`, 'main.dart.js': 'app', 'flutter_bootstrap.js': 'boot',
  'assets/FontManifest.json': '[]', 'assets/assets/web_support.json': JSON.stringify(support), 'tessera-build.json': JSON.stringify(meta)};
async function zip(entries) {
  const archive = new yazl.ZipFile();
  const chunks = [];
  const done = new Promise((resolve, reject) => {
    archive.outputStream.on('data', data => chunks.push(data));
    archive.outputStream.on('end', () => resolve(Buffer.concat(chunks)));
    archive.outputStream.on('error', reject);
  });
  for (const [name, content] of Object.entries(entries)) archive.addBuffer(Buffer.from(content), name);
  archive.end();
  return done;
}
test('两步安装：准备阶段写出可用性真源；合入阶段生成版本目录与稳定入口', async () => {
  const work = await mkdtemp(join(tmpdir(), 'tessera-prepare-'));
  const dist = join(work, 'dist');
  const stage = join(work, 'stage');
  const availabilityOut = join(work, 'availability.json');
  const bytes = await zip(files);
  try {
    const availability = await prepareWeb({stage, manifest: makeManifest(bytes), bytes, availabilityOut});
    assert.equal(availability.tag, 'v0.2.2');
    assert.deepEqual(availability.plugins, support.plugins);
    assert.deepEqual(JSON.parse(await readFile(availabilityOut, 'utf8')).operations, support.operations);
    await access(join(stage, 'ready', 'main.dart.js'));

    await mkdir(join(dist, 'tessera'), {recursive: true});
    await installWeb({dist, manifest: makeManifest(bytes), stage});
    assert.equal(await readFile(join(dist, meta.basePath, 'main.dart.js'), 'utf8'), 'app');
    assert.equal(await readFile(join(dist, meta.basePath, 'assets/assets/web_support.json'), 'utf8'), JSON.stringify(support));
    const entry = await readFile(join(dist, 'tessera/app/index.html'), 'utf8');
    assert.match(entry, /location\.hash/);
    assert.match(entry, /entry-sw\.js/);
    assert.match(entry, /tessera-release\.json/);
    assert.match(entry, /<h1/);
    assert.match(entry, /name="description"/);
    assert.match(await readFile(join(dist, 'tessera/app/entry-sw.js'), 'utf8'), /tessera-entry-v1/);
    assert.equal(JSON.parse(await readFile(join(dist, 'tessera/app/tessera-release.json'), 'utf8')).tag, 'v0.2.2');
  } finally { await rm(work, {recursive: true, force: true}); }
});
test('一步式安装仍然可用；hash 或版本不符拒绝', async () => {
  const dist = await mkdtemp(join(tmpdir(), 'tessera-install-'));
  const bytes = await zip(files);
  try {
    await mkdir(join(dist, 'tessera'), {recursive: true});
    await installWeb({dist, manifest: makeManifest(bytes), bytes});
    assert.equal(await readFile(join(dist, meta.basePath, 'main.dart.js'), 'utf8'), 'app');
    assert.match(await readFile(join(dist, 'tessera/app/index.html'), 'utf8'), /location\.hash/);
    await assert.rejects(installWeb({dist, manifest: {...makeManifest(bytes), sha256: '0'.repeat(64)}, bytes}), /校验/);
    await assert.rejects(installWeb({dist, manifest: {...makeManifest(bytes), sourceSha: 'c'.repeat(40)}, bytes}), /元信息/);
    assert.equal(await readFile(join(dist, meta.basePath, 'main.dart.js'), 'utf8'), 'app');
  } finally { await rm(dist, {recursive: true, force: true}); }
});
test('拒绝任意来源、穿越、盘符、反斜杠和符号链接', () => {
  assert.throws(() => validateManifest({...meta, assetName: 'x.zip', sha256: '0'.repeat(64)}));
  for (const name of ['../a', '/a', 'C:/a', 'a\\b', 'a/../b', 'a/.. /b', 'a//b', 'a./b']) assert.throws(() => safeEntry(name, 0));
  assert.throws(() => safeEntry('link', 0o120777 << 16));
});
test('缺启动资源或能力真源的候选不替换现有版本', async () => {
  const work = await mkdtemp(join(tmpdir(), 'tessera-incomplete-'));
  const dist = join(work, 'dist');
  try {
    await mkdir(join(dist, 'tessera'), {recursive: true});
    const noBoot = await zip({'index.html': `<base href="${meta.basePath}">`, 'tessera-build.json': JSON.stringify(meta)});
    await assert.rejects(installWeb({dist, manifest: makeManifest(noBoot), bytes: noBoot}));
    const {['assets/assets/web_support.json']: _, ...rest} = files;
    const noSupport = await zip(rest);
    await assert.rejects(installWeb({dist, manifest: makeManifest(noSupport), bytes: noSupport}), /能力真源/);
    await assert.rejects(readFile(join(dist, meta.basePath, 'index.html')));
  } finally { await rm(work, {recursive: true, force: true}); }
});
test('入口缓存脚本只拦入口页与版本清单，入口页离线退到已知版本', () => {
  assert.match(ENTRY_SERVICE_WORKER, /tessera-entry-v1/);
  assert.match(ENTRY_SERVICE_WORKER, /if \(!isPage && !isManifest\) return;/);
  assert.doesNotMatch(ENTRY_SERVICE_WORKER, /cache\.addAll\(RESOURCES|flutter-app-cache/);
  const page = entryPage(meta);
  assert.match(page, /serviceWorker\.register\('entry-sw\.js'/);
  assert.match(page, /fetch\('tessera-release\.json'/);
  assert.match(page, /\/tessera\/app\/v0\.2\.2\//);
  assert.match(page, /name="robots" content="noindex"/);
});
