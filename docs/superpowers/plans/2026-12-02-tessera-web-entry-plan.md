# Tessera Web 入口与工具落地页计划（官网仓）

- 立案：2026-12-02。设计：[specs/2026-12-02-tessera-web-entry-design.md](../specs/2026-12-02-tessera-web-entry-design.md)。基线：`8954ccf`（chore: publish Tessera Web v0.2.3）。
- 状态：**本地实施与验证完成；2026-12-03 按用户「把本地的修改全部 push」指令提交并推送，由推送 main 触发 Pages 部署。**

## 任务

- [x] WE-1 入口：首页 Tessera 卡片「打开网页版」；介绍页首屏与底部 CTA 改为网页版优先；常见问题如实化。
- [x] WE-2 `/tessera/online/` 改为跳转页（保留查询参数与 hash、兜底链接、noindex、canonical）；删除不再使用的 iframe 外壳脚本与其测试。
- [x] WE-3 工具落地页：`src/data/tessera-tools.ts`（九个工具）、`/tessera/tools/`、`/tessera/tools/<slug>/`、`sitemap.xml`。
- [x] WE-4 稳定入口离线启动：`entry-sw.js` + 入口页脚本改造（`install-tessera-web.mjs`）。
- [x] WE-5 探针：本机 Chrome/Edge 解析；直接验证应用；在线页跳转；落地页；PWA 与离线断言（按 `pwa` 标记）。
- [x] WE-6 测试与文档：静态产物测试覆盖新路由并用已安装包的能力真源核对落地页；安装器测试覆盖入口脚本；README 同步。

## 验证门

- [x] `pnpm check`、`pnpm build`（`SITE_URL=https://cyamz.top`）通过。
- [x] 两步装包成功：`node scripts/install-tessera-web.mjs --manifest src/data/tessera-web-release.json --prepare .tessera-stage --zip <Web ZIP>` → `pnpm build` → `--install .tessera-stage --dist dist`（实施期改案，见 WE-3）。
- [x] `pnpm test` 通过。
- [x] `node scripts/probe-tessera-web.mjs --dist dist`（本机 Chrome）三视口全过，含 PWA 与离线断言。
- [x] 截图走查首页、介绍页、工具索引、落地页、应用在 1440 / 1024 / 390 宽度下无溢出、按钮可见（探针自动截图到 `.preview/`）。
- [x] 用线上 v0.2.3 的包复跑安装 + 测试 + 探针：无 `pwa` 标记时 PWA 断言跳过且整体通过（保证当前线上版本可部署）。

## 执行记录（2026-12-02）

- **WE-3 改案：两步装包**。原设计「先建站、后装包、再用已安装包核对」会让落地页为不存在的工具建页——线上 v0.2.3 只开放了九个策展工具里的六个。安装器拆成 `--prepare`（解包校验、读包内能力真源写可用性文件，暂存到 `.tessera-stage/ready`）与 `--install`（改名合入 `dist/tessera/app/<tag>/`，一次性；重复 install 须先再 prepare，脚本会明确报错），`deploy.yml` 顺序改为 prepare → build → install。落地页只为该版本真正可用的工具生成，操作清单按可用性过滤，应用不支持直达链接时不展示示例、按钮文案退化为「打开工作台」。设计 §2 已同步。
- **WE-5 探针**：本机自动找 Chrome / Edge（`CHROME_PATH`、`--chrome` 可指定），CI 仍用 Playwright Chromium。实施中修了探针自身四处：`const` 重赋值、`async` 断言未 `await`、落地页 404 时 `goto` 抛错、Windows 下 `resolve` 把 `/tessera/...` 当盘根。老包的「保留直达 hash」断言按包内能力真源跳过。PWA 断言用带独立用户目录的持久化上下文（Chrome 在隐身模式即 Playwright 默认上下文下不判可安装性，只回 `in-incognito`），并等应用 worker 的后台预取完成后再断网。
- **WE-3 文案**：策展说明里三处「本机」改为「浏览器」（换算在本机完成等），避免在网页版误导。
- **验证**：对线上 v0.2.3 包 prepare→build→install→test 18/18、探针三视口通过（PWA 断言按无 `pwa` 标记跳过）；对源码仓本地打出的新包（标签 v0.0.0，仅验证用、不作发布证据）prepare 出 9 个可用插件、生成 9 张落地页、test 18/18、探针三视口 + 「PWA 可安装、service worker 已注册、离线重开就绪」通过（Chrome 158）。`pnpm check` 零问题。
- **独立评审与修复（2026-12-02）**：入口 worker 改为网络优先 + 4 秒限时（弱网下 fetch 挂起不让离线启动干等），设计 §3 同步；`online.astro` 的跳转脚本挪进 `SiteLayout` 新增的 `head` 插槽——顺带发现 Astro 模板里的 `//` 行会被渲染成正文（旧构建产物里确有那三行），改成 `{/* */}`，`tessera-dist.test.mjs` 加「脚本在 head、正文无 `//` 残留」断言。修复后复跑：prepare→build→install→test 18/18、探针三视口 + PWA 通过。
- **未验**：线上部署与线上探针（推送后才发生）；Firefox / Safari；手机真机。
- **推送前彩排（2026-12-03）**：按 CI 口径（`SITE_URL=https://cyamz.top` + Playwright Chromium 131）跑 prepare→build→install→test 18/18、探针三视口通过。彩排时发现 `tessera-dist.test.mjs` 的 canonical 断言无条件要求规范地址，而规范地址只在构建配置了站点地址时渲染——本地不设 `SITE_URL` 的纯预览构建会假红；改为按是否配置站点地址判定（未配置时只要求规范地址不指向跳转页自己）。
