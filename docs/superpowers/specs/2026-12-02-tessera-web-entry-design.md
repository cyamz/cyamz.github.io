# Tessera Web 入口与工具落地页设计（官网仓）

**状态：已获用户指令（2026-12-02），已实施并验证（2026-12-03 提交）。** 本文只覆盖官网仓 `cyamz.github.io`；应用侧（直达链接、即用区、加载页、PWA 构建）在源码仓 `tessera-source/docs/superpowers/specs/2026-12-02-web-entry-deeplink-quick-use-design.md`。计划：[plans/2026-12-02-tessera-web-entry-plan.md](../plans/2026-12-02-tessera-web-entry-plan.md)。

## 0. 现状与目标

- 到全屏应用要四跳：首页 → 介绍页 → 在线页（应用嵌在 iframe 里）→「直接打开」→ 版本目录。
- 稳定入口 `/tessera/app/` 已存在：按 `tessera-release.json` 跳到当前版本并保留查询参数与 hash。
- 应用不读网址，无法从官网直达工具。

目标：首页一跳到最新全屏应用；每个 Web 可用工具有可被搜索到的落地页并一键直达；`/tessera/online/` 老链接落到全屏应用；部署探针直接验证应用本身；已安装的 PWA 始终打开最新版并能离线启动。

## 1. 入口

- 首页 Tessera 卡片：保留整卡进入介绍页；卡片说明区新增主按钮「打开网页版」→ `/tessera/app/`（同标签，全屏）。
- 介绍页：首屏主按钮「打开网页版」→ `/tessera/app/`；次按钮「下载 Windows 版」（原下载链接）；文字链「全部在线工具」→ `/tessera/tools/`。底部 CTA 同步加「打开网页版」。常见问题里「网页中的演示等于完整产品吗」改为如实描述：网页版是与桌面版同源的完整工作台，按浏览器能力开放功能。
- `/tessera/online/`：改为立即跳转到 `/tessera/app/`（保留查询参数与 hash；meta refresh + 脚本 + 可点击兜底链接），`noindex`、canonical 指向 `/tessera/app/`。

## 2. 工具落地页

- 数据：`src/data/tessera-tools.ts`——每个 Web 可用工具一条：插件 id、slug（插件 id 末段，也是应用直达链接的 slug）、名称、一句话、说明、要点、可用操作 id 列表、示例直达链接。
- 页面：`/tessera/tools/`（索引：九个工具 + 打开网页版）与 `/tessera/tools/<slug>/`（标题、说明、要点、可用功能、主按钮「立即打开」→ `/tessera/app/#/tools/<slug>`；计算器页另有带算式的示例链接）。每页独立 title / description；`sitemap.xml` 列出全部页面（不含 `noindex` 的跳转页）。
- 真源约束（实施期修订为两步）：落地页**只为当前钉住版本真正可用的工具生成**——线上 v0.2.3 只开放了 9 个策展工具里的 6 个，按「先建站后装包」的顺序会为不存在的工具建页、点进去落空。所以安装器拆成 `--prepare`（解包、校验、读包内 `assets/assets/web_support.json` 写出可用性文件 `src/data/tessera-web-availability.json`，git 忽略；暂存到 `.tessera-stage/ready`）与 `--install`（把暂存改名合入 `dist/tessera/app/<tag>/`，一次性）两步，`deploy.yml` 的顺序是 prepare → `pnpm build` → install。
- 落地页文案是人工策展（`src/scripts/tessera-tools.mjs`，九个工具）；页面按可用性文件过滤：不可用的工具不生成页面、不进索引与站点地图；「浏览器里可用的功能」只列该版本 `available` 的操作；应用不支持 `web.deeplink.open` 时不展示「试一个」示例、主按钮文案退化为「立即打开工作台」。本地没有可用性文件时按全部策展工具生成，方便预览。
- **部署测试**再用已安装包内的能力真源反向核对一遍（页面 ↔ 真源一致、直达链接指向稳定入口、索引与站点地图不含不可用工具）。直达链接在旧版本应用上退化为打开应用首页（旧版引擎启动时会把 hash 抹掉），不产生错误。

## 3. 稳定入口的离线启动

- 事实：每次部署只安装当前版本目录；钉在版本目录的已安装 PWA 下次发版后 404。所以应用清单的 `start_url`/`scope` 指向 `/tessera/app/`（源码仓改），本仓在 `/tessera/app/` 放一份很小的入口脚本 `entry-sw.js`（作用域 `/tessera/app/`）。
- 入口脚本只做两件事：缓存稳定入口页与 `tessera-release.json`——两者都是**网络优先、限时 4 秒、失败或超时回缓存**。清单不做「缓存优先、后台更新」：发版后旧版本目录已不在部署里，拿到过期清单会跳到 404；限时是为了弱网或被劫持的网络下 fetch 挂起时离线启动不必干等（实施期修订，与安装器生成的 `entry-sw.js` 一致）。其余请求一律原样放行——版本目录里的页面由应用自带的 service worker（作用域为版本目录，更具体、优先接管）负责。它不触碰任何别的缓存名。
- 稳定入口页脚本：优先用网络上的版本清单，取不到就用入口脚本缓存的清单，再跳转；仍失败给出明确提示与下载链接。
- 约束对应：升级后新版本自带新的 service worker（脚本地址带唯一参数）；回滚 = 清单指回旧版本，入口脚本后台更新后下次启动生效；不碰其他应用的 worker；不依赖服务器自定义响应头。

## 4. 部署探针

- 浏览器解析：`CHROME_PATH` 环境变量 → 自动探测 Chrome / Edge 常见安装位置 → Playwright 自带 Chromium。CI 仍安装 Playwright Chromium，流程不变。
- 改为直接验证应用：打开 `/tessera/app/`，等待应用自己发出的就绪消息（顶层打开时消息发给窗口自身），核对 tag 与 sourceSha，核对稳定入口清单一致。
- 新增断言：`/tessera/online/` 最终落到 `/tessera/app/` 下的应用并就绪；每个工具落地页可访问且含正确的直达链接。
- PWA 断言仅当已安装包的 `tessera-build.json` 标明 `pwa: true` 时执行（当前线上的 v0.2.3 没有 service worker，不执行也不得失败）：可安装性检查无错误；入口脚本与应用 service worker 均已注册；断网后重新打开 `/tessera/app/` 仍能就绪。
- 线上探针同样覆盖以上路径。

## 5. 不做的事

- 不在官网复制任何 Flutter 工具代码或实现第二套工具前端。
- 不改发布链阶段、版本目录布局与回滚工作流。
- 不改变「Web 不可用的功能直接隐藏」的口径；落地页只为 Web 可用工具生成。
