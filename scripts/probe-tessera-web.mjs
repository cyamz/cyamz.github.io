// 构建后及线上使用同一探针：直接验证应用本身——稳定入口跳到当前版本并
// 就绪、在线页跳转、工具落地页可达；已安装包标明 pwa 时再验证可安装性与
// 离线启动。
//
// 浏览器：CHROME_PATH 环境变量 → 自动探测 Chrome / Edge 常见安装位置 →
// Playwright 自带 Chromium（CI 安装它；本机不必下载）。
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, mkdtemp, access, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, relative, isAbsolute, extname, join } from 'node:path';
import { tesseraTools } from '../src/scripts/tessera-tools.mjs';

const arg = key => process.argv[process.argv.indexOf(key) + 1];
const release = JSON.parse(await readFile('src/data/tessera-web-release.json', 'utf8'));
const argIf = name => process.argv.includes(name) ? arg(name) : null;
const localChrome = argIf('--chrome') || process.env.CHROME_PATH || await (async () => {
  for (const file of ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium']) {
    if (await access(file).then(() => true, () => false)) return file;
  }
  return null;
})();
// CI 的 runner 没有显卡，新版 Chrome 也不再自动回退到软件 WebGL：不显式打开的话，
// 带 3D 场景的页面会报「WebGL 上下文创建失败」，探针随之失败（参数与 capture-preview.mjs 一致）。
const launch = () => chromium.launch({
  headless: true,
  ...(localChrome ? { executablePath: localChrome } : { channel: 'chromium' }),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

let server;
let base = argIf('--base-url');
if (argIf('--dist')) {
  const root = resolve(arg('--dist'));
  server = createServer(async (req, res) => {
    try {
      let pathname = decodeURIComponent(new URL(req.url, 'http://local').pathname);
      if (pathname.endsWith('/')) pathname += 'index.html';
      const file = resolve(root, '.' + pathname);
      const rel = relative(root, file);
      if (rel.startsWith('..') || isAbsolute(rel)) throw new Error('路径越界');
      const content = await readFile(file);
      const mime = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.xml':'application/xml','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.png':'image/png'};
      res.writeHead(200, {'content-type':mime[extname(file)] || 'application/octet-stream', 'service-worker-allowed':'/'}).end(content);
    } catch {res.writeHead(404).end();}
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
}
if (!base) throw new Error('需要 --dist 或 --base-url');

// 已安装包是否支持直达链接（与落地页同一判定：包内能力真源的
// web.deeplink.open）。老包会在启动时抹掉 hash，只验「带 hash 打开仍就绪」。
let deepLink = false;
if (release && argIf('--dist')) {
  const support = JSON.parse(await readFile(join(resolve(arg('--dist')), release.basePath, 'assets/assets/web_support.json'), 'utf8'));
  deepLink = support.features?.['web.deeplink.open']?.state === 'available';
}

// 应用在首帧后向 window.parent 发就绪消息；顶层打开时 parent 就是窗口
// 自身，所以监听 window 的 message 事件即可（只采纳本窗口、本源的消息）。
const READY_LISTENER = () => {
  window.__releaseMessage = null;
  window.addEventListener('message', event => {
    const m = event.data;
    if (event.source === window && event.origin === location.origin && m?.type === 'tessera-web' && ['ready', 'error'].includes(m.status)) window.__releaseMessage = m;
  });
};

async function openApp(page, path, expectReady = true) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(m.text());});
  await page.addInitScript(READY_LISTENER);
  await page.goto(base + path, {waitUntil:'domcontentloaded', timeout:60000});
  if (!release) return {errors, message: null};
  await page.waitForFunction(() => window.__releaseMessage !== null, null, {timeout:120000});
  const message = await page.evaluate(() => window.__releaseMessage);
  if (expectReady && (message.status !== 'ready' || message.tag !== release.tag || message.sourceSha !== release.sourceSha)) throw new Error(`应用版本或 ready 不匹配：${JSON.stringify(message)}`);
  return {errors, message};
}

async function checkNoOverflow(page, errors, what) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  if (errors.length || overflow) throw new Error(`${what} 页面异常：${errors.join(';')} overflow=${overflow}`);
  // 逐页核对：通过后清空，避免下一页导航前的残留混入。
  errors.length = 0;
}

let browser;
try {
  if (release) {
    for (const path of ['/', '/knowweft/', '/tessera/', '/tessera/online/', '/tessera/app/', '/tessera/tools/', '/sitemap.xml']) {
      const response = await fetch(base + path, {signal:AbortSignal.timeout(30000)});
      if (!response.ok) throw new Error(`官网路径失败：${path} ${response.status}`);
    }
  }
  browser = await launch();
  console.log(`浏览器：${localChrome || 'Playwright Chromium'}`);
  await mkdir('.preview', {recursive:true});
  for (const [width,height] of [[1440,900],[1024,768],[390,844]]) {
    const context = await browser.newContext({viewport:{width,height}});

    let page = await context.newPage();
    const screenshot = (target, name) => target.screenshot({path:`.preview/tessera-${name}-${width}.png`, fullPage:true});

    if (release) {
      // 1) 稳定入口：跳到当前版本的应用并就绪（顶层，不再是 iframe）。
      let {errors} = await openApp(page, '/tessera/app/');
      const path = new URL(page.url()).pathname;
      if (path !== release.basePath && path !== `${release.basePath}index.html`) throw new Error(`稳定入口没有落到当前版本：${page.url()}`);
      const live = await (await fetch(base + '/tessera/app/tessera-release.json', {cache:'no-store'})).json();
      if (live.tag !== release.tag || live.sourceSha !== release.sourceSha) throw new Error('稳定入口版本不一致');
      await page.waitForSelector('flutter-view', {state:'attached', timeout:60000});
      await checkNoOverflow(page, errors, '应用');
      await screenshot(page, 'app');
      await page.close();

      // 2) 在线页（历史链接）：最终落到应用并就绪，带上 hash。支持直达
      //    链接的包还须在就绪后保住 hash（证明引擎没有接管地址栏）。
      page = await context.newPage();
      ({errors} = await openApp(page, '/tessera/online/#/tools/calculator'));
      if (!new URL(page.url()).pathname.startsWith(release.basePath)) throw new Error(`在线页没有跳转到应用：${page.url()}`);
      if (deepLink && new URL(page.url()).hash !== '#/tools/calculator') throw new Error(`应用就绪后没有保住直达 hash：${page.url()}`);
      await checkNoOverflow(page, errors, '在线页跳转');
      await page.close();
    }
    if (release && !deepLink) console.log('SKIP 直达 hash 保留断言：已安装包不支持直达链接（老版本构建）');

    // 3) 首页、介绍页、工具页：无脚本错误、无横向溢出，入口与链接正确。
    const site = await context.newPage();
    const siteErrors = [];
    site.on('pageerror', e => siteErrors.push(String(e)));
    site.on('console', m => {if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) siteErrors.push(m.text());});
    await site.goto(base + '/', {waitUntil:'networkidle', timeout:60000});
    await site.getByRole('link', {name:/打开网页版/}).first().waitFor();
    await screenshot(site, 'home');
    await checkNoOverflow(site, siteErrors, '首页');
    await site.goto(base + '/tessera/', {waitUntil:'networkidle', timeout:60000});
    await site.getByRole('link', {name:/打开网页版/}).first().waitFor();
    await screenshot(site, 'intro');
    await checkNoOverflow(site, siteErrors, '介绍页');
    await site.goto(base + '/tessera/tools/', {waitUntil:'networkidle', timeout:60000});
    await site.getByRole('heading', {level:1}).waitFor();
    await screenshot(site, 'tools');
    await checkNoOverflow(site, siteErrors, '工具索引');
    for (const tool of tesseraTools) {
      // 当前版本未开放的工具不生成页面：静态服务器回 404，goto 直接抛错。
      const response = await site.goto(`${base}/tessera/tools/${tool.slug}/`, {waitUntil:'networkidle', timeout:60000}).catch(() => null);
      if (!response?.ok()) continue;
      await site.getByRole('link', {name:/立即打开/}).waitFor();
      const href = await site.getByRole('link', {name:/立即打开/}).getAttribute('href');
      if (href !== `/tessera/app/#/tools/${tool.slug}`) throw new Error(`落地页直达链接错误：${href}`);
      await checkNoOverflow(site, siteErrors, `工具页 ${tool.slug}`);
      await site.screenshot({path:`.preview/tessera-tool-${tool.slug}-${width}.png`, fullPage:true});
    }
    await site.close();
    await context.close();
    console.log(`PASS ${width}x${height} ${release ? release.tag : '待发布状态'}`);
  }

  // 4) PWA 与离线：只在已安装包带 pwa 标记时执行（旧版本的包没有 service
  //    worker，既不可安装也不该在此失败）。
  if (release) {
    const build = JSON.parse(await (await fetch(base + release.basePath + 'tessera-build.json', {cache:'no-store'})).text());
    if (build.pwa === true) {
      // 可安装性判定在隐身模式（Playwright 的普通上下文）下不可用：用带独立
      // 用户目录的持久化上下文单独起一个浏览器，跑完删目录。
      const profile = await mkdtemp(join(tmpdir(), 'tessera-probe-pwa-'));
      const persistent = await (localChrome
        ? chromium.launchPersistentContext(profile, {headless:true, executablePath:localChrome, viewport:{width:1280, height:800}})
        : chromium.launchPersistentContext(profile, {headless:true, channel:'chromium', viewport:{width:1280, height:800}})).catch(async (error) => { await rm(profile, {recursive:true, force:true}); throw error; });
      const context = persistent;
      const page = await context.newPage();
      await openApp(page, '/tessera/app/');
      const cdp = await context.newCDPSession(page);
      const {installabilityErrors} = await cdp.send('Page.getInstallabilityErrors');
      if (installabilityErrors.length) throw new Error(`不可安装：${JSON.stringify(installabilityErrors)}`);
      const registrations = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map(r => r.scope));
      if (!registrations.some(s => s.includes(release.basePath))) throw new Error(`应用 service worker 未注册：${registrations}`);
      await page.waitForFunction(async () => {
        const r = await navigator.serviceWorker.getRegistration();
        return !!r && !!r.active && !!navigator.serviceWorker.controller;
      }, null, {timeout:60000});
      // 应用 worker 接管后在后台补主包与 CanvasKit；补完才断网，否则离线
      // 重开会缺文件。
      await page.waitForFunction(async (basePath) => {
        const scopeUrl = location.origin + basePath;
        const cache = await caches.open('tessera-app-' + scopeUrl);
        if (!(await cache.match(scopeUrl + 'main.dart.js'))) return false;
        return (await cache.keys()).some(r => r.url.includes('/canvaskit/') && r.url.endsWith('.wasm'));
      }, release.basePath, {timeout:120000});
      await page.close();
      // 入口页自己注册入口脚本（作用域 /tessera/app/）并缓存清单。
      const entry = await context.newPage();
      await entry.goto(base + '/tessera/app/', {waitUntil:'domcontentloaded'});
      await entry.waitForFunction(async () => {
        const r = await navigator.serviceWorker.getRegistration('/tessera/app/');
        return !!r && !!r.active;
      }, null, {timeout:60000}).catch(() => {});
      await entry.close();
      // 断网重开稳定入口：仍应落到应用并就绪。
      const offline = await context.newPage();
      await offline.addInitScript(READY_LISTENER);
      await context.setOffline(true);
      try {
        await offline.goto(base + '/tessera/app/', {waitUntil:'domcontentloaded', timeout:60000});
        await offline.waitForFunction(() => window.__releaseMessage !== null, null, {timeout:120000});
        const message = await offline.evaluate(() => window.__releaseMessage);
        if (message.status !== 'ready') throw new Error(`离线启动未就绪：${JSON.stringify(message)}`);
      } finally { await context.setOffline(false); }
      await context.close();
      await rm(profile, {recursive:true, force:true});
      console.log('PASS PWA 可安装、service worker 已注册、离线重开就绪');
    } else {
      console.log('SKIP PWA 断言：已安装包没有 pwa 标记（旧版本构建）');
    }
  }
} finally {
  await browser?.close();
  if (server) await new Promise(r => server.close(r));
}
