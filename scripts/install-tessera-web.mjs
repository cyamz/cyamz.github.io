// 校验并合并已发布 Flutter 产物；禁止从任意 URL 下载或越界解包。
//
// 稳定入口 `/tessera/app/` 由本脚本生成：一张入口页 + 一份入口缓存脚本
// （entry-sw.js，作用域 /tessera/app/）。已安装的 PWA 从这里启动，永远
// 跳到清单指向的版本，断网时用缓存的入口页与清单照样能跳——版本目录里的
// 应用由它自带的 service worker 负责离线。入口脚本只缓存这两样，其余请求
// 原样放行。
import yauzl from 'yauzl';
import { createHash } from 'node:crypto';
import { access, mkdir, mkdtemp, readFile, writeFile, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve, join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export function validateManifest(m) {
  if (m?.schemaVersion !== 1 || !/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(m.tag) ||
      !/^[a-f0-9]{40}$/.test(m.sourceSha) || !/^[a-f0-9]{64}$/.test(m.sha256) ||
      m.assetName !== `Tessera-${m.tag.slice(1)}-web.zip` || m.basePath !== `/tessera/app/${m.tag}/`) throw new Error('Web 发布清单格式无效');
  return m;
}
export function safeEntry(name, externalAttributes) {
  const mode = (externalAttributes >>> 16) & 0xf000;
  if (!name || name.includes('\\') || name.startsWith('/') || name.includes(':') ||
      name.replace(/\/$/, '').split('/').some(p => !p || p === '..' || p === '.' || /[. ]$/.test(p)) || /[\x00-\x1f]/.test(name) ||
      (mode !== 0 && mode !== 0x8000 && mode !== 0x4000)) throw new Error(`不安全 ZIP 条目：${name}`);
  return name;
}
async function extract(bytes, dir) {
  const zip = await new Promise((yes, no) => yauzl.fromBuffer(bytes, {lazyEntries: true, strictFileNames: true}, (e, z) => e ? no(e) : yes(z)));
  await new Promise((yes, no) => {
    let count = 0, total = 0;
    const names = new Set();
    const fail = error => { zip.close(); no(error); };
    zip.on('error', fail);
    zip.on('end', yes);
    zip.on('entry', async entry => {
      try {
        const name = safeEntry(entry.fileName, entry.externalFileAttributes);
        const key = name.toLowerCase().replace(/\/$/, '');
        if (++count > 20000 || names.has(key) || (total += entry.uncompressedSize) > 512 * 1024 * 1024) throw new Error('ZIP 条目重复或超出解包预算');
        names.add(key);
        const target = resolve(dir, name);
        if (!target.startsWith(resolve(dir) + sep)) throw new Error('ZIP 路径越界');
        if (name.endsWith('/')) await mkdir(target, {recursive: true});
        else {
          await mkdir(dirname(target), {recursive: true});
          const stream = await new Promise((yes, no) => zip.openReadStream(entry, (e, s) => e ? no(e) : yes(s)));
          const chunks = [];
          let length = 0;
          for await (const chunk of stream) {
            if ((length += chunk.length) > entry.uncompressedSize) throw new Error('ZIP 实际大小超出声明');
            chunks.push(chunk);
          }
          await writeFile(target, Buffer.concat(chunks), {flag: 'wx'});
        }
        zip.readEntry();
      } catch (error) { fail(error); }
    });
    zip.readEntry();
  });
}

// 入口缓存脚本：只缓存入口页与版本清单，在线优先、失败回缓存；其余请求
// 原样放行。缓存名带本应用前缀，不碰官网其他应用的任何缓存。
export const ENTRY_SERVICE_WORKER = `// Tessera 稳定入口的离线启动缓存（由官网构建生成，请勿手改）。
const CACHE = 'tessera-entry-v1';
const PAGE = './index.html';
const MANIFEST = './tessera-release.json';
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([PAGE, MANIFEST]).catch(() => undefined)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => { event.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const base = new URL('.', self.location).pathname;
  const isPage = url.pathname === base || url.pathname === base + 'index.html';
  const isManifest = url.pathname === base + 'tessera-release.json';
  if (!isPage && !isManifest) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = isPage ? PAGE : MANIFEST;
    // 网络优先但限时 4 秒：离线时 fetch 立刻落空回缓存；弱网或被劫持的网络下
    // fetch 挂起也不让离线启动干等（旧浏览器没有 AbortSignal.timeout 就不限时）。
    try {
      const response = await fetch(request, typeof AbortSignal.timeout === 'function' ? { signal: AbortSignal.timeout(4000) } : {});
      if (response.ok) cache.put(key, response.clone());
      return response;
    } catch (error) {
      const cached = await cache.match(key);
      if (cached) return cached;
      throw error;
    }
  })());
});
`;

// 入口页：读版本清单 → 跳到当前版本（保留查询参数与 hash）；拿不到清单
// 时退到安装时已知的版本并给出可点的链接。
export function entryPage(manifest) {
  const base = JSON.stringify(manifest.basePath);
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tessera 在线版</title><meta name="description" content="Tessera 在线版入口：跳转到当前发布的网页版。"><meta name="robots" content="noindex"><link rel="canonical" href="/tessera/app/"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b11;color:#f3f3fa;font:16px/1.7 system-ui,sans-serif}main{padding:32px;max-width:460px}h1{font-size:22px;margin:0 0 12px}a{color:#8e7dff}</style></head><body><main><h1>Tessera 在线版</h1><p id="status" role="status">正在进入…</p><p><a id="enter" href="${manifest.basePath}">进入在线版</a></p></main><script>(function(){var base=${base};var status=document.getElementById('status');var enter=document.getElementById('enter');function go(target){location.replace(target+location.search+location.hash);}if('serviceWorker' in navigator){navigator.serviceWorker.register('entry-sw.js',{scope:'./'}).catch(function(){});}fetch('tessera-release.json',{cache:'no-store'}).then(function(r){return r.ok?r.json():Promise.reject(new Error('http '+r.status));}).then(function(m){if(m&&typeof m.basePath==='string'&&m.basePath.indexOf('/tessera/app/')===0){go(m.basePath);}throw new Error('bad manifest');}).catch(function(){if(status){status.textContent='暂时拿不到版本信息（可能离线）。可点下方进入上次已知的版本。';}enter.textContent='进入在线版（'+base+'）';});})();</script></body></html>`;
}

// 第一步（构建前）：下载校验并解包到暂存目录，读出包内的能力真源
// （assets/assets/web_support.json，应用自己的 Web 能力分类），写成
// 构建可读的可用性文件——落地页只为当前钉住版本真正开放的工具生成。
// 暂存目录放在 dist 之外，避免被 astro build 清空。
export async function prepareWeb({stage, manifest, bytes, availabilityOut}) {
  validateManifest(manifest);
  if (bytes.length > 256 * 1024 * 1024 || createHash('sha256').update(bytes).digest('hex') !== manifest.sha256) throw new Error('Web 包 SHA256 校验失败或超限');
  await rm(stage, {recursive: true, force: true});
  await mkdir(stage, {recursive: true});
  const unpack = await mkdtemp(join(stage, '.unpack-'));
  let availability;
  try {
    await extract(bytes, unpack);
    const meta = JSON.parse(await readFile(join(unpack, 'tessera-build.json'), 'utf8'));
    if (['schemaVersion','tag','sourceSha','basePath'].some(k => meta[k] !== manifest[k])) throw new Error('Web 包元信息不匹配');
    for (const file of ['main.dart.js','flutter_bootstrap.js','assets/FontManifest.json']) await readFile(join(unpack, file));
    const index = await readFile(join(unpack, 'index.html'), 'utf8');
    if (!index.includes(`<base href="${manifest.basePath}">`)) throw new Error('Web base-href 不匹配');
    const support = await readFile(join(unpack, 'assets/assets/web_support.json'), 'utf8')
      .then(JSON.parse, () => null);
    if (!support || typeof support.plugins !== 'object' || typeof support.operations !== 'object') throw new Error('Web 包能力真源缺失或格式无效');
    availability = {tag: manifest.tag, sourceSha: manifest.sourceSha, plugins: support.plugins, operations: support.operations};
    const ready = join(stage, 'ready');
    await rename(unpack, ready);
    await writeFile(join(stage, 'manifest.json'), JSON.stringify(manifest));
  } finally { await rm(unpack, {recursive: true, force: true}); }
  if (availabilityOut) await writeFile(availabilityOut, JSON.stringify(availability, null, 2) + '\n');
  return availability;
}

// 第二步（构建后）：把暂存的已校验产物合入 dist 的版本目录，并生成稳定
// 入口（版本清单 + 入口页 + 入口缓存脚本）。仅替换本应用的明确版本目录。
export async function installWeb({dist, manifest, bytes, stage}) {
  validateManifest(manifest);
  const appDir = resolve(dist, 'tessera/app');
  await mkdir(appDir, {recursive: true});
  let source = stage ? join(stage, 'ready') : null;
  if (!source) {
    // 一步式（回滚工作流与本地验证）：解包到临时暂存，再合入。
    const temp = await mkdtemp(join(tmpdir(), 'tessera-web-'));
    try {
      await prepareWeb({stage: temp, manifest, bytes});
      source = join(temp, 'ready');
      await commit(source, appDir, manifest);
    } finally { await rm(temp, {recursive: true, force: true}); }
    return;
  }
  await commit(source, appDir, manifest);
}
async function commit(source, appDir, manifest) {
  // 合入靠改名完成，暂存目录是一次性的：重复 --install 只会看到空壳。
  if (!await access(join(source, 'tessera-build.json')).then(() => true, () => false)) throw new Error('暂存目录里没有已准备的产物（合入是一次性的，请先 --prepare）');
  const meta = JSON.parse(await readFile(join(source, 'tessera-build.json'), 'utf8'));
  if (['schemaVersion','tag','sourceSha','basePath'].some(k => meta[k] !== manifest[k])) throw new Error('暂存产物与清单不一致');
  const target = join(appDir, manifest.tag);
  await rm(target, {recursive: true, force: true});
  await rename(source, target);
  await writeFile(join(appDir, 'tessera-release.json'), JSON.stringify(manifest));
  await writeFile(join(appDir, 'entry-sw.js'), ENTRY_SERVICE_WORKER);
  await writeFile(join(appDir, 'index.html'), entryPage(manifest));
}
export async function downloadRelease(manifest) {
  validateManifest(manifest);
  const response = await fetch(`https://github.com/cyamz/Tessera/releases/download/${manifest.tag}/${manifest.assetName}`, {signal: AbortSignal.timeout(120000)});
  if (!response.ok) throw new Error(`Web 包下载失败：${response.status}`);
  const chunks = []; let size = 0;
  for await (const chunk of response.body) {
    if ((size += chunk.length) > 256 * 1024 * 1024) throw new Error('下载超过 256 MiB');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = name => process.argv[process.argv.indexOf(name) + 1];
  const argOpt = name => (process.argv.includes(name) ? arg(name) : null);
  const manifestPath = process.argv.includes('--manifest') ? arg('--manifest') : 'src/data/tessera-web-release.json';
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const loadBytes = () => {
    const local = process.argv.includes('--local-zip') ? arg('--local-zip') : null;
    const file = local || (process.argv.includes('--zip') ? arg('--zip') : null);
    return file ? readFile(file) : downloadRelease(manifest);
  };
  if (process.argv.includes('--prepare')) {
    if (manifest === null) throw new Error('尚无固定 Web 版本，不能准备暂存');
    const stage = resolve(arg('--prepare'));
    const availability = await prepareWeb({stage, manifest, bytes: await loadBytes(), availabilityOut: argOpt('--availability') || 'src/data/tessera-web-availability.json'});
    console.log(`Web 已准备：${manifest.tag} / ${manifest.sourceSha}，可用插件 ${Object.values(availability.plugins).filter(s => s.state === 'available').length} 个`);
  } else if (process.argv.includes('--install')) {
    if (manifest === null) throw new Error('尚无固定 Web 版本，不能合入');
    if (!process.argv.includes('--dist')) throw new Error('缺少 --dist');
    await installWeb({dist: arg('--dist'), manifest, stage: resolve(arg('--install'))});
    console.log(`Web 已合入：${manifest.tag} / ${manifest.sourceSha}`);
  } else if (process.argv.includes('--dist')) {
    if (manifest === null) {
      const app = resolve(arg('--dist'), 'tessera/app');
      await mkdir(app, {recursive:true});
      await writeFile(join(app, 'index.html'), '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tessera 在线版</title><p>首个 Web 版本尚未发布。</p><a href="/tessera/">返回千机介绍</a>');
      console.log('尚无固定 Web 版本，仅生成明确的待发布入口');
      process.exit(0);
    }
    await installWeb({dist: arg('--dist'), manifest, bytes: await loadBytes()});
    console.log(`Web 已合入：${manifest.tag} / ${manifest.sourceSha}`);
  } else throw new Error('用法：--prepare <暂存目录> [--zip 本地包] [--availability 输出] | --install <暂存目录> --dist dist | --dist dist [--local-zip 包]');
}
