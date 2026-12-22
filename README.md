# CY 个人站

## 简介
个人站静态页。首页是全站目录（软件、在线工具、技能、进行中），另有 KnowWeft 知织与 Tessera 千机的介绍页，以及 Tessera 在线工具的落地页。

## 技术栈
Astro 5.18.2、Three.js 0.187.0、TypeScript 5.9.3、pnpm 10.24.0。原生 CSS 与浏览器事件处理；没有后端、数据库或运行时第三方请求。

## 项目结构
```text
src/pages/             各页面及局部视觉样式
src/layouts/           导航、页脚、回到顶部、页面元信息
src/components/        3D 场景及 SVG 降级视觉
src/scripts/           场景生命周期、知识演示、工具逻辑
src/styles/            全站排版与共享组件
src/data/              首页目录数据（site.ts）与 Tessera 网页版版本指针
public/brand/          从原项目复制的正式品牌资产
public/images/         示例画面、分享封面
public/fonts/          首页宋体子集（构建时按首页实际用字生成）与许可证
scripts/               单元测试、静态产物检查、视觉截图回归、首页字体子集
docs/superpowers/      已确认的设计与实施记录
.github/workflows/     GitHub Pages 自动部署工作流
```

## 快速开始
### 环境要求
Node.js 22.12 以上（本机使用 22.22.2）、pnpm 10.24.0。Windows 使用 PowerShell。

### 安装与运行
```powershell
Set-Location 'D:\my\portfolio'
pnpm install --frozen-lockfile
pnpm dev
```
打开终端提示的地址，默认 http://127.0.0.1:4321/。

### 验证与生产预览
```powershell
pnpm check
pnpm build
pnpm test
pnpm preview
```
静态资源检查依赖构建产物，先 build 再 test。生产预览不会自动更新，修改后重新 build；开发阶段使用 dev。

### 视觉回归截图
先启动 `pnpm preview`，另开终端执行：
```powershell
node scripts/capture-preview.mjs
```
脚本通过 Chrome DevTools Protocol 精确设置 1440×900 与 390×844 视口，输出 `.preview/*.png` 与 `.preview/report.json`（记录横向溢出、内容裁切与 WebGL 渲染状态），并额外截取减少动态效果的首页。默认使用本机 Chrome，可用 `CHROME_PATH` 覆盖；首个参数可指定站点地址，默认 `http://127.0.0.1:4321`。不需要额外安装 npm 依赖。

## 页面与交互
页面采用产品优先顺序：产品子页先展示现有交互体验，再展示产品介绍；首页是全站目录。Tessera 在线版是与桌面版同源的完整工作台，按浏览器能力开放功能。

- `/`：全站目录。左栏是谁，右边按分类列出每个子页面，引导点连到它的路径；右缘是竖排的「目录」。没有标语。
- 页头只有品牌、GitHub，以及非首页上的「目录」；右下角「回到顶部」在滚过一屏左右后出现（没有脚本时始终显示）。
- `/knowweft/`：知识节点选择、可拖动时间线、浏览器概念演示和真实示例画面。
- `/tessera/`：四组工具预览、真实长度换算、文本整理、常见问题。
- 外部下载链接前往各项目公开 GitHub Releases，不固定过期的安装包版本。

## 配置说明
首页目录的唯一数据源是 `src/data/site.ts`：分类（`categories`）下挂条目，一个条目就是一个子页面或一个合集。加页面时在对应分类里加一条：`href` 写站内路径或站外完整地址；`desc` 是一句事实说明；`actions` 是行下方的入口（`primary` 渲染成实心按钮）；合集可以用 `children` 挂子条目（缩进显示）或用 `meta` 标出数量，条目多时只放合集入口。没有公开页面的条目不写 `href`，用 `status` 标明状态。

「在线工具」一节不手写：条目来自当前钉住的 Tessera 网页版包内的能力真源（见下文），只为真正可用的工具生成，所以首页列出的每个工具都打得开，版本跟着包走。部署测试会核对首页列表与已安装包一致。

首页用自托管的 Noto Serif SC 子集（国内访问不了 Google Fonts）。`pnpm build` 会在 Astro 构建后按 `dist/index.html` 实际用到的字重新生成 `public/fonts/noto-serif-sc-home.woff2` 并拷进产物；本机没有 Noto Serif SC 时脚本会从 Google Fonts 仓库下载源字体。漏掉的字只会回退到系统宋体，不会显示成方框。3D 由 `Scene.astro` 和 `scene.ts` 统一管理，现在只有两个产品页在用。
当前没有后台 API、账号或数据上传。

## 部署说明
站点已通过 GitHub Actions 自动部署到 GitHub Pages：仓库 `cyamz/cyamz.github.io`，工作流 `.github/workflows/deploy.yml` 在 push 到 `main` 时执行构建并上传 `dist/`。默认地址为 `https://cyamz.github.io/`；自定义域名 `cyamz.top` 在仓库 Settings → Pages → Custom domain 配置，DNS 记录在域名服务商处维护。

工作流中固定了 `SITE_URL: 'https://cyamz.top'`，构建产物的 `og:image` 与 canonical 均为绝对地址。本地构建如需保持一致：
```powershell
$env:SITE_URL = 'https://cyamz.top'
pnpm build
```
未设置 `SITE_URL` 时（例如纯本地预览），`og:image` 退化为相对路径，社交平台分享卡片可能不出图。

`dist/` 也可交给任意静态托管服务：部署路径为域名根目录，保留 `knowweft/index.html` 与 `tessera/index.html`，服务器开启目录索引即可直接访问子页。

## 常见问题
- **没有 3D：** 浏览器不支持 WebGL、上下文丢失或脚本不可用时显示静态 SVG，文字与导航仍正常。
- **减少动态：** 尊重系统减少动态效果偏好，保留静止 3D 与可操作的页面。
- **页面返回：** 场景在离页时释放 GPU 资源，浏览器前进后退恢复时重建；离屏与后台暂停动画。
- **大包提醒：** Three.js 为独立动态加载包，构建会提示超过 500 kB；页面文字在加载引擎前即可显示。
- **演示边界：** 网页演示不等于完整产品，截图、本机文件等能力须在桌面应用中使用。

## 素材来源与许可证
KnowWeft 的标志和示例画面来自本机 `knowweft-source/media/`；Tessera 标志来自 `tessera-source/artifacts/brandkit/tessera/assets/`。页面中的其他图形由 SVG/CSS/Three.js 程序绘制。
网站为个人项目，未指定开源许可证；各产品品牌和第三方依赖仍适用各自授权。
# Tessera 在线版接入

`/tessera/app/` 是稳定入口（全屏顶层打开最新版应用：一张入口页读 `tessera-release.json` 后跳到版本目录，保留查询参数与 hash）；`/tessera/online/` 已是历史入口，改为跳转页；`/tessera/tools/` 是每个在线工具的落地页（可被搜到，一键直达 `/tessera/app/#/tools/<slug>`）。首页与介绍页的「打开网页版」直接指向稳定入口。网站只下载 `cyamz/Tessera` 指定 Release 的 Web ZIP，不复制 Flutter 业务源码。

`src/data/tessera-web-release.json` 是持久版本指针；null 表示首个正式 Web 包尚未发布，此时显示待发布说明。源码仓发布成功后用独立 `WEBSITE_SYNC_TOKEN` 更新清单并触发本仓构建。

构建分两步装包（2026-12-02 起）：`node scripts/install-tessera-web.mjs --manifest src/data/tessera-web-release.json --prepare .tessera-stage --zip <web.zip>` 先解包校验、读包内能力真源写出 `src/data/tessera-web-availability.json`（git 忽略），Astro 据此只为该版本真正可用的工具生成落地页；`pnpm build` 后再 `--install .tessera-stage --dist dist` 把暂存合入 `dist/tessera/app/<tag>/`（合入是一次性的，重复 install 要先再 prepare）。顺序是 prepare → Astro check/build → install → 整站测试（`pnpm test`，含落地页与包内能力真源的核对）→ 真实浏览器探针（`node scripts/probe-tessera-web.mjs --dist dist`：本机自动找 Chrome/Edge，也可 `CHROME_PATH` 或 `--chrome` 指定；CI 用 Playwright Chromium）→ 单一 Pages 部署 → 线上探针。已安装包带 `pwa: true` 时探针另验可安装性、应用 service worker 与断网重开。

正常发布不手工改清单或提交 dist。失败可重跑 `Deploy to GitHub Pages`；回滚用 Actions 的 `Roll back Tessera Web`，选择包含 Web 附件的既有正式 tag。部署使用同一个 Pages 并发组，较新提交取消过期部署。首包发布前不能把在线页可访问等同于工具已上线。
