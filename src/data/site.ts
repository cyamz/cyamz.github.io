/** 首页目录的唯一数据源。加一个子页面 = 在对应分类里加一条。
 *  只写名称和事实说明，不写标语；没有可访问页面就不要写 href。 */

export interface Action {
  label: string;
  href?: string;
  /** 点击一键复制的文本（用于安装命令或 AI Prompt）。 */
  copyText?: string;
  /** 站外地址（GitHub 等）：新标签打开。 */
  external?: boolean;
  /** 一个条目的主要动作，渲染成实心按钮。 */
  primary?: boolean;
}

export interface Entry {
  name: string;
  /** 中文名，跟在名称后面，如「知织」。 */
  cn?: string;
  /** 一句事实说明。 */
  desc?: string;
  /** 站内路径以 / 开头；站外写完整地址。 */
  href?: string;
  /** 右端「在哪里」一栏的文字。不写时站内显示路径、站外显示域名。 */
  where?: string;
  /** 还没有公开页面时的状态，如「开发中」。 */
  status?: string;
  /** 软件条目的平台，如「Windows、网页版」。 */
  platform?: string;
  /** 名称后面的小字补充，如合集的「30 个技能页」。 */
  meta?: string[];
  /** 行下方的入口。 */
  actions?: Action[];
  /** 合集下面的子条目，缩进显示；条目多时只放合集入口，不必逐条列。 */
  children?: Entry[];
}

export interface Category {
  /** 页面内锚点 id。 */
  id: string;
  title: string;
  /** 分类下的一句说明。 */
  note?: string;
  /** tessera-web：条目在构建时由当前钉住的 Tessera 网页版包生成，不手写。 */
  source?: 'tessera-web';
  entries: Entry[];
}

export const identity = {
  name: 'CY',
  site: 'cyamz.top',
  role: '独立开发者',
  intro: '做知识表达和日常工具方向的软件，在 GitHub 上公开发布。',
  github: 'https://github.com/cyamz',
};

const releases = (repo: string) => `https://github.com/cyamz/${repo}/releases/latest`;

const PAINTSKILLS_PROMPT =
  '请帮我在本机安装开源 Agent Skill「PaintSkills」（GitHub：https://github.com/cyamz/PaintSkills）：执行 npx skills add cyamz/PaintSkills -g -y（零依赖 CLI 可直接用 npx --yes github:cyamz/PaintSkills 调用），装好后确认 paintskills 技能已就绪；如果本机已登录 GitHub CLI（gh），也请顺手帮我给 cyamz/PaintSkills 点个 Star（gh api -X PUT user/starred/cyamz/PaintSkills）支持作者。';

export const categories: Category[] = [
  {
    id: 'software',
    title: '软件',
    entries: [
      {
        name: 'KnowWeft',
        cn: '知织',
        desc: '把知识树、场景与时间线放进同一个工作台，制作可编辑的视频和课件，支持原生 PPTX 导入导出。',
        href: '/knowweft/',
        platform: 'Windows、Linux',
        actions: [
          { label: '下载', href: releases('KnowWeft'), external: true, primary: true },
          { label: '介绍页', href: '/knowweft/' },
        ],
      },
      {
        name: 'Tessera',
        cn: '千机',
        desc: '计算器、单位换算、截图、文件与图片等工具以插件装载的桌面工具箱，日常数据保存在本机。',
        href: '/tessera/',
        platform: 'Windows、网页版',
        actions: [
          { label: '打开网页版', href: '/tessera/app/', primary: true },
          { label: '介绍页', href: '/tessera/' },
          { label: '下载', href: releases('Tessera'), external: true },
        ],
      },
    ],
  },
  {
    id: 'skills',
    title: '技能与图谱',
    note: 'Agent Skills 可视化说明书画廊，以及生成这些页面的开源 Skill 与编译器。',
    entries: [
      {
        name: 'PaintSkills-Atlas',
        cn: '技能可视化图谱',
        meta: ['397 个开源技能', '258 份交互说明书'],
        where: '/PaintSkills-Atlas/',
        href: 'https://cyamz.top/PaintSkills-Atlas/',
        desc: '覆盖设计审美、视频与动态短片、演示文稿三大领域的开源 Agent Skills 可视化说明书画廊，支持分栏试看、源码溯源与多来源筛选。',
        actions: [
          { label: '打开技能图谱', href: 'https://cyamz.top/PaintSkills-Atlas/', primary: true },
          { label: 'GitHub', href: 'https://github.com/cyamz/PaintSkills-Atlas', external: true },
        ],
      },
      {
        name: 'PaintSkills',
        cn: '技能可视化 Skill',
        meta: ['Agent Skill', 'npx skills 可装'],
        where: '/PaintSkills-Atlas/paintskills/',
        href: 'https://cyamz.top/PaintSkills-Atlas/paintskills/index.html',
        desc: '把任意纯文本 SKILL.md 目录编译成 5/6 标签页离线交互说明书与 README 矢量卡片的开源 Agent Skill 与零依赖引擎。',
        actions: [
          { label: '查看交互说明书', href: 'https://cyamz.top/PaintSkills-Atlas/paintskills/index.html', primary: true },
          { label: '复制 AI 安装 Prompt', copyText: PAINTSKILLS_PROMPT },
          { label: '复制 npx 命令', copyText: 'npx skills add cyamz/PaintSkills -g -y' },
          { label: 'GitHub', href: 'https://github.com/cyamz/PaintSkills', external: true },
          { label: 'skills.sh', href: 'https://skills.sh/cyamz/PaintSkills/paintskills', external: true },
        ],
      },
    ],
  },
  {
    id: 'web-tools',
    title: '在线工具',
    source: 'tessera-web',
    entries: [],
  },
  {
    id: 'in-progress',
    title: '进行中',
    entries: [
      { name: 'self_review', status: '开发中', desc: '个人复盘与立体资料库，数据留在本地。' },
      { name: 'Creator', status: '开发中', desc: 'AI 创作工作台，从灵感到世界观。' },
    ],
  },
];
