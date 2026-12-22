import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tesseraTools, availableTools, availableOperations, operationNames, deepLink } from '../src/scripts/tessera-tools.mjs';

// 对已安装的 Web 包做部署前核对：落地页只为当前版本真正可用的工具生成，
// 页面声称的操作在包内能力真源里必须可用；稳定入口的离线启动文件齐全；
// 在线页是跳转页。构建未安装 Web 包时整组跳过。
const output = resolve('dist');
const release = JSON.parse(await readFile('src/data/tessera-web-release.json', 'utf8'));
const installed = release && await access(join(output, release.basePath, 'tessera-build.json')).then(() => true, () => false);
const skip = installed ? false : '未安装 Web 包（先 build 再 install）';

test('落地页与已安装包的能力真源一致', {skip}, async () => {
  const support = JSON.parse(await readFile(join(output, release.basePath, 'assets/assets/web_support.json'), 'utf8'));
  const availability = {plugins: support.plugins, operations: support.operations, features: support.features};
  const expected = availableTools(tesseraTools, availability);
  assert.ok(expected.length > 0, '当前版本至少应有一个可用的落地页工具');
  for (const tool of tesseraTools) {
    const page = join(output, 'tessera/tools', tool.slug, 'index.html');
    const exists = await access(page).then(() => true, () => false);
    if (availability.plugins[tool.id]?.state === 'available') {
      assert.ok(exists, `可用工具缺落地页：${tool.slug}`);
      const html = await readFile(page, 'utf8');
      assert.match(html, new RegExp(`href="${deepLink(tool).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`), '落地页应含直达链接');
      assert.match(html, /<h1/);
      assert.match(html, /name="description"/);
      for (const id of tool.operations) {
        if (availability.operations[id]?.state !== 'available') {
          assert.ok(!html.includes(operationNames[id]), `${tool.slug} 页面不得列出不可用的操作：${id}`);
        }
      }
    } else {
      assert.ok(!exists, `不可用的工具不应生成落地页：${tool.slug}`);
    }
    assert.deepEqual(availableOperations(tool, availability), tool.operations.filter((id) => availability.operations[id]?.state === 'available'));
  }
  const index = await readFile(join(output, 'tessera/tools/index.html'), 'utf8');
  for (const tool of expected) assert.ok(index.includes(`/tessera/tools/${tool.slug}/`), `索引缺工具：${tool.slug}`);
  for (const tool of tesseraTools.filter((t) => !expected.includes(t))) assert.ok(!index.includes(`/tessera/tools/${tool.slug}/`), `索引不得列出不可用工具：${tool.slug}`);
  const sitemap = await readFile(join(output, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /\/tessera\/tools\//);
  assert.ok(!sitemap.includes('/tessera/online/'), '跳转页不进站点地图');
});

test('稳定入口：离线启动文件齐全，入口页注册入口脚本', {skip}, async () => {
  const entry = await readFile(join(output, 'tessera/app/index.html'), 'utf8');
  assert.match(entry, /serviceWorker\.register\('entry-sw\.js'/);
  assert.match(entry, /tessera-release\.json/);
  assert.match(entry, /location\.hash/);
  assert.match(entry, /name="robots" content="noindex"/);
  assert.match(await readFile(join(output, 'tessera/app/entry-sw.js'), 'utf8'), /tessera-entry-v1/);
  assert.deepEqual(JSON.parse(await readFile(join(output, 'tessera/app/tessera-release.json'), 'utf8')), release);
});

test('在线页是跳转页：同步脚本指向稳定入口并保留 hash、无脚本时 meta 跳转、不进索引', {skip}, async () => {
  const html = await readFile(join(output, 'tessera/online/index.html'), 'utf8');
  assert.match(html, /<script>\s*location\.replace\('\/tessera\/app\/' \+ location\.search \+ location\.hash\)/, '同步经典脚本（非 module）应在首帧前跳转并保留 hash');
  assert.match(html, /<noscript><meta http-equiv="refresh" content="0; url=\/tessera\/app\/"/);
  assert.match(html, /name="robots" content="noindex"/);
  // 规范地址只在构建配置了站点地址（SITE_URL，CI 固定设置）时渲染；本地纯
  // 预览不设置时整站都没有 canonical——此时只要求跳转页别把规范地址指向自己。
  const siteConfigured = /rel="canonical"/.test(await readFile(join(output, 'tessera/index.html'), 'utf8'));
  if (siteConfigured) assert.match(html, /rel="canonical" href="[^"]*\/tessera\/app\/"/);
  else assert.doesNotMatch(html, /rel="canonical"[^>]*\/tessera\/online\//, '未配置站点地址时不应有指向跳转页自己的规范地址');
  assert.doesNotMatch(html, /<iframe/);
  // 跳转脚本必须在 <head> 里（规范只允许 head 里出现 meta refresh）；模板里的
  // `//` 行不会被 Astro 当成注释，会渲染成正文——正文里不得出现这种残留。
  assert.match(html, /<head>[\s\S]*location\.replace\('\/tessera\/app\/'[\s\S]*<\/head>/);
  const body = html.slice(html.indexOf('<body'));
  assert.doesNotMatch(body, /(^|>)\s*\/\/ /, '正文里不应有当注释写的 // 行');
});

test('首页与介绍页有直达全屏应用的入口', {skip}, async () => {
  for (const route of ['index.html', 'tessera/index.html']) {
    const html = await readFile(join(output, route), 'utf8');
    assert.match(html, /class="button[^"]*" href="\/tessera\/app\/"[^>]*>\s*打开网页版/, `${route} 应有「打开网页版」主按钮`);
  }
  assert.match(await readFile(join(output, 'tessera/index.html'), 'utf8'), /href="\/tessera\/tools\/"/);
});

test('首页的在线工具与已安装包一致：只列可用的、每个都打得开、显示当前版本', {skip}, async () => {
  const html = await readFile(join(output, 'index.html'), 'utf8');
  const support = JSON.parse(await readFile(join(output, release.basePath, 'assets/assets/web_support.json'), 'utf8'));
  const expected = availableTools(tesseraTools, {plugins: support.plugins, operations: support.operations, features: support.features}).map((t) => t.slug);
  assert.ok(expected.length > 0);
  const listed = [...new Set([...html.matchAll(/href="\/tessera\/tools\/([a-z]+)\/"/g)].map((m) => m[1]))].sort();
  assert.deepEqual(listed, expected.sort(), '首页列出的在线工具应与包内能力真源一致');
  for (const slug of listed) await access(join(output, 'tessera/tools', slug, 'index.html'));  // 每个链接在产物里都有页面
  assert.ok(html.includes(release.tag), `首页应显示当前钉住的版本 ${release.tag}`);
});
